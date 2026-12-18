// Jarvis Mail · signal helpers used by the quarantine engine.
// Plain functions, no dependencies, runs the same in Node and in the browser.

export const RISKY_EXTENSIONS = new Set([
  'exe', 'scr', 'com', 'pif', 'bat', 'cmd', 'msi', 'msp', 'dll', 'cpl', 'jar',
  'js', 'jse', 'vbs', 'vbe', 'wsf', 'wsh', 'hta', 'ps1', 'psm1', 'reg', 'lnk',
  'iso', 'img', 'vhd', 'vhdx', 'one', 'chm', 'appx', 'msix', 'apk', 'dmg', 'pkg', 'sh'
]);
export const MACRO_EXTENSIONS = new Set(['docm', 'dotm', 'xlsm', 'xltm', 'xlam', 'pptm', 'potm', 'ppam', 'sldm']);
export const ARCHIVE_EXTENSIONS = new Set(['zip', '7z', 'rar', 'gz', 'tar', 'cab', 'ace', 'arj']);
export const HTML_EXTENSIONS = new Set(['html', 'htm', 'shtml', 'svg', 'xhtml', 'mht']);

export const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly',
  'cutt.ly', 'shorturl.at', 'tiny.cc', 'rb.gy', 'v.gd', 's.id'
]);

// Brands most often impersonated. A sender that looks like one of these but is not it is a strong phishing sign.
export const PROTECTED_BRANDS = [
  'google.com', 'gmail.com', 'microsoft.com', 'outlook.com', 'office.com', 'live.com', 'apple.com', 'icloud.com',
  'amazon.com', 'paypal.com', 'docusign.com', 'dropbox.com', 'linkedin.com', 'facebook.com', 'instagram.com',
  'netflix.com', 'chase.com', 'bankofamerica.com', 'wellsfargo.com', 'citi.com', 'americanexpress.com',
  'fedex.com', 'ups.com', 'usps.com', 'dhl.com', 'irs.gov', 'coinbase.com', 'github.com', 'adobe.com', 'zoom.us'
];

const URGENCY = [
  'urgent', 'immediately', 'within 24 hours', 'act now', 'final notice', 'suspended', 'will be closed',
  'unusual activity', 'verify your account', 'confirm your identity', 'last warning', 'expires today', 'asap'
];
const CREDENTIAL = [
  'password', 'login', 'log in', 'sign in', 'verify your', 'update your payment', 'billing information',
  'social security', 'ssn', 'one-time code', '2fa code', 'mfa code', 'security code', 'reset your'
];
const MONEY = [
  'wire transfer', 'wire the', 'gift card', 'bank details', 'change of bank', 'new account details', 'invoice attached',
  'payment overdue', 'remittance', 'bitcoin', 'crypto wallet', 'routing number', 'swift'
];
const SPAM = [
  'unsubscribe', 'limited time', 'act now', 'special offer', 'you have won', 'winner', 'lottery', 'free gift', '100% free',
  'risk-free', 'no obligation', 'click here', 'buy now', 'order now', 'lowest price', 'best price', 'exclusive deal',
  'earn money', 'work from home', 'miracle', 'weight loss', 'casino', 'viagra', 'crypto giveaway', 'congratulations'
];
const SECRECY = ['keep this confidential', 'do not tell', "don't tell", 'between us', 'are you available', 'quick favor'];

export function lower(s) { return String(s || '').toLowerCase(); }

export function domainOf(address) {
  const a = lower(address).trim();
  const at = a.lastIndexOf('@');
  return at === -1 ? '' : a.slice(at + 1).replace(/[>\s]+$/, '');
}

export function hostOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
}

// The registrable part of a host, good enough for comparing senders and links (a.b.example.com -> example.com).
export function baseDomain(host) {
  const parts = lower(host).split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const twoPartTlds = ['co.uk', 'com.au', 'co.jp', 'co.nz', 'com.br', 'co.in', 'org.uk', 'gov.uk', 'ac.uk',
    'example.com', 'example.net', 'example.org']; // the reserved demo domains behave like suffixes, so one demo sender never blocks them all
  const lastTwo = parts.slice(-2).join('.');
  return twoPartTlds.includes(lastTwo) ? parts.slice(-3).join('.') : lastTwo;
}

export function extensionsOf(filename) {
  const parts = lower(filename).split('.');
  return parts.length > 1 ? parts.slice(1) : [];
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

// Swap look-alike characters back so "paypa1.com" and "rnicrosoft.com" compare as the brands they copy.
export function deconfuse(s) {
  return lower(s)
    .replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e')
    .replace(/5/g, 's').replace(/\$/g, 's').replace(/@/g, 'a')
    .replace(/[\u0430]/g, 'a').replace(/[\u0435]/g, 'e').replace(/[\u043e]/g, 'o').replace(/[\u0440]/g, 'p')
    .replace(/[\u0441]/g, 'c').replace(/[\u0445]/g, 'x').replace(/[\u0456]/g, 'i');
}

// Returns the brand a domain imitates, or '' when it imitates none (or is the brand itself).
export function lookalikeOf(domain, extra = []) {
  const d = baseDomain(domain);
  if (!d) return '';
  for (const brand of [...PROTECTED_BRANDS, ...extra]) {
    const b = baseDomain(brand);
    if (d === b) return '';
    const dn = d.split('.')[0], bn = b.split('.')[0];
    if (deconfuse(d) === b) return b;
    if (dn.length >= 4 && levenshtein(deconfuse(dn), bn) === 1) return b;
    const dd = deconfuse(dn);
    if (dn !== bn && dd.includes(bn) && bn.length >= 5) return b; // paypal-secure.com, paypa1-secure.com, microsoftsupport.net
  }
  return '';
}

export function isIpHost(host) { return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('['); }
export function isPunycode(host) { return host.split('.').some(p => p.startsWith('xn--')); }

export function countHits(text, list) {
  const t = lower(text);
  return list.filter(w => t.includes(w));
}

export const PHRASES = { URGENCY, CREDENTIAL, MONEY, SECRECY, SPAM };

// Reads SPF, DKIM and DMARC results from the Authentication-Results header the receiving server added.
export function authResults(headers = {}) {
  const raw = lower(headers['authentication-results'] || headers['Authentication-Results'] || '');
  const pick = (k) => {
    const m = raw.match(new RegExp(`${k}=([a-z]+)`));
    return m ? m[1] : 'none';
  };
  return { spf: pick('spf'), dkim: pick('dkim'), dmarc: pick('dmarc'), present: raw.length > 0 };
}

// The address of the server that handed the message over, from X-Originating-IP or the Received header.
// Private and loopback addresses are ignored: they are inside someone's own network, not the sender.
export function senderIp(headers = {}) {
  const raw = `${headers['x-originating-ip'] || ''} ${headers.received || headers.Received || ''}`;
  for (const ip of raw.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g) || []) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254) || a > 223) continue;
    return ip;
  }
  return '';
}

// Mail services many people share. Their domains and sending servers are never blocked: that would cut off everyone on them.
export const SHARED_PROVIDERS = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'yahoo.com', 'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com']);

// Pulls links from an HTML body when the provider did not hand them over already.
export function extractLinks(html = '') {
  const links = [];
  const re = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) links.push({ href: m[1], text: m[2].replace(/<[^>]+>/g, '').trim() });
  return links;
}
