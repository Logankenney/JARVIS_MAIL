# Jarvis Mail

One calm inbox for every account, with every message checked in quarantine before you see it.

Jarvis Mail is a Mentis Veritas product (public name **Jarvis Ai Mail**), built under the Jarvis protocols: every step and
decision is logged for Jarvis Document Control, data follows the Jarvis DataBase classes, and anything that learns follows
the Jarvis ML Training Protocol. Product record: [docs/PRODUCT_RECORD.md](docs/PRODUCT_RECORD.md) (JM-001).

| | |
|---|---|
| Runs as | Web app and installable app (PWA) on Windows, Mac, iPhone and Android; native iOS and Android shells through Capacitor (`mobile/`); a Jarvis Main integration through the API and the document log |
| Accounts | Many at once: several Gmail addresses, Google Workspace and Microsoft 365 company domains, iCloud, Yahoo, and any company domain over encrypted IMAP |
| Security | Quarantine rates every message for **phishing**, **malware** and **attack potential** (0 to 100 each). A message that fails is locked out, its sender is blocked, and a security notification is made and sent |
| Mee agent | **Postman**, an original talking paperclip in a postman's cap. He learns how you write from your sent mail and drafts replies in your voice. He never sends anything himself |
| Dependencies | None. Node 20+ only |

## Start

```bash
npm start                 # http://127.0.0.1:8787 with demo mailboxes
npm test                  # 21 tests: engine, pipeline, log chain, Postman, server hardening
```

For anything beyond your own machine, set `JARVIS_MAIL_TOKEN` (32+ random characters) and serve behind HTTPS.
The server refuses to listen on a public address without it. See [docs/DEPLOY.md](docs/DEPLOY.md).

## Windows app

`npm run build:desktop` makes `dist/JarvisMail-windows/JarvisMail.exe`: one file, its own window, this PC only. CI builds and self-tests it on every push. See [docs/WINDOWS.md](docs/WINDOWS.md).

## How quarantine decides

| Verdict | Risk (highest of the three scores) | What happens |
|---|---|---|
| Clean | under 25 | Delivered to the inbox |
| Suspicious | 25 to 59 | Held in Quarantine. Links are off, attachments cannot open. You release it or lock it out |
| Fail | 60 or more | Locked out. Sender blocked (and the domain, when it is a look-alike or fails DMARC, never a shared one like gmail.com). Security alert made and sent to the app, Jarvis (signed webhook) and the alert outbox. Higher security review then destroys the content for good and blocks the sender's IP |
| Spam | safe, spam score 50 or more | Spam folder. No lockout, no alert. Links off, attachments closed |

On any inbox message you can press **Quarantine** (hold it), **Spam**, or **Report phish** (lock out, alert, destroy).

Every point has a written reason, so each verdict can be explained. The full logic is in
[docs/ml/LOGIC_BASIS.md](docs/ml/LOGIC_BASIS.md).

## Layout

| Path | What it is |
|---|---|
| `src/engine/` | Quarantine engine (`quarantine.js`, `signals.js`) and the intake pipeline |
| `src/postman/style.js` | Postman: learns your writing style, suggests replies |
| `src/accounts/providers.js` | Mail providers and safe connection rules |
| `src/doclog.js` | Hash-chained document control log (every step and decision) |
| `src/server.js` | HTTP server and API, strict security headers, no dependencies |
| `public/` | The app (inbox UI, Postman drawing, service worker, manifest) |
| `docs/` | Document control: product record, decisions, action log, conflicts, security guide, ML records |
| `mobile/` | Capacitor config for the iOS and Android apps |

## Documents

[Product record](docs/PRODUCT_RECORD.md) · [Document control](docs/DOCUMENT_CONTROL.md) · [Decisions](docs/DECISIONS.md) ·
[Action log](docs/ACTION_LOG.md) · [Conflict check](docs/CONFLICTS.md) · [Security guide](docs/SECURITY_GUIDE.md) ·
[Data classes](docs/DATABASE.md) · [ML logic basis](docs/ml/LOGIC_BASIS.md) · [ML learning instructions](docs/ml/LEARNING_INSTRUCTIONS.md) ·
[Postman](docs/mee/Postman/AGENT.md) · [Mobile](docs/MOBILE.md) · [Deploy](docs/DEPLOY.md) · [Roadmap](docs/ROADMAP.md)

Copyright 2026 Logan Kenney. All rights reserved (see LICENSE).
