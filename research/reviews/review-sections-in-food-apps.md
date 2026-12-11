# Review sections in food delivery and restaurant apps

Research date: 2026-12-09. Web pages were read on this date. Page dates are given where the page shows one.

This note is about how the review part of a restaurant page **looks** to a customer. How apps label and summarise reviews is in `research/reviews/delivery-sentiment-analysis.md` section 1 and is not repeated here.

Labels used below:

- *verified*: I read the page text that owns the claim (help page, vendor page, or the restaurant page itself).
- *partial*: I saw only search-result text, only part of the page, or the page text was cut off.
- *unverified*: I could not check it.
- *my inference*: my own judgement, not a fact from a source.

How I read pages: I used a text reader, not a browser. I saw page text and element order, **not rendered screens**. I saw **no screenshot** of any app. App Store pages for LINE MAN and Wongnai have six screenshot slots each, but the slots held blank placeholder images with no alt text, so I could not read them. Where I say "layout" below, I mean the order of elements in the page text.

## Short answer

- **Thai apps are thinly documented.** Only **Wongnai** (web, which LINE MAN reuses for reviews) gave me a real page to read. For LINE MAN, foodpanda and ShopeeFood I found no page that shows the customer review layout. For Grab I found only prose, no layout.
- **Wongnai review block** (*verified*, one small restaurant): a rating number plus "ratings (reviews)" count, no histogram, then a sort bar, then long review cards. A card holds reviewer name, avatar, follower / review / photo counts, an identity-verified badge, date, view count, title, text, up to three photos, owner reply, like / comment / share. Reviews the system doubts are collapsed behind a notice.
- **Uber Eats shows no review list at all.** Customers see an average (last 91 days, at least 10 ratings). Individual stars and comments go only to the restaurant (*verified*, Ireland page).
- **Only Google shows topic chips.** Tapping a topic filters the reviews, and a topic may carry a sentiment (*verified* on Google's business help page). Google's AI summary comes with the text "Summarized with Gemini." (*verified*, API docs).
- **No app I could read shows a star histogram** on the restaurant page. Wongnai does not (page text), Grab's thumbnail does not, Uber Eats does not. Google Maps unverified.
- **Biggest gap:** I could not see any Thai delivery app's own review screen (LINE MAN, foodpanda, ShopeeFood, Grab Thailand). A person with the apps open on a phone should take screenshots to close this.

## 1. Per-app findings

### 1.1 Overview table

| App | Reviews on page | Stars summary | Review card | Sort / filter | Chips / sentiment label | AI summary | Source status |
|---|---|---|---|---|---|---|---|
| LINE MAN | Uses Wongnai reviews. Layout unknown. | unknown | unknown | unknown | unknown | unknown | *partial* |
| Wongnai | Section in the middle of the page, after menu and owner message | Average plus "N ratings (M reviews)". No histogram seen. | Rich (see 1.3) | Sort bar, default "Popular". Filter exists, options not seen. | None seen. One "75% ... delivery" line and an area rank. | None seen | *verified* (web) |
| foodpanda | unknown | unknown | unknown | unknown | unknown | 2023 prototype only | *unverified* |
| ShopeeFood | unknown | unknown | unknown | unknown | unknown | unknown | *unverified* |
| Grab | Thumbnail rating on lists. Merchant review page. | Average and count on the thumbnail | Text, reply (prose only) | unknown | Topic summaries (taste, packaging, portion size) | Yes, per the 2026 post. AI label unknown. | *partial* |
| Google Maps | Reviews section after tapping the review count | Rating under the name, review count | Date, helpful button with count, owner reply, More menu | Topic filter. Sort options not on a Google page I could read. | Topics, with possible sentiment | Gemini summary, labelled | *partial* to *verified* by item |
| Uber Eats | **No public review list.** | Average only | None public | None | "Story highlights" only | Not on the customer page | *verified* (Ireland) |

### 1.2 LINE MAN

- The App Store description says the app offers "Wongnai reviews and ratings in the LINE MAN app" ([Apple TH listing](https://apps.apple.com/th/app/line-man-food-delivery-more/id1076238296), read 2026-12-09). *verified* that reviews come from Wongnai. It does not say how they look.
- LINE MAN's Merchant Review Policy says reviews can be hidden for checking and restored, or hidden for good if unreliable, and that merchants can disable reviews. It describes no display. Marked "Latest update on May 31st, 2022" ([policy](https://terms2.line.me/lineman_restaurant_review_1?lang=en)). *verified* for the policy, and it says nothing about layout.
- A search snippet from app-store reviewers says LINE MAN has one combined rating for restaurant and rider, and users ask for them to be separate (via [AppBrain](https://www.appbrain.com/app/line-man-food-shop-taxi/com.linecorp.linemanth), search text only). *partial*. This is user opinion, not a fact about the screen.
- Where reviews sit on the page, stars summary, card contents, sort, chips, AI summary, empty state: *unverified*. The in-app page needs a login and a phone.
- *my inference*: because LINE MAN and Wongnai share reviews and the Users' Choice award uses both apps ([Wongnai news 2026](https://wongnai.com/news/line-man-wongnai-users-choice-2026), search text), the LINE MAN card may look like a trimmed Wongnai card. I have no evidence for the trimming.

### 1.3 Wongnai (web)

Sources, all read 2026-12-09:

- Main page of a small restaurant, [4 reviews](https://www.wongnai.com/restaurants/503478Hn-%E0%B8%A3%E0%B9%89%E0%B8%B2%E0%B8%99%E0%B8%97%E0%B8%AD%E0%B8%87%E0%B8%A1%E0%B8%B2%E0%B8%AD%E0%B8%B2%E0%B8%AB%E0%B8%B2%E0%B8%A3%E0%B8%95%E0%B8%B2%E0%B8%A1%E0%B8%AA%E0%B8%B1%E0%B9%88%E0%B8%87-%E0%B8%AB%E0%B8%99%E0%B8%B8%E0%B9%88%E0%B8%A1) and its [/reviews page](https://www.wongnai.com/restaurants/503478Hn-%E0%B8%A3%E0%B9%89%E0%B8%B2%E0%B8%99%E0%B8%97%E0%B8%AD%E0%B8%87%E0%B8%A1%E0%B8%B2%E0%B8%AD%E0%B8%B2%E0%B8%AB%E0%B8%B2%E0%B8%A3%E0%B8%95%E0%B8%B2%E0%B8%A1%E0%B8%AA%E0%B8%B1%E0%B9%88%E0%B8%87-%E0%B8%AB%E0%B8%99%E0%B8%B8%E0%B9%88%E0%B8%A1/reviews).
- Another small restaurant's review list, [3 ratings](https://www.wongnai.com/reviews/c97ac68648634d259a7ad52f000f5cd5).
- Restaurant page with [0 reviews](https://www.wongnai.com/restaurants/333105id-%E0%B8%84%E0%B8%A3%E0%B8%B1%E0%B8%A7%E0%B9%83%E0%B8%95%E0%B9%89-%E0%B8%8B%E0%B8%AD%E0%B8%A2%E0%B8%81%E0%B8%A5%E0%B8%B2%E0%B8%87).
- Wongnai blog on the review filter, dated 7 Oct 2016 ([filter-review](https://www.wongnai.com/blogs/filter-review)); rank page ([point-and-ranking](https://www.wongnai.com/pages/point-and-ranking), undated).

All are *verified* as page text. All three restaurants are tiny and the sample reviews are old (2019, 2021). A busy restaurant may look different.

**Where reviews sit and how much room.** On the main page the order is (text order, not pixels): photos, rating summary, action buttons, address and map, "ข้อความเจ้าของร้าน" (owner's message), "เมนูแนะนำโดยสมาชิก" (member-recommended menu), a review summary block, sort and filter bar, review cards, check-ins and saves, similar and nearby restaurants, business details. Reviews are therefore mid-page and take the longest section. A separate `/reviews` URL holds the same list with the header repeated.

**Stars summary.**

- Header shows the average (for example 4.6) and "7 เรตติ้ง (4 รีวิว)" (7 ratings, 4 reviews). Ratings and reviews are counted separately. I could not tell why the two numbers differ (my guess: a rating without text counts only as a rating).
- Review summary block lower on the page: "4 รีวิว / 7 เรตติ้ง", 4.6 out of 5, an area rank ("#29 of 968"), and a "75%" line saying most reviews mention delivery as the suitable use. The "75%" wording comes from the reader's summary, not a quote. *partial*.
- **No histogram** and no restaurant-level aspect averages in the text. Images or scripts that did not load could hide one. *partial*.

**Review card.** *verified* on the cards that loaded:

| Element | What I saw |
|---|---|
| Reviewer | Round avatar, name linked to profile, counts of followers, reviews and photos |
| Badge | "ยืนยันตัวตนแล้ว" (identity verified) on some reviewers. A "Quality Review" tag on some cards. |
| Date and views | Date (for example 10 มิ.ย. 2021) and "ดูแล้ว 932" (viewed 932 times) |
| Visit type | "เดลิเวอรี / สั่งไว้รับเลย" (delivery / order-for-pickup) |
| Price per head | "ราคาต่อหัว: ต่ำกว่า 100 บาท" (under 100 baht per person) |
| Title and text | Bold title, body cut off with "ดูเพิ่มเติม" (see more) |
| Photos | Up to three thumbnails, a "+23" link on one card |
| Aspect scores | Eight scores (price, quality, taste, cleanliness, speed, service, location, value) on **one** card only. Stars as icons were not in the text, ratings came as numbers. |
| Owner reply | Labelled "เจ้าของสถานที่" (venue owner) on several cards of one page. The third page showed none. |
| Reactions | Like count, comment count, Share |

The captures disagree on small points (owner reply, per-review stars). Treat the card as "often has", not "always has".

**Sorting and filtering.** A "ตัวกรอง" (filter) heading and "เรียงตาม" (sort by) with the current value "ยอดนิยม" (popular). I did not see the other sort options or the filter menu contents. *partial*.

**Hidden reviews.** Some cards are collapsed with "เนื้อหาของรีวิวถูกซ่อนเนื่องจากระบบคัดกรอง" (review content hidden by the screening system) and a "กดเพื่อแสดงรีวิว" (tap to show review) button. The 2016 blog says the filter hides reviews judged less credible, they do not count toward the score, and a user can reveal them. It uses the reviewer's history among its signals. *verified* (blog is 10 years old; the live card notice confirms the feature still exists).

**Topic chips and sentiment label.** None seen. The nearest things are the "75% ... delivery" line and the member-recommended menu list. No AI summary seen. *partial* (rendered page not seen).

**Few or no reviews.**

- With 0: the header reads "0 เรตติ้ง (0 รีวิว)", the buttons "เขียนรีวิว" (write a review), "เพิ่มรูป" (add photos), "เช็คอิน" (check in) are still there, and no review cards appear. *verified*.
- With 4 reviews: the page still shows a summary block, sort bar and cards, and still adds the area rank. No "not enough reviews" warning was in the text. *partial*.
- A "load more" link, "กดเพื่อดูรีวิวอื่นๆ เพิ่มเติม..." (tap to see more reviews), ends the list. Page size unknown.

**Reviewer information.** Follower, review and photo counts and a verified badge are on every card. Wongnai also has points ranks: Bronze I to III, Silver I to IV, Gold I to V, Diamond, and Elite (chosen yearly) ([rank page](https://www.wongnai.com/pages/point-and-ranking)). The page does not say whether the rank badge appears on a review card. *partial*.

**Ads on the page.** Cards from other restaurants are labelled "Ad" below the review list. *verified* (one page).

### 1.4 foodpanda

- I could not read any foodpanda page that shows the customer review layout. Two first-party pages gave HTTP 403: the [vendor AI note](https://www.foodpanda.com/vendor-ai-note/) and the [Delivery Hero hackathon post](https://tech.deliveryhero.com/delivery-hero-global-hackathon-2023-revolutionizing-restaurant-reviews-with-ai-powered-summaries). *unverified*.
- Search-result text for that post says a 2023 hackathon team with foodpanda members won first place for AI summaries, and describes the starting point as customers seeing "only a star rating and a long list of reviews", with the idea of a short summary plus vendor-specific aspects. *partial*. This is a prototype, not proof that the app shows it today.
- Everything else (sort, card, chips, AI mark, empty state): *unverified*. Trustpilot pages about foodpanda describe the company, not the restaurant screen, and I did not use them.

### 1.5 ShopeeFood

- I found no customer-facing help page on how a restaurant's reviews look in Thailand. *unverified*.
- A Malaysian merchant page says a "Preferred" tag is "displayed in search results and on homepages", and that merchants should keep store ratings up ([Shopee MY help](https://help.shopee.com.my/1/article/194333-%5BShopeeFood-Merchant%5D-Understanding-Merchant-Score-Unlocking-the-'Preferred'-Tag-in-Partner-App), undated). *verified* for that sentence only. It is a badge, not a review layout, and it is Malaysia.

### 1.6 Grab

- **Thumbnail.** Users "can see right from the thumbnail the merchant's average rating, as well as the number of ratings they've received." Other users can read written reviews and operators can reply. Grab is "exploring" a breakdown for taste, portion and packaging, not live at the time. ([Grab story](https://www.grab.com/inside-grab/stories/grab-food-delivery-reviews-ratings/), dated 25 Aug 2023.) *verified*, but 3 years old.
- **Public since.** Reviews posted from 12 October 2021 are public in the Grab app; merchants read them under "Feedback" on the Home tab of the merchant app ([merchant guide](https://merchant.grab.com/th-th/guides/default/store-reviews-can-help-grow-your-business-heres-how), undated). *verified*. The page had no Thai text I could read.
- **Writing a review.** After rating, Grab shows text prompts to help the user start writing (Grab story above). *verified*.
- **AI summary.** The 2026 engineering post says validated summaries show "on the merchant's review page", consumers "can scan an overall summary or focus on a specific topic", topics include "taste, packaging, and portion size", and the app records whether a consumer found a summary helpful ([Grab engineering](https://engineering.grab.com/automated-merchant-review-summary-system-with-integrated-feedback), 25 Sep 2026). *verified*. The post has three pipeline diagrams and **no app screenshot**. It does not say whether the summary is marked as AI, where on the page it sits, or how the helpful button looks. *unverified*.
- Histogram, card contents, sorting, empty state: *unverified*.

### 1.7 Google Maps

- **Basics.** The rating sits "below the place's name". Tapping the review count opens the reviews. A review shows the date it was posted (the edit date if edited). A **Helpful** button marks a review and the total of helpful votes is shown. Owners reply with a Reply button. A **More** menu has "Flag as inappropriate" ([Maps help](https://support.google.com/maps/answer/9368246), undated, text cut off). *verified* for these items.
- **Topics.** "To filter reviews by Place Topics, users can click different topics." A topic "may display a prevalent sentiment based on the sentiment of underlying reviews." Topics exist only with enough reviews, and owners cannot create them ([Business Profile help](https://support.google.com/business/answer/6088158), undated). *verified*. A search snippet attributes a sentence to the Maps help page about topics such as "seating" or "Brunch", but the page text I got was cut off before it, so that one is *partial*.
- **Keyword snippets.** "Review snippets show keywords most mentioned in quotes from Google reviewers." Common terms appear in bold with the number of users who mentioned them below (same Business Profile page). *verified*.
- **AI summary.** The Places API returns `reviewSummary` with text, a link to report it, a link to the reviews on Google Maps, and a `disclosureText` whose English value is "Summarized with Gemini." Apps that show it must show that disclosure and the link. "Review summaries are not guaranteed for all places." ([Places API docs](https://developers.google.com/maps/documentation/places/web-service/review-summaries), undated.) *verified* for the API rules. I do not know how the Maps app itself places it. The language list I got had no Thai (list may be cut, check the full table). *partial*.
- **Sort.** I found no Google page that lists the sort options. Third-party tools show Relevant (default), Newest, Highest and Lowest ([SerpApi](https://serpapi.com/google-maps-reviews-api) and others, search text). *partial*.
- **Reviewer info.** Maps help mentions Local Guides only as a points programme. Whether a badge and review count show on the card: *unverified* from first-party text.
- **Histogram, photos on card, empty state:** *unverified*.

### 1.8 Uber Eats

- Store average is "calculated from the ratings received over the last 91 days", from "a minimum of 10 ratings". "Individually awarded star ratings are not visible in the Uber Eats app or website." Dish ratings and free comments are "only shared with the restaurant". **Story highlights** are "displayed on the Partner's store page and are visible to other Consumers" ([Uber, Ireland](https://www.uber.com/ie/en/legal/ratings-and-reviews-on-uber-eats/), "Last modified 6/10/2022", date format not stated). *verified* for Ireland only.
- The UK Ratings Policy says the rating is "an average of consumer ratings (corresponding count as displayed on the app)", with priority to recent ratings; last modified 9/4/2025 ([policy](https://www.uber.com/gb/en/legal/ratings-policy/)). *verified*. So the count is shown with the average.
- *my inference* from "minimum of 10 ratings": a restaurant with fewer than 10 recent ratings shows no average. The page does not state what is shown instead.
- Search-result text says third-party scrapers claim stores embed a few recent reviews. This conflicts with Uber's own statement. *unverified*, I did not use it.
- US and Thailand-style markets: *unverified*. Rules may differ by country.
- Card, sort, chips, AI summary on the customer page: none documented. Uber's AI summary is on the **owner** dashboard ([Merchant updates, April 2025](https://merchants.ubereats.com/us/en/resources/articles/product-highlights/merchant-updates-april-2025/), from the earlier note).

### 1.9 DoorDash (not asked, one line)

Search-result text says the store page shows a lifetime rating and a "What people are saying" section with the most recent reviews first (DoorDash merchant help). The page itself returned 403. *partial*.

## 2. Cross-app comparison (my inference, from the above)

| Question | What I found |
|---|---|
| Where do reviews sit? | Wongnai: mid-page, after menu and owner message, longest block. Google: a Reviews section opened from the rating. Uber Eats: nowhere, only the average. |
| Stars summary | Number plus count (Wongnai, Grab, Google, Uber Eats). **No histogram seen in any page text.** Wongnai separates "ratings" from "reviews". |
| Card contents | Only Wongnai and Google are documented. Both have date, text, owner reply, a reaction button. Wongnai adds photos, aspect scores, view count, price per head. Google adds a Helpful count. |
| Sort / filter | Wongnai: sort bar, default Popular. Google: topic filter, plus sort (third-party). Others unknown. |
| Chips / sentiment label | Only Google (topics, possible sentiment, bold keyword snippets). Wongnai has none seen. |
| AI summary | Grab (2026, position unknown), Google (labelled "Summarized with Gemini."), Uber Eats (owners only). foodpanda: prototype only. |
| Few or no reviews | Wongnai shows "0 ratings (0 reviews)" with a write-a-review button. Uber Eats needs 10 ratings for an average. Google needs "enough" reviews for topics. |
| Reviewer info | Wongnai: followers, review and photo counts, verified badge. Google: unverified. Others: unverified. |

## 3. What this means for the proof of concept (my recommendation)

- A review section with a **rating number, a count and a sort bar, then cards** matches the one Thai source I could read. Do not add a histogram because "apps do"; I saw none.
- Keep **topic chips** and an **AI-marked summary** as the part that differs from Thai apps. Google is the model for both: chips that filter, a sentiment hint, and a plain "Summarized with ..." label.
- Show a clear **empty state** and a **few-reviews state**. Wongnai and Uber Eats show different choices. Decide which one before building.

## 4. Gaps

- **No Thai delivery app review screen was seen.** LINE MAN, foodpanda, ShopeeFood and Grab Thailand all need the app, and the app store screenshots were unreadable placeholders. Take phone screenshots of one busy restaurant in each app.
- I read **text extracts**, not rendered pages. Visual size, spacing and star icons are unknown. A histogram could exist in images that did not load.
- Wongnai samples are three tiny restaurants with 2019 to 2021 reviews. Sort options, filter menu contents and page size were not visible. Mobile app layout is not the web layout.
- foodpanda first-party pages returned 403. DoorDash help returned 403.
- Grab Thailand review screen: no page found. The 2026 post has no UI screenshot, so the AI label and summary position are unknown.
- Google Maps: sort options and card details (Local Guide badge, review count, photos) have no readable first-party page. The Maps help page text was cut off.
- Uber Eats: only the Ireland and UK pages. US and other countries not checked. Customer app not seen.
- Nothing here was run or tested. I used search with generic queries only.
