# 06: The combined arm, BGE-M3 top 20 then Jev

**What to build:** A fourth arm on the page: BGE-M3 picks the top 20 names, Jev's relatedness orders them, and the rest follow in BGE-M3's order. It appears in quality and in menu growth.

See [the spec](../spec.md). Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 02, 04.

**Status:** resolved

- [x] Uses saved scores if 01 showed a name's relatedness does not depend on its neighbours; otherwise makes its own Jev calls
- [x] Appears in every quality view, for base queries and for any query variants already run, including ones run after this ticket
- [x] Latency and cost at 85, 1,000 and 10,000 names are measured, not added up from the other arms
- [x] The combined ordering is tested in the report builder

## Comments

- Quality comes from saved scores: ticket 01 found no neighbour effect it could detect. No new quality calls.
- Latency and cost were measured with `node bge-m3-vs-jev/jev-growth.js combined`: 60 searches, all complete, `jev-1.14.0`, about $0.007.
