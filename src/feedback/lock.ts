import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

const HEARTBEAT_MS = 30_000;
const STALE_MS = 5 * 60_000;
const RETRY_SECONDS = 0.2;

const sleep = (seconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

// A lock file shared by every VS Code window; each window runs extensions in its
// own process. A window that crashed leaves its file behind, so a lock whose
// process is gone, or whose heartbeat stopped, is taken over.
export class FileLock {
  private owner = '';
  private heartbeat?: NodeJS.Timeout;

  constructor(private readonly file: string) {}

  tryAcquire(): boolean {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    return this.create() || (this.removeAbandoned() && this.create());
  }

  release(): void {
    clearInterval(this.heartbeat);
    if (this.owner && this.read() === this.owner) {
      fs.rmSync(this.file, { force: true });
    }
    this.owner = '';
  }

  // Runs one task at a time across windows. wait may throw to give up waiting.
  async run<T>(task: () => Promise<T>, wait = sleep): Promise<T> {
    while (!this.tryAcquire()) {
      await wait(RETRY_SECONDS);
    }
    try {
      return await task();
    } finally {
      this.release();
    }
  }

  private create(): boolean {
    const owner = `${process.pid} ${randomUUID()}`;
    try {
      fs.writeFileSync(this.file, owner, { flag: 'wx' });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        return false;
      }
      throw error;
    }
    this.owner = owner;
    this.heartbeat = setInterval(() => this.touch(), HEARTBEAT_MS);
    this.heartbeat.unref();
    return true;
  }

  private touch(): void {
    try {
      fs.utimesSync(this.file, new Date(), new Date());
    } catch {
      // Another window took the lock over; release() leaves its file alone.
    }
  }

  private read(): string | undefined {
    try {
      return fs.readFileSync(this.file, 'utf-8');
    } catch {
      return undefined;
    }
  }

  private removeAbandoned(): boolean {
    const owner = this.read();
    if (owner === undefined || !this.isAbandoned(owner)) {
      return false;
    }
    // Two windows may get here together. Renaming lets only one of them have the
    // file, and the check puts back a new lock taken in the meantime.
    const moved = `${this.file}.${randomUUID()}`;
    try {
      fs.renameSync(this.file, moved);
      const taken = fs.readFileSync(moved, 'utf-8');
      if (taken !== owner) {
        fs.writeFileSync(this.file, taken, { flag: 'wx' });
      }
      fs.rmSync(moved);
      return taken === owner;
    } catch {
      fs.rmSync(moved, { force: true });
      return false;
    }
  }

  private isAbandoned(owner: string): boolean {
    try {
      if (Date.now() - fs.statSync(this.file).mtimeMs > STALE_MS) {
        return true;
      }
    } catch {
      return false; // released just now
    }
    const pid = parseInt(owner, 10);
    if (!pid) {
      return false; // still being written
    }
    try {
      process.kill(pid, 0); // only checks that the process exists
      return false;
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === 'ESRCH';
    }
  }
}
