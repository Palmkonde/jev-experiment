# Gaps before comparing Thai sentiment labellers

Research date: 2026-12-15. Web pages, model cards and prices were read on this date.

The task: one overall polarity (positive / neutral / negative / mixed) and one polarity per aspect (taste, delivery speed, packaging, price, portion, order accuracy) or "not mentioned". Labellers: Jev (`jev-1.14.0`), plus one free self-hosted labeller and one general LLM, run on one Apple silicon Mac.

This file fills gaps only. It does not repeat:

- `research/reviews/delivery-sentiment-analysis.md` section 5 (model tables, published Thai scores, hosted services, LLM prices).
- `research/reviews/baseline-scoring-and-public-thai-sets.md` (scoring method, Wisesight, Wongnai basics, M-ABSA, no Thai aspect set found).

Labels used below:

- *verified*: I read the source that owns the claim, or I ran the count myself on the downloaded file.
- *partial*: I saw only part of the source, or search-result text.
- *unverified*: I could not check it.
- *my inference*: my own judgement, not a fact from a source.

## Short answer

1. **Wongnai is dine-in dominated. Delivery aspects are rare.** About 1% of the 40,000 training reviews use a clear delivery word. Packaging words appear in about 0.5%. Price (45%) is common. Dine-in words (atmosphere, parking, seating) are 13% to 28%. A random 140-review sample would hold one or two delivery reviews (*my inference*). Test labels are hidden in the official GitHub copy, but the Hugging Face copy **has** test labels from a third-party upload.
2. **Other real Thai review text:** a 2025 Wongnai scrape on Hugging Face (19,458 reviews, licence tag copied, not from Wongnai). It has more delivery talk (about 3.5%) but is cut at about 400 characters. I found no public Thai delivery-app review set with a clear licence.
3. **Keetawan model:** a 559M-parameter token tagger (about 2.2 GB). 7 aspects, positive or negative only, no neutral. No training data named, no metrics. It maps to 4 of our 6 aspects (price, packaging, delivery speed, and portion via "Size"); taste only loosely ("Quality"); no order accuracy.
4. **Local runs:** official GGUF builds exist for Typhoon 2.5 4B (2.5 GB, 4-bit) and SEA-LION v5 9B and E4B (5.3 to 5.8 GB, 4-bit). No official MLX or Ollama build of these versions. No owner publishes tokens per second. Typhoon's hosted API is free with 5 requests per second and 200 per minute, and does not serve the 4B.
5. **No published Thai number** for Claude Haiku 5.5, `gpt-6-luna` or Gemini 3.5 Flash-Lite. Haiku 5.5 price confirmed: $0.10 in / $0.50 out per million tokens (prompts up to 100k).
6. **No published zero-shot LLM result for Thai aspect-based sentiment** that I could read as a Thai number.

## 1. Wongnai corpus, measured

