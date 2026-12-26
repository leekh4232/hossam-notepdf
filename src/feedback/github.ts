// GitHub sign-in (device flow) and issue creation, without vscode so it can be
// tested from plain Node. Behaviour follows docs/feedback-spec.md in the
// hossam-repo-sync repository. Tokens and device codes never go into messages:
// those hold only the texts below and GitHub's own "message".
import * as fs from 'fs';
import * as https from 'https';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { CLIENT_ID, REPO } from './config';
import { FileLock } from './lock';

export const ISSUES_PAGE = `https://github.com/${REPO}/issues`;
export const REVOKE_PAGE = 'https://github.com/settings/apps/authorizations';
export const TITLE_MAX = 256;

const ISSUES_URL = `https://api.github.com/repos/${REPO}/issues`;
const DEVICE_URL = 'https://github.com/login/device/code';
const TOKEN_URL = 'https://github.com/login/oauth/access_token';
const DEVICE_GRANT = 'urn:ietf:params:oauth:grant-type:device_code';
const TIMEOUT_MS = 30_000;
const REFRESH_EARLY_MS = 5 * 60_000;

// Message translator; form.ts installs vscode.l10n.t. The default fills {0}, {1}, …
type Translate = (message: string, ...args: (string | number)[]) => string;
let t: Translate = (message, ...args) => message.replace(/\{(\d+)\}/g, (_, i: string) => String(args[Number(i)]));
export function setTranslator(translate: Translate): void {
  t = translate;
}

// The issue was certainly not created.
export class FeedbackError extends Error {}
// Sent, but the answer never came: the issue may exist, so never resend on our own.
export class MaybeRegistered extends FeedbackError {}
export class Cancelled extends FeedbackError {}
class Unreachable extends FeedbackError {}
class Unauthorized extends FeedbackError {}

export interface Issue {
  number: number;
  url: string;
}

// What the user types in the browser. The device_code stays in this file.
export interface DeviceCode {
  userCode: string;
  url: string;
}

// ---------------------------------------------------------------------------
// Draft
// ---------------------------------------------------------------------------

export interface Draft {
  title: string;
  body: string;
  uncertain: boolean; // sent, but we do not know whether it was registered
}

export const EMPTY_DRAFT: Draft = { title: '', body: '', uncertain: false };

export class DraftFile {
  constructor(private readonly file: string) {}

  load(): Draft {
    try {
      const { title, body, uncertain } = JSON.parse(fs.readFileSync(this.file, 'utf-8'));
      const text = (value: unknown): string => (typeof value === 'string' ? value : '');
      return { title: text(title), body: text(body), uncertain: uncertain === true };
    } catch {
      return EMPTY_DRAFT;
    }
  }

  // The text is still in the form when this fails, so a failure stops nothing.
  // Written next to the file and renamed: a full disk leaves the last draft whole.
  save(draft: Draft): void {
    const next = `${this.file}.new`;
    try {
      if (draft.title.trim() || draft.body.trim()) {
        fs.mkdirSync(path.dirname(this.file), { recursive: true });
        fs.writeFileSync(next, JSON.stringify(draft));
        fs.renameSync(next, this.file);
      } else {
        fs.rmSync(this.file, { force: true });
        fs.rmSync(next, { force: true });
      }
    } catch {
      // see above
    }
  }
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

interface Answer {
  status: number;
  headers: NodeJS.Dict<string | string[]>;
  data?: Record<string, unknown>; // undefined when the body is not a JSON object
}

// Failed before the connection was up, so the request never left.
class NotConnected extends Error {}

// https.request instead of fetch: VS Code applies its proxy and certificate
// settings to it, and it never follows a redirect with the token in the header.
function post(url: string, body: string, headers: Record<string, string>): Promise<Answer> {
  return new Promise((resolve, reject) => {
    let connected = false;
    const req = https.request(
      url,
      { method: 'POST', headers: { 'User-Agent': REPO.split('/')[1], 'Content-Length': Buffer.byteLength(body), ...headers } },
      (res) => {
        const status = res.statusCode ?? 0;
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => resolve({ status, headers: res.headers, data: parseObject(Buffer.concat(chunks).toString('utf-8')) }));
        // Cut off in the middle: a failure status alone still tells the reason.
        res.on('error', (error) => (status >= 400 ? resolve({ status, headers: res.headers }) : reject(error)));
      }
    );
    const timer = setTimeout(() => req.destroy(new Error('timeout')), TIMEOUT_MS);
    req.on('close', () => clearTimeout(timer));
    req.on('socket', (socket) => {
      if (socket.connecting) {
        socket.once('secureConnect', () => (connected = true));
      } else {
        connected = true; // a kept-alive or proxied socket is already up
      }
    });
    req.on('error', (error) => reject(connected ? error : new NotConnected()));
    req.end(body);
  });
}

