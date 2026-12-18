// Jarvis Mail · app. Plain modules, no framework. Every piece of mail text is set with textContent,
// never as HTML, so a hostile message cannot run code in the app.

const $ = (s) => document.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v; // CSSOM, allowed by the strict CSP
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}

const state = { folder: 'inbox', account: null, selected: null, accounts: [], counts: {}, query: '' };
let token = sessionStorage.getItem('jm-token') || '';
let mee = null;

async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { ...(opts.body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) } });
  if (res.status === 401) { await askToken(); return api(path, opts); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || (data.errors || []).join(' ') || `Error ${res.status}`);
  return data;
}

function askToken() {
  return new Promise((resolve) => {
    const d = $('#dialog'); d.replaceChildren();
    const input = h('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Token' });
    d.append(h('h3', {}, 'Sign in'), h('p', { class: 'muted' }, 'Enter your Jarvis Mail token. It stays in this tab only.'), input,
      h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: () => { token = input.value.trim(); sessionStorage.setItem('jm-token', token); d.close(); resolve(); } }, 'Sign in')));
    d.showModal();
  });
}

const FOLDERS = [
  { id: 'inbox', label: 'Inbox', icon: '✉' },
  { id: 'spam', label: 'Spam', icon: '⊘' },
  { id: 'quarantine', label: 'Quarantine', icon: '⛨' },
  { id: 'locked', label: 'Destroyed', icon: '⦸' },
  { id: 'alerts', label: 'Security alerts', icon: '!' },
  { id: 'doclog', label: 'Document log', icon: '≡' }
];

