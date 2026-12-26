// What an .html source and the documents' linked files may bring in, and what
// is reported when something is left out.
import * as assert from 'node:assert/strict';
import { promises as fs } from 'fs';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import { test } from 'node:test';
import { pathToFileURL } from 'url';
import { Browser, findChrome } from '../chrome';
import { cli, code, convert, convertText, display, folder, notebook, pixels, RED_PNG, redSvg, warningsOf } from './helpers';

const isRed = (page: string, least = 200) => assert.ok(pixels(page).count(255, 0, 0) >= least, 'the red picture is missing');

test('a stylesheet link brings in only .css files, behind links too', async () => {
  const dir = await folder({ 'key.txt': 'SECRET-1', 'ok.css': 'p::after{content:"STYLED"}', 'doc.html': '' });
  await fs.symlink(path.join(dir, 'key.txt'), path.join(dir, 'fake.css'));
  await fs.writeFile(
    path.join(dir, 'doc.html'),
    `<link rel="stylesheet" href="key.txt"><link rel="stylesheet" href="fake.css"><link rel="stylesheet" href="ok.css">
     <style>@import "key.txt"; p{color:red}</style><script src="key.txt"></script><p id="p">x</p>
     <script>document.body.append([...document.querySelectorAll('style,script[src]')].map(e => e.textContent).join('|'))</script>`
  );
  const result = await convert(path.join(dir, 'doc.html'));
  assert.doesNotMatch(result.text, /SECRET/);
  assert.match(result.text, /STYLED/);
  assert.equal(warningsOf(result).length, 4, warningsOf(result).join('\n'));
});

test('a document with scripts gets nothing from outside its folder, one without does', async () => {
  const dir = await folder({
    'out.css': 'body::after{content:"OUTSIDE"}',
    'out.js': 'document.title="OUTSIDE"',
    'red.svg': redSvg(),
    'in/script.html': '<link rel="stylesheet" href="../out.css"><img src="../red.svg"><div style="background:url(../red.svg);height:40px"></div><script>document.body.append(document.documentElement.outerHTML.includes("OUT" + "SIDE") ? "LEAK" : "SAFE")</script>',
    'in/handler.html': '<link rel="stylesheet" href="../out.css"><p onclick="1">x</p>',
    'in/plain.html': '<link rel="stylesheet" href="../out.css"><img src="../red.svg">',
  });
  const script = await convert(path.join(dir, 'in/script.html'));
  assert.match(script.text, /SAFE/);
  assert.equal(warningsOf(script).length, 3);
  assert.equal(pixels(script.pages[0]).count(255, 0, 0), 0);
  assert.equal(warningsOf(await convert(path.join(dir, 'in/handler.html'))).length, 1);
  const plain = await convert(path.join(dir, 'in/plain.html'));
  assert.deepEqual(warningsOf(plain), []);
  isRed(plain.pages[0]);
});

