# Data classes (Jarvis DataBase protocol)

Controlled document **JM-007** · Rev 0 · 2026-12-18 · Follows Jarvis docs/database/DATABASE.md (PROCEDURES P114): DataBase decides
who may reach each store, default deny; Document Control keeps and records.

| Store | Holds | Class | Who may reach it |
|---|---|---|---|
| `var/store.json` messages | Mail headers, bodies, quarantine reports | **restricted** | Logan only. Never issued, never in a dataset as text |
| `var/store.json` sent | Logan's own sent text, which Postman learns from | **restricted** | Logan only; Postman reads it on the same device |
| `var/store.json` blocklist | Locked-out senders and domains, with reasons | internal | Logan; Jarvis may read under a DataBase grant |
| `var/store.json` alerts | Security alerts (scores, level, short reason) | internal | Logan; pushed to Jarvis |
| `var/doclog.jsonl` | Every step and decision with its basis | internal | Logan; Jarvis Document Control files it |
| Account tokens and app passwords (phase 2) | OAuth refresh tokens, IMAP app passwords | **secret** | Never shown, never logged; encrypted at rest; named by size only |

Rules:

1. Default deny: a store not in this table is unregistered and gets an entry before use.
2. Files are written with mode 600 into a folder with mode 700 (Docker image does this).
3. The store is one JSON file written atomically; the move to Postgres (with row-level security, one schema per owner) is a
   roadmap item and keeps the same classes.
4. Nothing restricted or secret is ever sent to Jarvis, a log, an alert, a model or git.
