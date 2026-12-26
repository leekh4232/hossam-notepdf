// Runs against a fake GitHub on this computer: npm run test:feedback
// Needs openssl for the throwaway certificate. Never reaches the real GitHub.
import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import { AddressInfo } from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import https = require('https');
import diskFs = require('fs');
import { CLIENT_ID, REPO } from './config';
import { Account, Cancelled, DeviceCode, Draft, DraftFile, EMPTY_DRAFT, FeedbackError, Issue, issueBody, Job, MaybeRegistered, SecretStore, send } from './github';
import { FileLock } from './lock';

// 'drop': the request arrives, no answer. 'refused': no connection at all.
type Reply = 'drop' | 'refused' | { status?: number; body: unknown; headers?: Record<string, string> };

const CODE = { body: { device_code: 'DEV-SECRET', user_code: 'ABCD-1234', verification_uri: 'https://github.com/login/device', expires_in: 900, interval: 5 } };
const TOKEN = { body: { access_token: 'ghu_new', expires_in: 28800, refresh_token: 'ghr_new', refresh_token_expires_in: 15897600 } };
const CREATED = { status: 201, body: { number: 12, html_url: `https://github.com/${REPO}/issues/12` } };
const PENDING = { body: { error: 'authorization_pending' } };
const DRAFT: Draft = { title: '제목', body: '내용', uncertain: false };
const UNCERTAIN: Draft = { ...DRAFT, uncertain: true };
const ABOUT = 'App 1.0 · OS 1';
const KEY = 'login';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-test-'));
const realRequest = https.request;
let server: https.Server;
let replies: Reply[] = [];
let calls: { url: string; body: string; headers: NodeJS.Dict<string | string[]> }[] = [];
let waits: number[] = [];
let dir = '';
let drafts: DraftFile;

class Secrets implements SecretStore {
  value?: string;
  broken = false;
  private use<T>(result: () => T): Promise<T> {
    return this.broken ? Promise.reject(new Error('locked')) : Promise.resolve(result());
  }
  get = () => this.use(() => this.value);
  store = (_key: string, value: string) => this.use(() => void (this.value = value));
  delete = () => this.use(() => void (this.value = undefined));
}

function signedIn(accessLeft = 3600, refreshLeft = 86400): Secrets {
  const secrets = new Secrets();
  const now = Date.now();
  secrets.value = JSON.stringify({ access: 'ghu_old', accessUntil: now + accessLeft * 1000, refresh: 'ghr_old', refreshUntil: now + refreshLeft * 1000 });
  return secrets;
}

const stored = (secrets: Secrets) => JSON.parse(secrets.value ?? '{}');

function run(secrets: SecretStore, { draft = DRAFT, job = new Job(), progress = (() => undefined) as (code?: DeviceCode) => void } = {}): Promise<Issue> {
  return send(new Account(secrets, KEY, dir), job, drafts, draft, ABOUT, progress);
}

before(async () => {
  const [key, cert] = [path.join(root, 'key.pem'), path.join(root, 'cert.pem')];
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      calls.push({ url: `https://${req.headers['x-real-host']}${req.url}`, body, headers: req.headers });
      const reply = replies.shift();
      if (!reply || typeof reply === 'string') {
        req.socket.destroy();
        return;
      }
      res.writeHead(reply.status ?? 200, reply.headers).end(JSON.stringify(reply.body));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  // Every request goes to the fake server, or to a closed port for 'refused'.
  const fake = (url: string, options: https.RequestOptions, onResponse: Parameters<typeof realRequest>[2]) => {
    const { host, pathname } = new URL(url);
    const refused = replies[0] === 'refused';
    if (refused) {
      replies.shift();
    }
    return realRequest(
      { ...options, host: '127.0.0.1', port: refused ? 1 : port, path: pathname, rejectUnauthorized: false, headers: { ...options.headers, 'x-real-host': host } },
      onResponse
    );
  };
  https.request = fake as typeof https.request;
  Job.prototype.wait = async function (seconds) {
    waits.push(seconds);
    await new Promise((resolve) => setImmediate(resolve));
    this.check();
  };
});

after(() => {
  server.closeAllConnections();
  server.close();
  fs.rmSync(root, { recursive: true, force: true });
});

