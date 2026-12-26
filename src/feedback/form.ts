import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { randomUUID } from 'crypto';
import { APP_NAME, COMMAND } from './config';
import {
  Account,
  DeviceCode,
  Draft,
  DraftFile,
  EMPTY_DRAFT,
  FeedbackError,
  Issue,
  ISSUES_PAGE,
  Job,
  MaybeRegistered,
  REVOKE_PAGE,
  send,
  setTranslator,
} from './github';
import { FileLock } from './lock';
import { HostMessage, Part, viewHtml, ViewMessage } from './view';

const SAVE_DELAY_MS = 300;

export function registerFeedback(context: vscode.ExtensionContext): void {
  setTranslator(vscode.l10n.t);
  const form = new FeedbackForm(context);
  context.subscriptions.push(form, vscode.commands.registerCommand(COMMAND, () => form.open()));
}

// The form and the attempt to send it. The attempt outlives the tab, because an
// extension cannot keep a tab from closing once the request has left.
class FeedbackForm implements vscode.Disposable {
  private readonly about: string;
  private readonly account: Account;
  private readonly drafts: DraftFile;
  // One window at a time has the form, so two cannot overwrite the draft or send it twice.
  private readonly formLock: FileLock;
  private panel?: vscode.WebviewPanel;
  private job?: Job;
  private code?: DeviceCode;
  private draft: Draft = EMPTY_DRAFT;
  private saveTimer?: NodeJS.Timeout;
  private status: Part[] = [];
  private signedIn = false;

  constructor(context: vscode.ExtensionContext) {
    const dir = context.globalStorageUri.fsPath;
    this.about = `${APP_NAME} ${context.extension.packageJSON.version} · ${osName()}`;
    // SecretStorage is shared with remote windows, but the lock files are not,
    // so each remote host signs in on its own.
    const host = vscode.env.remoteName ? `@${vscode.env.remoteName}:${os.hostname()}` : '';
    this.account = new Account(context.secrets, `feedback.github${host}`, dir);
    this.drafts = new DraftFile(path.join(dir, 'feedback-draft.json'));
    this.formLock = new FileLock(path.join(dir, 'feedback-form.lock'));
  }

  open(): void {
    if (this.panel) {
      this.panel.reveal();
      return;
    }
    if (!this.job) {
      let free: boolean;
      try {
        free = this.formLock.tryAcquire();
      } catch (error) {
        void cannotOpen(error);
        return;
      }
      if (!free) {
        vscode.window.showInformationMessage(vscode.l10n.t('Send Feedback is already open in another VS Code window.'));
        return;
      }
      this.draft = this.drafts.load();
      this.status = this.draft.uncertain
        ? [{ text: `${vscode.l10n.t('The result of your last message never arrived.')} ` }, ...maybeRegistered()]
        : [];
    }
    this.panel = vscode.window.createWebviewPanel('feedback', vscode.l10n.t('Send Feedback'), vscode.ViewColumn.Active, {
      enableScripts: true,
      localResourceRoots: [],
    });
    this.panel.webview.onDidReceiveMessage((message: ViewMessage) => this.receive(message));
    this.panel.onDidDispose(() => this.closed());
    this.panel.webview.html = viewHtml(
      {
        language: vscode.env.language,
        heading: vscode.l10n.t('Send Feedback'),
        notice: vscode.l10n.t(
          "This will be posted as a public issue in this app's GitHub repository. Anyone can see the title, the description and the GitHub account that sent it, so do not include passwords or personal information."
        ),
        title: vscode.l10n.t('Title'),
        titleHint: vscode.l10n.t('A one-line summary'),
        body: vscode.l10n.t('Description'),
        bodyHint: vscode.l10n.t('What were you doing, and what was inconvenient?'),
        about: vscode.l10n.t('Also sent (nothing else): {0}', this.about),
        signIn: vscode.l10n.t(
          'You need to sign in to GitHub. Enter this code on the page opened in your browser and allow access; sending then continues.'
        ),
        copyCode: vscode.l10n.t('Copy code'),
        openBrowser: vscode.l10n.t('Open browser again'),
        signOut: vscode.l10n.t('Sign out'),
        send: vscode.l10n.t('Send'),
      },
      randomUUID()
    );
    void this.checkAccount();
  }

  dispose(): void {
    this.stop();
    this.formLock.release();
  }

