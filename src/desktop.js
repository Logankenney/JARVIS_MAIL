// Jarvis Mail · Windows app (JM-015). One file, no installer needed, nothing listening beyond this PC.
//
// What it does on launch:
//   1. Starts the same Jarvis Mail server as the web version, on 127.0.0.1 only, on a port Windows picks.
//   2. Makes a fresh 256-bit key for this launch. Every request must carry it. It is never written to disk.
//   3. Opens the app in its own window and hands that window a one-use code to collect the key.
//   4. Closes itself when the window closes.
// Mail, settings and the document log live in %LOCALAPPDATA%\JarvisMail\data.
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import sea from 'node:sea';
import { createApp, diskAssets, APP_VERSION } from './server.js';

const WIN = process.platform === 'win32';
const home = WIN ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'JarvisMail')
  : path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'JarvisMail');
const HOME = process.env.JARVIS_MAIL_HOME || home;
const SELFTEST = process.argv.includes('--selftest');
const PIPE = WIN ? `\\\\.\\pipe\\jarvis-mail-${os.userInfo().username.replace(/[^\w.-]/g, '_')}` : path.join(HOME, 'app.sock');

fs.mkdirSync(HOME, { recursive: true });
const logFile = path.join(HOME, 'desktop.log');
function note(line) { try { fs.appendFileSync(logFile, `${new Date().toISOString()} ${line}\n`); } catch { /* the log must never stop the app */ } }

// The app's own files travel inside the .exe. Run from source (`node src/desktop.js`) they come from disk.
function embeddedAssets() {
  const cache = new Map();
  const read = (key) => {
    if (!cache.has(key)) { try { cache.set(key, Buffer.from(sea.getAsset(key))); } catch { cache.set(key, null); } }
    return cache.get(key);
  };
  return { root: HOME, get: (rel) => read(`public${rel}`), sample: () => read('data/sample-mail.json').toString('utf8') };
}

function findBrowser() {
  if (!WIN) return null;
  const roots = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  for (const rel of ['Microsoft\\Edge\\Application\\msedge.exe', 'Google\\Chrome\\Application\\chrome.exe'])
    for (const root of roots) { const p = path.join(root, rel); if (fs.existsSync(p)) return p; }
  return null;
}

async function main() {
  // One copy at a time. A second launch asks the first for a new window, then leaves.
  if (!SELFTEST && await new Promise((resolve) => {
    const c = net.connect(PIPE, () => { c.end('open\n'); resolve(true); });
    c.on('error', () => resolve(false));
  })) return;

  const token = crypto.randomBytes(32).toString('base64url');
  const codes = new Map();
  const newCode = () => { const c = crypto.randomBytes(24).toString('base64url'); codes.set(c, Date.now() + 60_000); return c; };
  let origin = '';

  const before = async (req, res, url, { send, readJson }) => {
    // Only this PC, only under this address: a web page elsewhere cannot reach the app by pointing a name at 127.0.0.1.
    if (req.headers.host !== origin.slice('http://'.length)) { send(res, 403, { error: 'Not allowed.' }); return true; }
    if (req.headers.origin && req.headers.origin !== origin) { send(res, 403, { error: 'Not allowed.' }); return true; }
    if (url.pathname === '/desktop/claim' && req.method === 'POST') {
      const { code } = await readJson(req);
      const until = codes.get(String(code));
      codes.delete(String(code));
      if (!until || until < Date.now()) send(res, 403, { error: 'This window link has been used or has expired. Start Jarvis Mail again.' });
      else send(res, 200, { token });
      return true;
    }
    return false;
  };

  const app = createApp({
    dataDir: path.join(HOME, 'data'), demo: process.env.JARVIS_MAIL_DEMO !== '0', token, desktop: true, before,
    assets: sea.isSea() ? embeddedAssets() : diskAssets(),
    env: { ...process.env, JARVIS_MAIL_TOKEN: token }
  });
  await app.seed();
  await new Promise((resolve, reject) => { app.server.once('error', reject); app.server.listen(0, '127.0.0.1', resolve); });
  origin = `http://127.0.0.1:${app.server.address().port}`;
  note(`started ${APP_VERSION} on ${origin}`);

  if (SELFTEST) return selftest(origin, token, newCode);

  const browser = findBrowser();
  let first = true;
  const openWindow = () => {
    const url = `${origin}/#t=${newCode()}`;
    if (browser) {
      const child = spawn(browser, [`--app=${url}`, `--user-data-dir=${path.join(HOME, 'window')}`, '--no-first-run', '--no-default-browser-check', '--window-size=1320,880'], { stdio: 'ignore' });
      child.on('error', (e) => note(`window failed: ${e.message}`));
      // The first window owns the browser process. When it ends, every Jarvis Mail window is closed.
      if (first) child.on('exit', () => { note('window closed; stopping'); process.exit(0); });
    } else if (WIN) {
      spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { stdio: 'ignore', detached: true }).unref();
    } else {
      spawn('xdg-open', [url], { stdio: 'ignore', detached: true }).on('error', () => console.log(`Open ${url}`)).unref();
    }
    first = false;
  };

  if (!WIN) fs.rmSync(PIPE, { force: true });
  net.createServer((c) => { c.on('data', () => openWindow()); c.on('error', () => {}); }).on('error', (e) => note(`pipe: ${e.message}`)).listen(PIPE);
  openWindow();

  // No Edge or Chrome: the app runs in the default browser, and stops when that tab has been silent for 3 minutes.
  if (!browser) setInterval(() => { if (Date.now() - app.lastSeen() > 180_000) { note('idle; stopping'); process.exit(0); } }, 15_000);
}

