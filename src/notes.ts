// Note area commands (formerly the PDF2Note extension): add a ruled note area
// and a header band to every page of a PDF, or of an .ipynb/.md/.html converted first.
import * as vscode from 'vscode';
import * as path from 'path';
import { setTranslator } from './note';
import { addNotesToFile, CancelledError, NoteHost, readSettings, Settings, SUPPORTED } from './notefile';
import { Mark, MARKS } from './marks';
import { requireTrust } from './trust';

let outputChannel: vscode.OutputChannel;

// The teacher commands (marks.ts) ask for an instructor mark first.
const COMMANDS: { id: string; withPassword: boolean; teacher?: boolean }[] = [
  { id: 'ipynb-pdf-converter.addNotes', withPassword: false },
  { id: 'ipynb-pdf-converter.addNotesWithPassword', withPassword: true },
  { id: 'ipynb-pdf-converter.addNotesTeacher', withPassword: false, teacher: true },
  { id: 'ipynb-pdf-converter.addNotesTeacherWithPassword', withPassword: true, teacher: true },
];

// Renders an .ipynb/.md to PDF bytes without its own header/footer; this
// module draws them on the new, larger page.
export type ConvertToBytes = (
  filePath: string,
  token: vscode.CancellationToken,
  onProgress: (message: string, fraction: number) => void
) => Promise<Uint8Array>;

let convertToBytes: ConvertToBytes;

export function registerNoteCommands(context: vscode.ExtensionContext, channel: vscode.OutputChannel, convert: ConvertToBytes): void {
  outputChannel = channel;
  convertToBytes = convert;
  // UI strings follow the VS Code display language (l10n/bundle.l10n.*.json).
  setTranslator(vscode.l10n.t);
  for (const { id, withPassword, teacher } of COMMANDS) {
    context.subscriptions.push(
      vscode.commands.registerCommand(id, async (arg?: unknown, selected?: unknown) => {
        if (!requireTrust()) {
          return;
        }
        // The explorer passes the clicked Uri plus every selected Uri; other
        // menus pass one Uri, and notebook cell menus a cell context, so fall
        // back to the active tab's file.
        const targets =
          Array.isArray(selected) && selected.length > 0 && selected.every((u) => u instanceof vscode.Uri)
            ? (selected as vscode.Uri[])
            : [arg instanceof vscode.Uri ? arg : resolveActiveUri()];
        const filePaths = targets.flatMap((u) =>
          u && SUPPORTED.includes(path.extname(u.fsPath).toLowerCase()) ? [u.fsPath] : []
        );
        if (filePaths.length === 0) {
          vscode.window.showErrorMessage(vscode.l10n.t('Please select a .pdf, .ipynb, .md or .html file'));
          return;
        }
        // One mark and one password for the whole selection.
        const mark = teacher ? await pickMark() : undefined;
        if (teacher && mark === undefined) {
          return; // prompt dismissed
        }
        const password = withPassword ? await resolvePassword() : undefined;
        if (withPassword && password === undefined) {
          return; // prompt dismissed
        }
        await runAll(context, filePaths, password, mark);
      })
    );
  }
}

function resolveActiveUri(): vscode.Uri | undefined {
  const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input as { uri?: vscode.Uri } | undefined;
  return input?.uri instanceof vscode.Uri ? input.uri : vscode.window.activeTextEditor?.document.uri;
}

// Same rule as the converter: the configured default, else a prompt.
async function resolvePassword(): Promise<string | undefined> {
  const configured = vscode.workspace.getConfiguration('notepdf').get<string>('pdfPassword', '');
  if (configured) {
    return configured;
  }
  return vscode.window.showInputBox({
    title: vscode.l10n.t('PDF Password'),
    prompt: vscode.l10n.t('No default password is set (notepdf.pdfPassword). Enter a password for this PDF.'),
    password: true,
    ignoreFocusOut: true,
    validateInput: (value) => (value ? undefined : vscode.l10n.t('Password cannot be empty')),
  });
}

type RunResult = 'ok' | 'warned' | 'failed' | 'cancelled';

// Processes the files one after another. A single file reports its own result;
// a selection gets one summary at the end, and cancelling stops the rest.
async function runAll(
  context: vscode.ExtensionContext,
  filePaths: string[],
  password: string | undefined,
  mark: Mark | undefined
): Promise<void> {
  const settings = readSettings(vscode.workspace.getConfiguration('notepdf'));
  const batch = filePaths.length > 1;
  const results: RunResult[] = [];
  outputChannel.clear();
  for (const [i, filePath] of filePaths.entries()) {
    const counter = batch ? ` (${i + 1}/${filePaths.length})` : '';
    const result = await run(context, filePath, password, mark, settings, counter, !batch);
    results.push(result);
    if (result === 'cancelled') {
      break;
    }
  }
  if (batch) {
    reportBatch(results, filePaths.length, password !== undefined);
  }
}

