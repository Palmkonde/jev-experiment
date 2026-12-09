# 12: Score stage 1 and choose the method

Status: ready-for-human
Blocked by: 10, 11
Type: HITL (you), with an agent building the chooser

Spec: [spec.md](../spec.md), section 8.5. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

The person scores all eight methods on eight restaurants (64 summaries): the six pattern restaurants and two pattern-free ones picked by script so all seven planted case types appear. The two pattern-free ones are the trial restaurants. A friend who reads Thai may score the same random 20% for an agreement figure; nothing waits for it.

The agent builds the chooser, which applies the stage-1 rules: a method with more than 1 unsupported bullet is out; most Main points present wins; a gap under 2 is a tie, broken by fluency and then the faster p95 from the timing run; if no model beats the better floor the report says so.

## Acceptance criteria

- [ ] The 8 restaurants are chosen by the script rule and listed; trial scores are thrown away and the trial restaurants are re-scored under the final guide
- [ ] All 64 summaries are scored; the report page reveals names after saving
- [ ] The chooser is tested on canned scores for each rule, including the tie and the no-model-wins cases
- [ ] The chosen method (or “no model beat the floors”) is shown on the report page
- [ ] Optional: friend check results (percent agreement on bullet labels and Main point ticks) or a line saying it was not run