function parseObject(text: string): Record<string, unknown> | undefined {
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : undefined;
  } catch {
    return undefined;
  }
}

// GitHub reports sign-in failures as {"error": …}, often with HTTP 200, so the
// caller gets the answer as it is.
async function postLogin(url: string, fields: Record<string, string>): Promise<Record<string, unknown>> {
  let answer: Answer;
  try {
    answer = await post(url, new URLSearchParams({ client_id: CLIENT_ID, ...fields }).toString(), {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    });
  } catch {
    throw new Unreachable(t('Could not connect to GitHub. Check your internet connection and send again.'));
  }
  const { status, data } = answer;
  if (status === 429 || status >= 500 || (status === 200 && !data)) {
    throw new Unreachable(t('GitHub sign-in is unavailable for the moment (HTTP {0}). Send again a little later.', status));
  }
  if (!data || (status !== 200 && !data.error)) {
    throw new FeedbackError(t('Could not start the GitHub sign-in (HTTP {0}).', status));
  }
  return data;
}

// ---------------------------------------------------------------------------
// One attempt to send
// ---------------------------------------------------------------------------

// Cancelling and starting to post exclude each other. Both are synchronous, so
// the event loop is the lock.
export class Job {
  posting = false; // the issue request is on its way; too late to cancel
  private cancelled = false;
  private wake?: () => void;

  cancel(): boolean {
    if (this.posting) {
      return false;
    }
    this.cancelled = true;
    this.wake?.();
    return true;
  }

  startPost(): void {
    this.check();
    this.posting = true;
  }

  check(): void {
    if (this.cancelled) {
      throw new Cancelled();
    }
  }

  async wait(seconds: number): Promise<void> {
    this.check();
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, seconds * 1000);
      this.wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });
    this.check();
  }
}

// ---------------------------------------------------------------------------
// Sign-in
// ---------------------------------------------------------------------------

interface Tokens {
  access: string;
  accessUntil: number; // ms since the epoch; 0 means it does not expire
  refresh: string;
  refreshUntil: number;
}

function parseTokens(data: Record<string, unknown>): Tokens | undefined {
  if (!data.access_token) {
    return undefined;
  }
  const until = (seconds: unknown): number => (seconds ? Date.now() + Number(seconds) * 1000 : 0);
  return {
    access: String(data.access_token),
    accessUntil: until(data.expires_in),
    refresh: String(data.refresh_token ?? ''),
    refreshUntil: until(data.refresh_token_expires_in),
  };
}

const alive = (until: number, early = 0): boolean => until === 0 || Date.now() < until - early;

// The part of vscode.SecretStorage used here.
export interface SecretStore {
  get(key: string): Thenable<string | undefined>;
  store(key: string, value: string): Thenable<void>;
  delete(key: string): Thenable<void>;
}

const SYNC_TRIES = 20;
const SYNC_SECONDS = 0.1;

// This extension's GitHub sign-in, kept in SecretStorage and nowhere else.
//
// Windows share it, so it is read again every time and changed only under the
// lock: refreshing twice at once would leave one window with dead tokens.
// SecretStorage reaches the other windows a moment after the lock is released.
// The stamp file therefore names the newest stored value (a random ID, or empty
// when signed out), and a window seeing another value waits for it.
export class Account {
  private memory?: Tokens; // only when SecretStorage failed; lost when VS Code quits
  private readonly lock: FileLock;
  private readonly stampFile: string;

  constructor(private readonly secrets: SecretStore, private readonly key: string, dir: string) {
    this.lock = new FileLock(path.join(dir, 'feedback-login.lock'));
    this.stampFile = path.join(dir, 'feedback-login.stamp');
  }

  get saved(): boolean {
    return !this.memory;
  }

