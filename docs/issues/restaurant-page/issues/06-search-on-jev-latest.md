# 06: Does intent search still hold on `jev-latest`?

Type: task
Status: resolved
Blocked by: 02

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

[What does Jev ask to judge whether a menu item goes with the basket?](02-goes-with-question.md) moves every Jev call to `jev-latest` (adjust point A8, `jev-1.13.0` today). The food type nouls and the relatedness question were tuned and tested on `jev-1.13.0`. What changes on `jev-latest`?

Find out, without keeping any code change:

- Which live tests in `intent-search/src/search.test.js` fail with `JEV_MODEL = 'jev-latest'`. Some assert that the request and response model equal `jev-1.13.0`. `jev-latest` answers as `jev-1.14.0`, so say which failures are only that.
- Whether the measured ranges in `intent-search/PIPELINE.md` (Known issues) still hold: food type nouls around the 0.5 cut, relatedness around the 0.8 gate.
- Which wording or cut would need re-tuning, if any.

The answer records the results and whether the model change goes into the spec as it stands.

## Answer

Intent search holds on `jev-latest`. The model change goes into the spec as it stands: no wording or cut needs re-tuning. Measured on 2026-12-01, when `jev-latest` answered as `jev-1.14.0`.

### Live tests

`search.test.js`, 5 runs per model.

- `jev-1.13.0`: 69 of 69 pass in every run.
- `jev-latest`: the same 4 tests fail in every run, all only on the expected model name `jev-1.13.0`. One of the 4 is a canned response test.
- `jev-latest` with those expected names updated (request `jev-latest`, response `jev-1.14.0`): 69 of 69 pass in every run.

### Food type nouls and the 0.5 cut (A13)

Range over 5 runs, each noul asked about its own part of the split. Every part in PIPELINE.md's Known issues chose the same food types on both models.

| Noul | `jev-1.13.0` today | `jev-latest` |
|---|---|---|
| Lowest chosen on a planted case: ข้าวมันไก่ for "ข้าวไก่ทอด" | .53 to .60 | .60 to .64 |
| Highest not chosen, unwanted: ไก่ทอด for "พิซซ่ากับข้าวมันไก่" | .33 to .42 | .23 to .30 |
| Highest not chosen, wanted: ข้าวขาหมู for "ข้าวไก่ทอด" | .12 to .15 | .19 to .25 |
| Unwanted ไก่ทอด, เบอร์เกอร์/พิซซ่า, เครื่องดื่ม for "เครื่องดื่มไก่ทอดพิซซ่า" | .86 to .94 | .92 to .98 |
| Every food type for "อะไรก็ได้ที่" and "ข้าวอะไรก็ได้ที่" | .07 or less | .10 or less |

Both sides of the cut have more room on the planted cases than before. A parser request still uses 5,367 to 5,385 input tokens.

One noul moved toward the cut. For "ไม่เอาไก่ทอดข้าวผัดก็ได้", already a known miss that no test asserts, unwanted ข้าวมันไก่ rose from .21 to .32 on `jev-1.13.0` to .40 to .49 on `jev-latest`. In 30 more runs it ranged .35 to .52 and was over the cut once.

### Relatedness (A12)

The question names a 0.8 gate on relatedness. There is none: the 0.8 gate (A11) cuts match confidence, which is 0 or 1, so the model change does not touch it. Relatedness only orders menu items.

| Query | Measure, 12 drink names, 5 runs | `jev-1.13.0` | `jev-latest` |
|---|---|---|---|
| "เครื่องดื่มซ่าๆ" | the 3 fizzy drinks / the other 9 | .85 to .93 / .08 to .23 | .86 to .93 / .09 to .22 |
| "เครื่องดื่มที่ไม่ซ่า" | the other 9 / the 3 fizzy drinks | .78 to .89 / .15 to .18 | .78 to .90 / .17 to .30 |

The order the tests assert holds in both. The 12-name request uses the same 1,563 to 1,568 input tokens.

### Not checked

- The A2 wordings that PIPELINE.md records as failed were not re-measured.
- Only the queries in the tests and in PIPELINE.md were measured.

### For the implementation

- `JEV_MODEL` becomes `jev-latest`.
- The 4 tests expect `jev-latest` in the request. They should not pin the response's version, since the alias moves on its own.
- PIPELINE.md: the model name in charts 2 and 5 and in A8, and the ranges in Known issues.
- The alias can move again without a code change. Only the live tests would catch a regression.

