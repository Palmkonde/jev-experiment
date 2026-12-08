# 03: Write the 30 base queries and their answer keys

**What to build:** A marking sheet over the 85 names, then the person's 30 new base queries and answer keys. The agent builds the sheet. The person writes the queries and marks it. No arm may be run on these queries first, and neither Jev nor another model writes any key.

See [the spec](../spec.md). Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 01.

**Status:** resolved

- [x] The sheet lists the 85 names with their tags; only must-show and either names are marked, the rest are must hide
- [x] 5 base queries each: a food by name, an ingredient, a taste or temperature or cooking method, a category, a situation, negation
- [x] None repeats an earlier planted case or a query used in 01
- [x] Every key has at least one must-show name
- [x] The queries and keys are saved with the app, not under `docs/issues/`
- [x] They are committed before any arm runs on them

## Comments

The keys are in `intent-search/bge-m3-vs-jev/base-queries.json`, built from `base-queries.csv` by `sheet.js check`. The person wrote every mark; the agent cleared marks in one column only where the person asked. Claude suggested 10 of the 30 queries, all 5 negation ones included (see the spec's further notes).
