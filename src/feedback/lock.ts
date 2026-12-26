import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

const HEARTBEAT_MS = 30_000;
const STALE_MS = 5 * 60_000;
const RETRY_SECONDS = 0.2;
// A window whose computer slept has an old heartbeat until its timer fires again.
const WAKE_MS = HEARTBEAT_MS + 10_000;
// Windows refuses a file that another program (a virus scanner) holds, or that is
// just being deleted. That passes within this many tries; a lack of rights does not.
const BUSY_TRIES = 25;

const sleep = (seconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

// A lock file shared by every VS Code window; each window runs extensions in its
// own process. A window that crashed leaves its file behind, so a lock whose
// process is gone, or whose heartbeat stopped, is taken over.
export class FileLock {
  private owner = '';
  private heartbeat?: NodeJS.Timeout;
  // The lock last seen with an old heartbeat but a live process, and when.
  private silent = { lock: '', since: 0 };

  constructor(private readonly file: string) {}

  tryAcquire(): boolean {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    return this.create() || (this.removeAbandoned() && this.create());
  }

  release(): void {
    clearInterval(this.heartbeat);
    if (this.owner) {
      this.remove(this.owner);
    }
    this.owner = '';
  }

  // Runs one task at a time across windows. wait may throw to give up waiting.
  async run<T>(task: () => Promise<T>, wait = sleep): Promise<T> {
    for (let busy = 0; ; ) {
      try {
        if (this.tryAcquire()) {
          break;
        }
      } catch (error) {
        if (!isBusy(error) || ++busy === BUSY_TRIES) {
          throw error;
        }
      }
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

  private remove(owner: string, tries = BUSY_TRIES): void {
    try {
      if (fs.readFileSync(this.file, 'utf-8') === owner) {
        fs.rmSync(this.file, { force: true });
      }
    } catch {
      if (tries > 1) {
        setTimeout(() => this.remove(owner, tries - 1), RETRY_SECONDS * 1000).unref();
      }
    }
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
      try {
        fs.rmSync(moved, { force: true });
      } catch {
        // Only a stray file; nothing reads it.
      }
      return false;
    }
  }

  private isAbandoned(owner: string): boolean {
    let beat: number;
    try {
      beat = fs.statSync(this.file).mtimeMs;
    } catch {
      return false; // released just now
    }
    const stopped = Date.now() - beat > STALE_MS;
    const pid = parseInt(owner, 10);
    if (!pid) {
      return stopped; // otherwise still being written
    }
    if (!isRunning(pid)) {
      return true;
    }
    if (!stopped) {
      return false;
    }
    // Asleep until now, or a crashed window whose process number is in use again.
    const lock = `${owner} ${beat}`;
    if (this.silent.lock !== lock) {
      this.silent = { lock, since: Date.now() };
    }
    return Date.now() - this.silent.since > WAKE_MS;
  }
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0); // only checks that the process exists
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== 'ESRCH';
  }
}

function isBusy(error: unknown): boolean {
  return ['EPERM', 'EBUSY'].includes((error as NodeJS.ErrnoException).code ?? '');
}
