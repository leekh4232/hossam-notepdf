// How the page looks: nothing cut off, colours and drawings kept.
import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSettings, Settings } from '../convert';
import { Browser, findChrome } from '../chrome';
import { code, Converted, convertText, display, MEDIA, notebook, pixels, warningsOf } from './helpers';

const PAGE_W = 794;
const MARGIN = 48;
const runEnds = (result: Converted) => result.texts.flat().map((run) => run.x + run.w);
const THEMES = ['default', 'light', 'indigo'];

test('a table with a long first column wraps instead of being cut off', async () => {
  const table = `| 이름 | 값 | 끝 |\n|---|---|---|\n| ${'아주 긴 첫 칸의 설명 문장입니다 '.repeat(8)} | 둘째 | LASTCELL |\n`;
  for (const pdfTheme of THEMES) {
    for (const tableNowrap of ['first', 'all'] as const) {
      const result = await convertText('a.md', table, { pdfTheme, tableNowrap });
      assert.ok(Math.max(...runEnds(result)) <= PAGE_W - MARGIN + 2, `${pdfTheme} ${tableNowrap}`);
      assert.match(result.text, /LASTCELL/);
      assert.deepEqual(warningsOf(result), []);
    }
  }
});

test('a table with very many columns gets smaller text', async () => {
  const cells = Array.from({ length: 16 }, (_, i) => `column_${i}_name`);
  const html = `<table><tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr></table>`;
  const result = await convertText('a.ipynb', notebook(code('1', [display({ 'text/html': html })])));
  assert.ok(Math.max(...runEnds(result)) <= PAGE_W - MARGIN + 2);
  assert.deepEqual(warningsOf(result), []);
});

test('short words in a table stay whole, and a short table keeps its look', async () => {
  const row = `| 번호 | DataFrame | value_counts | sort_values | ${'긴 설명 '.repeat(60)} |`;
  for (const pdfTheme of THEMES) {
    const { text } = await convertText('a.md', `| a | b | c | d | e |\n|---|---|---|---|---|\n${row}\n`, { pdfTheme });
    for (const word of ['DataFrame', 'value_counts', 'sort_values']) assert.match(text, new RegExp(`^${word}`, 'm'), pdfTheme);
  }
});

test('width and valign of an HTML table are kept', async () => {
  const html = '<table width="50%"><tr><td style="height:200px" valign="bottom">LOW</td><td>TOP</td></tr></table>\n\n<table><tr><td>FULL</td><td align="right">END</td></tr></table>';
  for (const pdfTheme of ['light', 'indigo']) {
    const runs = (await convertText('a.md', html, { pdfTheme })).texts.flat();
    const run = (t: string) => runs.find((r) => r.t === t)!;
    assert.ok(run('LOW').y - run('TOP').y > (pdfTheme === 'indigo' ? 120 : 50), pdfTheme);
    assert.ok(run('TOP').x < PAGE_W / 2);
    assert.ok(run('END').x > PAGE_W * 0.8);
  }
});

test('an HTML document wider than the paper is shrunk to fit', async () => {
  const html = `<body style="margin:0"><div style="width:1400px;height:300px;background:linear-gradient(to right,#fff 1360px,#f00 1360px)">LEFT<span style="float:right">RIGHT</span></div><h1>TITLE</h1>${'<p>line</p>'.repeat(60)}</body>`;
  const result = await convertText('a.html', html);
  assert.ok(Math.max(...runEnds(result)) <= PAGE_W - MARGIN + 2);
  assert.ok(pixels(result.pages[0]).count(255, 0, 0) > 1000, 'the right edge is missing');
  assert.match(result.text, /RIGHT/);
  // The outline follows: the title is 300px down in the document.
  const scale = (PAGE_W - 2 * MARGIN) / 1400;
  assert.ok(Math.abs(result.outline[0].y - (MARGIN + (300 + 21) * scale)) < 12, String(result.outline[0].y));
  const hidden = await convertText('a.html', '<body style="margin:0;overflow-x:hidden"><div style="width:1400px">LEFT</div></body>');
  assert.equal(hidden.texts[0][0].fs, 16);
  assert.equal((await convertText('a.html', '<p>x</p>')).texts[0][0].fs, 16);
});

