# Security guide: how Jarvis Mail protects you, and how to protect yourself better

Controlled document **JM-006** · Rev 0 · 2026-12-18

Email is still the main way attackers get in: a fake sign-in page, a poisoned attachment, or a "quick favour" that moves money.
This guide has three parts: what the product does, how it is hardened, and what you should do on your own accounts and devices.

## 1. What Jarvis Mail does to every message

| Layer | What it checks | Example it catches |
|---|---|---|
| Sender proof | SPF, DKIM and DMARC results from the receiving server | A message claiming to be your bank that your bank's domain did not authorise |
| Look-alike domains | Character swaps (rn for m, 1 for l, 0 for o, Cyrillic letters), one-letter typos, brand names inside other domains, punycode | paypa1-secure.com, rnicrosoft.com, northwind-bui1d.com |
| Impersonation | Display name that shows another address; a known person's name from an unknown address; Reply-To to another domain | "Dana Whitfield" writing from a new Gmail and asking for a wire |
| Links | Shown address differs from real address; bare IP; punycode; shorteners; look-alike hosts; plain http; links that download programs | "https://www.paypal.com" that really goes to a fake page |
| Attachments | Programs and scripts, macro Office files, HTML files, double extensions, files whose type lies, locked archives | invoice.pdf.html, Quote.docm, label.zip with a password |
| Intent | Pressure words, requests for passwords or codes, payment or bank-detail changes, secrecy | "Wire this today, keep it confidential" |

Result: phishing, malware and attack-potential scores, a verdict, and a reason for every point. Failures are locked out and
raise an alert. Held mail cannot open links or attachments, and Postman will not reply to it.

## 2. How the product itself is hardened

- **No third-party code** in the app or server (no npm packages), so there is no supply chain to poison.
- **Mail is shown as text only.** No HTML from a message is ever rendered, so no hidden script, tracking pixel or fake button.
- **Strict Content Security Policy**: scripts only from the app itself, no inline script, no outside fonts, no framing.
- **HSTS, nosniff, no referrer, no camera, microphone, location or payment access.**
- **Owner token** compared in constant time; the server will not run on a public address without one.
- **Rate limit** (120 requests a minute per address), **1 MB body limit**, JSON only, path-traversal guard.
- **Data at rest**: files mode 600 in a mode 700 folder; tokens and app passwords will be encrypted (phase 2) and never logged.
- **Tamper-evident log**: the decision log is hash-chained; Jarvis verifies the chain before filing it.
- **Signed alerts**: Jarvis checks the HMAC signature, so a forged "all clear" cannot be injected.
- **OAuth for Gmail and Microsoft**: Jarvis Mail never sees those passwords. Read-only scope first; send scope asked separately.
- **CI**: tests on Node 20 and 22, CodeQL code scanning weekly and on every pull request, Dependabot for Actions and the image.

Next steps (roadmap): passkey sign-in to the app, encrypted store (AES-256-GCM with a key in the OS keychain), attachment
detonation in a sandbox, URL reputation lookups, and a signed, notarised desktop build.

## 3. What you should do (in order of impact)

### Accounts
1. **Passkeys or hardware security keys** on Google, Microsoft, Apple, GitHub and your bank. Turn off SMS codes where you can;
   SIM-swap attacks steal them. For the accounts that matter most, enrol in **Google Advanced Protection**.
2. **A password manager** with a unique password per site. It also refuses to fill a password on a look-alike domain, which is
   a free phishing check.
3. **Review connected apps** every quarter (Google: Security > Your connections; Microsoft: My Apps). Remove anything you do not use.
   OAuth grants are how many mailbox takeovers persist.
4. **Mail forwarding rules**: check Gmail and Outlook for forwarding or filter rules you did not make. Attackers add them to
   copy your mail silently.

### Your own domains (company mail)
5. Publish **SPF**, sign with **DKIM**, and set **DMARC to p=reject** once reports are clean. This stops others sending as you.
6. Turn on **MTA-STS and TLS reporting** so mail to you cannot be downgraded to plain text.

### Devices (malware and spyware)
7. **Update everything** within days: phone OS, browser, desktop OS. Most spyware uses old holes.
8. **iPhone**: turn on **Lockdown Mode** if you may be targeted; it blocks the paths most commercial spyware uses. Restart your
   phone daily; some implants do not survive a reboot.
9. **Android**: install apps from Google Play only, keep Play Protect on, and turn on **Advanced Protection** where your phone offers it.
   Never side-load an app someone emails you.
10. **Windows and Mac**: run as a standard user, keep Defender or XProtect on, block Office macros from the internet.
11. **Spyware signs**: battery drain, heat when idle, data use you cannot explain, new profiles or device-management certificates
    (iPhone: Settings > General > VPN & Device Management). If you suspect spyware, the open-source Mobile Verification Toolkit
    (MVT) can check an iPhone or Android backup; a factory reset plus new passwords from a clean device removes most implants.

### Habits that beat most attacks
12. **Money or bank-detail changes**: confirm by phone on a number you already have, never one in the email.
13. **Sign-in links**: do not sign in from an email link. Type the address or use your bookmark.
14. **Unexpected attachments**: if you did not ask for it, do not open it, even from someone you know.
15. **Codes**: nobody legitimate asks you to read back a sign-in or 2FA code.

## 4. When Jarvis Mail raises an alert

1. Do not open the message elsewhere (Gmail web, phone app). It is locked out here for a reason.
2. If you already clicked or opened: change that account's password from a clean device, sign out all sessions, review connected
   apps and forwarding rules, and run a full device scan.
3. If money moved: call your bank's fraud line at once.
4. Report it: Gmail "Report phishing", Outlook "Report", and reportphishing@apwg.org.
