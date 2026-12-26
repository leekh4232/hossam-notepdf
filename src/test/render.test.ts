// Notebooks and Markdown to HTML: what is shown, in which form.
// The front matter examples are those of Hossam MD Viewer, which must agree.
import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDocumentHtml, defaultSettings, Settings } from '../convert';
import { renderMarkdown } from '../render';
import { code, convertText, display, notebook, RED_GIF, warningsOf } from './helpers';

const html = async (name: string, raw: string, settings: Partial<Settings> = {}): Promise<string> =>
  buildDocumentHtml(`/none/${name}`, raw, { ...defaultSettings(), ...settings }, {}, () => undefined);
const md = (raw: string) => html('a.md', raw);
const nb = (...cells: Record<string, unknown>[]) => html('a.ipynb', notebook(...cells));
const stream = (text: string | string[], name = 'stdout') => ({ output_type: 'stream', name, text });

test('text between two rules stays, front matter goes', async () => {
  for (const [source, ...words] of [
    ['---\n\n# 제목\n\n첫 문단\n\n---\n\n둘째\n', '제목', '첫 문단', '둘째'],
    ['---\n# 제목\n첫 문단\n---\n둘째\n', '제목', '첫 문단'],
    ['---\n# 제목\n\n비고: 확인할 것\n\n---\n', '제목', '확인할 것'],
    ['---\n1. 이름: 가\n2. 값: 나\n---\n', '이름: 가', '값: 나'],
    ['# 글\n\n---\nTODO: 꼭 읽을 것\n---\n\n끝\n', '꼭 읽을 것'],
    ['---\ntitle: 글\nlayout: post\n---\n\n---\nNote: 꼭 읽을 것\n---\n\n끝\n', '꼭 읽을 것'],
  ]) {
    const out = await md(source);
    words.forEach((word) => assert.ok(out.includes(word), `${word} of ${JSON.stringify(source)}`));
  }
  for (const source of [
    '---\ntitle: HIDE\ntags:\n- HIDE\nnested:\n  key: HIDE\n\n# HIDE\n---\n\n본문',
    '---\n제목: HIDE\n만든 날짜: HIDE\n목록: [\n  HIDE,\n]\n링크: https://HIDE\n---\n본문',
    '---\ntitle: HIDE\n...\n본문',
    '---\n# HIDE a comment\ntheme: HIDE\ninfo: |\n  ## HIDE\n\n  HIDE\n---\n본문',
    '\ufeff---\r\ntitle: HIDE\r\n---\r\n본문',
    '---\ntheme: HIDE\n---\n본문\n\n---\nlayout: HIDE\nimage: HIDE\n---\n\n가\n\n---\nname: HIDE\n---\n',
    '본문\n\n---\nlayout: HIDE\nclass: HIDE\n---\n\n가\n',
  ]) {
    const out = await md(source);
    assert.doesNotMatch(out, /HIDE/);
    assert.match(out, /본문/);
  }
  // Dropped lines still count, for the double click in the preview.
  assert.match(renderMarkdown('---\na: 1\n---\n글\n', { sourceLines: true }), /<p data-line="3"/);
});

test('unusual notebook files are read or explained', async () => {
  for (const raw of ['', '  \n', '{}', notebook()]) {
    assert.match(await html('a.ipynb', raw), /jp-Notebook/);
  }
  assert.match((await convertText('a.ipynb', '\ufeff' + notebook(code('x = 1')))).text, /x = 1/);
  assert.match((await html('a.ipynb', notebook({ cell_type: 'code' }, { cell_type: 'markdown' }, code('1', [{ output_type: 'display_data' }])))), /jp-Notebook/);
  await assert.rejects(html('a.ipynb', JSON.stringify({ nbformat: 3, worksheets: [{ cells: [] }] })), /old format \(version 3\)/);
  await assert.rejects(html('a.ipynb', '{"cells": ['), /damaged/);
  await assert.rejects(html('a.ipynb', '[]'), /not a notebook/);
});

test('picture outputs may be lists of lines, GIF or WebP', async () => {
  assert.match(await nb(code('1', [display({ 'image/png': ['iVBO\n', 'Rw0K\n'] })])), /src="data:image\/png;base64,iVBORw0K"/);
  for (const mime of ['image/gif', 'image/webp']) {
    const out = await nb(code('1', [display({ [mime]: RED_GIF, 'text/plain': '<IPython.core.display.Image object>' })]));
    assert.match(out, new RegExp(`src="data:${mime};base64,`));
    assert.doesNotMatch(out, /IPython/);
  }
});

