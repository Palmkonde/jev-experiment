# 15: Publish the chosen summaries

Status: ready-for-agent
Blocked by: 13, 14
Type: AFK

Spec: [spec.md](../spec.md), section 8.5 and 7.2. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

The chooser's final rules run over all scored summaries and write the surviving summaries of the chosen method into the seed. A restaurant under 5 reviews gets none; a summary with a not-supported bullet, broken fluency, or 0 or more than 5 bullets is hidden, with no fallback. If more than 3 of the 20 scored summaries fail (the sparse restaurant's scored summary counts among the 20), the method is rejected and the page shows no summaries. After a restart the restaurant pages show the chosen summaries.

## Acceptance criteria

- [ ] The final rules are applied by the chooser, never by the page; tested on canned scores for each rule and the 3-of-20 rejection
- [ ] The seed file is written and loaded; every summary the page shows was scored
- [ ] Demo: restaurants with a summary, the sparse restaurant with the “too few” note, and (if any fail) one with no box
- [ ] The rebuild note in spec section 12 is checked against what the chain actually needs
