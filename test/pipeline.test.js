import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/server.js';
import { createDocLog, scrub } from '../src/doclog.js';
import { learn, suggest } from '../src/postman/style.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'jm-'));

test('demo intake sorts mail, locks out failures and raises alerts', async () => {
  const dir = tmp();
  const app = createApp({ dataDir: dir, demo: true, env: {} });
  await app.seed();
  const folders = {};
  for (const m of app.store.messages()) folders[m.folder] = (folders[m.folder] || 0) + 1;
  assert.ok(folders.inbox >= 2);
  assert.ok(folders.locked >= 3);
  assert.equal(app.store.alerts().length, folders.locked);
  assert.ok(app.store.blocklist().senders.includes('service@paypa1-secure.com'));
  assert.ok(!app.store.blocklist().domains.includes('gmail.com'));
  assert.deepEqual(app.log.verify().ok, true);
});

test('the document log is a hash chain and catches tampering', async () => {
  const dir = tmp(); const file = path.join(dir, 'log.jsonl');
  const log = createDocLog(file);
  await log.record({ type: 'a', decision: 'one' });
  await log.record({ type: 'b', decision: 'two' });
  assert.equal(log.verify().ok, true);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('"one"', '"ONE"'));
  assert.equal(log.verify().ok, false);
});

test('secrets never reach the log', () => {
  const out = scrub({ basis: { password: 'hunter2', note: 'token=abc123 ok' } });
  assert.equal(out.basis.password, '[removed]');
  assert.ok(!JSON.stringify(out).includes('abc123'));
});

test('Postman learns the owner voice and refuses held mail', () => {
  const sample = JSON.parse(fs.readFileSync(new URL('../data/sample-mail.json', import.meta.url)));
  const p = learn(sample.sent);
  assert.equal(p.greeting, 'hey');
  assert.equal(p.signoff, 'thanks');
  assert.ok(p.casual);
  const msg = { ...sample.inbound[0], folder: 'inbox' };
  const out = suggest(msg, p);
  assert.equal(out.drafts.length, 3);
  assert.ok(out.drafts[0].text.startsWith('hey Sam,') || out.drafts[0].text.startsWith('Hey Sam,'));
  assert.equal(suggest({ ...msg, folder: 'quarantine' }, p).blocked, true);
});

test('server refuses path traversal and sets security headers', async () => {
  const app = createApp({ dataDir: tmp(), demo: false, env: {} });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const port = app.server.address().port;
  const res = await fetch(`http://127.0.0.1:${port}/..%2f..%2fpackage.json`);
  assert.equal(res.status, 404);
  const ok = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(ok.headers.get('x-frame-options'), 'DENY');
  const bad = await fetch(`http://127.0.0.1:${port}/api/scan`, { method: 'POST', body: 'x', headers: { 'content-type': 'text/plain' } });
  assert.equal(bad.status, 415);
  app.server.close();
});
