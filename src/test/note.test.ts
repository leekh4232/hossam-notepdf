// Note areas around PDFs of every kind, and the text layer.
import * as assert from 'node:assert/strict';
import { promises as fs } from 'fs';
import * as path from 'path';
import { test } from 'node:test';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFPage, PDFRawStream, PDFString, decodePDFRawStream } from '@cantoo/pdf-lib';
import { generatePdfFromPages, readTextFont, TextRun } from '../convert';
import { addNotesToFile, readSettings } from '../notefile';
import { convertText, folder, MEDIA, RED_PNG } from './helpers';

const N = PDFName.of;

async function source(build: (page: PDFPage, doc: PDFDocument) => void, size: [number, number] = [600, 400]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage(size);
  page.drawRectangle({ x: 110, y: 120, width: 50, height: 50 });
  build(page, doc);
  return doc.save();
}

async function addNotes(bytes: Uint8Array, settings: Record<string, unknown> = {}, isCancelled = () => false) {
  const dir = await folder({ 'a.pdf': bytes, 'banner.png': RED_PNG });
  const log: string[] = [];
  const { outputPath, warnings } = await addNotesToFile(
    { mediaDir: MEDIA, log: (line: string) => log.push(line), t: (m: string, ...a: unknown[]) => m.replace(/\{(\d+)\}/g, (_, i: string) => String(a[Number(i)])), convert: () => assert.fail(), sourcePassword: async () => undefined, isCancelled } as never,
    path.join(dir, 'a.pdf'),
    undefined,
    undefined,
    readSettings({ get: <T>(key: string, fallback: T) => (key in settings ? (settings[key] as T) : fallback) }),
    () => undefined
  );
  const doc = await PDFDocument.load(await fs.readFile(outputPath));
  return { doc, warnings, log: log.filter((line) => line.startsWith('⚠️')) };
}

const decode = (stream: PDFRawStream) => Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1');
const contentOf = (page: PDFPage) => {
  const contents = page.node.Contents();
  return (contents instanceof PDFArray ? contents.asArray().map((ref) => page.doc.context.lookup(ref)) : [contents]).map((s) => decode(s as PDFRawStream)).join('\n');
};
// The original as it sits on the note page.
const original = (page: PDFPage) => {
  const objects = page.node.Resources()!.lookup(N('XObject'), PDFDict);
  const form = objects.values().map((ref) => page.doc.context.lookup(ref) as PDFRawStream).find((s) => s.dict.get(N('Subtype')) === N('Form'))!;
  const numbers = (key: string) => form.dict.lookup(N(key), PDFArray).asArray().map((n) => (n as PDFNumber).asNumber());
  return { box: numbers('BBox'), matrix: numbers('Matrix'), content: decode(form), form };
};

test('a page whose origin is not zero, or that is cropped, shows what a viewer shows', async () => {
  const moved = original((await addNotes(await source((page) => page.setMediaBox(100, 100, 595, 842)))).doc.getPage(0));
  assert.deepEqual([moved.box, moved.matrix], [[100, 100, 695, 942], [1, 0, 0, 1, -100, -100]]);
  const { doc } = await addNotes(await source((page) => page.setCropBox(100, 110, 300, 200)));
  const cropped = original(doc.getPage(0));
  assert.deepEqual([cropped.box, cropped.matrix], [[100, 110, 400, 310], [1, 0, 0, 1, -100, -110]]);
  assert.ok(doc.getPage(0).getWidth() < 400, 'laid out for the visible part');
  const plain = original((await addNotes(await source(() => undefined))).doc.getPage(0));
  assert.deepEqual(plain.box, [0, 0, 600, 400]);
});

