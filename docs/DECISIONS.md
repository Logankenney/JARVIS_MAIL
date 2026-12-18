# Decision log

Controlled document **JM-003** · Rev 0 · 2026-12-18 · Every design decision, its logic basis, and who decides.
"Claude" means the build thread made the call under Logan's brief; anything marked **Logan's call** waits for him.

| No. | Decision | Logic basis | By |
|---|---|---|---|
| D-001 | No npm dependencies: Node's own http, crypto and test runner | Logan: "easy simple and robust". Every dependency is code that can be hijacked (supply-chain attack) and needs patching. Zero dependencies means only Node itself needs updating | Claude |
| D-002 | One app for every surface: a PWA, wrapped by Capacitor for iOS and Android | One codebase is simpler and more robust than four. A PWA installs on all four platforms today; Capacitor gives App Store and Play Store builds from the same files | Claude |
| D-003 | Three scores (phishing, malware, attack potential), 0 to 100, risk = the highest | Mirrors Logan's words ("rate phishing and malware scale and penetration or attack potential"). The highest, not the average, so one severe threat is never diluted by clean signals | Claude |
| D-004 | Thresholds: clean < 25, suspicious 25 to 59, fail >= 60 | A single strong sign (look-alike domain 45, DMARC fail 35) holds a message; two strong signs, or one executable, fail it. Tested against 8 sample messages, 0 misses. Changed only by a new decision row | Claude |
| D-005 | Fail = lock out sender; lock out the domain only when hostile (look-alike or DMARC fail), never a shared provider | Blocking gmail.com would lock out every Gmail user. A look-alike domain exists only to attack | Claude |
| D-006 | Suspicious mail is held, links off, attachments closed, owner decides | A suspicious message may be real (a new supplier). Holding it is safe and reversible; deleting is not | Claude |
| D-007 | Every point carries a written reason | Explains each verdict to the owner, and makes every verdict a labelled training row | Claude |
| D-008 | Runtime document log is append-only and hash-chained | "Log every step... with every decision". A chain proves nothing was edited or removed | Claude |
| D-009 | Secrets scrubbed before any log line is written | Logs travel to Jarvis; a token in a log is a breach | Claude |
| D-010 | Alerts go in-app, to Jarvis by a signed HTTPS webhook, and to an outbox file. No mail body is sent | "A new security notification is created and sent". Signed so Jarvis can tell a real alert from a forged one. No body so the alert cannot carry the attack | Claude |
| D-011 | Postman learns on the device from the owner's own sent mail; never sends | "Suggest responses that are learned from my outputs". Mee rule "no approvals": he drafts, a named person sends | Claude |
| D-012 | Postman's first draft follows the owner's usual direction (agree, ask, move to a call, decline) | "the direction i am trying to convey" | Claude |
| D-013 | Postman refuses to draft replies to held or locked mail | Replying to an attacker confirms the address is live and opens a conversation with them | Claude |
| D-014 | Postman is an original paperclip, not a copy of Microsoft's Office Assistant | Logan asked for one that "looks like the old office talking paper clip". The concept (a talking paperclip) is free to use; Microsoft's art and likeness are not. Drawn new: different wire shape, eyes, brows, cap, satchel and colour | Claude |
| D-015 | Postman's accent: postal red #ff5a36 (provisional) | No free 40-degree colour lane is left in the Mee registry. Red-orange is about 25 degrees from Rosie and Jiro; the paperclip silhouette alone tells him apart. **Logan's call** (CONFLICTS C-01) | Logan's call |
| D-016 | Repository is `Logankenney/JARVIS_MAIL`, public | Logan asked for a public repo named "Jarvis Mail". GitHub names cannot hold a space; Logan created it as JARVIS_MAIL (08:57Z: "the github repo is JARVIS_MAIL"). It moves private on his word | Logan |
| D-017 | Proprietary licence (all rights reserved) while public | "prepare for product". A public repo with no licence still invites copying; an explicit all-rights-reserved notice is clearer | Claude |
| D-018 | Strict security headers: CSP with no inline script, no third-party fonts, HSTS, frame deny | Mail content is hostile by default. No outside font host means no tracking of who opens the app | Claude |
| D-019 | Mail text is rendered as text, never as HTML | A hostile HTML email cannot run script or load a tracking pixel | Claude |
| D-020 | The server refuses to listen beyond localhost without a 32+ character token | Makes the unsafe setup impossible by accident | Claude |
| D-021 | Real mail connections are phase 2 (Gmail, Microsoft, IMAP) | "First we will build out the email user interface". Connecting real mailboxes needs OAuth apps registered in Logan's Google and Microsoft accounts | Claude |
| D-022 | Postman Rev 1: steel-tube shading, human face with nine moods, arms and gloves, postal bag, 15 actions including four moves | Logan 09:06Z and 09:08Z. Still drawn in canvas code with no image files or 3D library, so it stays light and dependency-free (D-001); depth comes from shading and from turning the body on a spin | Claude |
| D-023 | Thought bubble carries his ideas, speech bubble his replies, never both at once | Logan 09:06Z: "use thoght bubble for his ideas and a speak bubble for his repsonses". One at a time keeps it readable at sidebar size | Claude |
| D-024 | The quarantine report is hidden on clean mail; one quiet line says it was checked | Logan 09:17Z on the inbox screenshot: "do not show this unless one of the security issues is present". The report shows when the verdict is not clean or any signal of 10 points or more fired | Logan |