function reportBatch(results: RunResult[], total: number, encrypted: boolean): void {
  const done = results.filter((r) => r === 'ok' || r === 'warned').length;
  const failed = results.filter((r) => r === 'failed').length;
  const warned = results.filter((r) => r === 'warned').length;
  const skipped = total - results.length;
  let summary = encrypted
    ? vscode.l10n.t('Note PDFs created for {0} of {1} files (password protected)', done, total)
    : vscode.l10n.t('Note PDFs created for {0} of {1} files', done, total);
  if (failed > 0) summary += vscode.l10n.t(', {0} failed', failed);
  if (skipped > 0) summary += vscode.l10n.t(', {0} skipped after cancel', skipped);
  if (warned > 0) summary += vscode.l10n.t(', {0} with warnings', warned);
  if (failed > 0 || warned > 0) {
    const showLog = vscode.l10n.t('Show Log');
    vscode.window.showWarningMessage(`⚠️ ${summary}`, showLog).then((choice) => {
      if (choice === showLog) outputChannel.show();
    });
  } else {
    vscode.window.showInformationMessage(`✅ ${summary}`);
  }
}

async function run(
  context: vscode.ExtensionContext,
  filePath: string,
  password: string | undefined,
  mark: Mark | undefined,
  settings: Settings,
  counter: string,
  notify: boolean
): Promise<RunResult> {
  const fileName = path.basename(filePath);
  outputChannel.appendLine(`📝 ${vscode.l10n.t('{0} → note PDF', fileName)}${counter}`);
  return vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Adding note area to {0}', fileName) + counter, cancellable: true },
    async (progress, token) => {
      let reached = 0;
      const report = (message: string, fraction: number) => {
        const next = Math.round(fraction * 100);
        progress.report({ message, increment: next - reached });
        reached = next;
      };
      try {
        const { outputPath, warnings } = await addNotesToFile(hostFor(context, token), filePath, password, mark, settings, report);
        if (settings.openAfterConvert) {
          await vscode.env.openExternal(vscode.Uri.file(outputPath));
        }
        if (notify) {
          notifySaved(path.basename(outputPath), password !== undefined, warnings);
        }
        return warnings > 0 ? 'warned' : 'ok';
      } catch (error) {
        if (token.isCancellationRequested || error instanceof CancelledError) {
          outputChannel.appendLine(`⏹ ${vscode.l10n.t('Cancelled')}`);
          vscode.window.showInformationMessage(vscode.l10n.t('Cancelled: {0}', fileName));
          return 'cancelled';
        }
        const message = error instanceof Error ? error.message : String(error);
        outputChannel.appendLine(`❌ ${vscode.l10n.t('Error: {0}', message)}`);
        if (notify) {
          // Not awaited: the progress notification must close with this callback.
          const showLog = vscode.l10n.t('Show Log');
          vscode.window.showErrorMessage(vscode.l10n.t('Note PDF failed: {0}', message), showLog).then((choice) => {
            if (choice === showLog) outputChannel.show();
          });
        }
        return 'failed';
      }
    }
  );
}

function hostFor(context: vscode.ExtensionContext, token: vscode.CancellationToken): NoteHost {
  return {
    mediaDir: context.asAbsolutePath('media'),
    log: (line) => outputChannel.appendLine(line),
    t: vscode.l10n.t,
    convert: (filePath, onProgress) => convertToBytes(filePath, token, onProgress),
    // A password-protected source asks for its password once.
    sourcePassword: async (fileName) =>
      vscode.window.showInputBox({
        title: vscode.l10n.t('Source PDF password'),
        prompt: vscode.l10n.t('"{0}" is password protected. Enter its password to open it.', fileName),
        password: true,
        ignoreFocusOut: true,
      }),
    isCancelled: () => token.isCancellationRequested,
  };
}

// Not awaited: the progress notification must close when the caller returns.
function notifySaved(savedName: string, encrypted: boolean, warnings: number): void {
  const summary = `✅ ${encrypted ? vscode.l10n.t('Note PDF (password protected): {0}', savedName) : vscode.l10n.t('Note PDF: {0}', savedName)}`;
  const showLog = vscode.l10n.t('Show Log');
  if (warnings > 0) {
    vscode.window
      .showWarningMessage(
        warnings === 1 ? vscode.l10n.t('{0} — 1 warning', summary) : vscode.l10n.t('{0} — {1} warnings', summary, warnings),
        showLog
      )
      .then((choice) => {
        if (choice === showLog) outputChannel.show();
      });
  } else {
    vscode.window.showInformationMessage(summary);
  }
}

// undefined when the prompt is dismissed.
export async function pickMark(): Promise<Mark | undefined> {
  const picked = await vscode.window.showQuickPick(MARKS, {
    title: vscode.l10n.t('Instructor mark'),
    placeHolder: vscode.l10n.t('Select the instructor mark to draw in the header'),
    ignoreFocusOut: true,
  });
  return picked?.mark;
}
