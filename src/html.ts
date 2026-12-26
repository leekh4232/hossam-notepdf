// Just enough HTML reading to find tags and attributes the way a browser does:
// quoted values may hold ">", comments and script bodies hold no tags, and a
// name counts only as a whole ("data-src" is not "src").

export interface Attr {
  name: string; // lower case
  value: string; // entities decoded
  start: number; // of the whole attribute in the source, quotes included
  end: number;
}

export interface Tag {
  name: string; // lower case
  closing: boolean;
  attrs: Attr[];
  start: number;
  end: number; // after ">"
  // Raw text elements only (script, style, ...): where the text ends, and the
  // element with its end tag. Both are the end of the source when unclosed.
  textEnd: number;
  outerEnd: number;
}

// Their content is text, not markup. noscript too, as scripts are on.
const RAW_TEXT = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript']);
const TAG_OPEN = /<!--|<(\/?)([a-zA-Z][^\s/>]*)/g;
const ATTR = /[\s/]*(?:([^\s/>=][^\s/>=]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>][^\s>]*)))?|>)/y;

export function scanTags(html: string): Tag[] {
  const tags: Tag[] = [];
  const open = new RegExp(TAG_OPEN);
  for (let m = open.exec(html); m; m = open.exec(html)) {
    if (!m[2]) {
      const end = html.indexOf('-->', m.index + 2);
      if (end < 0) {
        break;
      }
      open.lastIndex = end + 3;
      continue;
    }
    const tag: Tag = { name: m[2].toLowerCase(), closing: m[1] !== '', attrs: [], start: m.index, end: 0, textEnd: 0, outerEnd: 0 };
    ATTR.lastIndex = open.lastIndex;
    for (let a = ATTR.exec(html); a; a = ATTR.exec(html)) {
      if (a[1] === undefined) {
        tag.end = ATTR.lastIndex;
        break;
      }
      const name = a[1].toLowerCase();
      if (!tag.attrs.some((attr) => attr.name === name)) {
        const start = a.index + a[0].indexOf(a[1]);
        tag.attrs.push({ name, value: decodeEntities(a[2] ?? a[3] ?? a[4] ?? ''), start, end: a.index + a[0].length });
      }
    }
    if (!tag.end) {
      // Not closed here, or something odd inside: go on after the "<".
      const close = html.indexOf('>', m.index);
      if (close < 0) {
        break;
      }
      tag.end = close + 1;
    }
    tag.textEnd = tag.outerEnd = tag.end;
    if (!tag.closing && RAW_TEXT.has(tag.name)) {
      const close = new RegExp(`</${tag.name}(?=[\\s/>])[^>]*>`, 'gi');
      close.lastIndex = tag.end;
      const found = close.exec(html);
      tag.textEnd = found ? found.index : html.length;
      tag.outerEnd = found ? close.lastIndex : html.length;
    }
    open.lastIndex = tag.outerEnd;
    tags.push(tag);
  }
  return tags;
}

export function attrOf(tag: Tag, name: string): string | undefined {
  return tag.attrs.find((attr) => attr.name === name)?.value;
}

export interface Edit {
  start: number;
  end: number;
  text: string;
}

export function applyEdits(source: string, edits: Edit[]): string {
  let out = '';
  let at = 0;
  for (const edit of [...edits].sort((a, b) => a.start - b.start)) {
    out += source.slice(at, edit.start) + edit.text;
    at = edit.end;
  }
  return out + source.slice(at);
}

// A piece of a larger page (a Markdown cell, an HTML output): end tags without
// a start would close the page's own boxes and drop everything after them, and
// an open comment or script would swallow it.
export function closeFragment(html: string): string {
  const edits: Edit[] = [];
  const depth: Record<string, number> = { div: 0, article: 0, section: 0 };
  const tags = scanTags(html);
  for (const tag of tags) {
    if (!(tag.name in depth)) {
      continue;
    }
    if (!tag.closing) {
      depth[tag.name]++;
    } else if (depth[tag.name] > 0) {
      depth[tag.name]--;
    } else {
      edits.push({ start: tag.start, end: tag.end, text: '' });
    }
  }
  const last = tags[tags.length - 1];
  const rest = last ? last.outerEnd : 0;
  let tail = '';
  if (last && last.outerEnd === html.length && RAW_TEXT.has(last.name) && !last.closing && last.textEnd === html.length) {
    tail = `</${last.name}>`;
  } else if (/<!--(?![\s\S]*-->)/.test(html.slice(rest))) {
    tail = '-->';
  }
  tail += Object.entries(depth).map(([name, count]) => `</${name}>`.repeat(count)).join('');
  return applyEdits(html, edits) + tail;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

export function decodeEntities(value: string): string {
  return value.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(amp|lt|gt|quot|apos|nbsp));/gi, (whole, hex?: string, dec?: string, name?: string) => {
    if (name) {
      return ENTITIES[name.toLowerCase()];
    }
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ---------------------------------------------------------------------------
// Text encoding
// ---------------------------------------------------------------------------

// A byte order mark wins, then what the file declares, then UTF-8. Bytes that
// are not UTF-8 and declare nothing are read as Korean Windows text (CP949).
export function decodeText(bytes: Uint8Array): string {
  const head = Buffer.from(bytes.subarray(0, 1024)).toString('latin1');
  if (head.startsWith('\xef\xbb\xbf')) return decode(bytes, 'utf-8') ?? '';
  if (head.startsWith('\xff\xfe')) return decode(bytes, 'utf-16le') ?? '';
  if (head.startsWith('\xfe\xff')) return decode(bytes, 'utf-16be') ?? '';
  const declared = /<meta\b[^>]*\bcharset\s*=\s*["']?\s*([\w-]+)/i.exec(head)?.[1] ?? /^@charset "([\w-]+)";/i.exec(head)?.[1];
  // UTF-16 cannot declare itself in ASCII, so such a claim is wrong (as in browsers).
  const label = declared && !/^utf-?16/i.test(declared) ? declared : undefined;
  return (
    (label && !/^utf-?8$/i.test(label) ? decode(bytes, label) : undefined) ??
    decode(bytes, 'utf-8', true) ??
    decode(bytes, 'euc-kr', true) ??
    Buffer.from(bytes).toString('utf-8')
  );
}

// undefined for an unknown encoding or, with fatal, for bytes that do not fit it.
function decode(bytes: Uint8Array, label: string, fatal = false): string | undefined {
  try {
    return new TextDecoder(label, { fatal }).decode(bytes);
  } catch {
    return undefined;
  }
}