beforeEach(() => {
  [replies, calls, waits] = [[], [], []];
  dir = fs.mkdtempSync(path.join(root, 'case-'));
  drafts = new DraftFile(path.join(dir, 'draft.json'));
});

test('first send signs in, then registers', async () => {
  replies = [CODE, PENDING, { body: { error: 'slow_down', interval: 10 } }, TOKEN, CREATED];
  const secrets = new Secrets();
  const seen: (DeviceCode | undefined)[] = [];
  assert.deepEqual(await run(secrets, { progress: (code) => seen.push(code) }), { number: 12, url: CREATED.body.html_url });
  assert.deepEqual(seen, [{ userCode: 'ABCD-1234', url: 'https://github.com/login/device' }, undefined]);
  assert.deepEqual(waits, [5, 5, 10]);
  assert.equal(stored(secrets).refresh, 'ghr_new');
  assert.equal(calls[0].url, 'https://github.com/login/device/code');
  assert.equal(calls[0].body, `client_id=${CLIENT_ID}`);
  const last = calls[calls.length - 1];
  assert.equal(last.url, `https://api.github.com/repos/${REPO}/issues`);
  assert.equal(last.headers.authorization, 'Bearer ghu_new');
  assert.deepEqual(JSON.parse(last.body), { title: '제목', body: issueBody('내용', ABOUT) });
  assert.deepEqual(drafts.load(), EMPTY_DRAFT);
});

test('sign-in failures give the reason without secrets', async () => {
  for (const [error, text] of [['expired_token', /expired/], ['access_denied', /cancelled on GitHub/], ['odd_error', /odd_error/]] as const) {
    replies = [CODE, { body: { error } }];
    await assert.rejects(run(new Secrets()), (e: Error) => e instanceof FeedbackError && text.test(e.message) && !e.message.includes('DEV-SECRET'));
  }
  replies = [{ status: 400, body: { error: 'device_flow_disabled' } }];
  await assert.rejects(run(new Secrets()), /turned off/);
  replies = [{ body: { ...CODE.body, verification_uri: 'https://example.com/' } }];
  await assert.rejects(run(new Secrets()), FeedbackError);
});

test('sign-in survives a short outage and stops when the code expires', async () => {
  replies = [CODE, 'drop', { status: 503, body: {} }, TOKEN, CREATED];
  assert.equal((await run(new Secrets())).number, 12);
  assert.deepEqual(waits, [5, 10, 15]);
  replies = [{ body: { ...CODE.body, expires_in: -1 } }];
  await assert.rejects(run(new Secrets()), /expired/);
  replies = ['refused'];
  await assert.rejects(run(new Secrets()), /Could not connect/);
});

test('cancelling the sign-in keeps no token', async () => {
  const secrets = new Secrets();
  const job = new Job();
  replies = [CODE];
  await assert.rejects(run(secrets, { job, progress: () => job.cancel() }), Cancelled);
  assert.equal(calls.length, 1);

  // Cancelled while the answer with the token is on its way.
  const late = new Job();
  replies = [CODE, TOKEN];
  late.wait = async () => void setImmediate(() => late.cancel());
  await assert.rejects(run(secrets, { job: late }), Cancelled);
  assert.equal(secrets.value, undefined);
  assert.equal(calls.some((call) => call.url.includes('/issues')), false);
});

test('cancelling is refused once the request has left', () => {
  const job = new Job();
  job.startPost();
  assert.equal(job.cancel(), false);
});

test('refresh replaces both tokens', async () => {
  const secrets = signedIn(10);
  replies = [TOKEN];
  const account = new Account(secrets, KEY, dir);
  assert.equal(await account.token(new Job()), 'ghu_new');
  assert.equal(await account.token(new Job()), 'ghu_new');
  assert.equal(calls.length, 1);
  assert.deepEqual(Object.fromEntries(new URLSearchParams(calls[0].body)), { client_id: CLIENT_ID, grant_type: 'refresh_token', refresh_token: 'ghr_old' });
  assert.equal(stored(secrets).refresh, 'ghr_new');
});

