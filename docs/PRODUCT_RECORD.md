# Jarvis Mail · product record

Controlled document **JM-001** · Rev 0 · 2026-12-18 · Owner: Document Control · Jarvis product sheet to be filed as the next
`PS-NNN` (PROCEDURES P130) · public name **Jarvis Ai Mail** (mentisveritas.com/jarvis-ai-mail/)

## 1. The brief (Logan's words, verbatim)

Logan 2026-12-18 08:36Z (Claude project "Jarvis Mail"):

> I want to open a new project following all jarvis, Database and ML protocols
>
> This will be an integrated system in jarvis, a standalone app, ios app and andriod phone app
>
> Assign document control for everystep, check conflicts, build in super high level security and show how to better protect
> from attacks and malware/ spyware
>
> log every step and send it to jarvis document control with every decision, return all chat inputs and outputs along with the
> logic basis report and learning instructinos for ML
>
> Make a Mee for it, make the mee suggest responses that are learned from my outputs, the way i talk and the direction i am
> trying to convey - Make him a postman
>
> open a github repo called Jarvis Mail and set it up normally for deployment
>
> that repo will be public, we will move private. prepare for product
>
> on mentisveritas prepare a new product called Jarvis Ai Mail
>
> First we will build out the email user interface, make it robust matching of aesthetic but keep it simple. keep this open for
> many company email domanins to go to it as well as multiple gmail etc
>
> build it out as an inbox security system, the system (in quarantine will rate phising and malware scale and penetration or
> attack potential), if it fails it gets locked out from the system and a new security notification is created and sent

08:37Z: "make every part of it easy simple and robust"

08:37Z: "for the mee protocols create a mee that looks like the old office talking paper clip"

## 2. What it is

An inbox security system with a simple, calm inbox on top. Every incoming message is rated in quarantine before it reaches a
folder; failures are locked out and raise a security notification. One inbox holds many accounts. Postman, the Mee agent,
drafts replies in Logan's own voice.

## 3. Where it runs

| Surface | How | State (Rev 0) |
|---|---|---|
| Standalone app (desktop) | Windows app `JarvisMail.exe` (JM-015); also the installable web app (PWA) and the Docker image | Built, demo mailboxes |
| iPhone app | Same app, installable from Safari now; native shell through Capacitor (`mobile/`, docs/MOBILE.md) | PWA ready; native build needs a Mac with Xcode |
| Android app | Same app, installable from Chrome now; native shell through Capacitor | PWA ready; native build needs Android Studio |
| Inside Jarvis | Jarvis reads `GET /api/doclog` and receives signed alerts on `JARVIS_WEBHOOK_URL`; the product is registered in Jarvis by its own pull request | Jarvis pull request prepared |
| Public page | mentisveritas.com/jarvis-ai-mail/ | MentasVeritas pull request prepared |

## 4. Parts

| Part | File | Rev |
|---|---|---|
| Quarantine engine | `src/engine/quarantine.js`, `signals.js` | 1.0.0 |
| Intake pipeline (route, lockout, alert) | `src/engine/pipeline.js` | 1.0.0 |
| Document control log | `src/doclog.js` | 1.0.0 |
| Postman reply suggester | `src/postman/style.js` | 1.0.0 |
| Providers (multi-account) | `src/accounts/providers.js` | 1.0.0 |
| Server and API | `src/server.js` | 1.0.0 |
| App | `public/` | 1.0.0 |
| Postman drawing | `public/mee/postman.js` | Rev 0 |

## 5. Rules in force

1. Nothing reaches an inbox without a quarantine verdict.
2. A failed message is locked out at once; the owner can review the lockout list and unblock a sender, and both are logged.
3. Every step and decision is a line in the hash-chained document log (actor, decision, basis). The log is never edited.
4. No password, token or secret is ever written to the log, an alert or git.
5. Postman drafts only. The owner sends. Postman never drafts a reply to held or locked mail.
6. Mail data never leaves the device or server except to the owner's own mail providers and to Jarvis.

## 6. Open items for Logan

See docs/CONFLICTS.md (decisions waiting on Logan) and docs/ROADMAP.md (phase 2: live Gmail, Microsoft and IMAP connections).
