# ML logic basis report

Controlled document **JM-008** · Rev 0 · 2026-12-18 · Engine 1.0.0

How every decision Jarvis Mail makes is reached, written so a person can check it and a model can learn from it.
Rev 0 is rule-based on purpose: rules are explainable from the first day, and every rule fire becomes a labelled row
that a model can later learn to improve on (LEARNING_INSTRUCTIONS.md).

## 1. Quarantine scores

Each signal adds points to one category. A category is capped at 100.

### Phishing
| Signal | Points | Why it matters |
|---|---|---|
| DMARC fail | 35 | The sender's own domain says this message is not theirs |
| SPF fail or softfail | 15 | Sent from a server the domain does not list |
| DKIM fail | 15 | Signature broken: altered or forged |
| No authentication results | 5 | Cannot prove the sender either way |
| Look-alike sender domain | 45 | A domain made to look like a brand or your own company exists only to deceive |
| Display name shows another address | 30 | Classic spoof: "support@paypal.com" <attacker@x.com> |
| Known person's name, unknown address | 40 | Executive and colleague impersonation |
| Reply-To to another domain | 15 | Replies go to the attacker |
| First message from this sender | 5 | Small: most first contacts are real, but most attacks are first contacts |
| Pressure words | 8 each, max 20 | Urgency stops people checking |
| Sign-in or identity request | 10 each, max 25 | Credential theft |
| Link text shows another address | 30 | The click goes somewhere other than shown |
| Link to bare IP | 25 | Real companies use names |
| Punycode link | 25 | Used to fake known names with foreign letters |
| Look-alike link host | 35 | Fake sign-in pages |
| Shortened link | 10 | Hides the destination |
| Plain http link | 5 | Unencrypted |

### Malware
| Signal | Points | Why |
|---|---|---|
| Program or script attachment (exe, js, vbs, iso, lnk, one...) | 75 | Runs code on opening |
| Macro Office file (docm, xlsm...) | 45 | Macros are the most common Office malware path |
| HTML attachment | 40 | Fake sign-in page delivered as a file, bypasses link checks |
| Password-locked archive | 45 | Scanners cannot see inside; the password in the body is the tell |
| Other archive | 20 | Needs checking |
| Double extension | 25 | invoice.pdf.exe hides the real type |
| Declared type does not match | 25 | Says PDF, is not |
| Link downloads a program or macro file | 45 | Malware by link instead of attachment |

### Attack potential (penetration)
`attack = sum(attack signals) + 0.4 x max(phishing, malware)`, capped at 100.
| Signal | Points | Why |
|---|---|---|
| Sender already locked out | 100 | Seen and failed before |
| Payment or bank-detail request | 15 each, max 35 | Direct financial loss (business email compromise) |
| Secrecy or "quick favour" | 15 | Isolates the target from checks |
| Sign-in request plus a link | 25 | A working credential-harvest path |
| Executable attachment | 35 | Full device compromise |
| Known person impersonated and money asked | 30 | Executive fraud |

The 0.4 factor carries the strength of the delivery (how convincing or dangerous the message is) into how far it could get.

## 2. Verdict
`risk = max(phishing, malware, attack)`. Clean under 25, suspicious 25 to 59, fail 60 and over. Levels: low, medium (25+),
high (60+), critical (80+). Thresholds are in one constant (`THRESHOLDS`) and change only by a decision row in DECISIONS.md.

## 3. Lockout
On fail: the sender address is blocked. The domain is blocked too only when a look-alike or DMARC-fail signal fired, and never
for shared providers (gmail.com, outlook.com, icloud.com and others). Every later message from a blocked sender scores 100.

## 3a. Spam (a nuisance, not a threat)
Spam has its own score and never adds to risk. Sales or prize wording 15 each (max 60); all-capitals subject 15; three or more
! or $ in the subject 10; bulk-mail header 15; eight or more links 10; a sender the owner marked as spam 100; a sender the owner
has written to minus 40. Safe mail scoring 50 or more goes to Spam. No lockout, no alert.

## 3b. Higher security review, destruction and IP block
Everything held or locked is reviewed. Confirmed when the engine verdict is fail or the owner pressed Report phish; then the
content is destroyed (subject, body, links, attachments, headers), a SHA-256 fingerprint and the check names are kept, and the
sender IP is blocked unless it is private or belongs to a shared provider. Later mail from a blocked IP scores 100. A suspicious
message is not confirmed and stays whole for the owner. An owner report on a message the engine passed is logged with `miss: true`.

## 4. Postman
From the owner's sent mail: most used greeting and sign-off; average sentence length and sentences per message (short writers
get short drafts); casual or formal (contractions and lower-case starts); exclamation habit; three-word phrases used twice or more;
and the direction he usually takes (agree, ask, decline, move to a call, delegate). From the incoming message: is it a meeting
ask, a document, a question, a deadline. Three drafts (say yes, ask a question, not now or move to a call), the owner's usual
direction first. Every suggestion, pick, edit and send is logged as feedback.

## 5. Sample results (data/sample-mail.json)
| Message | Phishing | Malware | Attack | Verdict |
|---|---|---|---|---|
| Known contact, site walk | 0 | 0 | 0 | clean |
| Known contact, PDF | 0 | 0 | 0 | clean |
| PayPal look-alike | 100 | 0 | 65 | fail, domain locked |
| CEO wire fraud from Gmail | 60 | 0 | 99 | fail, sender only |
| HTML dressed as PDF, locked zip | 5 | 100 | 55 | fail |
| Newsletter with short link | 10 | 0 | 4 | clean |
| Helpdesk look-alike with .exe | 100 | 75 | 100 | fail, critical |
| New supplier, macro quote | 5 | 45 | 33 | suspicious, held |