I downloaded the Hugging Face parquet files ([Wongnai/wongnai_reviews](https://huggingface.co/datasets/Wongnai/wongnai_reviews)) and the original GitHub zip ([wongnai-corpus/review](https://github.com/wongnai/wongnai-corpus/tree/master/review)) into the session scratchpad. Counts below are mine, from those files (*verified*).

### 1.1 Are the test labels hidden?

- **GitHub copy: yes.** `test_file.csv` has only `reviewID;review`, 6,203 rows. `sample_submission.csv` shows the old Kaggle format. *verified*.
- **Hugging Face copy: no.** The test parquet has 6,203 rows, all with a star label from 1 to 5. The card still says "-1 (for test)", which is out of date. *verified*.
- **Where the HF test labels came from:** the old loading script pulled `wongnai_reviews_withtest.zip` from [archive.org](https://archive.org/details/wongnai_reviews). That item was uploaded by an individual on 24 Dec 2020, described as "huggingface/datasets version". It does not say where the test stars came from. *verified* (script and archive metadata); source of the labels *unverified*.
- The first HF test review matches GitHub test review 1, so the labels line up with the hidden Kaggle test set (*verified* for row 1 only). The HF test star mix is close to the train mix (table below), which fits real labels (*my inference*).

### 1.2 Stars and length

| Stars | Train (40,000) | HF test (6,203) |
|---|---|---|
| 1 | 415 (1.0%) | 50 (0.8%) |
| 2 | 1,845 (4.6%) | 206 (3.3%) |
| 3 | 12,171 (30.4%) | 1,906 (30.7%) |
| 4 | 18,770 (46.9%) | 2,977 (48.0%) |
| 5 | 6,799 (17.0%) | 1,064 (17.2%) |

- Mapped by "1-2 negative, 3 neutral, 4-5 positive": about 6% negative, 30% neutral, 64% positive (*my arithmetic*). Negative reviews are rare. A 140-review sample would hold about 8 (*my inference*).
- **Review length (train):** median **371 characters**, mean 540, 10th percentile 218, 90th percentile 1,023, longest 20,557. *verified*.

### 1.3 Rough aspect share by Thai keyword (train, 40,000 reviews)

Plain substring search, lower-cased, no word splitting. Thai has no spaces, so short keywords hit inside other words. Treat all numbers as rough. *verified* (counts); meaning *my inference*.

| Aspect | Keywords (regex) | Share | Notes |
|---|---|---|---|
| Delivery, broad | `ส่ง` | 2.0% | Also hits ส่งกลิ่น (smell), ส่งเสริม (promote). |
| Delivery, strict | `เดลิเวอ`, `delivery`, `ไรเดอร์`, `rider`, `grab`, `แกร็บ`, `line man`, `ไลน์แมน`, `foodpanda`, `robinhood`, `shopeefood`, `มาส่ง`, `ส่งไว`, `ส่งช้า`, `ส่งเร็ว`, `ค่าส่ง`, `สั่งกลับบ้าน` | **1.0%** | I first included `สั่งมาทาน` / `สั่งมากิน`; they mostly mean "ordered (at the table) to eat", so I dropped them. |
| Packaging, narrow | `แพ็ค`, `แพค`, `บรรจุ` | **0.5%** | |
| Packaging, wide | narrow + `กล่อง`, `ถุง`, `หก`, `รั่ว` | 4.1% | Wide words hit menu and shop words (box, bag, the number six). |
| Price | `ราคา` | **44.8%** | Reliable word. |
| Portion, narrow | `ปริมาณ` | 5.8% | |
| Portion, broad | `ปริมาณ`, `เยอะ`, `น้อย` | 44.3% | Overcounts: เล็กน้อย means "slightly"; เยอะ is often "many people". |
| Order accuracy | `ผิด`, `ไม่ครบ`, `ลืม` | 11.9% | Mostly ผิดหวัง ("disappointed"). |
| Order accuracy, minus ผิดหวัง | same, `ผิด(?!หวัง)` | 7.3% | Still mostly not order errors (ผิดคาด "unexpected", etc.). |
| Dine-in: atmosphere | `บรรยากาศ` | 22.1% | |
| Dine-in: parking | `จอดรถ` | 13.0% | |
| Dine-in: staff / service | `พนักงาน`, `บริการ` | 30.2% | |
| Dine-in: seating | `นั่ง` | 27.6% | |

**Key answer:** yes, it is dine-in dominated. Parking alone is mentioned 13 times as often as clear delivery words. Delivery speed, packaging and order accuracy will be near-empty classes in any random Wongnai sample (*my inference*). To get them you must pre-filter by keyword, and that biases the sample toward easy, explicit cases (*my inference*). Wongnai is still useful for taste, price and portion on real text.

### 1.4 Does LGPL-3.0 stop us hand-labelling a sample for internal evaluation?

*My inference, not legal advice; flag to whoever owns licence policy.*

- LGPL-3.0 builds on GPL-3.0. GPL-3.0 section 2 lets you make and run covered works that you do not "convey" (give to others) without conditions. Internal labelling and scoring, with nothing given out, looks like that case. *unverified*: quoted from memory; gnu.org did not answer when I tried to read it.
- If we later **share** the labelled sample (for example in a public repo), LGPL's conditions would likely apply to the modified data, and the labels might have to go out under LGPL too.
- Bigger open question: LGPL is a software licence. The review text was written by Wongnai users. The repo README does not say users agreed to this release, and Wongnai sells data through a [data service](https://business.wongnai.com/restaurants-data-service/en/). Whether the LGPL grant covers the text itself is *unverified*.
- Practical step: keep the labelled sample private, store review IDs plus our labels, and do not copy review text into the repo (*my inference*).

## 2. Other real Thai food review text

| Source | What | Licence | Use for us |
|---|---|---|---|
| [iamwarint/wongnai-restaurant-review](https://huggingface.co/datasets/iamwarint/wongnai-restaurant-review) | Wongnai reviews "collected in 2025" by one person. 19,458 train + 500 test (100 per star). Stars 1 to 5. | Tag says LGPL-3.0, copied from the old set; no sign Wongnai released it (*my inference*). | Newer text. My count: strict delivery words **3.5%**, packaging 0.2%, price 27%. Reviews are cut at about 400 characters (longest 401), so long reviews are truncated. *verified* (my counts). |
| Wisesight sentiment | Already covered in `baseline-scoring-and-public-thai-sets.md` B1. | CC0 | Overall only. |
| App-store reviews of LINE MAN, Grab, foodpanda | Public text about delivery (rider, lateness, missing items). | No dataset licence. Store terms on scraping *unverified*. | Closest to our domain. Collecting them is a policy question, not a download (*my inference*). |
| [AndrewLi403/foodpanda_review2025](https://huggingface.co/datasets/AndrewLi403/foodpanda_review2025) | Name only. | none | The repo holds only `.gitattributes`. *verified*. |
| Thai finance aspect set ([nlp-chula/finnlp-sentiment](https://github.com/nlp-chula/finnlp-sentiment)) | 11,702 annual-report paragraphs, 16 aspects, 3 polarities. | Paper states none. | Not food. Only a format reference. *verified* (paper). |

Searched (Hugging Face API): "thai food", "food delivery", "thai review", "wongnai", "lineman", "thai sentiment", "thai restaurant review", "foodpanda", "grabfood", "thai app review". The other hits were recipes, speech, English or empty. The best source of real delivery reviews is still our own platform, if we have one (*my inference*).

## 3. Keetawan/xlm-roberta-large-thai-aspect-based-sentiment

Source: [model card](https://huggingface.co/Keetawan/xlm-roberta-large-thai-aspect-based-sentiment), `config.json`, `model_args.json`, Hub API. *verified* unless noted.

- **What it is:** XLM-RoBERTa-large fine-tuned for **token classification** (it tags words, not whole reviews). The card says it won the aspect-based sentiment contest of Super AI Engineer Season 4 (hackathon, 2024).
- **Size:** 558,856,207 parameters, stored as F32 (about 2.2 GB, *derived*). Trained with max 256 tokens, 25 epochs, learning rate 1e-5. Uploaded July 2024, last change Dec 2024. 14 downloads in the last month.
- **Labels (15):** `Quality`, `DeliveryTime`, `StoreService`, `Appearance`, `Packaging`, `Price`, `Size`, each with a `NEG-` twin, plus `O` (not an aspect). **No neutral label. No B-/I- span prefixes.**
- **Training data:** not named. I found no public page for the contest data or its licence. The Thai label names ("product quality", "product size", "store service") suggest shopping reviews (*my inference*, as in the earlier review).
- **Metrics:** none on the card. `evaluate_during_training` was false.
- **Licence:** MIT tag. Training-data terms *unverified*.
- **Small issue:** the card's code uses the old repo name `Keetawan/xlm-roberta-large-aspect-based-sentiment`. That name still redirects to this model. *verified*.

**Mapping to our aspects** (*my inference*):

| Ours | Keetawan | Fit |
|---|---|---|
| taste | `Quality` | Loose. "Quality" covers freshness, cleanliness and more. |
| delivery speed | `DeliveryTime` | Good. |
| packaging | `Packaging` | Good. |
| price | `Price` | Good. |
| portion | `Size` | Probably. Product size may not mean portion. |
| order accuracy | none | Missing. |
| (none) | `StoreService`, `Appearance` | Drop, or keep for analysis. |

- To get one label per aspect, collect the tagged words per aspect. Positive only gives positive. Negative only gives negative. Both gives mixed. No tag gives "not mentioned". It can never say neutral.
- It gives no overall polarity. Pair it with a WangchanBERTa sentiment fine-tune for that.
- Reviews longer than 256 tokens need splitting.
- It runs on a Mac CPU or Apple GPU through `transformers` (*my inference*; not run).

## 4. Running Typhoon 2.5 4B and SEA-LION v5 on an Apple silicon Mac

From the Hub API and model cards. Sizes are file sizes. *verified* unless noted.

| Model | Params | Official local builds | 4-bit file | Licence | Context |
|---|---|---|---|---|---|
| [Typhoon 2.5 4B](https://huggingface.co/typhoon-ai/typhoon2.5-qwen3-4b) | 4.02B | [GGUF](https://huggingface.co/typhoon-ai/typhoon2.5-qwen3-4b-gguf): one file, Q4_K_M, made with the GGUF-my-repo tool. No official MLX. | 2.50 GB | Apache-2.0 (Qwen3-4B base) | 256K |
| [Qwen-SEA-LION-v5-9B](https://huggingface.co/aisingapore/Qwen-SEA-LION-v5-9B) | 9.65B (Qwen3.5-9B base) | [GGUF](https://huggingface.co/aisingapore/Qwen-SEA-LION-v5-9B-GGUF): Q4_K_M, Q6_K (7.56 GB), Q8_0 (9.79 GB), F16 (18.4 GB), plus a vision file. Also FP8 and INT4 builds for GPU servers. | 5.78 GB | MIT | 262K |
| [Nemotron-SEA-LION-v5-E4B](https://huggingface.co/aisingapore/Nemotron-SEA-LION-v5-E4B) | 8.0B stored ("E4B" = about 4B effective) | [GGUF](https://huggingface.co/aisingapore/Nemotron-SEA-LION-v5-E4B-GGUF): Q4_K_M, Q6_K (6.22 GB), Q8_0 (8.03 GB), F16 (15.1 GB) | 5.34 GB | MIT tag; base is NVIDIA Nemotron-3.5-Bolt-E4B, whose licence I did not check | 64K |

- **Name check:** the E4B model in SEA-LION v5 is **Nemotron**-based, not Qwen-based. There is no "Qwen-SEA-LION-v5-E4B". *verified* (aisingapore model list).
- **MLX:** no official MLX build for any of the three. A community 4-bit MLX of Typhoon 2.5 4B exists (`tawankri/typhoon2.5-qwen3-4b-mlx-4Bit`). Typhoon did publish official MLX for the older Typhoon 2 7B. *verified* (Hub search).
- **Ollama:** the official `scb10x` Ollama page lists Typhoon 2 and 2.1 and translate models, but **not Typhoon 2.5**. The `aisingapore` page lists SEA-LION v2 to v4.8, **not v5**. *verified* (ollama.com, read today). Ollama can pull a Hugging Face GGUF directly (`ollama run hf.co/<repo>`), so the official GGUFs should still work (*unverified* here; [HF docs](https://huggingface.co/docs/hub/ollama)).
- **Memory needed** (*my inference*): roughly the 4-bit file size plus 1 to 2 GB for the prompt cache and runtime. Typhoon 4B fits on an 8 GB Mac. SEA-LION 9B or E4B at 4-bit wants 16 GB. Q8 9B wants 16 GB with little else open.
- **Speed:** no owner publishes tokens per second for these models. The nearest public anchor is the llama.cpp Apple silicon table for a 7B model at 4-bit ([discussion 4167](https://github.com/ggml-org/llama.cpp/discussions/4167)), generation speed: M1 14, M2 22, M3 21, M4 24, M1 Pro 36, M4 Pro 50, M2 Max 61 to 66, M4 Max 70 to 83 tokens per second. Prompt reading: M1 108 to 118, M4 Pro 364 to 440 tokens per second. *verified* (table). For a 4B model expect roughly 1.5 to 2 times faster, for 9B a bit slower (*my inference*; speed scales with bytes read per token). A review of about 300 Thai tokens with a short JSON answer should take a few seconds each on a base M-series chip (*my inference*).
- **Thinking mode:** Qwen3-based models may write a reasoning block first, which adds output tokens. Check each card's switch before timing (*unverified* per model).

**Typhoon hosted API** (adds to the earlier review's section 5.1):

- Models on the free API: `typhoon-v2.5-30b-a3b-instruct` and `typhoon-v2.1-12b-instruct`. **The 4B is not served.** *verified* ([docs](https://docs.opentyphoon.ai/en/)).
- Limits: 5 requests per second, 200 per minute per text model. No token or daily cap stated. *verified* ([rate limits](https://docs.opentyphoon.ai/en/rate-limits/)).
- Price: free, "zero cost for light usage". No paid price list. The paid route was Together AI, but Together's page now says Typhoon 2.1 12B "is not available on Together's Serverless API". *verified* ([Together](https://www.together.ai/models/typhoon2-1-gemma3-12b)).
- Data use and retention terms for the free API: not on these pages. *unverified*.

## 5. Thai numbers for Claude Haiku 5.5, gpt-6-luna, Gemini 3.5 Flash-Lite

- **SEA-HELM Thai:** I downloaded the [Thai leaderboard page](https://leaderboard.sea-lion.ai/detailed/TH) and searched its embedded data. The only OpenAI entries are `gpt-oss-20b` and `gpt-oss-120b`. **No Claude, no GPT-6, no Gemini entry.** *verified*.
- **Claude's own language table:** [multilingual support](https://platform.claude.com/docs/en/build-with-claude/multilingual-support) gives Global-MMLU scores for Haiku 5.5 as a share of its English score (Indonesian 97.1%, Chinese 97.7%, Hindi 96.6%). **Thai is not in the table.** It is general knowledge, not sentiment. *verified*.
- **ThaiExam (HELM)** and Typhoon's evals: search found no entry for these three models. I could not open the current ThaiExam table (redirects). *partial*.
- Comparison blogs (DataCamp, Apidog, CometAPI) compare Haiku 5.5 and gpt-6-luna on general benchmarks only, and some name the OpenAI model inconsistently. Not used. *partial*.
- **Result:** no published Thai sentiment or Thai classification number for any of the three. We must measure.

**Claude Haiku 5.5 price** ([pricing](https://platform.claude.com/docs/en/about-claude/pricing), *verified* today):

| | Input | Output | Cache hit | Batch in / out |
|---|---|---|---|---|
| Prompt up to 100,000 tokens | $0.10 / MTok | $0.50 / MTok | $0.01 / MTok | $0.05 / $0.25 |
| Prompt over 100,000 tokens | $0.50 / MTok | $2.50 / MTok | $0.05 / MTok | $0.25 / $1.25 |

- Same as the earlier review. New detail: Claude 4.7 and later use a tokenizer that makes about 30% more tokens for the same text, so compare cost per review, not per token. US-only routing costs 1.1x. No free tier; minimum credit purchase $5. *verified*.

## 6. Published Thai aspect-based sentiment with an LLM (zero-shot)

**I found none that reports a Thai number I could read.**

- **M-ABSA** ([arXiv 2502.11824](https://arxiv.org/html/2502.11824v2)) tests zero-shot Llama-3.1 8B, Mistral 7B, Gemma-2 9B and Qwen-2.5 7B. The text gives LLM results only as an average over domains in a figure, with no Thai value in the text. Its Thai restaurant numbers are for mT5 trained on English (43.3 F1 on category-sentiment, 49.3 on term-sentiment). Thai text there is translated English. *partial* (figure not read).
- **Deng et al.** ([arXiv 2412.12564](https://arxiv.org/html/2412.12564v3)): zero-shot ABSA with nine LLMs including Claude 3.5, GPT-4o and Gemini 1.5, but only English, French, Spanish, Dutch, Russian. **No Thai.** *verified*.
- **Wu et al. (2024)**, as cited by [Hellwig et al.](https://arxiv.org/html/2502.13044v3): multilingual zero-shot ABSA, GPT-4o with chain-of-thought 52.81 F1 versus fine-tuned XLM-R 68.86. Languages not checked. *partial*.
- **Thai finance aspects** ([arXiv 2511.13481](https://arxiv.org/html/2511.13481v1)): no LLM tested. WangchanBERTa gets 0.77 accuracy on 3-class sentiment. *verified*.
- The lesson from other languages (*my inference*): zero-shot LLMs trail fine-tuned models on aspect extraction, but our task is easier. Aspects are fixed and named in the prompt, so it is closer to classification than extraction.

## Gaps

- **Wongnai test labels:** who made the archive.org "withtest" file, and whether those stars are Wongnai's. I checked only row 1 against GitHub.
- **Keyword shares** are substring counts with no word splitting and no manual check of hits, except the `สั่งมาทาน` case. Real delivery and order-accuracy shares could be lower or higher.
- **LGPL:** gnu.org did not load, so the GPL-3.0 section 2 wording is from memory. Whether LGPL covers user-written review text is not assessed.
- **Keetawan:** contest data, domain and any score are unknown. I did not run it.
- **SEA-LION E4B base licence** (NVIDIA Nemotron) not read. Thinking-mode defaults not checked per model.
- **Speed:** no measured tokens per second for these exact models; anchors are for a 7B model.
- **Typhoon API** data-use terms not found.
- **ThaiExam** current table not opened. M-ABSA's per-language LLM figure not read.
- **App-store review terms** for collecting LINE MAN / Grab / foodpanda reviews not checked.
- Nothing here ran a model or a paid API. Downloads and counts were done in the session scratchpad with Python in isolated mode; no data was copied into the repo.