test('a long line of code wraps in every theme', async () => {
  const line = `${'word '.repeat(60)}CODEEND`;
  const raw = notebook({ cell_type: 'markdown', source: `\`\`\`\n${line}\n\`\`\`\n\n    ${'w'.repeat(300)}INDENTEND` }, code('1', [display({ 'text/html': `<pre>${line.replace('CODE', 'HTML')}</pre>` })]));
  for (const pdfTheme of THEMES) {
    const result = await convertText('a.ipynb', raw, { pdfTheme });
    assert.ok(Math.max(...runEnds(result)) <= PAGE_W - MARGIN + 2, pdfTheme);
    assert.match(result.text.replace(/\n/g, ''), /CODEEND.*INDENTEND.*HTMLEND/);
    assert.deepEqual(warningsOf(result), []);
  }
});

test('Markdown content past the right edge is reported', async () => {
  const result = await convertText('a.md', '<div style="width:1200px">wide box</div>');
  assert.equal(warningsOf(result).length, 1);
  assert.match(warningsOf(result)[0], /wide box/);
});

test('oklch(), lab() and color-mix() are drawn', async () => {
  const box = (style: string) => `<div style="height:40px;${style}"></div>`;
  const html =
    '<style>p::before{content:"•";color:oklch(0.5 0.2 200)}</style><p style="color:lab(50% 40 59)">text</p>' +
    box('background:oklch(0.628 0.2577 29.23)') +
    box('background:color-mix(in srgb, #f00 100%, blue)') +
    box('background-image:linear-gradient(to right in oklab, oklch(0.628 0.2577 29.23), #f00)') +
    box('background:color(srgb 1 0 0);box-shadow:0 0 2px oklab(0.5 0 0);border:1px solid hwb(0 0% 0%)');
  const result = await convertText('a.html', html);
  assert.ok(pixels(result.pages[0]).count(255, 0, 0) > 4 * 40 * 600, String(pixels(result.pages[0]).count(255, 0, 0)));
});

test('an inline svg keeps the colours of the page and shapes from other svgs', async () => {
  const red = async (html: string, name = 'a.html') => pixels((await convertText(name, html)).pages[0]).count(255, 0, 0);
  const svg = (inner: string, attrs = '') => `<svg width="40" height="40" ${attrs}>${inner}</svg>`;
  assert.ok((await red(`<style>.i rect{fill:red}</style><div class="i">${svg('<rect width="40" height="40"/>')}</div>`)) > 1400);
  assert.ok((await red(`<div style="color:red">${svg('<rect width="40" height="40" fill="currentColor"/>')}</div>`)) > 1400);
  const sprite = `<svg style="display:none"><symbol id="s" viewBox="0 0 40 40"><path fill="currentColor" d="M0 0h40v40H0z"/></symbol><symbol id="t" viewBox="0 0 40 40"><path class="k" d="M0 0h40v40H0z"/></symbol><linearGradient id="g"><stop stop-color="red"/></linearGradient></svg>`;
  assert.ok((await red(`${sprite}<div style="color:red">${svg('<use href="#s"/>')}</div>`)) > 1400);
  assert.ok((await red(`${sprite}<style>.k{fill:red}</style>${svg('<use xlink:href="#t"/>')}`)) > 1400);
  assert.ok((await red(`${sprite}<div style="fill:red">${svg('<use href="#t"/>')}</div>`)) > 1400);
  assert.ok((await red(`${sprite}${svg('<rect width="40" height="40" fill="url(#g)"/>')}`)) > 1400);
  assert.ok((await red(svg('<g fill="red"><rect width="20" height="40"/><rect x="20" width="20" height="40" fill="#0f0"/></g>'))) < 900);
  assert.ok((await red(`<div style="color:red">\n${svg('<rect width="40" height="40" fill="currentColor"/>')}\n</div>`, 'a.md')) > 1400);
});

