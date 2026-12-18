// Jarvis Mail · quarantine engine.
//
// Every incoming message is held here before it reaches an inbox. The engine rates it on three scales,
// each 0 to 100, and gives one verdict:
//
//   phishing   how strongly it tries to trick the reader (fake sender, look-alike domain, bait links, credential asks)
//   malware    how dangerous its attachments and links are to the device (executables, macros, disguised files)
//   attack     its penetration or attack potential: how much damage it could do if the reader acted on it
//
// It also gives a spam score (0 to 100). Spam is a nuisance, not a threat: it never locks a sender out and never
// raises an alert. Mail that is safe but scores 50 or more as spam goes to the Spam folder.
//
//   risk = the highest of the three
//   clean       risk < 25   delivered to the inbox
//   suspicious  25 to 59    held in quarantine; the owner can release or lock it out
//   fail        risk >= 60  locked out: the sender (and a look-alike domain) is blocked, a security notification is made
//
// Every point has a written reason (signals[]), so each verdict can be explained, logged and learned from.
// Thresholds live in THRESHOLDS so they are changed in one place, by a recorded decision (docs/DECISIONS.md).

import {
  RISKY_EXTENSIONS, MACRO_EXTENSIONS, ARCHIVE_EXTENSIONS, HTML_EXTENSIONS, SHORTENERS, PHRASES,
  lower, domainOf, hostOf, baseDomain, extensionsOf, lookalikeOf, isIpHost, isPunycode, countHits,
  authResults, extractLinks, senderIp, SHARED_PROVIDERS
} from './signals.js';

export const ENGINE_VERSION = '1.0.0';
export const THRESHOLDS = Object.freeze({ suspicious: 25, fail: 60, spam: 50 });

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

/**
 * @param {object} msg  { id, from:{name,address}, replyTo, subject, text, html, links:[{text,href}],
 *                        attachments:[{name,type,size,encrypted}], headers:{} }
 * @param {object} ctx  { contacts: string[] (addresses the owner has written to), vips: [{name,address}],
 *                        ownDomains: string[], blocked: {senders:[], domains:[]} }
 */
