# Document control

Controlled document **JM-002** · Rev 0 · 2026-12-18 · Owner: Jarvis Document Control

Jarvis Document Control is the custodian of every Jarvis Mail record. This file says what is controlled, how it is numbered,
and how each step and decision reaches Jarvis.

## 1. Register of controlled documents

| No. | Document | File | Rev |
|---|---|---|---|
| JM-001 | Product record | docs/PRODUCT_RECORD.md | 0 |
| JM-002 | Document control (this file) | docs/DOCUMENT_CONTROL.md | 0 |
| JM-003 | Decision log | docs/DECISIONS.md | 0 |
| JM-004 | Action log | docs/ACTION_LOG.md | 0 |
| JM-005 | Conflict check | docs/CONFLICTS.md | 0 |
| JM-006 | Security guide | docs/SECURITY_GUIDE.md | 0 |
| JM-007 | Data classes (DataBase) | docs/DATABASE.md | 0 |
| JM-008 | ML logic basis report | docs/ml/LOGIC_BASIS.md | 0 |
| JM-009 | ML learning instructions | docs/ml/LEARNING_INSTRUCTIONS.md | 0 |
| JM-010 | Chat record (inputs and outputs) | docs/ml/chat-record.jsonl | 0 |
| JM-011 | Postman, Mee agent profile | docs/mee/Postman/AGENT.md, BIO.md | 0 |
| JM-012 | Mobile | docs/MOBILE.md | 0 |
| JM-013 | Deploy | docs/DEPLOY.md | 0 |
| JM-014 | Roadmap | docs/ROADMAP.md | 0 |
| JM-015 | Windows app | docs/WINDOWS.md | 0 |

A change to any of these is a pull request that raises its Rev and adds a row to the action log. Nothing is deleted:
a document that no longer holds is marked superseded and kept.

## 2. Two logs, one rule

| Log | Holds | Written by |
|---|---|---|
| **Build log** (`docs/ACTION_LOG.md`, `docs/DECISIONS.md`) | Every step taken to build the product and every design decision, with its basis and Logan's words | The thread that does the work, in its pull request |
| **Runtime log** (`var/doclog.jsonl`, `GET /api/doclog`) | Every step the running system takes: each quarantine verdict, lockout, alert, release, account added, Postman suggestion, reply sent | `src/doclog.js`, automatically |

The runtime log is append-only and hash-chained: each line carries the SHA-256 of the one before. `GET /api/doclog/verify`
(and the Document log view in the app) reports whether the chain is intact; an edited or deleted line breaks it.

Each runtime entry: `seq, at, product, type, actor, subject, decision, basis, prev, hash`. The `basis` is the logic behind the
decision (scores and the signals that made them), so every entry is also a training row (docs/ml/LEARNING_INSTRUCTIONS.md).

## 3. How it reaches Jarvis

1. **Build records**: the Jarvis pull request registers Jarvis Mail as a Jarvis project and product and files these documents
   (docs/jarvis-mail/ in the Jarvis repository) so Document Control holds a revision of each.
2. **Runtime records**: Jarvis pulls `GET /api/doclog` (owner token) on its records schedule and files the day's entries;
   it checks `/api/doclog/verify` first and raises a finding if the chain is broken.
3. **Security alerts**: pushed to Jarvis at once on `JARVIS_WEBHOOK_URL`, signed with HMAC-SHA256 (`x-jarvis-signature`).
4. **Merged pull requests**: each gets a Jarvis change record (`JRV-DOCCTL-CHG-NNNN`, PROCEDURES P21).

## 4. Conflict check on every step

Before a step is taken it is checked against the existing Jarvis protocols, products and Mee agents. Any clash is written in
docs/CONFLICTS.md with the reading taken meanwhile, and the ones that are Logan's call are put to him.