  async signedIn(): Promise<boolean> {
    try {
      return !!this.memory || (this.readStamp() !== '' && (await this.secrets.get(this.key)) !== undefined);
    } catch {
      return false;
    }
  }

  // A usable token, refreshed if needed. undefined when the user must sign in.
  token(job: Job): Promise<string | undefined> {
    return this.lock.run(
      async () => {
        const tokens = await this.load();
        if (!tokens || alive(tokens.accessUntil, REFRESH_EARLY_MS)) {
          return tokens?.access;
        }
        const fresh =
          tokens.refresh && alive(tokens.refreshUntil)
            ? parseTokens(await postLogin(TOKEN_URL, { grant_type: 'refresh_token', refresh_token: tokens.refresh }))
            : undefined;
        await this.keep(fresh);
        return fresh?.access;
      },
      (seconds) => job.wait(seconds)
    );
  }

  // Device flow: hands the code to onCode and waits until the user is done in the browser.
  async signIn(job: Job, onCode: (code: DeviceCode) => void): Promise<string> {
    const device = await postLogin(DEVICE_URL, {});
    job.check();
    const url = String(device.verification_uri ?? '');
    if (!device.device_code || !device.user_code || !url.startsWith('https://github.com/')) {
      throw new FeedbackError(loginError(device.error));
    }
    const deadline = Date.now() + (Number(device.expires_in) || 900) * 1000;
    let interval = Number(device.interval) || 5;
    onCode({ userCode: String(device.user_code), url });
    for (;;) {
      await job.wait(interval);
      if (Date.now() >= deadline) {
        throw new FeedbackError(loginError('expired_token'));
      }
      let answer: Record<string, unknown>;
      try {
        answer = await postLogin(TOKEN_URL, { device_code: String(device.device_code), grant_type: DEVICE_GRANT });
      } catch (error) {
        if (!(error instanceof Unreachable)) {
          throw error;
        }
        interval += 5; // perhaps a short outage: keep asking, slower, until the code expires
        continue;
      }
      job.check();
      const tokens = parseTokens(answer);
      if (tokens) {
        await this.lock.run(
          () => {
            job.check(); // a token that arrives after cancelling is dropped
            return this.keep(tokens);
          },
          (seconds) => job.wait(seconds)
        );
        return tokens.access;
      }
      if (answer.error === 'slow_down') {
        interval = Math.max(interval + 5, Number(answer.interval) || 0);
      } else if (answer.error !== 'authorization_pending') {
        throw new FeedbackError(loginError(answer.error));
      }
    }
  }

  // Forgets the sign-in on this computer. Rejects when SecretStorage cannot delete it.
  signOut(): Promise<void> {
    return this.lock.run(() => this.clear());
  }

  // Drops a token GitHub refused, unless another window has replaced it already.
  discard(access: string): Promise<void> {
    return this.lock.run(async () => {
      if ((await this.load())?.access === access) {
        await this.keep(undefined);
      }
    });
  }

  private async load(): Promise<Tokens | undefined> {
    if (this.memory) {
      return this.memory;
    }
    const stamp = this.readStamp();
    if (stamp === '') {
      return undefined;
    }
    for (let tries = 1; ; tries++) {
      let stored: (Tokens & { stamp: string }) | undefined;
      try {
        stored = JSON.parse((await this.secrets.get(this.key)) ?? '');
      } catch {
        // Not readable: sign in again.
      }
      if (stamp === undefined || stored?.stamp === stamp || tries === SYNC_TRIES) {
        return stored;
      }
      await new Promise((resolve) => setTimeout(resolve, SYNC_SECONDS * 1000));
    }
  }

  private async keep(tokens: Tokens | undefined): Promise<void> {
    if (tokens) {
      try {
        const stamp = randomUUID();
        await this.secrets.store(this.key, JSON.stringify({ ...tokens, stamp }));
        fs.writeFileSync(this.stampFile, stamp);
        this.memory = undefined;
        return;
      } catch {
        // Not written to a file instead: remembered until VS Code quits.
      }
    }
    try {
      await this.clear(); // the old tokens are dead
    } catch {
      // The empty stamp already marks them as gone.
    }
    this.memory = tokens;
  }

  private async clear(): Promise<void> {
    this.memory = undefined;
    fs.writeFileSync(this.stampFile, '');
    await this.secrets.delete(this.key);
  }

