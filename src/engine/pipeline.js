// Jarvis Mail · the intake pipeline: every message goes through quarantine before it reaches a folder.
//
//   analyze  ->  clean       -> inbox
//            ->  suspicious  -> quarantine (owner releases or locks out)
//            ->  fail        -> locked; sender (and hostile domain) blocked; security notification made and sent
//
// The pipeline does no I/O of its own: it is handed a store, a decision log and a notifier, so it is easy to test.

import { analyze } from './quarantine.js';

export function createPipeline({ store, log, notify }) {
  function context() {
    return {
      contacts: store.contacts(),
      vips: store.vips(),
      ownDomains: store.accounts().map(a => a.address.split('@')[1]).filter(Boolean),
      blocked: store.blocklist()
    };
  }

  async function intake(msg) {
    const report = analyze(msg, context());
    const folder = report.verdict === 'clean' ? 'inbox' : report.verdict === 'suspicious' ? 'quarantine' : 'locked';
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

  return { intake, release, lockOut, context };
}