test('comments and form values are drawn, links and bookmarks reported', async () => {
  const bytes = await source((page, doc) => {
    const { context } = doc;
    const picture = (content: string, extra = {}) => context.register(context.stream(content, { BBox: [0, 0, 10, 20], ...extra }));
    const annot = (entries: Record<string, unknown>) => page.node.addAnnot(context.register(context.obj({ Type: 'Annot', Rect: [100, 100, 120, 140], ...entries } as never)));
    annot({ Subtype: 'Highlight', AP: { N: picture('0 0 1 1 re f % SHOWN') } });
    annot({ Subtype: 'Ink', AP: { N: picture('% TURNED', { Matrix: [0, 1, -1, 0, 0, 0] }) } });
    annot({ Subtype: 'Square', F: 2, AP: { N: picture('% HIDDEN') } });
    annot({ Subtype: 'Popup' });
    annot({ Subtype: 'Highlight' });
    annot({ Subtype: 'Link' });
    const form = doc.getForm();
    form.createTextField('t').addToPage(page, { x: 10, y: 10, width: 100, height: 20 });
    form.createCheckBox('c').addToPage(page, { x: 10, y: 50, width: 10, height: 10 });
    form.getCheckBox('c').check();
    doc.catalog.set(N('Outlines'), context.obj({ First: context.register(context.obj({ Title: PDFString.of('a') })) }));
  });
  // The value of the field is saved without its picture.
  const doc = await PDFDocument.load(bytes);
  const field = doc.getForm().getTextField('t');
  field.acroField.dict.set(N('V'), PDFString.of('VALUE'));
  field.acroField.getWidgets().forEach((widget) => widget.dict.delete(N('AP')));
  const result = await addNotes(await doc.save({ updateFieldAppearances: false }));

  const page = original(result.doc.getPage(0));
  const objects = page.form.dict.lookup(N('Resources'), PDFDict).lookup(N('XObject'), PDFDict);
  const drawn = objects.values().map((ref) => decode(result.doc.context.lookup(ref) as PDFRawStream));
  assert.equal(drawn.length, 4, drawn.join('\n---\n'));
  assert.ok(drawn.some((c) => c.includes('SHOWN')) && drawn.some((c) => c.includes('TURNED')));
  assert.ok(!drawn.some((c) => c.includes('HIDDEN')));
  assert.ok(drawn.some((c) => /Tj/.test(c)), 'the value of the text field');
  // 10×20 onto 20×40; turned, its box is 20×10 with its left edge at -20.
  assert.match(page.content, /2 0 0 2 100 100 cm/);
  assert.match(page.content, /1 0 0 4 120 100 cm/);
  assert.equal(result.log.length, 3, result.log.join('\n'));
  assert.match(result.log.join(), /Comments.*: 1.*Links.*: 1.*Bookmarks/);
});

test('a page without comments stays as it was', async () => {
  const { doc, warnings } = await addNotes(await source(() => undefined));
  assert.equal(warnings, 0);
  assert.doesNotMatch(original(doc.getPage(0)).content, /Annot/);
  const blank = await PDFDocument.create();
  blank.addPage([600, 400]);
  assert.equal((await addNotes(await blank.save())).doc.getPageCount(), 1);
});

test('a square banner leaves room for notes, a wide one spans the page', async () => {
  const lines = async (settings: Record<string, unknown>) => {
    const page = (await addNotes(await source(() => undefined), { 'note.layoutMode': 'feedback', 'note.feedbackBannerImage': 'banner.png', ...settings })).doc.getPage(0);
    return contentOf(page);
  };
  const content = await lines({});
  const dashed = content.match(/\[2 3\] 0 d/g)?.length ?? 0;
  assert.ok(dashed >= 5, `${dashed} ruled lines`);
  // The banner is the last thing scaled; it stays on the page.
  const images = [...content.matchAll(/1 0 0 1 (\S+) (\S+) cm\s+1 0 0 1 0 0 cm\s+(\S+) 0 0 (\S+) 0 0 cm/g)].map((m) => m.slice(1).map(Number));
  assert.ok(images.length > 0 && images.every(([x, y]) => x > 0 && y > 0), JSON.stringify(images));
});

