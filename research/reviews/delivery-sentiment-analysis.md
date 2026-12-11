# Sentiment analysis in food delivery apps

Research date: 2026-12-08. Web pages, prices and model lists were read on this date.

Labels used below:

- *verified*: I read the source that owns the claim.
- *partial*: I saw only search-result text, or only part of the source.
- *unverified*: I could not check it.
- *my inference* / *my recommendation*: my own judgement, not a fact from a source.

Terms such as **Jev**, **Question type**, **Confidence band** and **Send to a person** come from `GLOSSARY.md`. Terms such as **Restaurant**, **Menu item**, **Query**, **Parser** and **Answer key** come from `intent-search/GLOSSARY.md`. Neither glossary has a word for *review*, *sentiment* or *aspect* yet.

## Short answer

- **How apps do it.** The clearest public examples read **written reviews**, not support chat. They show a short summary or topic tags to customers, and give feedback to restaurant owners. Grab scores each review 1 to 5 and then writes an LLM summary. Zomato (2019) built aspect tags.
- **Thai apps.** I found no engineering source on review sentiment from LINE MAN or ShopeeFood. For foodpanda I saw only partial text. Grab is the one with a good first-party post.
- **Basic idea.** Input is a text. Output is positive / neutral / negative. A better version gives one label per **aspect** (taste, delivery time, packaging, price, rider). Check it against labels that people wrote.
- **Jev can ask these questions** (`choice`, `score`, `noul`). I found **no published Thai sentiment accuracy for Jev**. We must measure it.
- **The repo has no review data.** `intent-search` has no reviews, ratings or comments. A mock-up must write them first.
- **My recommendation:** Option A in section 4. Add a review section to the restaurant page. Compare a small word list (Regex side) with Jev. Write the Answer key before running Jev.

## 1. How people normally do it

### 1.1 Documented practice

