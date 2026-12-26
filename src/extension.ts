import * as vscode from 'vscode';
import * as path from 'path';
import { promises as fs } from 'fs';
import { CaptureParams, CaptureResult, Host, buildCaptureHtml, captureError, captureResult, isSupported, localDate, producePdf, readSettings, Settings } from './convert';
import { pickMark, registerNoteCommands } from './notes';
import { Mark, parseMark } from './marks';
import { registerPreview } from './preview';
import { commandTargets, openSaved, saveEdits } from './documents';
import { savePdf } from './save';
import { registerFeedback } from './feedback/form';
import { RENAMED_THEMES } from './themes';
import { requireTrust } from './trust';
import { CancelledError, messageOf, setTranslator } from './messages';

const HELP_URL = 'https://hossam.kr/apps/hossam-notepdf/usage.html';

let outputChannel: vscode.OutputChannel;

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

// The teacher commands (marks.ts) ask for an instructor mark first. The menus
// show them only while the teacherMode setting is on.
const COMMANDS: { id: string; withPassword: boolean; teacher?: boolean }[] = [
  { id: 'ipynb-pdf-converter.convertToPdf', withPassword: false },
  { id: 'ipynb-pdf-converter.convertToPdfWithPassword', withPassword: true },
  { id: 'ipynb-pdf-converter.convertToPdfTeacher', withPassword: false, teacher: true },
  { id: 'ipynb-pdf-converter.convertToPdfTeacherWithPassword', withPassword: true, teacher: true },
];