test('no other way of reading a local file or sending data out works', async () => {
  let connections = 0;
  const server = net.createServer((socket) => {
    connections++;
    socket.destroy();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as net.AddressInfo;
  const dir = await folder({ 'key.html': 'SECRET-2', 'key.txt': 'SECRET-2' });
  const url = pathToFileURL(path.join(dir, 'key.html')).href;
  await fs.writeFile(
    path.join(dir, 'doc.html'),
    `<iframe src="key.html"></iframe><iframe src="${url}"></iframe><object data="key.html"></object><embed src="key.html">
     <link rel="import" href="key.html"><form id="f" action="http://127.0.0.1:${port}/form" method="post"><input name="a" value="b"></form>
     <p id="out">start</p>
     <script>
       const say = (t) => document.getElementById('out').append(' ' + t);
       for (const u of ['key.txt', '${url}', 'http://127.0.0.1:${port}/f', 'https://127.0.0.1:${port}/f'])
         fetch(u).then((r) => r.text()).then((t) => say('READ ' + t), () => say('blocked'));
       try { new WebSocket('ws://127.0.0.1:${port}/'); } catch { }
       navigator.sendBeacon('http://127.0.0.1:${port}/b', 'x');
       say(typeof RTCPeerConnection + typeof webkitRTCPeerConnection);
       document.getElementById('f').submit();
       window.open('http://127.0.0.1:${port}/w');
       setTimeout(() => { for (const f of document.querySelectorAll('iframe,object,embed')) { try { say(f.contentDocument.body.textContent); } catch { } } }, 200);
     </script>`
  );
  const result = await convert(path.join(dir, 'doc.html'));
  server.close();
  assert.doesNotMatch(result.text, /SECRET|READ/);
  assert.equal(result.text.match(/blocked/g)?.length, 4);
  assert.match(result.text, /undefinedundefined/);
  assert.equal(connections, 0);
  assert.ok(warningsOf(result).some((line) => line.includes('connect-src')));
});

test('a dialog does not stop the conversion, and leaving the page is explained', async () => {
  assert.match((await convertText('doc.html', '<p>before</p><script>alert(1); confirm(2)</script><p>after</p>')).text, /after/);
  assert.match((await convertText('doc.md', 'before\n\n<script>alert(1)</script>\n\nafter')).text, /after/);
  const started = Date.now();
  await assert.rejects(convertText('doc.html', '<script>location.href="https://example.invalid/"</script>'), /tried to open another page/);
  await assert.rejects(convertText('doc.html', '<meta http-equiv="refresh" content="0;url=https://example.invalid/">x'), /tried to open another page/);
  assert.ok(Date.now() - started < 15_000);
});

test('a script that takes the page API first does not stop the conversion', async () => {
  assert.match((await convertText('doc.md', 'text\n\n<script>acquireVsCodeApi(); window.acquireVsCodeApi = () => { throw new Error("taken"); }</script>')).text, /text/);
});

test('lazy images below the view are captured', async () => {
  const lazy = `<div style="height:9000px">x</div><img loading="lazy" src="red.svg">`;
  for (const name of ['doc.html', 'doc.md']) {
    isRed((await convertText(name, lazy, {}, { 'red.svg': redSvg() })).pages.at(-1)!);
  }
});

test('pictures in style attributes are embedded', async () => {
  for (const name of ['doc.html', 'doc.md']) {
    for (const url of ['red.svg', "'red.svg'", '&quot;red.svg&quot;']) {
      const result = await convertText(name, `<div style="height:40px;background:url(${url})">x</div>`, {}, { 'red.svg': redSvg() });
      isRed(result.pages[0]);
      assert.deepEqual(warningsOf(result), []);
    }
  }
});

test('every form of <img> is embedded', async () => {
  const forms = ['<img src=red.svg>', '<img data-src="none.png" src="red.svg">', '<img alt="a > b" src="red.svg">', "<IMG SRC='red.svg'>", '<img src="red.svg" srcset="none.png 2x">', '<svg width="40" height="40"><image href="red.png" width="40" height="40"/></svg>'];
  for (const form of forms) {
    const result = await convertText('doc.md', `x\n\n<p>${form}</p>`, {}, { 'red.svg': redSvg(), 'red.png': RED_PNG });
    isRed(result.pages[0]);
    assert.deepEqual(warningsOf(result), [], form);
  }
});

test('an image that cannot be shown is reported once, one in a comment never', async () => {
  const broken = await convertText('doc.md', 'x ![a](broken.png) <!-- <img src="none.png"> -->', {}, { 'broken.png': RED_PNG.subarray(0, 30) });
  assert.deepEqual(warningsOf(broken), ['⚠️ Image could not be read: broken.png']);
  assert.equal(warningsOf(await convertText('doc.md', '![a](none.png)')).length, 1);
  assert.equal(warningsOf(await convertText('doc.html', '<img src="none.png"><script src="none.js"></script><style>p{background:url(none.png)}</style><p>x</p>')).length, 3);
  const ico = Buffer.concat([Buffer.from([0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 32, 0]), Buffer.from(Uint32Array.of(RED_PNG.length, 22).buffer), RED_PNG]);
  assert.deepEqual(warningsOf(await convertText('doc.md', '![a](a.ico)', {}, { 'a.ico': ico })), []);
});

test('deferred scripts run after the page is built', async () => {
  for (const attribute of ['defer', 'async']) {
    const html = `<head><script ${attribute} src="s.js"></script></head><body><p id="t">OLD</p></body>`;
    const js = `const go = () => { document.getElementById('t').textContent = '바뀜'; }; ${attribute === 'defer' ? 'go()' : "document.readyState === 'loading' ? addEventListener('DOMContentLoaded', go) : go()"};`;
    const result = await convertText('doc.html', html, {}, { 's.js': js });
    assert.match(result.text, /바뀜/);
    assert.deepEqual(warningsOf(result), []);
  }
});

test('text files are decoded by what they declare', async () => {
  const korean = Buffer.from([0xc7, 0xd1, 0xb1, 0xdb]); // 한글 in EUC-KR
  const html = Buffer.concat([Buffer.from('<meta charset="euc-kr"><link rel="stylesheet" href="s.css"><p>'), korean, Buffer.from('</p>')]);
  const css = Buffer.concat([Buffer.from('p::after{content:"-'), korean, Buffer.from('"}')]);
  assert.match((await convertText('doc.html', html, {}, { 's.css': css })).text, /한글/);
  assert.match((await convertText('doc.md', korean)).text, /한글/);
  assert.match((await convertText('doc.md', Buffer.from('\ufeff한글', 'utf16le'))).text, /한글/);
  assert.match((await convertText('doc.html', '<meta charset="utf-8"><p>한글</p>')).text, /한글/);
});

test('blocked remote scripts are reported', async () => {
  const plotly = await convertText('doc.ipynb', notebook(code('1', [display({ 'text/html': '<div>x</div><script src="https://cdn.example.invalid/p.js"></script>' })])));
  assert.equal(warningsOf(plotly).length, 1);
  assert.match(warningsOf(plotly)[0], /cdn\.example\.invalid/);
  const http = await convertText('doc.html', '<p>x</p><script src="http://127.0.0.1:9/x.js"></script>');
  assert.equal(warningsOf(http).length, 1);
});

test('a notebook output with a picture beside its HTML uses the picture', async () => {
  const output = display({ 'text/html': '<script src="https://cdn.example.invalid/p.js"></script>', 'image/svg+xml': redSvg() });
  const result = await convertText('doc.ipynb', notebook(code('1', [output])));
  isRed(result.pages[0]);
  assert.deepEqual(warningsOf(result), []);
});

test('addresses in CSS are read like a browser does', async () => {
  const css = `/* url(none.png) @import "none.css"; */ @font-face{font-family:F;src:url(f.eot?#iefix) format("embedded-opentype")} p::before{content:"url(none.png)"} div{height:40px;background:url("red.svg?a=1#x")}`;
  const result = await convertText('doc.html', `<link rel="stylesheet" href="a&amp;b.css"><p>x</p><div></div>`, {}, { 'a&b.css': css, 'red.svg': redSvg() });
  assert.deepEqual(warningsOf(result), []);
  isRed(result.pages[0]);
});

// ---------------------------------------------------------------------------
// The browser going away
// ---------------------------------------------------------------------------

test('a browser that does not start fails every file with exit code 1', async () => {
  const dir = await folder({ 'a.md': 'a', 'b.md': 'b' });
  const result = await cli(['convert', path.join(dir, 'a.md'), path.join(dir, 'b.md'), '--no-user-settings', '--chrome', process.execPath]);
  assert.equal(result.exit, 1);
  assert.equal(result.stderr.match(/❌/g)?.length, 2);
});

// On Windows kill() ends the process at once, unlike Ctrl+C.
test('stopping the command line removes its temporary files', { skip: process.platform === 'win32' }, async () => {
  const dir = await folder({ 'a.html': '<script>const end = Date.now() + 8000; while (Date.now() < end);</script>' });
  const tmp = await folder();
  const env = process.env.TMPDIR;
  process.env.TMPDIR = tmp;
  try {
    const { exit } = await cli(['convert', path.join(dir, 'a.html'), '--no-user-settings'], (kill) => setTimeout(() => kill('SIGINT'), 2500));
    assert.equal(exit, 1);
    assert.deepEqual((await fs.readdir(tmp)).filter((name) => name.startsWith('notepdf-')), []);
  } finally {
    if (env === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = env;
  }
});

test('files an earlier run left are removed a day later', async () => {
  const make = () => fs.mkdtemp(path.join(os.tmpdir(), 'notepdf-'));
  const [old, recent] = [await make(), await make()];
  const twoDaysAgo = Date.now() / 1000 - 2 * 24 * 60 * 60;
  await fs.writeFile(path.join(old, 'x'), '');
  await fs.utimes(old, twoDaysAgo, twoDaysAgo);
  await (await Browser.launch(findChrome())).close();
  await assert.rejects(fs.access(old));
  await fs.rm(recent, { recursive: true });
});

test('a browser slow to close leaves no files behind', { skip: process.platform === 'win32' }, async () => {
  const dir = await folder({
    'chrome': `#!${process.execPath}
const fs = require('fs');
const profile = process.argv.find((arg) => arg.startsWith('--user-data-dir=')).slice(16);
process.on('SIGTERM', () => undefined);
fs.writeFileSync(__dirname + '/started', profile);
setInterval(() => { try { fs.mkdirSync(profile, { recursive: true }); fs.writeFileSync(profile + '/' + Date.now(), ''); } catch { } }, 1);
setTimeout(() => process.exit(), 8000);`,
  });
  await fs.chmod(path.join(dir, 'chrome'), 0o755);
  const browser = await Browser.launch(path.join(dir, 'chrome'));
  const profile = () => fs.readFile(path.join(dir, 'started'), 'utf-8').catch(() => '');
  while (!(await profile())) await new Promise((resolve) => setTimeout(resolve, 20));
  await browser.close();
  await new Promise((resolve) => setTimeout(resolve, 100));
  await assert.rejects(fs.access(path.dirname(await profile())));
});
