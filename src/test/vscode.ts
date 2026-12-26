// A stand-in for the vscode module: enough of it to run the extension's
// commands. A webview panel answers a capture page with one blank page unless a
// test sets onHtml.
import { RED_PNG } from './helpers';

export class Uri {
  private constructor(readonly scheme: string, readonly path: string, readonly query = '') {}
  static file = (fsPath: string) => new Uri('file', fsPath);
  static parse = (text: string) => new Uri(text.split(':')[0], text);
  static joinPath = (base: Uri, ...parts: string[]) => new Uri(base.scheme, [base.path, ...parts].join('/'));
  // As VS Code hands a link over: the query already decoded.
  static link = (path: string, query: string) => new Uri('vscode', path, decodeURIComponent(query));
  static other = (scheme: string, path: string) => new Uri(scheme, path);
  get fsPath(): string {
    return this.path;
  }
}

type Listener<T> = (event: T) => void;
class Emitter<T> {
  private listeners = new Set<Listener<T>>();
  event = (listener: Listener<T>) => {
    this.listeners.add(listener);
    return { dispose: () => this.listeners.delete(listener) };
  };
  fire(value: T): void {
    [...this.listeners].forEach((listener) => listener(value));
  }
}

export class Panel {
  messages = new Emitter<unknown>();
  disposed = new Emitter<void>();
  closed = false;
  active = false;
  visible = true;
  viewColumn = 1;
  pages: string[] = []; // every html it was given
  options = {};
  iconPath: unknown;
  constructor(readonly viewType: string) {}
  webview = Object.defineProperty({ cspSource: 'csp:', options: {}, onDidReceiveMessage: this.messages.event } as Record<string, unknown>, 'html', {
    set: (html: string) => {
      this.pages.push(html);
      setImmediate(() => void state.onHtml(this, html));
    },
  });
  onDidDispose = this.disposed.event;
  reveal = () => undefined;
  dispose = () => {
    if (!this.closed) {
      this.closed = true;
      this.disposed.fire();
    }
  };
}

const blankPage = (panel: Panel) => panel.messages.fire({ type: 'result', pages: [`data:image/png;base64,${RED_PNG.toString('base64')}`], texts: [[]], outline: [], warnings: [] });

export class Token {
  private emitter = new Emitter<void>();
  isCancellationRequested = false;
  onCancellationRequested = this.emitter.event;
  cancel(): void {
    this.isCancellationRequested = true;
    this.emitter.fire();
  }
}

export const state = {
  onHtml: blankPage as (panel: Panel, html: string) => unknown,
  onProgress: (() => undefined) as (message: string, token: Token) => void,
  config: {} as Record<string, unknown>,
  shown: [] as string[], // 'error: …', 'warning: …', 'information: …'
  log: [] as string[],
  panels: [] as Panel[],
  opened: [] as string[],
  openExternal: (() => true) as () => boolean,
  commands: {} as Record<string, (...args: unknown[]) => unknown>,
  linkHandler: undefined as undefined | { handleUri(uri: Uri): Promise<void> },
  editorProvider: undefined as undefined | { resolveCustomTextEditor(document: unknown, panel: unknown): Promise<void> },
  reset(): void {
    Object.assign(state, { onHtml: blankPage, onProgress: () => undefined, config: {}, shown: [], log: [], panels: [], opened: [], openExternal: () => true });
    Object.assign(window, { activeTextEditor: undefined });
    window.tabGroups.activeTabGroup.activeTab = undefined;
    Object.assign(workspace, { textDocuments: [], notebookDocuments: [], workspaceFolders: [] });
  },
};

const show = (kind: string) => (message: string) => {
  state.shown.push(`${kind}: ${message}`);
  return Promise.resolve(undefined);
};
const nothing = { dispose: () => undefined };

export const window = {
  activeTextEditor: undefined as unknown,
  activeNotebookEditor: undefined,
  tabGroups: { activeTabGroup: { activeTab: undefined as unknown } },
  createOutputChannel: () => ({ appendLine: (line: string) => state.log.push(line), clear: () => undefined, show: () => undefined }),
  showErrorMessage: show('error'),
  showWarningMessage: show('warning'),
  showInformationMessage: show('information'),
  showInputBox: () => Promise.resolve(undefined),
  showQuickPick: () => Promise.resolve(undefined),
  withProgress: (_options: unknown, work: (progress: unknown, token: Token) => Promise<unknown>) => {
    const token = new Token();
    return work({ report: ({ message }: { message: string }) => state.onProgress(message, token) }, token);
  },
  createWebviewPanel: (viewType: string) => {
    const panel = new Panel(viewType);
    state.panels.push(panel);
    return panel;
  },
  registerCustomEditorProvider: (_type: string, provider: typeof state.editorProvider) => ((state.editorProvider = provider), nothing),
  registerUriHandler: (handler: typeof state.linkHandler) => ((state.linkHandler = handler), nothing),
};

const change = new Emitter<{ document: { uri: Uri } }>();
export const workspace = {
  isTrusted: true,
  textDocuments: [] as unknown[],
  notebookDocuments: [] as unknown[],
  workspaceFolders: [] as unknown[],
  changed: change,
  onDidChangeTextDocument: change.event,
  onDidChangeConfiguration: () => nothing,
  onDidGrantWorkspaceTrust: () => nothing,
  getConfiguration: (section?: string) => ({
    get: (key: string, fallback: unknown) => state.config[`${section}.${key}`] ?? fallback,
    inspect: () => undefined,
    update: () => Promise.resolve(),
  }),
};

export const commands = {
  registerCommand: (name: string, run: (...args: unknown[]) => unknown) => ((state.commands[name] = run), nothing),
  executeCommand: (name: string, ...args: unknown[]) => Promise.resolve(state.commands[name]?.(...args)),
};
export const env = {
  openExternal: (uri: Uri) => {
    state.opened.push(uri.fsPath);
    return Promise.resolve().then(() => state.openExternal());
  },
};
export const l10n = {
  t: (message: string, ...args: unknown[]) => message.replace(/\{(\d+)\}/g, (_, i: string) => String(args[Number(i)])),
};
export const ViewColumn = { Active: -1 };
export const ProgressLocation = { Notification: 15 };
export const ConfigurationTarget = { Global: 1, Workspace: 2 };
export const ExtensionKind = { UI: 1, Workspace: 2 };
