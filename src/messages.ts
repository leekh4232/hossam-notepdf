// Message translator shared by the pipelines, which know nothing of vscode.
// The extension installs vscode.l10n.t; the default fills {0}, {1}, … so the
// CLI and plain Node work too.
type Translate = (message: string, ...args: (string | number)[]) => string;

let translate: Translate = (message, ...args) =>
  message.replace(/\{(\d+)\}/g, (whole, i: string) => (Number(i) < args.length ? String(args[Number(i)]) : whole));

export function setTranslator(next: Translate): void {
  translate = next;
}

export const t: Translate = (message, ...args) => translate(message, ...args);

// The user stopped the work (a cancel button, a dismissed prompt, a closed tab).
export class CancelledError extends Error {
  constructor() {
    super('Cancelled');
  }
}

// What went wrong, in words the user can act on.
export function messageOf(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const { code, path = '' } = error as NodeJS.ErrnoException;
  switch (code) {
    case 'ENOENT':
      return t('File or folder not found: {0}', path);
    case 'EACCES':
    case 'EPERM':
    case 'EROFS':
      return t('No permission to read or write: {0}', path);
    case 'EISDIR':
      return t('This is a folder, not a file.');
    case 'ENOSPC':
      return t('The disk is full. Free some space and try again.');
    case 'ENAMETOOLONG':
      return t('The file name is too long: {0}', path);
    default:
      return error.message;
  }
}
