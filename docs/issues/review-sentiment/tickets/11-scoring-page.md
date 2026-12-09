# 11: Scoring page

Status: ready-for-agent
Blocked by: 09
Type: AFK

Spec: [spec.md](../spec.md), section 8.5, 7.4 and 7.5. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

The person can score summaries in the app. The scoring page shows one restaurant per sitting: its reviews and its summaries as letters, method names hidden, a fresh shuffle for each restaurant and the restaurant order shuffled too. For each bullet the person picks supported, partly supported or not supported; for each summary they tick each Main point and pick a fluency score (natural, odd, broken). Scores save through a local route into a scores file. After all scores are saved the report page reveals the method names and shows one table per method including both floors.

## Acceptance criteria

- [ ] Letters are re-drawn for each restaurant and the letter-to-method map is kept out of sight until all scores are saved
- [ ] Scores saved: bullet labels, Main point ticks, fluency, shuffle order, trial flags; the save route accepts local requests only
- [ ] Two trial restaurants can be scored first and flagged; trial scores are never reported
- [ ] A written scoring guide with one good and one bad example per label sits beside the page (the person writes the examples during the trial)
- [ ] Report page: per-method table with bullet labels, Main points present, fluency, bullet count and speed; both floors in every table; the one-person caveat is on the page
- [ ] Vitest: the shuffle (never the same letter order twice in a row), save-route validation, per-method tables from canned scores