  private readStamp(): string | undefined {
    try {
      return fs.readFileSync(this.stampFile, 'utf-8');
    } catch {
      return undefined;
    }
  }
}

function loginError(error: unknown): string {
  switch (error) {
    case 'expired_token':
      return t('The sign-in code has expired. Send again to get a new code.');
    case 'access_denied':
      return t('The sign-in was cancelled on GitHub. Send again to get a new code.');
    case 'device_flow_disabled':
      return t('GitHub sign-in is turned off for this app. The developer has to fix the setting.');
    case 'incorrect_client_credentials':
      return t('The GitHub sign-in of this app is not set up correctly. The developer has to fix it.');
    default:
      return error ? t('GitHub sign-in failed ({0}).', String(error)) : t('GitHub sign-in failed.');
  }
}

// ---------------------------------------------------------------------------
// Issue
// ---------------------------------------------------------------------------

// about (app version and operating system) is all that is added to the text.
export function issueBody(body: string, about: string): string {
  return `${body.trim()}\n\n---\n\n${about}`.trimStart();
}

async function createIssue(token: string, title: string, body: string): Promise<Issue> {
  const unknown = (): MaybeRegistered =>
    new MaybeRegistered(t('GitHub did not answer, so it is not known whether the issue was created.'));
  let answer: Answer;
  try {
    answer = await post(ISSUES_URL, JSON.stringify({ title, body }), {
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2026-03-10',
      Authorization: `Bearer ${token}`,
    });
  } catch (error) {
    if (error instanceof NotConnected) {
      throw new FeedbackError(t('Not sent: could not connect to GitHub. Check your internet connection and send again.'));
    }
    throw unknown();
  }
  const { status, headers, data } = answer;
  if (status < 300) {
    const url = String(data?.html_url ?? '');
    if (typeof data?.number !== 'number' || !url.startsWith('https://github.com/')) {
      throw unknown();
    }
    return { number: data.number, url };
  }
  if (status >= 500) {
    throw unknown(); // may have failed after creating the issue
  }
  if (status === 401) {
    throw new Unauthorized(t('GitHub did not accept the sign-in. Sign out and send again.'));
  }
  const limited = status === 429 || (status === 403 && (headers['retry-after'] !== undefined || headers['x-ratelimit-remaining'] === '0'));
  const reason = limited
    ? t('GitHub blocked the request for the moment because of too many requests. Send again a little later (HTTP {0}).', status)
    : refusal(status);
  const message = String(data?.message ?? '').slice(0, 300);
  throw new FeedbackError(message ? `${reason}\n${t("GitHub's answer: {0}", message)}` : reason);
}

function refusal(status: number): string {
  switch (status) {
    case 403:
      return t('GitHub says this account cannot create the issue. The permissions of the app or limits on the repository or account may be the cause (HTTP {0}).', status);
    case 404:
      return t('The repository was not found, or this sign-in cannot create issues in it (HTTP {0}).', status);
    case 410:
      return t('This repository does not accept issues at the moment (HTTP {0}).', status);
    case 422:
      return t('GitHub did not accept the title or the description (HTTP {0}).', status);
    default:
      return t('GitHub did not accept the request (HTTP {0}).', status);
  }
}

// Signs in if needed, then creates the issue. progress gets the code to show,
// and undefined once the request is about to leave.
export async function send(
  account: Account,
  job: Job,
  drafts: DraftFile,
  draft: Draft,
  about: string,
  progress: (code?: DeviceCode) => void
): Promise<Issue> {
  let token = await account.token(job);
  let signedInNow = !token;
  for (;;) {
    token ??= await account.signIn(job, progress);
    job.startPost();
    progress();
    // Written before the answer, so that the next start knows if VS Code quits now.
    drafts.save({ ...draft, uncertain: true });
    try {
      const issue = await createIssue(token, draft.title.trim(), issueBody(draft.body, about));
      drafts.save(EMPTY_DRAFT);
      return issue;
    } catch (error) {
      if (error instanceof MaybeRegistered || !(error instanceof FeedbackError)) {
        throw error;
      }
      drafts.save(draft); // certainly not registered: back to how it was
      job.posting = false;
      if (!(error instanceof Unauthorized) || signedInNow) {
        throw error;
      }
      await account.discard(token);
      token = undefined;
      signedInNow = true;
    }
  }
}
