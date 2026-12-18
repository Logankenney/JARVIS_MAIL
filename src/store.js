// Jarvis Mail · local store. One JSON file, written atomically (temp file then rename), so a crash never
// leaves half a file. Simple on purpose: swap for Postgres behind the same functions when the product needs it
// (see docs/DATABASE.md).

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const EMPTY = () => ({ accounts: [], messages: [], contacts: [], vips: [], blocklist: { senders: [], domains: [], ips: [], log: [] }, alerts: [], sent: [], spamlist: [] });

export function createStore(file) {
  let db = EMPTY();
  if (file && fs.existsSync(file)) {
    try { db = { ...EMPTY(), ...JSON.parse(fs.readFileSync(file, 'utf8')) }; }
    catch (e) { throw new Error(`Store file ${file} is not valid JSON; it was left untouched. ${e.message}`); }
  }

  function save() {
    if (!file) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, file);
  }

  const id = (p) => `${p}_${crypto.randomUUID().slice(0, 8)}`;

  return {
    raw: () => db,
    save,
    accounts: () => db.accounts,
    addAccount(a) { db.accounts.push({ id: id('acct'), ...a }); save(); return db.accounts.at(-1); },
    removeAccount(aid) { db.accounts = db.accounts.filter(a => a.id !== aid); save(); },
    updateAccount(aid, change) { const a = db.accounts.find(x => x.id === aid); if (a) { Object.assign(a, change); save(); } },
    contacts: () => db.contacts,
    vips: () => db.vips,
    blocklist: () => db.blocklist,
    block(lock) {
      if (!lock) return;
      if (lock.sender && !db.blocklist.senders.includes(lock.sender)) db.blocklist.senders.push(lock.sender);
      if (lock.domain && !db.blocklist.domains.includes(lock.domain)) db.blocklist.domains.push(lock.domain);
      db.blocklist.ips = db.blocklist.ips || [];
      if (lock.ip && !db.blocklist.ips.includes(lock.ip)) db.blocklist.ips.push(lock.ip);
      db.blocklist.log.push({ ...lock, at: new Date().toISOString() });
      save();
    },
    unblock(sender, by) {
      db.blocklist.senders = db.blocklist.senders.filter(s => s !== sender);
      db.blocklist.domains = db.blocklist.domains.filter(s => s !== sender);
      db.blocklist.ips = (db.blocklist.ips || []).filter(s => s !== sender);
      db.blocklist.log.push({ sender, removed: true, by, at: new Date().toISOString() });
      save();
    },
    spamlist: () => db.spamlist,
    addSpamSender(s) { if (s && !db.spamlist.includes(s)) { db.spamlist.push(s); save(); } },
    removeSpamSender(s) { db.spamlist = db.spamlist.filter(x => x !== s); save(); },
    messages: (folder) => db.messages.filter(m => !folder || m.folder === folder),
    getMessage: (mid) => db.messages.find(m => m.id === mid),
    putMessage(m) {
      const i = db.messages.findIndex(x => x.id === m.id);
      if (i === -1) db.messages.push(m); else db.messages[i] = m;
      save();
    },
    moveMessage(mid, folder) { const m = db.messages.find(x => x.id === mid); if (m) { m.folder = folder; save(); } },
    alerts: () => db.alerts,
    addAlert(a) { const alert = { id: id('alert'), at: new Date().toISOString(), read: false, ...a }; db.alerts.unshift(alert); save(); return alert; },
    sent: () => db.sent,
    addSent(s) { db.sent.push({ id: id('sent'), at: new Date().toISOString(), ...s }); if (s.to) for (const t of [].concat(s.to)) if (!db.contacts.includes(t.toLowerCase())) db.contacts.push(t.toLowerCase()); save(); }
  };
}