test('a long header ends inside the page', async () => {
  const { doc } = await addNotes(await source(() => undefined, [600, 300]), { 'note.headerText': '긴 머리말 '.repeat(60), 'note.footerText': '' });
  const page = doc.getPage(0);
  const short = await addNotes(await source(() => undefined, [600, 300]), { 'note.headerText': '긴 머리말', 'note.footerText': '' });
  const glyphs = (p: PDFPage) => (/<([0-9A-F]+)> Tj/.exec(contentOf(p))?.[1].length ?? 0) / 4;
  assert.equal(glyphs(short.doc.getPage(0)), 5);
  // At least half an em per character on average, so far fewer than 360.
  assert.ok(glyphs(page) > 20 && glyphs(page) < 130, String(glyphs(page)));
});

test('a damaged PDF is explained in words', async () => {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 20; i++) doc.addPage([600, 400]).drawText('page '.repeat(200) + i, { x: 10, y: 10, size: 5 });
  const bytes = await doc.save({ useObjectStreams: false });
  for (const share of [0.3, 0.5]) {
    await assert.rejects(addNotes(bytes.subarray(0, bytes.length * share)), (error: Error) => {
      assert.match(error.message, /damaged and cannot be read|no pages/);
      return true;
    });
  }
  const { log } = await addNotes(bytes.subarray(0, bytes.length * 0.8));
  assert.deepEqual(log, ['⚠️ Damaged pages of the PDF are missing: 2']);
  await assert.rejects(addNotes(Buffer.from('not a pdf')), /damaged and cannot be read/);
});

test('adding notes to many pages can be cancelled', async () => {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 200; i++) doc.addPage([600, 400]).drawRectangle({ x: 1, y: 1, width: 5, height: 5 });
  let cancelled = false;
  setTimeout(() => (cancelled = true), 1);
  await assert.rejects(addNotes(await doc.save(), {}, () => cancelled), /Cancelled/);
  // A click that comes with the last page still stops the save.
  let asked = 0;
  await assert.rejects(addNotes(await source(() => undefined), {}, () => ++asked > 2), /Cancelled/);
});

// ---------------------------------------------------------------------------
// The text layer
// ---------------------------------------------------------------------------

test('characters the font lacks can be searched too', async () => {
  const run = (t: string): TextRun => ({ t, x: 50, y: 50, w: 200, h: 20, fs: 16 });
  const rare = Array.from({ length: 300 }, (_, i) => String.fromCodePoint(0x20000 + i));
  const pdf = await generatePdfFromPages([`data:image/png;base64,${RED_PNG.toString('base64')}`], [[run('확인 ✓ 완료'), run('👨‍👩‍👧⚠️'), run('\ue900\u200b'), ...rare.map(run)]], 794, 1123, { fontBytes: await readTextFont(MEDIA) });
  const doc = await PDFDocument.load(pdf);
  const fonts = doc.context.enumerateIndirectObjects().map(([, object]) => object).filter((o): o is PDFDict => o instanceof PDFDict && o.get(N('Subtype')) === N('Type3'));
  assert.equal(fonts.length, 2, 'one font holds 255 characters');
  const map = decode(fonts[0].lookup(N('ToUnicode')) as PDFRawStream);
  assert.match(map, /<01> <2713>/);
  assert.match(map, /<02> <D83DDC68200DD83DDC69200DD83DDC67>/);
  assert.match(map, /<03> <26A0FE0F>/);
  assert.doesNotMatch(map, /E900|<200B>/);
  const content = contentOf(doc.getPage(0));
  // One line of text: known, unknown and known characters in one text object.
  assert.match(content, /BT[^E]*?Tj[^E]*?<01> Tj[^E]*?Tj\s+ET/);
});

test('a converted document holds its special characters', async () => {
  const doc = await PDFDocument.load((await convertText('a.md', '완료 ✓ █ 👍')).pdf);
  const type3 = doc.context.enumerateIndirectObjects().map(([, o]) => o).find((o) => o instanceof PDFDict && o.get(N('Subtype')) === N('Type3')) as PDFDict;
  assert.match(decode(type3.lookup(N('ToUnicode')) as PDFRawStream), /2713[\s\S]*D83DDC4D/);
});
