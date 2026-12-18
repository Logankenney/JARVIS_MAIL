# ML learning instructions

Controlled document **JM-009** · Rev 0 · 2026-12-18 · Follows the Jarvis Training Protocol (docs/ml/TRAINING_PROTOCOL.md,
PROCEDURES P82): capture, understand, register, agree, dataset, train, file, use, watch, correct.

## 1. Datasets this product adds

| Dataset (proposed `ml.datasets` key) | One row per | Fields | Class |
|---|---|---|---|
| `jarvis_mail_verdicts` | Quarantine verdict from the runtime log | engine version, the three scores, signal ids with points, verdict, and the owner's later action (release, lock out, none) | internal. **No addresses, subjects or bodies**: signal ids only |
| `jarvis_mail_postman` | Postman suggestion with its outcome | draft intent, was it picked, was it edited before sending, the style profile fields used | internal. No mail text |
| `jarvis_mail` (documents) | Section of each controlled document in docs/ | document no., rev, section, text | internal |
| `jarvis_mail_chat` | Chat input or output that built the product | role (Logan or Claude), time, text verbatim | internal (docs/ml/chat-record.jsonl) |

Logan's writing style itself is already Jarvis's `owner_style` dataset. Postman's own learning stays on the device; it is not
copied into git.

## 2. Labels: where truth comes from

| Model | Label | Source |
|---|---|---|
| Quarantine re-scorer | "was really hostile" | Owner locks out = hostile; owner releases = not hostile; no action after 7 days on a clean message = not hostile |
| Postman ranker | "right draft" | Picked and sent unedited = strong yes; picked and edited = weak yes; not picked = no |

## 3. Training cycle

1. **Capture.** The runtime log records every verdict, release, lockout, suggestion and send with its basis (automatic).
2. **Understand.** A new signal or rule is written in LOGIC_BASIS.md with its intent before it is used.
3. **Register.** A rule change Logan asks for goes in the Jarvis lessons learned register (`tools/lessons.py --add`).
4. **Agree.** The three Chiefs of Staff agree it before it reaches a plan prompt or dataset.
5. **Dataset.** Jarvis pulls `/api/doclog`, keeps only the fields in section 1, scrubs ids and keys, and writes the JSONL.
6. **Train** nightly. Proposed models: a logistic-regression re-scorer over signal ids (explainable weights), and a ranker for
   Postman drafts. Gate: each must beat its baseline on held-out data (re-scorer: the Rev 0 rules; ranker: "owner's usual
   direction first"). A model that does not beat its baseline is not used.
7. **File.** Each trained model is filed as `JRV-DOCCTL-ML-<YYYYMMDD>-<NN>` with rows, metrics and what changed.
8. **Use.** A trained re-scorer may only **raise** a score in Rev 1. Lowering a score (letting more mail through) needs Logan's
   approval per change, because a miss is costlier than a false alarm.
9. **Watch.** Weekly: false locks (owner released a failed message), misses (owner locked a clean one), draft pick rate.
10. **Correct.** Roll back with `ml --rollback`; a rule that no longer holds is closed, never deleted.

## 4. Lessons captured from this build (pending registration and agreement)

| Proposed id | Logan's words | Rule | Intent |
|---|---|---|---|
| product-jm-001 | "make every part of it easy simple and robust" | Prefer no dependency over a dependency, one codebase over several, and plain rules that explain themselves | Covers Jarvis Mail design choices; does not forbid a dependency that removes more risk than it adds |
| product-jm-002 | "if it fails it gets locked out from the system and a new security notification is created and sent" | A failed message is locked out at once and an alert is made and sent; no failed message waits for a person | Covers the quarantine outcome; release from lockout stays the owner's own action |
| mee-postman-001 | "make the mee suggest responses that are learned from my outputs, the way i talk and the direction i am trying to convey" | Postman drafts from Logan's own sent mail and leads with his usual direction; he never sends | Covers every Postman surface |
| mee-postman-002 | "create a mee that looks like the old office talking paper clip" | Postman is an original talking paperclip; no copied art | Covers Postman's look only |
