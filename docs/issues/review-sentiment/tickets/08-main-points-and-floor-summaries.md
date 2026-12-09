# 08: Main points and the two floor summaries

Status: ready-for-agent
Blocked by: 03, 07
Type: AFK

Spec: [spec.md](../spec.md), section 8.1, 8.4 and 9.1. Map: [map](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## What to build

The summary report page starts to exist. A script derives each restaurant's Main points from the Answer key (an aspect with 3 or more mentions; the polarity two thirds share, otherwise “opinions split”) and freezes the list. The two no-model floors are written for all 20 restaurants: the template built from the labels the page would show (Jev's or the hand label, never the key) and the extractive one from PyThaiNLP. The page shows the reviews and the two floor summaries side by side.

## Acceptance criteria

- [ ] Main points file carries a hash of the review texts and the key; the method is noted on the report as the researcher's idea, not a published one
- [ ] Template wording and rules as in spec 8.1: at most 5 bullets, ordered by mention count, the fixed Thai phrases, the single fallback bullet
- [ ] Extractive floor: 3 sentences per restaurant, run through its own uv project; no Python runs at page view; the build fails loudly if its output is stale
- [ ] Vitest: main-point derivation on a small canned key (threshold, two thirds, split), template wording
- [ ] The summary report page route exists and shows the 20 restaurants with their floor summaries
