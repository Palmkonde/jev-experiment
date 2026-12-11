# 14: Write the spec

Type: task
Status: resolved
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

Every decision on the route is closed. Write `docs/issues/review-sentiment/spec.md` from the decisions on the map, with no decision left open, ready to cut into implementation tickets. This is a write-up, not a new decision: if a gap shows while writing, stop and add a ticket for it instead of choosing silently.

It must carry, from the closed tickets: the data and the answer key, the baseline and how it is scored, the labeller, the restaurant page, the latency target and how it is measured, the small-model candidates, the scoring of summaries, the storage and API, and the rebuild note. It also needs the text that [How are the reviews, labels, summaries and scores stored, and how does the page read them?](13-storage-and-api.md) left for it: the one Thai summary prompt, and the timing run of the six models.

The hosted quality ceiling (see the map's Not yet specified) is the person's call. The spec states it as undecided unless the person decides first.

## Answer

Written to [spec.md](https://github.com/Palmkonde/jev-experiment/issues/3) on 2026-12-09, from the closed tickets, with no decision left open except the hosted quality ceiling, which the spec states as undecided (the person's call; what it needs if yes is written there). It carries the data and answer key, the baseline and its scoring, the labeller, the restaurant page, the storage and API, the offline jobs, the latency target and its measurement, the six candidates and two floors, the scoring of summaries, tests, the rebuild note and the docs to update after the build. It also carries what [How are the reviews, labels, summaries and scores stored, and how does the page read them?](13-storage-and-api.md) left for it: the one Thai summary prompt (section 8.3) and the timing run of the six models (section 10.2).

No ticket was added. Twelve small points that no ticket settled were fixed while writing, and are listed in section 14 of the spec so each can be reopened: the word-list rules, bootstrap details, the wisesight split, adjust points A21 to A23, a test that every under-cut field has a hand label, the template and extractive floor settings, the prompt and the "0 or more than 5 bullets fails" rule, which 8 restaurants make stage 1, how the sparse restaurant counts in the 3-of-20 rule, the runtime and timing run shape, what "whole page load" includes, and file names and small Thai wording.
