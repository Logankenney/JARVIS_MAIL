# Conflict check

Controlled document **JM-005** · Rev 0 · 2026-12-18 · Checked against the Jarvis repository (Mee Agents README and registry,
DataBase DATABASE.md, ML TRAINING_PROTOCOL.md, EMAIL.md, products README, Shadow Ai mail) and mentisveritas.com.

| No. | Conflict | Reading taken meanwhile | Who decides |
|---|---|---|---|
| C-01 | **Mee colour lane.** Every Mee agent needs an accent 40 degrees of hue from every other; no free lane is left | Postman takes postal red #ff5a36 (hue 11): 25 degrees from Rosie's rose and 28 from Jiro's gold. Told apart by his paperclip silhouette, which no other agent shares | **Logan** |
| C-02 | **Mee default style** is Japanese chibi with the Mee lab coat; Logan asked for "the old office talking paper clip" | His words for this agent win over the default style. Postman keeps the house rules that still apply: "Postman · AI agent" label, AI disclosure, no antenna, pause control, drafts only. He wears a postman's cap and satchel instead of the lab coat | **Logan** (confirm the coat exception) |
| C-03 | **Likeness of Microsoft's Office Assistant ("Clippit")** | Drawn new from the general idea of a talking paperclip: own wire shape, eyes, brows, cap, satchel and colour. No Microsoft art, name or animation used. Before Postman is a trademark or in paid ads, a human-authored master design is needed (Mee rule, README section 4) | Logan, then counsel |
| C-04 | **Name "Jarvis Mail" vs "Jarvis email"** (docs/EMAIL.md: Jarvis's own Gmail account with gated send) | Different things: EMAIL.md is Jarvis sending mail as itself; Jarvis Mail is Logan's inbox product. Jarvis Mail does not touch Jarvis's Gmail token or its action gate | None needed; noted |
| C-05 | **Shadow Ai mail** (`controller/shadowmail.py`, all Shadow messages through `cos_head`) | Jarvis Mail does not send for Shadow Ai or any Jarvis role. Its alerts reach Jarvis as records, not as messages | None needed; noted |
| C-06 | **Product naming.** Mentis Veritas products use "<Name> Ai" (Dogear Ai, Till Ai). Logan named this one "Jarvis Ai Mail" | Logan's name is used as given: public name "Jarvis Ai Mail", repository and app "Jarvis Mail" | Logan, if he wants it changed |
| C-07 | **Public repository vs product code** | Created as Logan asked. Licence is all rights reserved; no secrets, keys or real mail in git; demo data uses example domains only. Move to private when Logan says | Logan (when to move private) |
| C-08 | **DataBase classes.** Mail bodies are Logan's private data | Classed **restricted** (owner only, never issued); tokens and app passwords **secret** (named by size only). See docs/DATABASE.md. Jarvis receives the decision log and alerts, which hold no mail body | Registered in the Jarvis DataBase register by the Jarvis pull request |
| C-09 | **ML training on Logan's writing.** The owner_style dataset already exists in Jarvis (P74 item 10) | Postman learns locally in the product from the sent folder. A Jarvis-side dataset would join owner_style only through the Training Protocol gates (three Chiefs of Staff agree), never by copying mail into git | Logan and the Chiefs of Staff |
| C-10 | **Repository name has no space** | `JARVIS_MAIL`, created by Logan | None |
