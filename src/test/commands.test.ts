// The extension's commands on a stand-in for vscode (vscode.ts).
import * as assert from 'node:assert/strict';
import { promises as fs } from 'fs';
import * as path from 'path';
import { beforeEach, test } from 'node:test';
import type { ExtensionContext } from 'vscode';
import { PDFDocument } from '@cantoo/pdf-lib';
import { activate } from '../extension';
import { folder, MEDIA } from './helpers';
import { Panel, state, Token, Uri, window, workspace } from './vscode';

const CONVERT = 'ipynb-pdf-converter.convertToPdf';
const NOTES = 'ipynb-pdf-converter.addNotes';
const PREVIEW = 'ipynb-pdf-converter.previewMarkdown';

activate({
  subscriptions: [],
  extensionUri: Uri.file(path.dirname(MEDIA)),
  asAbsolutePath: (name: string) => path.join(path.dirname(MEDIA), name),
  extension: { packageJSON: { version: '0', contributes: { configuration: [] } } },
  globalState: { get: () => undefined, update: () => Promise.resolve() },
  globalStorageUri: Uri.file('/none'),
} as unknown as ExtensionContext);

beforeEach(() => state.reset());

const pdfs = async (dir: string) => (await fs.readdir(dir)).filter((name) => name.endsWith('.pdf')).sort();
const run = async (id: string, dir: string, ...names: string[]) => {
  const uris = names.map((name) => Uri.file(path.join(dir, name)));
  await state.commands[id](uris[0], uris);
};
const until = async (done: () => boolean) => {
  for (let i = 0; i < 300 && !done(); i++) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.ok(done(), 'timed out');
};
const edited = (file: string, save: () => Promise<boolean>) => ({ uri: Uri.file(file), isDirty: true, getText: () => 'EDITED', save });

test('cancelling while the PDF is put together saves nothing and stops the rest', async () => {
  for (const id of [CONVERT, NOTES]) {
    for (const stage of ['Assembling PDF…', 'Assembled']) {
      state.reset();
      const dir = await folder({ 'a.md': 'a', 'b.md': 'b' });
      state.onProgress = (message, token: Token) => message === stage && token.cancel();
      await run(id, dir, 'a.md', 'b.md');
      assert.deepEqual(await pdfs(dir), [], id + stage);
      assert.equal(state.panels.length, 1);
      assert.match(state.shown.join(), /Cancelled: a.md.*skipped after cancel/);
    }
  }
});

test('closing the conversion tab cancels', async () => {
  for (const id of [CONVERT, NOTES]) {
    state.reset();
    const dir = await folder({ 'a.md': 'a', 'b.md': 'b' });
    state.onHtml = (panel) => panel.dispose();
    await run(id, dir, 'a.md', 'b.md');
    assert.equal(state.panels.length, 1);
    assert.match(state.shown.join(), /information: Cancelled: a.md/);
    assert.doesNotMatch(state.shown.join(), /failed/);
  }
});

test('the time limit counts only while the conversion tab is in view', async (t) => {
  const dir = await folder({ 'a.md': 'a' });
  state.config['notepdf.renderTimeoutSeconds'] = 10;
  state.onHtml = () => undefined;
  t.mock.timers.enable({ apis: ['setInterval'] });
  const done = run(CONVERT, dir, 'a.md');
  await until(() => state.panels[0]?.pages.length === 1);
  state.panels[0].visible = false;
  t.mock.timers.tick(60000);
  assert.equal(state.panels[0].closed, false);
  state.panels[0].visible = true;
  t.mock.timers.tick(10000);
  await done;
  assert.match(state.shown.join(), /timed out after 10s/);
});

test('a link takes the password and the file name as written', async () => {
  const dir = await folder({ 'a+b & 100%.md': 'a', 'c d.md': 'c' });
  workspace.workspaceFolders = [{ uri: Uri.file(dir) }];
  const open = (...query: string[]) => state.linkHandler!.handleUri(Uri.link('/convert', query.join('&')));
  const file = (name: string) => `file=${encodeURIComponent(path.join(dir, name))}`;
  await open(file('a+b & 100%.md'), `password=${encodeURIComponent('p+w&1%41')}`);
  const bytes = await fs.readFile(path.join(dir, 'a+b & 100%.pdf'));
  await PDFDocument.load(bytes, { password: 'p+w&1%41' });
  await assert.rejects(PDFDocument.load(bytes, { password: 'p w' }));
  await open(`file=${path.join(dir, 'c+d.md')}`, file('a+b & 100%.md'));
  assert.deepEqual(await pdfs(dir), ['a+b & 100% (1).pdf', 'a+b & 100%.pdf', 'c d.pdf']);
  state.config['notepdf.pdfPassword'] = 'set';
  await open(file('c d.md'), 'password');
  await PDFDocument.load(await fs.readFile(path.join(dir, 'c d (1).pdf')), { password: 'set' });
  state.shown = [];
  await open('file=/etc/hosts.md');
  assert.match(state.shown[0], /^error: .*not a .ipynb/);
});

