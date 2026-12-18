// Jarvis Mail · security notifications.
//
// A new alert is always shown in the app. It is also sent to every channel that is configured:
//   JARVIS_WEBHOOK_URL   Jarvis Main receives it (HTTPS only), signed with JARVIS_WEBHOOK_SECRET (HMAC-SHA256)
//   NOTIFY_OUTBOX        a JSONL file another process (or Jarvis) collects
// Nothing about the message body is sent; only the scores, the level and the short reason.

import fs from 'node:fs';
import crypto from 'node:crypto';

export function createNotifier(env = process.env) {
  return async function notify(alert) {
    const sentVia = ['in-app'];
    const payload = JSON.stringify({ product: 'jarvis-mail', type: 'security.alert', alert });

    if (env.NOTIFY_OUTBOX) {
      fs.appendFileSync(env.NOTIFY_OUTBOX, payload + '\n', { mode: 0o600 });
      sentVia.push('outbox');
    }

    const url = env.JARVIS_WEBHOOK_URL;
    if (url && url.startsWith('https://')) {
      const sig = env.JARVIS_WEBHOOK_SECRET ? crypto.createHmac('sha256', env.JARVIS_WEBHOOK_SECRET).update(payload).digest('hex') : '';
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-jarvis-signature': sig },
          body: payload,
          signal: AbortSignal.timeout(5000)
        });
        if (res.ok) sentVia.push('jarvis');
      } catch { /* the alert stays in-app and in the outbox; a failed webhook never blocks intake */ }
    }
    return sentVia;
  };
}
