# Charts: the layered search, and where Jev fits

Date: 2026-12-04

Sequence charts of the design recommended in [open-ended-food-query-understanding.md](./open-ended-food-query-understanding.md) (§Recommendation). Terms follow `intent-search/GLOSSARY.md`; charts of today's search are in `intent-search/PIPELINE.md`. Nothing here is built yet.

**Jev slots** (`J1` to `J4`) are the `opt` boxes labelled "Jev slot": places where a Jev call can be added. Every slot is optional; the search works without any of them. Jev answers yes/no questions (nouls) with a probability, so in every slot it checks or scores something; it never writes free text. The table after the charts compares the slots.

## 1. Offline: build the vocabulary and the index

Runs when a menu item is added or renamed, or when a concept is added. Not per search.

![Offline: build the vocabulary and the index](charts/img/open-ended-search-offline.png)

Source: [charts/src/open-ended-search-offline.mmd](charts/src/open-ended-search-offline.mmd)

## 2. One search

The query is "ส้มตำไม่เผ็ด" or any other. Steps 1 to 5 of the recommendation are marked on the left.

![One search, with Jev slots J1 to J4](charts/img/open-ended-search-one-search.png)

Source: [charts/src/open-ended-search-one-search.mmd](charts/src/open-ended-search-one-search.mmd)

## 3. BGE-M3 in the search

BGE-M3 (`BAAI/bge-m3`) turns a text into a vector of 1,024 numbers, so that texts with close meanings get close vectors, in Thai, English or both ([model card](https://huggingface.co/BAAI/bge-m3)). In this design it does one job: it **orders** the menu items that survive step 3. It never hides one. Tags, food types and the split still decide what is hidden.

What it adds to the search today: a query word that no keyword, tag or concept knows (เปรี้ยว, คลีน, healthy, fried chicken) still moves the right menu items up. Today such a word changes nothing (`PIPELINE.md` Known issues: "Words that describe a menu item within its food type, such as ซ่า, change nothing").

### 3a. Offline: one vector per menu item

![BGE-M3 offline: one vector per menu item](charts/img/bge-m3-offline.png)

Source: [charts/src/bge-m3-offline.mmd](charts/src/bge-m3-offline.mmd)

- The text of a menu item is built from what `intent.db` already holds: its name, its kept tags, its food types and its restaurant's categories. So `ส้มตำปูปลาร้า (ปู เผ็ด) · ส้มตำ · อาหารอีสาน`. The tags and category put words into the vector that the name alone does not have.
- One vector per menu item (95), not per unique name (85): ส้มตำไทย at ไก่ทอดหาดใหญ่ป้าแดง and at ส้มตำนัวอารีย์ have different categories.
- BGE-M3 runs in the tokenizer server beside AttaCut. `menu_item_vector` and the `/embed` and `/dense-rank` endpoints are new; nothing like them exists today.

### 3b. At search time: the dense rank

![BGE-M3 at search time](charts/img/bge-m3-search.png)

Source: [charts/src/bge-m3-search.mmd](charts/src/bge-m3-search.mmd)

- **Only the text outside negation is embedded.** The vector of "ไม่เผ็ด" or "เผ็ด" is close to spicy menu items, so embedding it would rank them up, the opposite of what was asked (§3 of the research note: NevIR, ExcluIR). Negation is read only by the split and the tags.
- **RRF** joins the lexical rank and the dense rank by rank, not by score, so cosine and bm25 need no common scale. Example: a menu item 1st in the lexical rank and 3rd in the dense rank scores 1/61 + 1/63 = 0.0323. One that is missing from the lexical rank and 1st in the dense rank scores 1/61 = 0.0164.

### 3c. Worked example: อะไรเปรี้ยวๆ ไม่เผ็ด

![BGE-M3 worked example](charts/img/bge-m3-example.png)

Source: [charts/src/bge-m3-example.mmd](charts/src/bge-m3-example.mmd)

The hidden and surviving menu items are read from `intent.db` today. The order at the end is expected, not measured: no BGE-M3 run was made. The example also shows the limit of this design: ต้มยำกุ้งน้ำข้น and ต้มยำไก่ are spicy but have no kept เผ็ด tag (ticket 09), so they survive, and a sour query may rank them first. A missing tag is fixed by tagging, not by the dense rank.

## Jev slots compared

| Slot | Where | What Jev answers | Can it hide a menu item? | Cost | Exists today |
|---|---|---|---|---|---|
| J1 | Offline (chart 1) | Is this tag, alias or concept row right? | No: a person keeps or drops each answer | Once per name or row, not per search | Tags yes (tickets 02, 09); aliases and concept rows no |
| J2 | Search, after step 2 | Which vocabulary items do the leftover words name? | Yes, through the values it adds (open question below) | About 360 input tokens per noul (5.4k for 15 nouls, ADR 0003); cached | Partly: today's wanted request, on all text, with food types only |
| J3 | Search, step 5 | How related is each name to the query? | No | About 130 input tokens per name (`PIPELINE.md` Known issues) | Yes: the relatedness question |
| J4 | Search, after step 3 | Is each name unwanted, given the text inside negation? | Yes, over A19 | About 310 input tokens per name (`PIPELINE.md` Known issues) | Yes: the unwanted question |

The per-noul figure for J2 is 5.4k divided by 15 nouls; how it grows with a larger vocabulary was not measured.

## Example queries through the charts

Which steps decide each query. A dash means the step runs but changes nothing.

| Query | Step 1 normalize | Step 2 typed values | Jev slot that would help | Stays hard? |
|---|---|---|---|---|
| ส้มตำไม่เผ็ด | – | wanted ส้มตำ (food type), unwanted tag เผ็ด | none needed, if เผ็ด is kept on the right names (J1) | no |
| อาหารอีสาน | – | concept: category isan + ส้มตำ, ลาบ | J1 fills the concept row | no |
| somtum | alias to ส้มตำ | wanted ส้มตำ | J1 checks the alias | no |
| อาหารคลีน | – | leftover: คลีน | J2 if a tag like สุขภาพ exists, else dense only | yes: no clear right answer |
| ราคาถูก | – | price word sets a cap | none | no, but needs an ADR (Filter entry) |
| ไม่ใส่ผักชี | – | leftover inside negation: ผักชี | J4 guesses from the name | yes: an order-time change |
| ฮาลาล | – | dietary tag, owner declared | none: never guessed | yes, until owners declare it |

## Open questions for review

1. **J2: can a Jev answer hide menu items?** The note says an LLM may add constraints only from the vocabulary. Jev's answers vary between runs (ticket 09: case 7 ranged 1 to 2 errors), so a softer option is to let J2 values rank up, never hide.
2. **J4 or a tag?** Today J4 is the only way to read ไม่ใส่ผักชี. An ingredient tag kept through J1 would make it a cheap hard constraint, but only for menu items whose recipe really has it.
3. **One Jev call or several?** J4 and J3 can share one request, as today's chart 5 joins the unwanted and relatedness questions. J2 can't join them: its answer decides which menu items survive step 3, and so which names J3 and J4 ask about.
