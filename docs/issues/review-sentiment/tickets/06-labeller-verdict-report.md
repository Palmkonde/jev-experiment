# 06: Labeller verdict on the report page

Status: ready-for-agent
Blocked by: 04, 05
Type: AFK

Spec: [spec.md](../spec.md), section 4.2, 4.4, 4.5 and 5. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

The labels report page says whether Jev beats the baseline. It scores Jev's top label for every review against the Answer key with the scoring from the baseline ticket, shows each of the 3 runs' macro-F1 and the spread, lists the planted cases, and lists the fields under the cut with Jev's top label and probability. It shows the key-check numbers and runs Wisesight as a sanity check for overall polarity.

If the baseline is not beaten the page says so plainly; Jev's labels still show on the restaurant page and the labeller is not swapped.

## Acceptance criteria

- [ ] Jev scored with the same tables and rule as the floors; the cut does not change the test
- [ ] Wisesight: Hub test split, “question” dropped, three classes, floors (majority, word list) and Jev on the same choice; labelled a sanity check, not a gate, with the neutral-definition caveat
- [ ] Run spread shown; the 3 runs and the pinned version are named on the page
- [ ] Key-check agreement and kappa shown, or a note that the check was the weaker self relabel
- [ ] A “baseline not beaten” notice appears when the rule says so; verified with a canned case
- [ ] Optional compared models (a general LLM, OpenThai-SystemOne, WangchanBERTa) are added only if cheap; their absence is stated on the page
