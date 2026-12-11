# How JEV is commonly used right now

Date: 2026-11-09

## TL;DR

- **What JEV gets used for:** the same few jobs keep coming up. Classification and routing (`choice`), yes/no screening and guardrails (`noul`), and rubric scoring or ranking (`score`). The model answers in about 100 ms and costs a fraction of a cent, so code can act on the answer straight away. Cost and latency are the main reasons customers give for replacing a cheap LLM with JEV, at similar accuracy. Sardine is the exception: it reports higher recall than Claude Sonnet, but from one incident with 29 transactions ([Jack & Jill case study](https://typesafe.ai/blog/jack-jill-jev-case-study); [MotherDuck](https://motherduck.com/blog/motherduck-supports-jev/); [Sardine](https://www.sardine.ai/blog/typesafe-ai-jev-fraud-detection)).
- **Named production users are few.** Three companies have published numbers. Jack & Jill (candidate screening) and MotherDuck (a `prompt_jev()` SQL function) are using JEV; Sardine (fraud scoring and KYB checks) is testing it and has shipped it as a node in its workflow builder. All three have a commercial tie to TypeSafe. TypeSafe also says "a third of the Fortune 500 are getting their Jev on", but names none of them ([Series A post](https://typesafe.ai/blog/series-ai)).
- **The broadest adoption signal comes from a distribution partner, Vercel's AI Gateway.** In its first 14 days, JEV reached 35.3% of paid teams, the fastest adoption the gateway has recorded, while taking 0.27% of spend over that window. Across September it got the most requests of any model, but only 1% of tokens and 0.15% of spend ([Vercel, Oct 2026 index](https://vercel.com/blog/ai-gateway-production-index-october-2026)). Usage was free on the gateway until Sep 25, which inflates these numbers ([Vercel Developers on X](https://x.com/vercel_dev/status/2101116818463281579); this X post was seen in search results only, not fetched).
- **Framework support is broad, and most of it is first-party to the frameworks.** Vercel AI SDK, LangChain (JS and Python), Pydantic AI, DSPy, Haystack, LiteLLM, Effect, TanStack AI, OpenClaw, Arize OpenInference and MLflow all ship JEV support in their own repos. TypeSafe ships an n8n node. No LlamaIndex or Zapier integration was found.
- **Hobbyist use clusters around coding-agent harnesses.** People use JEV for model routing, context compaction, skill selection and auto-approving tool calls in Claude Code, Codex, Pi and similar agents. That runs against TypeSafe's own coding-agents page, which says JEV "is **not** a drop-in replacement" for the LLM inside these tools ([docs](https://docs.typesafe.ai/introduction/coding-agents.md)). Other clusters: browser and voice agents, game bots, email triage, and semantic linting in CI.
- **The common shape is "code owns control flow, JEV makes the narrow call".** Usually that means one request with many questions, a probability threshold or confidence threshold in code, and an LLM or human for the unsure cases. JEV mostly sits next to an LLM: it screens before an LLM, picks which LLM to call, or guards an LLM's input and output. Very few deployments use it on its own.
- **`box` is not a text-extraction tool.** It finds a bounding box in an image, and it exists only on `jev-1.14.0` ([Box](https://docs.typesafe.ai/primitives/box.md)). Very little real-world use of it was found. For text "extraction", TypeSafe's docs have code find candidate values and JEV pick one with `choice`, or have JEV check fields that another model already extracted.
- **Many of the most-starred "Jev" repos don't call JEV.** They are open-weight look-alikes that copy JEV's API: Laya (35k stars), Kev, Ollaya, Von and others. Some integrations, such as OpenClaw and Haystack's tests, can already point at these local servers. Treat the API shape as spreading faster than the hosted model itself.

---

## 1. What TypeSafe itself showcases (vendor-published)

### 1.1 Use-case map and task categories

TypeSafe's [Example use cases](https://docs.typesafe.ai/concepts/use-case-map.md) page lists five headline categories:

- AI automation software
- real-time applications ("150ms")
- "AI Map Reduce over Big Data"
- "Universal Verification" of other AIs' outputs
- "Harness Engineering": model routing, context retrieval and guardrails

It then lists 19 areas: some are industries, others are general uses. They include search and retrieval, model routing, LLM guardrails, semantic code linting, recruiting, customer support, insurance claims, financial crime, moderation and gaming. Its "decision shape" table has ten entries: classification, detection, scoring, routing, search, retrieval, ranking, verification, ML feature extraction and structured data extraction.

### 1.2 Cookbooks and demos

The [docs index](https://docs.typesafe.ai/llms.txt) lists 26 cookbooks and 2 demos. Grouped by job:

| Job | Cookbooks / demos | Main question types |
|---|---|---|
| Guarding or checking an LLM | [Guardrails for LLMs](https://docs.typesafe.ai/cookbooks/llm_guardrails.md), [Citation check](https://docs.typesafe.ai/cookbooks/citation_check.md), [Verify LLM answers](https://docs.typesafe.ai/cookbooks/verify_llm_outputs.md), [SDE cascade](https://docs.typesafe.ai/cookbooks/sde_cascade.md) | `noul`, `choice` |
| RAG and search | [Classifying RAG passages](https://docs.typesafe.ai/cookbooks/classifying_rag_passages.md), [Re-ranking](https://docs.typesafe.ai/cookbooks/rerank_typesafe.md), [Line-by-line search](https://docs.typesafe.ai/cookbooks/semantic_find.md), [Airbnb search in Sheets](https://docs.typesafe.ai/demos/airbnb-listing-search.md) | `score`, `choice` |
| Agents | [Function calling](https://docs.typesafe.ai/cookbooks/function_calling.md), [Skill suggestion](https://docs.typesafe.ai/cookbooks/skill_suggestion.md), [Simple memory](https://docs.typesafe.ai/cookbooks/basic_memory.md), [Smart home](https://docs.typesafe.ai/demos/smart-home.md) | `choice`, `noul` |
| Classification | [Hierarchical](https://docs.typesafe.ai/cookbooks/hierarchical_classification.md), [Using confidence (SEC filings)](https://docs.typesafe.ai/cookbooks/classification_using_confidence.md), [Structure recovery](https://docs.typesafe.ai/cookbooks/autoformat.md) | `choice` |
| Moderation | [Twitch chat filter](https://docs.typesafe.ai/cookbooks/twitch_chat_filter.md), [Self-consistency on moderation](https://docs.typesafe.ai/cookbooks/consistency_choice_cookbook.md) | `choice`, `noul` |
| Extraction (text) | [Date extraction](https://docs.typesafe.ai/cookbooks/date_extraction_cookbook.md), [Pre-parsed value extraction](https://docs.typesafe.ai/cookbooks/pre_parsed_value_extraction_cookbook.md), [Shopping cart](https://docs.typesafe.ai/cookbooks/cart_from_primitives.md) | `choice` over candidates, code normalises |
| Images (`box`) | [Scanned vaccination record](https://docs.typesafe.ai/cookbooks/reading_scanned_documents.md), [OCR bounding boxes](https://docs.typesafe.ai/cookbooks/ocr_confidence_bounding_boxes.md), [Feeder-cam log](https://docs.typesafe.ai/cookbooks/feeder_watch.md) | `box` + `noul` |
| Data / ML | [Entity alignment](https://docs.typesafe.ai/cookbooks/entity_alignment.md), [Autoresearch features → CatBoost](https://docs.typesafe.ai/cookbooks/autoresearch_feature_discovery.md), [Parallel questions (GDPR)](https://docs.typesafe.ai/cookbooks/parallel_questions.md) | `score`, `noul` |
| Real-time UI | [Intelliprompter](https://docs.typesafe.ai/cookbooks/intelliprompter.md) | `score` |

The [Patterns](https://docs.typesafe.ai/patterns.md) page names the integration shapes TypeSafe recommends:

- **speculative fan-out:** ask every question you might need in one call
- **Noul screen first:** ask a cheap yes/no question before any expensive step
- **companion Noul:** ask "does any option fit?" next to a `choice`
- **routing by confidence or by probability**
- **composite scoring:** combine several atomic scores in code

### 1.3 Evals and pricing signals

- [evals.typesafe.ai](https://evals.typesafe.ai/) uses four workflows: security-alert triage, agent-trace review, invoice approval, and customer-service next action. The code is in [WorkflowEvals](https://github.com/typesafe-ai/WorkflowEvals).
- Pricing is $0.042 per million input tokens, and output is free ([Models](https://docs.typesafe.ai/models.md)). Billing on input only favours many questions over one shared state. The [enterprise page](https://typesafe.ai/enterprise) pitches "classify, score, and route" and "Replace your expensive LLMs". It offers SOC 2 Type II, zero data retention (ZDR) and higher rate limits.

### 1.4 Case studies (customer-reported, published with TypeSafe)

| Company | Task | Reported result | Tier |
|---|---|---|---|
| Jack & Jill (talent marketplace) | First-pass scoring of about 6,000 candidates per role, replacing Gemini 3.1 Flash Lite at 100% of calls. JEV has since expanded to "more than 15 workflows": sign-up job matching, profile checks, CV editor, company classification | 88% lower cost ($0.755 → $0.092 per 1,000 candidates). Median time 20.3 s → 10.3 s. Share of "winners" (candidates a hiring manager later asked to meet) kept on the shortlist: 93.9% → 94.6%, not statistically significant. $500K/yr projected savings ($265K at current volume) | Vendor blog, quoting the CEO's [LinkedIn post](https://www.linkedin.com/posts/matthew-wilson-671a757a_we-saved-half-a-million-dollars-last-week-share-7511029721392951298-0PzV/) ([case study](https://typesafe.ai/blog/jack-jill-jev-case-study)) |
| MotherDuck (cloud DuckDB) | `prompt_jev()` SQL scalar function for text classification over tables. Supports `noul`, `choice`, `multiple_choice`, `score`, `box`, and 32-row batching | AG News, 100k rows: 89% accuracy in 40 s for $0.50. The best LLM in the test (88%) took 32 min and cost $37.58 | Partner sells the feature ([blog](https://motherduck.com/blog/motherduck-supports-jev/), [docs](https://motherduck.com/docs/sql-reference/motherduck-sql-reference/ai-functions/prompt-jev/)) |
| Sardine (fraud / compliance) | (1) One `score` question rating fraud-ring risk per transaction. (2) A three-way `choice` on whether a name and email belong to the same person, used as an ML feature. (3) A JEV node in Sardine Flow that turns KYB findings into structured answers | Fraud ring: 27/29 caught, vs 26 for rules and 18 for Claude Sonnet. About 100 ms per call; the LLM run cost about 25× more. One live incident only. A Fortune 500 design partner and a digital bank are "planned" | Partner, tested with TypeSafe's guidance ([blog](https://www.sardine.ai/blog/typesafe-ai-jev-fraud-detection)) |

The case study does not say which question type Jack & Jill uses.

## 2. Third-party usage

### 2.1 Framework and platform integrations

Each row below was checked in the upstream repo. Monthly downloads come from the npm API, 2026-10-09 to 2026-11-07. These counts include CI and mirror traffic, so treat them as relative, not as user counts.

| Integration | Where it lives | What it exposes | npm/month |
|---|---|---|---|
| Vercel AI SDK `@ai-sdk/typesafe-ai` | [vercel/ai `packages/typesafe-ai`](https://github.com/vercel/ai/tree/main/packages/typesafe-ai) | `experimental_decide()` with choice / score / boolean questions | 1,640,788 |
| Effect `@effect/ai-typesafe` | [Effect-TS/effect `packages/ai/typesafe`](https://github.com/Effect-TS/effect/tree/main/packages/ai/typesafe) | "DecisionModel" provider | 148,187 |
| LangChain.js `@langchain/typesafe` | [langchainjs `libs/providers/langchain-typesafe`](https://github.com/langchain-ai/langchainjs/tree/main/libs/providers/langchain-typesafe) | `TypeSafeClassifier`, plus agent middleware: `modelRouterMiddleware` (a `choice` picks the LLM) and `autoModeMiddleware` (a `noul` blocks risky tool calls) | 114,397 |
| TanStack AI `@tanstack/ai-typesafe` | [TanStack/ai](https://github.com/TanStack/ai/tree/main/packages/ai-typesafe) | adapter | 24,957 |
| OpenClaw `@openclaw/typesafe` | [openclaw `extensions/typesafe`](https://github.com/openclaw/openclaw/tree/main/extensions/typesafe) | `decision_evaluate` agent tool. Can also target a local "Kev" server. The packaged plugin release is still pending | 9,142 |
| Arize OpenInference | [openinference `js/packages/openinference-instrumentation-typesafe`](https://github.com/Arize-ai/openinference/tree/main/js/packages/openinference-instrumentation-typesafe) | tracing | 562 |
| TypeSafe n8n node | [typesafe-ai/n8n-nodes-typesafe-ai](https://github.com/typesafe-ai/n8n-nodes-typesafe-ai) | "Evaluate" and "Route" operations | 2,150 |
| Pydantic AI | [pydantic-ai `docs/models/typesafe.md`](https://github.com/pydantic/pydantic-ai/blob/main/docs/models/typesafe.md) | `TypeSafeModel` as a "decision model" for routing, guards and judging | (PyPI extra) |
| LangChain Python `langchain-typesafe` | [langchain `libs/partners/typesafe`](https://github.com/langchain-ai/langchain/tree/master/libs/partners/typesafe) | classifier | PyPI 34,102 |
| DSPy | [dspy tutorial `jev_decisions`](https://github.com/stanfordnlp/dspy/tree/main/docs/docs/tutorials/jev_decisions) | experimental `Noul`/`Score`/`Choice` types | — |
| Haystack | [haystack-core-integrations `integrations/typesafe`](https://github.com/deepset-ai/haystack-core-integrations/tree/main/integrations/typesafe) | component. Tests run against a local Ollaya server | — |
| LiteLLM | [litellm `llms/typesafe/decisions`](https://github.com/BerriAI/litellm/tree/main/litellm/llms/typesafe) | pass-through decisions | — |
| MLflow | [mlflow `examples/typesafe_judges`](https://github.com/mlflow/mlflow/tree/master/examples/typesafe_judges) | tracing, JEV as a judge | 26 |
| OpenRouter | [`typesafe/jev-router`](https://openrouter.ai/~typesafe) | a router that picks the model and reasoning effort, running on JEV | — |

For comparison, TypeSafe's own SDKs: `@typesafe-ai/sdk` had 7,015,470 npm downloads in the same month. On PyPI, pypistats reported `typesafe-sdk` at 2.40M for last week but only 1.81M for last month. That is impossible, so the PyPI numbers are not reliable.

Several of these integrations add a new **"decision model" abstraction** to the framework: Vercel's `experimental_decide`, Effect's and Pydantic AI's `DecisionModel`, and OpenClaw's `decisionModel`. Usage is moving from "call TypeSafe" to "call any model that has this shape".

### 2.2 Applications and tools built on JEV

These are public repos and packages that call the hosted API. The list is a sample, not a census. Stars are as of 2026-11-09.

| Use pattern | Examples |
|---|---|
| Coding-agent harness add-ons: routing, compaction, auto-approve, skill choice, policy gates | [jev-codex-router](https://github.com/0xNatoshi/jev-codex-router) (275★), [fast-jev-compaction](https://github.com/tamaratran/fast-jev-compaction) (7.9k★), [pi-jev-auto-mode](https://github.com/jomatsu/pi-jev-auto-mode), [jev-enforce](https://www.npmjs.com/package/jev-enforce) (checks CLAUDE.md rules), [hermes-jev-skills](https://github.com/kerpopule/hermes-jev-skills) (1.3k★) |
| Browser / computer / voice agents (an LLM plans, JEV picks the click or intent) | [browser-use/jev-ultrafast](https://github.com/browser-use/jev-ultrafast) (24k★), [jev-voice-browser](https://github.com/moritzkremb/jev-voice-browser) (430★), [jev-browser](https://github.com/Ying-Kai-Liao/jev-browser), [jev-browser-use](https://github.com/wy-coliney/jev-browser-use) (1.2k★) |
| Semantic linting and CI | [jev-lint](https://github.com/mizchi/jev-lint) (11k npm/mo), [jev-test-filter](https://github.com/mizchi/jev-test-filter) (scores tests against a diff; 17k npm/mo), [oxlint-plugin-jev](https://www.npmjs.com/package/oxlint-plugin-jev) |
| Semantic search inside databases and the shell | [pg-jev](https://github.com/realZachi/pg-jev) (Postgres extension, 1.3k★), [mysql-ailike](https://github.com/maayanlevy/mysql-ailike), [jevgrep](https://github.com/dzhng/jevgrep) (3.2k★), [jev-shell-history](https://github.com/mrnugget/jev-shell-history) |
| Inbox / message triage | [jevmail](https://github.com/fazlerocks/jevmail), [jev-mail-classifier](https://github.com/parth-kp/jev-mail-classifier) |
| MCP servers exposing JEV as tools | [@jkudish/jev-mcp](https://github.com/jkudish/jev-mcp) (19k npm/mo), [typesafe-mcp](https://github.com/itsmostafa/typesafe-mcp) |
| Games and trading bots | [clash-jev](https://github.com/bytelabs-oss/clash-jev), [jev-trader (Monad)](https://github.com/jarrodwatts/jev-trader) (3.1k★), [jev-trader](https://github.com/buberlo/jev-trader) |
| Document review with OCR (partner) | [Unsiloed + JEV](https://www.unsiloed.ai/blog/document-review-unsiloed-typesafe-jev): one `noul` per row ("is this dose plausible?"). Code routes the row to review if Unsiloed's OCR score is below 0.90 or JEV's answer is below 0.50 |

**Category counts from a community list.** [awesome-jev](https://github.com/yibie/awesome-jev) (2.6k★) has hand-curated entries, one category each. Selected categories:

| Category | Entries |
|---|---|
| Infra/SDKs/Integrations | 125 |
| Classification & Routing | 77 |
| Agent Decisions | 66 |
| Verification & Guardrails | 64 |
| Calibration & Research | 56 |
| Evaluation & Benchmarking | 50 |
| Scoring & Ranking | 44 |
| Content Moderation | 14 |
| Finance | 10 |
| Compliance & Legal | 7 |
| Game & Simulation | 29 |
| Related Practices / Discussions | 108 |

The list itself warns that "a listing is not an endorsement" and to treat "same-day bulk submissions with particular care". Use these numbers only to see where hobbyist effort goes.

### 2.3 Independent evaluations and write-ups: what tasks people ran

| Source | Task | Short finding |
|---|---|---|
| [Deußer et al. 2026](https://arxiv.org/abs/2609.37647) (preprint) | 37 datasets covering classification, routing, moderation and rubric scoring, plus sequential agent environments (ALFWorld, TextWorld, BabyAI, Blackjack) | Results are covered in the earlier note. Agentic use works partly; JEV "often repeats actions that had no effect" |
| [Vals AI](https://www.vals.ai/blogs/independent-evaluation-of-jev) | 400 claim-verification items built from 10-K filings; a 12-subtask slice of LegalBench | Claim verification: 0.975, tied with GPT-6 models, at about 1/500 the cost. LegalBench: last of 12 systems |
| [Denney & DiGiuseppe 2026](https://arxiv.org/abs/2610.06625) | Seven political-science annotation replications | Near LLM accuracy, but "no cost advantage over GPT-6 Luna at OpenAI's batch prices". The only clear advantage is speed and easy-to-parse probabilities |
| [Cognetti & Krishnamachari 2026](https://arxiv.org/abs/2611.08845) | JEV as an input/output guardrail for a Qwen2.5-1.5B pipeline | Harmful prompts answered drop from 73.2% to 2.4%. Benign refusals rise from 1.2% to 10.8%. A tiered setup gets 5.6% / 4.0% |
| [Li et al. 2026](https://arxiv.org/abs/2610.17820) | Attacks on JEV as a safety judge: moderation, injection detection, routing, phishing | Most robust on input moderation. Weak on phishing (62% caught, vs 77–81% for GLM judges). Flags the most benign requests (27%) |
| [Subramanian 2026](https://arxiv.org/abs/2611.00505) | 14 System-1 decision models as LLM-as-judge replacements on 11 judge benchmarks | This tests the class, not JEV alone. The strongest were DReX-Max and d1-ultra. Several decision models match GPT-5.6 without reasoning. Robustness to injected instructions depends on the model |
| [Barbosa 2026](https://arxiv.org/abs/2609.28940) | Pentest harness: confirming findings, re-grading severity, pruning agents | One exploratory run. Not statistically significant |
| [lindfors.no](https://lindfors.no/blog/a-first-look-at-typesafes-jev/) | Coding 24 Norwegian public-hearing responses: stance, respondent type, arguments | Cost half a cent. Agreement with a frontier model's labels about matched DeepSeek. Calibration held up |
| [HiddenLayer](https://www.hiddenlayer.com/research/system-one-model-security) | Security of a browser-agent click choice and of toxicity scoring | Attacker-controlled page text redirected the agent's click. TokenBreak-style edits lowered toxicity scores |

**This updates the earlier note.** [hallucination-mitigation-vs-jev.md](../hallucination/hallucination-mitigation-vs-jev.md) calls Deußer et al. "the only independent evaluation found". The table above lists several more, so that line is now out of date.

**Research volume.** An arXiv abstract search for "Jev" returned 216 results on 2026-11-09, almost all posted after the Sep 15 launch. 24 of them also mention "TypeSafe". Many evaluate open look-alikes or "decision models" in general, not the hosted JEV. An early review counted 28 papers in JEV's first nine days ([Tang & Zheng 2026](https://arxiv.org/abs/2609.32160)).

### 2.4 Discussion

- **Hacker News:** the launch post had 1,989 points and 520 comments ([HN 49717558](https://news.ycombinator.com/item?id=49717558)). Follow-up stories were small: the Unsiloed post had 48 points, and most "Show HN" JEV tools had under 10 ([HN Algolia search](https://hn.algolia.com/?q=jev%20typesafe)).
- **Vercel:** Vercel said JEV reached "~13% of teams" on day one, "2x the GPT-5.6 family" ([Vercel on X](https://x.com/vercel/status/2101077346203971900)). The 14-day figures are in the TL;DR. Of teams that tried JEV in week one, 55.6% came back in week two, fifth-highest among September launches ([Vercel index](https://vercel.com/blog/ai-gateway-production-index-october-2026)).

### 2.5 Look-alikes that do not use JEV

Many of the most-starred "Jev" repos re-implement the interface on open weights:

- [Laya](https://github.com/NandhaKishorM/laya) (35k★)
- [Kev](https://github.com/jaredpalmer/kev) (9.9k★)
- [SemIf-OpenJev](https://github.com/TheoLeeCJ/SemIf-OpenJev) (4.9k★)
- [NanoJev](https://github.com/TianyuCodings/NanoJev) (2.6k★)
- [AnyJev](https://github.com/nokia-applied-research/AnyJev) (1.6k★)
- [Ollaya](https://github.com/ollaya-dev/ollaya) (1.4k★, "Ollama for decision models")
- [Von](https://github.com/wfzyx/von)

This is real interest in the *pattern*, but it is not usage of TypeSafe's model. These repos are kept out of every adoption figure above.

## 3. Common usage patterns

### 3.1 Question type → observed job

| Type | Most common observed jobs | Examples |
|---|---|---|
| `choice` | Topic or department classification, model routing, picking the next action or click, claim verification (supported / contradicted / insufficient) | MotherDuck, LangChain `modelRouterMiddleware`, Vals, Sardine name/email, browser agents |
| `noul` | Guardrail gates, "is this plausible / is this true of the document", tool-call approval, PII or refund detection | Unsiloed, LangChain `autoModeMiddleware`, guardrail papers, coding-agent auto-approve |
| `score` | Risk, relevance and quality rubrics; ranking and reranking | Sardine fraud-ring risk, Airbnb demo, reranking cookbook, LLM-as-judge studies |
| `box` | Finding an object or field in an image, always paired with a `noul` that asks "is it there?" | TypeSafe cookbooks, MotherDuck `box :=`. Hardly any third-party use found |

### 3.2 Integration shapes

| Shape | Seen in |
|---|---|
| **Real-time gate**, about 100–300 ms per call | Sardine payment decisions, Jack & Jill's 0.2 s profile check, Twitch chat filter, voice and browser agents, guardrails |
| **Batch / map over data** | MotherDuck at 100k–10M rows, Jack & Jill's 6,000 candidates per role, research annotation, autoresearch feature extraction |
| **Cheap first stage before an LLM** | Jack & Jill (JEV shortlists, a stronger model reviews), [SDE cascade](https://docs.typesafe.ai/cookbooks/sde_cascade.md) |
| **Picks which LLM to call** | LangChain middleware, OpenRouter `jev-router`, Codex and Pi routers |
| **Guards an LLM's input and output** | Guardrail cookbook, the Cognetti paper, coding-agent policy gates |
| **Feeds a classic ML model or rule engine** | Sardine (name/email answer as a feature), autoresearch → CatBoost |

Across these sources the same habits repeat:

- Put many questions in one request.
- Set thresholds in code, and tune them on labelled data.
- Send low-confidence answers to a human or an LLM.
- Have code compute the facts first (Sardine: "everything it knows about a transaction has to be computed in code first").

## 4. Adoption signals

| Signal | Value | Caveat |
|---|---|---|
| Vercel AI Gateway reach (distribution partner) | 35.3% of paid teams in 14 days; most requests in September | Free until Sep 25. 0.27% of spend in the first 14 days; 0.15% of September spend |
| Named users with numbers | Jack & Jill, MotherDuck, Sardine | All have commercial ties to TypeSafe |
| Fortune 500 | "A third of the Fortune 500" | Vendor claim, no names |
| Official GitHub repos | [skills](https://github.com/typesafe-ai/skills) 2,890★; [Python SDK](https://github.com/typesafe-ai/typesafe-sdk-python) 310★; [JS SDK](https://github.com/typesafe-ai/typesafe-sdk-js) 285★; [system-one-adapter](https://github.com/typesafe-ai/system-one-adapter-python) 409★ (runs the same API on an LLM, for comparison) | Stars are not usage |
| npm downloads | JS SDK about 7.0M per month; Vercel provider about 1.6M per month | Include CI and transitive installs |
| GitHub code search | 7,440 hits for `"from typesafe_sdk import"`; 14,144 for `"@typesafe-ai/sdk"` | Counts files, not repos. Top hits are cookbooks, tutorials and awesome lists |

**Overall:** broad trial, especially among developers on Vercel and in agent tooling. Few named production deployments. All the evidence is less than eight weeks old.

## Gaps / not found

- **LlamaIndex:** no TypeSafe or JEV path in the `run-llama/llama_index` repo tree, and no `llama-index-*-typesafe` package on PyPI.
- **Zapier / Make.com:** nothing in `zapier/zapier-platform`, and nothing in web search. n8n core has nothing either; only the TypeSafe-built node and two community nodes exist ([n8n-nodes-typesafe-ai](https://github.com/DomMonte/n8n-nodes-typesafe-ai), [@itsmeyaw/n8n-nodes-typesafe](https://github.com/itsmeyaw/n8n-nodes-typesafe)).
- **CrewAI:** only a `scripts/jev_evaluation_runner.py`. No provider was found.
- **Product Hunt:** no listing found by web search.
- **Reddit:** the search API was blocked, so this is "not checked", not "no discussion". awesome-jev links one r/PiCodingAgent thread.
- **X / LinkedIn:** checked only through web search. Only Vercel's posts and the Jack & Jill CEO's post were used.
- **GitHub "Used by":** the dependents page for the SDK repos did not render a count.
- **PyPI downloads:** pypistats returned last week larger than last month, so the PyPI numbers are not used.
- **Not read, so not cited:** secondary explainers (eesel, The New Stack, InfoWorld beyond its pointer to HiddenLayer, Medium posts) and the nearhere.events comparison, which Cloudflare blocked.
- **Missing from the public record:** independent production case studies with no tie to TypeSafe, request-volume data from TypeSafe, and any public deployment of `box` outside demos.

## Sources

**TypeSafe (vendor)**
- Blog: [Introducing System One Models & Jev](https://typesafe.ai/blog/introducing-system-one-models-and-jev) · [Jack & Jill case study](https://typesafe.ai/blog/jack-jill-jev-case-study) · [Jev 1.14](https://typesafe.ai/blog/jev-1-14) · [Series A](https://typesafe.ai/blog/series-ai) · [Enterprise](https://typesafe.ai/enterprise)
- Docs: [index (llms.txt)](https://docs.typesafe.ai/llms.txt) · [Use-case map](https://docs.typesafe.ai/concepts/use-case-map.md) · [Primitives](https://docs.typesafe.ai/primitives.md) · [Box](https://docs.typesafe.ai/primitives/box.md) · [Patterns](https://docs.typesafe.ai/patterns.md) · [Coding agents](https://docs.typesafe.ai/introduction/coding-agents.md) · [Models](https://docs.typesafe.ai/models.md) · [Made with Jev](https://docs.typesafe.ai/demos.md) · cookbooks linked in §1.2
- Evals: [evals.typesafe.ai](https://evals.typesafe.ai/) · [WorkflowEvals](https://github.com/typesafe-ai/WorkflowEvals)
- GitHub org: [typesafe-ai](https://github.com/typesafe-ai)

**Customers and partners (commercial tie)**
- [MotherDuck blog](https://motherduck.com/blog/motherduck-supports-jev/) · [MotherDuck `prompt_jev` docs](https://motherduck.com/docs/sql-reference/motherduck-sql-reference/ai-functions/prompt-jev/)
- [Sardine blog](https://www.sardine.ai/blog/typesafe-ai-jev-fraud-detection)
- [Unsiloed blog](https://www.unsiloed.ai/blog/document-review-unsiloed-typesafe-jev)
- [Jack & Jill CEO on LinkedIn](https://www.linkedin.com/posts/matthew-wilson-671a757a_we-saved-half-a-million-dollars-last-week-share-7511029721392951298-0PzV/)
- [Vercel AI Gateway index, Oct 2026](https://vercel.com/blog/ai-gateway-production-index-october-2026) · [Vercel on X](https://x.com/vercel/status/2101077346203971900) · [Vercel Developers on X](https://x.com/vercel_dev/status/2101116818463281579)

**Framework integrations (upstream repos)**
- Linked in §2.1. npm counts from `api.npmjs.org/downloads/point/last-month/<pkg>`, fetched 2026-11-09.

**Independent**
- arXiv: [2609.37647](https://arxiv.org/abs/2609.37647) · [2610.06625](https://arxiv.org/abs/2610.06625) · [2611.08845](https://arxiv.org/abs/2611.08845) · [2610.17820](https://arxiv.org/abs/2610.17820) · [2611.00505](https://arxiv.org/abs/2611.00505) · [2609.28940](https://arxiv.org/abs/2609.28940) · [2609.32160](https://arxiv.org/abs/2609.32160)
- [Vals AI](https://www.vals.ai/blogs/independent-evaluation-of-jev) · [lindfors.no](https://lindfors.no/blog/a-first-look-at-typesafes-jev/) · [HiddenLayer](https://www.hiddenlayer.com/research/system-one-model-security)
- [Hacker News launch thread](https://news.ycombinator.com/item?id=49717558) · [awesome-jev](https://github.com/yibie/awesome-jev) (community curation)

All pages were fetched on 2026-11-09. Star and download counts are as of that day.
