// The manifest declares "limited" support for untrusted workspaces: the menus
// stay visible, but converting and previewing wait for trust, because they run
// scripts in the document and read and write the files its settings name.
import * as vscode from 'vscode';

export function requireTrust(): boolean {
  if (vscode.workspace.isTrusted) {
    return true;
  }
  const manage = vscode.l10n.t('Manage Workspace Trust');
  vscode.window
    .showWarningMessage(vscode.l10n.t('Hossam NotePDF works only in trusted folders. If you trust this folder, trust it and run the command again.'), manage)
    .then((choice) => {
      if (choice === manage) void vscode.commands.executeCommand('workbench.trust.manage');
    });
  return false;
}
