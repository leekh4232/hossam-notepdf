import { promises as fs } from 'fs';
import * as path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { applyEdits, attrOf, decodeText, Edit, escapeHtml, scanTags, Tag } from './html';
import { loadAsDataUrl, realFile } from './images';
import { messageOf, t } from './messages';

// The page a document is captured in loads no files from disk, so what the
// document links to is written into it first. For Markdown and notebooks that
// is <img> files and url() in style attributes. An .html source is captured as
// it is, in a frame, and also gets its stylesheets (with their @imports, images
// and fonts) and local scripts; its https scripts, styles and fonts stay links
// and load from the network when allowRemoteImages is on.
//
// The scripts of an .html source run and may contact https servers, and they can
// read whatever is written into the page. So only stylesheets and scripts go in
// as text, and when the document has scripts nothing from outside its folder.

const MEDIA_RULE = /@media\b([^{};]*)\{/gi;
// One of: a comment, an @import, a url(), a string. Matching comments and
// strings keeps the ones inside them from being taken for references.
const CSS_PART =
  /\/\*[\s\S]*?\*\/|@import\s+(?:url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)|"([^"]*)"|'([^']*)')([^;]*);|url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"']*?))\s*\)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/gi;
const MAX_IMPORT_DEPTH = 3;

export interface InlineOptions {
  // false leaves http(s) resources out and reports them (allowRemoteImages).
  allowRemote?: boolean;
  // A whole .html source instead of a Markdown or notebook body.
  page?: boolean;
}

export interface InlineResult {
  html: string;
  // One entry per resource that could not be embedded: "reference (reason)".
  failures: string[];
}

interface Context {
  allowRemote: boolean;
  confineTo?: string; // the document's folder, when it runs scripts
  failures: string[];
}

export async function inlineResources(html: string, baseDir: string, options: InlineOptions = {}): Promise<InlineResult> {
  const tags = scanTags(html).filter((tag) => !tag.closing);
  const ctx: Context = {
    allowRemote: options.allowRemote !== false,
    confineTo: options.page && tags.some(runsScript) ? baseDir : undefined,
    failures: [],
  };
  const base = pathToFileURL(baseDir.endsWith(path.sep) ? baseDir : baseDir + path.sep);
  const edits = await Promise.all(
    tags.map(async (tag) => [
      ...(await styleAttribute(html, tag, base, ctx)),
      ...(await imageSource(html, tag, baseDir, ctx)),
      ...(options.page ? await pageResource(html, tag, base, ctx) : []),
    ])
  );
  return { html: applyEdits(html, edits.flat()), failures: ctx.failures };
}

function runsScript(tag: Tag): boolean {
  return tag.name === 'script' || tag.attrs.some((attr) => attr.name.startsWith('on') || /^\s*javascript:/i.test(attr.value));
}

