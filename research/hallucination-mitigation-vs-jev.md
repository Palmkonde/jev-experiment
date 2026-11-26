# Hallucination mitigation in LLMs and SLMs, "heuristics", and how JEV compares

Date: 2026-11-06

## TL;DR

- **How LLMs and SLMs reduce hallucination:** no single fix removes it. Labs use several layers. They train for honesty and abstention ("I don't know"). They ground answers in retrieved documents or tools. They change decoding. They check outputs with self-consistency or verification steps. They expose uncertainty so systems can abstain. They constrain the output format. OpenAI's 2025 paper argues that hallucination comes from ordinary classification error during pretraining, and that it persists because benchmarks reward guessing ([Kalai et al. 2025](https://arxiv.org/abs/2509.04664)).
- **SLMs** store less factual knowledge, so they lean more on retrieval and tools. The Phi-3 report says small size limits stored knowledge and suggests a search engine as the fix ([Abdin et al. 2024](https://arxiv.org/abs/2404.14219)). Small models also often learn from bigger ones (distillation, data curation).
- **"Heuristic"** means a fast rule of thumb that usually works but is not guaranteed to be right ([Tversky & Kahneman 1974](https://doi.org/10.1126/science.185.4157.1124)). With language models the word has four uses: shortcuts that models learn instead of real reasoning, decoding rules (greedy, top-k, top-p, temperature), cheap hallucination detectors (low token probability, n-gram overlap), and the "System 1" fast-thinking idea that TypeSafe uses for its brand.
- **How JEV works (per TypeSafe):** you send a `state` and typed questions (`noul`, `choice`, `score`, `box`). JEV returns a probability for every allowed answer and never generates text. TypeSafe says it uses a "new model architecture", a "parallel sampler", and a training method called RLCD (Reinforcement Learning for Calibrated Decisions). The architecture, model size and training data are **not documented** ([TypeSafe blog](https://typesafe.ai/blog/introducing-system-one-models-and-jev)).
- **"Can't hallucinate"** means only that JEV cannot leave the label set or break the schema. TypeSafe says its 0% figure is "not empirical", because it holds by design. JEV can still pick the wrong label, and it can still be over- or under-confident. TypeSafe's own docs list these failure modes ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)).
- **Is JEV SoTA?** That is not shown. TypeSafe never uses the word "SoTA". It claims "similar levels of intelligence" to LLMs on System One tasks at much lower cost and latency. On TypeSafe's own workflow eval, JEV's accuracy (67.8%) is roughly equal to mid-tier LLMs and below the best (74.1%). What JEV does lead on is cost and time per case ([evals.typesafe.ai](https://evals.typesafe.ai/)).
- **The only independent evaluation found** is an arXiv preprint (not peer-reviewed) on `jev-1.13.0` ([Deußer et al. 2026](https://arxiv.org/abs/2609.37647)). JEV beat Qwen3.8-27B on 27 of 37 datasets and Gemma-4-E4B on all 37. Its probabilities were generally better calibrated. The paper did not compare JEV against guard models, fine-tuned classifiers or frontier LLMs. Fair verdict: strong accuracy per dollar and per millisecond, but no evidence of best-in-class accuracy.

---

## 1. Hallucination mitigation in LLMs and SLMs

### 1.1 Definitions and taxonomy

- **Intrinsic vs extrinsic.** An intrinsic hallucination contradicts the source. An extrinsic one adds content that the source cannot verify. The split comes from summarization research ([Maynez et al. 2020](https://arxiv.org/abs/2005.00661)) and is the main frame of the NLG survey by [Ji et al. 2023](https://arxiv.org/abs/2202.03629).
- **Factuality vs faithfulness.** A factuality error conflicts with real-world facts. A faithfulness error departs from the user's input, instructions or context. This is the LLM-era taxonomy of [Huang et al. 2023](https://arxiv.org/abs/2311.05232).

### 1.2 Why it happens

- [Kalai et al. 2025 (OpenAI)](https://arxiv.org/abs/2509.04664) state that hallucinations "originate simply as errors in binary classification". They reduce generation to an "Is-It-Valid" yes/no problem and show that (generative error rate) ≳ 2 × (Is-It-Valid misclassification rate). Hallucinations persist because "guessing when uncertain improves test performance". Their proposed fix is to change how existing benchmarks score answers, so that abstaining is not punished like a wrong answer.
- [Kalai & Vempala 2023](https://arxiv.org/abs/2311.14648) prove that a calibrated model *must* hallucinate on facts that appear rarely in its training data.
- [Gekhman et al. 2024](https://arxiv.org/abs/2405.05904) find that fine-tuning on facts the model did not already know increases its tendency to hallucinate.
- RLHF can reward pleasing answers over true ones ("sycophancy") ([Sharma et al. 2023](https://arxiv.org/abs/2310.13548)).

### 1.3 Mitigations, by stage

| Stage | Method | What it does (1-2 lines) | Primary source |
|---|---|---|---|
| Data / pretraining | High-quality, curated data | Phi models train on "textbook quality" data, so small models learn more per token. | [Gunasekar et al. 2023](https://arxiv.org/abs/2306.11644) |
| Fine-tuning / RLHF | Instruction tuning + RLHF | On closed-domain tasks, InstructGPT made up information "about half as often as GPT-3 (a 21% vs. 41% hallucination rate)". | [Ouyang et al. 2022](https://arxiv.org/abs/2203.02155) |
| | RLAIF / Constitutional AI | AI feedback, guided by written principles, replaces part of the human feedback. | [Bai et al. 2022](https://arxiv.org/abs/2212.08073) |
| | Factuality tuning (FactTune) | DPO on preference pairs ranked by an automatic factuality score. | [Tian et al. 2023](https://arxiv.org/abs/2311.08401) |
| | Abstention training (R-Tuning) | Teaches the model to say "I don't know" for questions outside its knowledge. | [Zhang et al. 2023](https://arxiv.org/abs/2311.09677) |
| Decoding | DoLa | Contrasts next-token logits from later and earlier layers to bring out factual knowledge. | [Chuang et al. 2023](https://arxiv.org/abs/2309.03883) |
| | Contrastive decoding | Scores tokens by a large "expert" model minus a small "amateur" model. It was designed for generation quality, not mainly for factuality. | [Li et al. 2022](https://arxiv.org/abs/2210.15097) |
| | Inference-Time Intervention (ITI) | Shifts activations in selected attention heads toward "truthful" directions. Improves TruthfulQA. | [Li et al. 2023](https://arxiv.org/abs/2306.03341) |
| | Factual-nucleus sampling | Lowers sampling randomness as a sentence goes on, because randomness hurts factuality. | [Lee et al. 2022](https://arxiv.org/abs/2206.04624) |
| Grounding | Retrieval-augmented generation (RAG) | Adds a document index (non-parametric memory) to the model's parametric memory. | [Lewis et al. 2020](https://arxiv.org/abs/2005.11401); [Shuster et al. 2021](https://arxiv.org/abs/2104.07567) |
| | Citations | Benchmarks whether generated text is supported by the cited passages. | [Gao et al. 2023 (ALCE)](https://arxiv.org/abs/2305.14627) |
| | Self-RAG | The model decides when to retrieve and critiques its own output with reflection tokens. | [Asai et al. 2023](https://arxiv.org/abs/2310.11511) |
| Tools | Toolformer, PAL | Calls tools or runs code (e.g., Python for arithmetic) instead of guessing. | [Schick et al. 2023](https://arxiv.org/abs/2302.04761); [Gao et al. 2022](https://arxiv.org/abs/2211.10435) |
| Sampling-based checks | Self-consistency | Samples many reasoning paths and takes the majority answer. | [Wang et al. 2022](https://arxiv.org/abs/2203.11171) |
| | SelfCheckGPT | Flags a sentence as a likely hallucination if other samples disagree with it. Needs no external database. | [Manakul et al. 2023](https://arxiv.org/abs/2303.08896) |
| | Chain-of-Verification | Drafts an answer, plans verification questions, answers them independently, then revises. | [Dhuliawala et al. 2023](https://arxiv.org/abs/2309.11495) |
| Uncertainty | Self-evaluation, P(True) | Large models are mostly calibrated on multiple-choice questions and can estimate whether they know an answer. | [Kadavath et al. 2022](https://arxiv.org/abs/2207.05221) |
| | Semantic entropy | Samples several answers, groups them by meaning, and uses entropy over the groups to detect confabulations. | [Farquhar et al. 2024, *Nature* 630](https://doi.org/10.1038/s41586-024-07421-0) |
| | Verbalized confidence | Asking the model for a confidence number. It is often overconfident, though sometimes better than token probabilities for RLHF models. | [Xiong et al. 2023](https://arxiv.org/abs/2306.13063); [Tian et al. 2023](https://arxiv.org/abs/2305.14975) |
| Output constraints | Grammar / JSON-schema-constrained decoding | Masks tokens so the output always matches a regex, grammar or schema. This guarantees the **form** of the output, not that its **content** is true. | [Willard & Louf 2023 (Outlines)](https://arxiv.org/abs/2307.09702); [Geng et al. 2023](https://arxiv.org/abs/2305.13971) |
| | (caveat) | Strict format limits can reduce reasoning quality. | [Tam et al. 2024](https://arxiv.org/abs/2408.02442) |

One calibration caveat matters for the JEV comparison. The GPT-4 report says the pre-trained model "is highly calibrated", but "post-training hurts calibration significantly" ([OpenAI 2023](https://arxiv.org/abs/2303.08774), Fig. 8). TypeSafe makes the same argument against RLHF ([AI primer](https://docs.typesafe.ai/introduction/machine-learning-primer.md)).

### 1.4 Benchmarks

- **TruthfulQA:** questions where humans often believe false answers ("imitative falsehoods") ([Lin et al. 2021](https://arxiv.org/abs/2109.07958)).
- **HaluEval:** tests whether models can *recognize* hallucinated answers ([Li et al. 2023](https://arxiv.org/abs/2305.11747)).
- **SimpleQA:** short fact questions graded correct, incorrect or not attempted, so abstaining is scored separately from being wrong ([Wei et al. 2024](https://arxiv.org/abs/2411.04368)).
- **FActScore:** splits long text into atomic facts and checks each one against a knowledge source ([Min et al. 2023](https://arxiv.org/abs/2305.14251)).

### 1.5 What is specific to SLMs

- **Less stored knowledge.** The Phi-3 report says: "The model simply does not have the capacity to store too much 'factual knowledge' ... However, we believe such weakness can be resolved by augmentation with a search engine" ([Abdin et al. 2024](https://arxiv.org/abs/2404.14219), §6).
- **Retrieval helps most on long-tail facts.** Scaling "fails to appreciably improve memorization of factual knowledge in the long tail". "Retrieval-augmented LMs largely outperform orders of magnitude larger LMs" ([Mallen et al. 2022](https://arxiv.org/abs/2212.10511)). This makes RAG and tools more important for small models.
- **Distillation.** Small models learn from a bigger teacher's output distribution ([Hinton et al. 2015](https://arxiv.org/abs/1503.02531)). Gemma 2's 2B and 9B models are trained this way ([Gemma Team 2024](https://arxiv.org/abs/2408.00118)).
- **Data quality** matters more at small scale ([Gunasekar et al. 2023](https://arxiv.org/abs/2306.11644)).

---

## 2. What "heuristic" means for language models

**Definition.** A heuristic is a shortcut: a fast rule that usually gives a good answer but carries no guarantee. Tversky and Kahneman put it this way: "these heuristics are quite useful, but sometimes they lead to severe and systematic errors" ([1974](https://doi.org/10.1126/science.185.4157.1124)). The word has four separate uses in LM work.

| Sense | Meaning | Example | Source |
|---|---|---|---|
| (a) Learned shortcuts | The model learns a surface cue that happens to correlate with the label, instead of the real rule. | NLI models assume "high word overlap means entailment" and fail on HANS. Hypothesis-only artifacts in NLI datasets. "Shortcut learning" in general. | [McCoy et al. 2019](https://arxiv.org/abs/1902.01007); [Gururangan et al. 2018](https://arxiv.org/abs/1803.02324); [Geirhos et al. 2020](https://arxiv.org/abs/2004.07780) |
| (b) Decoding heuristics | Rules for turning next-token probabilities into text. Greedy and beam search pick high-probability tokens. Top-k, nucleus (top-p) and temperature control randomness. | Beam search causes repetition. Pure sampling produces incoherent text. Nucleus sampling is a middle path. | [Fan et al. 2018 (top-k)](https://arxiv.org/abs/1805.04833); [Holtzman et al. 2019](https://arxiv.org/abs/1904.09751) |
| (c) Heuristic hallucination detectors | Cheap signals that suggest a hallucination: low sequence log-probability, low-confidence tokens, low n-gram overlap with the source, keyword rules. | Seq-logprob flags hallucinations in machine translation. Low-probability tokens trigger a check. Textual entailment tracks faithfulness better than ROUGE-style overlap. | [Guerreiro et al. 2022](https://arxiv.org/abs/2208.05309); [Varshney et al. 2023](https://arxiv.org/abs/2307.03987); [Maynez et al. 2020](https://arxiv.org/abs/2005.00661) |
| (d) System 1 vs System 2 | Kahneman's dual-process idea: System 1 is fast, intuitive and heuristic. System 2 is slow and deliberate. In AI, a one-pass answer is compared to System 1, and chain-of-thought or search is compared to System 2. | Tree of Thoughts says token-level LM choices are "reminiscent of 'System 1'" and adds "System 2" search on top. TypeSafe names JEV a "System One model" after Kahneman. | [Yao et al. 2023](https://arxiv.org/abs/2305.10601); [TypeSafe blog FAQ](https://typesafe.ai/blog/introducing-system-one-models-and-jev) |

Why (d) matters for JEV: TypeSafe admits that "'System 1 thinking' has also implied error-prone", and claims "System One Models can be made more reliable than their alternatives" ([blog FAQ](https://typesafe.ai/blog/introducing-system-one-models-and-jev)). Its docs ask users to write "gut-check" questions and to split anything that needs multi-step reasoning into smaller questions ([Introduction](https://docs.typesafe.ai/introduction.md)). In other words, JEV is designed to be a fast heuristic judge. It can therefore fail in the ways of sense (a) as well: for example, its docs report "literal reading" and a pull toward the first option ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)).

---

## 3. JEV: how it works, and why "no hallucination" is narrow

### 3.1 What TypeSafe documents

- **Definition.** "System One models are a class of AI models built to make fast, structured decisions that software can use directly. A System One model evaluates a state and returns typed answers and probabilities" ([System One](https://docs.typesafe.ai/concepts/system-one.md)). JEV does "not write replies, produce code, or generate explanations of their reasoning" (same page).
- **Question types** ([Introduction](https://docs.typesafe.ai/introduction.md), [Models](https://docs.typesafe.ai/models.md)):
  - `noul`: one probability that a statement is true. It has no separate confidence field.
  - `choice`: the top label, a probability for each label, and a confidence. Up to 255 options ([blog](https://typesafe.ai/blog/introducing-system-one-models-and-jev)).
  - `score`: an ordered rubric. Returns the expected level, the probability of each level, a `legend`, and a confidence.
  - `box`: a bounding box in an image. Needs Jev 1.14.
- **API contract (confirmed in the installed SDK, `typesafe-sdk` 0.7.5).** The endpoint is `POST /v1/systemone` on `https://api.typesafe.ai`, and the default model is `jev-latest` (`typesafe_sdk/_core/constants.py`). The wire schema defines `noul` as "Probability of a yes answer ... from 0 to 1". It defines `choice` as "The name of the choice with the highest probability among the question's criteria". `probabilities` "sum to approximately 1". The `score` value is "the probability-weighted average of the rubric levels" (`_schemas/models.py`). The response `usage` field reports both input and output tokens.
- **Training and architecture.** TypeSafe describes "a new model architecture, parallel sampler for maximum efficiency, and training method we call Reinforcement Learning for Calibrated Decisions (RLCD)". RLCD "optimizes for ... answers with epistemically honest probabilities". Sampling is "Parallel. Generates all outputs in a single query" ([blog](https://typesafe.ai/blog/introducing-system-one-models-and-jev)). The docs add that RLCD "trains Jev to return decisions and calibrated probabilities instead of generated text" ([AI primer](https://docs.typesafe.ai/introduction/machine-learning-primer.md)). On the question "Is Jev just a smaller LLM?", the answer is: "Jev is neither small nor an LLM". **Not documented:** parameter count, architecture type (encoder, decoder or other), the RLCD algorithm, and the training data. On data, the FAQ says only: "We make all the data ourselves ... if you want to find out more, we'd have to hire you." The same weights serve every customer, and JEV is not fine-tuned on customer data ([Models](https://docs.typesafe.ai/models.md)).
- **Price, context, latency.** $0.042 per 1M input tokens, and output is free. Context is 64k tokens per request and 32k per question, or 262k with an opt-in header ([Models](https://docs.typesafe.ai/models.md)). TypeSafe states "End-to-end response time is 70ms-500ms", measured "from our laptops on the West Coast" ([blog](https://typesafe.ai/blog/introducing-system-one-models-and-jev)). The independent preprint measured a mean of 0.36 s per request at 32 concurrent connections ([Deußer et al.](https://arxiv.org/abs/2609.37647)).
- **Versions.** As of today, `jev-latest` points to `jev-1.14.0`, released 2026-10-14 with "Better multilingual support" ([Changelog](https://docs.typesafe.ai/changelog.md)). The preprint used `jev-1.13.0`, so its results may not carry over to 1.14. Pin a version ID when you tune thresholds.
- **Known weaknesses (TypeSafe's own list):** literal reading, math and counting, date comparison, multi-hop indirection, large irrelevant state ("context rot"), adversarial content and prompt injection, contradictory criteria, choice-order bias ("Jev leans toward the option that comes first"), and text generation ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)).

### 3.2 Why a fixed-label model cannot "hallucinate" in the free-text sense, but can still be wrong

**Mechanism.** A generative LLM chooses each next token from its full vocabulary. Nothing stops it from writing a label you never defined, an invented fact, or broken JSON. JEV's output space is fixed by the request: a probability distribution over *your* labels or levels. TypeSafe frames hallucination this way: "Our number is not empirical. Schema matching is guaranteed, thus we can confidently add 0% into the plots" ([blog](https://typesafe.ai/blog/introducing-system-one-models-and-jev)). So the claim covers **extrinsic, out-of-schema** output: an invented label, a type error, or parse failure. Nothing more.

**This is not unique to JEV.** Any LLM can be used the same way. You can read its next-token probabilities over the valid label tokens, or use grammar-constrained decoding. The preprint ran its Qwen and Gemma baselines exactly like this: next-token probabilities "restricted to the valid codes and renormalized" ([Deußer et al.](https://arxiv.org/abs/2609.37647)). Llama Guard and ShieldGemma also turn token probabilities into a classifier score ([Inan et al. 2023](https://arxiv.org/abs/2312.06674); [Zeng et al. 2024](https://arxiv.org/abs/2407.21772)).

**What can still go wrong:**

1. **Wrong label.** Kalai et al. argue that generative errors stem from classification errors. They bound the generative error rate from below at about twice the "Is-It-Valid" misclassification rate ([2025](https://arxiv.org/abs/2509.04664)). JEV skips generation and is judged directly as a classifier. Its misclassifications remain. The fixed label set removes the form of the error, not the error.
2. **Miscalibration.** Calibration means that answers given 80% probability are right about 80% of the time, averaged over many predictions. It is usually measured with ECE ([Guo et al. 2017](https://arxiv.org/abs/1706.04599)). TypeSafe says so itself: "Calibration is measured across groups of predictions; it does not guarantee that an individual answer is correct" ([System One](https://docs.typesafe.ai/concepts/system-one.md)). A model can also be perfectly calibrated yet useless, for example by always predicting the base rate. So you need accuracy or discrimination metrics as well, not calibration alone.
3. **Measured weak spots.** The preprint found that multi-label `noul` probabilities over-predict "yes". Their ECE there was 0.168, worse than Qwen's 0.119. Prompt-injection recall was 50%, even though AUROC was 0.982. Accuracy fell sharply in low-resource languages ([Deußer et al.](https://arxiv.org/abs/2609.37647)).
4. **Bad labels.** If your label set is missing the right answer, JEV must still spread probability over the labels you gave it. A "none of these" or "not stated" option helps, and TypeSafe recommends one for extraction ([Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)).

**Uncertainty as the safety lever.** Because every answer carries probabilities, you can abstain on uncertain items ("selective prediction", [Geifman & El-Yaniv 2017](https://arxiv.org/abs/1705.08500)). In practice this means a review band: act automatically only when the probability is far from 0.5, and send the rest to a person or a slower system. TypeSafe suggests starting thresholds of 0.7 and 0.3 on a `noul` ([Confidence](https://docs.typesafe.ai/confidence.md)).

### 3.3 Comparison table

| | Generative LLM | SLM (small generative model) | JEV (System One) |
|---|---|---|---|
| Output form | Free text (or JSON, if constrained) | Free text (or JSON, if constrained) | Probabilities over user-defined labels or levels; a box for images |
| Hallucination modes | Invented facts, unfaithful summaries, invented labels or tool calls, broken JSON | Same, plus more factual errors because it stores less knowledge ([Phi-3](https://arxiv.org/abs/2404.14219)) | No out-of-schema output by design. Still: wrong label, miscalibration, choice-order bias, literal reading ([docs](https://docs.typesafe.ai/model-jaggedness.md)) |
| Main mitigation levers | RLHF / factuality tuning, RAG, tools, CoVe / self-consistency, constrained decoding, abstention | The same, plus more reliance on RAG, tools and distillation | Clear criteria, small atomic questions, filtered `state`, threshold routing, a "not stated" option, checking that the answer survives reordered options |
| Uncertainty signal | Token logprobs (if exposed), sampling disagreement, semantic entropy, verbalized confidence (often overconfident) | Same; logprobs usually available when self-hosted | Built in: `noul` probability, `choice`/`score` probabilities and confidence |
| Determinism | Varies between runs; temperature 0 reduces this but does not remove it | Same | TypeSafe measured lower variation than four LLMs on a moderation consistency test ([cookbook](https://docs.typesafe.ai/cookbooks/consistency_choice_cookbook.md)); vendor test |
| Cost / latency (vendor numbers) | Input "$0.20 to $10 / MTok", output about 5x more; "3 to 329 seconds" | Cheap if self-hosted (needs GPUs) | $0.042 / MTok input, output free; 70-500 ms ([blog](https://typesafe.ai/blog/introducing-system-one-models-and-jev)) |
| Can do generation / multi-step reasoning | Yes | Limited | No (by design) |

---

## 4. Is JEV state of the art?

### 4.1 What TypeSafe claims, against what

- **Wording.** TypeSafe calls JEV "a new class of frontier models" with "similar levels of intelligence on System One tasks compared to existing LLMs, while being two orders of magnitude faster and more efficient" ([blog](https://typesafe.ai/blog/introducing-system-one-models-and-jev)). It does **not** claim "state of the art".
- **No public benchmarks, on purpose.** "We deliberately chose not to publish performance against public benchmarks ... Put no weight on public benchmarks. Encourage users to create their own evals" ([blog FAQ](https://typesafe.ai/blog/introducing-system-one-models-and-jev)).
- **Workflow evals.** There are 4 internal workflows: security incidents, agent-trace review, invoice processing, and customer service. The reference labels are "the average of responses from GPT-6 Astra and Claude Fable 5.1", not human labels ([evals.typesafe.ai](https://evals.typesafe.ai/)). Mean results across the four workflows (workflow configuration):

  | Model | Accuracy vs reference | Cost / case | Time / case |
  |---|---|---|---|
  | sol | 74.1% | $0.0836 | 23.3 s |
  | opus 5 | 73.1% | $0.1761 | 37.8 s |
  | terra | 67.9% | $0.0304 | 10.1 s |
  | **Jev** | **67.8%** | **$0.0004** | **0.4 s** |
  | sonnet 5 | 67.8% | $0.1174 | 78.1 s |
  | luna | 66.8% | $0.0033 | 12.9 s |
  | haiku 4.5 | 53.6% | $0.0195 | 12.5 s |

  JEV's "Pareto frontier" claim is about accuracy *per dollar and per second*, not top accuracy. TypeSafe itself notes several sources of bias: its own team wrote the workflows, the reference uses OpenAI and Anthropic models, and the LLMs ran through TypeSafe's wrapper ([blog](https://typesafe.ai/blog/introducing-system-one-models-and-jev)).
- **Self-consistency cookbook (vendor test, no answer key).** The test used 40 borderline moderation posts with 8 `choice` questions each. JEV's least-stable decision changed 4.0% of the time on an average post. For the LLM conditions the figure was 8.6% to 19.9% ([cookbook](https://docs.typesafe.ai/cookbooks/consistency_choice_cookbook.md)). This measures consistency, not accuracy.

### 4.2 Independent evaluation

[Deußer et al., "Evaluating and Benchmarking the System One Model Jev", arXiv:2609.37647](https://arxiv.org/abs/2609.37647). The authors are from the University of Bonn and the Lamarr Institute. The paper is a preprint (v2, 2026-10-29), not peer-reviewed. Its acknowledgments do not mention TypeSafe funding. It tested `jev-1.13.0` zero-shot on 37 datasets, using 346,009 requests at a total cost of US$9.15.

| Dataset (metric) | Jev | Qwen3.8-27B | Gemma-4-E4B |
|---|---|---|---|
| MMLU (acc) | 0.918 | 0.817 | 0.674 |
| Belebele, 122 languages (acc) | 0.867 | 0.778 | 0.684 |
| ToxiGen (acc) | 0.878 | 0.832 | 0.806 |
| OpenAI Moderation (mean AUPRC) | 0.717 | 0.708 | 0.576 |
| ToxicChat (F1) | 0.786 | 0.779 | 0.703 |
| Prompt injections (acc) | 0.741 | **0.767** | 0.664 |
| UNFAIR-ToS (micro-F1) | 0.499 | **0.582** | 0.302 |
| Choice ECE, pooled over 22 datasets (lower is better) | **0.028** | 0.063 | 0.208 |
| ECE averaged over 33 datasets (lower is better) | 0.074 | 0.075 | 0.184 |
| Single `noul` ECE (lower is better) | **0.052** | 0.113 | 0.123 |
| Multi-label `noul` ECE (lower is better) | 0.168 | **0.119** | 0.161 |

Model sizes as given in the paper: Qwen3.8-27B has 27.8B parameters, and Gemma-4-E4B has 8.0B (about 4B effective). JEV's size is not documented.

Other findings: JEV was weak on SST-5 (57.9%), Emotion (58.5%) and many African languages. The authors could not rule out memorization behind the MMLU math results. Sequential agent tasks went poorly (ALFWorld 35.1% success). The paper does **not** claim SoTA and does **not** test guard models, fine-tuned classifiers or proprietary LLMs.

### 4.3 Comparable approaches (for a fair SoTA question)

- **Guard models:** Llama Guard, a Llama-2-7B model fine-tuned as an input/output safety classifier with a customizable taxonomy ([Inan et al. 2023](https://arxiv.org/abs/2312.06674)), and ShieldGemma, Gemma-2-based moderation models that output a probability of a policy violation ([Zeng et al. 2024](https://arxiv.org/abs/2407.21772)).
- **Dedicated moderation classifiers:** the OpenAI moderation classifier ([Markov et al. 2022](https://arxiv.org/abs/2208.03274)) and Perspective API's multilingual character-level models ([Lees et al. 2022](https://arxiv.org/abs/2202.11176)).
- **Fine-tuned encoders:** for example HateBERT ([Caselli et al. 2020](https://arxiv.org/abs/2010.12472)). These are usually strong when you have labelled in-domain data.
- **Zero-shot NLI classifiers:** these treat each label as a hypothesis to test for entailment ([Yin et al. 2019](https://arxiv.org/abs/1909.00161)).
- **LLM-as-judge:** strong LLMs agree with human preferences at a high rate but show position and verbosity biases ([Zheng et al. 2023](https://arxiv.org/abs/2306.05685)).

These papers use different benchmark setups (taxonomy-specific prompts, binary vs per-category scores, fine-tuned vs zero-shot). Their numbers **cannot be compared directly** with the preprint's JEV numbers, so none are put side by side here.

### 4.4 Verdict

- **What can be concluded:** JEV is very cheap and fast per decision, and independent tests confirm this. In zero-shot classification it is competitive with, or better than, two open-weight LLMs (27.8B and 8B parameters). Its choice probabilities are well calibrated in the one independent test. Averaged over all datasets, though, its calibration ties Qwen's, and on multi-label `noul` it is worse. It cannot produce out-of-schema output.
- **What cannot be concluded:** that it is the most accurate model on any task. No public or independent comparison exists against guard models, fine-tuned classifiers or frontier LLMs. TypeSafe's own eval shows the best LLMs ahead on accuracy (74.1% vs 67.8%), measured against model-made labels. The evidence covers `jev-1.13.0`, while `jev-latest` is now 1.14.
- **Practical advice:** hand-label a sample of your own items (a few hundred at least). Measure accuracy and calibration (a reliability plot or ECE). Compare JEV against one task-appropriate baseline (a guard model for safety tasks, a fine-tuned classifier if you have labels) and one LLM on the same items. That is the only way to answer "SoTA for *my* task".

---

## Sources

**TypeSafe / JEV (primary, vendor)**
- TypeSafe blog, "Introducing System One Models & Jev" (Sep 15, 2026): https://typesafe.ai/blog/introducing-system-one-models-and-jev
- Workflow evals: https://evals.typesafe.ai/
- Docs: [Introduction](https://docs.typesafe.ai/introduction.md), [System One](https://docs.typesafe.ai/concepts/system-one.md), [State](https://docs.typesafe.ai/concepts/state.md), [Models](https://docs.typesafe.ai/models.md), [Changelog](https://docs.typesafe.ai/changelog.md), [AI primer](https://docs.typesafe.ai/introduction/machine-learning-primer.md), [Confidence](https://docs.typesafe.ai/confidence.md), [Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md), [Self-consistency: choices](https://docs.typesafe.ai/cookbooks/consistency_choice_cookbook.md), [Parallel questions](https://docs.typesafe.ai/cookbooks/parallel_questions)
- Installed SDK `typesafe-sdk` 0.7.5: `.venv/lib/python*/site-packages/typesafe_sdk/` (`_core/constants.py`, `constants.py`, `_core/question_types.py`, `_schemas/models.py`)

**Independent evaluation of JEV**
- Deußer, Ramamurthy, Sparrenberg, Sifa (2026). Evaluating and Benchmarking the System One Model Jev. arXiv:2609.37647 (preprint)

**Hallucination: taxonomy, causes**
- Maynez et al. 2020, arXiv:2005.00661 · Ji et al. 2023, arXiv:2202.03629 · Huang et al. 2023, arXiv:2311.05232 · Kalai et al. 2025, arXiv:2509.04664 · Kalai & Vempala 2023, arXiv:2311.14648 · Gekhman et al. 2024, arXiv:2405.05904 · Sharma et al. 2023, arXiv:2310.13548

**Mitigation**
- Ouyang et al. 2022, arXiv:2203.02155 · Bai et al. 2022, arXiv:2212.08073 · Tian et al. 2023 (FactTune), arXiv:2311.08401 · Zhang et al. 2023 (R-Tuning), arXiv:2311.09677 · Chuang et al. 2023 (DoLa), arXiv:2309.03883 · Li et al. 2022 (Contrastive Decoding), arXiv:2210.15097 · Li et al. 2023 (ITI), arXiv:2306.03341 · Lee et al. 2022, arXiv:2206.04624 · Lewis et al. 2020 (RAG), arXiv:2005.11401 · Shuster et al. 2021, arXiv:2104.07567 · Gao et al. 2023 (ALCE), arXiv:2305.14627 · Asai et al. 2023 (Self-RAG), arXiv:2310.11511 · Schick et al. 2023 (Toolformer), arXiv:2302.04761 · Gao et al. 2022 (PAL), arXiv:2211.10435 · Wang et al. 2022 (self-consistency), arXiv:2203.11171 · Manakul et al. 2023 (SelfCheckGPT), arXiv:2303.08896 · Dhuliawala et al. 2023 (CoVe), arXiv:2309.11495 · Willard & Louf 2023 (Outlines), arXiv:2307.09702 · Geng et al. 2023, arXiv:2305.13971 · Tam et al. 2024, arXiv:2408.02442

**Calibration and uncertainty**
- Guo et al. 2017, arXiv:1706.04599 · Kadavath et al. 2022, arXiv:2207.05221 · OpenAI 2023 (GPT-4 Technical Report), arXiv:2303.08774 · Tian et al. 2023 (Just Ask for Calibration), arXiv:2305.14975 · Xiong et al. 2023, arXiv:2306.13063 · Farquhar et al. 2024, Nature 630:625-630, doi:10.1038/s41586-024-07421-0 · Geifman & El-Yaniv 2017, arXiv:1705.08500

**Benchmarks**
- Lin et al. 2021 (TruthfulQA), arXiv:2109.07958 · Li et al. 2023 (HaluEval), arXiv:2305.11747 · Wei et al. 2024 (SimpleQA), arXiv:2411.04368 · Min et al. 2023 (FActScore), arXiv:2305.14251

**SLMs**
- Abdin et al. 2024 (Phi-3), arXiv:2404.14219 · Gunasekar et al. 2023 (phi-1), arXiv:2306.11644 · Mallen et al. 2022, arXiv:2212.10511 · Hinton et al. 2015, arXiv:1503.02531 · Gemma Team 2024 (Gemma 2), arXiv:2408.00118

**Heuristics**
- Tversky & Kahneman 1974, Science 185:1124, doi:10.1126/science.185.4157.1124 · McCoy et al. 2019, arXiv:1902.01007 · Gururangan et al. 2018, arXiv:1803.02324 · Geirhos et al. 2020, arXiv:2004.07780 · Fan et al. 2018, arXiv:1805.04833 · Holtzman et al. 2019, arXiv:1904.09751 · Guerreiro et al. 2022, arXiv:2208.05309 · Varshney et al. 2023, arXiv:2307.03987 · Yao et al. 2023 (Tree of Thoughts), arXiv:2305.10601 · Kahneman 2011, *Thinking, Fast and Slow* (book; cited by TypeSafe)

**Moderation comparators**
- Inan et al. 2023 (Llama Guard), arXiv:2312.06674 · Zeng et al. 2024 (ShieldGemma), arXiv:2407.21772 · Markov et al. 2022, arXiv:2208.03274 · Lees et al. 2022 (Perspective API), arXiv:2202.11176 · Caselli et al. 2020 (HateBERT), arXiv:2010.12472 · Yin et al. 2019, arXiv:1909.00161 · Zheng et al. 2023 (LLM-as-judge), arXiv:2306.05685

All arXiv IDs above were checked against the arXiv API on 2026-11-06. TypeSafe pages were fetched the same day.
