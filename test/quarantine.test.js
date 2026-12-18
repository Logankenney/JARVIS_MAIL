import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { analyze, THRESHOLDS } from '../src/engine/quarantine.js';
import { lookalikeOf } from '../src/engine/signals.js';

const sample = JSON.parse(fs.readFileSync(new URL('../data/sample-mail.json', import.meta.url)));
const ctx = { contacts: sample.contacts, vips: sample.vips, ownDomains: ['northwind-build.example.com'] };
const byId = Object.fromEntries(sample.inbound.map(m => [m.id, m]));

test('a normal message from a known contact passes', () => {
  const r = analyze(byId['m-1001'], ctx);
  assert.equal(r.verdict, 'clean');
  assert.ok(r.scores.risk < THRESHOLDS.suspicious);
});

test('a PDF from a known contact passes', () => {
  assert.equal(analyze(byId['m-1002'], ctx).verdict, 'clean');
});

test('a PayPal look-alike with a fake link fails and locks out the domain', () => {
  const r = analyze(byId['m-1003'], ctx);
  assert.equal(r.verdict, 'fail');
  assert.ok(r.signals.some(s => s.id === 'lookalike-domain'));
  assert.ok(r.signals.some(s => s.id === 'link-text-mismatch'));
  assert.equal(r.lockout.domain, 'paypa1-secure.com');
});

test('CEO wire fraud from a gmail address fails but never blocks gmail.com', () => {
  const r = analyze(byId['m-1004'], ctx);
  assert.equal(r.verdict, 'fail');
  assert.ok(r.signals.some(s => s.id === 'vip-impersonation'));
  assert.ok(r.signals.some(s => s.id === 'payment-fraud'));
  assert.equal(r.lockout.domain, null);
});

test('an HTML file dressed as a PDF is malware', () => {
  const r = analyze(byId['m-1005'], ctx);
  assert.ok(r.scores.malware >= 60, `malware ${r.scores.malware}`);
  assert.equal(r.verdict, 'fail');
});

test('a newsletter with a short link is only suspicious', () => {
  const r = analyze(byId['m-1006'], ctx);
  assert.notEqual(r.verdict, 'fail');
});

test('an executable from a look-alike of our own domain is critical', () => {
  const r = analyze(byId['m-1007'], ctx);
  assert.equal(r.level, 'critical');
  assert.ok(r.signals.some(s => s.id === 'executable-attachment'));
});

test('a sender already locked out fails on sight', () => {
  const r = analyze(byId['m-1001'], { ...ctx, blocked: { senders: ['sam.ortiz@example.org'], domains: [] } });
  assert.equal(r.verdict, 'fail');
});

test('look-alike detection', () => {
  assert.equal(lookalikeOf('rnicrosoft.com'), 'microsoft.com');
  assert.equal(lookalikeOf('paypal.com'), '');
  assert.equal(lookalikeOf('mail.google.com'), '');
  assert.equal(lookalikeOf('example.org'), '');
});

test('every point has a reason', () => {
  for (const m of sample.inbound) for (const s of analyze(m, ctx).signals) assert.ok(s.why && s.points > 0);
});

test('a macro document from a new supplier is held, not locked out', () => {
  assert.equal(analyze(byId['m-1008'], ctx).verdict, 'suspicious');
});

test('safe junk mail is spam, not a threat', () => {
  const r = analyze(byId['m-1009'], ctx);
  assert.equal(r.verdict, 'clean');
  assert.equal(r.spam, true);
  assert.equal(r.lockout, null);
});

test('real mail and newsletters are not spam; a marked sender is', () => {
  assert.equal(analyze(byId['m-1001'], ctx).spam, false);
  assert.equal(analyze(byId['m-1006'], ctx).spam, false);
  assert.equal(analyze(byId['m-1006'], { ...ctx, spamSenders: ['news@designweekly.example.com'] }).spam, true);
});

test('a threat is never filed as spam', () => {
  for (const id of ['m-1003', 'm-1004', 'm-1005', 'm-1007', 'm-1008']) assert.equal(analyze(byId[id], ctx).spam, false);
});
