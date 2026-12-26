// Headless Chrome standing in for the VS Code webview: it loads the capture
// page (buildCaptureHtml) and hands back the page images. Chrome is driven
// over the DevTools protocol on a pipe (--remote-debugging-pipe), so no
// browser automation package is needed.
import { ChildProcess, spawn, spawnSync } from 'child_process';
import { existsSync, promises as fs, rmSync } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Readable, Writable } from 'stream';
import { pathToFileURL } from 'url';
import { buildCaptureHtml, captureError, captureResult, CaptureParams, CaptureResult } from './convert';
import { t } from './messages';

// An explicit path (the --chrome option or NOTEPDF_CHROME) wins; otherwise the
// usual install locations of Chrome, Chromium and Edge.
export function findChrome(explicit?: string): string {
  const wanted = explicit || process.env.NOTEPDF_CHROME;
  if (wanted) {
    if (!existsSync(wanted)) {
      throw new Error(`Browser not found: ${wanted}`);
    }
    return wanted;
  }
  const candidates: string[] = [];
  if (process.platform === 'darwin') {
    for (const root of ['/Applications', path.join(os.homedir(), 'Applications')]) {
      candidates.push(
        path.join(root, 'Google Chrome.app/Contents/MacOS/Google Chrome'),
        path.join(root, 'Chromium.app/Contents/MacOS/Chromium'),
        path.join(root, 'Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
      );
    }
  } else if (process.platform === 'win32') {
    for (const root of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
      if (root) {
        candidates.push(
          path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'),
          path.join(root, 'Chromium', 'Application', 'chrome.exe'),
          path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe')
        );
      }
    }
  } else {
    for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
      for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge']) {
        candidates.push(path.join(dir, name));
      }
    }
  }
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error('Chrome, Chromium or Edge not found. Install one, or pass its path with --chrome (or NOTEPDF_CHROME).');
  }
  return found;
}

interface Message {
  id?: number;
  method?: string;
  sessionId?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { message: string };
}

// The capture page posts through acquireVsCodeApi(); this stands in for it.
// The page images go one message each: a long document's result in a single
// message can run to hundreds of megabytes.
const SHIM = `window.acquireVsCodeApi = () => ({
  postMessage(msg) {
    if (msg.type === 'result') {
      msg.pages.forEach((image) => notepdfPost(JSON.stringify({ type: 'page', image })));
      msg = Object.assign({}, msg, { pages: [] });
    }
    notepdfPost(JSON.stringify(msg));
  },
});
window.open = () => null;`;

export class Browser {
  private nextId = 1;
  private readonly waiting = new Map<number, { resolve: (result: Record<string, unknown>) => void; reject: (error: Error) => void }>();
  private onEvent: ((message: Message) => void) | undefined;
  private onExit: ((error: Error) => void) | undefined;
  private gone: Error | undefined;
  // Ctrl+C or a crash of ours must not leave the document's page behind.
  private readonly removeFiles = () => {
    this.kill();
    try {
      rmSync(path.join(this.tempDir, 'page.html'), { force: true });
      rmSync(this.tempDir, { recursive: true, force: true, maxRetries: 5 });
    } catch {
      // On Windows the processes of the browser hold its profile for some
      // seconds more. removeOldFiles() takes the rest.
    }
  };

