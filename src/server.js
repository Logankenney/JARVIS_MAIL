// Jarvis Mail · server. Node's own http module and no other dependencies, so there is nothing to patch
// but Node itself. Serves the app (public/) and a small JSON API.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { createDocLog } from './doclog.js';
import { createNotifier } from './notify.js';
import { createPipeline } from './engine/pipeline.js';
import { learn, suggest } from './postman/style.js';
import { detectProvider, validateAccount, PROVIDERS } from './accounts/providers.js';
import { ENGINE_VERSION, THRESHOLDS } from './engine/quarantine.js';

const MAX_BODY = 1024 * 1024;

// Where the app's own files come from. On a server they are read from disk beside this file. The Windows app
// carries them inside the .exe and passes its own reader (src/desktop.js), so nothing here assumes a folder.
export function diskAssets() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const pub = path.join(root, 'public');
  return {
    root,
    get(rel) {
      const file = path.normalize(path.join(pub, rel));
      if (!file.startsWith(pub + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
      return fs.readFileSync(file);
    },
    sample: () => fs.readFileSync(path.join(root, 'data', 'sample-mail.json'), 'utf8')
  };
}

const SECURITY_HEADERS = {
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin'
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

export const APP_VERSION = '0.2.0';

export function createApp({ dataDir, demo = process.env.DEMO !== '0', env = process.env, token = env.JARVIS_MAIL_TOKEN || '', assets = diskAssets(), desktop = false, before = null } = {}) {
  const TOKEN = token;
  let lastSeen = Date.now();
  if (!dataDir) dataDir = env.DATA_DIR || path.join(assets.root || process.cwd(), 'var');
  const store = createStore(path.join(dataDir, 'store.json'));
  const log = createDocLog(path.join(dataDir, 'doclog.jsonl'));
  const pipeline = createPipeline({ store, log, notify: createNotifier(env) });
  let profile = learn(store.sent());

  async function seed() {
    if (!demo || store.accounts().length) return;
    const sample = JSON.parse(assets.sample());
    const db = store.raw();
    sample.accounts.forEach(a => store.addAccount(a));
    db.vips.push(...sample.vips);
    db.contacts.push(...sample.contacts);
    sample.sent.forEach(s => store.addSent(s));
    await log.record({ type: 'system.seed', actor: 'system', decision: 'loaded demo mailboxes', basis: { accounts: sample.accounts.length, messages: sample.inbound.length } });
    for (const m of sample.inbound) await pipeline.intake(m);
    profile = learn(store.sent());
  }

  // Tiny fixed-window rate limit per client address: 120 requests a minute.
  const hits = new Map();
  function limited(ip) {
    const now = Math.floor(Date.now() / 60000);
    const k = `${ip}:${now}`;
    const n = (hits.get(k) || 0) + 1;
    hits.set(k, n);
    if (hits.size > 5000) hits.clear();
    return n > 120;
  }

  const send = (res, code, body, headers = {}) => {
    const isJson = typeof body !== 'string' && !Buffer.isBuffer(body);
    res.writeHead(code, { ...SECURITY_HEADERS, 'cache-control': 'no-store', ...(isJson ? { 'content-type': 'application/json' } : {}), ...headers });
    res.end(isJson ? JSON.stringify(body) : body);
  };

  function readJson(req) {
    return new Promise((resolve, reject) => {
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return reject(Object.assign(new Error('Send JSON.'), { code: 415 }));
      let size = 0; const chunks = [];
      req.on('data', c => { size += c.length; if (size > MAX_BODY) { reject(Object.assign(new Error('Too large.'), { code: 413 })); req.destroy(); } else chunks.push(c); });
      req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(Object.assign(new Error('Bad JSON.'), { code: 400 })); } });
      req.on('error', reject);
    });
  }

  function authorized(req) {
    if (!TOKEN) return true;
    const h = String(req.headers.authorization || '');
    const given = Buffer.from(h.startsWith('Bearer ') ? h.slice(7) : '');
    const want = Buffer.from(TOKEN);
    return given.length === want.length && crypto.timingSafeEqual(given, want);
  }

  const view = (m) => ({ id: m.id, account: m.account, folder: m.folder, from: m.from, replyTo: m.replyTo, subject: m.subject, date: m.date, preview: String(m.text || '').slice(0, 140), attachments: (m.attachments || []).map(a => ({ name: a.name, type: a.type, size: a.size })), verdict: m.report.verdict, level: m.report.level, scores: m.report.scores, destroyed: Boolean(m.destroyed), destroyedAt: m.destroyedAt, ipBlocked: m.ipBlocked || null });

  async function api(req, res, url) {
    const p = url.pathname;
    const method = req.method;
    if (p === '/api/health') return send(res, 200, { ok: true, version: APP_VERSION, desktop, engine: ENGINE_VERSION, thresholds: THRESHOLDS });
    if (!authorized(req)) return send(res, 401, { error: 'Sign in with your Jarvis Mail token.' });

    if (p === '/api/accounts' && method === 'GET') return send(res, 200, store.accounts().map(a => ({ id: a.id, address: a.address, provider: a.provider, label: a.label, color: a.color, status: a.status || 'demo' })));
    if (p === '/api/accounts' && method === 'POST') {
      const body = await readJson(req);
      const a = { address: String(body.address || '').trim().toLowerCase(), provider: body.provider || detectProvider(body.address), label: String(body.label || '').slice(0, 40), color: /^#[0-9a-f]{6}$/i.test(body.color) ? body.color : '#ff6a3d', imap: body.imap, smtp: body.smtp };
      const errors = validateAccount(a);
      if (store.accounts().some(x => x.address === a.address)) errors.push('That account is already added.');
      if (errors.length) return send(res, 400, { errors });
      const saved = store.addAccount({ address: a.address, provider: a.provider, label: a.label || a.address, color: a.color, status: PROVIDERS[a.provider].auth === 'oauth2' ? 'needs-sign-in' : 'needs-app-password' });
      await log.record({ type: 'account.add', actor: 'owner', subject: saved.address, decision: `added ${saved.provider} account`, basis: { provider: saved.provider } });
      return send(res, 201, saved);
    }
    const am = p.match(/^\/api\/accounts\/([\w-]+)$/);
    if (am && (method === 'PATCH' || method === 'DELETE')) {
      const acct = store.accounts().find(a => a.id === am[1]);
      if (!acct) return send(res, 404, { error: 'No such account.' });
      if (method === 'DELETE') {
        // The account is disconnected. Its mail and its records stay: nothing is deleted by removing an account.
        store.removeAccount(acct.id);
        await log.record({ type: 'account.remove', actor: 'owner', subject: acct.address, decision: 'account removed; its mail and records kept', basis: { provider: acct.provider } });
        return send(res, 200, { ok: true });
      }
      const body = await readJson(req);
      const change = {};
      if (typeof body.label === 'string' && body.label.trim()) change.label = body.label.trim().slice(0, 40);
      if (/^#[0-9a-f]{6}$/i.test(body.color || '')) change.color = body.color;
      store.updateAccount(acct.id, change);
      await log.record({ type: 'account.update', actor: 'owner', subject: acct.address, decision: `changed ${Object.keys(change).join(', ') || 'nothing'}`, basis: change });
      return send(res, 200, { ok: true });
    }
    if (p === '/api/providers') return send(res, 200, Object.fromEntries(Object.entries(PROVIDERS).map(([k, v]) => [k, { label: v.label, auth: v.auth }])));

    if (p === '/api/messages' && method === 'GET') {
      const folder = url.searchParams.get('folder') || 'inbox';
      const account = url.searchParams.get('account');
      const list = store.messages(folder).filter(m => !account || m.account === account).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      return send(res, 200, list.map(view));
    }
    if (p === '/api/counts') {
      const c = {}; for (const m of store.messages()) c[m.folder] = (c[m.folder] || 0) + 1;
      c.alerts = store.alerts().filter(a => !a.read).length;
      return send(res, 200, c);
    }
    let m;
    if ((m = p.match(/^\/api\/messages\/([\w-]+)$/)) && method === 'GET') {
      const msg = store.getMessage(m[1]);
      return msg ? send(res, 200, { ...view(msg), text: msg.text, links: msg.links || [], report: msg.report }) : send(res, 404, { error: 'Not found.' });
    }
    if ((m = p.match(/^\/api\/messages\/([\w-]+)\/(release|lockout|quarantine|phish|spam|notspam)$/)) && method === 'POST') {
      const act = { release: pipeline.release, lockout: pipeline.lockOut, quarantine: pipeline.quarantine, phish: pipeline.reportPhish, spam: pipeline.markSpam, notspam: pipeline.notSpam }[m[2]];
      try { await act(m[1]); } catch (e) { return send(res, 400, { error: e.message }); }
      return send(res, 200, { ok: true });
    }
    if ((m = p.match(/^\/api\/postman\/([\w-]+)$/)) && method === 'GET') {
      const msg = store.getMessage(m[1]);
      if (!msg) return send(res, 404, { error: 'Not found.' });
      const out = suggest(msg, profile);
      await log.record({ type: 'postman.suggest', actor: 'postman', subject: msg.id, decision: out.blocked ? 'refused: message not in inbox' : `offered ${out.drafts.length} drafts`, basis: out.basis || { folder: msg.folder } });
      return send(res, 200, out);
    }
    if (p === '/api/postman/profile') return send(res, 200, profile);
    if (p === '/api/postman/feedback' && method === 'POST') {
      const body = await readJson(req);
      await log.record({ type: 'postman.feedback', actor: 'owner', subject: String(body.messageId || ''), decision: String(body.action || '').slice(0, 20), basis: { intent: String(body.intent || '').slice(0, 20), edited: Boolean(body.edited) } });
      return send(res, 200, { ok: true });
    }
    if (p === '/api/send' && method === 'POST') {
      // Phase 1 records the owner's sent text (that is what Postman learns from). Real delivery goes out through the
      // account's provider once it is connected (docs/ROADMAP.md, phase 2).
      const body = await readJson(req);
      const to = String(body.to || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return send(res, 400, { error: 'Enter a valid recipient.' });
      if (store.blocklist().senders.includes(to)) return send(res, 400, { error: 'That address is locked out.' });
      store.addSent({ to, subject: String(body.subject || '').slice(0, 200), text: String(body.text || '').slice(0, 20000), from: body.from, inReplyTo: body.inReplyTo });
      profile = learn(store.sent());
      await log.record({ type: 'mail.send', actor: 'owner', subject: body.inReplyTo || to, decision: 'saved to sent; Postman relearned', basis: { samples: profile.samples } });
      return send(res, 200, { ok: true, profile });
    }
    if (p === '/api/scan' && method === 'POST') {
      const body = await readJson(req);
      const msg = { ...body, id: String(body.id || `m-${crypto.randomUUID().slice(0, 8)}`), account: body.account || store.accounts()[0]?.address };
      const out = await pipeline.intake(msg);
      return send(res, 200, out);
    }
    if (p === '/api/alerts' && method === 'GET') return send(res, 200, store.alerts());
    if ((m = p.match(/^\/api\/alerts\/([\w-]+)\/read$/)) && method === 'POST') {
      const a = store.alerts().find(x => x.id === m[1]); if (a) { a.read = true; store.save(); }
      return send(res, 200, { ok: true });
    }
    if (p === '/api/blocklist' && method === 'GET') return send(res, 200, store.blocklist());
    if (p === '/api/blocklist/unblock' && method === 'POST') {
      const body = await readJson(req);
      const what = String(body.sender || body.ip || body.domain || '').toLowerCase();
      store.unblock(what, 'owner');
      await log.record({ type: 'lockout.remove', actor: 'owner', subject: what, decision: 'removed from lockout by owner', basis: {} });
      return send(res, 200, { ok: true });
    }
    if (p === '/api/doclog') return send(res, 200, log.read(Number(url.searchParams.get('limit')) || 500));
    if (p === '/api/doclog/verify') return send(res, 200, log.verify());
    return send(res, 404, { error: 'Not found.' });
  }

  function serveStatic(req, res, url) {
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || !path.extname(rel)) rel = '/index.html';
    if (rel.includes('\0') || rel.split(/[\\/]/).includes('..')) return send(res, 404, 'Not found', { 'content-type': 'text/plain' });
    const body = assets.get(rel);
    if (!body) return send(res, 404, 'Not found', { 'content-type': 'text/plain' });
    const cache = rel === '/index.html' || rel === '/sw.js' ? 'no-cache' : 'public, max-age=3600';
    res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': TYPES[path.extname(rel)] || 'application/octet-stream', 'cache-control': cache });
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  const server = http.createServer(async (req, res) => {
    const ip = req.socket.remoteAddress || '';
    lastSeen = Date.now();
    try {
      if (limited(ip)) return send(res, 429, { error: 'Too many requests. Wait a minute.' });
      const url = new URL(req.url, 'http://localhost');
      if (before && await before(req, res, url, { send, readJson })) return;
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed.' });
      return serveStatic(req, res, url);
    } catch (e) {
      const code = e.code && Number.isInteger(e.code) ? e.code : 500;
      if (code === 500) console.error(e);
      return send(res, code, { error: code === 500 ? 'Something went wrong. It has been logged.' : e.message });
    }
  });

  return { server, seed, store, log, pipeline, lastSeen: () => lastSeen };
}