function fmtDate(iso) {
  const d = new Date(iso); if (isNaN(d)) return '';
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

async function refreshSide() {
  [state.accounts, state.counts] = await Promise.all([api('/api/accounts'), api('/api/counts')]);
  $('#folders').replaceChildren(...FOLDERS.map(f => {
    const n = f.id === 'alerts' ? state.counts.alerts : state.counts[f.id];
    const hot = (f.id === 'quarantine' || f.id === 'alerts') && n;
    return h('li', {}, h('button', { 'aria-current': String(state.folder === f.id && !state.account), onclick: () => openFolder(f.id) },
      h('span', { 'aria-hidden': 'true' }, f.icon), f.label, n ? h('span', { class: `count${hot ? ' hot' : ''}` }, n) : null));
  }));
  $('#accounts').replaceChildren(...state.accounts.map(a => h('li', {}, h('button', { 'aria-current': String(state.account === a.address), title: a.address, onclick: () => openFolder('inbox', a.address) },
    h('span', { class: 'dot', style: `background:${a.color}` }), h('span', { class: 'addr' }, a.label || a.address)))));
  const q = state.counts.quarantine || 0, locked = state.counts.locked || 0;
  const shield = $('#shield');
  shield.className = `shield ${q || state.counts.alerts ? 'warn' : 'ok'}`;
  shield.textContent = q || locked ? `Protected · ${q} held · ${locked} destroyed` : 'Protected · all clear';
}

async function openFolder(folder, account = null) {
  state.folder = folder; state.account = account; state.selected = null;
  document.body.classList.remove('reading'); $('#side').classList.remove('open');
  $('#readerBody').hidden = true; $('#readerEmpty').hidden = false;
  const title = account ? (state.accounts.find(a => a.address === account)?.label || account) : FOLDERS.find(f => f.id === folder).label;
  $('#folderTitle').textContent = title;
  await refreshSide();
  if (folder === 'quarantine') mee?.set('point', { say: 'Held mail. You decide.' });
  else if (folder === 'spam') mee?.set('juggle', { think: 'Junk, sorted out of your way.' });
  else if (folder === 'locked') mee?.set('alert', { say: 'Threats destroyed. Senders blocked.' });
  if (folder === 'alerts') return showAlerts();
  if (folder === 'doclog') return showDocLog();
  const list = await api(`/api/messages?folder=${folder}${account ? `&account=${encodeURIComponent(account)}` : ''}`);
  renderList(list);
}

function renderList(list) {
  const q = state.query.toLowerCase();
  const shown = q ? list.filter(m => `${m.from?.name} ${m.from?.address} ${m.subject} ${m.preview}`.toLowerCase().includes(q)) : list;
  $('#listCount').textContent = `${shown.length}`;
  const acct = (addr) => state.accounts.find(a => a.address === addr);
  $('#messages').replaceChildren(...shown.map(m => h('li', {}, h('button', { onclick: () => openMessage(m.id), 'aria-current': String(state.selected === m.id) },
    h('span', { class: 'dot', style: `background:${acct(m.account)?.color || '#555'};margin-top:7px`, title: m.account }),
    h('span', { class: 'm-from' }, m.from?.name || m.from?.address),
    h('span', { class: 'm-date' }, fmtDate(m.date)),
    h('span', { class: 'm-subj' }, m.verdict !== 'clean' ? h('span', { class: `chip ${m.level}` }, `${m.level} risk ${m.scores.risk}`) : null, ' ', m.subject),
    h('span', { class: 'm-prev' }, m.preview)))));
  if (!shown.length) $('#messages').append(h('li', { class: 'muted', style: 'padding:18px' }, state.folder === 'quarantine' ? 'Nothing held. Quarantine is clear.' : state.folder === 'spam' ? 'No spam.' : 'No messages.'));
}

function riskPanel(r) {
  const row = (label, v) => h('div', { class: 'bar' }, h('span', {}, label), h('div', { class: 'track' }, h('div', { class: `fill ${v >= 60 ? 'high' : v >= 25 ? 'medium' : ''}`, style: `width:${v}%` })), h('span', {}, v));
  return h('section', { class: 'risk', 'aria-label': 'Quarantine report' },
    h('h4', {}, `Quarantine report · ${r.verdict === 'fail' ? 'failed, locked out, destroyed' : r.verdict === 'suspicious' ? 'held for you' : 'passed'}`),
    row('Phishing', r.scores.phishing), row('Malware', r.scores.malware), row('Attack potential', r.scores.attack),
    r.signals.some(s => s.category !== 'spam') ? h('ul', { class: 'signals' }, r.signals.filter(s => s.category !== 'spam').slice(0, 8).map(s => h('li', {}, `${s.why} (+${s.points})`))) : h('p', { class: 'muted' }, 'No warning signs found.'),
    h('p', { class: 'basis' }, `Engine ${r.engine} · checked ${new Date(r.checkedAt).toLocaleString()}`));
}

async function openMessage(id) {
  state.selected = id;
  document.querySelectorAll('#messages button').forEach(b => b.setAttribute('aria-current', 'false'));
  const m = await api(`/api/messages/${encodeURIComponent(id)}`);
  document.body.classList.add('reading');
  const body = $('#readerBody'); body.hidden = false; $('#readerEmpty').hidden = true;
  const held = m.folder !== 'inbox';
  const act = async (what, move, say) => { await api(`/api/messages/${id}/${what}`, { method: 'POST' }); await openFolder(state.folder, state.account); mee?.set(move, { say }); };
  const actions = h('div', { class: 'actions' },
    h('button', { class: 'ghost only-mobile', onclick: () => document.body.classList.remove('reading') }, '← Back'),
    m.folder === 'quarantine' ? h('span', { class: 'chip medium' }, 'Reviewed by higher security: not confirmed. Your call.') : null,
    m.folder === 'quarantine' ? h('button', { class: 'ghost', onclick: () => act('release', 'thumb', 'Released to your inbox.') }, 'Release to inbox') : null,
    m.folder === 'spam' ? h('button', { class: 'ghost', onclick: () => act('notspam', 'thumb', 'Back in your inbox.') }, 'Not spam') : null,
    m.folder === 'inbox' || m.folder === 'spam' ? h('button', { class: 'ghost', title: 'Hold this message: links off, attachments closed', onclick: () => act('quarantine', 'point', 'Held in quarantine.') }, 'Quarantine') : null,
    m.folder === 'inbox' ? h('button', { class: 'ghost', title: 'Move to Spam; later mail from this sender goes there too', onclick: () => act('spam', 'salute', 'Moved to spam.') }, 'Spam') : null,
    m.folder !== 'locked' ? h('button', { class: 'danger', title: 'Lock out the sender, raise a security alert and send it to higher security to be destroyed', onclick: () => act('phish', 'alert', 'Reported. Destroyed and blocked.') }, 'Report phish') : null);

  body.replaceChildren(...[
    actions,
    h('h1', { class: 'r-subj' }, m.subject || '(no subject)'),
    h('div', { class: 'r-meta' },
      h('span', {}, h('strong', {}, m.from?.name || ''), ` <${m.from?.address}>`),
      m.replyTo ? h('span', {}, `Reply-To: ${m.replyTo}`) : null,
      h('span', {}, `to ${m.account}`), h('span', {}, new Date(m.date).toLocaleString())),
    // The report is shown only when a security issue is present (Logan 2026-12-18 09:17Z); clean mail gets one quiet line.
    m.report.verdict !== 'clean' ? riskPanel(m.report) : h('p', { class: 'checked' }, m.folder === 'spam' ? `✓ No security issues. In Spam${m.report.scores.spam >= 50 ? ` (spam score ${m.report.scores.spam})` : ' because you marked it'}.` : '✓ Checked in quarantine. No security issues.'),
    m.destroyed ? h('p', { class: 'destroyed' }, `Destroyed after higher security review on ${new Date(m.destroyedAt).toLocaleString()}. The content is gone for good. Sender locked out${m.ipBlocked ? `; IP ${m.ipBlocked} blocked` : ''}.`) :
    held ? h('p', { class: 'muted' }, m.folder === 'spam' ? 'Links are switched off and attachments cannot be opened in Spam.' : 'Links are switched off and attachments cannot be opened while a message is held.') : null,
    m.destroyed ? null : h('div', { class: `r-text${held ? ' held' : ''}` }, m.text || ''),
    m.attachments.length ? h('div', {}, m.attachments.map(a => h('span', { class: 'attach' }, '📎 ', a.name, h('span', { class: 'muted' }, ` ${Math.round((a.size || 0) / 1024)} KB`)))) : null,
    !held && m.links.length ? h('div', { class: 'muted' }, 'Links: ', m.links.map(l => h('span', { class: 'attach', title: l.href }, new URL(l.href).hostname))) : null,
    held ? null : await postmanPanel(m)].filter(Boolean));
  if (m.destroyed) mee?.set('alert', { say: 'Destroyed. Sender is blocked.' });
  else if (m.verdict === 'fail') mee?.set('alert', { say: 'Blocked. Sender is locked out.' });
  else if (m.verdict === 'suspicious') mee?.set('think', { think: 'This one looks off. Held for you.' });
  else { mee?.set('idea'); setTimeout(() => { if (state.selected === id) mee?.set('speak', { say: 'I drafted a reply your way.' }); }, 1400); }
}

async function postmanPanel(m) {
  const out = await api(`/api/postman/${encodeURIComponent(m.id)}`);
  const box = h('textarea', { 'aria-label': 'Reply' });
  let picked = out.drafts[0] || null;
  if (picked) box.value = picked.text; // the draft in the owner's usual direction, ready to edit
  const panel = h('section', { class: 'postman', 'aria-label': 'Postman suggestions' },
    h('h4', {}, 'Postman suggests'),
    h('p', { class: 'basis' }, `Postman is an AI agent. He learned your voice from ${out.basis.samples} sent messages (greeting "${out.basis.greeting}", sign-off "${out.basis.signoff}"${out.basis.direction.length ? `, you usually ${out.basis.direction[0]}` : ''}). He only drafts; you decide and send.`),
    h('div', { class: 'drafts' }, out.drafts.map(d => h('button', { onclick: () => { box.value = d.text; picked = d; mee?.set('deliver', { say: `${d.label}: ready to edit.` }); api('/api/postman/feedback', { method: 'POST', body: JSON.stringify({ messageId: m.id, action: 'picked', intent: d.intent }) }); } }, d.label))),
    box,
    h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: async () => {
      if (!box.value.trim()) return;
      await api('/api/send', { method: 'POST', body: JSON.stringify({ to: m.from.address, subject: `Re: ${m.subject}`, text: box.value, from: m.account, inReplyTo: m.id }) });
      if (picked) api('/api/postman/feedback', { method: 'POST', body: JSON.stringify({ messageId: m.id, action: 'sent', intent: picked.intent, edited: box.value !== picked.text }) });
      box.value = ''; mee?.set('thumb', { say: 'Sent. I learned from that.' });
    } }, 'Send reply')));
  return panel;
}

