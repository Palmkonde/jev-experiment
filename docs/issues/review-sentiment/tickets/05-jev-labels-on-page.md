# 05: Jev labels on the page

Status: ready-for-agent
Blocked by: 02, 04
Type: AFK

Spec: [spec.md](../spec.md), section 5 and 7.2 to 7.4. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

Jev labels every review once, offline: one request per review with six choice questions (overall, and five aspects with “not mentioned”), text only, pinned to jev-1.14.0, whole set run 3 times. The first run's labels are saved and loaded into a label table. The reviews route returns the labels, and the review cards show the overall polarity chip, the aspect chips and the stars-and-text-disagree chip.

Fields whose top probability is under the cut (adjust point A21, start 0.6) are marked for the person; hand labels come in the hand-labels ticket.

## Acceptance criteria

- [ ] Labeller instructions copy the four labelling rules; the wording is frozen before the scored run and the question keys are the ones in the spec
- [ ] The job stops with an error and saves nothing partial if any call fails; the labels file carries a hash of the review texts
- [ ] Run 1's labels are saved for the page; runs 2 and 3 are saved with each run's macro-F1 for the report only
- [ ] A labels file that misses any review or any of the six fields makes the rebuild throw; with no labels file the page shows reviews with no chips
- [ ] Chips match spec 6 (sign plus word on every polarity chip, aspect chips only for mentioned aspects, the yellow disagreement chip rule)
- [ ] Vitest: label loading and its failures, the chip rules; the stale-hash test names the step to re-run
