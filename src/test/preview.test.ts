// The Markdown preview's page in headless Chrome.
import * as assert from 'node:assert/strict';
import { promises as fs } from 'fs';
import * as path from 'path';
import { after, test } from 'node:test';
import { pathToFileURL } from 'url';
import { Browser, findChrome } from '../chrome';
import { buildDocumentHtml, buildPreviewHtml, defaultSettings } from '../convert';
import { folder, MEDIA } from './helpers';

type Send = (method: string, params?: Record<string, unknown>, sessionId?: string) => Promise<Record<string, unknown>>;

const launched = Browser.launch(findChrome());
after(async () => (await launched).close());

const API = `window.sent = []; let taken = false;
window.acquireVsCodeApi = () => {
  if (taken) throw new Error('already acquired');
  taken = true;
  return { postMessage: (m) => sent.push(m), getState: () => undefined, setState: (s) => { window.saved = s; } };
};`;

// Opens the preview of the text and returns a function that runs code in it.
async function preview(text: string, width = 1200) {
  const browser = await launched;
  const send = (browser as unknown as { send: Send }).send.bind(browser);
  const settings = defaultSettings();
  const labels = { zoomOut: '-', zoomIn: '+', fitWidth: 'Fit', outline: 'Outline', noHeadings: 'None' };
  const dir = await folder({ 'a.md': text });
  const body = await buildDocumentHtml(path.join(dir, 'a.md'), text, settings, { file: 'a', name: 'a', date: '' }, () => undefined, true);
  await fs.writeFile(path.join(dir, 'p.html'), await buildPreviewHtml(MEDIA, body, settings, "'self'", labels, [], '1'));
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = (await send('Target.attachToTarget', { targetId, flatten: true })) as { sessionId: string };
  await send('Page.enable', {}, sessionId);
  await send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: API }, sessionId);
  await send('Page.navigate', { url: pathToFileURL(path.join(dir, 'p.html')).href }, sessionId);
  const evaluate = async (expression: string): Promise<unknown> => {
    const { result, exceptionDetails } = (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)) as { result: { value: unknown }; exceptionDetails?: unknown };
    assert.equal(exceptionDetails, undefined, JSON.stringify(exceptionDetails));
    return result.value;
  };
  for (let i = 0; i < 200 && !(await evaluate(`location.protocol === 'file:' && document.readyState === 'complete'`)); i++) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return evaluate;
}

const ZOOM = `Number(document.getElementById('capture-root').style.zoom)`;
const wheel = (...deltas: number[]) => `(async () => {
  for (const deltaY of ${JSON.stringify(deltas)}) {
    document.getElementById('np-viewer').dispatchEvent(new WheelEvent('wheel', { deltaY, ctrlKey: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  await new Promise((resolve) => setTimeout(resolve, 100));
  return ${ZOOM};
})()`;

test('pinching zooms one step at a time, a sideways movement not at all', async () => {
  const run = await preview('# a\n\ntext');
  assert.equal(await run(ZOOM), 1);
  assert.equal(await run(wheel(0, 0, 0)), 1, 'no movement');
  assert.equal(await run(wheel(-4, -4, -4, -4, -4)), 1, 'a slight pinch');
  assert.equal(await run(wheel(-4, -4, -4, -4)), 1.1, 'the rest of it');
  assert.equal(await run(wheel(-20, 20)), 1.1, 'turned back');
  assert.equal(await run(wheel(-90, -80, -70)), 1.25, 'a flick');
  assert.equal(await run(wheel(100)), 1.1, 'a mouse wheel');
});

test('a narrow preview leaves its width to the document', async () => {
  const layout = `(() => { const v = document.getElementById('np-viewer'), o = document.getElementById('np-outline'); return [v.clientWidth, o.offsetWidth]; })()`;
  const narrow = await preview('# a\n\ntext', 500);
  assert.deepEqual(await narrow(layout), [500, 0]);
  await narrow(`document.getElementById('np-toggle-outline').click()`);
  assert.deepEqual(await narrow(layout), [500, 260]);
  const wide = await preview('# a\n\ntext', 1200);
  assert.deepEqual(await wide(layout), [940, 260]);
});

test('a script in the document does not stop the toolbar', async () => {
  const run = await preview('# a\n\n<script>window.tried = 1; acquireVsCodeApi().postMessage({ type: "zoom", zoom: "5" });</script>\n\ntext');
  assert.equal(await run('window.tried'), 1);
  await run(`document.getElementById('np-zoom-in').click()`);
  assert.deepEqual(await run('sent'), [{ type: 'zoom', zoom: '1.1' }]);
});

test('a wide table fits the preview', async () => {
  const cells = Array.from({ length: 14 }, (_, i) => `heading-number-${i}`);
  const run = await preview(`| ${cells.join(' | ')} |\n|${'---|'.repeat(14)}\n| ${cells.join(' | ')} |\n`);
  assert.equal(await run(`document.querySelector('table').getBoundingClientRect().right <= document.getElementById('capture-root').getBoundingClientRect().right + 1`), true);
});