async function showAlerts() {
  const alerts = await api('/api/alerts');
  $('#listCount').textContent = `${alerts.length}`;
  $('#messages').replaceChildren(...alerts.map(a => h('li', {}, h('button', { onclick: async () => { await api(`/api/alerts/${a.id}/read`, { method: 'POST' }); if (a.messageId) { state.folder = 'locked'; openMessage(a.messageId); } refreshSide(); } },
    h('span', { class: 'dot', style: `background:${a.read ? '#444' : 'var(--bad)'};margin-top:7px` }),
    h('span', { class: 'm-from' }, a.title), h('span', { class: 'm-date' }, fmtDate(a.at)),
    h('span', { class: 'm-subj' }, h('span', { class: `chip ${a.level}` }, `${a.level} · risk ${a.scores.risk}`)),
    h('span', { class: 'm-prev' }, a.body)))));
  if (!alerts.length) $('#messages').append(h('li', { class: 'muted', style: 'padding:18px' }, 'No security alerts.'));
}

async function showDocLog() {
  const [entries, check] = await Promise.all([api('/api/doclog?limit=200'), api('/api/doclog/verify')]);
  $('#listCount').textContent = `${check.entries} entries · chain ${check.ok ? 'intact' : `broken at ${check.brokenAt}`}`;
  $('#messages').replaceChildren(...entries.reverse().map(e => h('li', { style: 'padding:10px 18px;border-bottom:1px solid var(--rule)' },
    h('div', {}, h('strong', {}, e.type), h('span', { class: 'muted' }, `  #${e.seq} · ${new Date(e.at).toLocaleString()} · ${e.actor}`)),
    h('div', {}, e.decision), h('div', { class: 'log' }, JSON.stringify(e.basis)))));
}

