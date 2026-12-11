# How a person scores a review summary

Research date: 2026-12-09. Papers, abstract pages and repo pages were read on this date.

Question: the person will read each **Review summary** and give it a score. What published methods say how a person should score a summary of many opinions, and what does each need? Setup: 20 restaurants, at least 7 invented reviews each, about 6 small models plus 2 no-model floors (a template and extractive sentences), 1 to 5 bullets per summary, one person scoring, no second rater by default. Terms follow `intent-search/GLOSSARY.md`. Context: `research/reviews/small-model-review-summary.md`, `research/reviews/baseline-scoring-and-public-thai-sets.md`.

Labels used below:

- *verified*: I read the paper or page that owns the claim (HTML or abstract page, or full text decoded from the PDF where noted).
- *partial*: I saw only an abstract, a search snippet, or part of the text.
- *unverified*: I could not check it.
- *derived*: my arithmetic from numbers in this note or the setup.
- *my inference* / *my recommendation*: my own judgement, not a fact from a source.

How I read: the web fetch tool returns a summary of each page, not the raw page. Numbers below are as that read reported them. The van der Lee 2019 paper, the XNLI paper and the 2026 INLG judge paper were PDFs; I decoded their text myself, so those are full-text reads.

## Short answer

- **There is no single standard for opinion summaries.** The nearest published rubrics are SummEval (news: coherence, consistency, fluency, relevance), SummEval-Op (reviews: adds aspect coverage, sentiment consistency, specificity) and OpinSummEval (reviews: aspect relevance, self-coherence, sentiment consistency, readability). All use a 1 to 5 scale, all by people, none in Thai. *verified*.
- **The two dimensions your ticket cares about have a cheap claim-level form.** Faithfulness can be scored per claim ("full / partial / no support", or "yes / no / unsure" attributable to the source), and coverage as the share of a list of main points that appear. Both are counts, not feelings. With 1 to 5 bullets, a bullet is a natural claim. *verified* for the methods; applying them to bullets is *my inference*.
- **Whole-summary 1 to 5 ratings are the least reliable option on the evidence.** Agreement between raters was often under 0.5 (Krippendorff's alpha 0.41 to 0.49 in SummEval; Fleiss kappa 0.15 to 0.26 in one opinion-summary study). Best-worst scaling and claim counting did better. *verified*. No study compared them on opinion summaries head to head (see Gaps).
- **Hide the method, shuffle the order, show the reviews with the summary, write a guide with good and bad examples.** All of this is published practice. No source gives a safe number of summaries per session. *verified* for the practices, *unverified* for any fatigue limit.
- **One rater can honestly claim only "this person's judgement of these summaries".** Re-scoring a sample after a few days measures the person's own consistency; a second rater on a subset measures agreement. The published rating-scale study found 37% of repeated judgements differed. *verified*.
- **Automatic scores are a side check, not a score.** ROUGE correlated near zero or negatively with people on review summaries. NLI and LLM judges do better but are untested on Thai summaries. The only Thai judge data I found says an LLM judge failed on Thai dialect fluency. *verified* / *partial*.

## 1. What people score, and how each dimension is defined

### 1.1 SummEval (news, one source document)

[Fabbri et al., SummEval (arXiv 2007.12626)](https://arxiv.org/abs/2007.12626), read via ar5iv. *verified*.

| Dimension | Definition given to raters |
|---|---|
| Coherence | Collective quality of all sentences; "the summary should be well-structured and well-organized" |
| Consistency | Factual alignment with the source: "contains only statements that are entailed by the source document"; hallucinated facts penalised |
| Fluency | Quality of single sentences: formatting, capitalisation, grammar |
| Relevance | Selection of important content; redundancy and excess information penalised |

- Scale 1 to 5. 100 articles, 16 systems, 12,800 summary-level ratings.
- Raters: 5 crowd workers (Mechanical Turk) and 3 experts per summary.
- Agreement (Krippendorff's alpha, interval): crowd 0.4920, first expert round 0.4132, second expert round 0.7127. The authors call the first two below an acceptable range. In round two the experts re-checked cases where scores differed by more than 2 points, after seeing other experts' scores, which the authors say could pull scores toward the average.
- The crowd scores looked alike across all four dimensions, which the authors read as raters not telling the dimensions apart. Crowd and expert averages did not correlate.
- Method of presentation: raters read the source, then scored groups of five summaries (the reference included), with grouping and order randomised per rater.

Limit: one source document. A review summary has 7 or more sources, so "consistency" has to mean "supported by the reviews" (*my inference*).

### 1.2 Rubrics made for review and opinion summaries

| Source | Dimensions | Scale and raters | Status |
|---|---|---|---|
| [Siledar et al., SummEval-Op, ACL 2024 (arXiv 2402.11683)](https://arxiv.org/abs/2402.11683) | Fluency, coherence, relevance, faithfulness ("verifiable/supported/inferred from the reviews only", overgeneralisation penalised), aspect coverage ("all the aspects that are majorly being discussed"), sentiment consistency ("accurately reflect the consensus sentiment"), specificity (no generic statements) | 1 to 5. Masters' students, model names hidden. 32 products x 13 summaries x 7 dimensions = 2,912 ratings (*derived*; the page text gives a different rater count, which I could not reconcile, so I take 3 raters per item as derived). Round I alpha 0.50, round II 0.80 after discussing gaps of 2 or more | *verified* (HTML read) |
| [Shen and Wan, OpinSummEval (arXiv 2310.18122)](https://arxiv.org/abs/2310.18122) | Aspect relevance, self-coherence, sentiment consistency, readability ("fluent and informative") | 1 to 5, two raters, batches of 10 summaries. 100 Yelp items x 14 models = 1,400 summaries. Cohen's kappa 0.78 to 0.91 by dimension | *verified* (HTML read; last 3,700 characters not read) |
| [Bražinskas, Lapata, Titov, EMNLP 2020 (arXiv 2004.14884)](https://arxiv.org/abs/2004.14884) | Best-worst on fluency, coherence, non-redundancy, informativeness ("how much useful information about the product does the summary provide?"), sentiment. Separate content-support task | See 2.2. | *verified* (HTML read) |
| [Bhaskar, Fabbri, Durrett, ACL Findings 2023 (arXiv 2211.15914)](https://arxiv.org/abs/2211.15914) | Factuality (1 to 3), faithfulness (1 to 5), relevance (1 to 5), representativeness (1 to 3; is the more popular of two opposing opinions conveyed) | 50 items per dataset, the three paper authors rating independently. Fleiss kappa 0.64 and 0.49 on one dataset, 0.15 to 0.53 on the other | *verified* (HTML read) |
| [Hosking, Tang, Lapata, ACL 2023 (arXiv 2305.11603)](https://arxiv.org/abs/2305.11603) | Informativeness, conciseness and non-redundancy, coherence and fluency; pairwise preference with a reference summary shown | Mechanical Turk, 3 per item, no agreement reported. The authors call it "only indicative" where the reference is not grounded in the reviews | *verified* (HTML read) |
| [SEAHORSE, Clark et al. (arXiv 2305.13194)](https://arxiv.org/abs/2305.13194) | Six yes/no/unsure questions: comprehensible, repetition-free, grammatical, attribution ("all the information in the summary is fully attributable to the source article"), captures the main ideas, concise | Trained paid raters. 6 languages (German, English, Spanish, Russian, Turkish, Vietnamese). Not opinion summaries; Thai is not one of the languages | *verified* (HTML read) |

What repeats across them (*my inference*): faithfulness, coverage or relevance, sentiment consistency (opinion-specific) and fluency appear in most. Specificity (is it generic) is in SummEval-Op and, as "genericity", in Bhaskar et al.; it matters for the template floor, which is generic by design.

### 1.3 Faithfulness, defined

- [Maynez et al., ACL 2020 (arXiv 2005.00661)](https://arxiv.org/abs/2005.00661), *verified*. A summary is hallucinated if it has a span unsupported by the input. "Paraphrases or any information that can be inferred from the document" do not count. Intrinsic: misrepresents the source. Extrinsic: adds content the source does not support, even if true. Raters marked unfaithful spans and labelled each intrinsic or extrinsic.
- [FRANK, Pagnoni et al. (arXiv 2104.13346)](https://arxiv.org/abs/2104.13346), *verified*. Splits factual errors into types and argues factuality "should be modeled as a multi-dimensional construct and not a label". Three crowd workers per sentence: factual vs not, Fleiss kappa 0.58; error category kappa 0.39; one expert against the crowd majority on 201 items, Cohen's kappa 0.86.

## 2. The scale, what it costs a rater, and how reliable it is

### 2.1 Likert (1 to 5)

- Most common in the papers above. Agreement figures: SummEval crowd 0.49 and experts 0.41, then 0.71 after a second round; SummEval-Op 0.50 then 0.80 after discussion; OpinSummEval 0.78 to 0.91 (two trained raters, batches of 10); Bhaskar et al. 0.15 to 0.64 (three authors, "relevance" and "faithfulness" lowest on the generic data set). *verified*.
- The numbers that look good (0.80 and above) came from a second round where raters saw each other's scores or discussed gaps. One rater cannot do that (*my inference*).
- van der Lee et al. ([INLG 2019](https://aclanthology.org/W19-8643/), full text decoded) say 7-point scales with clear verbal anchors "seem best for most tasks" and 5-point scales are the most used. They also say to use separate criteria rather than one overall judgement and to define each. *verified* for the paper. I did not read the 2021 journal version.
- Rating-scale problems from [Kiritchenko and Mohammad, ACL 2017](https://arxiv.org/abs/1712.01765) (*verified*, ar5iv read): different raters give the same item different scores; the same rater is inconsistent (37% of repeated judgements differed, by 1.27 points on average on a -4 to 4 scale, and inconsistency grew with the time between annotations); raters favour part of the scale. That study scored words for sentiment intensity, not summaries.
- [Gillick and Liu 2010](https://aclanthology.org/W10-0722/) (*partial*, search result only): non-expert judges disagreed with experts and with each other on summaries. SummEval cites it.

### 2.2 Counting claims (support) and points (coverage)

- **Content support** in Bražinskas et al. (*verified*): each summary sentence is judged by 3 workers as full ("all the content is reflected in the reviews"), partial or no support. They report the share of each label (for example 22.76% "no" for one model against 26.67% for another on Amazon). No agreement figure is reported.
- **Atomic Content Units (ACU)**, [Liu, Fabbri et al., ACL 2023 (arXiv 2212.07981)](https://arxiv.org/abs/2212.07981), read through the first 100,000 of 162,000 characters. *verified* for what follows. The authors write the facts of a reference summary as atomic units; raters then mark each as present or not in a system summary (binary). The score is the share found. Agreement (Krippendorff's alpha) 0.7571 at the summary level; the 1 to 5 protocols they compared scored 0.22 to 0.35, and SummEval's crowd average was 0.49. Writing the units took 2 to 5 minutes per reference. The paper warns that scoring without a reference "strongly correlates with input-agnostic, annotator preference" and with summary length (correlation 0.833 and 0.875 in their data).
- **Lite pyramid and Pyramid** (Nenkova and Passonneau 2004; Shapira et al. 2019): the ancestors of ACU. I saw them only as cited in the ACU abstract. *partial*.
- **Fine-grained faithfulness**, [LongEval, Krishna et al. (arXiv 2301.13298)](https://arxiv.org/abs/2301.13298), abstract only (*partial*): judging smaller units (clauses) cut the spread between raters (standard deviation from 18.5 to 6.8), and annotating half of the units gave scores correlated at 0.89 (Kendall's tau) with annotating all.
- Bhaskar et al.: entailment-based "support set" counts, not a person's count. See 5.

### 2.3 Pairwise "which is better" and best-worst

- **Best-worst scaling** (Kiritchenko and Mohammad 2017, *verified*): raters pick the best and worst of 4. Split-half reliability (Spearman) 0.98 for best-worst against 0.95 for a rating scale with the same total of 20 annotations per item. It reached 0.95 with about 30% of the annotations. The gap was bigger on hard cases (negated phrases 0.91 against 0.78). The paper gives no time or cost per annotation and says cognitive load is beyond its scope.
- Bražinskas et al. use best-worst on 4 summaries (their model, LexRank, human, one more), with 5 workers per tuple on Amazon and 3 on Yelp; score is share chosen best minus share chosen worst. They chose it because it is "known to produce more reliable results than ranking". Whether system names were hidden is not stated. *verified*.
- **Pairwise preference**: [Belz and Kow, INLG 2010](https://aclanthology.org/W10-4201/) (*partial*, abstract and search text): preference judgements gave better self-consistency and inter-rater agreement than rating scales, and more significant differences, on fluency and clarity. [RankME, Novikova et al. NAACL 2018](https://arxiv.org/abs/1803.05928) (*partial*, abstract): combining continuous scales with relative comparison improved reliability.
- Preference says which is better, not why or how far from good (*my inference*). A floor can win a pairwise comparison and still be bad.

### 2.4 Cost for this setup (*derived*)

8 summaries per restaurant (6 models plus 2 floors) x 20 restaurants = **160 summaries**.

| Scheme | Judgements | Note |
|---|---|---|
| 4 dimensions x 1 to 5 per summary | 640 | One per dimension |
| Claim-level: each bullet labelled supported / partial / not | up to 800 (160 x 5 bullets) | Fewer in practice; templates may have fixed length |
| Coverage: tick each planted main point as present | main points per restaurant x 160 | Needs the list of main points first (see 7) |
| All pairs per restaurant | 28 x 20 = 560 | One judgement each |
| Best-worst, 4-tuples, 2N tuples per restaurant (N = 8) | 16 x 20 = 320 | Follows Kiritchenko's 2N design; they note 1.5N to 2N is typical |

## 3. Practice that cuts bias

| Practice | Evidence | Status |
|---|---|---|
| Hide which method wrote a summary | SummEval-Op raters had model identities hidden. SummEval and van der Lee do not use the word "blind"; van der Lee says order and learning effects need counterbalancing or random order and "properly report this". Bhaskar et al. do not say whether summaries were shuffled or blinded | *verified* |
| Shuffle the order | SummEval randomised grouping and order per rater. Bražinskas et al. showed the reviews "in a random order". van der Lee: "in most cases, randomising the order of examples should be sufficient"; full counterbalancing of 4 items needs 24 orders | *verified* |
| Written guide with examples | SEAHORSE: detailed instructions with positive and negative examples in the target language, a 109-item gold set, 20 to 30 trial ratings, then feedback. van der Lee: a practice trial with very good and very bad outputs "allows participants to calibrate". SummEval: instructions only, no formal training | *verified* |
| Group the summaries of one source together | SummEval's groups of five per article; OpinSummEval batches of 10 | *verified* |
| Define each dimension separately | van der Lee: "Use separate criteria rather than an overall quality assessment" and "properly define the criteria". SummEval's crowd could not tell the four dimensions apart | *verified* |
| Do not show other raters' scores first | SummEval's second round let experts see first-round scores and the authors note this could pull scores toward the average | *verified* |
| Watch length | ACU paper: reference-free ratings correlate with summary length (0.83 to 0.88). SummEval-Op: GPT-4 as judge scored poorly on relevance, "attributed to it covering too many details" | *verified* |
| How many summaries per person | van der Lee: fatigue and practice effects appear over a long task; shorten the task, which needs more raters. No number given. A search found only other-field numbers (a soft cap of 40 to 50 items per session in one meme dataset, which gives no measured quality curve) and a Mechanical Turk study that reported steady quality over long runs | *verified* for van der Lee; the rest *unverified* (search snippets) |

Applied to this setup (*my inference*): 160 summaries is a lot for one person. Scoring one restaurant at a time (its reviews, then its 8 shuffled summaries with method names hidden) matches SummEval's grouping. Shuffle restaurant order too, and stop between sessions.

## 4. One rater only

- **What agreement checks exist.** (a) Re-score a random sample after some days (intra-rater). (b) A second person on a subset (inter-rater). Both are standard in the papers: SEAHORSE re-rated 8,920 duplicated annotations; FRANK checked the crowd against one expert on 201 items (Cohen's kappa 0.86); the Bhaskar et al. study used three authors. *verified*.
- **What the statistics are.** SummEval, SummEval-Op, ACU and SEAHORSE report Krippendorff's alpha; OpinSummEval reports four (Cohen's kappa, Gwet's AC1, Fleiss' kappa, alpha) and shows they differ (AC1 stayed above 0.85 where kappa fell to 0.77). Kappa can drop when one label is very common (*my inference*; I could not read McHugh 2012, which I meant to cite). van der Lee: "Report the Inter-Annotator Agreement score with confidence intervals, plus a percentage agreement", recruit at least 2 raters "more is better", and note that only 12.5% of the NLG papers they surveyed reported agreement, mostly 0.3 to 0.5. *verified*.
- **What a person re-scoring themselves shows.** Kiritchenko and Mohammad measured it: 37% of repeated judgements differed on a fine scale, growing with the gap in time. A coarse count (supported / not) should be steadier, but I found no study that measured intra-rater agreement for summary support (*my inference*).
- **Underpowered comparisons.** [Card et al., EMNLP 2020](https://arxiv.org/abs/2010.06595) (*verified*, abstract page): typical human rating designs are underpowered to detect small differences between models. With 20 restaurants, a gap of a few tenths of a point between two small models is unlikely to be real (*my inference*; the same limit as the paired bootstrap already chosen in the baseline note).
- **What one score honestly claims** (*my inference*): the order and rough gaps by this person's reading on these invented reviews. It does not say how readers in general would rate the summaries, and it says nothing about real restaurants. The Bhaskar et al. authors state the same limit for three author-raters on 50 items ("done once by the authors").

## 5. Automatic scores beside a human score

### 5.1 ROUGE and similar

- SummEval (news): high-order ROUGE correlated moderately with consistency and fluency at system level (ROUGE-3 0.7059 on consistency; ROUGE-L lower), weakly with coherence and relevance. The authors say the high consistency numbers may reflect low abstractiveness of the models. *verified*.
- SummEval-Op (reviews, summary level, Spearman): ROUGE-1 from -0.30 to -0.44 across the seven dimensions; BERTScore -0.28 to -0.51; SummaC 0.18 to 0.30. *verified* (as reported; the negative sign is unexpected and I did not look into why).
- OpinSummEval (reviews, Kendall): ROUGE-1 and ROUGE-L between about -0.29 and 0.14 on aspect relevance and sentiment consistency; "None of them exhibits a high correlation with human evaluations." Best was BARTScore (system level 0.46 to 0.77), summary level 0.22 to 0.34. *verified*.
- Bhaskar et al. (Spearman with human, 50 items): ROUGE 0.05 on factuality and -0.03 on faithfulness, against 0.36 and 0.29 for their entailment-based scores. *verified*.
- **ROUGE needs a reference summary.** The setup lists none; someone would have to write one per restaurant (*my inference*). ACU also needs references.

### 5.2 Faithfulness by NLI

- Maynez et al.: entailment correlated with human faithfulness at Spearman 0.431 against 0.197 for ROUGE-1, but "can be gamed" (a document's first sentence is always entailed by the whole), so they pair it with reference-based scores. *verified*.
- FRANK: "all metrics exhibit low correlations with human judgements of factuality"; entailment metrics did much worse on the abstractive XSum than on CNN/DM. *verified*.
- Bhaskar et al. validated their entailment pipeline only for precision (a person checked 100 entailed pairs; kappa 0.56) and say "there is room for stronger metrics". *verified*.
- **Thai.** XNLI includes Thai (15 languages, 7,500 human-annotated dev and test pairs in total; full text decoded) so multilingual NLI models can be tried in Thai. *verified*. But XNLI is sentence pairs from general text, not summary against 7 reviews. I found no published test of NLI faithfulness on Thai summaries or Thai reviews. *unverified*.

### 5.3 LLM as judge

- English: [Zheng et al. (arXiv 2306.05685)](https://arxiv.org/abs/2306.05685) (*verified*, abstract): strong judges reach over 80% agreement with people on chat answers, and show position bias, verbosity bias and self-enhancement bias (favouring their own style). SummEval-Op: prompt-based judges reached Spearman 0.50 to 0.82 by dimension (about 0.70 average for Op-I-Prompt on GPT-3.5; Mistral-7B averaged about 0.66, derived from their table), against the people's own average-annotator correlation of 0.80 to 0.93. English reviews only, 8 reviews per product, which the authors call "a major limitation". *verified*.
- Across languages: [Hada et al., EACL Findings 2024 (arXiv 2309.07462)](https://arxiv.org/abs/2309.07462) (*verified*, ar5iv read) found a GPT-4 judge leaned toward top scores in non-English languages, especially non-Latin scripts, and recommend calibrating "with a set of human-labeled judgments in each language before deployment", temperature 0, one metric at a time; few-shot examples and longer instructions did not remove the bias. **Thai was not among its languages.**
- 2026 INLG meta-evaluation of three open judges on cross-lingual summarization, 14 languages, 4 criteria (faithfulness, coverage, naturalness, coherence; [paper](https://aclanthology.org/2026.inlg-long.59.pdf), full text decoded): language-dependent agreement gaps of 18 to 26 percentage points between best and worst language; the two Qwen3 judges over-scored; prompt tweaks did not reliably help; "require target-language validation before deployment". I found no mention of Thai in its text. *verified*; whether Thai is among its 14 languages is *unverified*.
- [Fu and Liu (arXiv 2505.12201)](https://arxiv.org/abs/2505.12201) (*partial*, abstract): across 25 languages, five models, judgement consistency averaged Fleiss' kappa about 0.3, worst in low-resource languages. Whether Thai is included is unknown.
- **Thai directly.** [Limkonchotiwat et al. (arXiv 2504.05898)](https://arxiv.org/abs/2504.05898) (*verified*, appendix read): Gemini 2 and GPT-4o as judges of Thai dialect fluency failed to match human fluency scores (Spearman 53.6 for Gemini 2 on Lanna, "preliminary"); they dropped the LLM judge. This is dialect fluency, not standard Thai faithfulness, and the paper does not test Central Thai as judge. The Thai LLM leaderboard's judge has no human-agreement check that I saw (*unverified*, search snippet).

### 5.4 ROUGE in Thai specifically

Thai has no spaces, so ROUGE needs a word segmenter, and the choice changes the score. The XL-Sum repo's multilingual ROUGE module lists `thai` among its word-segmentation languages and accepts your own tokenizer (README, *verified*; I did not read the code to see which Thai segmenter). The ThaiSum repo says "there are not clear word/sentence delimiters in Thai language" and "using different tokenization engines may result in different segment of words/sentences" (it used PyThaiNLP newmm; *verified*). mLongT5 reportedly replaced the XL-Sum tokenisation for Thai with its own SentencePiece model (*partial*, search result only). Scores are comparable only with one fixed segmenter (*my inference*).

### 5.5 Why not rely on them alone

- Each automatic score measures one thing: overlap with a reference (ROUGE), support by the sources (NLI), or a model's impression (judge). None measures coverage of the planted main points (*my inference*).
- On reviews the overlap scores were near zero or negative against people (5.1).
- NLI and judges are untested in Thai on summaries (5.2, 5.3). A judge may favour long summaries and its own style (Zheng; ACU paper), and the 6 models are what it would be judging.
- Use them as a second opinion only after checking they agree with the person's scores on this set (my recommendation, following Hada et al.).

## 6. What this suggests for the ticket (*my recommendation*)

1. **Score per claim and per main point, not one number per summary.** Label each bullet supported / partly / not supported by the reviews (Bražinskas et al.; SEAHORSE attribution). Mark each main point of the restaurant as present or absent (ACU style). Add sentiment consistency as one check: does the direction of each bullet match the consensus. Keep fluency as a single 1 to 5 or yes/no. This follows the dimensions most opinion rubrics share (1.2).
2. **Make the main-points list from the Answer key**, which already holds an overall and five aspect polarities per review. The aspects most reviews agree on are the main points. This ties coverage and sentiment to a check made before any model ran. It needs the list to be fixed first; whether it is a good list is open (see Gaps).
3. **Use a pairwise or best-worst "overall" step only as a tie-break**, if at all: 4-tuples per restaurant is 16 judgements, 320 in all (derived).
4. **Hide, shuffle, guide.** Method names hidden (SummEval-Op), order shuffled (SummEval, van der Lee), reviews shown with the summaries, a written guide with a good and a bad example of each label, 3 to 5 trial restaurants first (SEAHORSE style), one restaurant per sitting.
5. **Report the person's own consistency.** Re-score a random sample of the 160 summaries after at least a few days, report percent agreement and an agreement statistic with an interval, and a second person on a small subset if one can be found. Say plainly that the score is one person's reading.
6. **Show the floors in every table.** A template or extractive summary is faithful by construction (extractive) or generic by design (template), so it tests whether the scheme can tell "safe but empty" from "useful". Faithfulness alone would favour the floors (*my inference*; SummEval notes high consistency scores may reflect low abstractiveness).
7. **Automatic scores beside, never instead.** Run a Thai NLI or LLM judge only if its scores can be compared with the person's on the whole set; report that comparison. ROUGE only if someone writes references, with a fixed Thai segmenter.

## 7. Gaps

- **No Thai evidence for any of this.** No Thai summary rubric, no Thai NLI faithfulness test on summaries, and no Thai LLM judge validation on standard Thai were found. The only Thai judge result is about dialect fluency.
- **No head-to-head test of claim counting against 1 to 5 against pairwise on opinion summaries.** The comparisons I read are on other tasks (word sentiment, news, chat) or on different dimensions. My ranking of the options is an inference from separate studies.
- **No per-session limit for summary scoring.** van der Lee names fatigue but gives no number.
- **Intra-rater agreement for summary support labels is unmeasured** in anything I read. Kiritchenko's 37% is for word intensity ratings.
- **How to build a good main-points list.** ACU writes it from a reference summary by hand (2 to 5 minutes each). Deriving it from the Answer key aspect labels is my idea, not a published method.
- **Not read in full:** the 2021 journal version of van der Lee et al.; the ACU paper (first 100,000 of 162,000 characters); the end of OpinSummEval; the Belz and Kow, RankME, Gillick and Liu, LongEval, Zheng, Fu and Liu and Card papers (abstract or search text only). McHugh 2012 (kappa) was blocked, so I cite no kappa thresholds. Landis and Koch's thresholds were not checked.
- **Unreconciled:** the SummEval-Op page text gives a rater count that does not fit its own 2,912 ratings; I used 3 per item (derived). The Hada et al. abstract says eight languages and the body lists nine.
- **Unread pointers:** the XL-Sum Thai segmenter library; SEAHORSE's reference list for multilingual faithfulness metrics (mFACE); the INLG 2026 judge paper's language list.
- No model or paid API was called. The only code I ran was a small script to pull text out of three PDFs.