  private receive(message: ViewMessage): void {
    switch (message.type) {
      case 'ready': // also when the tab is shown again after being hidden
        this.showText();
        this.render();
        break;
      case 'edit':
        if (!this.job) {
          this.draft = { ...this.draft, title: message.title, body: message.body };
          clearTimeout(this.saveTimer);
          this.saveTimer = setTimeout(() => this.saveDraft(), SAVE_DELAY_MS);
        }
        break;
      case 'send':
        void this.send();
        break;
      case 'close':
        if (!this.job) {
          this.panel?.dispose();
        } else if (this.stop()) {
          this.show([{ text: vscode.l10n.t('Cancelled. Your text is still here.') }]);
        }
        break;
      case 'signOut':
        void this.signOut();
        break;
      case 'copyCode':
        if (this.code) {
          void vscode.env.clipboard.writeText(this.code.userCode);
          this.show([{ text: vscode.l10n.t('Code copied. Waiting for you to finish signing in in the browser…') }]);
        }
        break;
      case 'openBrowser':
        this.openBrowser();
        break;
    }
  }

  // -------------------------------------------------------------------------
  // Sending
  // -------------------------------------------------------------------------

  private async send(): Promise<void> {
    const agreed = !this.draft.uncertain || (await this.confirmAgain());
    if (!agreed || this.job || !this.panel || !this.draft.title.trim()) {
      this.render();
      return;
    }
    const job = (this.job = new Job());
    this.saveDraft();
    this.show([{ text: vscode.l10n.t('Checking the GitHub sign-in…') }]);
    let result: Issue | FeedbackError;
    try {
      result = await send(this.account, job, this.drafts, this.draft, this.about, (code) => {
        if (this.job === job) {
          this.progress(code);
        }
      });
    } catch (error) {
      result = error instanceof FeedbackError ? error : unexpected(job);
    }
    if (this.job === job) {
      this.finished(result);
    }
  }

  private progress(code?: DeviceCode): void {
    this.code = code;
    this.show([
      { text: code ? vscode.l10n.t('Waiting for you to finish signing in in the browser…') : vscode.l10n.t('Sending to GitHub…') },
    ]);
    this.openBrowser();
  }

  private finished(result: Issue | FeedbackError): void {
    this.endJob();
    if (!(result instanceof FeedbackError)) {
      this.clearDraft();
      this.show([
        { text: `${vscode.l10n.t('Sent.')} ` },
        { text: vscode.l10n.t('View issue #{0}', result.number), href: result.url },
      ]);
    } else if (result instanceof MaybeRegistered) {
      this.draft = { ...this.draft, uncertain: true };
      this.show([{ text: `${result.message} ` }, ...maybeRegistered()]);
    } else {
      this.show([{ text: `${result.message}\n${vscode.l10n.t('Your text is still here.')}` }]);
    }
    if (!this.panel) {
      this.formLock.release();
      void this.notify(result);
    }
  }

  // The tab was closed while the request was on its way.
  private async notify(result: Issue | FeedbackError): Promise<void> {
    const message = this.status.map((part) => part.text).join('');
    const failed = result instanceof FeedbackError;
    const button = failed ? vscode.l10n.t('View issues') : vscode.l10n.t('View issue #{0}', result.number);
    const show = failed ? vscode.window.showWarningMessage : vscode.window.showInformationMessage;
    if ((await show(message, button)) === button) {
      openUrl(failed ? ISSUES_PAGE : result.url);
    }
  }

  private async confirmAgain(): Promise<boolean> {
    const view = vscode.l10n.t('View issues');
    const again = vscode.l10n.t('Send again');
    const clear = vscode.l10n.t('It was registered, clear my text');
    const choice = await vscode.window.showWarningMessage(
      vscode.l10n.t('Your last message may already be registered.'),
      { modal: true, detail: vscode.l10n.t('Sending again may create the same issue twice. Check the issue list first.') },
      view,
      again,
      clear
    );
    if (choice === view) {
      openUrl(ISSUES_PAGE);
    } else if (choice === clear) {
      this.clearDraft();
      this.show([]);
    }
    return choice === again;
  }

  // Cancels the attempt and keeps the text. False once the request has left:
  // then the draft on disk already says "may be registered" and must stay so.
  private stop(): boolean {
    if (this.job && !this.job.cancel()) {
      return false;
    }
    this.endJob();
    this.saveDraft();
    return true;
  }

  private endJob(): void {
    this.job = undefined;
    this.code = undefined;
    void this.checkAccount();
  }

  private closed(): void {
    this.panel = undefined;
    if (this.stop()) {
      this.formLock.release();
    }
  }

  // -------------------------------------------------------------------------
  // Draft, account and view
  // -------------------------------------------------------------------------

