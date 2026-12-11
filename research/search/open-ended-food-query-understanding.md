# How do we make the search understand (nearly) any food query?

Date: 2026-12-04

Today the search tokenizes the query with AttaCut, splits it at negation words, and reads food types (and, after the Regex parser, tags) from a fixed keyword list or from the Jev parser. It misses queries it was not built for: ส้มตำไม่เผ็ด, อาหารอีสาน, เส้น, อาหารคลีน, somtum, English. This note asks what techniques make it cover almost any input, whether or not the Jev parser is used. Terms follow `intent-search/GLOSSARY.md`. Two of them matter here. A **filter** is a page button (price, delivery time). A **category** belongs to a restaurant, and อาหารอีสาน is already one (`CATEGORIES.isan` in `src/constants.js`).

## Summary: what should we do

Do what the food delivery companies that published their designs do: understand the query against a typed vocabulary first, then let embeddings handle whatever is left. The steps:

1. Normalize the text and map spellings, romanizations and English names onto Thai words.
2. Read typed values from the query, with negation scope: food types, tags, restaurant categories, price words.
3. Turn those values into hard constraints on tagged menu items in `intent.db`.
4. Rank the menu items that survive with hybrid lexical + dense retrieval, fused by RRF.
5. Optionally rerank the top few.

Hard constraints come only from typed values, never from embeddings: dense retrievers rank negation near random (NevIR, ExcluIR). The coverage comes mostly from the vocabulary: a concept table (เส้น → ก๋วยเตี๋ยว; อาหารอีสาน → category isan plus ส้มตำ, ลาบ/น้ำตก) and more tag kinds (dietary, course, region), filled offline by suggested tags with a person keeping or dropping them, the way ticket 09 already measured. Build a sliced query set before anything else, so every step shows which slice it fixed. Some queries stay hard however the search is built: ไม่ใส่ผักชี and เผ็ดน้อย, because they are order-time changes and no menu item records them, and ฮาลาล/เจ, which need a claim from the owner, not a guess.

---

## 1. Query understanding in production food search

