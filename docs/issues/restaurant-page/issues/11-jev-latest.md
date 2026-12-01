# 11: Move every Jev call to `jev-latest`

Status: resolved

Spec: [Restaurant page](../spec.md). Terms follow `intent-search/GLOSSARY.md`.

**What to build:** a search with the Jev parser works as it does today, with both the parser calls and the relatedness call on `jev-latest`. No wording or cut changes. The spec's "Model" section and its Further Notes on `jev-latest` hold the measurements.

**Blocked by:** None (can start immediately).

- [x] Every Jev call sends model `jev-latest` (A8).
- [x] The 4 tests that fail on `jev-latest` expect it in the request and do not pin the response's version.
- [x] All tests pass, including the live Jev cases with the key exported.
- [x] `PIPELINE.md`: the model name in charts 2 and 5 and in A8, with the note that the alias moves on its own and only the live tests catch a regression.
- [x] `PIPELINE.md` Known issues: the `jev-latest` ranges and the known miss from the spec are added, and each older range says which model it was measured on.

## Answer

Done in 07e5354.
