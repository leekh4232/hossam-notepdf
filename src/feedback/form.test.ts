// Runs form.ts on vscode.stub.ts: npm run test:feedback
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import type { ExtensionContext } from 'vscode';
import { COMMAND, REPO } from './config';
import { registerFeedback } from './form';
import { commands, env, window } from './vscode.stub';
import https = require('https');

// The form must not reach the real GitHub from here.
let requests = 0;
https.request = (() => {
  requests++;
  throw new Error('no network in tests');
}) as unknown as typeof https.request;

test('a folder that cannot be written to is explained and leads to GitHub', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-form-'));
  try {
    const file = path.join(root, 'file');
    fs.writeFileSync(file, '');
    registerFeedback({
      globalStorageUri: { fsPath: path.join(file, 'storage') },
      extension: { packageJSON: { version: '1.0' } },
      subscriptions: [],
    } as unknown as ExtensionContext);
    commands.run[COMMAND]();
    await new Promise(setImmediate);
    assert.match(window.errors.join(), /cannot be saved on this computer \(E\w+\)/);
    assert.deepEqual(env.opened, [`https://github.com/${REPO}/issues/new`]);
    assert.equal(requests, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
