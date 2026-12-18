// Jarvis Mail · the intake pipeline: every message goes through quarantine before it reaches a folder.
//
//   Anything held or locked is then reviewed by higher security. A confirmed threat is destroyed: its content is
//   removed for good and the sender's IP address is blocked. Only a content-free record of the decision is kept.
//
//   analyze  ->  clean       -> inbox (or the Spam folder when it is safe but scores as spam)
//            ->  suspicious  -> quarantine (owner releases or locks out)
//            ->  fail        -> locked; sender (and hostile domain) blocked; security notification made and sent
//
// The pipeline does no I/O of its own: it is handed a store, a decision log and a notifier, so it is easy to test.

import crypto from 'node:crypto';
import { analyze } from './quarantine.js';
import { senderIp, domainOf, baseDomain, SHARED_PROVIDERS } from './signals.js';

export function createPipeline({ store, log, notify }) {
  function context() {
    return {
      contacts: store.contacts(),
      vips: store.vips(),
      ownDomains: store.accounts().map(a => a.address.split('@')[1]).filter(Boolean),
      blocked: store.blocklist(),
      spamSenders: store.spamlist()
    };
  }

  // ---- Higher security review ---------------------------------------------------------------
  // A second, stricter look at anything in quarantine or locked out. It confirms a threat when the engine failed
  // the message or the owner reported it as phishing. A message that is only suspicious is not confirmed: it
  // stays held for the owner, because destruction cannot be undone.
  async function review(id, { ownerReported = false } = {}) {
    const m = store.getMessage(id);
    if (!m || m.destroyed) return { confirmed: false };
    const confirmed = ownerReported || m.report.verdict === 'fail';
    await log.record({
      type: 'security.review', actor: 'higher-security', subject: id,
      decision: confirmed ? 'confirmed as a threat: destroy and block the sender IP' : 'not confirmed: held for the owner',
      basis: { verdict: m.report.verdict, scores: m.report.scores, signals: m.report.signals.map(s => s.id), ownerReported }
    });
    if (confirmed) await destroy(id);
    return { confirmed };
  }

  // Destroys a confirmed threat. The subject, body, links, attachments and headers are removed and cannot be
  // brought back. What stays is a record with no content: when, the scores, which checks fired, a SHA-256
  // fingerprint (so the same file can be recognised again) and what was blocked.
  async function destroy(id) {
    const m = store.getMessage(id);
    if (!m || m.destroyed) return;
    const sender = (m.from?.address || '').toLowerCase();
    const shared = SHARED_PROVIDERS.has(baseDomain(domainOf(sender)));
    const ip = senderIp(m.headers);
    const blockIp = ip && !shared ? ip : null; // a shared provider's server is never blocked
    const fingerprint = crypto.createHash('sha256').update(JSON.stringify([m.subject, m.text, m.html, m.links, m.attachments])).digest('hex');
    if (blockIp) store.block({ ip: blockIp, reason: 'Sender IP of a destroyed threat.' });
    store.putMessage({
      id: m.id, account: m.account, folder: 'locked', destroyed: true, destroyedAt: new Date().toISOString(),
      from: { name: '', address: sender }, subject: '[destroyed]', date: m.date, text: '', attachments: [], links: [],
      fingerprint, ipBlocked: blockIp,
      report: { ...m.report, lockout: null, signals: m.report.signals.map(s => ({ category: s.category, id: s.id, points: s.points, why: s.id.replace(/-/g, ' ') })) }
    });
    await log.record({
      type: 'message.destroy', actor: 'higher-security', subject: id,
      decision: `content destroyed${blockIp ? `; IP ${blockIp} blocked` : ip ? '; IP not blocked (shared mail provider)' : '; no sender IP in the headers'}`,
      basis: { fingerprint, sender, ipBlocked: blockIp }
    });
  }

  async function intake(msg) {
    const report = analyze(msg, context());
    const folder = report.verdict === 'clean' ? (report.spam ? 'spam' : 'inbox') : report.verdict === 'suspicious' ? 'quarantine' : 'locked';
    store.putMessage({ ...msg, folder, report });

    await log.record({
      type: 'quarantine.verdict',
      actor: 'quarantine-engine',
      subject: msg.id,
      decision: `${report.verdict} -> ${folder}`,
      basis: { scores: report.scores, signals: report.signals.map(s => `${s.id} +${s.points}`) }
    });

    if (report.verdict === 'fail') {
      store.block(report.lockout);
      await log.record({
        type: 'lockout.add', actor: 'quarantine-engine', subject: report.lockout.sender,
        decision: `locked out ${report.lockout.sender}${report.lockout.domain ? ` and ${report.lockout.domain}` : ''}`,
        basis: { reason: report.lockout.reason, risk: report.scores.risk }
      });
      const alert = store.addAlert({
        kind: 'security', level: report.level, messageId: msg.id, account: msg.account,
        title: `Blocked ${report.level} risk message from ${msg.from?.address}`,
        body: report.lockout.reason,
        scores: report.scores
      });
      const delivery = await notify(alert);
      await log.record({ type: 'alert.sent', actor: 'notifier', subject: alert.id, decision: `sent via ${delivery.join(', ') || 'in-app only'}`, basis: { level: alert.level } });
    }
    if (folder === 'quarantine' || folder === 'locked') await review(msg.id);
    return { folder, report };
  }

  // The owner's own decisions on a held message. Each is logged with who made it.
  async function release(id, by = 'owner') {
    const m = store.getMessage(id);
    if (!m || m.folder !== 'quarantine') throw new Error('Only a message in quarantine can be released.');
    store.moveMessage(id, 'inbox');
    await log.record({ type: 'quarantine.release', actor: by, subject: id, decision: 'released to inbox', basis: { risk: m.report.scores.risk } });
  }

  async function lockOut(id, by = 'owner') {
    const m = store.getMessage(id);
    if (!m) throw new Error('No such message.');
    const lock = { sender: (m.from?.address || '').toLowerCase(), domain: null, reason: 'Locked out by the owner.' };
    store.block(lock);
    store.moveMessage(id, 'locked');
    await log.record({ type: 'lockout.add', actor: by, subject: lock.sender, decision: 'locked out by owner', basis: { messageId: id } });
  }

  // "Quarantine" button: the owner is not sure about a message and wants it held. Links and attachments close.
  async function quarantine(id, by = 'owner') {
    const m = store.getMessage(id);
    if (!m || !['inbox', 'spam'].includes(m.folder)) throw new Error('Only a message in the inbox or spam can be quarantined.');
    store.moveMessage(id, 'quarantine');
    await log.record({ type: 'quarantine.hold', actor: by, subject: id, decision: 'held in quarantine by owner', basis: { from: m.folder, risk: m.report.scores.risk } });
    await review(id);
  }

  // "Report phish" button: the owner says this is an attack the engine missed. Same outcome as a failed check:
  // locked out, sender blocked, security alert made and sent. Logged as a miss so the engine can learn from it.
  async function reportPhish(id, by = 'owner') {
    const m = store.getMessage(id);
    if (!m) throw new Error('No such message.');
    if (m.folder === 'locked' || m.destroyed) throw new Error('This message is already locked out.');
    const sender = (m.from?.address || '').toLowerCase();
    store.block({ sender, domain: null, reason: 'Reported as phishing by the owner.' });
    store.moveMessage(id, 'locked');
    await log.record({ type: 'phish.report', actor: by, subject: id, decision: `reported as phishing; locked out ${sender}`, basis: { engineVerdict: m.report.verdict, scores: m.report.scores, signals: m.report.signals.map(s => s.id), label: 'hostile', miss: m.report.verdict !== 'fail' } });
    const alert = store.addAlert({ kind: 'security', level: 'high', messageId: id, account: m.account, title: `You reported phishing from ${sender}`, body: 'Sender locked out. The message goes to higher security review and is destroyed.', scores: m.report.scores });
    const delivery = await notify(alert);
    await log.record({ type: 'alert.sent', actor: 'notifier', subject: alert.id, decision: `sent via ${delivery.join(', ')}`, basis: { level: alert.level } });
    await review(id, { ownerReported: true });
  }

  // Spam: a nuisance, not a threat. No lockout, no alert. The sender's later mail goes to Spam until "Not spam".
  async function markSpam(id, by = 'owner') {
    const m = store.getMessage(id);
    if (!m || m.folder !== 'inbox') throw new Error('Only a message in the inbox can be marked as spam.');
    const sender = (m.from?.address || '').toLowerCase();
    store.addSpamSender(sender);
    store.moveMessage(id, 'spam');
    await log.record({ type: 'spam.mark', actor: by, subject: id, decision: `moved to spam; future mail from ${sender} goes to spam`, basis: { spamScore: m.report.scores.spam, label: 'spam' } });
  }

  async function notSpam(id, by = 'owner') {
    const m = store.getMessage(id);
    if (!m || m.folder !== 'spam') throw new Error('Only a message in spam can be marked not spam.');
    const sender = (m.from?.address || '').toLowerCase();
    store.removeSpamSender(sender);
    store.moveMessage(id, 'inbox');
    await log.record({ type: 'spam.unmark', actor: by, subject: id, decision: `moved to inbox; ${sender} is no longer treated as spam`, basis: { spamScore: m.report.scores.spam, label: 'not-spam' } });
  }

  return { intake, review, release, lockOut, quarantine, reportPhish, markSpam, notSpam, context };
}