| Company | Input | Output | Used for | Source and status |
|---|---|---|---|---|
| Grab (2026) | Written reviews | A sentiment model (not named) scores each review 1 to 5. Reviews are sampled by rating distribution. An LLM writes an overall summary and topic summaries (for example taste, packaging, portion size). A second LLM checks quality. Failed summaries are not shown. | Restaurant review page. Customers can mark a summary helpful or not. | [Grab engineering, 25 Sep 2026](https://engineering.grab.com/automated-merchant-review-summary-system-with-integrated-feedback). *verified*. No accuracy numbers. Languages not stated. |
| Grab (2023) | 1 to 5 star ratings and written reviews | Ratings and review text | Customers choose a restaurant. Owners reply and change menus. Grab reports 7 percentage points more conversion in sessions that read reviews. This is a correlation. | [Grab story, 25 Aug 2023](https://www.grab.com/inside-grab/stories/grab-food-delivery-reviews-ratings/). *verified* |
| Zomato (2019) | Restaurant reviews (dining, not only delivery) | Aspect tags with sentiment. Methods: spaCy, NLTK, FastText for aspect category, a scikit-learn sentiment classifier, grammar rules, with SentiWordNet and VADER as fallback. Only aspects that the text names directly. | "What people are talking about" on the page, and tag suggestions for reviewers. Older tags lose weight over time. | [Zomato blog, 24 Oct 2019](https://www.zomato.com/blog/architecture-behind-tags). *verified*. Old. |
| Meituan (2021) | Chinese restaurant reviews | 18 aspect categories, each with polarity, plus a 5-star rating | Research dataset ASAP (46,730 reviews). The paper shows aspect boxes on a shop page. | [paper](https://arxiv.org/abs/2103.06605), [data](https://github.com/Meituan-Dianping/asap). *verified* |
| Uber Eats (2025) | Customer reviews | AI summary with recommended actions | Restaurant owner dashboard | [Merchant updates, April 2025](https://merchants.ubereats.com/us/en/resources/articles/product-highlights/merchant-updates-april-2025/). *verified* for the feature. No method published. |
| Swiggy | Dish reviews | GPT-4 summaries of 2 to 3 lines, with an internal quality metric | Widget on the menu page | [Swiggy engineering blog](https://bytes.swiggy.com/reflecting-on-a-year-of-generative-ai-swiggy-a-brief-review-of-achievements-learnings-and-e4e0a425e4b9). *partial*: the page did not load. About three years old. |
| foodpanda | Published text reviews | AI review summaries | Shown on the platform. No accuracy guarantee. | [Vendor AI note](https://www.foodpanda.com/vendor-ai-note/). *partial*: the page returned 403. Whether it covers Thailand today is *unverified*. |
| DoorDash | Ratings and reviews (among other data) | LLM profiles of restaurants | Personalisation | [DoorDash blog](https://careersatdoordash.com/blog/doordash-profile-generation-llms-understanding-consumers-merchants-and-items/). *partial*. Not a sentiment classifier. |

### 1.2 What I did not find

- LINE MAN Wongnai: no engineering post on review sentiment. Wongnai did publish a [review dataset](https://github.com/Wongnai/wongnai-corpus) with star labels.
- ShopeeFood: nothing found.
- Sentiment on **support chat** or **rider/driver notes**: no first-party source found for any of these apps. DoorDash [describes](https://careersatdoordash.com/blog/doordash-llm-chatbot-knowledge-with-ugc/) grouping support chats by topic, not by sentiment (*partial*).

"Not found" means my searches did not show it. It does not mean the company does not do it.

### 1.3 The common pattern (*my inference* from the table)

1. Collect written reviews after an order.
2. Label sentiment, sometimes per aspect.
3. Add up the labels per restaurant or per menu item.
4. Show a summary or tags to customers. Show problems to the owner.

A pure label counter does not write text. A summary needs an LLM. **Jev does not write text** ([model jaggedness](https://docs.typesafe.ai/model-jaggedness.md), `when-to-use-jev.md`).

## 2. The basic idea, for someone new

**Sentiment analysis** reads a text and says how the writer feels.

- **Overall polarity:** one label for the whole review: positive, neutral, negative (sometimes also "question" or "mixed").
- **Aspect-based sentiment:** one label per topic. Example: "อร่อยมาก แต่ส่งช้า" (very tasty, but slow delivery) gives taste = positive and delivery time = negative. One overall label would lose this.

### 2.1 Approaches

| Approach | How it works | Good | Bad |
|---|---|---|---|
| **Lexicon** (word list) | Count good and bad words. Add rules for "not". Example: [VADER](https://github.com/cjhutto/vaderSentiment) (English). | Free, fast, easy to explain | Misses new words, context and sarcasm |
| **Classic ML** | Turn text into word counts. Train a small classifier on labelled texts. | Cheap to run | Needs labelled data. For Thai it needs word splitting. |
| **Fine-tuned transformer** | Take a model that already knows Thai (for example WangchanBERTa) and train it more on labelled reviews. | Usually better than classic ML ([table below](#52-published-thai-benchmark-numbers)). Runs on your own server. | Needs labelled data and ML work |
| **LLM prompt** | Ask a general model: "Is this review positive or negative?" | No training. Can handle aspects and can summarise. | Cost per call. Output format and answers can vary. |
| **Decision model** (Jev and similar) | Send the text plus typed questions. Get probabilities back, no free text. | No training. Answers have a fixed shape. Probabilities support a Confidence band. | Writes no text. No fine-tuning. Data leaves your server. |

### 2.2 Can Jev do it?

Jev is TypeSafe's hosted typed-decision model. It answers questions with a fixed shape.

| Question type | Use for sentiment | Source |
|---|---|---|
| `choice` | Pick one: positive / negative / neutral / not mentioned. Returns probabilities and confidence. | [choice](https://docs.typesafe.ai/primitives/choice.md) |
| `score` | A scale of up to 10 levels. The docs say to describe situations, not degrees, and to ask one dimension per question. | [score](https://docs.typesafe.ai/primitives/score.md) |
| `noul` | Yes/no probability: "Does the review complain about delivery time?" Many can go in one request. | [noul](https://docs.typesafe.ai/primitives/noul.md) |

Facts that matter (all *verified*):

- Newest model is `jev-1.14.0`. `jev-latest` points to it. $0.042 per million input tokens, output free ([models](https://docs.typesafe.ai/models.md)).
- The 1.14 changelog says "Better multilingual support" ([changelog](https://docs.typesafe.ai/changelog.md)). I found no list of supported languages and no Thai accuracy number.
- Jev reads literally, including negations at face value, and is weak at numbers ([model jaggedness](https://docs.typesafe.ai/model-jaggedness.md)).
- No sentiment Question type and no sentiment cookbook in the [docs index](https://docs.typesafe.ai/llms.txt). The score page only mentions a sentiment scale as an example.
- The repo already uses a similar pattern: `comment-moderation/jev.py` asks one `noul`, one `choice` and one `score` per comment.

**Answer:** yes by design. Accuracy for Thai review sentiment is unknown until measured.

**Other decision models now exist.** This was not in the question, but it matters for a comparison.

- OpenAI [Decisions API](https://developers.openai.com/api/docs/guides/decisions): `predicate`, `choice`, `score`; model `gpt-6-luna` only; $0.10 per million uncached input tokens, output free. *verified*
- Google [Gemini Decision 1](https://aistudio.google.com/docs/models/gemini-decision-1.md): `noul`, `choice`, `score`; $0.10 per million input tokens ([pricing](https://ai.google.dev/gemini-api/docs/pricing)); released 11 Nov 2026, no shutdown date ([deprecations](https://aistudio.google.com/docs/deprecations.md)). On the free tier Google uses the data to improve products. *verified*
- I saw no Thai statement on either decision page.

### 2.3 How to check that it works

1. **Labelled set.** People read each review and write the correct label first. In this repo call it the **Answer key**. Write it before you see any model output.
2. **Precision per class.** Of the reviews the system called negative, how many really are negative?
3. **Recall per class.** Of the really negative reviews, how many did the system find?
4. **F1** combines precision and recall for one class.
5. **Macro-F1** is the plain average of F1 over classes. A rare class counts as much as a common one ([scikit-learn](https://scikit-learn.org/stable/modules/model_evaluation.html)).

Do not rely on accuracy alone. If most reviews are positive, "always positive" scores high and is useless. Also compare against a simple baseline (word list, or stars only). More background: `research/search/search-evaluation-metrics.md`.

### 2.4 What makes Thai (and reviews) hard

The Thai example sentences are mine.

| Problem | Example | Source |
|---|---|---|
| No spaces between words | A system must split words first. Spaces in Thai act more like punctuation. | [WangchanBERTa model card](https://huggingface.co/airesearch/wangchanberta-base-att-spm-uncased) *verified* |
| Negation | "ไม่อร่อย" (not tasty), "ไม่แย่" (not bad), "ไม่ได้ช้าเลย" (not slow at all) | *my inference*. In this repo, plain "ไม่" is not a negation word (`intent-search/src/constants.js`), so `src/split.js` cannot be reused as it is. |
| Sarcasm | "ส่งไวมาก รอแค่สองชั่วโมง" (super fast, only two hours) | NECTEC's [S-Sense paper](https://aclanthology.org/W13-4202/) (2013, mobile-service posts) names sarcasm and double word meanings as main error causes. *verified* |
| Slang and chat spelling | "อร่อยยย", "ปังมาก", "55555" | The same paper adds slang and chat words to its word list. *verified* |
| Thai mixed with English | "รสชาติโอเค แต่ delivery ช้ามาก" | The [PhayaThaiBERT paper](https://arxiv.org/html/2311.12475v2) studies unchanged English words inside Thai text. *verified* |
| Stars and text disagree | 5 stars, text complains | A [hotel-review study](https://arxiv.org/abs/1707.06932) (not food, not Thai) finds that middle scores mix good and bad points. *verified* abstract |
| Domain meaning | "รอนาน" (long wait) is a complaint here, but may be neutral elsewhere | Zomato says the same about "long waiting time" in English. *verified* |

## 3. What exists in the repo today

- `intent-search/seed/restaurants.jsonl` has Restaurants and Menu items. **No review, rating or comment field exists.** `src/db.js` has no such table.
- Reusable parts:
  - `src/jev.js`: request code and 10 s timeout. `askJev` is not exported.
  - `src/constants.js`: question wording and thresholds.
  - `src/db.js` `rebuildDb`: loads seed JSONL at each dev server start.
  - `vite.config.js` `route(path, handle)`: adds an API path.
  - `src/restaurantPage.jsx`: the Restaurant page. It already receives the selected `parser`.
  - `src/shared.jsx`: `pct`, `getJson`, `RawPanel`.
  - `tokenizer/server.py`: AttaCut word splitting.
- `comment-moderation/` is a working example of labelling Thai and English text with Jev. Its `REPORT.md` gives about 713 input tokens per comment for three English questions. It has no hand labels, so it does not measure accuracy.

## 4. How to mock it up in intent-search (proposal only, no code changed)

### 4.1 Options

| Option | What | Effort | Shows |
|---|---|---|---|
| **A. Review section on the Restaurant page** (*recommended*) | Overall polarity plus aspects. Word list for the Regex parser, Jev questions for the Jev parser. | Medium | A demo the supervisor can see, plus numbers |
| B. Offline script only | A folder like `intent-search/bge-m3-vs-jev/`. Compare Jev, stars only, and one open Thai model on the labelled set. No UI. | Small to medium | Numbers, no demo |
| C. Overall polarity only | One `choice` per review. Flag reviews where stars and text disagree. | Small | A very simple demo, no aspects |

**Why A (*my recommendation*):** the question was about sentiment in a delivery app, so a visible feature helps. Aspects are what make it useful for an owner. The two sides match the comparison the proof of concept already makes. Build in this order: reviews and Answer key, then the check, then the UI. If time is short, stop after the check; that is option B without the open model.

### 4.2 Smallest version of A

**Seed data:** new `seed/reviews.jsonl`, one line per review:

```json
{"id":"rv1","restaurant_id":"<id from restaurants.jsonl>","stars":4,"text":"อร่อยมาก แต่ส่งช้าไปหน่อย",
 "answer_key":{"overall":"mixed","taste":"positive","delivery_time":"negative","packaging":"not_mentioned","price":"not_mentioned","rider":"not_mentioned"}}
```

- About 60 to 100 reviews (*my suggestion*, not a statistical rule). Each aspect and label needs several examples.
- Include **Planted cases**: negation, sarcasm, slang, Thai-English, star/text mismatch, two aspects with opposite sentiment, no opinion at all.
- Hand-written reviews are enough to demo the idea. They **do not prove accuracy on real customers**.
- Public data for a second check: `wisesight_sentiment` (overall only) in section 5.2.

**Changes:**

| File | Change |
|---|---|
| `seed/reviews.jsonl` | New |
| `src/db.js` | New `review` table |
| `src/reviews.js`, `src/reviews.test.js` | New: read reviews, word-list labels, add up counts |
| `src/jev.js` | New exported function: one request per review |
| `src/constants.js` | Aspect list and question wording (new adjust points, from A21) |
| `vite.config.js` | `/api/reviews?restaurant=<id>&parser=regex\|jev` |
| `src/restaurantPage.jsx` | New review section |
| `PIPELINE.md`, `intent-search/GLOSSARY.md` | Describe the flow. Add words such as Review, Aspect, Polarity. |

**Jev request:** `state` = the review text. Do not send the stars, so the label comes from the text only. Ask one `choice` for overall (positive / negative / mixed / neutral) and one `choice` per aspect (positive / negative / not mentioned). A `choice` suits "not mentioned" better than a `score` (*my recommendation*).

**Glossary note:** today a **Parser** turns a **Query** into an **Intent**. A review is not a Query. Using the parser switch here stretches the term, so decide the wording first.

**UI on the Restaurant page:**

- Counts per aspect, for example "รสชาติ: 12 ดี / 2 แย่".
- Each review with text, stars, labels and probabilities.
- A mark when stars and text disagree.
- Low confidence: show **Send to a person** instead of a label (Confidence band).
- `RawPanel` with the request and reply.

**How to check it is correct:**

1. Write the Answer key before any Jev run.
2. Per aspect and per label: precision, recall, F1, then macro-F1. Show the counts too, because the set is small.
3. Compare with the word list and with stars only (overall).
4. List every wrong case. Report Planted cases separately.
5. Run several times to see Run-to-run variation.
6. Pin `jev-1.14.0` for the check, not `jev-latest`.
7. Unit tests for the counting code and the word list. Live Jev cases skip without a key, as the repo does now.

**Cost:** not measured. As a rough anchor only, 713 tokens at $0.042 per million is about $0.00003 per review (*derived* from `comment-moderation/REPORT.md`). Six `choice` questions in Thai will likely cost more. Label reviews once and save the result; do not call Jev on every page view (*my recommendation*).

## 5. Models on the market now

### 5.1 Open models

Parameter counts and licence tags are from Hugging Face, read today. "~0.4 GB" style sizes are *derived* (4 bytes per parameter for weights only); real memory use is higher.

**Small classifiers (can run on CPU or a small GPU, *my inference*)**

| Model | Thai | Licence | Size | Aspect-based | Notes |
|---|---|---|---|---|---|
| [WangchanBERTa base](https://huggingface.co/airesearch/wangchanberta-base-att-spm-uncased) | Yes | No tag on the model page (*unverified*). [Code](https://github.com/vistec-AI/thai2transformers) is Apache-2.0. | ~106M (~0.4 GB) | No (base model) | Card lists wisesight fine-tunes. Last changed 2023. |
| [PhayaThaiBERT](https://huggingface.co/clicknext/phayathaibert) | Yes | No tag (*unverified*) | ~278M (~1.1 GB) | No (base model) | You must fine-tune it. 2023. |
| [thitiwutsuk/thai-sentiment-wangchanberta](https://huggingface.co/thitiwutsuk/thai-sentiment-wangchanberta) | Yes | Apache-2.0 | WangchanBERTa size (*my inference*) | No, 4 classes | Self-reported accuracy 73.9%, macro-F1 64.5% on wisesight. Needs its text normaliser. |
| [poom-sci/WangchanBERTa-finetuned-sentiment](https://huggingface.co/poom-sci/WangchanBERTa-finetuned-sentiment) | Yes | Apache-2.0 | same | No | Card says "Created only for study". No metrics. |
| [Keetawan/xlm-roberta-large-thai-aspect-based-sentiment](https://huggingface.co/Keetawan/xlm-roberta-large-thai-aspect-based-sentiment) | Yes | MIT | not checked | **Yes**: Quality, DeliveryTime, StoreService, Appearance, Packaging, Price, Size | Hackathon model. I saw no metrics. No rider aspect. Looks like shopping data (*my inference*). |
| [cardiffnlp/twitter-xlm-roberta-base-sentiment](https://huggingface.co/cardiffnlp/twitter-xlm-roberta-base-sentiment) | **Not in its fine-tuning languages** | No tag | not checked | No | Often suggested as "multilingual". |

These multilingual sentiment models **do not list Thai**: `tabularisai/multilingual-sentiment-analysis` (also non-commercial licence), `lxyuan/distilbert-base-multilingual-cased-sentiments-student`, `clapAI` modernBERT and roberta-large sentiment models, `nlptown/bert-base-multilingual-uncased-sentiment`.

**Open LLMs (prompted; need a GPU for the larger sizes)**

| Family | Thai | Licence | Size | Notes |
|---|---|---|---|---|
| [SEA-LION v5](https://huggingface.co/aisingapore/Qwen-SEA-LION-v5-27B) (Nov 2026) | Listed on the 9B and 27B cards | MIT tag | E2B, E4B, 9B, 27B, 397B | [Announcement](https://sea-lion.ai/blog/announcing-sea-lion-v5-our-largest-model-frontier-level-performance-and-open/). Check the base model's terms too. |
| [Qwen3.8-27B](https://huggingface.co/Qwen/Qwen3.8-27B) (Aug 2026) | Tested on Thai by SEA-HELM. I did not see a language list on the card. | Apache-2.0 | ~27.8B | Some larger Qwen 3.8 models use another licence. |
| [Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B) (3 Dec 2026) | *unverified* | Apache-2.0 | 35B (mixture of experts) | Five days old. |
| [Typhoon 2.5](https://huggingface.co/typhoon-ai/typhoon2.5-qwen3-30b-a3b) | Thai-focused | Apache-2.0 tag | 4B, 30B-A3B | From 2025. |
| [Typhoon 2.1 12B](https://huggingface.co/typhoon-ai/typhoon2.1-gemma3-12b) | Thai and English | Gemma licence | ~11.8B | From 2025. |
| [SeaLLMs-v3](https://huggingface.co/SeaLLMs/SeaLLMs-v3-7B-Chat) | Listed | "seallms" licence | 1.5B, 7B | From July 2024. I saw no newer text model. |

None of these is a ready aspect-based classifier. You ask for aspects in the prompt.

Typhoon also has a [hosted API](https://docs.opentyphoon.ai/en/models/): `typhoon-v2.5-30b-a3b-instruct` and `typhoon-v2.1-12b-instruct`, 5 requests per second and 200 per minute. The [docs](https://docs.opentyphoon.ai/en/) say it is free for light use. I found no price list and no retirement notice.

### 5.2 Published Thai benchmark numbers

**Datasets**

- [wisesight_sentiment](https://github.com/PyThaiNLP/wisesight-sentiment): CC0. 26,737 Thai social media messages, about 2016 to early 2019, restaurants among the topics. Classes: positive, neutral, negative, question. Authors say it is not representative. Showing interest in a product counts as positive.
- [wongnai_reviews](https://github.com/Wongnai/wongnai-corpus): LGPL-3.0. Restaurant reviews, 40,000 train / about 6,200 test. The labels are the writers' own 1 to 5 stars, so this tests star prediction, not hand-labelled sentiment.

Test scores as micro-F1 / macro-F1 (%):

| Model | wisesight | wongnai | Source |
|---|---|---|---|
| WangchanBERTa | 76.19 / 67.05 | 63.05 / 52.19 | [paper A](https://arxiv.org/abs/2101.09635), Table 6 |
| XLM-R | 73.57 / 62.21 | 62.57 / 52.75 | paper A |
| ULMFit | 70.95 / 60.62 | 61.79 / 48.04 | paper A |
| NB-SVM (classic ML) | 72.03 / 54.67 | 58.38 / 39.75 | paper A |
| mBERT | 70.05 / 57.81 | 47.99 / 12.97 | paper A |
| PhayaThaiBERT | 76.15 / 66.80 | 64.02 / 52.74 | [paper B](https://arxiv.org/html/2311.12475v2), Table 3 |
| WangchanBERTa (rerun) | 74.35 / 65.23 | 63.86 / 53.26 | paper B |

Compare numbers only inside one paper. More baselines: [PyThaiNLP benchmarks](https://github.com/PyThaiNLP/classification-benchmarks).

**LLMs:** [SEA-HELM Thai](https://leaderboard.sea-lion.ai/detailed/TH) (updated 24 Nov 2026) has a Thai sentiment task on wisesight with three classes ([docs](https://docs.sea-lion.ai/benchmarks/sea-helm)). Scores in the page data are normalised against random guessing (method described in the [SEA-HELM paper](https://arxiv.org/html/2502.14301v1)). They are **not** accuracy and **not** comparable with the table above.

| Model | Thai sentiment score (95% interval) |
|---|---|
| Qwen3.5-122B-A10B | 42.8 (38.8 to 47.1) |
| Qwen-SEA-LION-v5-27B | 42.8 (38.5 to 47.0) |
| Qwen3.8-27B | 42.1 (37.9 to 46.3) |
| gemma-4-31B-it | 41.8 (37.5 to 46.4) |
| Qwen-SEA-LION-v5-9B | 40.4 (36.5 to 44.5) |
| Gemma-SEA-LION-v5-E2B | 37.8 (33.6 to 42.1) |

The intervals overlap widely, so this does not pick a winner (*my inference*). I found no entry for Typhoon, Claude, GPT-6 or Gemini in this task's data. I found no benchmark for **Thai aspect-based sentiment on food delivery reviews**.

### 5.3 Hosted services

| Service | Thai sentiment | Thai aspect-based | Price | Retirement notices |
|---|---|---|---|---|
| **Azure Language** | Yes ([languages](https://learn.microsoft.com/en-us/azure/ai-services/language-service/sentiment-opinion-mining/language-support)) | **Yes** (opinion mining) | Southeast Asia: $1.00 per 1,000 text records, lower at high volume; one record = up to 1,000 characters ([price API](https://prices.azure.com/api/retail/prices)); 5,000 free records a month, shared ([pricing](https://azure.microsoft.com/en-us/pricing/details/language/)) | **Sentiment analysis and opinion mining retire on 31 March 2029.** Microsoft points new projects to Microsoft Foundry ([overview](https://learn.microsoft.com/en-us/azure/ai-services/language-service/sentiment-opinion-mining/overview)). |
| **Google Cloud Natural Language** | Yes ([languages](https://docs.cloud.google.com/natural-language/docs/languages)) | No. Entity sentiment is English, Japanese, Spanish only. | First 5,000 units free, then $1.00, $0.50, $0.25 by volume tier ([pricing](https://cloud.google.com/products/natural-language/pricing)). A unit is 1,000 characters per request. The page does not make clear whether the dollar figure is per unit or per 1,000 units. Check with the calculator. | None found |
| **AWS Comprehend** | **No** ([languages](https://docs.aws.amazon.com/comprehend/latest/dg/supported-languages.html)) | No. Targeted sentiment is English only ([docs](https://docs.aws.amazon.com/comprehend/latest/dg/how-targeted-sentiment.html)). | not checked | Some other features closed to new customers; sentiment not listed ([notice](https://docs.aws.amazon.com/comprehend/latest/dg/comprehend-availability-change.html)) |
| **AI for Thai** (NECTEC) | Yes: sentiment engines `ssense`, `emonews`, `thaimoji` in the official [Python package](https://pypi.org/project/aift/) (version 1.3.2, Feb 2025) | *unverified* | "Limited free service" ([NECTEC page](https://nectec.or.th/innovation/innovation-software/aiforthai.html)). Paid price and limits *unverified*. | *unverified* |

**General LLM APIs** (price per million tokens, input / output). All can be asked for aspects in a prompt.

| Model | Price | Thai evidence | Notices |
|---|---|---|---|
| Claude Haiku 5.5 | $0.10 / $0.50 (prompts up to 100k) ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) | Thai not in the [published language table](https://platform.claude.com/docs/en/build-with-claude/multilingual-support); *unverified* | Active, not retired before 7 Oct 2027 ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations)) |
| OpenAI `gpt-6-luna` | $0.10 / $0.50 (short context) ([pricing](https://developers.openai.com/api/docs/pricing)) | *unverified* | Many older small models are being shut down and moved to it, for example `gpt-4o-mini-2024-07-18` on 14 Jan 2027 ([deprecations](https://developers.openai.com/api/docs/deprecations)) |
| Gemini 3.5 Flash-Lite | $0.30 / $2.50 ([pricing](https://ai.google.dev/gemini-api/docs/pricing)) | *unverified* | `gemini-2.5-flash` now routes to it ([deprecations](https://aistudio.google.com/docs/deprecations.md)) |
| Jev `jev-1.14.0` | $0.042 / free ([models](https://docs.typesafe.ai/models.md)) | "Better multilingual support"; no Thai number | None listed |

### 5.4 What I would try first (*my recommendation*)

1. For the mock-up: **Jev**, because the repo already calls it and no training is needed.
2. As an offline comparison: the **word list**, and one **WangchanBERTa** sentiment fine-tune for overall polarity. Try the Thai aspect model if there is time.
3. Do not start a new project on Azure or Google sentiment only for this demo. Azure's feature has an end date, and Google has no Thai aspect-level result.
4. For real customers: check licences, privacy and where review text is sent. Jev's zero data retention is described for enterprise only ([legal](https://docs.typesafe.ai/legal.md)).

## 6. Gaps

- No Thai sentiment accuracy for Jev, the OpenAI Decisions API or Gemini Decision 1.
- No benchmark for Thai aspect-based sentiment on delivery reviews.
- No primary source on review sentiment for LINE MAN or ShopeeFood. foodpanda and Swiggy pages are *partial*.
- No primary source on sentiment of support chat or rider notes.
- Licences of the WangchanBERTa and PhayaThaiBERT base models.
- AI for Thai price, limits, aspect support and current uptime.
- Google's price unit wording.
- Nothing here was run. I called no model and no paid API.
