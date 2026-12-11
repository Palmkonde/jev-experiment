# Which aspects to label in food delivery restaurant reviews

Research date: 2026-12-11. Web pages and datasets were read on this date.

Labels used below:

- *verified*: I read the source that owns the claim, or I counted the data myself.
- *partial*: I saw only search-result text, or only part of the source.
- *unverified*: I could not check it.
- *my inference* / *my recommendation*: my own judgement, not a fact from a source.

An **Aspect** is one topic a review can speak about (see `intent-search/GLOSSARY.md`). Today's list is taste, delivery speed, packaging, price and rider ([spec, issue #3](https://github.com/Palmkonde/jev-experiment/issues/3)). "Mention share" means: of all reviews, the percentage that say anything about that aspect.

## Short answer

- **Recommendation: replace `rider` with `portion` (ปริมาณ).** Keep taste, delivery speed, packaging and price. Still five aspects.
- **Your hypothesis holds.** In 69,480 real reviews from an Iranian food delivery app, **6.0%** mention the courier (rider). It is the rarest aspect on our list. 14.0% mention portion size, 10.8% packaging, 10.5% price, 19.5% delivery time, 71.0% the food (*verified*, my count of [this dataset](https://huggingface.co/datasets/Phazel/persian-food-review-aspects); its labels were made by a model, not by people).
- **Apps ask about the rider separately.** ShopeeFood Thailand, LINE MAN and Uber Eats have a rider rating apart from the restaurant rating (*verified*, section 3).
- **Against the hypothesis:** the rider is not absent. About 1 review in 17 still mentions the courier, and more than half of those mentions are praise.
- **Wrong or missing items** is frequent (21.1%) but almost always a complaint, so it cannot meet the spec's "at least 10 positive" rule honestly. Leave it out and say so.
- **No Thai delivery review data.** I found no open Thai dataset of delivery reviews and no published Thai mention counts. The best evidence is Persian.
- **Cost of the change:** about 20 or more invented reviews need new text about portion size. Do it **before** hand labelling starts.

## 1. How often reviews mention each aspect

### 1.1 The three counts

| Aspect | SnappFood: **delivery** reviews, Persian, 69,480 | ASAP: **dine-in** reviews, Chinese, 46,730 | Wongnai: **mostly dine-in**, Thai, 40,000 |
|---|---:|---:|---:|
| Food: taste, freshness, temperature | **71.0%** | 94.6% (taste only) | 89.5% |
| Wrong or missing items | **21.1%** | not an aspect | 0.4% |
| Delivery time | **19.5%** | not an aspect (15.4% mention serving time) | about 0% |
| Portion size | **14.0%** | 43.6% | 21.2% |
| Packaging | **10.8%** | not an aspect | 1.3% |
| Price, value | **10.5%** | 49.6% (price level) | 54.3% |
| Rider | **6.0%** | not an aspect | about 0% |
| Service: shop staff, app, support | **5.9%** | 57.4% (staff attitude) | 33.6% |

All numbers are *verified* (my counts). **Only the first column is about delivery.** Dine-in writers have no rider and no box, so the other two columns cannot test the rider hypothesis. They only show that portion size is a common topic in restaurant reviews.

Compare numbers inside one column, not across columns. The three were counted in different ways.

### 1.2 SnappFood (the main evidence)

**What it is.** Customer comments from SnappFood, an online food delivery company. The texts come from the [ParsBERT paper](https://arxiv.org/abs/2005.12515) (70,000 comments, labelled happy or sad). Aspect labels were added in October 2026 in [persian-food-review-aspects](https://huggingface.co/datasets/Phazel/persian-food-review-aspects), licence CC BY-SA 4.0. *verified*.

**How I counted.** I downloaded all three splits and counted the rows where each aspect column is not empty. "Food" means the `taste` or `food_quality` column.

| Aspect | All | In "happy" reviews | In "sad" reviews | Praise among the mentions |
|---|---:|---:|---:|---:|
| Food (taste or quality) | 71.0% | 69.9% | 72.1% | |
| Wrong or missing items | 21.1% | 15.2% | 27.1% | 7% |
| Delivery time | 19.5% | 25.2% | 13.7% | 56% |
| Portion | 14.0% | 12.8% | 15.1% | 20% |
| Packaging | 10.8% | 9.8% | 11.8% | 25% |
| Price | 10.5% | 8.7% | 12.4% | 17% |
| **Courier** | **6.0%** | 7.6% | 4.4% | 56% |
| Service | 5.9% | 5.5% | 6.4% | |

**Courier cross-check without the model.** The Persian word for courier (پیک) appears in 6.7% of the reviews. Some of those are about the delivery fee. Counting a review if it has the label **or** the word gives 7.6%. So the rider share is low either way. *verified*.

**Their definitions match ours.** Their [guideline](https://huggingface.co/datasets/Phazel/persian-food-review-aspects/blob/main/ANNOTATION.md) puts "late" under delivery time even when the text blames the courier, and uses `courier` only for the courier's behaviour. Our labelling guide does the same. *verified*.

**Limits.**

- A model (Claude Haiku 5.5) made the aspect labels. The author checked it on only 55 reviews (aspect detection F1 0.91 to 0.93) and says 55 is too few to report an accuracy ([card](https://huggingface.co/datasets/Phazel/persian-food-review-aspects)). *verified*.
- Happy and sad are about half each. That is probably not the real mix (*my inference*). The two middle columns show that the courier stays between 4.4% and 7.6% whatever the mix.
- It is Persian, from Iran, collected around 2020 or earlier. Thai customers may write differently (*my inference*).

### 1.3 ASAP (Meituan-Dianping, dine-in)

46,730 Chinese restaurant reviews with 18 aspects labelled by people ([paper](https://aclanthology.org/2021.naacl-main.167/), [data](https://github.com/Meituan-Dianping/asap), Apache-2.0). I counted the rows where an aspect is not `-2` (not mentioned), over all three splits. *verified*. These are Dianping reviews of restaurant visits: there is no delivery or rider aspect.

### 1.4 Wongnai (Thai, mostly dine-in): rough keyword count

40,000 reviews from the training split of [wongnai_reviews](https://huggingface.co/datasets/Wongnai/wongnai_reviews), LGPL-3.0. There are no aspect labels, so I counted a review when its text matched a keyword pattern. **This is very rough.** It does not handle negation or meaning.

| Aspect | Pattern (regular expression, lowercase text) |
|---|---|
| Food | `อร่อย\|รสชาติ\|รสชาด\|หวาน\|เค็ม\|เผ็ด\|เปรี้ยว\|จืด\|กลมกล่อม\|หอม\|กรอบ\|นุ่ม` |
| Price | `ราคา\|แพง\|คุ้ม\|บาท` |
| Portion | `ปริมาณ\|ให้[^ \n]{0,12}?(เยอะ\|น้อย\|แน่น)\|(จาน\|ชิ้น\|ชาม\|ไซส์\|ไซด์)(ใหญ่\|เล็ก)\|จุใจ\|น้อยไป` |
| Service | `บริการ\|พนักงาน\|เจ้าของร้าน\|แม่ค้า\|พ่อค้า` |
| Packaging | `แพ็ค\|แพ็ก\|แพค\|บรรจุภัณฑ์\|packag\|ใส่กล่อง\|ใส่ถุง` |
| Delivery speed | `(ส่ง\|เดลิเวอรี่?\|delivery)[^ \n]{0,8}?(ช้า\|ไว\|เร็ว\|นาน\|ตรงเวลา)` |
| Rider | `ไรเดอร์\|ไรเดอ\|rider\|คนส่งอาหาร\|คนส่งของ\|คนมาส่ง\|พนักงานส่ง\|พนักงานจัดส่ง\|แมสเซ็?นเจอร์` |
| Wrong or missing | `ส่งผิด\|ได้ผิด\|ผิดเมนู\|เสิร์ฟผิด\|ลืมใส่\|ลืมให้\|ไม่ได้ใส่\|ได้ไม่ครบ\|ของไม่ครบ` |

- Only **69 of 40,000** reviews name delivery or a delivery app. This data is not about delivery.
- The rider pattern matched 10 reviews. I read all 10: at most 3 are about someone bringing food to a customer. One was about Kamen Rider.
- I read 25 random portion matches: about 4 in 5 really talk about the amount of food. The rest are things like "many menu choices".
- The price share is too high, because reviews often list prices in baht without an opinion.

### 1.5 Other counts

- **App store reviews (about the app, not a restaurant).** A student project labelled Hinglish reviews of Indian delivery apps. In its test set of 277 reviews: food quality 72, app experience 69, refund and support 66, delivery time 63, price and offers 53, delivery partner 25 (9%), packaging 8 (3%) ([results file](https://github.com/shrmilamango/sentio.io/blob/main/ML/results/RESULTS.md)). It lists a Google Play scraper among its tools, so I read these as app store reviews (*my inference*). *partial*: small, and 84% of the reviews are negative. Even here, where people complain to the app itself, the rider is mentioned less than food, time or price.
- **Not counted.** A CC BY 4.0 [foodpanda Bangladesh set](https://data.mendeley.com/datasets/2p5cyjwmrx/1) and a CC BY 4.0 [Korean delivery app set](https://data.mendeley.com/datasets/rnyrpzyw3h/2) exist, but the download was blocked by a browser check. The Korean one comes from restaurants that give rewards for 5-star reviews, so it would be a biased sample anyway.

## 2. Aspect lists that others use

| Source | Domain | Aspects | Rider? | Portion? | Status |
|---|---|---|---|---|---|
| [SemEval-2014](https://aclanthology.org/S14-2004/) | Restaurants | food, service, price, ambience, other | no | no (part of food) | *verified* |
| SemEval-2015 / [2016](https://aclanthology.org/S16-1002/) | Restaurants | 6 things (restaurant, food, drinks, ambience, service, location) × 5 qualities (general, prices, quality, style and options, other) | no | yes, inside "style and options" | *verified* ([guideline](https://alt.qcri.org/semeval2015/task12/data/uploads/semeval2015_absa_restaurants_annotationguidelines.pdf)). Delivery and takeout count as service. |
| [ASAP](https://aclanthology.org/2021.naacl-main.167/) (Meituan) | Restaurants, dine-in | 18, in food, price, service, ambience, location | no | **yes** | *verified* |
| [SnappFood aspects](https://huggingface.co/datasets/Phazel/persian-food-review-aspects) | **Delivery** | overall, taste, food quality, portion, price, order accuracy, packaging, delivery time, courier, service | **yes** | **yes** | *verified* |
| [Sentio](https://github.com/shrmilamango/sentio.io) | Delivery apps | delivery time, food quality, packaging, delivery partner, app experience, price and offers, refund and support | **yes** | no | *verified* for the list |
| [Grab review summaries](https://engineering.grab.com/automated-merchant-review-summary-system-with-integrated-feedback) | **Delivery**, restaurant reviews | topics "such as taste, packaging, and portion size"; the post also names value and delivery experience | not named | **yes** | *verified*. Examples, not a full list. |
| Yogiyo ratings, as described in [a 2021 study](https://koreascience.kr/article/JAKO202102539807561.page) | **Delivery**, Korea | the app's own scores: taste, quantity, delivery | no | **yes** | *verified* abstract |
| Yemeksepeti ratings, as used in [a Turkish study](https://dergipark.org.tr/en/pub/ijiea/article/1956584) | **Delivery**, Turkey | the app's own scores: speed, service, taste | not named | no | *verified* abstract |
| [Keetawan Thai aspect model](https://huggingface.co/Keetawan/xlm-roberta-large-thai-aspect-based-sentiment) | Thai, looks like shopping (*my inference*) | quality, delivery time, store service, appearance, packaging, price, size | no | "size" of the product | *verified* model card |

What this shows (*my inference*):

- **Food and price** are in almost every list.
- **Portion** is in most delivery lists.
- **Rider** appears only in the two lists that cover the whole order or the app. The lists made for a restaurant's page (Grab, Yogiyo, Yemeksepeti) do not name it.

I found **no Thai aspect list made for food delivery reviews**.

## 3. How apps collect feedback about the rider

| App | Rider feedback | Status |
|---|---|---|
| **ShopeeFood (Thailand)** | Separate. The buyer must rate and send the rider rating **before** they can rate the shop and dishes. Each has stars, topic buttons and optional text. | *verified* ([help page](https://help.shopee.co.th/portal/5/article/142181), Thai) |
| **LINE MAN** | Separate screens: first the rider, then stars for the restaurant. | *verified* ([design post by LINE MAN Wongnai staff](https://th.linkedin.com/pulse/%E0%B9%80%E0%B8%9B%E0%B8%94%E0%B9%80%E0%B8%9A%E0%B8%AD%E0%B8%87%E0%B8%AB%E0%B8%A5%E0%B8%87%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%AD%E0%B8%AD%E0%B8%81%E0%B9%81%E0%B8%9A%E0%B8%9A-live-activities-%E0%B8%82%E0%B8%AD%E0%B8%87-line-man-pada-kanchanapinpong), 23 Mar 2023; I read the LinkedIn copy) |
| **Uber Eats** | Separate. The courier gets thumbs up or down with ready-made reasons; negative reasons go only to Uber. The restaurant gets 1 to 5 stars. | *verified* for Ireland ([policy](https://www.uber.com/ie/en/legal/ratings-and-reviews-on-uber-eats/)) |
| **Grab** | Separate delivery-partner rating and merchant rating. | *partial* ([help page](https://help.grab.com/passenger/en-my/360026391211), Malaysia; it did not load, I saw search text only) |
| **DoorDash** | Separate Dasher rating. Public store reviews that are mainly about delivery problems may be rejected. | *partial* ([Dasher ratings](https://help.doordash.com/en-us/dashers/article/dasher-ratings-explained), [store reviews](https://help.doordash.com/en-us/merchants/article/how-are-customer-reviews-collected-and-displayed); both returned 403, search text only) |
| **foodpanda** | Search text suggests one review form covers restaurant, food and delivery. | *unverified* |

One more fact: LINE MAN [does not count a 1 to 3 star rider rating](https://linemanpartner.com/rider/moon-rating/) when the customer's reason is outside the rider's control, for example the taste of the food (*verified*). So customers sometimes put restaurant complaints into the rider box. The two boxes are separate, but people do not always keep them apart.

**What this means for the hypothesis** (*my inference*): when the app asks about the rider first, in its own box, a customer has less reason to repeat it in the restaurant review. I found **no study that measures this effect**.

## 4. Verdict on the hypothesis

"Most people do not talk about the rider in a restaurant review."

| For | Against |
|---|---|
| 94% of SnappFood delivery reviews do not mention the courier. | 6% do. In a busy restaurant that is still many reviews. |
| The rider is mentioned less than portion, packaging, price and delivery time. | It is mentioned about as often as service (5.9%). Price and packaging are also only about 1 in 10, so "most people do not talk about it" is true for them too. |
| ShopeeFood Thailand, LINE MAN and Uber Eats collect rider ratings apart from the restaurant review. | Two published delivery aspect lists (SnappFood, Sentio) do include the rider. |
| Grab's restaurant review topics do not name the rider. | An old search snippet says LINE MAN users saw one combined rating (*partial*, see `review-sections-in-food-apps.md` 1.2). The 2023 design post disagrees. |

**Supported**, with one limit: the count is from Iran, not Thailand.

## 5. Recommendation (*my recommendation*)

| Aspect | Decision | Evidence | Why |
|---|---|---|---|
| **taste** | Keep | **Strong** | The most mentioned topic in all three datasets. In every list. Our `taste` already covers freshness and temperature. |
| **delivery speed** | Keep | **Medium to strong** | 19.5% of delivery reviews. In most delivery lists. Some of it is not the restaurant's fault. |
| **packaging** | Keep | **Medium** | 10.8%. Grab names it. It only matters for delivery, so dine-in data cannot support it. |
| **price** | Keep | **Medium** | 10.5% in delivery data, far higher in dine-in data. In most lists. |
| **portion** | **Add** | **Medium to strong** | 14.0%, more than price or packaging. Grab, Yogiyo, ASAP and SnappFood all have it. Today it has no column, and the guide sends it to `overall`. |
| **rider** | **Drop** | **Medium** | 6.0%, the rarest. Apps rate the rider separately. A restaurant cannot fix it. |
| wrong or missing items | Do not add now | Frequency: medium. Fit: poor | 21.1%, so a real product should have it. But only 7% of mentions are praise, so "10 positive" would need unnatural reviews. Only SnappFood's list has it. |
| shop service | Do not add | Weak for delivery | 5.9%, and that includes the app and support. |

If the rider must stay for the demo, add `portion` as a sixth aspect instead. That costs one more column over 155 reviews and changes "six `choice` questions" to seven. I would not do this.

## 6. What changes if the list changes

**The 30-mention rule.** The spec wants each aspect in at least 30 of 155 reviews, with at least 10 positive and 10 negative (spec 3.2). At the SnappFood shares, 155 real reviews would hold about 9 rider mentions, 22 portion, 16 packaging, 16 price, 30 delivery time (*my arithmetic*). So the invented set already shows these aspects more often than real life would. That is fine for testing a labeller, but the report should say so.

**The invented reviews.** A rough keyword count of `intent-search/seed/reviews.jsonl` finds portion words in about **11** reviews and rider words in about **38**. So:

- Adding `portion` needs about **19 or more** reviews edited to mention it, with at least 10 positive and 10 negative. I did not judge which way the existing 11 lean.
- Dropping `rider` needs **no** text change. Rider sentences stay and count toward `overall` only. Replacing some of them with portion sentences is an easy way to make the edits.
- Whoever edits must keep each planted case working.

**Files to change** (found by searching `src/`, the docs, the sheet script and the seed reviews):

| Where | Change |
|---|---|
| `intent-search/seed/reviews.jsonl` | Portion text, as above |
| `intent-search/review-sentiment/answer-key.csv` | Still blank today. Delete it and run `sheet.js` again, because `sheet.js check` rejects changed text. **Do not do this after labelling starts.** |
| `intent-search/review-sentiment/sheet.js` | `ASPECTS`, and the self-check that names `rider` |
| `intent-search/review-sentiment/labelling-guide.md` | The aspect table, the "Does not cover portion size" notes, and the "Anything else" line |
| `intent-search/src/server/answerKey.test.ts` | The `aspects` list |
| `intent-search/GLOSSARY.md` | The **Aspect** entry |
| [Spec #3](https://github.com/Palmkonde/jev-experiment/issues/3) | Sections 3.1, 3.2, 5, 6 (Thai name, for example ปริมาณ), 7.2 |

**A suggested rule for the guide**, so portion and price do not overlap: `portion` is how much food ("ให้น้อย", "จานใหญ่"). `price` is money ("แพง", "คุ้ม"). "น้อยไปสำหรับราคานี้" (too little for this price) gets both. In SnappFood, 23% of portion mentions also mention price (*verified*).

## 7. Gaps

- **No Thai delivery review counts.** No open Thai delivery review dataset and no Thai study with mention shares turned up in my searches. A better check: a person reads 100 real reviews in a Thai app and tallies the topics.
- **The main number rests on one dataset**, in Persian, with model-made labels that I did not check by hand beyond the courier word.
- **Rider rating screens:** Grab and DoorDash are *partial*, foodpanda *unverified*. No app screen was seen.
- **Which topic buttons** ShopeeFood and LINE MAN offer for the restaurant: not found.
- **No evidence** that a separate rider box actually lowers rider mentions in restaurant reviews.
- Two licensed delivery datasets (Bangladesh, Korea) were not downloaded.
- The keyword counts are rough. The counting scripts are in the session scratchpad only, not in the repo.
- I did not open `planted-cases.json` or `seed/patterns.json`. I ran no model.