test('two windows refresh once, even when the new token shows up late in the second', async () => {
  const first = signedIn(10);
  const second = new Secrets(); // the other window's view of the same storage
  second.value = first.value;
  const store = first.store;
  first.store = async (key, value) => {
    await store(key, value);
    setTimeout(() => (second.value = value), 300);
  };
  replies = [TOKEN];
  const windows = [new Account(first, KEY, dir), new Account(second, KEY, dir)];
  assert.deepEqual(await Promise.all(windows.map((account) => account.token(new Job()))), ['ghu_new', 'ghu_new']);
  assert.equal(calls.length, 1);
});

test('a refused refresh signs in again; a failed connection keeps the token', async () => {
  let secrets = signedIn(10);
  replies = [{ body: { error: 'bad_refresh_token' } }, CODE, TOKEN, CREATED];
  assert.equal((await run(secrets)).number, 12);
  secrets = signedIn(10);
  fs.rmSync(path.join(dir, 'feedback-login.stamp'));
  replies = ['drop'];
  await assert.rejects(run(secrets), FeedbackError);
  assert.equal(stored(secrets).refresh, 'ghr_old');
});

test('without a credential store the sign-in lasts until quit', async () => {
  const secrets = new Secrets();
  secrets.broken = true;
  const account = new Account(secrets, KEY, dir);
  replies = [CODE, TOKEN];
  await account.signIn(new Job(), () => undefined);
  assert.equal(account.saved, false);
  assert.equal(await account.signedIn(), true);
  assert.equal(await account.token(new Job()), 'ghu_new');
  assert.equal(fs.readdirSync(dir).some((file) => fs.readFileSync(path.join(dir, file), 'utf-8').includes('ghu_new')), false);
});

test('signing out removes the token', async () => {
  const secrets = signedIn();
  const account = new Account(secrets, KEY, dir);
  await account.signOut();
  assert.equal(secrets.value, undefined);
  assert.equal(await account.signedIn(), false);
});

test('a 401 signs in again and retries once', async () => {
  const unauthorized = { status: 401, body: { message: 'Bad credentials' } };
  replies = [unauthorized, CODE, TOKEN, CREATED];
  assert.equal((await run(signedIn())).number, 12);
  replies = [unauthorized, CODE, TOKEN, unauthorized];
  fs.rmSync(path.join(dir, 'feedback-login.stamp'));
  await assert.rejects(run(signedIn()), /did not accept the sign-in/);
  assert.equal(replies.length, 0);
  assert.deepEqual(drafts.load(), DRAFT);
});

test('certain failures keep the draft and tell why', async () => {
  const cases: [Reply, RegExp][] = [
    ['refused', /Not sent/],
    [{ status: 403, body: { message: 'Resource not accessible' } }, /permissions[^]*Resource not accessible/],
    [{ status: 403, body: {}, headers: { 'Retry-After': '60' } }, /too many requests/],
    [{ status: 403, body: {}, headers: { 'X-RateLimit-Remaining': '0' } }, /too many requests/],
    [{ status: 404, body: { message: 'Not Found' } }, /not found[^]*Not Found/],
    [{ status: 410, body: {} }, /does not accept issues/],
    [{ status: 422, body: { message: 'Validation Failed' } }, /Validation Failed/],
    [{ status: 429, body: {} }, /too many requests/],
    [{ status: 307, body: {}, headers: { Location: 'https://example.com/' } }, /HTTP 307/],
  ];
  for (const [reply, text] of cases) {
    calls = [];
    replies = [reply];
    await assert.rejects(run(signedIn()), (e: Error) => !(e instanceof MaybeRegistered) && text.test(e.message));
    assert.deepEqual(drafts.load(), DRAFT);
    assert.ok(calls.length <= 1); // a redirect is not followed
  }
  // An earlier unknown result is not cleared by a later certain failure.
  replies = [{ status: 404, body: {} }];
  await assert.rejects(run(signedIn(), { draft: UNCERTAIN }), FeedbackError);
  assert.deepEqual(drafts.load(), UNCERTAIN);
});

test('an unknown result is marked and not sent again', async () => {
  for (const reply of ['drop', { status: 502, body: {} }, { status: 201, body: {} }] as Reply[]) {
    calls = [];
    replies = [reply];
    await assert.rejects(run(signedIn()), MaybeRegistered);
    assert.equal(calls.length, 1);
    assert.deepEqual(drafts.load(), UNCERTAIN);
  }
});