export function analyze(msg, ctx = {}) {
  const signals = [];
  const add = (category, id, points, why) => signals.push({ category, id, points, why });

  const fromAddr = lower(msg.from?.address);
  const fromName = String(msg.from?.name || '');
  const fromDomain = domainOf(fromAddr);
  const fromBase = baseDomain(fromDomain);
  const body = `${msg.subject || ''}\n${msg.text || ''}\n${(msg.html || '').replace(/<[^>]+>/g, ' ')}`;
  const links = (msg.links && msg.links.length ? msg.links : extractLinks(msg.html)).filter(l => l && l.href);
  const attachments = msg.attachments || [];
  const contacts = new Set((ctx.contacts || []).map(lower));
  const ownDomains = new Set((ctx.ownDomains || []).map(baseDomain));
  const blocked = ctx.blocked || { senders: [], domains: [] };

  // ---- Already locked out --------------------------------------------------------------------
  if ((blocked.senders || []).map(lower).includes(fromAddr) || (blocked.domains || []).map(baseDomain).includes(fromBase)) {
    add('attack', 'locked-out-sender', 100, `Sender ${fromAddr} is on the lockout list from an earlier failed check.`);
  }
  const ip = senderIp(msg.headers);
  if (ip && (blocked.ips || []).includes(ip)) add('attack', 'blocked-ip', 100, `Sent from ${ip}, an address blocked after a destroyed threat.`);

  // ---- Phishing ----------------------------------------------------------------------------
  const auth = authResults(msg.headers);
  if (auth.present) {
    if (auth.dmarc === 'fail') add('phishing', 'dmarc-fail', 35, 'DMARC failed: the sender domain did not authorise this message.');
    if (auth.spf === 'fail' || auth.spf === 'softfail') add('phishing', 'spf-fail', 15, `SPF ${auth.spf}: the sending server is not one the domain lists.`);
    if (auth.dkim === 'fail') add('phishing', 'dkim-fail', 15, 'DKIM failed: the signature does not match, the message may have been altered.');
  } else {
    add('phishing', 'no-auth-results', 5, 'No authentication results were provided by the mail server.');
  }

  const imitated = lookalikeOf(fromDomain, ctx.ownDomains || []);
  if (imitated) add('phishing', 'lookalike-domain', 45, `Sender domain ${fromDomain} imitates ${imitated}.`);

  // Display name says one company or address, the real address is another.
  const nameEmail = fromName.match(/[\w.+-]+@[\w.-]+\.\w+/);
  if (nameEmail && baseDomain(domainOf(nameEmail[0])) !== fromBase) {
    add('phishing', 'display-name-spoof', 30, `Display name shows ${nameEmail[0]} but the message came from ${fromAddr}.`);
  }
  const vip = (ctx.vips || []).find(v => lower(v.name) && lower(fromName).includes(lower(v.name)));
  if (vip && lower(vip.address) !== fromAddr) {
    add('phishing', 'vip-impersonation', 40, `Uses the name "${vip.name}" but is not their address (${vip.address}).`);
  }

  const replyDomain = baseDomain(domainOf(msg.replyTo));
  if (replyDomain && replyDomain !== fromBase) {
    add('phishing', 'reply-to-mismatch', 15, `Replies would go to ${replyDomain}, not to the sender's domain ${fromBase}.`);
  }

  if (fromAddr && !contacts.has(fromAddr) && !ownDomains.has(fromBase)) {
    add('phishing', 'first-contact', 5, 'First message from this sender.');
  }

  const urgency = countHits(body, PHRASES.URGENCY);
  if (urgency.length) add('phishing', 'urgency-language', Math.min(20, 8 * urgency.length), `Pressure words: ${urgency.slice(0, 4).join(', ')}.`);
  const creds = countHits(body, PHRASES.CREDENTIAL);
  if (creds.length) add('phishing', 'credential-request', Math.min(25, 10 * creds.length), `Asks for sign-in or identity details: ${creds.slice(0, 4).join(', ')}.`);

  let mismatchedLinks = 0, ipLinks = 0, punyLinks = 0, shortLinks = 0, lookalikeLinks = 0, httpLinks = 0;
  for (const l of links) {
    const host = hostOf(l.href);
    if (!host) continue;
    const shown = (String(l.text || '').match(/([a-z0-9-]+\.)+[a-z]{2,}/i) || [])[0];
    if (shown && baseDomain(shown) !== baseDomain(host)) mismatchedLinks++;
    if (isIpHost(host)) ipLinks++;
    if (isPunycode(host)) punyLinks++;
    if (SHORTENERS.has(host)) shortLinks++;
    if (lookalikeOf(host)) lookalikeLinks++;
    if (l.href.startsWith('http://')) httpLinks++;
  }
  if (mismatchedLinks) add('phishing', 'link-text-mismatch', 30, `${mismatchedLinks} link(s) show one address but go to another.`);
  if (ipLinks) add('phishing', 'ip-link', 25, `${ipLinks} link(s) go to a bare IP address.`);
  if (punyLinks) add('phishing', 'punycode-link', 25, `${punyLinks} link(s) use punycode, often used to fake a known domain.`);
  if (lookalikeLinks) add('phishing', 'lookalike-link', 35, `${lookalikeLinks} link(s) go to a domain that imitates a known brand.`);
  if (shortLinks) add('phishing', 'shortened-link', 10, `${shortLinks} shortened link(s) hide where they go.`);
  if (httpLinks) add('phishing', 'insecure-link', 5, `${httpLinks} link(s) are not encrypted (http).`);

  // ---- Malware -----------------------------------------------------------------------------
  for (const a of attachments) {
    const exts = extensionsOf(a.name);
    const last = exts[exts.length - 1] || '';
    if (RISKY_EXTENSIONS.has(last)) add('malware', 'executable-attachment', 75, `${a.name} can run code on the device.`);
    else if (MACRO_EXTENSIONS.has(last)) add('malware', 'macro-attachment', 45, `${a.name} is an Office file with macros enabled.`);
    else if (HTML_EXTENSIONS.has(last)) add('malware', 'html-attachment', 40, `${a.name} is a web page sent as a file, a common way to deliver a fake sign-in page.`);
    else if (ARCHIVE_EXTENSIONS.has(last)) add('malware', 'archive-attachment', a.encrypted ? 45 : 20, a.encrypted ? `${a.name} is a password-protected archive that scanners cannot open.` : `${a.name} is an archive; its contents need checking.`);
    if (exts.length >= 2 && (RISKY_EXTENSIONS.has(last) || HTML_EXTENSIONS.has(last))) {
      add('malware', 'double-extension', 25, `${a.name} hides its real type behind a second extension.`);
    }
    const declared = lower(a.type);
    if (declared && (declared.includes('pdf') || declared.startsWith('image/')) && (RISKY_EXTENSIONS.has(last) || HTML_EXTENSIONS.has(last))) {
      add('malware', 'type-mismatch', 25, `${a.name} claims to be ${a.type} but is not.`);
    }
  }
  for (const l of links) {
    const path = lower(l.href.split('?')[0]);
    const ext = path.split('.').pop();
    if (RISKY_EXTENSIONS.has(ext) || MACRO_EXTENSIONS.has(ext)) add('malware', 'download-link', 45, `A link downloads a ${ext} file.`);
  }

  // ---- Attack potential ----------------------------------------------------------------------
  const money = countHits(body, PHRASES.MONEY);
  const secrecy = countHits(body, PHRASES.SECRECY);
  if (money.length) add('attack', 'payment-fraud', Math.min(35, 15 * money.length), `Moves money or bank details: ${money.slice(0, 3).join(', ')}.`);
  if (secrecy.length) add('attack', 'social-engineering', 15, `Asks for secrecy or a quick favour: ${secrecy.slice(0, 2).join(', ')}.`);
  if (creds.length && links.length) add('attack', 'credential-harvest', 25, 'Asks for sign-in details and gives a link to enter them.');
  if (signals.some(s => s.id === 'executable-attachment')) add('attack', 'device-compromise', 35, 'Opening the attachment could give an attacker control of this device.');
  if (vip && money.length) add('attack', 'executive-fraud', 30, 'Impersonates a known person and asks for money.');

  // ---- Spam (nuisance, not a threat) ---------------------------------------------------------
  const spamWords = countHits(body, PHRASES.SPAM);
  const subject = String(msg.subject || '');
  const letters = subject.replace(/[^a-zA-Z]/g, '');
  const known = contacts.has(fromAddr) || ownDomains.has(fromBase);
  if ((ctx.spamSenders || []).map(lower).includes(fromAddr)) add('spam', 'marked-spam-sender', 100, 'You marked this sender as spam before.');
  if (spamWords.length) add('spam', 'spam-wording', Math.min(60, 15 * spamWords.length), `Sales or prize wording: ${spamWords.slice(0, 4).join(', ')}.`);
  if (letters.length >= 8 && letters === letters.toUpperCase()) add('spam', 'shouting-subject', 15, 'The subject is all capitals.');
  if ((subject.match(/[!$]/g) || []).length >= 3) add('spam', 'subject-punctuation', 10, 'The subject is heavy on ! or $.');
  if (lower(msg.headers?.precedence) === 'bulk' || msg.headers?.['list-unsubscribe']) add('spam', 'bulk-mail', 15, 'Sent as bulk mail.');
  if (links.length >= 8) add('spam', 'many-links', 10, `${links.length} links in one message.`);
  if (known && !signals.some(s => s.id === 'marked-spam-sender')) add('spam', 'known-sender', -40, 'You have written to this sender, so it is less likely spam.');

  // ---- Scores and verdict ------------------------------------------------------------------
  const sum = (cat) => signals.filter(s => s.category === cat).reduce((t, s) => t + s.points, 0);
  const phishing = clamp(sum('phishing'));
  const malware = clamp(sum('malware'));
  // Attack potential grows with the strongest threat and with what the message asks the reader to do.
  const attack = clamp(sum('attack') + 0.4 * Math.max(phishing, malware));
  const risk = Math.max(phishing, malware, attack);
  const spam = clamp(sum('spam'));
  const verdict = risk >= THRESHOLDS.fail ? 'fail' : risk >= THRESHOLDS.suspicious ? 'suspicious' : 'clean';

  return {
    id: msg.id,
    engine: ENGINE_VERSION,
    scores: { phishing, malware, attack, risk, spam },
    verdict,
    spam: verdict === 'clean' && spam >= THRESHOLDS.spam,
    level: levelOf(risk),
    signals: signals.filter(s => s.points > 0).sort((a, b) => b.points - a.points),
    lockout: verdict === 'fail' ? lockoutFor(fromAddr, fromBase, signals) : null,
    checkedAt: new Date().toISOString()
  };
}

export function levelOf(risk) {
  if (risk >= 80) return 'critical';
  if (risk >= THRESHOLDS.fail) return 'high';
  if (risk >= THRESHOLDS.suspicious) return 'medium';
  return 'low';
}

// What gets locked out when a message fails. The domain is blocked only when it is clearly hostile
// (a look-alike or a failed DMARC), never a shared provider like gmail.com.
function lockoutFor(address, domain, signals) {
  const hostileDomain = signals.some(s => s.id === 'lookalike-domain' || s.id === 'dmarc-fail');
  return {
    sender: address,
    domain: hostileDomain && !SHARED_PROVIDERS.has(domain) ? domain : null,
    // Named checks only, never the message's own words, so alerts and logs hold no trace of the content.
    reason: `Failed checks: ${signals.filter(s => s.category !== 'spam').slice(0, 4).map(s => s.id.replace(/-/g, ' ')).join(', ')}.`
  };
}
