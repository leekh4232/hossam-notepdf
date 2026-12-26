// Settings as they arrive from settings.json and the command line, and saving.
import * as assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { promises as fs } from 'fs';
import * as path from 'path';
import { test } from 'node:test';
import { PDFDocument } from '@cantoo/pdf-lib';
import { readSettings } from '../convert';
import { messageOf } from '../messages';
import { readSettings as readNoteSettings } from '../notefile';
import { fileNameOf, savePdf } from '../save';
import { cli, folder } from './helpers';

const config = (values: Record<string, unknown>) => ({ get: <T>(key: string, fallback: T): T => (key in values ? (values[key] as T) : fallback) });
const pdf = async () => {
  const doc = await PDFDocument.create();
  doc.addPage([200, 300]).drawRectangle({ x: 10, y: 10, width: 20, height: 20 });
  return doc.save();
};
const pdfs = async (dir: string) => (await fs.readdir(dir)).filter((name) => name.endsWith('.pdf')).sort();
const note = async (dir: string, ...args: string[]) => cli(['note', path.join(dir, 'a.pdf'), '--no-user-settings', ...args]);

test('a list given as text is a list', () => {
  for (const value of [['answer', 'x y'], 'answer, x y', '[answer,x y]', '["answer", "x y"]']) {
    assert.deepEqual(readSettings(config({ excludeCellTags: value })).excludeCellTags, ['answer', 'x y']);
  }
  assert.deepEqual(readSettings(config({ pdfPermissions: 'print,copy' })).pdfPermissions, ['print', 'copy']);
  assert.deepEqual(readNoteSettings(config({ pdfPermissions: '[print]' })).pdfPermissions, ['print']);
  assert.deepEqual(readSettings(config({ excludeCellTags: '' })).excludeCellTags, []);
});

test('a number is taken for a text setting', () => {
  assert.equal(readSettings(config({ ownerPassword: 9999, coverTitle: 2026 })).ownerPassword, '9999');
  assert.equal(readNoteSettings(config({ ownerPassword: 9999 })).ownerPassword, '9999');
});

test('--set follows the type of the setting and reports what it cannot use', async () => {
  const dir = await folder({ 'a.pdf': await pdf() });
  const owner = await note(dir, '--password=u1', '--set', 'ownerPassword=0099', '--set', 'note.outputFileName=owner');
  assert.doesNotMatch(owner.stderr, /⚠️/);
  await PDFDocument.load(await fs.readFile(path.join(dir, 'owner.pdf')), { password: '0099' });

  const good = await note(dir, '--set', 'note.paperSize=a4', '--set', 'note.lineGap=20', '--set', 'note.footerText=', '--set', 'pdfPermissions=[print,copy]', '--set', 'teacherMode=true', '--set', 'codeTheme=leekh', '--set', 'coverTitle="x"');
  assert.doesNotMatch(good.stderr, /⚠️/);
  for (const bad of ['pdfTheem=dark', 'pdfTheme=drak', 'note.lineGap=wide', 'note.lineGap=900', 'coverPage=yes', 'pdfPermissions=print,cpoy']) {
    const { stderr, exit } = await note(dir, '--set', bad);
    assert.equal(stderr.match(/⚠️ --set/g)?.length, 1, bad + stderr);
    assert.ok(stderr.includes(bad.split('=')[0]));
    assert.equal(exit, 0);
  }
});

test('a tag to leave out works in every spelling on the command line', async () => {
  const cell = (source: string, tags: string[]) => ({ cell_type: 'markdown', source, metadata: { tags } });
  const dir = await folder({ 'a.ipynb': JSON.stringify({ nbformat: 4, cells: [cell('ANSWER '.repeat(1500), ['answer']), cell('QUESTION', [])] }) });
  const count = async (value: string) => {
    const { stdout } = await cli(['convert', path.join(dir, 'a.ipynb'), '--no-user-settings', '--set', `excludeCellTags=${value}`, '--set', 'deviceScaleFactor=1']);
    return (await PDFDocument.load(await fs.readFile(stdout.trim()))).getPageCount();
  };
  assert.deepEqual(await Promise.all([count('answer'), count('[answer]')]), [1, 1]);
});

test('the file name stays in the output folder and fits the system', async () => {
  const dir = await folder({ 'a.pdf': await pdf() });
  for (const name of ['../../esc', 'x/y']) await note(dir, '--set', `note.outputFileName=${name}`);
  assert.deepEqual(await pdfs(dir), ['.._.._esc.pdf', 'a.pdf', 'x_y.pdf']);
  assert.equal(fileNameOf('a:b?c/d\\e', 'win32'), 'a_b_c_d_e');
  assert.equal(fileNameOf('con', 'win32'), '_con');
  assert.equal(fileNameOf('con.x', 'win32'), '_con.x');
  assert.equal(fileNameOf('a:b?c', 'darwin'), 'a:b?c');
});

test('two conversions at once never share a file name', async () => {
  const dir = await folder({ 'a.md': '' });
  const save = (n: number) => savePdf(path.join(dir, 'a.md'), { outputDirectory: 'out', outputFileName: '{name}.pdf' }, { name: 'a' }, Buffer.from(String(n)));
  const files = await Promise.all(Array.from({ length: 8 }, (_, n) => save(n)));
  assert.equal(new Set(files).size, 8);
  const contents = await Promise.all(files.map((file) => fs.readFile(file, 'utf-8')));
  assert.deepEqual(contents, ['0', '1', '2', '3', '4', '5', '6', '7']);
  assert.ok(files.includes(path.join(dir, 'out', 'a.pdf')) && files.includes(path.join(dir, 'out', 'a (7).pdf')));
});

test('a PDF that cannot be written whole is not left behind', { skip: process.platform === 'win32' }, async () => {
  const dir = await folder({ 'a.pdf': await pdf() });
  // A file size limit stands in for a full disk.
  const command = `ulimit -f 1; trap '' XFSZ; "${process.execPath}" "${path.join(__dirname, '..', 'cli.js')}" note "${path.join(dir, 'a.pdf')}" --no-user-settings`;
  const { status, stderr } = spawnSync('/bin/bash', ['-c', command], { encoding: 'utf-8' });
  assert.equal(status, 1, stderr);
  assert.deepEqual(await pdfs(dir), ['a.pdf']);
});

test('common file errors are put into words', async () => {
  const dir = await folder({ 'a.md': 'a' });
  const reason = (work: Promise<unknown>) => work.then(() => '', messageOf);
  assert.match(await reason(fs.readFile(path.join(dir, 'none.md'))), /^File or folder not found: .*none\.md$/);
  assert.match(await reason(fs.readFile(dir)), /^This is a folder/);
  // Windows ignores the mode of a folder.
  if (process.platform !== 'win32') {
    await fs.chmod(dir, 0o555);
    assert.match(await reason(savePdf(path.join(dir, 'a.md'), { outputDirectory: '', outputFileName: 'x' }, { name: 'a' }, Buffer.from(''))), /^No permission/);
    await fs.chmod(dir, 0o755);
  }
  assert.match(messageOf(Object.assign(new Error('x'), { code: 'ENOSPC' })), /disk is full/);
});
