// Every message the extension shows has its Korean, and no Korean is left over.
import * as assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'fs';
import * as path from 'path';
import { test } from 'node:test';

const ROOT = path.join(__dirname, '..', '..');
const json = (name: string) => JSON.parse(readFileSync(path.join(ROOT, name), 'utf8')) as Record<string, string>;
const slots = (text: string) => [...new Set(text.match(/\{\d+\}/g) ?? [])].sort().join();

function messages(): Set<string> {
  const found = new Set<string>();
  for (const dir of ['src', 'src/feedback']) {
    for (const name of readdirSync(path.join(ROOT, dir)).filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))) {
      const source = readFileSync(path.join(ROOT, dir, name), 'utf8');
      for (const [, literal] of source.matchAll(/\bt\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g)) {
        found.add(literal.slice(1, -1).replace(/\\(.)/g, '$1'));
      }
    }
  }
  return found;
}

test('every message has a Korean translation with the same values', () => {
  const korean = json('l10n/bundle.l10n.ko.json');
  const used = messages();
  assert.ok(used.size > 100);
  assert.deepEqual([...used].filter((text) => !(text in korean)), []);
  assert.deepEqual(Object.keys(korean).filter((text) => !used.has(text)), []);
  assert.deepEqual(Object.keys(korean).filter((text) => slots(text) !== slots(korean[text])), []);
});

test('every setting and command has its text in both languages', () => {
  const [english, korean] = [json('package.nls.json'), json('package.nls.ko.json')];
  const used = new Set([...readFileSync(path.join(ROOT, 'package.json'), 'utf8').matchAll(/"%([^"%]+)%"/g)].map((m) => m[1]));
  for (const texts of [english, korean]) {
    assert.deepEqual([...used].filter((key) => !(key in texts)), []);
    assert.deepEqual(Object.keys(texts).filter((key) => !used.has(key)), []);
  }
});
