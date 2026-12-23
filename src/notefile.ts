// The note pipeline: source PDF (or a converted .ipynb/.md/.html) → note
// areas → password → saved file. No vscode API, so the extension and the CLI
// share it; prompts, progress and messages come in through NoteHost.
import * as path from 'path';
import { promises as fs } from 'fs';
import { fileURLToPath } from 'url';
import { addNoteArea, loadSource, permissionFlags, resolvePaper, Align, SourceEncryptedError, WrongPasswordError } from './note';
import type { PDFDocument } from '@cantoo/pdf-lib';
import { Mark, MARK_HEIGHT, markLabel, markPath } from './marks';
import { expandPlaceholders, localDate, readTextFont, uniquePdfPath } from './convert';

export const SUPPORTED = ['.pdf', '.ipynb', '.md', '.html'];

const ALIGNMENTS = ['left', 'center', 'right'] as const;
const PERMISSIONS = ['print', 'modify', 'copy', 'annot-forms'] as const;
const LAYOUT_MODES = ['note', 'feedback'] as const;

export interface Settings {
  paperSize: string;
  layoutMode: (typeof LAYOUT_MODES)[number];
  feedbackBannerImage: string;
  lineGap: number;
  headerText: string;
  footerText: string;
  headerAlign: Align;
  footerAlign: Align;
  headerFooterFontSize: number;
  outputDirectory: string;
  outputFileName: string;
  openAfterConvert: boolean;
  pdfPermissions: string[];
  ownerPassword: string;
  teacherMode: boolean;
}

function defaultSettings(): Settings {
  return {
    paperSize: 'original',
    layoutMode: 'note',
    feedbackBannerImage: '',
    lineGap: 18,
    headerText: '{file}',
    footerText: '{page} / {total}',
    headerAlign: 'left',
    footerAlign: 'right',
    headerFooterFontSize: 10,
    outputDirectory: '',
    outputFileName: '{name}_note',
    openAfterConvert: false,
    pdfPermissions: ['annot-forms'],
    ownerPassword: '',
    teacherMode: false,
  };
}

// Settings shared with the converter (passwords, permissions, output folder,
// teacher mode) sit at the top level; the note layout ones under "note.".
const SHARED_KEYS: (keyof Settings)[] = ['outputDirectory', 'openAfterConvert', 'pdfPermissions', 'ownerPassword', 'teacherMode'];
const keyOf = (key: keyof Settings) => (SHARED_KEYS.includes(key) ? key : `note.${key}`);

interface ConfigLike {
  get<T>(key: string, defaultValue: T): T;
}

export function readSettings(config: ConfigLike): Settings {
  const d = defaultSettings();
  const str = (key: keyof Settings): string => {
    const value = config.get<unknown>(keyOf(key), d[key]);
    return typeof value === 'string' ? value : String(d[key]);
  };
  const num = (key: keyof Settings, min: number, max: number): number => {
    const value = Number(config.get<unknown>(keyOf(key), d[key]));
    return Math.max(min, Math.min(max, Number.isFinite(value) ? value : (d[key] as number)));
  };
  const pick = <T extends string>(key: keyof Settings, allowed: readonly T[]): T => {
    const value = str(key);
    return (allowed as readonly string[]).includes(value) ? (value as T) : (d[key] as T);
  };
  const permissions = config.get<unknown>('pdfPermissions', d.pdfPermissions);
  return {
    paperSize: str('paperSize'),
    layoutMode: pick('layoutMode', LAYOUT_MODES),
    feedbackBannerImage: str('feedbackBannerImage').trim(),
    lineGap: num('lineGap', 6, 60),
    headerText: str('headerText'),
    footerText: str('footerText'),
    headerAlign: pick('headerAlign', ALIGNMENTS),
    footerAlign: pick('footerAlign', ALIGNMENTS),
    headerFooterFontSize: num('headerFooterFontSize', 6, 24),
    outputDirectory: str('outputDirectory').trim(),
    outputFileName: str('outputFileName').trim() || d.outputFileName,
    openAfterConvert: Boolean(config.get<unknown>('openAfterConvert', false)),
    pdfPermissions: Array.isArray(permissions)
      ? permissions.map(String).filter((p) => (PERMISSIONS as readonly string[]).includes(p))
      : d.pdfPermissions,
    ownerPassword: str('ownerPassword'),
    teacherMode: Boolean(config.get<unknown>('teacherMode', false)),
  };
}

// Thrown when the user dismisses a prompt; reported like a cancellation.
export class CancelledError extends Error {
  constructor() {
    super('Cancelled');
  }
}

export interface NoteHost {
  mediaDir: string;
  log(line: string): void;
  // Fills {0}, {1}, … (vscode.l10n.t in the extension).
  t(message: string, ...args: (string | number)[]): string;
  // Renders an .ipynb/.md/.html to PDF bytes without its own header/footer;
  // this module draws them on the new, larger page.
  convert(filePath: string, onProgress: (message: string, fraction: number) => void): Promise<Uint8Array>;
  // The password of a protected source PDF; undefined cancels.
  sourcePassword(fileName: string): Promise<string | undefined>;
  isCancelled(): boolean;
}

export interface NoteOutput {
  outputPath: string;
  pages: number;
  warnings: number;
}

