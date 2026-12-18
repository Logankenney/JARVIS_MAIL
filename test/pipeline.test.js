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

test('owner buttons: quarantine, report phish, spam and not spam', async () => {
  const app = createApp({ dataDir: tmp(), demo: true, env: {} });
  await app.seed();
  const { pipeline, store, log } = app;
  assert.equal(store.getMessage('m-1009').folder, 'spam');
  const alertsBefore = store.alerts().length;

  await pipeline.quarantine('m-1002');
  assert.equal(store.getMessage('m-1002').folder, 'quarantine');
  await pipeline.release('m-1002');

  await pipeline.markSpam('m-1006');
  assert.equal(store.getMessage('m-1006').folder, 'spam');
  assert.ok(store.spamlist().includes('news@designweekly.example.com'));
  assert.equal(store.alerts().length, alertsBefore, 'spam raises no alert');
  assert.ok(!store.blocklist().senders.includes('news@designweekly.example.com'), 'spam locks nobody out');
  const again = await pipeline.intake({ ...store.getMessage('m-1006'), id: 'm-2001', folder: undefined, report: undefined });
  assert.equal(again.folder, 'spam');
  await pipeline.notSpam('m-1006');
  assert.equal(store.getMessage('m-1006').folder, 'inbox');
  assert.ok(!store.spamlist().includes('news@designweekly.example.com'));

  await pipeline.reportPhish('m-1001');
  assert.equal(store.getMessage('m-1001').folder, 'locked');
  assert.ok(store.blocklist().senders.includes('sam.ortiz@example.org'));
  assert.equal(store.alerts().length, alertsBefore + 1);
  const entry = log.read().find(e => e.type === 'phish.report');
  assert.equal(entry.basis.miss, true);
  await assert.rejects(() => pipeline.markSpam('m-1001'));
  assert.equal(log.verify().ok, true);
});

test('higher security review destroys confirmed threats and blocks the sender IP', async () => {
  const dir = tmp();
  const app = createApp({ dataDir: dir, demo: true, env: {} });
  await app.seed();
  const { pipeline, store, log } = app;

  const dead = store.getMessage('m-1003');
  assert.equal(dead.destroyed, true);
  assert.equal(dead.text, '');
  assert.equal(dead.subject, '[destroyed]');
  assert.deepEqual(dead.links, []);
  assert.equal(dead.headers, undefined);
  assert.ok(store.blocklist().ips.includes('203.0.113.45'));
  // no trace of the content is left on disk, in the store or the log
  const disk = fs.readFileSync(path.join(dir, 'store.json'), 'utf8') + fs.readFileSync(path.join(dir, 'doclog.jsonl'), 'utf8');
  assert.ok(!disk.includes('unusual activity'));
  assert.ok(!disk.includes('PasswordTool.exe'));
  assert.ok(!disk.includes('paypa1-secure.com/login'));

  // a shared provider's server is never blocked
  assert.equal(store.getMessage('m-1004').destroyed, true);
  assert.ok(!store.blocklist().ips.includes('209.85.220.41'));

  // only suspicious: reviewed, not confirmed, kept whole for the owner
  const held = store.getMessage('m-1008');
  assert.equal(held.folder, 'quarantine');
  assert.ok(!held.destroyed);
  assert.ok(held.text.length > 0);
  assert.ok(log.read().some(e => e.type === 'security.review' && e.subject === 'm-1008' && e.decision.startsWith('not confirmed')));

  // new mail from a blocked IP fails on sight
  const next = await pipeline.intake({ id: 'm-3001', account: 'owner.side@gmail.com', from: { name: 'New Name', address: 'hello@fresh-domain.example.org' }, subject: 'Hi', text: 'Hello there', headers: { 'x-originating-ip': '203.0.113.45', 'authentication-results': 'spf=pass; dkim=pass; dmarc=pass' } });
  assert.equal(next.report.verdict, 'fail');
  assert.equal(store.getMessage('m-3001').destroyed, true);

  // the owner reports the held one: destroyed, IP blocked
  await pipeline.reportPhish('m-1008');
  assert.equal(store.getMessage('m-1008').destroyed, true);
  assert.ok(store.blocklist().ips.includes('192.0.2.17'));
  assert.equal(log.verify().ok, true);
});
