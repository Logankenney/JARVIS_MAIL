# Action log

Controlled document **JM-004** · Rev 0 · Every build step, in order. Times UTC, 2026-12-18.

| No. | Time | Step | Result |
|---|---|---|---|
| JM-A001 | 08:36 | Logan's brief received (JM-001 section 1, verbatim) | Thread "Build Jarvis Mail secure inbox" opened |
| JM-A002 | 08:37 | Read project memory (empty) and Logan's local Jarvis repository, read-only: README, TRAINING_PROTOCOL, DATABASE, Mee Agents README and Rova profile, EMAIL.md, products README, PS-002 | Protocols mapped; saved to project memory |
| JM-A003 | 08:37 | Logan: "make every part of it easy simple and robust" | Became D-001, D-002 and lesson product-jm-001 |
| JM-A004 | 08:37 | Logan: Mee "looks like the old office talking paper clip" | Became D-014, C-02, C-03 |
| JM-A005 | 08:38 | MentasVeritas repository attached to the project | For the Jarvis Ai Mail page |
| JM-A006 | 08:39 | Tried to create the GitHub repository | Refused: this session cannot create repositories. Logan asked to create it (D-016) |
| JM-A007 | 08:40 | Built quarantine engine and signals (`src/engine/`) | 3 scores, verdict, lockout, reasons |
| JM-A008 | 08:41 | Built intake pipeline, store, hash-chained document log, notifier | Fail -> lockout -> alert -> sent; every step logged |
| JM-A009 | 08:42 | Built Postman style learner and suggester; provider registry for many accounts | Drafts in owner's voice; refuses held mail |
| JM-A010 | 08:43 | Built server with strict headers, token, rate limit; app UI; Postman drawing; PWA | Runs with no dependencies |
| JM-A011 | 08:45 | Tests written and run | 16 of 16 pass (one look-alike fix made on the way: paypa1-secure.com was missed, now caught) |
| JM-A012 | 08:46 | Screenshots at desktop and phone width, reference sheet | Fixed a "null" text bug and a closed-eyes still frame |
| JM-A013 | 08:50 | Deployment: Dockerfile, render.yaml, CI, CodeQL, Dependabot, CODEOWNERS, licence, Capacitor config | Ready |
| JM-A014 | 08:52 | Document control set written (JM-001 to JM-014) | This log |
| JM-A015 | 08:55 | Jarvis Ai Mail page prepared on mentisveritas | Draft pull request MentasVeritas #55: page and sitemap entry; menu listing comes from Jarvis (MV-025) |
| JM-A016 | 08:57 | Logan: "the github repo is JARVIS_MAIL" | Repository attached; Rev 0 pushed to `main` |
| JM-A017 | 09:02 | Jarvis records filed | Draft pull request ai-multi-agent-vm #675 (records only, Action Log 73i) |
| JM-A018 | 09:06 | Logan: Postman "more 3d rendered, more humanistic..."; 09:08 "give him a postal bag" | Postman Rev 1 (D-022, D-023) |
| JM-A019 | 09:17 | Logan on inbox.png: "do not show this unless one of the security issues is present" | Report hidden on clean mail (D-024) |
| JM-A020 | 09:18 | Logan: "add a quarantine/ phish button. build a spam folder with your standard permissions" | Quarantine, Report phish, Spam, Not spam; spam score and folder (D-025, D-026) |
| JM-A021 | 09:19 | Logan: "once quarantined the file will be review by higher security and if deemed, it will be destroyed of all traces, the sender ip will be blocked" | Higher security review, destruction, IP block (D-027 to D-029, C-11, C-12). A demo-data bug found on the way: one look-alike sender had blocked all of example.com; fixed |
| JM-A022 | 09:20 | Logan: "make his postbag smaller, blue and like the usps bags" | Postman Rev 1.1 (D-030) |
| JM-A023 | 09:24 | Tests | 21 of 21 pass |
| JM-A024 | 10:01 | Logan: "merge all pr's" | Merged (D-031). Jarvis repo CI did not run: GitHub reports a billing problem on the account |
| JM-A025 | 10:02 | Logan: "make a standalone windows app and make sure it has a setitngs for account adding" | Settings screen (D-032); account rename, recolour and remove in the API and store; unblock now also clears domains and IPs |
| JM-A026 | 10:07 | Logan: "build app" | Windows app built (D-033 to D-035): src/desktop.js, scripts/build-desktop.mjs, desktop/ (Install.cmd, Uninstall.cmd, README.txt, icon), src/cli.js split out of server.js, Windows build and self-test job in CI |
| JM-A027 | 10:10 | Bug found by the tests | The new account route used a variable before it was set and answered 500. Fixed. The server test now always closes its server, so a failure can no longer hang the run |
| JM-A028 | 10:20 | Tests | 22 of 22 pass. Built app self-test 15 of 15 on Linux; Settings add and remove driven in a real browser; a spent window code is refused |
