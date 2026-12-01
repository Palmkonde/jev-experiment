# 06: Does intent search still hold on `jev-latest`?

Type: task
Status: open
Blocked by: 02

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

[What does Jev ask to judge whether a menu item goes with the basket?](02-goes-with-question.md) moves every Jev call to `jev-latest` (adjust point A8, `jev-1.13.0` today). The food type nouls and the relatedness question were tuned and tested on `jev-1.13.0`. What changes on `jev-latest`?

Find out, without keeping any code change:

- Which live tests in `intent-search/src/search.test.js` fail with `JEV_MODEL = 'jev-latest'`. Some assert that the request and response model equal `jev-1.13.0`. `jev-latest` answers as `jev-1.14.0`, so say which failures are only that.
- Whether the measured ranges in `intent-search/PIPELINE.md` (Known issues) still hold: food type nouls around the 0.5 cut, relatedness around the 0.8 gate.
- Which wording or cut would need re-tuning, if any.

The answer records the results and whether the model change goes into the spec as it stands.
