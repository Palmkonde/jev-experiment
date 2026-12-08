# 01: Feasibility check and a first results page with BM25

**What to build:** Two things that must be known to work before anyone labels. First, a check that answers three questions: does BGE-M3 run on the developer's Mac; what does Jev do with a relatedness request near its 64k-token limit; does a name's relatedness change with the other names in its request, beyond run-to-run variation. Second, the thinnest complete path through the comparison: BM25 orders all 85 names with their tags for a few throwaway queries, the report builder scores them against throwaway answer keys, and the results show at `/bge-m3-vs-jev`.

See [the spec](../spec.md). Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] BGE-M3 embeds the 85 names and a query on this Mac; time, memory and disk size are recorded
- [ ] The near-limit Jev request's outcome is recorded, with real input tokens per relatedness question
- [ ] The neighbour check is recorded and says whether the combined arm can use saved scores
- [ ] The check uses queries that will not be base queries
- [ ] BM25 splits words with AttaCut and has a small self-check; the tokenizer server and search code are unchanged
- [ ] The report builder is tested through its inputs and outputs: R-precision and average precision with either names removed, tied scores averaged, a missing score throwing, a key with no must-show name refused
- [ ] `/bge-m3-vs-jev` shows both measures from saved data with no API key and no model loaded, and states the limits of the test
- [ ] The page gives no pass or fail
- [ ] The outdated BGE-M3 vs Jev flow chart in the research charts is deleted
- [ ] Search and restaurant page behave as before; existing tests pass
