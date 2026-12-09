# 03: Write the answer key and check it

Status: ready-for-human
Blocked by: 01
Type: HITL (you), with an agent building the sheet

Spec: [spec.md](../spec.md), section 3.3. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

The person writes the Answer key for all 155 reviews from stars and text only, blind to the planted case types, before any model sees the text. The agent writes the one-page labelling guide with the person, builds the labelling sheet and the check.

The key is also checked: a second person labels 40 reviews (every overall class and every planted case type present) and the agreement is saved, or, if nobody is free, the person relabels the same 40 after at least 3 days and the report says that this is the weaker self-consistency check. Later tickets that need the key wait for this ticket to close, so start the check early.

## Acceptance criteria

- [ ] The labelling guide is fixed before labelling starts: mixed needs one clearly positive and one clearly negative point; a plain okay is neutral; the text decides when stars disagree; sarcasm by what it means; an aspect is mentioned only when the text says something about it
- [ ] The sheet shows review id, stars and text, never the case type; it never overwrites a filled sheet; saved as CSV UTF-8; its check step validates the filled sheet and writes the key rows, adding the case type from the case file
- [ ] Key rows: overall polarity, one polarity for each of five aspects (or not mentioned), case type; one row per review
- [ ] Key tests: 155 rows; each aspect mentioned in at least 30 reviews with positive and negative at least 10 times each; overall about 45% positive, 25% negative, 15% neutral, 15% mixed (report the real split)
- [ ] 40-review check drawn by script; raw agreement and kappa per field with counts saved (or the self relabel, marked as weaker); the report notes that a score means “agrees with this person”
