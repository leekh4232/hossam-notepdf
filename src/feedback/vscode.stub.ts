// The parts of vscode that form.ts touches, for form.test.ts.
export const commands = {
  run: {} as Record<string, () => void>,
  registerCommand(name: string, callback: () => void) {
    commands.run[name] = callback;
    return { dispose: () => undefined };
  },
};
export const window = {
  errors: [] as string[],
  showErrorMessage(message: string, button: string): Promise<string> {
    window.errors.push(message);
    return Promise.resolve(button);
  },
};
export const env = {
  opened: [] as string[],
  openExternal: (url: string) => env.opened.push(url),
};
export const Uri = { parse: (url: string) => url };
export const ViewColumn = { Active: -1 };
export const ExtensionKind = { UI: 1, Workspace: 2 };
export const l10n = {
  t: (message: string, ...args: unknown[]) => message.replace(/\{(\d+)\}/g, (_, i: string) => String(args[Number(i)])),
};