- **Uber Eats (2018): a food knowledge graph plus learned query vectors.** Restaurants, cuisines and menu items are nodes, mapped to an ontology offline. Restaurants and menu items get "descriptive tags" offline, and "online, we can rewrite the eater's query in real time". The graph infers that "Chinese" and "Japanese" are a subset of "Asian", and expands "udon" to ramen, soba and Japanese. query2vec learns query vectors from queries that lead to orders from the same restaurant. Uber's own limit: learned vectors show how related two terms are but not how, so "Halal" may expand to cuisines that are not Halal-compliant. The two approaches are "complementary". No metrics are reported. ([Uber](https://www.uber.com/blog/uber-eats-query-understanding/))
- **Uber Eats (later): two-tower semantic search beside lexical.** Query embeddings are computed online and document embeddings offline. The backbone is a fine-tuned Qwen, chosen for its "cross-lingual abilities". Boolean pre-filters (city, document type, fulfilment) run *before* the nearest-neighbour search, and lexical fields stay in the index. The motivation: "Lexical methods see strings, not meaning". Typos such as "mozzarela" and synonyms such as soda / soft drink are named as lexical failures. ([Uber](https://www.uber.com/blog/evolution-and-scale-of-ubers-delivery-search-platform/))
- **DoorDash (2024): an LLM segments the query and links each part to the knowledge graph.** For each segment, an approximate nearest neighbour search fetches the 100 closest taxonomy concepts, and the LLM must pick from that list instead of inventing labels. In "small no-milk vanilla ice cream", "no-milk" becomes the dietary label dairy-free and a **hard filter**, while "vanilla" is a **soft** preference used only for ranking. LLMs also enrich the graph offline from item data. Reported: about a 30% lift in trigger rate for dish carousels. *Original post returned 403; read through a secondary summary* ([DoorDash](https://careersatdoordash.com/blog/how-doordash-leverages-llms-for-better-search-retrieval/), via [ByteByteGo](https://blog.bytebytego.com/p/why-doordash-instacart-and-uber-eats)).
- **Instacart (2025): three query-understanding tasks, LLM offline, a small model online.**
  - The tasks are category classification, query rewrites (substitute, broader, synonym) and semantic role labelling (product, brand, attribute).
  - The older rewrite system mined rewrites from sessions and covered only about 50% of traffic. LLM rewrites reach "over 95% coverage and 90%+ precision".
  - Tagging runs as an offline "teacher" (RAG with catalog context) into a cache for head queries. A LoRA-tuned Llama-3-8B "student" handles cache misses: precision 96.4%, recall 95%.
  - Latency started near 700 ms and reached the 300 ms target, and only about 2% of queries need real-time inference.
  - Every output passes a guardrail: tags are checked against the catalog, and a category is dropped when it is not similar enough to the query.
  - Results: scroll depth down 6% and tail-query complaints down 50%.

  ([Instacart](https://company.instacart.com/tech-innovation/building-the-intent-engine-how-instacart-is-revamping-query-understanding-with-llms))
- **Grab: expansion by hand for head queries, and mined from user rewrites for the rest.** "The most frequent thousand of keywords account for more than 70% of the total search traffic", so those were annotated by hand (McDonald's → burger, western). The rest come from pairs where a user rewrote a query that got no click. The mined rewrite types include space correction, spelling correction, tone change, locale change ("麦当劳" → mcdonald's) and merchant → food. Expansions go to a "multi-recall" step with result fusion, at most three per query. The data-mining variant did better than the hand-annotated one in A/B tests, but no numbers are given. ([Grab](https://engineering.grab.com/query-expansion-based-on-user-behaviour))
- **Swiggy: one query mixes "dish preference, dietary preference, time slot of the day and the customer's latent mood".** Swiggy uses small fine-tuned language models for retrieval. *The Bytes post timed out. The talk abstract is all that could be read* ([HasGeek](https://hasgeek.com/fifthelephant/2024/sub/improving-search-relevance-in-hyperlocal-food-deli-WJdfQMDtbvxJTH8v11zUTQ)).
- **Common pattern (inferred from the above).** Each company keeps a typed vocabulary (dish, cuisine, dietary, attribute), attaches it to items offline, links query words to it, and uses embeddings for recall and ranking. Every system that uses an LLM confines it to a closed candidate list and validates what comes out.

## 2. Taxonomy for categories (อาหารอีสาน, ของหวาน, เส้น)

- **Existing ontologies are too thin for Thai menu items.**
  - FoodOn is a "farm to fork" ontology built largely from LanguaL. It covers food sources, products and processing, not restaurant menu items ([Dooley et al. 2018](https://doi.org/10.1038/s41538-018-0032-6)).
  - Wikidata has a `cuisine` property, P2012, "type of food served by a restaurant … or national food culture" ([P2012](https://www.wikidata.org/wiki/Property:P2012)). On 2026-12-04 a query found **0** items with cuisine = Isan cuisine ([Q11287891](https://www.wikidata.org/wiki/Q11287891)). Only 77 items have cuisine = Thai cuisine, and 40 of those carry a Thai label ([Q841984](https://www.wikidata.org/wiki/Q841984)). som tam ([Q1343820](https://www.wikidata.org/wiki/Q1343820)) has no cuisine statement at all. (SPARQL run through `query.wikidata.org`.)
  - So Wikidata can seed English and alternative names, not the hierarchy.
- **The hierarchy is small enough to keep by hand.** The prototype has 15 food types, 8 restaurant categories and 16 tags (`src/constants.js`). A concept table of perhaps 50 rows covers the query examples: each query concept maps to a set of food types, tags and categories. For example, อาหารอีสาน → category isan ∪ {ส้มตำ, ลาบ/น้ำตก} ∪ tag อีสาน; เส้น → ก๋วยเตี๋ยว (and ราเมง, already a keyword); กับข้าว → a course tag. This is Uber's "Asian ⊃ Chinese" relation at the prototype's size (Uber, above). *Inferred: no source sizes a table like this.*
- **Offline tagging beats query-time reasoning on cost and auditability.**
  - Instacart's PARSE extracts attributes such as "organic", "low sugar" and "Gluten-Free" with LLMs. It scores confidence with a yes/no self-check and sends low-confidence values to human review. It cut a new attribute from a week of work to a day, and a cheaper LLM matched quality on simple attributes at 70% less cost ([Instacart PARSE](https://company.instacart.com/tech-innovation/scaling-catalog-attribute-extraction-with-multi-modal-llms)). Uber and DoorDash also tag offline (above).
  - This repo already did the same: Jev's suggested tags, kept or dropped by a person, scored 0.929 pooled R-precision, and a new tag (ทะเล) cost one request ([map](https://github.com/Palmkonde/jev-experiment/issues/21), tickets 06 and 09).
  - Query-time reasoning, as in the Jev parser's unwanted question, needs no tags. But it costs about 310 input tokens per menu item name and grows with the menu (`PIPELINE.md` Known issues).
  - The trade-off (inferred): offline tags are cheap per search, can be inspected and tested, and can be wrong in ways an owner can fix. Query-time reasoning handles concepts nobody tagged, but at a per-search cost and with run-to-run noise.
- **Dietary is a different kind of tag.** Uber's Halal example shows that inferred similarity is not compliance. ฮาลาล, เจ and มังสวิรัติ should be tags an owner declares, not suggested tags accepted by default (inferred from Uber, above).

## 3. Negation and attribute constraints

- **Dense and sparse neural retrievers rank negation at or near random.** NevIR ranks two documents that differ only by a negation. Bi-encoders and sparse neural models did worst, many models were no better than random, cross-encoders did best, and fine-tuning helped only partly ([Weller et al., EACL 2024](https://arxiv.org/abs/2305.07614)).
  - ExcluIR (3,452 exclusionary queries) finds that current retrievers "struggle" across architectures, and training on its data narrows but does not close the gap ([Zhang et al., AAAI 2025](https://arxiv.org/abs/2404.17288)).
  - The SIGIR 2025 reproduction found that only cross-encoders and listwise LLM rerankers handle both benchmarks reasonably. Fine-tuning on one benchmark does not reliably carry over to the other ([van den Elsen et al.](https://arxiv.org/abs/2502.13506)).
  - A single vector also has a hard ceiling on which top-k combinations it can return, set by its dimension ([Weller et al. 2025, LIMIT](https://arxiv.org/abs/2508.21038)). Conjunctions plus exclusions are where that bites (inferred).
- **Production systems turn negation into a structured constraint after extraction.** DoorDash's "no-milk" becomes the hard filter dairy-free (§1). Uber applies boolean pre-filters before the nearest-neighbour search (§1). No source found handles exclusion with embeddings alone.
- **Scope is the hard part, and there are three targets.**
  - A food type: ไม่ใช่ไก่ทอด hides a food type.
  - An attribute: ส้มตำไม่เผ็ด keeps ส้มตำ and hides the tag เผ็ด, which ADR 0004 already does.
  - An ingredient the menu item may hold: ไม่ใส่ผักชี.
  - The prototype's split already resolves scope in code, the same way for both parsers (ADR 0002). Its known misses are "…ก็ได้" never ending a scope and tokens joined across a scope-ending word (`PIPELINE.md` Known issues).
  - Extending ADR 0004 from "ไม่ + tag" to "ไม่ใส่ / ไม่เอา + ingredient or tag" keeps one rule. The work is mostly adding words to the vocabulary, not grammar (inferred).
- **Graded attributes and changes made at order time are not constraints on a menu item.** เผ็ดน้อย asks for a spice level, and ไม่ใส่ผักชี asks for a change when ordering. Neither is a property most menu items record, so the most a search can honestly do is rank or flag them (inferred; no source found).

## 4. Dense and hybrid retrieval for Thai

- **BGE-M3 is the strongest open multilingual embedder on Thai retrieval that could be checked.**
  - On MIRACL Thai (dev, nDCG@10): BM25 49.1, multilingual-e5-large 80.2, M3 dense 82.6, M3 dense+sparse+multi-vector 83.7 ([Chen et al. 2024, Table 1](https://arxiv.org/html/2402.03216v4); Thai is one of MIRACL's 18 languages, [Zhang et al.](https://arxiv.org/abs/2210.09984)).
  - The Thai Sentence Vector Benchmark puts BGE-M3 first on Thai XQuAD, MIRACL and TyDiQA retrieval (MIRACL R@1 79.67), ahead of every WangchanBERTa and PhayaThaiBERT SimCSE or ConGen model ([mrpeerat/Thai-Sentence-Vector-Benchmark](https://github.com/mrpeerat/Thai-Sentence-Vector-Benchmark)).
  - SEA-BED finds that "no single model performs uniformly well across SEA languages" ([arXiv 2508.12243](https://arxiv.org/abs/2508.12243)). Its Thai rows were not read.
  - All of these test Wikipedia-style passages, not two-word menu item names. Expect lower numbers on menu names (inferred).
- **Hybrid with RRF needs no weight tuning.** RRF sums `1 / (k + rank)` over the result lists, with `k = 60` by default. Elastic recommends it for BM25 plus semantic retrieval because it removes the need to tune a linear combination ([Elasticsearch RRF](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion)). The original paper found that RRF beats Condorcet fusion and the individual systems ([Cormack et al., SIGIR 2009](https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf)).
- **Lexical retrieval in SQLite, without a word tokenizer.** FTS5's trigram tokenizer matches "any sequence of characters within a row, not just a complete token", with `bm25()` ranking. Queries need at least 3 characters ([SQLite FTS5](https://www.sqlite.org/fts5.html)). That sidesteps Thai word boundaries in menu names. The default `unicode61` tokenizer splits only on separators such as spaces and punctuation, so it would treat an unspaced Thai name as one token (same page). Elasticsearch's `thai` tokenizer depends on the JRE, and the docs suggest ICU for portability ([Elastic](https://www.elastic.co/docs/reference/text-analysis/analysis-thai-tokenizer)).
- **Rerankers.** `bge-reranker-v2-m3` is a multilingual cross-encoder of about 0.6B parameters on top of BGE-M3 ([model card](https://huggingface.co/BAAI/bge-reranker-v2-m3)). Cross-encoders are also the architecture that handled negation best in NevIR (above). The Jev parser's relatedness question is already a reranker of this kind.
- **What dense retrieval fixes:**
  - paraphrase and vague concepts (คลีน, healthy, กินกับข้าว);
  - English and mixed queries, because the encoder is cross-lingual;
  - some transliteration and typos (Uber, §1);
  - zero-result queries (Uber, §1).
- **What it does not fix:**
  - negation (§3);
  - numeric limits such as ราคาไม่เกิน 100 (inferred: no source tested it, but a vector cannot represent "≤");
  - dietary truth (Uber's Halal example);
  - conjunctions of several constraints (LIMIT).

## 5. LLM parsing into a schema vs. a small trained tagger

- **Self-query retrieval** has an LLM write a structured query, made of a semantic part plus metadata filters, from field descriptions. Results depend on how well the LLM reads the query against the fields (LangChain [self-query docs](https://python.langchain.com/docs/how_to/self_query); *read through search snippets only*).
- **Keep it on the vocabulary.** Constrained decoding guarantees that the output matches a regex or grammar with "little overhead" ([Willard & Louf 2023](https://arxiv.org/abs/2307.09702)). So an enum of food types and tags cannot be answered outside the enum. DoorDash (a 100-candidate list) and Instacart (checks against the catalog) add guardrails on top (§1).
- **Cost and latency.**
  - Instacart's 8B model needed H100s and merged LoRA adapters to reach 300 ms, and it runs on only about 2% of queries because the rest are cached (§1).
  - The Jev parser's wanted request is about 5.4k input tokens per search (ADR 0003).
  - A small joint intent-and-slot model, as in BERT fine-tuned for both tasks ([Chen et al. 2019](https://arxiv.org/abs/1902.10909)), runs in milliseconds but needs labelled queries, which this prototype does not have.
- **Fit to this prototype (inferred).** Keep the deterministic split and the keyword and concept lookup as the first parser. Call an LLM, constrained to the vocabulary and cached by normalized query, only when words are left over that nothing recognised. If it fails, fall back to dense retrieval and never hide anything. This is Instacart's head-cache-plus-tail-model shape, with the tagger replaced by a lookup table.

## 6. Typos, transliteration, code-mixing

- **Normalization in PyThaiNLP**, already installed in the tokenizer server:
  - `normalize` removes zero-width characters, repeated vowels and dangling marks;
  - `maiyamok` expands ๆ;
  - `eng_to_thai` fixes Thai typed with the English keyboard layout, and `thai_to_eng` does the reverse.

  ([PyThaiNLP util](https://pythainlp.org/docs/5.0/api/util.html))
- **Spelling.** `pythainlp.spell` offers Norvig-style (the default, with a dictionary of about 40k words from the Thai National Corpus), Hunspell, SymSpell and WangchanBERTa engines. It searches edit distance 1, then 2 ([PyThaiNLP spell](https://pythainlp.org/docs/5.0/api/spell.html)). Correcting only against the search's own vocabulary (food type keywords, tags, menu item names) avoids "fixing" a menu name into a general word (inferred).
- **Romanization.** PyThaiNLP romanizes Thai to Latin (`royin`, `thai2rom`, `tltk`, `lookup`) but has no general Latin-to-Thai converter ([PyThaiNLP transliterate](https://pythainlp.org/docs/5.0/api/transliterate.html)). Two ways in for somtum:
  - Generate Latin aliases offline for every keyword and menu name, then fuzzy-match the query against them.
  - The `prayut_and_somchaip` soundex maps English-Thai transliterated words to one code ("king" and "คิง" both give 52) ([PyThaiNLP soundex](https://pythainlp.org/docs/5.0/api/soundex.html)).
- **Real rewrite logs show these classes at Grab:** space, spelling, tone mark, locale and number words (§1). Thai tone mark errors are exactly the "tone change" class.
- **Tokenization.** AttaCut is a dilated CNN over characters and syllables, at least 5.6× faster than the previous state of the art ([Chudchuen et al.](https://arxiv.org/abs/1911.07056)). It also joins words across scope boundaries (ADR 0002 Consequences). A misspelled word is also cut differently, so fuzzy matching should run on characters (trigrams, edit distance on the joined string), not on AttaCut tokens (inferred).

## 7. Measuring coverage

- **Slice the query set by query type,** using the table below as the slices. Score each slice with the method already chosen in [search-evaluation-metrics.md](./search-evaluation-metrics.md): an error count on an answer key of must show, must hide and either, R-precision for cases that only rank, and an improved / same / worse count per case. Report per slice, not as a cross-slice mean.
- **Where the queries come from.**
  - Without logs, write about 5–10 queries per slice by hand, including the examples in this note.
  - Add LLM-generated variants (spelling, romanization, English) of each. Few-shot query generation from 8 examples or fewer trained retrievers that beat heavily engineered ones ([Promptagator](https://arxiv.org/abs/2209.11755)).
  - The answer keys stay hand-written, from the query and never from the tags (GLOSSARY, Answer key).
  - With logs, take the head as Grab did (the top keywords carry most traffic) and sample the tail, which Instacart found is where LLM help shows (§1).
- **Coverage per slice** is the share of a slice's queries with zero errors. That shows "อาหารอีสาน: 0/8 → 7/8" directly. *Inferred, not a standard named measure.*

## Query types × technique

"Today" refers to the current code: the Regex parser with tags, and the Jev parser.

| Query type | Example | Handled by | Today |
|---|---|---|---|
| Food type by name | ไก่ทอด, ข้าวผัดกุ้ง | keyword lookup + tags | works |
| Dish plus negated attribute | ส้มตำไม่เผ็ด | split (ADR 0004) + unwanted tag as a hard constraint | works when the tag is kept; ticket 09 |
| Regional cuisine | อาหารอีสาน | concept table → restaurant category isan + food types; dense for menu items not tagged | misses (category not read from the query) |
| Course / broad class | ของหวาน, กินกับข้าว | food type ของหวาน; new course tag (กับข้าว/จานเดียว) via suggested tags | ของหวาน works; กับข้าว misses |
| Ingredient form | เส้น | concept table → ก๋วยเตี๋ยว (+ราเมง…) | misses |
| Exclusion of a food type | อะไรก็ได้ที่ไม่ใช่ไก่ทอด | split + unwanted food type / tag | works |
| Exclusion of an ingredient | ไม่ใส่ผักชี | split + ingredient tag if menu items carry it; otherwise flag only | **stays hard**: not a menu item property |
| Graded attribute | เผ็ดน้อย | rank down เผ็ด, never hide; order note | **stays hard** |
| Dietary | มังสวิรัติ / เจ / ฮาลาล | tags declared by the owner, as hard constraints | misses; must not be guessed (Uber Halal) |
| Vague health concept | อาหารคลีน, healthy | dense retrieval; optional suggested tag สุขภาพ | misses |
| Price | ราคาถูก, ไม่เกิน 100 | price words → the existing ราคาไม่เกิน filter (or sort by price) | misses: "reads no price … words" (GLOSSARY, Filter) |
| Misspelling | ข้าวมันไก, กระเพรา | spell / edit distance against the own vocabulary; FTS5 trigram | only listed variants (กระเพรา) |
| Romanized | somtum, kaprao | offline Latin aliases + fuzzy; soundex; dense | misses |
| English / mixed | fried chicken ไม่เผ็ด | alias table; cross-lingual dense; split still reads ไม่เผ็ด | misses |
| Wrong keyboard layout | ส้มตำ typed with the English layout active (Latin gibberish) | `eng_to_thai` | misses |

## Recommendation

A layered design, in the prototype's own parts:

1. **Normalize** in the Python tokenizer server: PyThaiNLP `normalize` and `maiyamok`, `eng_to_thai` when a query is all Latin and no alias matches, lower-casing. Then rewrite through an **alias table** in `intent.db` (alias → Thai keyword). Fill it offline from romanizations, English names and misspellings, each kept or dropped by a person, as suggested tags are.
2. **Read an intent with negation scope** using the existing split, extended from "ไม่ + tag" (ADR 0004) to "ไม่ใส่ / ไม่เอา + tag or ingredient". Grow the vocabulary, not the grammar:
   - a **concept table** (concept → food types ∪ tags ∪ restaurant categories) for อาหารอีสาน, เส้น, ของหวาน and กับข้าว;
   - new tag kinds: dietary (declared by the owner), course, region;
   - **price words** that set the existing ราคาไม่เกิน filter.

   This changes the GLOSSARY's Filter entry, so it deserves an ADR. Report the words that nothing recognised (left over).
3. **Hard constraints** come only from typed values: wanted and unwanted food types, tags, categories, dietary and price, as SQL on `menu_item_tag`, `menu_item_food_type` and `restaurant_category`. Nothing is hidden on an embedding score.
4. **Rank the menu items that survive with hybrid retrieval.**
   - Lexical: an FTS5 trigram index over name, kept tags and food type labels, with `bm25()`.
   - Dense: BGE-M3 vectors of "name (tags) · food type · category", computed offline in the Python server, plus the query vector for the leftover words. At 95 menu items a brute-force cosine needs no vector index.
   - Fuse the two with RRF, k = 60. Dense retrieval is what catches คลีน, healthy, English, and categories nobody tagged.
5. **Optional rerank** of the top 20–50 with a cross-encoder (`bge-reranker-v2-m3`) or the Jev relatedness question that already exists. Call an LLM parser, constrained to the vocabulary and cached, only when step 2 leaves content words over. It may add constraints only from the vocabulary.

**Build first, by coverage per effort:**

1. A sliced query set with answer keys, about 10 per row of the table above, scored with the metrics note. Without it nothing below can show gains.
2. The concept table, price words and alias table. These are pure data, deterministic, and on the Regex parser's path. They should fix the regional, ingredient-form, course, price, romanized and English slices for every term that is listed.
3. New tag kinds through the existing suggested-tag flow: course, region, and dietary declared by the owner.
4. BGE-M3 dense ranking plus FTS5 trigram, fused by RRF, for whatever words are left over.

The reranker and the LLM fallback come last, and only if a slice still fails.

**What stays hard:**

- ingredient changes and graded spice (ไม่ใส่ผักชี, เผ็ดน้อย): no menu item records them;
- dietary truth: needs owners, not models;
- negation inside dense retrieval: avoided by design, not solved;
- scope ends the split does not know ("…ก็ได้") and tokens AttaCut joins (`PIPELINE.md` Known issues);
- vague concepts (คลีน), where the answer key itself is a judgement call.

## Could not verify

- **DoorDash** posts (2024 LLM retrieval; 2020 "Things Not Strings") returned HTTP 403. The DoorDash claims rest on a secondary summary (ByteByteGo) and search snippets of the original.
- **Swiggy's Bytes post** timed out. Only the HasGeek abstract was read. Third-party figures (100 ms CPU budget, TSDAE + MNRL, a 5,000-query test set) were not used.
- **LINE MAN Wongnai**: no public engineering write-up on menu search was found, in English or Thai. Only job postings (Elasticsearch) turned up.
- **Zomato, Delivery Hero/foodpanda, Meituan**: only secondary write-ups or unrelated posts were found, so none is cited.
- **Grab "search architecture revamp"** (intent recognition since 2021) was seen in search snippets only, so it is not cited above.
- **LangChain self-query docs** were read through search snippets only.
- **Thai-specific SEA-BED results and multilingual-e5's Thai training data**: not read.
- **Whether Node's built-in `node:sqlite` (used by `src/db.js`) is compiled with FTS5**: not checked. If it is not, trigram matching can live in the Python server instead.
- **The MIRACL BM25 baseline's Thai tokenization** is not stated in the BGE-M3 table, so 49.1 may understate a well-tokenized BM25.
- No source measured dense retrieval on short Thai menu item names, or on numeric limits. Those claims above are marked inferred.

## Sources

**Production food and grocery search (first-party)**
- Uber, "Food Discovery with Uber Eats: Building a Query Understanding Engine" (2018): https://www.uber.com/blog/uber-eats-query-understanding/
- Uber, delivery semantic search: https://www.uber.com/blog/evolution-and-scale-of-ubers-delivery-search-platform/
- DoorDash, "How DoorDash leverages LLMs for better search retrieval" (2024, 403): https://careersatdoordash.com/blog/how-doordash-leverages-llms-for-better-search-retrieval/ · secondary: https://blog.bytebytego.com/p/why-doordash-instacart-and-uber-eats
- Instacart, "Building The Intent Engine": https://company.instacart.com/tech-innovation/building-the-intent-engine-how-instacart-is-revamping-query-understanding-with-llms
- Instacart, "Scaling Catalog Attribute Extraction with Multi-modal LLMs": https://company.instacart.com/tech-innovation/scaling-catalog-attribute-extraction-with-multi-modal-llms
- Grab, "Query expansion based on user behaviour": https://engineering.grab.com/query-expansion-based-on-user-behaviour
- Swiggy talk abstract (Fifth Elephant 2024): https://hasgeek.com/fifthelephant/2024/sub/improving-search-relevance-in-hyperlocal-food-deli-WJdfQMDtbvxJTH8v11zUTQ

**Ontologies**
- Dooley et al., "FoodOn", npj Science of Food 2018: https://doi.org/10.1038/s41538-018-0032-6
- Wikidata P2012 (cuisine), Q11287891 (Isan cuisine), Q841984 (Thai cuisine), Q1343820 (som tam); SPARQL via https://query.wikidata.org/ on 2026-12-04

**Negation and retrieval limits**
- Weller, Lawrie & Van Durme, "NevIR", EACL 2024: https://arxiv.org/abs/2305.07614 · https://aclanthology.org/2024.eacl-long.139
- Zhang et al., "ExcluIR", AAAI 2025: https://arxiv.org/abs/2404.17288
- van den Elsen et al., "Reproducing NevIR", SIGIR 2025: https://arxiv.org/abs/2502.13506
- Weller et al., "On the Theoretical Limitations of Embedding-Based Retrieval" (LIMIT): https://arxiv.org/abs/2508.21038

**Thai embeddings, hybrid search, reranking**
- Chen et al., "BGE M3-Embedding" (Table 1, MIRACL): https://arxiv.org/html/2402.03216v4
- Zhang et al., "MIRACL": https://arxiv.org/abs/2210.09984
- Thai Sentence Vector Benchmark: https://github.com/mrpeerat/Thai-Sentence-Vector-Benchmark
- SEA-BED: https://arxiv.org/abs/2508.12243
- BAAI `bge-reranker-v2-m3`: https://huggingface.co/BAAI/bge-reranker-v2-m3
- Cormack, Clarke & Büttcher, "Reciprocal rank fusion…", SIGIR 2009: https://doi.org/10.1145/1571941.1572114 · [PDF](https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf)
- Elasticsearch, Reciprocal rank fusion: https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion
- Elasticsearch, Thai tokenizer: https://www.elastic.co/docs/reference/text-analysis/analysis-thai-tokenizer
- SQLite FTS5 (trigram tokenizer, bm25): https://www.sqlite.org/fts5.html

**Query parsing**
- LangChain, self-query retriever: https://python.langchain.com/docs/how_to/self_query
- Willard & Louf, "Efficient Guided Generation for LLMs" (Outlines): https://arxiv.org/abs/2307.09702
- Chen, Zhuo & Wang, "BERT for Joint Intent Classification and Slot Filling": https://arxiv.org/abs/1902.10909

**Thai text tools**
- PyThaiNLP 5.0 docs: [spell](https://pythainlp.org/docs/5.0/api/spell.html) · [transliterate](https://pythainlp.org/docs/5.0/api/transliterate.html) · [util](https://pythainlp.org/docs/5.0/api/util.html) · [soundex](https://pythainlp.org/docs/5.0/api/soundex.html)
- Chudchuen et al., "AttaCut": https://arxiv.org/abs/1911.07056

**Evaluation**
- Dai et al., "Promptagator": https://arxiv.org/abs/2209.11755
- [search-evaluation-metrics.md](./search-evaluation-metrics.md)

**This repo**
- `intent-search/GLOSSARY.md`, `intent-search/PIPELINE.md` (Known issues), `intent-search/docs/adr/0002`–`0004`, `intent-search/src/constants.js`, `intent-search/src/split.js`, `docs/issues/menu-item-tags/map.md` (tickets 06, 09).