test('a pasted picture is found by any spelling of its name, or reported', async () => {
  const cell = (source: string, name: string) => ({ cell_type: 'markdown', source, attachments: { [name]: { 'image/gif': RED_GIF } } });
  for (const [source, name] of [
    ['![a](attachment:R&D.png)', 'R&D.png'],
    ['![a](attachment:%ED%95%9C.png)', '한.png'.normalize('NFD')],
    ['<img alt=a src=attachment:x.png>', 'x.png'],
    ['![a](attachment:100%.png)', '100%.png'],
  ]) {
    assert.match(await nb(cell(source, name)), /src="data:image\/gif/, source);
  }
  assert.equal(warningsOf(await convertText('a.ipynb', notebook(cell('![a](attachment:none.png)', 'x.png')))).length, 1);
});

test('a page break of a cell without output moves to the next cell', async () => {
  const raw = notebook(code('SHOWN', [stream('one')]), code('x', [], ['new']), code('y', [stream('two')]));
  const out = await html('a.ipynb', raw, { hideCodeCells: true, breakBeforeTags: ['new'] });
  assert.equal(out.match(/jp-PageBreakBefore/g)?.length, 1);
  assert.equal((await convertText('a.ipynb', raw, { hideCodeCells: true, breakBeforeTags: ['new'] })).pages.length, 2);
});

test('terminal colours are shown and other terminal codes are not', async () => {
  const out = async (text: string) => /<pre class="jp-RenderedText">([\s\S]*)<\/pre>/.exec(await nb(code('1', [stream(text)])))?.[1];
  assert.equal(await out('\x1b[38;5;34mA\x1b[0m'), '<span style="color: rgb(0, 175, 0)">A</span>');
  assert.equal(await out('\x1b[38;5;9mA\x1b[0m'), '<span style="color: #ff0000">A</span>');
  assert.equal(await out('\x1b[38;5;232mA\x1b[0m'), '<span style="color: rgb(8, 8, 8)">A</span>');
  assert.equal(await out('\x1b[1;38;2;1;2;3mA\x1b[0m'), '<span style="font-weight: bold; color: rgb(1, 2, 3)">A</span>');
  assert.equal(await out('\x1b[38:2::1:2:3mA\x1b[0m'), '<span style="color: rgb(1, 2, 3)">A</span>');
  assert.equal(await out('\x1b[48;5;31mA\x1b[49m'), 'A');
  assert.equal(await out('\x1b[31mA\x1b[0m'), '<span style="color: #aa0000">A</span>');
  assert.equal(await out('a\x1b[Kb\x1b[2Jc\x1b]8;;https://x.y\x1b\\link\x1b]8;;\x07d\x08\x1b(Be\tf'), 'abclinkde\tf');
});

test('a progress bar leaves its last state', async () => {
  const bar = await nb(code('1', [stream('\x1b[32m 10%'), stream('\r 50%\r'), stream('100%\r\ndone\n'), stream('warn', 'stderr')]));
  assert.doesNotMatch(bar, /10%|50%/);
  assert.match(bar, /<span style="color: #00aa00">100%\ndone\n+warn<\/span>/);
  assert.match(await nb(code('1', [stream(['a\r\n', 'b'])])), />a\nb</);
});

test('a plot is shown at the size its metadata gives', async () => {
  const shown = (metadata: object) => nb(code('1', [display({ 'image/png': 'iVBO' }, metadata)]));
  assert.match(await shown({ 'image/png': { width: 320, height: 200 } }), /style="width: 320px"/);
  assert.match(await shown({ 'image/png': { height: 200 } }), /style="height: 200px"/);
  assert.doesNotMatch(await shown({ 'image/png': { width: '1;x' } }), /style=/);
});

test('leftover and missing end tags stay inside their cell', async () => {
  const text = (await convertText('a.md', 'A\n\n</div></div></div></article></div>\n\nB')).text;
  assert.match(text, /A\nB/);
  const cells = notebook({ cell_type: 'markdown', source: '<div style="display:none">hidden' }, { cell_type: 'markdown', source: 'NEXT' }, code('1', [display({ 'text/html': '</div></div></div><p>out</p><!-- open' })]), code('LAST'));
  assert.match((await convertText('a.ipynb', cells)).text, /NEXT[\s\S]*out[\s\S]*LAST/);
});

test('line numbers stay beside their lines when a line wraps', async () => {
  const raw = notebook(code(`a = 1\nb = "${'긴 줄 '.repeat(60)}"\n\n${'x'.repeat(300)}\nLAST = 1`));
  for (const pdfTheme of ['default', 'indigo']) {
    const runs = (await convertText('a.ipynb', raw, { showLineNumbers: 'on', pdfTheme })).texts.flat();
    const y = (find: string) => runs.find((run) => run.t.trim() === find)?.y ?? NaN;
    assert.ok(Math.abs(y('5') - y('LAST = 1')) < 4, `${pdfTheme}: 5 at ${y('5')}, LAST at ${y('LAST = 1')}`);
    assert.ok(Math.abs(y('1') - y('a = 1')) < 4);
  }
});
