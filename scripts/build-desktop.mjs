// Builds the Windows app: dist/JarvisMail-windows/JarvisMail.exe (JM-015).
//
//   npm run build:desktop            on Windows: uses the Node that runs this script
//                                    elsewhere: downloads the matching official node.exe and checks its SHA-256
//   npm run build:desktop -- --host  builds for the machine you are on (used to test the build on Linux or macOS)
//
// How: the app is bundled into one script (esbuild), packed with its pages into a Node "single executable
// application" blob, and injected into a copy of node.exe (postject). The build tools are fetched by npx at build
// time, pinned to exact versions. The app itself still has zero npm dependencies at run time.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ESBUILD = 'esbuild@0.28.2';
const POSTJECT = 'postject@1.0.0-alpha.6';
const FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hostBuild = process.argv.includes('--host');
const forWindows = process.platform === 'win32' || !hostBuild;
const work = path.join(root, 'dist', 'work');
const out = path.join(root, 'dist', forWindows ? 'JarvisMail-windows' : 'JarvisMail-host');
const exe = path.join(out, forWindows ? 'JarvisMail.exe' : 'jarvis-mail');
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });

fs.rmSync(work, { recursive: true, force: true }); fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true }); fs.mkdirSync(out, { recursive: true });

// 1. One script.
run(npx, ['--yes', ESBUILD, 'src/desktop.js', '--bundle', '--platform=node', '--format=cjs', '--target=node22', '--log-level=error', `--outfile=${path.join(work, 'app.cjs')}`]);

// 2. The pages and the sample mail ride inside the .exe.
const assets = { 'data/sample-mail.json': path.join(root, 'data', 'sample-mail.json') };
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else assets[path.relative(root, p).split(path.sep).join('/')] = p;
  }
})(path.join(root, 'public'));
fs.writeFileSync(path.join(work, 'sea.json'), JSON.stringify({ main: path.join(work, 'app.cjs'), output: path.join(work, 'app.blob'), disableExperimentalSEAWarning: true, useSnapshot: false, useCodeCache: false, assets }, null, 2));
run(process.execPath, ['--experimental-sea-config', path.join(work, 'sea.json')]);

// 3. The Node runtime it is injected into.
if (process.platform === 'win32' || hostBuild) fs.copyFileSync(process.execPath, exe);
else {
  const base = `https://nodejs.org/dist/${process.version}`;
  const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
  let bin, sums;
  try { [bin, sums] = await Promise.all([get(`${base}/win-x64/node.exe`), get(`${base}/SHASUMS256.txt`)]); }
  catch { // fetch() ignores HTTPS_PROXY on some machines; curl honours it.
    const curl = (u) => execFileSync('curl', ['-fsSL', u], { maxBuffer: 1 << 28 });
    bin = curl(`${base}/win-x64/node.exe`); sums = curl(`${base}/SHASUMS256.txt`);
  }
  const want = sums.toString().split('\n').find(l => l.endsWith('  win-x64/node.exe'))?.split(' ')[0];
  const got = crypto.createHash('sha256').update(bin).digest('hex');
  if (!want || want !== got) throw new Error(`node.exe checksum mismatch: wanted ${want}, got ${got}`);
  fs.writeFileSync(exe, bin);
}
fs.chmodSync(exe, 0o755);

// node.exe carries the Node.js project's signature. Changing the file makes that signature untrue, so take it off
// rather than ship a broken one. (Jarvis Mail's own code-signing certificate is a later step: see docs/DEPLOY.md.)
const peAt = (fd) => { const b = Buffer.alloc(4); fs.readSync(fd, b, 0, 4, 0x3c); const pe = b.readUInt32LE(0); fs.readSync(fd, b, 0, 4, pe); if (b.toString('latin1') !== 'PE\0\0') throw new Error('Not a Windows executable.'); return pe; };
if (forWindows) {
  const fd = fs.openSync(exe, 'r+');
  const dir = peAt(fd) + 24 + 144; // PE32+ optional header, data directory 4: certificate table
  const b = Buffer.alloc(8); fs.readSync(fd, b, 0, 8, dir);
  const [at, size] = [b.readUInt32LE(0), b.readUInt32LE(4)];
  if (at && size) {
    if (at + size !== fs.fstatSync(fd).size) throw new Error('Unexpected signature layout in node.exe.');
    fs.writeSync(fd, Buffer.alloc(8), 0, 8, dir);
    fs.ftruncateSync(fd, at);
  }
  fs.closeSync(fd);
}

// 4. Inject, then mark the .exe as a window app so no black console box opens beside it.
const args = ['--yes', POSTJECT, exe, 'NODE_SEA_BLOB', path.join(work, 'app.blob'), '--sentinel-fuse', FUSE, '--overwrite'];
if (process.platform === 'darwin' && hostBuild) args.push('--macho-segment-name', 'NODE_SEA');
run(npx, args);
if (forWindows) {
  const fd = fs.openSync(exe, 'r+');
  fs.writeSync(fd, Buffer.from([2, 0]), 0, 2, peAt(fd) + 24 + 68); // Subsystem: 2 = Windows GUI
  fs.closeSync(fd);
  for (const f of ['Install.cmd', 'Uninstall.cmd', 'README.txt', 'jarvis-mail.ico']) fs.copyFileSync(path.join(root, 'desktop', f), path.join(out, f));
}
const sha = crypto.createHash('sha256').update(fs.readFileSync(exe)).digest('hex');
fs.writeFileSync(path.join(out, 'SHA256.txt'), `${sha}  ${path.basename(exe)}\n`);
console.log(`Built ${path.relative(root, exe)} (${(fs.statSync(exe).size / 1048576).toFixed(1)} MB)\nSHA-256 ${sha}`);
