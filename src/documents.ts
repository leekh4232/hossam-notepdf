// What the commands share about the files open in VS Code.
import * as vscode from 'vscode';
import * as path from 'path';
import { messageOf } from './messages';

// Open Markdown previews by file: the command's tab (one per file) and any
// number of Hossam NotePDF editors.
export const previews = new Map<string, Set<vscode.WebviewPanel>>();

// The file a command works on: the clicked one with every selected one from the
// explorer; other menus pass one Uri, and notebook cell menus a cell context, so
// fall back to the file of the active tab.
export function commandTargets(arg: unknown, selected: unknown): string[] {
  if (Array.isArray(selected) && selected.length > 0 && selected.every((u) => u instanceof vscode.Uri)) {
    return (selected as vscode.Uri[]).map((u) => u.fsPath);
  }
  const file = arg instanceof vscode.Uri ? arg.fsPath : activeFile();
  return file ? [file] : [];
}

function activeFile(): string | undefined {
  const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input as { uri?: vscode.Uri } | undefined;
  if (input?.uri instanceof vscode.Uri) {
    return input.uri.fsPath;
  }
  const previewed = [...previews].find(([, panels]) => [...panels].some((panel) => panel.active));
  return previewed?.[0] ?? vscode.window.activeTextEditor?.document.uri.fsPath;
}

export function openText(filePath: string): vscode.TextDocument | undefined {
  // A diff opens an older version of the file under the same path.
  return vscode.workspace.textDocuments.find((doc) => doc.uri.scheme === 'file' && doc.uri.fsPath === filePath);
}

// The commands read the file from disk, so unsaved edits are saved first.
export async function saveEdits(filePath: string): Promise<void> {
  const open = openText(filePath) ?? vscode.workspace.notebookDocuments.find((doc) => doc.uri.scheme === 'file' && doc.uri.fsPath === filePath);
  if (open?.isDirty && !(await open.save())) {
    throw new Error(vscode.l10n.t('The unsaved changes could not be saved: {0}', path.basename(filePath)));
  }
}

// The PDF is saved by now, so a viewer that does not open is no failed conversion.
export async function openSaved(filePath: string, log: (line: string) => void): Promise<void> {
  let reason = '';
  try {
    if (await vscode.env.openExternal(vscode.Uri.file(filePath))) {
      return;
    }
  } catch (error) {
    reason = messageOf(error);
  }
  const message = vscode.l10n.t('The PDF is saved but could not be opened: {0}', path.basename(filePath));
  log(`⚠️ ${message}${reason ? ` (${reason})` : ''}`);
  vscode.window.showWarningMessage(message);
}

// The "with Password" commands use the configured default and prompt only when it
// is empty. The plain commands never encrypt, even if a default is set.
export async function resolvePassword(): Promise<string | undefined> {
  // A password of digits may stand in settings.json without its quotes.
  const configured = String(vscode.workspace.getConfiguration('notepdf').get<string | number>('pdfPassword', ''));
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
