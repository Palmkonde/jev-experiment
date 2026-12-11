# 09: What does "really small model" mean, and which candidates are tried?

Type: grilling
Status: resolved
Blocked by: 06

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

Fix what "really small" means and shortlist what is tried for the **Review summary**, once [What does the 500 ms p95 measure, and where is the summary written?](06-latency-target.md) is decided.

- The limit: parameters (total or effective), memory, cost, or "runs on our own machine"; a model that only labels, such as OpenThai-SystemOne, does not write text.
- The shortlist from `research/reviews/small-model-review-summary.md` section 3 (OpenThai 2.1 Bolt E4B, SEA-LION v5 E4B and E2B, Typhoon 2.5 4B, Qwen3.5-4B) and any change since 2026-12-08.
- The no-model options kept as the floor: a template built from the aspect counts, and extractive sentences.
- How a summary is judged: a person checks that every claim is in the reviews and that no main complaint is missing.

## Input from the supervisor

From [Ask the supervisor](07-ask-supervisor.md), answered 2026-12-09: the limit is "fast, cost efficient somehow", with no size or memory number; hardware and budget are not fixed ("an idea to present"); OpenThai is an example and the person wants to compare many models; review text may go to a hosted API for this mock-up; the summary is 1 to 5 bullet points; the person checks the summaries.

## Answer

Settled with the person on 2026-12-09.

**The limit.** "Really small" means a model that runs on this Mac (Apple M2, 16 GB) at 4-bit: about 8B total parameters or fewer, with a file of about 6 GB or less (Q4_K_M). The supervisor gave no number ([Ask the supervisor](07-ask-supervisor.md)), so this is the person's working definition. Cost is reported as input and output tokens per summary; a local run costs 0 THB, and a hosted run (if one is added) is also reported in THB from its list price. A model that only labels, such as OpenThai-SystemOne, is out because it writes no text. A model that does not fit or does not run on this Mac is reported as "did not fit", not dropped silently.

**The shortlist (six models).**

- OpenThai 2.1 Bolt E4B (Q4_K_M, 5.3 GB)
- Nemotron-SEA-LION-v5-E4B
- Gemma-SEA-LION-v5-E2B (Q4, 3.4 GB)
- Typhoon 2.5 4B
- Qwen3.5-4B
- Chinda 4B (OpenThai, 2.5 GB, older; added because the supervisor wants many models compared)

Left out: Gemma 4 and Nemotron base models (the untuned versions of ones listed), the mT5 summarisers (news data, no licence tag). The model lists were last read on 2026-12-08; the build re-reads them first and swaps a model only if it was replaced.

**The floors (no model).** A template built from the aspect counts, and extractive sentences (PyThaiNLP `summarize`). Both are shown beside every model summary on the report page. A model is worth using only if it reads better than the floors without adding claims that are not in the reviews.

**One prompt for every model.** One fixed Thai prompt. The input is the restaurant's review texts only (no stars, labels or counts; only the template uses the counts). The output is 1 to 5 bullets. Thinking is off (SEA-LION v5 turns it on by default; Bolt needs `--reasoning off`). Temperature 0, so a re-run gives the same summary. The prompt text is written in the spec.

**How a summary is judged.** The person scores every summary. This replaces the earlier plan of two counts only. The rubric, scale and procedure wait for the research note [How do people score a review summary?](11-how-to-score-a-summary.md) and are decided in [How does the person check and score the summaries?](12-checking-summaries.md). The bullet count (1 to 5) and whether the Thai reads naturally are recorded too.

**Not decided.** Whether one larger hosted model (the suggestion was OpenThai 2.0 27B on the iApp API) joins the report page as a labelled "not small" quality ceiling. The person will think about it later; it stays in the map's Not yet specified.
