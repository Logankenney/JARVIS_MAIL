// Jarvis Mail · mail providers. One inbox for many accounts: several Gmail addresses, Microsoft 365 and
// Outlook, iCloud, Yahoo, and any company domain over IMAP/SMTP.
//
// Rules that keep this safe and simple:
//  - OAuth 2.0 (with PKCE) wherever the provider offers it. Jarvis Mail never sees or stores a Google or
//    Microsoft password.
//  - IMAP/SMTP only over TLS (993 / 465 or 587 with STARTTLS). Plain-text ports are refused.
//  - App passwords and refresh tokens are kept encrypted at rest (docs/SECURITY.md) and never logged.
//  - Read-only scopes first. Send scope is asked for separately, when the owner first sends from that account.

export const PROVIDERS = {
  gmail: {
    label: 'Gmail / Google Workspace', auth: 'oauth2',
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: { read: ['https://www.googleapis.com/auth/gmail.readonly'], send: ['https://www.googleapis.com/auth/gmail.send'] },
    matches: (d) => ['gmail.com', 'googlemail.com'].includes(d)
  },
  microsoft: {
    label: 'Microsoft 365 / Outlook', auth: 'oauth2',
    authorizeUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scopes: { read: ['offline_access', 'https://graph.microsoft.com/Mail.Read'], send: ['https://graph.microsoft.com/Mail.Send'] },
    matches: (d) => ['outlook.com', 'hotmail.com', 'live.com', 'msn.com'].includes(d)
  },
  icloud: { label: 'iCloud Mail', auth: 'app-password', imap: { host: 'imap.mail.me.com', port: 993 }, smtp: { host: 'smtp.mail.me.com', port: 587 }, matches: (d) => ['icloud.com', 'me.com', 'mac.com'].includes(d) },
  yahoo: { label: 'Yahoo Mail', auth: 'app-password', imap: { host: 'imap.mail.yahoo.com', port: 993 }, smtp: { host: 'smtp.mail.yahoo.com', port: 465 }, matches: (d) => ['yahoo.com', 'ymail.com'].includes(d) },
  imap: { label: 'Company domain (IMAP)', auth: 'app-password', imap: { host: '', port: 993 }, smtp: { host: '', port: 465 }, matches: () => true }
};

const SAFE_PORTS = { imap: [993], smtp: [465, 587] };

// Picks the provider from the address. A company domain on Google Workspace or Microsoft 365 can choose
// the OAuth provider by hand in the add-account screen.
export function detectProvider(address) {
  const d = String(address || '').toLowerCase().split('@')[1] || '';
  return Object.entries(PROVIDERS).find(([, p]) => p.matches(d))?.[0] || 'imap';
}

export function validateAccount(a) {
  const errors = [];
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.address || '')) errors.push('Enter a full email address.');
  const p = PROVIDERS[a.provider];
  if (!p) errors.push('Pick a provider.');
  if (p && p.auth === 'app-password') {
    if (a.imap && !SAFE_PORTS.imap.includes(Number(a.imap.port))) errors.push('IMAP must use port 993 (TLS).');
    if (a.smtp && !SAFE_PORTS.smtp.includes(Number(a.smtp.port))) errors.push('SMTP must use port 465 or 587 (TLS).');
    if (a.provider === 'imap' && !(a.imap && a.imap.host)) errors.push('Enter the IMAP server name for your company domain.');
  }
  return errors;
}