  // Windows ends only the process itself, and a page that is busy runs on in its own.
  private kill(): void {
    if (process.platform === 'win32' && this.child.pid && !this.gone) {
      spawnSync('taskkill', ['/pid', String(this.child.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true });
    }
    this.child.kill('SIGKILL');
  }

  private constructor(private readonly child: ChildProcess, private readonly tempDir: string) {
    const input = child.stdio[4] as Readable;
    // Messages are JSON, each ended by a NUL byte.
    let pending: Buffer[] = [];
    input.on('data', (chunk: Buffer) => {
      let start = 0;
      for (let end = chunk.indexOf(0, start); end !== -1; end = chunk.indexOf(0, start)) {
        pending.push(chunk.subarray(start, end));
        this.dispatch(JSON.parse(Buffer.concat(pending).toString('utf8')) as Message);
        pending = [];
        start = end + 1;
      }
      if (start < chunk.length) {
        pending.push(chunk.subarray(start));
      }
    });
    const gone = (reason: string) => {
      const error = (this.gone ??= new Error(reason));
      this.waiting.forEach((call) => call.reject(error));
      this.waiting.clear();
      this.onExit?.(error);
    };
    child.on('exit', () => gone(t('The browser closed before the capture finished')));
    child.on('error', (error) => gone(t('The browser could not be started: {0}', error.message)));
    // Writing to a browser that is gone; "exit" or "error" reports it.
    (child.stdio[3] as Writable).on('error', () => undefined);
    process.once('exit', this.removeFiles);
  }

  // false once the browser is gone: the next capture needs a new one.
  get alive(): boolean {
    return !this.gone;
  }

  // What an earlier run could not remove. A day old, so nobody uses it now.
  private static async removeOldFiles(): Promise<void> {
    for (const name of await fs.readdir(os.tmpdir())) {
      const dir = path.join(os.tmpdir(), name);
      if (/^notepdf-\w{6}$/.test(name) && Date.now() - (await fs.stat(dir)).mtimeMs > 24 * 60 * 60 * 1000) {
        await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
      }
    }
  }

  static async launch(chromePath: string): Promise<Browser> {
    await Browser.removeOldFiles().catch(() => undefined);
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'notepdf-'));
    const args = [
      '--headless=new',
      '--remote-debugging-pipe',
      `--user-data-dir=${path.join(tempDir, 'profile')}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      '--window-size=1280,900',
      // Chrome refuses to start as root (containers) with its sandbox on.
      ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
    ];
    const child = spawn(chromePath, args, { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
    return new Browser(child, tempDir);
  }

  private dispatch(message: Message): void {
    if (message.id !== undefined) {
      const call = this.waiting.get(message.id);
      this.waiting.delete(message.id);
      if (message.error) {
        call?.reject(new Error(message.error.message));
      } else {
        call?.resolve(message.result ?? {});
      }
    } else {
      this.onEvent?.(message);
    }
  }

  private send(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<Record<string, unknown>> {
    if (this.gone) {
      return Promise.reject(this.gone);
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      (this.child.stdio[3] as Writable).write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }

  // Same contract as the extension's captureInWebview.
  async capture(mediaDir: string, params: CaptureParams, onProgress: (done: number, total: number) => void): Promise<CaptureResult> {
    const pagePath = path.join(this.tempDir, 'page.html');
    await fs.writeFile(pagePath, await buildCaptureHtml(mediaDir, params));
    const pageUrl = pathToFileURL(pagePath).href;

    const seconds = params.settings.renderTimeoutSeconds;
    let targetId: unknown;
    let timeout: NodeJS.Timeout | undefined;
    try {
      return await new Promise<CaptureResult>((resolve, reject) => {
        timeout = setTimeout(() => reject(new Error(t('Rendering timed out after {0}s (notepdf.renderTimeoutSeconds)', seconds))), seconds * 1000);
        this.onExit = reject;
        const open = async () => {
          ({ targetId } = await this.send('Target.createTarget', { url: 'about:blank' }));
          const { sessionId } = (await this.send('Target.attachToTarget', { targetId, flatten: true })) as { sessionId: string };
          const send = (method: string, args?: Record<string, unknown>) => this.send(method, args, sessionId);
          const pages: string[] = [];
          this.onEvent = (event) => {
            if (event.sessionId !== sessionId) {
              return;
            }
            if (event.method === 'Page.javascriptDialogOpening') {
              // Nobody can answer an alert() here.
              send('Page.handleJavaScriptDialog', { accept: true }).catch(() => undefined);
            } else if (event.method === 'Fetch.requestPaused') {
              // The page itself, or a script or <meta> that wants to leave it.
              const { requestId, request } = event.params as { requestId: string; request: { url: string } };
              if (request.url === pageUrl) {
                send('Fetch.continueRequest', { requestId }).catch(reject);
              } else {
                send('Fetch.failRequest', { requestId, errorReason: 'Aborted' }).catch(() => undefined);
                reject(new Error(t('The document tried to open another page')));
              }
            } else if (event.method === 'Runtime.bindingCalled') {
              const msg = JSON.parse(String(event.params?.payload)) as Record<string, unknown>;
              if (msg.type === 'page') {
                pages.push(String(msg.image));
              } else if (msg.type === 'progress') {
                onProgress(Number(msg.done), Number(msg.total));
              } else if (msg.type === 'result') {
                resolve(captureResult({ ...msg, pages }));
              } else if (msg.type === 'error') {
                reject(captureError(msg));
              }
            }
          };
          await send('Page.enable');
          await send('Runtime.enable');
          await send('Runtime.addBinding', { name: 'notepdfPost' });
          await send('Page.addScriptToEvaluateOnNewDocument', { source: SHIM });
          await send('Fetch.enable', { patterns: [{ resourceType: 'Document' }] });
          await send('Page.navigate', { url: pageUrl });
        };
        open().catch(reject);
      });
    } finally {
      clearTimeout(timeout);
      this.onEvent = undefined;
      this.onExit = undefined;
      if (targetId) {
        await this.send('Target.closeTarget', { targetId }).catch(() => undefined);
      }
    }
  }

  async close(): Promise<void> {
    if (!this.gone) {
      const exited = new Promise((resolve) => this.child.once('exit', resolve));
      this.send('Browser.close').catch(() => undefined);
      await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 3000))]);
      this.kill();
      // Until it is gone it writes to its profile, and the folder stays behind.
      await exited;
    }
    await fs.rm(this.tempDir, { recursive: true, force: true, maxRetries: 10 }).catch(() => undefined);
    process.off('exit', this.removeFiles);
  }
}
