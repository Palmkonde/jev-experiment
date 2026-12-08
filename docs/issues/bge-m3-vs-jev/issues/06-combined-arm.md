# 06: The combined arm, BGE-M3 top 20 then Jev

**What to build:** A fourth arm on the page: BGE-M3 picks the top 20 names, Jev's relatedness orders them, and the rest follow in BGE-M3's order. It appears in quality and in menu growth.

See [the spec](../spec.md). Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 02, 04.

**Status:** ready-for-agent

- [ ] Uses saved scores if 01 showed a name's relatedness does not depend on its neighbours; otherwise makes its own Jev calls
- [ ] Appears in every quality view, for base queries and for any query variants already run, including ones run after this ticket
- [ ] Latency and cost at 85, 1,000 and 10,000 names are measured, not added up from the other arms
- [ ] The combined ordering is tested in the report builder