test("the document's own page breaks are followed", async () => {
  const cases: [string, number][] = [
    ['<p>a</p><div style="page-break-after:always"></div><p>b</p>', 2],
    ['<p>a</p><p style="break-before:page">b</p><p style="page-break-before:always">c</p>', 3],
    ['<p style="break-before:page">a</p><p style="break-after:page">b</p>', 1],
    ['<p>a</p><p style="break-before:page;display:none">b</p><p style="break-before:avoid">c</p>', 1],
  ];
  for (const [html, count] of cases) {
    for (const name of ['a.html', 'a.md']) assert.equal((await convertText(name, html)).pages.length, count, name + html);
  }
  const box = `<p>a</p><div style="height:700px"></div><ul style="break-inside:avoid">${'<li>item</li>'.repeat(20)}</ul>`;
  const texts = (await convertText('a.html', box)).texts;
  assert.equal(texts[1].filter((run) => run.t.includes('item')).length, 20);
});

test('an image taller than a page shrinks to one page', async () => {
  const tall = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="2500"><rect width="300" height="2500" fill="#f00"/></svg>`;
  for (const name of ['a.md', 'a.html']) {
    const result = await convertText(name, 'x\n\n<img src="t.svg">\n\ny', {}, { 't.svg': tall });
    const drawn = result.pages.filter((page) => pixels(page).count(255, 0, 0) > 0);
    assert.equal(drawn.length, 1, name);
    // Same proportions: 3:25 of a height just under a page.
    assert.ok(pixels(drawn[0]).count(255, 0, 0) > 100_000);
  }
});

test('a tab that draws no frames still converts', async () => {
  assert.match((await convertText('a.md', 'text\n\n<script>window.requestAnimationFrame = () => 0</script>')).text, /text/);
});

test("the editor's dark theme does not reach the page", async () => {
  // What VS Code puts into every webview, with the colours of a dark theme.
  const vscode = `<style>@layer vscode-default { body { color:#ccc; padding:0 20px } a { color:#4daafc } a code { color:#d0d0d0 } code { color:#d0d0d0; background-color:#0f0; padding:1px 3px }
    pre code { background-color:transparent; padding:0 } blockquote { background:#0f0; border-color:#0f0 } kbd { background-color:#0f0; color:#ccc; border:1px solid #0f0; box-shadow:inset 0 -1px 0 #0f0 } }</style>`;
  const bodyHtml = '<div class="markdown-body"><p><code>code</code> <kbd>key</kbd> <samp>s</samp> <a href="#x"><code>link</code></a></p><blockquote><p>quote</p></blockquote></div>';
  const script = `<script>document.addEventListener('DOMContentLoaded', () => { for (const q of ['code', 'kbd', 'a code', 'blockquote']) { const s = getComputedStyle(document.querySelector('.markdown-body ' + q));
    document.querySelector('.markdown-body').append(' ' + [s.color, s.backgroundColor, s.borderLeftColor, s.boxShadow].join('/')); } });</script>`;
  const chrome = await Browser.launch(findChrome());
  try {
    for (const pdfTheme of [...THEMES, 'dark']) {
      const settings: Settings = { ...defaultSettings(), pdfTheme, headerText: '', footerText: '', deviceScaleFactor: 1 };
      const styles = async (extra: string) => {
        const result = await chrome.capture(MEDIA, { bodyHtml: bodyHtml + extra + script, settings, vars: {} }, () => undefined);
        return result.texts.flat().map((run) => run.t).join(' ').replace(/^[^/]*?rgb/, 'rgb');
      };
      assert.match(await styles(''), /rgb/);
      assert.equal(await styles(vscode), await styles(''), pdfTheme);
    }
  } finally {
    await chrome.close();
  }
});
