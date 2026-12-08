# 02: Menu growth and tag suggestion on the results page

**What to build:** The two comparisons that need no answer keys. The page shows latency and cost for BM25, BGE-M3 and Jev as the menu grows from 85 to 1,000 and 10,000 names, using generated names. It also shows which of BGE-M3 and Jev suggests tags better, against the kept tags that already exist.

See [the spec](../spec.md). Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] p50 and p95 per arm at each size, from 20 searches measured on this Mac, with a reference line at 1 second and a note that this p95 is rough
- [ ] Cost per 1,000 searches per arm at each size, from real token use
- [ ] BGE-M3's one-off embedding time per size, memory and disk size are shown
- [ ] A Jev search over the request limit is split into parallel requests, timed until the last answers
- [ ] Rate-limit errors are shown as results
- [ ] The page says quality at 1,000 and 10,000 names was not measured
- [ ] Tag suggestion covers 85 names by the starter tags, with pooled R-precision computed as in the earlier tag suggestion result
- [ ] Jev's stored tag probabilities are reused; BGE-M3 gets each tag with its tag meaning, and the name only
- [ ] "The name contains the tag word" is shown as the floor
- [ ] Pooled R-precision is tested in the report builder
