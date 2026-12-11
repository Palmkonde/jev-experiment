# Baseline scoring on a small set, and public Thai sentiment sets

Research date: 2026-12-09. Web pages, papers and dataset cards were read on this date.

Question A: how should simple "floor" methods (always-majority, stars only, Thai word list with negation rules) be scored on about 140 invented Thai delivery reviews, so that "a model beats the baseline" means something? Question B: is the public Thai set `wisesight_sentiment` worth running as a second check?

Labels used below:

- *verified*: I read the source that owns the claim.
- *partial*: I read only part of the source, or the text was garbled when extracted.
- *unverified*: I could not check it.
- *my inference* / *my recommendation*: my own judgement, not a fact from a source.

Plain words used below. A **class** is one possible label (positive, neutral, negative, mixed). The **Answer key** is the person-written correct labels (see `intent-search/GLOSSARY.md`). A **baseline** is a simple method any real model must beat. Context: `research/reviews/delivery-sentiment-analysis.md` sections 2.1, 2.3, 4.2 and 5.2.

## Short answer

**A. Scoring.**

- **Scores are counted across the whole set, per class, not per review.** Precision, recall and F1 are computed for each class from counts over all reviews. Macro-F1 is the plain average of the per-class F1 values. Micro-F1 equals accuracy in this single-label case. *verified* (scikit-learn).
- **Macro-F1 exposes a lazy baseline; accuracy hides it.** Worked example in A1: two systems both get 80% accuracy, but macro-F1 is 0.30 for "always positive" and 0.79 for the other.
- **SemEval scores polarity as accuracy with the aspects given, and scores "is the aspect there" separately as F1.** Its baselines are majority, n-gram SVM and nearest-sentence vote. I saw no word-list baseline in the three papers. *verified*.
- **With 140 reviews, expect about plus or minus 0.08 on macro-F1** in a four-class case (*my inference*, from a small simulation I ran; see A3). The papers behind the method say to report an interval and to test differences on the same items (paired bootstrap).
- **Kappa between key-writers is common but not universal.** The three SemEval papers report agreement as percentages (accuracy or F1), not kappa. One writer is normal in practice; the usual fix is a second person on a small subset. *verified*.

**B. Wisesight.**

- **What it is:** 26,737 Thai social-media messages (about 2016 to early 2019), labelled positive / neutral / negative / question by outsourced annotators, **CC0** licence. Restaurants are named as a main topic. No agreement figure and no count of food messages. *verified*.
- **Worth running?** Yes, as a cheap second check, **for the overall label only**. Drop "question" messages and use three classes. It cannot score aspects or "mixed". Mapping risks are in B2 (*my inference*).
- **What it adds:** text we did not write, labelled by someone who is not the key-writer, with published scores to compare against. It does not tell us about delivery reviews.
- **wongnai_reviews:** labels are the writers' own stars, **LGPL-3.0**. Useful only as another stars-vs-text check, not as a sentiment key.
- **Public Thai aspect set on food or delivery with a usable licence: I found none.** One machine-translated Thai restaurant set exists (M-ABSA). See B5.

## A. Scoring the baseline on a small set

### A1. What the scores mean (scikit-learn)

