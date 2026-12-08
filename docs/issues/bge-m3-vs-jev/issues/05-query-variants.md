# 05: Query variants and how far each arm drops

**What to build:** Four query variants for every base query (typo, English, romanized Thai, long chatty sentence), checked by the person, then run through the arms. The page shows how each arm copes with the same want typed differently.

See [the spec](../spec.md). Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 04.

**Status:** resolved

- [x] The agent drafts the 120 variants; the person confirms or fixes each one before any runs (stop and wait for this)
- [x] A variant of a negation query keeps the negation
- [x] Each variant shares its base query's answer key
- [x] Jev runs 5 times per variant, on the same version as the base queries or the difference is flagged
- [x] Quality per variant kind per arm, and the drop from base query
- [x] Intervals still resample base queries, not variants
- [x] The drop is tested in the report builder
- [x] The per-query view also opens each variant

## Comments

- The person confirmed the 120 variants as drafted before any arm ran on them.
