# 04: Baseline floors and scoring

Status: ready-for-agent
Blocked by: 03
Type: AFK

Spec: [spec.md](../spec.md), section 4.1, 4.3, 4.4 and 7.5. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

The three floor methods (majority class, stars only, Thai word list with negation rules) run on all 155 reviews and are scored against the Answer key, and the first report page shows the result. The scoring code is general: later tickets feed it Jev's labels.

It scores per class over the whole set, macro-F1 with a 95% paired-bootstrap interval, aspect mention scored apart from polarity, counts beside every number, planted cases in their own table, and the rule for when a method beats the strongest floor.

## Acceptance criteria

- [ ] Word list and window rules written from the labelling guide and frozen before the first scored run; never tuned against the key
- [ ] Tables: 4 overall polarities, one table per aspect plus a pooled one, mention F1 apart from polarity, classes under about 10 reviews noted, planted cases one by one
- [ ] Macro-F1 (plain mean of per-class F1) with a 2,000-draw bootstrap over reviews, seed 1; the “beaten” rule from spec 4.4 (interval of the difference above zero and no class clearly worse on recall)
- [ ] Vitest on a small canned key: known F1, the bootstrap is repeatable, the beaten rule fires and does not fire in constructed cases
- [ ] The labels report page shows the three floors; the page says every score means “agrees with this person”