export function activate(context: vscode.ExtensionContext): void {
  outputChannel = vscode.window.createOutputChannel('Hossam NotePDF');
  // Messages follow the VS Code display language (l10n/bundle.l10n.*.json).
  setTranslator(vscode.l10n.t);

  for (const { id, withPassword, teacher } of COMMANDS) {
    context.subscriptions.push(
      vscode.commands.registerCommand(id, async (arg?: unknown, selected?: unknown) => {
        if (!requireTrust()) {
          return;
        }
        const filePaths = commandTargets(arg, selected).filter(isSupported);
        if (filePaths.length === 0) {
          vscode.window.showErrorMessage(vscode.l10n.t('Please select a .ipynb, .md or .html file'));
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
        await convertFilesToPdf(context, filePaths, password, mark);
      })
    );
  }

  registerNoteCommands(context, outputChannel, async (filePath, token, onProgress) => {
    const settings = {
      ...readSettings(vscode.workspace.getConfiguration('notepdf')),
      headerText: '',
      footerText: '',
    };
    const baseName = path.basename(filePath).replace(/\.(ipynb|md|html)$/i, '');
    const vars = { file: baseName, name: baseName, date: localDate() };
    const { buffer } = await producePdf(hostFor(context, token), filePath, settings, vars, undefined, undefined, onProgress);
    return buffer;
  });

  registerPreview(context, (line) => outputChannel.appendLine(line));
  registerFeedback(context);
  context.subscriptions.push(
    vscode.commands.registerCommand('ipynb-pdf-converter.openHelp', () => vscode.env.openExternal(vscode.Uri.parse(HELP_URL)))
  );

  context.subscriptions.push(vscode.window.registerUriHandler({ handleUri: (uri) => handleConvertUri(context, uri) }));

  // It may write workspace settings, so an untrusted folder waits for trust.
  if (vscode.workspace.isTrusted) {
    void migrateSettings(context);
  } else {
    context.subscriptions.push(vscode.workspace.onDidGrantWorkspaceTrust(() => void migrateSettings(context)));
  }
  void offerAutoUpdate(context);
}

// vscode://leekh.ipynb-pdf-converter/convert?file=/abs/a.md[&file=…][&password[=…]][&mark=all]
// lets scripts and agents start a conversion from outside VS Code. Any web page
// can open such a link, so only files inside an open workspace folder qualify.
async function handleConvertUri(context: vscode.ExtensionContext, uri: vscode.Uri): Promise<void> {
  if (uri.path !== '/convert') {
    vscode.window.showErrorMessage(vscode.l10n.t('Hossam NotePDF: unknown link {0}', uri.path));
    return;
  }
  if (!requireTrust()) {
    return;
  }
  const query = parseLinkQuery(uri.query);
  const folders = (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath);
  const inWorkspace = (p: string): boolean =>
    folders.some((root) => {
      const rel = path.relative(root, p);
      return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
    });
  const requested = await Promise.all(query.files.map(linkedFile));
  const rejected = requested.filter((p) => !isSupported(p) || !inWorkspace(p));
  if (requested.length === 0 || rejected.length > 0) {
    vscode.window.showErrorMessage(
      requested.length === 0
        ? vscode.l10n.t('Hossam NotePDF: the link names no file')
        : vscode.l10n.t('Hossam NotePDF: not a .ipynb, .md or .html file in an open workspace folder: {0}', rejected.join(', '))
    );
    return;
  }
  // mark: all | hossam | jussam, or the labels 통합 | 호쌤 | 쭈쌤.
  const markParam = query.mark;
  const mark = markParam === undefined ? undefined : parseMark(markParam);
  if (markParam !== undefined && mark === undefined) {
    vscode.window.showErrorMessage(vscode.l10n.t('Hossam NotePDF: unknown mark {0} (use all, hossam or jussam)', markParam));
    return;
  }
  // password=<value> encrypts with that value; a bare "password" (empty value)
  // behaves like the (with Password) command: pdfPassword, else a prompt.
  const password = query.password === undefined ? undefined : query.password || (await resolvePassword());
  if (query.password !== undefined && password === undefined) {
    return; // prompt dismissed
  }
  await convertFilesToPdf(context, requested, password, mark);
}

// VS Code has decoded the query already, so "+", "%" and "&" are the user's own
// characters. A "&" separates only in front of a name this link knows.
function parseLinkQuery(query: string): { files: string[]; password?: string; mark?: string } {
  const parts = query.split(/&(?=(?:file|password|mark)(?:=|&|$))/).map((part) => {
    const eq = part.indexOf('=');
    return eq < 0 ? [part, ''] : [part.slice(0, eq), part.slice(eq + 1)];
  });
  const first = (name: string) => parts.find((part) => part[0] === name)?.[1];
  return { files: parts.filter((part) => part[0] === 'file').map((part) => part[1]), password: first('password'), mark: first('mark') };
}

// Some tools write a space of the path as "+"; a file really named so wins.
async function linkedFile(value: string): Promise<string> {
  const file = path.resolve(value);
  const spaced = path.resolve(value.replace(/\+/g, ' '));
  const exists = (p: string) => fs.access(p).then(() => true, () => false);
  return spaced !== file && !(await exists(file)) && (await exists(spaced)) ? spaced : file;
}

// Settings were named ipynb-pdf-converter.* up to 0.12.x. Move any value the
// user set there to notepdf.* (unless the new name is already set) and drop
// the old entry, so an update keeps their configuration. Code themes renamed
// in 0.24.0 get their new name, or the settings UI would flag the value.
async function migrateSettings(context: vscode.ExtensionContext): Promise<void> {
  const oldConfig = vscode.workspace.getConfiguration('ipynb-pdf-converter');
  const newConfig = vscode.workspace.getConfiguration('notepdf');
  const sections: { properties: Record<string, unknown> }[] = context.extension.packageJSON.contributes.configuration;
  const keys = sections.flatMap((section) => Object.keys(section.properties)).map((name) => name.slice('notepdf.'.length));
  const targets = [
    [vscode.ConfigurationTarget.Global, 'globalValue'],
    [vscode.ConfigurationTarget.Workspace, 'workspaceValue'],
  ] as const;
  for (const key of keys) {
    const oldValues = oldConfig.inspect(key);
    const newValues = newConfig.inspect(key);
    for (const [target, field] of targets) {
      if (oldValues?.[field] === undefined) {
        continue;
      }
      try {
        if (newValues?.[field] === undefined) {
          await newConfig.update(key, oldValues[field], target);
        }
        await oldConfig.update(key, undefined, target);
      } catch (error) {
        outputChannel.appendLine(`⚠️ Could not migrate setting ${key}: ${messageOf(error)}`);
      }
    }
  }
  const codeTheme = vscode.workspace.getConfiguration('notepdf').inspect<string>('codeTheme');
  for (const [target, field] of targets) {
    const renamed = RENAMED_THEMES[codeTheme?.[field] ?? ''];
    if (renamed) {
      try {
        await newConfig.update('codeTheme', renamed, target);
      } catch (error) {
        outputChannel.appendLine(`⚠️ Could not rename the codeTheme setting: ${messageOf(error)}`);
      }
    }
  }
}

// Whether an extension auto-updates is the user's VS Code setting
// (extensions.autoUpdate); a manifest cannot opt in. So, once, when updates are
// off, offer to turn them on so fixes reach the user.
const AUTO_UPDATE_OFFERED = 'autoUpdateOffered';
async function offerAutoUpdate(context: vscode.ExtensionContext): Promise<void> {
  if (context.globalState.get<boolean>(AUTO_UPDATE_OFFERED)) {
    return;
  }
  const config = vscode.workspace.getConfiguration('extensions');
  // Older VS Code uses true/false, newer 'on'/'off'; 'onlySelectedExtensions'
  // leaves a fresh install unselected. Anything unrecognised is left alone.
  const mode = config.get<boolean | string>('autoUpdate');
  if (mode !== false && mode !== 'off' && mode !== 'onlySelectedExtensions') {
    return;
  }
  await context.globalState.update(AUTO_UPDATE_OFFERED, true);
  const turnOn = vscode.l10n.t('Turn on auto-update');
  const choice = await vscode.window.showInformationMessage(
    vscode.l10n.t(
      'Hossam NotePDF: extension auto-update is off, so fixes and new features will not arrive on their own. Turn it on for all extensions?'
    ),
    turnOn,
    vscode.l10n.t('Not now')
  );
  if (choice === turnOn) {
    const on = config.inspect('autoUpdate')?.defaultValue === true ? true : 'on';
    await config.update('autoUpdate', on, vscode.ConfigurationTarget.Global);
  }
}

// The "with Password" command uses the configured default and prompts only when
// it is empty. The plain command never encrypts, even if a default is set.
async function resolvePassword(): Promise<string | undefined> {
  const configured = vscode.workspace
    .getConfiguration('notepdf')
    .get<string>('pdfPassword', '');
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

// Converts the files one after another. A single file reports its own result;
// a selection gets one summary at the end, and cancelling stops the rest.
async function convertFilesToPdf(
  context: vscode.ExtensionContext,
  filePaths: string[],
  password?: string,
  mark?: Mark
): Promise<void> {
  const settings = readSettings(vscode.workspace.getConfiguration('notepdf'));
  const batch = filePaths.length > 1;
  const results: ConversionResult[] = [];

  // The log stays in the background; the progress notification is the UI.
  outputChannel.clear();
  for (const [i, filePath] of filePaths.entries()) {
    const fileName = path.basename(filePath);
    const baseName = fileName.replace(/\.(ipynb|md|html)$/i, '');
    const vars = { file: baseName, name: baseName, date: localDate() };
    const counter = batch ? ` (${i + 1}/${filePaths.length})` : '';
    outputChannel.appendLine(`📝 ${vscode.l10n.t('Converting {0} to PDF', fileName)}${counter}`);

    // The notification carries a progress bar and a cancel button; stages add up to 100.
    let cancelled = false;
    const result = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Converting {0} to PDF', fileName) + counter, cancellable: true },
      async (progress, token) => {
        const outcome = await runConversion(context, filePath, password, mark, settings, vars, progress, token, !batch);
        cancelled = outcome === 'cancelled' || token.isCancellationRequested;
        return outcome;
      }
    );
    results.push(result);
    if (cancelled) {
      break;
    }
  }
  if (batch) {
    reportBatch(results, filePaths.length, password !== undefined);
  }
}

type ConversionResult = 'ok' | 'warned' | 'failed' | 'cancelled';

function reportBatch(results: ConversionResult[], total: number, encrypted: boolean): void {
  const converted = results.filter((r) => r === 'ok' || r === 'warned').length;
  const failed = results.filter((r) => r === 'failed').length;
  const warned = results.filter((r) => r === 'warned').length;
  const skipped = total - results.length;
  let summary = encrypted
    ? vscode.l10n.t('Converted {0} of {1} files to PDF (password protected)', converted, total)
    : vscode.l10n.t('Converted {0} of {1} files to PDF', converted, total);
  if (failed > 0) summary += vscode.l10n.t(', {0} failed', failed);
  if (skipped > 0) summary += vscode.l10n.t(', {0} skipped after cancel', skipped);
  if (warned > 0) summary += vscode.l10n.t(', {0} with warnings', warned);
  if (failed > 0 || warned > 0) {
    offerLog(vscode.window.showWarningMessage, `⚠️ ${summary}`);
  } else {
    vscode.window.showInformationMessage(`✅ ${summary}`);
  }
}

// Not awaited by callers: a progress notification must close when they return.
function offerLog(show: (message: string, ...items: string[]) => Thenable<string | undefined>, message: string): void {
  const showLog = vscode.l10n.t('Show Log');
  show(message, showLog).then((choice) => {
    if (choice === showLog) outputChannel.show();
  });
}

async function runConversion(
  context: vscode.ExtensionContext,
  filePath: string,
  password: string | undefined,
  mark: Mark | undefined,
  settings: Settings,
  vars: Record<string, string>,
  progress: vscode.Progress<{ message?: string; increment?: number }>,
  token: vscode.CancellationToken,
  notify: boolean
): Promise<ConversionResult> {
  const fileName = path.basename(filePath);
  try {
    await saveEdits(filePath);
    // producePdf reports fractions 0..1; the notification wants increments summing to 100.
    let reached = 0;
    const { buffer, pages, warnings } = await producePdf(hostFor(context, token), filePath, settings, vars, password, mark, (message, fraction) => {
      const next = Math.round(fraction * 90);
      progress.report({ message, increment: next - reached });
      reached = next;
    });
    progress.report({ message: vscode.l10n.t('Saving…'), increment: 100 - reached });
    if (token.isCancellationRequested) {
      throw new CancelledError();
    }
    const outputPath = await savePdf(filePath, settings, vars, buffer);
    outputChannel.appendLine(
      `✅ ${pages === 1 ? vscode.l10n.t('Saved: {0} (1 page)', outputPath) : vscode.l10n.t('Saved: {0} ({1} pages)', outputPath, pages)}`
    );
    const savedName = path.basename(outputPath);
    const summary = `✅ ${password ? vscode.l10n.t('Converted to PDF (password protected): {0}', savedName) : vscode.l10n.t('Converted to PDF: {0}', savedName)}`;
    if (settings.openAfterConvert) {
      await openSaved(outputPath, (line) => outputChannel.appendLine(line));
    }
    if (!notify) {
      return warnings > 0 ? 'warned' : 'ok';
    }
    if (warnings > 0) {
      offerLog(
        vscode.window.showWarningMessage,
        warnings === 1 ? vscode.l10n.t('{0} — 1 warning', summary) : vscode.l10n.t('{0} — {1} warnings', summary, warnings)
      );
    } else {
      vscode.window.showInformationMessage(summary);
    }
    return warnings > 0 ? 'warned' : 'ok';
  } catch (error) {
    if (token.isCancellationRequested || error instanceof CancelledError) {
      outputChannel.appendLine(`⏹ ${vscode.l10n.t('Cancelled')}`);
      vscode.window.showInformationMessage(vscode.l10n.t('Cancelled: {0}', fileName));
      return 'cancelled';
    }
    const message = messageOf(error);
    outputChannel.appendLine(`❌ ${vscode.l10n.t('Error: {0}', message)}`);
    if (notify) {
      offerLog(vscode.window.showErrorMessage, vscode.l10n.t('PDF conversion failed: {0}', message));
    }
    return 'failed';
  }
}

function hostFor(context: vscode.ExtensionContext, token: vscode.CancellationToken): Host {
  return {
    mediaDir: context.asAbsolutePath('media'),
    log: (line) => outputChannel.appendLine(line),
    isCancelled: () => token.isCancellationRequested,
    capture: (params, onProgress) => captureInWebview(context, params, token, onProgress),
  };
}

async function captureInWebview(
  context: vscode.ExtensionContext,
  params: CaptureParams,
  token: vscode.CancellationToken,
  onProgress: (done: number, total: number) => void
): Promise<CaptureResult> {
  const panel = vscode.window.createWebviewPanel(
    'ipynbPdfRenderer',
    vscode.l10n.t('Converting to PDF…'),
    { viewColumn: vscode.ViewColumn.Active, preserveFocus: true },
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [],
    }
  );

  let html: string;
  try {
    html = await buildCaptureHtml(context.asAbsolutePath('media'), params);
  } catch (error) {
    panel.dispose();
    throw error;
  }

  const timeoutSeconds = params.settings.renderTimeoutSeconds;
  return new Promise((resolve, reject) => {
    const disposables: vscode.Disposable[] = [];
    const finish = (settle: () => void) => {
      clearTimeout(timeout);
      disposables.forEach((d) => d.dispose());
      panel.dispose();
      settle();
    };
    const timeout = setTimeout(
      () => finish(() => reject(new Error(vscode.l10n.t('Rendering timed out after {0}s (notepdf.renderTimeoutSeconds)', timeoutSeconds)))),
      timeoutSeconds * 1000
    );

    disposables.push(
      panel.webview.onDidReceiveMessage((msg) => {
        if (msg?.type === 'progress') {
          onProgress(Number(msg.done), Number(msg.total));
        } else if (msg?.type === 'result') {
          finish(() => resolve(captureResult(msg)));
        } else if (msg?.type === 'error') {
          finish(() => reject(captureError(msg)));
        }
      }),
      token.onCancellationRequested(() => finish(() => reject(new CancelledError()))),
      // Closing the panel by hand also cancels.
      panel.onDidDispose(() => finish(() => reject(new CancelledError())))
    );

    panel.webview.html = html;
  });
}

export function deactivate() {}
