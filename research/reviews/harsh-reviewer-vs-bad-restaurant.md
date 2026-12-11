# Harsh reviewer or bad restaurant?

Research date: 2026-12-09. Web pages were read on this date. Page dates are given where the page shows one.

Question: one reviewer gives 1 star to every restaurant. Another restaurant gets 1 star from many different reviewers. The first is probably a habit of the reviewer. The second is probably a bad restaurant. What published methods or app features separate the two, and what data does each need?

Labels used below:

- *verified*: I read the page or paper that owns the claim.
- *partial*: I saw only search-result text, an abstract, or part of the source. Or the page was blocked.
- *unverified*: I could not check it.
- *my inference* / *my recommendation*: my own judgement, not a fact from a source.

The mock-up has **stars, text and a reviewer id, and no order data**. "Usable" below means usable with only those three fields.

## Short answer

- **The core signal is the reviewer's other reviews.** The two cases look the same on one restaurant page. They differ only when you look across restaurants. For a reviewer: do they give 1 star to everyone? For a restaurant: do reviewers who give other stars also give it 1 star? This needs the reviewer id and the stars. The mock-up has both. (*my inference*, from the methods below.)
- **Averages that resist few extreme ratings** (shrunk average, median, minimum count) fix small samples. They do **not** fix a harsh reviewer who writes many reviews. They need only stars. IMDb, Just Eat and Yandex all publish a version of this.
- **Reviewer-bias correction** (subtract the reviewer's habit) is the standard recommender-system answer. It needs every reviewer's stars across restaurants. Yes in the mock-up, if each reviewer id appears on several restaurants.
- **Verified purchase** is used by Amazon, and DoorDash and Just Eat tie ratings to orders (*partial*). It needs order data. **Not usable** in the mock-up.
- **Filtering systems.** Yelp and Wongnai both hide low-credibility reviews and leave them out of the star average. Both name the reviewer's history as a signal. Neither publishes the formula. Wongnai's page is from 2016.
- **Thai apps.** Wongnai has a first-party filter post (2016) and community guideline (undated). I found **nothing first-party** from LINE MAN, foodpanda Thailand or Grab on how they treat extreme ratings. Grab's terms ban fake reviews but give no method.
- **My recommendation:** in the mock-up, show the plain average next to a shrunk average. Add a per-reviewer count, mean and spread. Flag a reviewer who gave the same extreme star on every review. Do not drop reviews silently.

## 1. Averages that resist a few extreme ratings

All of these need **only the stars** (and a count).

| Method | What it does | Who publishes it | Status |
|---|---|---|---|
| **Bayesian / shrunk average** | Pull a small-sample average toward the global average. Weight = count / (count + m). IMDb's Top 250 formula is `(v/(v+m))·R + (m/(v+m))·C`: R is the title's mean, v its votes, m a minimum, C the mean over all titles. | The formula is a community version. IMDb says it publishes "weighted vote averages rather than raw data averages", applies a different weighting "when unusual voting activity is detected", and does "not disclose the exact method". | IMDb help page *verified* (no date shown). The formula text is *partial*: from search results about community sources, not read on IMDb. |
| **Pseudo-ratings as a prior** | Add fixed ratings before real ones arrive. Yandex Eats gives a new restaurant ten hidden 5-star "welcome ratings", counted in the score. This acts like a prior with a pull toward 5. | Yandex Eats vendor help ([page](https://yandex.com/support/eda-vendor-en/en/rating/see-rating), no date shown) | *verified*. That this equals a shrunk average is *my inference*. |
| **Minimum review count** | Show no rating until enough reviews exist. Yandex Eats shows a rating once there are ten user ratings. Just Eat sets no minimum: a rating appears after the first review. | Yandex page above; [Just Eat help](https://justeatukpoc.zendesk.com/hc/en-us/articles/30664415480477-How-do-ratings-work), updated 23 Apr 2026 | *verified* |
| **Median** | Just Eat's restaurant rating is the median of ratings from the last 12 months. One 1-star cannot move a median much. | Just Eat page above | *verified* |
| **Rolling window of recent orders** | Yandex Eats uses the last 200 order ratings, newer ones weigh more. It also removes "suspicious or unfair" ratings. | Yandex page above | *verified*. The way it finds "suspicious" ratings is not stated. |
| **Wilson lower bound** | A confidence bound on the share of positive votes. Good for thumbs up/down. The author limits it to "positive and negative ratings (i.e. not a 5-star scale)". | [Evan Miller, 6 Feb 2009](https://www.evanmiller.org/how-not-to-sort-by-average-rating.html) (an essay, not an owner's page) | *verified* for what it says. Needs a 5-star-to-up/down step first (*my inference*). |
| **Trimmed mean** | Drop the lowest and highest few percent, then average. | I found **no app that says it uses a trimmed mean** for restaurant ratings. | *unverified* as an app feature. It is a standard statistic. |

What they fix and what they do not (*my inference*):

- They fix **small samples**: one angry 1-star on a restaurant with two reviews.
- They do **not** tell a bad restaurant from a harsh reviewer. A harsh reviewer with 50 reviews adds 50 low stars to 50 different restaurants. A median or shrunk average still sees one 1-star on each.
- A shrunk average also helps a **bad** restaurant hide a little: it is pulled up toward the global mean when reviews are few.

## 2. Ratings corrected for the reviewer's habit

**Idea.** Predict a star as: global mean + reviewer offset + restaurant offset. The reviewer offset is how far that reviewer sits above or below the average. Subtract it to get a "habit-free" rating. In recommender-system papers this is the **baseline predictor** or **user bias**.

| Source | What it says | Data needed | Status |
|---|---|---|---|
| Koren, "Factorization Meets the Neighborhood", KDD 2008, pp. 426-434. Baseline `b_ui = μ + b_u + b_i`. The related BellKor Netflix Prize report says b_u and b_i "indicate the observed deviations of user u and item i, respectively, from the average" and fits them by regularised least squares. | The standard baseline. Regularisation shrinks the offset of a reviewer with few ratings toward zero. | Reviewer id, restaurant id, stars. | *partial*. I got the formula from a secondary summary and a search snippet. The ACM PDF and the BellKor PDF did not read as text. |
| [UserReg, Zhang, Ganchev, Nikolov, Stevenson (arXiv 2102.07601)](https://ar5iv.labs.arxiv.org/html/2102.07601), likely 2021 | Defines "μ … the global average rating, and bu and bi … the user bias and item bias". Does not discuss reviewers with few ratings. | Same | *verified* for the definition |
| [Wadbude, Gupta, Mekala, Karnick, "User Bias Removal in Review Score Prediction" (arXiv 1612.06821, 2016)](https://arxiv.org/abs/1612.06821) | Treats each user's personal scale as noise. Normalises by the user's own mean and standard deviation, then trains one global model on **review text**. Tested on Amazon data. The search summary says it assumes the product's average is unbiased, so a user's gap from it is their bias. | Reviewer's other ratings, plus text. | Abstract *verified* (the page did not give the abstract text). The mean/deviation detail is *partial*: search summary. |
| [LensKit docs](https://lkpy.readthedocs.io/en/0.14.1/bias.html) | A bias model that subtracts the offsets from ratings, and adds them back. Unknown users get zero bias. | Same | *partial*: search summary only |

Limits (*my inference*):

- A reviewer with **one** review has no habit to measure. Regularisation gives them offset near zero, which is correct but means the method says nothing.
- The method assumes the restaurants a reviewer picked are average. If a reviewer only reviews restaurants that are bad, the method wrongly calls them harsh. Having enough reviewers per restaurant helps.
- The offsets are fitted jointly, so many restaurants and reviewers are needed for stable numbers.
- I found **no app** that says it shows reviewer-adjusted ratings to customers. It is a research and recommendation technique.

**The "same star on everything" case** is the simplest version. A reviewer with n reviews and zero spread in stars is flagged. That needs only stars and the reviewer id. No paper I read states this rule as a standard. It is a special case of the offset (*my inference*).

## 3. Models of reviewer behaviour, built to find spam

These look at the reviewer's whole record, not at one review.

| Source | Idea | Data needed | Status |
|---|---|---|---|
| Lim, Nguyen, Jindal, Liu, Lauw, "Detecting Product Review Spammers Using Rating Behaviors", CIKM 2010, pp. 939-948 | Scores reviewers on behaviours: targeting specific products, and **rating deviation** from other reviewers. | Reviewer id, product id, stars (and time) | *partial*: bibliographic data and a one-line summary from search results. Full PDF returned 403. Details on the exact inputs are *unverified*. |
| [Kumar et al., "FairJudge" (arXiv 1703.10545, 2017)](https://arxiv.org/abs/1703.10545) | Defines three linked scores: a user's **fairness**, each rating's **reliability**, and each product's **goodness**. "A user is fair if it provides reliable ratings that are close to the goodness of the product." Solved by iteration, so a rater and a product are judged together. | Ratings graph. The abstract adds "behavioral properties" of users and products. No text mentioned. | Abstract *verified*. The exact inputs are in the paper body, which I did not read. |

FairJudge is the nearest published match to the question: it separates "this rater is off" from "this product is bad" by solving both at once (*my inference*). It is heavier than the mock-up needs.

## 4. Checks that the reviewer really ordered

| Who | What they say | Data needed | Status |
|---|---|---|---|
| **Amazon** | Stars use "advanced models … not just a simple average". Newer reviews and reviews "from customers who make verified purchases" weigh more. Amazon says it has "safeguards to ensure reviews are authentic" and gives no detail. | Order data | [Amazon staff post, 24 Jul 2025](https://www.aboutamazon.com/news/retail/amazon-customer-reviews-star-ratings). *verified*. The search result called the model "machine-learned"; the post does not say that. |
| **DoorDash** | A merchant help page, per search results: reviews tie to a real order. The exact formula is not shown and "may change over time to give more weight to recent, high-quality feedback". | Order data | *partial*. The help page returned 403. I saw only search-result text. |
| **Just Eat (UK)** | Ratings are "your order" ratings averaged per order. The page does not state that only buyers can rate. | Order data | *verified* for the calculation (Just Eat page above). The "buyers only" part is *unverified*. |
| **foodpanda (Pakistan site)** | Search result says its "Panda Score" counts only ratings from verified customers who reviewed after an order. | Order data | *partial*. Page returned 403. It is a Pakistan site. Thailand is *unverified*. |
| **Grab (Thailand terms)** | [UGC terms, last modified 9 Jan 2024](https://www.grab.com/th/en/terms-policies/ugc-terms-reviews/): "Fake, deceptive or misleading content" is banned. Grab may "take down, delete or hide" reviews. The page does not say whether a reviewer must have ordered, and does not address star ratings. | n/a | *verified* for what it says |

A verified order tells you the person was a real customer. It does **not** tell you whether a 1-star is a habit or a fair complaint. It removes fake and rival reviews. It needs order data the mock-up lacks.

## 5. Review filtering: Yelp, Wongnai, Google, Tripadvisor

### 5.1 Yelp (best known)

What Yelp says ([Trust & Safety page](https://trust.yelp.com/recommendation-software/), no date shown; support pages show only "Copyright 2004-2026"):

- "Automated software evaluates every review based on hundreds of signals of quality, reliability, and user activity on Yelp."
- Four named concerns: **conflicts of interest**, **solicited reviews**, **reliability** ("potentially unreliable reviews include those written by less active users") and **usefulness** ("tries to exclude unhelpful rants or raves").
- Not-recommended reviews stay viewable, but "don't factor into the business's overall star rating or review count."
- A review may be left out "simply because the software doesn't know enough about the reviewer". Recommendations can change over time.
- Support says staff cannot override the software, and a real customer's review may go unrecommended when "there isn't enough information to recommend it" ([Yelp Business help](https://biz.yelp.com/support-center/article/Why-aren-t-all-of-my-reviews-being-recommended), no date shown).
- The star rating is built from recommended reviews only, rounded to the nearest half star. I got this from search results quoting Yelp's 2023 Trust & Safety Report. I did not read that report. *partial*.

All of the Yelp text above is *verified*, except the star-rounding line. The page does **not** say that the software checks the reviewer's other star ratings, or treats "always 1 star" as a signal. The words "less active users" suggest the count of a reviewer's reviews matters, not their star pattern.

An outside audit ([Singhal et al., "Auditing Yelp's Business Ranking and Review Recommendation Through the Lens of Fairness", ICWSM 2025, arXiv 2308.02129](https://arxiv.org/html/2308.02129v2), *partial*: I read the first 100,000 of 115,313 characters) found:

- Reviews from users with more friends and more reviews are more likely to be recommended.
- The effect of review count is strongest for users at the low end.
- It does **not** study star extremes as a predictor.
- It used a 2023 snapshot. Yelp does not expose user ids for not-recommended reviews, so the authors could not list unique users.

So the best-known filter leans on **reviewer activity**, and an outside audit finds it penalises new reviewers (*my inference*, from the audit's own reading). Copying that would punish a new reviewer who is truthfully unhappy.

### 5.2 Wongnai (Thai)

- [Wongnai blog "filter review", 7 Oct 2016](https://www.wongnai.com/blogs/filter-review), *verified*, Thai: the restaurant page shows only reviews that are "likely" credible. Low-credibility reviews "may not be shown and not counted in the restaurant's score." It names the reasons: fake reviews, owner reviews, troll reviews and paid reviews.
- Signals named: each person's **review history**, the **characteristics and quality of the review**, and the **reviewer's credibility**. Frequent users are more likely to count as credible than people who never used the platform.
- Filtered reviews stay in the system and can be shown by click. A user can report a wrongly filtered review.
- Not stated: any formula, threshold, or mention of extreme ratings.
- [Wongnai Community Guideline](https://www.wongnai.com/community-guideline) (no date; footer "2010-2026"), *verified*, Thai: bans reviews based on hearsay or copied content (2.2, 1.3). Bans biased reviews for an acquaintance's business and says owners should not write their own (2.2, 9.6). Discourages "giving a restaurant a low score without reason" (2.5). Sponsored reviews must be labelled (2.4). Reviews can be hidden during an investigation, hidden for good if they "seem untrustworthy" (such as suspected hidden advertising), or deleted (10.1-10.3).
- Wongnai's page says **nothing** on the case "this reviewer gives 1 star to everyone".

This is a 2016 description. Whether it is the same today is *unverified*.

### 5.3 Google Maps and Tripadvisor (not Thai food apps, for contrast)

- [Google, Thai blog, 2 Feb 2022](https://blog.google/intl/th-th/products/consumer-products/2022_02_google-maps-101-google-maps/), *verified*: machines are the first check. They look at the reviewer's account ("any history of suspicious behavior?"), and at places that receive "an unusually high number of 1 or 5-star reviews over a short period of time". They also look at groups reviewing the same cluster of businesses. Humans check flagged content. This is the clearest first-party mention of **star bursts** and **reviewer history** together. It does not say how a habitual 1-star reviewer is treated.
- Tripadvisor's transparency reports (2018-2025) give counts and a three-part process (auto-detection, human review, community feedback). I saw them only through news summaries and search results, so they are *partial*. The reviewer-behaviour signals are not described there.

### 5.4 Other Thai apps

| App | What I found | Status |
|---|---|---|
| LINE MAN (Wongnai) | Nothing first-party on rating calculation, extreme ratings, or whether only buyers can review. A "Users' Choice" review campaign requires reviews from "real experience". | Not found. Campaign-rule detail is *partial* (search result). |
| foodpanda Thailand | Nothing first-party. A Pakistan page and a news story about a rival's fake 1-star review in Thailand exist. The news story shows the problem is real, not what the app does. | Not found for Thailand |
| Grab (Thailand) | Terms ban fake content (see section 4). The [2023 Grab story](https://www.grab.com/inside-grab/stories/grab-food-delivery-reviews-ratings/) shows average rating and count, and lets owners reply. It says nothing on extreme or fake reviews. The [2026 engineering post](https://engineering.grab.com/automated-merchant-review-summary-system-with-integrated-feedback) mentions "anti-abuse controls" without detail, and stratified sampling so no rating group dominates the summary. | *verified* for what each page says |
| ShopeeFood | Not searched in this pass. | *unverified* |

"Not found" means my searches did not show it. It does not mean the app does not do it.

## 6. What each method needs, and the mock-up

The mock-up needs **several reviews per reviewer id** for sections 2 and 3 to work. If each reviewer id appears once, only the stars-only methods in section 1 can run. (*my inference*)

### 6.1 How to tell the two cases apart with stars, text and reviewer id (*my recommendation*)

1. For each reviewer: count, mean, spread of stars. Flag "5 or more reviews, all the same extreme star".
2. For each restaurant: separate the 1-star reviews into those from reviewers who give other stars as well, and those from always-low reviewers. Many 1-stars from reviewers who rate others higher points to a bad restaurant.
3. Show a shrunk average next to the plain average. Show the review count.
4. Use the text to cross-check. A 1-star with a specific complaint ("ส่งช้า", "ของเย็น") about the restaurant is evidence about the restaurant. A 1-star with no content, or text that praises, is not. This is where Jev could be used on the text, as in `research/reviews/delivery-sentiment-analysis.md`. Whether Jev separates specific from empty complaints in Thai is *unverified*.
5. Do not hide reviews. Down-weight and label them. Yelp and Wongnai both hide, and both get outside criticism or appeals for it (Yelp audit above; Wongnai offers a report-back route).

## 7. Summary table

| Method | Data needed | Usable in mock-up | Source |
|---|---|---|---|
| Shrunk (Bayesian) average | Stars, count | Yes | IMDb help (*verified*, no date); formula *partial* |
| Fixed prior ratings (10 x 5 stars) | Stars, count | Yes | Yandex Eats vendor help (*verified*) |
| Minimum review count | Count | Yes | Yandex Eats (*verified*) |
| Median over a time window | Stars, time | Yes if reviews have dates (the mock-up spec lists none) | Just Eat help, 23 Apr 2026 (*verified*) |
| Wilson lower bound | Up/down counts | Yes, after turning stars into up/down | Evan Miller, 2009 (*verified*) |
| Trimmed mean | Stars | Yes | No app source (*unverified* as an app feature) |
| Reviewer-bias offset (subtract habit) | Stars across many restaurants per reviewer id | Yes, if reviewers have several reviews | Koren KDD 2008 (*partial*); UserReg (*verified*) |
| Reviewer mean and spread, "same star everywhere" flag | Reviewer id, stars | Yes | *my recommendation*; no source states it as a rule |
| Rating-deviation spammer score | Reviewer id, product id, stars | Yes | Lim et al., CIKM 2010 (*partial*) |
| FairJudge (fairness / goodness) | Ratings graph | Yes, heavier | Kumar et al., arXiv 2017 (abstract *verified*) |
| Text-versus-stars check | Text, stars | Yes | *my recommendation*; Jev accuracy on Thai *unverified* |
| Star-burst check (many 1 or 5 stars in a short time) | Stars, time, place | Only if reviews have timestamps | Google Thai blog, 2 Feb 2022 (*verified*) |
| Reviewer activity or account trust (Yelp style) | Reviewer id, count, account history | Count only. Friends and account history: no | Yelp Trust & Safety (*verified*, no date); audit (*partial*) |
| Review filtering / "not recommended" | Many signals, not published | Not copyable. Only a simple version | Yelp, Wongnai 7 Oct 2016 (*verified*) |
| Verified purchase / ties to order | Order data | No | Amazon 24 Jul 2025 (*verified*); DoorDash (*partial*) |
| Cancellation and delivery-fault removal | Order data | No | Yandex Eats (*verified*) |

## 8. Gaps

- No source states the formula or the weights for any app's filter. Yelp, Wongnai, IMDb and Amazon all keep them private.
- No first-party source from LINE MAN, foodpanda Thailand or ShopeeFood on extreme or fake reviews. Grab only has a terms page.
- Wongnai's filter post is from 2016. Its current state is unverified.
- I did not read the full Koren KDD 2008 paper, the BellKor PDF (it did not read as text), the Lim et al. CIKM 2010 paper (403 on the PDF), or the body of the FairJudge paper. Their input details are *partial*.
- DoorDash help and the foodpanda Pakistan article returned 403. I saw them only through search-result text.
- The Yelp support pages showed no dates. The Yelp star-rounding claim comes from search results quoting the 2023 report, which I did not read.
- No evidence from any source that a reviewer-adjusted star rating is shown to customers by a food app.
- I found no published test of how well any of these methods separate a harsh reviewer from a bad restaurant on Thai delivery data.
- Nothing was run. I wrote no code and called no model or paid API.