test('the command palette works on the file of the active tab', async () => {
  const dir = await folder({ 'a.md': 'a', 'b.md': 'b' });
  window.tabGroups.activeTabGroup.activeTab = { input: { uri: Uri.file(path.join(dir, 'a.md')) } };
  await state.commands[CONVERT]();
  assert.deepEqual(await pdfs(dir), ['a.pdf']);
  window.tabGroups.activeTabGroup.activeTab = { input: { viewType: 'mainThreadWebview-notepdfPreview' } };
  await run(PREVIEW, dir, 'b.md');
  const preview = state.panels.at(-1)!;
  preview.active = true;
  await state.commands[CONVERT]();
  await state.commands[NOTES]();
  assert.deepEqual(await pdfs(dir), ['a.pdf', 'b.pdf', 'b_note.pdf']);
  preview.dispose();
});

test('unsaved edits are saved before the conversion, and a failed save is a failure', async () => {
  for (const id of [CONVERT, NOTES]) {
    state.reset();
    const dir = await folder({ 'a.md': 'OLD', 'n.ipynb': '{}' });
    const file = path.join(dir, 'a.md');
    // An older version of the file, open in a diff, has the same path.
    const diff = { uri: Uri.other('git', file), isDirty: false };
    workspace.textDocuments = [diff, edited(file, () => fs.writeFile(file, 'EDITED').then(() => true))];
    let saved = 0;
    workspace.notebookDocuments = [edited(path.join(dir, 'n.ipynb'), async () => ++saved > 0)];
    await run(id, dir, 'a.md', 'n.ipynb');
    assert.match(state.panels[0].pages[0], /EDITED/);
    assert.equal(saved, 1);
    workspace.textDocuments = [edited(file, async () => false)];
    await run(id, dir, 'a.md');
    assert.match(state.shown.at(-1)!, /^error: .*unsaved changes could not be saved: a.md/);
    assert.equal((await pdfs(dir)).length, 2);
  }
});

test('a PDF that is saved but does not open is no failure', async () => {
  for (const openExternal of [() => false, () => assert.fail('no viewer')]) {
    for (const id of [CONVERT, NOTES]) {
      state.reset();
      const dir = await folder({ 'a.md': 'a' });
      state.config['notepdf.openAfterConvert'] = true;
      state.openExternal = openExternal as () => boolean;
      await run(id, dir, 'a.md');
      assert.match(state.shown.join('\n'), /warning: The PDF is saved but could not be opened: a/);
      assert.match(state.shown.join('\n'), /information: ✅/);
      assert.doesNotMatch(state.shown.join('\n'), /error/);
    }
  }
});

test('files with capital extensions are converted', async () => {
  const dir = await folder({ 'A.MD': 'a', 'B.HTML': 'b', 'C.IPYNB': '{}' });
  await run(CONVERT, dir, 'A.MD', 'B.HTML', 'C.IPYNB');
  assert.deepEqual(await pdfs(dir), ['A.pdf', 'B.pdf', 'C.pdf']);
  const manifest = await fs.readFile(path.join(MEDIA, '..', 'package.json'), 'utf-8');
  assert.doesNotMatch(manifest, /resourceExtname ==/);
  const conditions = [...manifest.matchAll(/resourceExtname =~ (\S+)/g)].map((m) => JSON.parse(`"${m[1].replace(/[)"',]*$/, '')}"`) as string);
  assert.ok(conditions.length > 20);
  for (const condition of conditions) {
    const [, source, flags] = /^\/(.*)\/(\w*)$/.exec(condition)!;
    assert.ok(new RegExp(source, flags).test('.MD') && !new RegExp(source, flags).test('.mdx'), condition);
  }
});

test('a slow older rendering does not replace a newer preview', async () => {
  const dir = await folder({ 'a.md': 'first ![a](http://127.0.0.1:9/slow.png)' });
  const realFetch = globalThis.fetch;
  let answer: () => void = () => undefined;
  globalThis.fetch = () => new Promise((_, reject) => (answer = () => reject(new Error('gone'))));
  try {
    await run(PREVIEW, dir, 'a.md');
    const panel: Panel = state.panels[0];
    await new Promise((resolve) => setTimeout(resolve, 50));
    workspace.textDocuments = [{ uri: Uri.file(path.join(dir, 'a.md')), isDirty: true, getText: () => 'second' }];
    workspace.changed.fire({ document: { uri: Uri.file(path.join(dir, 'a.md')) } });
    await until(() => panel.pages.length > 0);
    answer();
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.match(panel.pages.at(-1)!, /second/);
    assert.equal(panel.pages.length, 1);
    panel.dispose();
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a password of digits works without its quotes', async () => {
  for (const id of [`${CONVERT}WithPassword`, `${NOTES}WithPassword`]) {
    state.reset();
    state.config['notepdf.pdfPassword'] = 1234;
    const dir = await folder({ 'a.md': 'a' });
    await run(id, dir, 'a.md');
    const [name] = await pdfs(dir);
    assert.ok(name, state.shown.join());
    const bytes = await fs.readFile(path.join(dir, name));
    await assert.rejects(PDFDocument.load(bytes));
    assert.equal((await PDFDocument.load(bytes, { password: '1234' })).getPageCount(), 1);
  }
});