// `JarvisMail.exe --selftest`: proves the built app serves its pages, guards its API and scores mail. Used by CI.
async function selftest(origin, token, newCode) {
  const out = { version: APP_VERSION, sea: sea.isSea(), platform: process.platform, checks: {} };
  const ok = (name, pass) => { out.checks[name] = Boolean(pass); };
  const auth = { authorization: `Bearer ${token}` };
  try {
    const page = await fetch(`${origin}/`);
    ok('page served', page.status === 200 && (await page.text()).includes('Jarvis Mail'));
    ok('script served', (await fetch(`${origin}/app.js`)).status === 200);
    ok('postman served', (await fetch(`${origin}/mee/postman.js`)).status === 200);
    ok('strict CSP', String(page.headers.get('content-security-policy')).includes("default-src 'self'"));
    ok('API locked without key', (await fetch(`${origin}/api/messages?folder=inbox`)).status === 401);
    ok('API locked with wrong key', (await fetch(`${origin}/api/messages?folder=inbox`, { headers: { authorization: 'Bearer wrong' } })).status === 401);
    const code = newCode();
    const claim = (body) => fetch(`${origin}/desktop/claim`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    ok('bad code refused', (await claim({ code: 'nope' })).status === 403);
    ok('code gives key', (await (await claim({ code })).json()).token === token);
    ok('code works once', (await claim({ code })).status === 403);
    ok('foreign site refused', (await fetch(`${origin}/api/health`, { headers: { origin: 'https://evil.example' } })).status === 403);
    const inbox = await (await fetch(`${origin}/api/messages?folder=inbox`, { headers: auth })).json();
    const destroyed = await (await fetch(`${origin}/api/messages?folder=locked`, { headers: auth })).json();
    ok('inbox has checked mail', Array.isArray(inbox) && inbox.length > 0);
    ok('threats destroyed', Array.isArray(destroyed) && destroyed.length > 0 && destroyed.every(m => m.destroyed));
    const add = await fetch(`${origin}/api/accounts`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ address: 'selftest@gmail.com', label: 'Self test' }) });
    const acct = await add.json();
    ok('account added', add.status === 201 && acct.provider === 'gmail');
    ok('account removed', (await fetch(`${origin}/api/accounts/${acct.id}`, { method: 'DELETE', headers: auth })).status === 200);
    ok('document log intact', (await (await fetch(`${origin}/api/doclog/verify`, { headers: auth })).json()).ok === true);
  } catch (e) { out.error = String(e && e.stack || e); }
  out.pass = !out.error && Object.values(out.checks).every(Boolean);
  fs.writeFileSync(path.join(HOME, 'selftest.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  process.exit(out.pass ? 0 : 1);
}

main().catch((e) => { note(`fatal: ${e && e.stack || e}`); console.error(e); process.exit(1); });
