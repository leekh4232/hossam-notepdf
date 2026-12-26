// Shared by the conversion tests: documents written to a temporary folder,
// converted with the real pipeline in headless Chrome, and read back.
import * as assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { after } from 'node:test';
import { inflateSync } from 'zlib';
import { Browser, findChrome } from '../chrome';
import { CaptureResult, defaultSettings, producePdf, Settings } from '../convert';

export const MEDIA = path.join(__dirname, '..', '..', 'media');

const folders: string[] = [];
let browser: Promise<Browser> | undefined;

after(async () => {
  await (await browser)?.close();
  await Promise.all(folders.map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

// Writes the files into a new folder and returns its path.
export async function folder(files: Record<string, string | Uint8Array> = {}): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'npt-'));
  folders.push(dir);
  for (const [name, content] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(dir, name)), { recursive: true });
    await fs.writeFile(path.join(dir, name), content);
  }
  return dir;
}

export interface Converted extends CaptureResult {
  pdf: Buffer;
  log: string[];
  text: string; // of all pages, runs joined by a line break
}

const PLAIN: Partial<Settings> = { headerText: '', footerText: '', deviceScaleFactor: 1, renderTimeoutSeconds: 20 };

export async function convert(file: string, settings: Partial<Settings> = {}): Promise<Converted> {
  browser ??= Browser.launch(findChrome());
  const chrome = await browser;
  let captured: CaptureResult | undefined;
  const log: string[] = [];
  const { buffer } = await producePdf(
    {
      mediaDir: MEDIA,
      log: (line) => log.push(line),
      capture: async (params, onProgress) => (captured = await chrome.capture(MEDIA, params, onProgress)),
    },
    file,
    { ...defaultSettings(), ...PLAIN, ...settings },
    { file: 'doc', name: 'doc', date: '2026-01-01' },
    undefined,
    undefined,
    () => undefined
  );
  assert.ok(captured);
  return { ...captured, pdf: buffer, log, text: captured.texts.flat().map((run) => run.t).join('\n') };
}

// Converts one document made of the given text, next to the given files.
export async function convertText(name: string, content: string | Uint8Array, settings?: Partial<Settings>, files: Record<string, string | Uint8Array> = {}): Promise<Converted> {
  return convert(path.join(await folder({ ...files, [name]: content }), name), settings);
}

// Runs the command line (out/cli.js).
export const cli = (args: string[], onStart?: (kill: (signal: NodeJS.Signals) => void) => void) =>
  new Promise<{ exit: number | null; stdout: string; stderr: string }>((resolve) => {
    const child = spawn(process.execPath, [path.join(__dirname, '..', 'cli.js'), ...args]);
    let [stdout, stderr] = ['', ''];
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('close', (exit) => resolve({ exit, stdout, stderr }));
    onStart?.((signal) => child.kill(signal));
  });

export const warningsOf = (result: Converted): string[] => result.log.filter((line) => line.startsWith('⚠️'));

export function notebook(...cells: Record<string, unknown>[]): string {
  return JSON.stringify({ nbformat: 4, nbformat_minor: 5, metadata: {}, cells });
}
export const code = (source: string, outputs: unknown[] = [], tags: string[] = []) => ({ cell_type: 'code', source, outputs, execution_count: 1, metadata: { tags } });
export const display = (data: Record<string, unknown>, metadata = {}) => ({ output_type: 'display_data', data, metadata });

// ---------------------------------------------------------------------------
// Pictures
// ---------------------------------------------------------------------------

export interface Pixels {
  width: number;
  height: number;
  at(x: number, y: number): [number, number, number];
  // How many pixels are within 40 of the colour on every channel.
  count(red: number, green: number, blue: number): number;
}

// Reads an 8-bit PNG as Chrome writes it (RGB or RGBA, not interlaced).
export function pixels(dataUrl: string): Pixels {
  const png = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const channels = png[25] === 6 ? 4 : 3;
  const parts: Buffer[] = [];
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') {
      parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
    }
  }
  const data = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = data[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? out[y * stride + x - channels] : 0;
      const up = y > 0 ? out[(y - 1) * stride + x] : 0;
      const corner = y > 0 && x >= channels ? out[(y - 1) * stride + x - channels] : 0;
      const p = left + up - corner;
      const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
      const paeth = a <= b && a <= c ? left : b <= c ? up : corner;
      out[y * stride + x] = data[y * (stride + 1) + 1 + x] + [0, left, up, (left + up) >> 1, paeth][filter];
    }
  }
  const at = (x: number, y: number): [number, number, number] => {
    const i = Math.round(y) * stride + Math.round(x) * channels;
    return [out[i], out[i + 1], out[i + 2]];
  };
  return {
    width,
    height,
    at,
    count(red, green, blue) {
      let n = 0;
      for (let i = 0; i < out.length; i += channels) {
        if (Math.abs(out[i] - red) <= 40 && Math.abs(out[i + 1] - green) <= 40 && Math.abs(out[i + 2] - blue) <= 40) n++;
      }
      return n;
    },
  };
}

// A solid red square.
export const redSvg = (size = 40) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" fill="#ff0000"/></svg>`;
export const RED_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
export const RED_GIF = 'R0lGODlhAQABAIAAAP8AAAAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==';