All definitions are from the [scikit-learn model evaluation guide](https://scikit-learn.org/stable/modules/model_evaluation.html) (*verified*; read on 2026-12-09).

| Term | Meaning | Source wording |
|---|---|---|
| **Precision** (per class) | Of the reviews the system called this class, how many really are. `tp / (tp + fp)` | "the ability of the classifier not to label as positive a sample that is negative" |
| **Recall** (per class) | Of the reviews that really are this class, how many the system found. `tp / (tp + fn)` | "the ability of the classifier to find all the positive samples" |
| **F1** (per class) | Harmonic mean of precision and recall. Best 1, worst 0. | "weighted harmonic mean of the precision and recall" |
| **Macro-F1** | Plain mean of the per-class F1 values. | "mean of the binary metrics, giving equal weight to each class" |
| **Weighted-F1** | Mean of per-class F1, each weighted by how many true reviews the class has. | "weighted by its presence in the true data sample" |
| **Micro-F1** | Add up tp, fp, fn over all classes first, then compute one F1. | "gives each sample-class pair an equal contribution" |

- **Per review or per class?** Per class, over the whole set. The guide says "the data is treated as a collection of binary problems, one for each class". A single review has no F1. *verified*.
- **Micro-F1 is accuracy** when every review has exactly one label: "'micro'-averaging in a multiclass setting will produce precision, recall and F that are all identical to accuracy". *verified*.
- **Caveat on macro:** it "will over-emphasize the typically low performance on an infrequent class". So a class with 9 reviews moves macro-F1 as much as one with 70. *verified*.
- **Empty class:** F1 is undefined when a class has no true and no predicted reviews. By default scikit-learn scores it 0; the `zero_division` option changes that. *verified*.
- **Balanced accuracy** is the average of per-class recall. For an always-one-class system it falls to "1/n_classes". *verified*. It is a simpler cousin of macro-F1.
- **Two versions of macro-F1 exist** (mean of F1 values, or F1 of the mean precision and recall). scikit-learn uses the first. It says both "can be seen in the literature but are not equivalent". State which one you use. *verified*.

**Worked example** (computed by me with plain Python; the arithmetic is simple enough to check by hand). 10 reviews, 3 classes. The answer key has 8 positive, 1 neutral, 1 negative.

| System | Predictions | Accuracy (= micro-F1) | F1 pos / neu / neg | Macro-F1 | Weighted-F1 |
|---|---|---|---|---|---|
| A: always positive | pos x10 | **0.80** | 0.89 / 0 / 0 | **0.30** | 0.71 |
| B: 6 of 8 positives right, the other 2 called neutral; neutral and negative review both found | pos x6, neu x3, neg x1 | **0.80** | 0.86 / 0.50 / 1.00 | **0.79** | 0.84 |

- A: positive has 8 true positives and 2 false positives, so precision 0.8, recall 1.0, F1 0.89. Neutral and negative are never predicted, so their F1 is 0. Macro = (0.89 + 0 + 0) / 3 = 0.30.
- B makes the same number of mistakes (2) and gets the same accuracy, but it finds the rare classes. Macro-F1 shows it; accuracy does not.
- **Real-data version** (*my arithmetic* from the dataset card's test counts, B1): always-"neutral" on Wisesight's test set gets 1,453 / 2,671 = 54.4% accuracy but macro-F1 of only 0.18 over four classes.

**For our aspect labels** (*my inference*): each (review, aspect) pair is one item. With 140 reviews and 5 aspects that is 700 items, but most are "not mentioned", so that class would dominate. Report one table per aspect and one pooled table, and show the "not mentioned" class on its own line.

### A2. How SemEval ABSA scores polarity and what its baselines are

The three papers: [SemEval-2014 Task 4](https://aclanthology.org/S14-2004/) (restaurants, laptops), [SemEval-2015 Task 12](https://aclanthology.org/S15-2082/) (restaurants, laptops, hotels), [SemEval-2016 Task 5](https://aclanthology.org/S16-1002/) (many languages and domains). I read all three full texts (*verified*), except where noted.

| Point | 2014 | 2015 | 2016 |
|---|---|---|---|
| Polarity labels | positive, negative, neutral, **conflict** (both positive and negative about one target) | positive, negative, neutral. Neutral now means only "mildly positive or mildly negative". **Conflict dropped.** | positive, negative, neutral, conflict (conflict used in the text-level subtask) |
| Polarity metric | **Accuracy**: "number of correctly predicted ... labels ... divided by the total number" | Accuracy, same definition | Accuracy, same definition |
| Aspect detection metric | F1 | F1, micro-averaged | F1, micro-averaged |
| Polarity scored with... | gold aspect terms/categories **given** to the system (Phase B) | gold aspect categories given | gold aspect categories given |

- **"Aspect not mentioned" is not a polarity class.** In all three, a sentence's tuple list contains only aspects that are present. Polarity is scored only on those, with the aspects handed to the system. Whether an aspect is present at all is a separate task, scored by F1. *verified*. In 2015 and 2016 a target that is only implied gets the value "NULL" (for example "Everything was wonderful." is a general-restaurant item with a positive label); that NULL is about the *wording*, not about a missing aspect.
- **Overall label (2016):** each review also gets an overall label for the target entity ("restaurant#general"), "even if it was not included in the sentence-level annotations". Mixed opinions: "the dominant sentiment had to be identified", and "conflict" if no side dominates. This is the closest match to our "mixed". *verified*.
- **Baselines used:**
  - **Majority:** assign the most frequent training-set polarity to every item (2014 and 2015 name it explicitly).
  - **Nearest-sentence vote (2014):** find the k training sentences most similar (Dice word overlap) and take their most frequent polarity.
  - **n-gram SVM (2015, reused in 2016):** a linear SVM on unigram features plus the category.
  - **No word-list baseline** in the baseline sections. Word lists (MPQA, Bing Liu) appear only inside participant systems. *verified*.
- **Baseline numbers** (*partial*: the PDF tables extracted with columns run together; I read the first column as laptops, the second as restaurants):
  - 2014 aspect-term polarity: laptops baseline 51.37 / majority 52.14; restaurants 64.28 / 64.19.
  - 2015 polarity: SVM baseline 69.96 / 63.55; majority 57.00 / 53.72.
  - The best systems scored about 79 to 83 in these tables. The 2015 text notes that positive was much more frequent in the restaurant training set than the test set, "which may have led to biased models".
- **Agreement in the papers:** see A4.

**What this means for us** (*my inference*): our key has "not mentioned" and "mixed" as labels, which SemEval treats differently. Score two things separately. (1) Is the aspect mentioned? (F1 for "mentioned" vs "not mentioned".) (2) Given the key says it is mentioned, what polarity? (accuracy plus per-class F1). Then, if wanted, one combined five-way score. SemEval has no training set here to take the "majority" from; we would take it from the key itself. That lets the floor peek at the answers, which makes the floor slightly harder to beat, a safe direction.

### A3. How uncertain is a macro-F1 on about 140 reviews?

What the primary sources say (all *verified*, full text read):

- **Koehn (2004), [bootstrap resampling](https://aclanthology.org/W04-3250/):** to get an interval for a score that is not a simple average (such as BLEU, and equally macro-F1), draw many new test sets of the same size **from your one test set, with replacement**, score each, drop the top and bottom 2.5%, and the rest is a 95% interval. In his check the nominal 95% interval was right 97% of the time on 300-sentence sets. His summary: "Even for small test sizes of only 300 sentences" the method can give assurances. He also describes **paired bootstrap resampling**: score two systems on the same resampled sets and count how often one wins; if it wins 95% of the time, "it is better with 95% statistical significance". 1000 resamples is his example.
- **Berg-Kirkpatrick, Burkett and Klein (2012), [An Empirical Investigation of Statistical Significance in NLP](https://aclanthology.org/D12-1091/):** recommend the paired bootstrap because "any evaluation metric can be used" and it "makes relatively few assumptions"; "it should be considered a good practice to include statistical significance testing results". They also show test-set size matters most: on 100 parsing sentences the score gap needed for significance was 3.00 F1, on about 24,000 sentences 0.22 F1.
- **Card et al. (2020), [With Little Power Comes Great Responsibility](https://aclanthology.org/2020.emnlp-main.745/):** "underpowered experiments are common"; small test sets mean "most attempted comparisons" will not reliably detect real differences, and significant findings are likely to be exaggerated. *Verified* for the abstract and framing; I did not read the power calculations in detail.
- **I found no primary source that gives a rule such as "N reviews are enough for macro-F1".** The papers above are about method, not a magic number.

**My own simulation** (*my inference*; code not kept in the repo). I made 140 fake reviews with four classes at 50 / 15 / 25 / 10 percent, and a system that is right about 70% of the time. Three runs gave these 95% bootstrap intervals for macro-F1: 0.72 (0.63 to 0.79), 0.68 (0.59 to 0.77), 0.76 (0.68 to 0.83). **That is about plus or minus 0.08 to 0.09.** The rarest class had 9 to 14 reviews. Real systems and real classes will differ, but the order of magnitude should hold.

**Recommendation: a simple honest way to show uncertainty** (*my inference*, built on the methods above):

1. Always show the **counts** next to each score (how many reviews per class, and tp / fp / fn). A class with 9 reviews gets a note.
2. Show a **95% bootstrap interval for macro-F1** for every method, floor and model alike. 1000 to 2000 resamples. Resample **reviews**, not (review, aspect) cells, because the five aspects of one review are not independent. Because reviews of one restaurant may share wording, also run a version that resamples whole restaurants and say whether the interval widens.
3. For model-vs-floor, use the **paired bootstrap on the difference** of macro-F1, on the same resampled reviews.
4. For LLMs, which can answer differently on each run, repeat the runs and report the spread as a separate number (the delivery note already plans this).

**A fair definition of "beats the baseline"** (*my inference*): a method beats the baseline if, against the **strongest** of the three floor methods (not the weakest), the 95% paired-bootstrap interval of the macro-F1 difference is **above zero**; and it is not clearly worse than the floor on any single class's recall. If the interval includes zero, report "no clear difference at this size". With 140 reviews a gap smaller than about 0.08 will often fall in that case. Fix the rule, the class list and the random seed **before** running any model.

### A4. Do key-writers measure agreement (Cohen's kappa)?

- **What kappa is.** A chance-corrected agreement score between two annotators. scikit-learn: it "is intended to compare labelings by different human annotators, not a classifier versus a ground truth"; "above .8" is "generally considered good"; it works for single-label problems but "not for multilabel problems ... and not for more than two annotators". *verified*. (I did not read Cohen's 1960 paper, the original.)
- **Is it standard?** Common, not universal. [Artstein and Poesio (2008)](https://aclanthology.org/J08-4004/) note that "not all annotation projects include a formal test of intercoder agreement", and that many report only percentage agreement. *verified*.
- **What they say about a single annotator.** "The most common application of agreement measures in CL is to infer the reliability of a large-scale annotation, where typically each piece of data will be marked by just one coder, by measuring agreement on a small subset of the data which is annotated by multiple coders." *verified*. So one writer is normal; the check is a multi-coder subset.
- **Pitfalls.** With skewed classes, chance agreement is high, so "chance-corrected agreement may be low even though" raw agreement is high (the "prevalence" problem). In the content-analysis tradition, K above .8 is "good reliability" and .67 to .8 allows "tentative conclusions"; the paper reports that Krippendorff later called even .8 "a pretty low standard". Treat any cut-off as a convention, not a law (my reading). *verified* for the quotes.
- **What the SemEval papers did** (*verified*): none reports kappa. 2014: two annotators, a third to settle disagreements; one annotator checked the earlier labels and the paper reports 87% accuracy for polarity and 92% F1 for categories against them. 2016 Spanish: 4 annotators labelled 50 texts; F1 agreement 91% (targets), 88% (categories), 80% (full tuples), then the rest was split among them. 2015: annotator B checked annotator A's work; I saw no agreement figure.
- **Recommendation for one writer** (*my inference*):
  1. Say plainly in the report that the key is **one person's judgement**. Scores mean "agrees with this person", not "is correct".
  2. Have a **second person label a subset** (about 30 to 50 reviews, with every class and every planted case type present) and report raw agreement plus kappa, per field, with counts. If no second person exists, have the same person **relabel after a gap** (a weaker check; call it self-consistency, not agreement).
  3. After the first model run, **re-read every disagreement** with the key. Some will be key errors. Record which were changed.

## B. The public Thai set: wisesight_sentiment

### B1. What it is

All from the dataset's own [repository README](https://github.com/PyThaiNLP/wisesight-sentiment) (v1.1, 7 Nov 2024) and its [Hugging Face card](https://huggingface.co/datasets/pythainlp/wisesight_sentiment), read 2026-12-09, unless noted. *verified*.

| Item | What the owners say |
|---|---|
| Size | 26,737 messages (README). The Hugging Face version has 26,703 rows: train 21,628, validation 2,404, test 2,671. The README says the Hub's older copy `wisesight_sentiment` uses "the earlier version". |
| Years | "Approximately 2016 to early 2019, with a small amount from other periods." |
| Source | Public websites, blogs and social networks. Facebook: "public comments on public pages". No private messages, groups or chats. Informal Thai, "with some news headlines and advertisements". |
| Topics | "Mixed, with a majority focusing on consumer products and services (restaurants, cosmetics, drinks, cars, hotels)", plus some current affairs. **No count of restaurant or food messages, and no topic field.** |
| Labels | positive, neutral, negative, question. Counts (README): neutral 14,561, negative 6,823, positive 4,778, question 575. Test split: neutral 1,453, negative 683, positive 478, question 57. |
| How labelled | Human annotators, "outsourced annotators hired by Wisesight" (card). "A human annotator put his/her best effort to assign just one label, out of four." The annotator sometimes saw an image or other context that is **not** in the corpus, and "may have to rely on his/her own world knowledge and just guess" when context is missing. |
| Label rules | Agreement, enjoyment, satisfaction are positive; disagreement, sadness, disappointment negative. "Showing interest in a topic or in a product is counted as positive", even in a question. Saying another product is better is negative. News and general information "tend to be counted as neutral". |
| Annotator agreement | **None stated** in the README or the card. *verified* (absence). |
| Licence | CC0 1.0 (public domain) for the dataset. The card adds: "copyright of each message content belongs to the original poster". |
| Edits | Names and phone numbers masked; exact duplicates, messages over 2,000 characters and non-Thai messages removed; misspellings kept. |
| Limits the authors state | "does not claim to be a statistically representative sample of the Thai language register"; messages can be ambiguous; misspellings make word splitting hard; annotators' labels "do not necessarily reflect their personal opinions"; Wisesight "does not necessarily endorse the labels"; anonymisation may miss some personal data. |
| Origin | Made for an in-class Kaggle competition at Chulalongkorn University. The README links no paper for the corpus itself; the WangchanBERTa paper ([arXiv 2101.09635](https://arxiv.org/abs/2101.09635), Table 4) uses it as a 4-class benchmark with the 21,628 / 2,404 / 2,671 split. |
| How to load | The Hub repo holds parquet files (train, validation, test) with fields `texts` and `category` (0 pos, 1 neu, 2 neg, 3 q), so the standard Hugging Face `datasets` loader should read it (*my inference*; the card shows no load line and **I did not run it**). The GitHub repo also has plain text files, one message per line, and a Kaggle-format copy. |
| Built-in baseline | The repo ships `test_majority.csv`, a sample submission that predicts "neu" for every message. *verified*. |

Published scores to compare with (from `research/reviews/delivery-sentiment-analysis.md` 5.2, taken from the WangchanBERTa paper's Table 6): WangchanBERTa 76.19 micro-F1 / 67.05 macro-F1; NB-SVM 72.03 / 54.67. These are on four classes including question.

### B2. Could it score our labels?

*My inference* throughout, from the label rules above.

- **Overall polarity only.** There are no aspect labels, so it cannot test taste / speed / packaging / price / rider.
- **"Mixed" does not exist.** Our mixed reviews have no counterpart. A model that answers "mixed" on a Wisesight message would be scored wrong, or must be forced to pick.
- **"Question" does not exist in ours.** The simplest fair run: drop the 575 question messages (57 in test), keep three classes, and tell the model it may answer only positive / neutral / negative. Then every method (floor and model) gets the same restricted choice.
- **Mapping needed:** pos to positive, neu to neutral, neg to negative. The meanings do not match exactly. Wisesight's "neutral" holds news and ads (no opinion); "interest in a product" counts as positive. Our key-writer may use "neutral" for mildly positive or mildly negative sentiment, as SemEval-2015 does. Write down both definitions before comparing numbers.
- **Floor methods on Wisesight:** majority (always neutral) works. "Stars only" cannot run: there are no stars. The word list with negation rules can run.
- **Food-only slice:** the set has no topic field. A keyword filter (for example food words) could make a restaurant subset, but its size is unknown and it would be our own selection, not the owners'. Do not state a food count that no source gives.
- **Size is enough for a tight interval.** 2,671 test messages (about 2,600 without questions) is far larger than 140. Bootstrap intervals for macro-F1 would be narrow compared with the plus or minus 0.08 in A3 (*my inference*).

### B3. What question it answers that our invented set cannot

- **Text not written by us.** Our 140 reviews are invented, so they may be cleaner or more patterned than real posts. Wisesight has misspellings, slang, emoji and news.
- **A key not written by the same person.** Our key-writer also wrote (or knows) the reviews. Wisesight labels come from other people with published rules. A model or word list that scores well on ours and badly here may be fitted to one writer's habits.
- **A comparison point.** Published scores exist for several models on this exact split.
- **What it cannot answer:** aspects, "mixed", delivery vocabulary (rider, packaging), or star-vs-text disagreement. Treat it as a sanity check on overall polarity, not a replacement.
- **Caution on agreement:** with no agreement figure, we do not know how noisy the labels are, so a low score may reflect label noise (*my inference*).

### B4. wongnai_reviews (brief)

- **What:** restaurant reviews and their ratings, 1 to 5 stars, "almost entirely in Thai". Source: Wongnai's own website. Train 40,000; test 6,204 (Hub card) or 6,203 (WangchanBERTa Table 4). *verified* ([Wongnai repo](https://github.com/wongnai/wongnai-corpus), [Hub card](https://huggingface.co/datasets/Wongnai/wongnai_reviews)).
- **Labels:** "The reviews are users' own star ratings, so no additional annotation was needed." So the label is the writer's stars, not a reader's judgement of the text. No agreement figure applies. *verified*.
- **Licence:** LGPL-3.0 (repo licence file and Hub card). *verified*. It is a software licence applied to data; whether it fits your use is a question for whoever owns licence policy (*unverified*).
- **Test labels:** the Hub card says `star_rating` is "-1 (for test)". If so, test labels are not public and you would split the train set yourself. *partial*: card text only; I did not open the files. WangchanBERTa made its own random 36,000 / 4,000 split of the training data (Table 4).
- **Use for us** (*my inference*): it tests how well text predicts the writer's stars. It is the same signal as our "stars only" floor, but on real reviews. Its 1 to 5 labels map to our polarity only by a rule like "1-2 negative, 3 neutral, 4-5 positive", which is the stars baseline itself, so it cannot check that baseline independently. Published scores: WangchanBERTa 63.05 micro-F1 / 52.19 macro-F1 over 5 classes.

### B5. Is there a public Thai aspect-based set on food or delivery with a usable licence?

**I found none** for Thai food-delivery reviews with aspect labels. Where I looked (2026-12-09):

- Hugging Face dataset search (API), queries: "thai absa", "thai aspect", "aspect sentiment thai", "thai restaurant", "thai food review", "thai delivery", "thai review", "wongnai", "sentiment thai", "absa". Thai hits were only sentiment or star sets (Wisesight and Wongnai copies, a Thai cosmetics review set), none with aspect labels. The "thai restaurant" hit is UK restaurants.
- GitHub repository search: "thai aspect based sentiment" (nothing usable returned).
- Web search for Thai aspect-based sentiment, restaurant, delivery.
- **Thai papers that say they do aspect work:** an [Indochina Applied Sciences paper](https://ph01.tci-thaijo.org/index.php/jmsae_ceae/article/view/262648) and a [Procedia of Multidisciplinary Research paper](https://so09.tci-thaijo.org/index.php/PMR/article/view/6469) (both use or cite Wongnai reviews). Their pages give no release link, no labeller and no dataset licence (the CC BY-NC-ND licence shown is for the article). *partial*: abstract pages only.
- **Closest real thing: [M-ABSA](https://arxiv.org/abs/2502.11824)** (arXiv 2502.11824). It has 21 languages including Thai and a "Restaurant" domain taken from **SemEval-2016 Task 5 English**, translated by Google Translate with human fixes. So the Thai text is **translated English**, not written by Thai diners, and it is not about delivery. Licence conflict: the Hub card says `apache-2.0` ([card](https://huggingface.co/datasets/Multilingual-NLP/M-ABSA)); the paper says "research purposes only" and "not be used commercially". *verified* for both statements; the conflict is unresolved. It is a possible aspect-polarity second check, with that caveat (*my inference*).

## Gaps (what I could not verify)

- **Cohen's original 1960 paper** and **Krippendorff's book**: not read. Kappa facts come from scikit-learn and Artstein and Poesio (2008), who summarise them.
- **Opitz and Burst (2019)** on the two macro-F1 definitions: not read; scikit-learn cites it.
- **Efron and Tibshirani** (the bootstrap book): not read; I used Koehn (2004) and Berg-Kirkpatrick et al. (2012), who apply it to NLP scores. I found **no primary source for resampling whole restaurants** (the cluster version in A3); that advice is my inference.
- **SemEval baseline numbers** are *partial*: PDF tables extracted with columns merged. I did not confirm which column is laptops or restaurants beyond the order of the text, and I did not extract the 2016 baseline scores for English restaurants at all.
- **No SemEval paper's dataset licence** was checked (they say "specific license terms" through META-SHARE).
- **Card et al. (2020):** abstract and framing only; power-analysis details not read.
- **Wisesight:** no source gives an annotator agreement figure, a count of food messages, or the number of annotators. The Hub loading line is not shown on the card and I did not run `load_dataset`. The Hub copy is an older version (26,703 rows) than the GitHub corpus (26,737); I did not diff them.
- **Wongnai:** I did not open the data files, so the hidden test labels (`-1`) are card text only. LGPL-3.0 suitability for our use is not assessed.
- **Thai ABSA papers:** only abstract pages read, not the full PDFs. They may release data I could not see. I did not search LREC, ACL Anthology or Kaggle directly for Thai ABSA sets.
- **The simulation in A3** used invented numbers and is not a result about any real system. The code is in the session scratchpad only, not in the repo.
- Nothing here ran a model, a word list or any paid service.