  private saveDraft(): void {
    clearTimeout(this.saveTimer);
    this.drafts.save(this.draft);
  }

  private clearDraft(): void {
    this.draft = EMPTY_DRAFT;
    this.saveDraft();
    this.showText();
  }

  private async checkAccount(): Promise<void> {
    this.signedIn = await this.account.signedIn();
    this.render();
  }

  private async signOut(): Promise<void> {
    if (this.job) {
      return;
    }
    let done: string;
    try {
      await this.account.signOut();
      done = vscode.l10n.t('The sign-in on this computer was removed.');
    } catch {
      done = vscode.l10n.t('The sign-in could not be removed from the credential store of this computer.');
    }
    await this.checkAccount();
    this.show([
      { text: `${done} ` },
      ...withLink((link) => vscode.l10n.t('To also withdraw the access given to the app, revoke it in {0}.', link), vscode.l10n.t('GitHub settings'), REVOKE_PAGE),
    ]);
  }

  private openBrowser(): void {
    if (this.code) {
      openUrl(this.code.url);
    }
  }

  private show(status: Part[]): void {
    this.status = status;
    this.render();
  }

  private showText(): void {
    this.post({ type: 'text', title: this.draft.title, body: this.draft.body });
  }

  private render(): void {
    const busy = this.job !== undefined;
    let account = vscode.l10n.t('Not signed in to GitHub (you sign in when sending)');
    let accountHint = '';
    if (this.signedIn && this.account.saved) {
      account = vscode.l10n.t('Signed in to GitHub');
    } else if (this.signedIn) {
      account = vscode.l10n.t('Signed in to GitHub (until the app quits)');
      accountHint = vscode.l10n.t('The credential store of this computer is not available, so the sign-in was not saved.');
    }
    this.post({
      type: 'state',
      state: {
        busy,
        code: this.code?.userCode ?? '',
        status: this.status,
        account,
        accountHint,
        signedIn: this.signedIn,
        closeLabel: busy ? vscode.l10n.t('Cancel') : vscode.l10n.t('Close'),
        canClose: !this.job?.posting,
      },
    });
  }

  private post(message: HostMessage): void {
    void this.panel?.webview.postMessage(message);
  }
}

// An error this code does not expect. Its text may hold a token, so it is not shown.
function unexpected(job: Job): FeedbackError {
  return job.posting
    ? new MaybeRegistered(vscode.l10n.t('An unexpected error occurred while sending.'))
    : new FeedbackError(vscode.l10n.t('Not sent because of an unexpected error.'));
}

// The folder of this extension cannot be written to, so neither the lock nor the draft can be kept.
async function cannotOpen(error: unknown): Promise<void> {
  const github = vscode.l10n.t('Write on GitHub');
  const choice = await vscode.window.showErrorMessage(
    vscode.l10n.t(
      'Send Feedback could not be opened because its files cannot be saved on this computer ({0}). Check the free disk space and the folder permissions and try again, or write on GitHub.',
      (error as NodeJS.ErrnoException).code ?? '?'
    ),
    github
  );
  if (choice === github) {
    openUrl(`${ISSUES_PAGE}/new`);
  }
}

function maybeRegistered(): Part[] {
  return withLink(
    (link) => vscode.l10n.t('It may already be registered. Sending again may create the same issue twice, so check the {0} first.', link),
    vscode.l10n.t('issue list'),
    ISSUES_PAGE
  );
}

// Turns the {0} of a translated sentence into a link.
function withLink(sentence: (link: string) => string, text: string, href: string): Part[] {
  const [before, after] = sentence('\0').split('\0');
  return [{ text: before }, { text, href }, { text: after }];
}

function openUrl(url: string): void {
  void vscode.env.openExternal(vscode.Uri.parse(url));
}

// Name and version as the user knows them; os.release() gives the kernel's.
function osName(): string {
  const find = (file: string, pattern: RegExp): string | undefined => {
    try {
      return pattern.exec(fs.readFileSync(file, 'utf-8'))?.[1];
    } catch {
      return undefined;
    }
  };
  switch (process.platform) {
    case 'darwin':
      return `macOS ${find('/System/Library/CoreServices/SystemVersion.plist', /<key>ProductVersion<\/key>\s*<string>([^<]+)/) ?? ''}`.trim();
    case 'win32':
      return `${os.version()} (${os.release()})`;
    default:
      return find('/etc/os-release', /^PRETTY_NAME="?([^"\n]+)/m) ?? `${os.type()} ${os.release()}`;
  }
}
