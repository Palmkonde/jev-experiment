# Jev experiments

This repo tests [Jev](https://typesafe.ai/blog/introducing-system-one-models-and-jev) on real product tasks, mostly in Thai, to answer one question: **when should we pick Jev over another model?**

It holds two demo apps, the test data and saved results behind every number below, and the research notes.

## What is Jev?

Jev is a hosted AI model from TypeSafe. It does not write text. You give it some data and a question with a fixed set of answers, and it returns a probability for every answer. Your code then acts on the probability.

| Question type | What it does | Example |
|---|---|---|
| `noul` | Yes or no | Is this comment spam? → 0.91 yes |
| `choice` | Picks one option | Is this review positive, neutral, negative or mixed? |
| `score` | Rates on an ordered scale | How harmful is this, from None to Severe? |

An LLM can do these tasks too, but it writes free text that you have to check and parse. For good and bad uses of Jev, read [when-to-use-jev.md](when-to-use-jev.md).

## What we found

| Task | Result | Main limit |
|---|---|---|
| **Order a Thai menu by a search query** | Jev was best, with a score of 0.84. The embedding model BGE-M3 got 0.63 and keyword search (BM25) 0.56. | 25 queries over 85 menu item names |
| **Same search, cheaper** | Let BGE-M3 pick 20 names, then let Jev order them: 0.76. On a 10,000-name menu this costs about $0.12 per 1,000 searches, against about $55 for Jev alone. | Quality was only measured on the 85-name menu |
| **Label Thai food reviews** (positive, neutral, negative, mixed) | Jev was best, with a score of 0.94. A simple word list got 0.78, and the best other model 0.87. | The 155 reviews are invented, and one person checked the answers |
| **Moderate YouTube comments** | Jev decided 94–96% of comments by itself on calm videos. On heated political videos, 64–72% had to go to a person. | 200 comments. Nobody labelled them by hand, so we don't know how often Jev was right |

**How to read the scores:** both kinds run from 0 to 1, and higher is better.

- **Search** uses *R-precision*. If 8 menu items are right for a query, it is the share of the first 8 results that are right.
- **Reviews** use *macro-F1*. It is the average of how well each label is found, so rare labels count as much as common ones.

**Where Jev did badly or did not win:**

- **Thai typed in Latin letters:** its search score falls from 0.84 to 0.54.
- **Sarcastic reviews:** it got the overall label right on only 3 of 6.
- **Public Thai social media posts** ([wisesight](https://github.com/PyThaiNLP/wisesight-sentiment)): WangchanBERTa scored 0.71 and Jev 0.58. WangchanBERTa was trained on that dataset, so it had an advantage.

These are small tests, so treat them as signs and not proof. The open gaps are in [limits and open questions](docs/open-questions/bge-m3-vs-jev-limits-and-open-questions.md) and [future work](docs/open-questions/future-work.md).

## The two apps

### 1. Intent search (`intent-search/`)

A food search that understands a Thai sentence, not only keywords. For example, "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" means "anything except fried chicken", and the app hides the fried chicken.

![Search page showing results for "anything except fried chicken"](docs/images/intent-search.png)

You can switch between two ways of reading the query:

- **Regex**: fixed text patterns. Free, and needs no API key.
- **Jev**: asks Jev about the query and the menu items. Needs an API key.

The restaurants, menus and reviews are made up. The app also holds the result pages:

| Page | What it shows |
|---|---|
| `/` | The search. Click a menu item to open its restaurant, with a basket, suggestions and reviews |
| `/bge-m3-vs-jev` | The search comparison: quality, speed and cost |
| `/review-sentiment/labels` | The review labelling comparison, with 6 models |
| `/review-sentiment/summaries` | Two simple review summaries made without a model. No model summaries exist yet |

### 2. Comment moderation (`comment-moderation/`)

A dashboard that downloads YouTube comments and asks Jev three things about each: should a person check it, what kind of comment is it, and how harmful is it. See its [README](comment-moderation/README.md) and [full report](comment-moderation/REPORT.md).

## Run it

### Intent search

You need [Bun](https://bun.sh), [Node.js](https://nodejs.org) 22.18 or later, and [uv](https://docs.astral.sh/uv/) (it installs the right Python for you).

```bash
cd intent-search
bun install
(cd tokenizer && uv sync)   # the Thai word splitter; downloads PyTorch, so it can take a while
bun run dev
```

Open <http://localhost:5173>. The Regex search and all result pages work without an API key.

To use the Jev option, get a key from TypeSafe ([docs](https://docs.typesafe.ai)) and create `intent-search/.env`:

```
TYPESAFE_API_KEY=your-key
```

Then restart the app. Jev calls cost money: $0.042 per million input tokens when we tested, or about $0.0004 to order the whole 85-name menu once.

### Comment moderation

You need uv.

```bash
cd comment-moderation
uv sync
cp .env.example .env        # then put your TYPESAFE_API_KEY in it
uv run streamlit run app.py
```

It opens without a key, but you need one to analyse comments. The dashboard starts empty, because downloaded comments are not in git.

### Tests

Run these from `intent-search/`:

```bash
bun run test                                               # unit tests
bun run typecheck
bunx playwright install chromium && bun run test:e2e       # browser tests
```

Tests that call the real Jev API are skipped unless you export `TYPESAFE_API_KEY` in your shell. A key in `.env` does not turn them on.

### If something goes wrong

| Problem | Fix |
|---|---|
| "The tokenizer server did not start" | Run `uv sync` in `intent-search/tokenizer`, then start the app again |
| "Port 8765 is held by something…" | Add `TOKENIZER_PORT=8790` (any free port) to `intent-search/.env` |
| "The Jev parser needs an API key" | Create `intent-search/.env` as above, or use the Regex option |

## Where things are

```
when-to-use-jev.md        short guide: when Jev fits and when it does not
intent-search/            app 1
  src/                    the app and its result pages
  seed/                   made-up restaurants, menus and reviews
  bge-m3-vs-jev/          search comparison: scripts, answer keys, saved scores
  review-sentiment/       review labelling comparison: the same
  menu-item-tags/         test of adding tags such as "spicy" to menu items
  tokenizer/              small Python server that splits Thai text into words
  wangchanberta/          small Python server for one of the compared models
comment-moderation/       app 2
research/                 notes with sources: Jev, search, reviews, hallucination
figures/                  charts and animations, and the scripts that draw them
docs/                     open questions, decisions and planning notes
```

To go deeper:

- [How a search works, step by step](intent-search/PIPELINE.md), with flowcharts. Parts of it were written before menu items had tags.
- What the words mean: [Jev terms](GLOSSARY.md) and [search and review terms](intent-search/GLOSSARY.md).
- Why it was built this way: [search design decisions](intent-search/docs/adr/).
- Planned work: [GitHub issues](https://github.com/Palmkonde/jev-experiment/issues).

## Repeat the experiments

You don't need to: the result pages read saved files. If you want to, each script says at the top what it does, what it needs and how to run it. Start with [`jev-base.js`](intent-search/bge-m3-vs-jev/jev-base.js) and [`arms.py`](intent-search/bge-m3-vs-jev/arms.py) for search, and [`label.js`](intent-search/review-sentiment/label.js) for reviews.

- Some scripts call paid APIs, and many overwrite the saved results.
- The `d1-2B` model ran on a private company server, so you need your own server to repeat that part.
- We used `jev-1.14.0` for search and reviews, and `jev-1.13.0` for comments. The search app itself uses `jev-latest`, so its answers can change over time.
