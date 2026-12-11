# Labelling guide

You write the **Answer key**: for each review, one overall **Polarity** and one per **Aspect**. Once you start labelling, this page does not change.

## The sheet

Fill the seven empty columns. Do not change `review_id`, `stars` or `text`, and save as **CSV UTF-8**.

| Type | Meaning |
|---|---|
| `pos` | positive |
| `neg` | negative |
| `neu` | neutral |
| `mix` | mixed |
| (leave empty) | aspect not mentioned. Only for the six aspect columns: `overall` is never empty. |

## Rules

1. **The text decides.** When the stars disagree with the text, follow the text.
2. **Label sarcasm by what it means.** "Great, only two hours late" is `neg`.
3. **`mix` needs one clearly positive and one clearly negative point.** A weak aside does not count: "Delicious, could be a tiny bit hotter, will order again" is `pos`. "Delicious, but the box leaked everywhere" is `mix`.
4. **A plain "okay" is `neu`.** So is a review that gives only facts or a question, with no opinion.
5. **Label an aspect only when the text says something about it.** Do not guess from the stars or from the overall feeling. "Loved it!" leaves all six aspects empty. A fact with no opinion ("it cost 60 baht") is `neu`.

Rules 3 to 5 also apply inside one aspect: "the sauce was great but the rice was hard" is `mix` for taste.

## The six aspects

| Column | Covers | Does not cover |
|---|---|---|
| `taste` | flavour, texture, freshness, food arriving hot or cold | how much food |
| `delivery_speed` | how fast the order really came | wrong or missing items |
| `packaging` | box, bag, sealing, spills | |
| `price` | money: cost, value for money | how much food, with no word about money |
| `portion` | how much food: amount, size of pieces, filling enough | price with no word about the amount |
| `order_accuracy` | whether what came matches the order: wrong, missing or complete items, requests such as "less spicy" followed or ignored | spills and damage (`packaging`), a wrong address |

"Too little for this price" is both `portion` and `price`. Anything else (such as the shop's service) counts toward `overall` only.

## The draft

Claude drafted every label in `answer-key.csv`. A copy of the draft is kept in `answer-key-draft.csv`: never edit that copy. Check each row against the rules above and change any label you disagree with. Judge each one again; do not accept a draft label only because it is there.

- Label from `stars` and `text` only.
- Do not open `planted-cases.json` or `seed/patterns.json`.
- The 40-review check (steps 5 and 6) is labelled blind, from a blank sheet, with no draft.

## Steps

Run from `intent-search/`.

1. `node review-sentiment/sheet.js` writes a blank `review-sentiment/answer-key.csv` (already done, and filled with the draft).
2. Check and correct all 155 rows.
3. `node review-sentiment/sheet.js check` writes `seed/answer-key.jsonl`. Fix what it reports and run it again.
4. `node review-sentiment/sheet.js draw` writes `review-sentiment/key-check.csv` with 40 reviews.
5. A second person reads this guide and labels the 40, without seeing your sheet. Then run `node review-sentiment/sheet.js agree second`.
6. If nobody is free, wait at least 3 days, label the 40 yourself without looking at your first sheet, and run `node review-sentiment/sheet.js agree self`. This is the weaker check, and the result says so.
