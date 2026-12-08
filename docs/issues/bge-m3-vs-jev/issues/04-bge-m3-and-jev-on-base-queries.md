# 04: BGE-M3 and Jev on the base queries

**What to build:** BM25, BGE-M3 and Jev order all 85 names for the 30 base queries, and the page shows how they compare in quality, overall and query by query.

See [the spec](../spec.md). Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 01, 03.

**Status:** ready-for-agent

- [ ] Every arm gets the whole query as typed and the same name-with-tags text; BGE-M3 uses dense vectors and cosine similarity
- [ ] Jev is asked the product's relatedness question, 5 runs per query, and the version it answered as is recorded; a version change is flagged
- [ ] Raw scores are saved; an interrupted run resumes without repeating finished calls; a failed or incomplete answer is never scored as zero
- [ ] R-precision and average precision per arm, with Jev's mean and min–max across runs
- [ ] Jev minus BGE-M3 with a 95% bootstrap interval over base queries and a reference line at −0.05; each arm's difference from BM25
- [ ] Quality per query type; negation is shown on its own and left out of the overall numbers
- [ ] A view per query shows each arm's top names marked against the answer key
- [ ] The bootstrap with a fixed seed and the negation exclusion are tested in the report builder
- [ ] Real token use and spend are reported
- [ ] The page states which base queries Claude suggested (see the spec's further notes)