function addAccountDialog() {
  const d = $('#dialog'); d.replaceChildren();
  const addr = h('input', { type: 'email', placeholder: 'you@company.com', required: true });
  const label = h('input', { type: 'text', placeholder: 'Work, Personal…' });
  const host = h('input', { type: 'text', placeholder: 'imap.company.com (company domains only)' });
  const err = h('p', { class: 'muted' });
  d.append(h('h3', {}, 'Add an account'),
    h('p', { class: 'muted' }, 'Gmail and Microsoft accounts sign in with Google or Microsoft, so Jarvis Mail never sees your password. Company domains connect over encrypted IMAP.'),
    h('label', {}, 'Email address'), addr, h('label', {}, 'Name in the sidebar'), label, h('label', {}, 'IMAP server (company domains)'), host, err,
    h('div', { class: 'actions' },
      h('button', { class: 'primary', onclick: async () => {
        try {
          await api('/api/accounts', { method: 'POST', body: JSON.stringify({ address: addr.value, label: label.value, imap: host.value ? { host: host.value, port: 993 } : undefined, smtp: host.value ? { host: host.value.replace(/^imap\./, 'smtp.'), port: 465 } : undefined }) });
          d.close(); refreshSide();
        } catch (e) { err.textContent = e.message; }
      } }, 'Add'),
      h('button', { class: 'ghost', onclick: () => d.close() }, 'Cancel')));
  d.showModal();
}

function composeDialog() {
  const d = $('#dialog'); d.replaceChildren();
  const from = h('select', {}, state.accounts.map(a => h('option', { value: a.address }, `${a.label} · ${a.address}`)));
  const to = h('input', { type: 'email' }), subj = h('input', { type: 'text' }), text = h('textarea');
  const err = h('p', { class: 'muted' });
  d.append(h('h3', {}, 'Write'), h('label', {}, 'From'), from, h('label', {}, 'To'), to, h('label', {}, 'Subject'), subj, h('label', {}, 'Message'), text, err,
    h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: async () => {
      try { await api('/api/send', { method: 'POST', body: JSON.stringify({ from: from.value, to: to.value, subject: subj.value, text: text.value }) }); d.close(); mee?.set('salute', { say: 'Sent.' }); }
      catch (e) { err.textContent = e.message; }
    } }, 'Send'), h('button', { class: 'ghost', onclick: () => d.close() }, 'Cancel')));
  d.showModal();
}

function init() {
  $('#composeBtn').addEventListener('click', composeDialog);
  $('#addAccountBtn').addEventListener('click', addAccountDialog);
  $('#menuBtn').addEventListener('click', () => $('#side').classList.toggle('open'));
  let t; $('#search').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { state.query = e.target.value; openFolder(state.folder, state.account); }, 200); });
  const pause = $('#pauseMee');
  const startMee = () => { if (window.MeePostman) { mee = window.MeePostman.mount($('#postman'), { action: 'wave', words: { say: "Hello! I'm Postman, an AI agent." } }); if (mee.paused) { pause.textContent = 'Play'; pause.setAttribute('aria-pressed', 'true'); } } };
  if (window.MeePostman) startMee(); else window.addEventListener('load', startMee);
  pause.addEventListener('click', () => { if (!mee) return; if (mee.paused) { mee.play(); pause.textContent = 'Pause'; pause.setAttribute('aria-pressed', 'false'); } else { mee.pause(); pause.textContent = 'Play'; pause.setAttribute('aria-pressed', 'true'); } });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  // Deep links, used by security notifications: /?folder=locked&open=<message id>
  const qs = new URLSearchParams(location.search);
  const folder = FOLDERS.some(f => f.id === qs.get('folder')) ? qs.get('folder') : 'inbox';
  openFolder(folder).then(() => { if (qs.get('open')) openMessage(qs.get('open')); });
}
init();