test('the draft already says "unknown" while the request is on its way', async () => {
  replies = [CREATED];
  let during: Draft | undefined;
  const save = drafts.save.bind(drafts);
  drafts.save = (draft) => {
    save(draft);
    during ??= drafts.load();
  };
  await run(signedIn());
  assert.deepEqual(during, UNCERTAIN);
});

test('a draft that cannot be written leaves the last one whole', (t) => {
  drafts.save(UNCERTAIN);
  t.mock.method(diskFs, 'writeFileSync', (file: string) => {
    fs.closeSync(fs.openSync(file, 'w')); // a full disk: opened and emptied, then refused
    throw Object.assign(new Error('full'), { code: 'ENOSPC' });
  });
  drafts.save({ ...DRAFT, title: '새 제목' });
  assert.deepEqual(drafts.load(), UNCERTAIN);
});

test('a draft file with missing or odd fields gives empty text', () => {
  for (const content of ['{}', '[]', 'null', '{"title":null,"body":5}', '{"title":"잘린']) {
    fs.writeFileSync(path.join(dir, 'draft.json'), content);
    assert.deepEqual(drafts.load(), EMPTY_DRAFT, content);
  }
});

test('a lock is held against live processes and taken over from dead ones', () => {
  const file = path.join(dir, 'test.lock');
  const [mine, other] = [new FileLock(file), new FileLock(file)];
  assert.equal(mine.tryAcquire(), true);
  assert.equal(other.tryAcquire(), false);
  mine.release();
  assert.equal(other.tryAcquire(), true);
  other.release();

  fs.writeFileSync(file, `${process.ppid} someone`);
  assert.equal(mine.tryAcquire(), false);
  const deadPid = execFileSync(process.execPath, ['-p', 'process.pid']).toString().trim();
  fs.writeFileSync(file, `${deadPid} someone`);
  assert.equal(mine.tryAcquire(), true);
  mine.release();
  assert.equal(fs.existsSync(file), false);
});

test('a lock whose window slept is taken over only when its heartbeat does not return', (t) => {
  const file = path.join(dir, 'test.lock');
  const [mine, other] = [new FileLock(file), new FileLock(file)];
  const sleep = (minutes: number) => fs.utimesSync(file, new Date(), new Date(Date.now() - minutes * 60_000));
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  assert.equal(mine.tryAcquire(), true);
  sleep(6);
  assert.equal(other.tryAcquire(), false);
  fs.utimesSync(file, new Date(), new Date()); // the heartbeat after waking
  t.mock.timers.tick(41_000);
  assert.equal(other.tryAcquire(), false);
  sleep(7); // a second sleep starts the wait again
  assert.equal(other.tryAcquire(), false);
  t.mock.timers.tick(41_000);
  assert.equal(other.tryAcquire(), true); // no heartbeat: the process number belongs to something else
  other.release();
  mine.release();
});

test('a lock file held by another program is tried again, on taking and on releasing', async (t) => {
  const file = path.join(dir, 'test.lock');
  const lock = new FileLock(file);
  const refuse = (name: 'writeFileSync' | 'readFileSync' | 'rmSync', code: string, times: number) => {
    const real = diskFs[name] as (...args: unknown[]) => void;
    const mock = t.mock.method(diskFs, name, (...args: unknown[]) => {
      if (mock.mock.callCount() < times) {
        throw Object.assign(new Error(code), { code });
      }
      return real(...args);
    });
    return mock;
  };
  const soon = () => Promise.resolve();
  let mock = refuse('writeFileSync', 'EPERM', 3);
  assert.equal(await lock.run(async () => 'done', soon), 'done');
  mock.mock.restore();
  mock = refuse('writeFileSync', 'EBUSY', Infinity);
  await assert.rejects(lock.run(async () => 'done', soon), /EBUSY/);
  mock.mock.restore();
  mock = refuse('writeFileSync', 'ENOSPC', 1);
  await assert.rejects(lock.run(async () => 'done', soon), /ENOSPC/);
  mock.mock.restore();

  for (const name of ['rmSync', 'readFileSync'] as const) {
    mock = refuse(name, 'EBUSY', 1);
    assert.equal(await lock.run(async () => 'done', soon), 'done');
    await new Promise((resolve) => setTimeout(resolve, 400));
    mock.mock.restore();
    assert.equal(fs.existsSync(file), false, name);
  }
});