export async function addNotesToFile(
  host: NoteHost,
  filePath: string,
  password: string | undefined,
  mark: Mark | undefined,
  settings: Settings,
  report: (message: string, fraction: number) => void
): Promise<NoteOutput> {
  const t = host.t;
  const sourceDir = path.dirname(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const baseName = path.basename(filePath, path.extname(filePath)).normalize('NFC');
  const vars = { file: baseName, name: baseName, date: localDate() };
  const warnings: string[] = [];
  const warn = (message: string) => {
    warnings.push(message);
    host.log(`⚠️ ${message}`);
  };

  // 1. Source PDF bytes: the file itself, or ipynb/md rendered in memory (no
  //    temp files).
  let input: Uint8Array;
  if (ext === '.pdf') {
    report(t('Reading PDF…'), 0.05);
    input = new Uint8Array(await fs.readFile(filePath));
  } else {
    report(t('Converting to PDF…'), 0.02);
    input = await host.convert(filePath, (message, fraction) => report(message, 0.02 + fraction * 0.48));
  }
  if (host.isCancelled()) throw new CancelledError();
  const base = ext === '.pdf' ? 0.05 : 0.5;
  const src = await openSource(host, input, path.basename(filePath));

  // 2. Assets.
  const banner =
    settings.layoutMode === 'feedback'
      ? settings.feedbackBannerImage
        ? await loadImage(settings.feedbackBannerImage, sourceDir).catch((error) => {
            warn(t('Feedback banner not loaded ({0}): {1}', settings.feedbackBannerImage, messageOf(error)));
            return null;
          })
        : (warn(t('Feedback mode: no banner configured (notepdf.note.feedbackBannerImage); drawing the divider only')), null)
      : null;
  const markImage = mark
    ? await loadImage(markPath(host.mediaDir, mark), sourceDir).catch((error) => {
        warn(t('Instructor mark not loaded ({0}): {1}', markPath(host.mediaDir, mark), messageOf(error)));
        return null;
      })
    : null;
  if (mark && markImage) {
    host.log(`🖼️ ${t('Teacher mode: {0} mark on every page', markLabel(mark))}`);
  }
  let fontBytes: Uint8Array;
  try {
    fontBytes = await readTextFont(host.mediaDir);
  } catch {
    throw new Error(t('Bundled font missing (media/fonts/NanumGothic.ttf). Reinstall the Hossam NotePDF extension.'));
  }

  // 3. Layout.
  report(t('Adding note areas…'), base);
  const paper = resolvePaper(settings.paperSize);
  host.log(
    t(
      'Layout: {0}, paper {1}, line gap {2} pt',
      settings.layoutMode,
      paper ? settings.paperSize.toUpperCase() : t('original size'),
      settings.lineGap
    )
  );
  const { doc, pages, warnings: layoutWarnings } = await addNoteArea(src, {
    vars: { file: vars.file, date: vars.date },
    header: { text: settings.headerText, align: settings.headerAlign },
    footer: { text: settings.footerText, align: settings.footerAlign },
    fontSize: settings.headerFooterFontSize,
    fontBytes,
    paper,
    mode: settings.layoutMode,
    lineGap: settings.lineGap,
    banner,
    mark: markImage,
    markHeight: MARK_HEIGHT,
    onProgress: (done, total) => {
      if (host.isCancelled()) throw new CancelledError();
      report(t('Adding note areas… ({0}/{1})', done, total), base + (done / total) * (0.9 - base));
    },
  });
  layoutWarnings.forEach(warn);

  // 4. Password (same rule as the converter; AES-256). An empty
  //    ownerPassword falls back to the user password.
  if (password) {
    doc.encrypt({
      userPassword: password,
      ownerPassword: settings.ownerPassword || password,
      permissions: permissionFlags(settings.pdfPermissions),
      algorithm: 'AES-256',
    });
  }

  // 5. Save without overwriting: "name (1).pdf", "name (2).pdf", …
  report(t('Saving…'), 0.95);
  const bytes = await doc.save();
  const outputDir = settings.outputDirectory ? path.resolve(sourceDir, settings.outputDirectory) : sourceDir;
  const outputName = (expandPlaceholders(settings.outputFileName, vars) || `${baseName}_note`).replace(/\.pdf$/i, '');
  await fs.mkdir(outputDir, { recursive: true });
  const outputPath = await uniquePdfPath(outputDir, outputName);
  await fs.writeFile(outputPath, bytes);
  report(t('Done'), 1);
  host.log(
    `✅ ${pages === 1 ? t('Saved: {0} (1 page)', outputPath) : t('Saved: {0} ({1} pages)', outputPath, pages)}`
  );

  return { outputPath, pages, warnings: warnings.length };
}

// Opens the source PDF; a password-protected source asks for its password once.
async function openSource(host: NoteHost, input: Uint8Array, fileName: string): Promise<PDFDocument> {
  try {
    return await loadSource(input);
  } catch (error) {
    if (!(error instanceof SourceEncryptedError)) {
      throw error;
    }
  }
  const password = await host.sourcePassword(fileName);
  if (password === undefined) {
    throw new CancelledError();
  }
  try {
    return await loadSource(input, password);
  } catch (error) {
    throw error instanceof WrongPasswordError ? new Error(host.t('Wrong password for "{0}"', fileName)) : error;
  }
}

async function loadImage(src: string, baseDir: string): Promise<{ bytes: Uint8Array }> {
  if (/^https?:/i.test(src)) {
    const response = await fetch(src, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return { bytes: new Uint8Array(await response.arrayBuffer()) };
  }
  const file = src.startsWith('file:') ? fileURLToPath(src) : path.resolve(baseDir, src);
  return { bytes: new Uint8Array(await fs.readFile(file)) };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
