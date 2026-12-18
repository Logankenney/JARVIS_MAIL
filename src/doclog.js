// Jarvis Mail · document control log.
//
// Every step and decision the system makes is one line in an append-only JSONL file. Each line carries the
// SHA-256 of the line before it, so a deleted or edited line breaks the chain and `verify()` finds it.
// This file is what Jarvis Document Control files (docs/DOCUMENT_CONTROL.md): export it, or let Jarvis pull it
// from GET /api/doclog.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

// Removes anything that looks like a secret before it is written. A log must never hold a password or token.
const SECRET = /(password|passwd|token|secret|api[_-]?key|authorization|cookie)\s*[:=]\s*\S+/gi;
export function scrub(value) {
  return JSON.parse(JSON.stringify(value ?? null), (k, v) => {
    if (/password|token|secret|apikey|api_key|authorization|cookie/i.test(k)) return '[removed]';
    return typeof v === 'string' ? v.replace(SECRET, '$1=[removed]') : v;
  });
}

export function createDocLog(file) {
  let last = 'GENESIS';
  let seq = 0;
  if (file && fs.existsSync(file)) {
    const lines = fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean);
    if (lines.length) { const e = JSON.parse(lines.at(-1)); last = e.hash; seq = e.seq; }
  }

  async function record(entry) {
    const e = { seq: ++seq, at: new Date().toISOString(), product: 'jarvis-mail', ...scrub(entry), prev: last };
    e.hash = sha(JSON.stringify(e));
    last = e.hash;
    if (file) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.appendFileSync(file, JSON.stringify(e) + '\n', { mode: 0o600 });
    }
    return e;
  }

  function read(limit = 500) {
    if (!file || !fs.existsSync(file)) return [];
    return fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).slice(-limit).map(l => JSON.parse(l));
  }

  function verify() {
    if (!file || !fs.existsSync(file)) return { ok: true, entries: 0 };
    let prev = 'GENESIS', n = 0;
    for (const line of fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean)) {
      const e = JSON.parse(line); n++;
      const { hash, ...rest } = e;
      if (e.prev !== prev || sha(JSON.stringify(rest)) !== hash) return { ok: false, entries: n, brokenAt: e.seq };
      prev = hash;
    }
    return { ok: true, entries: n };
  }

  return { record, read, verify };
}
