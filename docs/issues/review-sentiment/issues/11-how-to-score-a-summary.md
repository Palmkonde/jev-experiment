# 11: How do people score a review summary?

Type: research
Status: resolved
Blocked by: none

Map: [Reviews, sentiment analysis and a review summary](https://github.com/Palmkonde/jev-experiment/issues/2). Terms follow `intent-search/GLOSSARY.md`.

## Question

The person will read each **Review summary** and give it a score. What published methods say how a person should score a summary of many opinions, and what does each need?

Look at least at:

- The dimensions people score and how each is defined: faithfulness (every claim is in the source), coverage (the main points are in), fluency, and others (SummEval's coherence, consistency, fluency and relevance, and any rubric made for review or opinion summaries).
- The scale: 1 to 5 points, pairwise "which is better", best-worst, or counting unsupported claims and missed points. What each costs a rater, and what is known about how reliable each is.
- Practice that cuts bias: hiding which method wrote a summary, shuffling the order, a written guide with examples, and how many summaries one person can score before quality drops.
- One rater only: what agreement checks are possible (re-scoring a sample after some days, a second person on a subset), and what a score from one person can honestly claim.
- Automatic scores that could stand beside a human score (ROUGE, an NLI or LLM judge for faithfulness): whether they hold for Thai or for opinion summaries, and why not to rely on them alone.

The setup: 20 restaurants, at least 7 invented reviews each, about 6 small models, 2 no-model floors (a template and extractive sentences), 1 to 5 bullets per summary, one person scoring, no second rater by default.

Mark each finding *verified* (the owner's page was read), *partial* or *unverified*. Prefer first-party sources and papers. Save the findings as `research/reviews/review-summary-scoring.md`.

## Answer

Findings are in `research/reviews/review-summary-scoring.md` on branch `research/review-summary-scoring` (commit 25e3419, pushed, no PR, not merged).

- **No standard rubric for opinion summaries, and none in Thai.** Nearest: SummEval (news), SummEval-Op and OpinSummEval (reviews). All score 1 to 5 by people. Dimensions that repeat: faithfulness, coverage or relevance, sentiment consistency, fluency; SummEval-Op also has specificity.
- **Whole-summary 1 to 5 ratings agreed least** (alpha 0.41 to 0.49 in SummEval; kappa 0.15 to 0.26 in one opinion study). Counting did better: per-claim support (full / partial / no), atomic-unit coverage (alpha 0.76), best-worst scaling. This ranking is inferred from separate studies on other tasks; none compared them head to head on opinion summaries.
- **Bias practice:** hide the method, shuffle the order, show the source reviews, give a written guide with good and bad examples, run trial items first, group one restaurant's summaries together. No source gives a per-session limit.
- **One rater claims only "this person's reading of these summaries".** Checks: re-score a sample after some days; a second person on a subset. The one measured intra-rater figure (37% of repeated ratings differ) is for word-intensity ratings, not summaries.
- **Automatic scores sit beside the human score, never instead.** ROUGE correlates near zero or negatively with people on review summaries and needs a reference summary and a fixed Thai segmenter. NLI and LLM judges do better but are untested on Thai summaries; calibrate against human labels first.
- **The note's recommendation (the researcher's inference, not a source):** label each bullet supported / partly / not; tick planted main points built from the Answer key's aspect labels; one sentiment-consistency check; fluency as one coarse score; floors in every table; re-score a sample after at least a few days; automatic scores only as a checked second opinion. 160 summaries (8 per restaurant) is a lot for one person, so one restaurant per sitting.
- **Gaps:** no Thai evidence; no per-session limit; no intra-rater figure for support labels; deriving main points from the Answer key is an idea, not a published method; some papers read as abstracts only; no kappa thresholds cited.