async function styleAttribute(html: string, tag: Tag, base: URL, ctx: Context): Promise<Edit[]> {
  const style = tag.attrs.find((attr) => attr.name === 'style');
  if (!style || !/url\(/i.test(style.value)) {
    return [];
  }
  return [{ start: style.start, end: style.end, text: `style="${escapeHtml(await inlineCss(style.value, base, ctx, 0))}"` }];
}

async function imageSource(html: string, tag: Tag, baseDir: string, ctx: Context): Promise<Edit[]> {
  const srcset = tag.attrs.find((attr) => attr.name === 'srcset');
  // Without its srcset the image shows its src, which is embedded below.
  const drop = srcset ? [{ start: srcset.start, end: srcset.end, text: '' }] : [];
  if (tag.name === 'source') {
    return srcset && !/^\s*(https:|data:)/i.test(srcset.value) ? drop : [];
  }
  // <image> is the picture element of an <svg>.
  const src = tag.attrs.find((attr) => (tag.name === 'img' ? attr.name === 'src' : tag.name === 'image' && /^(xlink:)?href$/.test(attr.name)));
  if (!src?.value || /^(data|blob):/i.test(src.value)) {
    return [];
  }
  try {
    if (/^attachment:/i.test(src.value)) {
      throw new Error(t('not stored in the notebook'));
    }
    if (/^(https?:|\/\/)/i.test(src.value) && !ctx.allowRemote) {
      throw new Error(t('remote resources are turned off (allowRemoteImages)'));
    }
    return [{ start: src.start, end: src.end, text: `${src.name}="${await loadAsDataUrl(src.value, baseDir, ctx.confineTo)}" data-np-src="${escapeHtml(src.value)}"` }, ...drop];
  } catch (error) {
    ctx.failures.push(describe(src.value, error));
    // Reported once, here: the page must not try the address again.
    return [{ start: src.start, end: src.end, text: `${src.name}="data:," data-np-failed` }, ...drop];
  }
}

// <style>, <link rel="stylesheet"> and <script src> of an .html source.
async function pageResource(html: string, tag: Tag, base: URL, ctx: Context): Promise<Edit[]> {
  if (tag.name === 'style') {
    return [{ start: tag.end, end: tag.textEnd, text: await inlineCss(html.slice(tag.end, tag.textEnd), base, ctx, 0) }];
  }
  const ref = tag.name === 'link' && /stylesheet/i.test(attrOf(tag, 'rel') ?? '') ? attrOf(tag, 'href') : tag.name === 'script' ? attrOf(tag, 'src') : undefined;
  if (!ref || /^data:/i.test(ref)) {
    return [];
  }
  try {
    const url = resolveUrl(ref, base);
    if (tag.name === 'link') {
      const css = await inlineCss(await readText(url, ['.css'], ctx), url, ctx, 0);
      const media = attrOf(tag, 'media');
      const open = media ? `<style media="${escapeHtml(asPrintMedia(media))}">` : '<style>';
      return [{ start: tag.start, end: tag.end, text: `${open}${css.replace(/<\/style/gi, '<\\/style')}</style>` }];
    }
    const src = tag.attrs.find((attr) => attr.name === 'src')!;
    if (url.protocol === 'https:') {
      return [{ start: src.start, end: src.end, text: `src="${escapeHtml(url.href)}"` }];
    }
    const code = await readText(url, ['.js', '.mjs'], ctx);
    if (attrOf(tag, 'type') !== 'module' && (attrOf(tag, 'defer') ?? attrOf(tag, 'async')) !== undefined) {
      // defer and async count only with a src, and keep the script waiting for the page.
      const data = `data:text/javascript;charset=utf-8;base64,${Buffer.from(code).toString('base64')}`;
      return [{ start: src.start, end: src.end, text: `src="${data}"` }];
    }
    return [
      { start: src.start, end: src.end, text: '' },
      { start: tag.end, end: tag.textEnd, text: code.replace(/<\/script/gi, '<\\/script') },
    ];
  } catch (error) {
    ctx.failures.push(describe(ref, error));
    const src = tag.attrs.find((attr) => attr.name === 'src');
    return [src ? { start: src.start, end: src.end, text: 'src="data:,"' } : { start: tag.start, end: tag.end, text: '' }];
  }
}

// "//host/x" follows the page's scheme; a page from disk has none that helps.
function resolveUrl(ref: string, base: URL): URL {
  return new URL(ref.startsWith('//') && base.protocol === 'file:' ? `https:${ref}` : ref, base);
}

// Writes @imported sheets in place and turns relative url() references into
// data: URLs (local files) or absolute URLs (inside a remote sheet).
async function inlineCss(css: string, base: URL, ctx: Context, depth: number): Promise<string> {
  const edits = await Promise.all(
    [...css.matchAll(CSS_PART)].map(async (m): Promise<Edit | undefined> => {
      const place = { start: m.index ?? 0, end: (m.index ?? 0) + m[0].length };
      const imported = m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5];
      const ref = (imported ?? m[7] ?? m[8] ?? m[9])?.trim();
      if (!ref) {
        return undefined;
      }
      try {
        const url = resolveUrl(ref, base);
        if (imported !== undefined) {
          const condition = m[6].trim();
          if (depth >= MAX_IMPORT_DEPTH || /^(layer|supports)\b/i.test(condition)) {
            return undefined;
          }
          const sheet = await inlineCss(await readText(url, ['.css'], ctx), url, ctx, depth + 1);
          return { ...place, text: condition ? `@media ${condition} {\n${sheet}\n}` : sheet };
        }
        // .eot is for Internet Explorer; the same rule names another font file.
        if (/^(data:|blob:|#)/i.test(ref) || (url.protocol === 'file:' && /\.eot$/i.test(url.pathname))) {
          return undefined;
        }
        return { ...place, text: `url("${url.protocol === 'file:' ? await loadAsDataUrl(url.href, '', ctx.confineTo) : url.href}")` };
      } catch (error) {
        ctx.failures.push(describe(ref, error));
        return { ...place, text: imported === undefined ? 'url("data:,")' : '' };
      }
    })
  );
  // The webview reports the editor's color theme as the preferred scheme. A
  // PDF is paper, so the document always gets its light styles, as in print.
  return applyEdits(css, edits.filter((edit): edit is Edit => edit !== undefined))
    .replace(/\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi, '(max-width: 0px)')
    .replace(/\(\s*prefers-color-scheme\s*:\s*light\s*\)/gi, '(min-width: 0px)')
    .replace(MEDIA_RULE, (_m, query: string) => `@media${asPrintMedia(query)}{`);
}

// The webview is a screen, but the capture becomes paper: `print` rules apply
// and `screen` rules do not, so a margin the document keeps for the browser
// only (@media screen) stays out of the PDF. Written so that `not screen` and
// `screen and (...)` still mean what they say.
function asPrintMedia(query: string): string {
  return query.replace(/\b(screen|print)\b/gi, (type) =>
    type.toLowerCase() === 'print' ? 'all' : 'all and (max-width: 0px)'
  );
}

async function readText(url: URL, extensions: string[], ctx: Context): Promise<string> {
  if (url.protocol === 'file:') {
    const file = await realFile(fileURLToPath(url), ctx.confineTo);
    if (!extensions.includes(path.extname(file).toLowerCase())) {
      throw new Error(t('not a {0} file', extensions.join(' / ')));
    }
    return decodeText(await fs.readFile(file));
  }
  if (!ctx.allowRemote) {
    throw new Error(t('remote resources are turned off (allowRemoteImages)'));
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return decodeText(new Uint8Array(await response.arrayBuffer()));
}

function describe(ref: string, error: unknown): string {
  return `${ref} (${messageOf(error)})`;
}
