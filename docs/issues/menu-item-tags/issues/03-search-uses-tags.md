# 03: How does the search use tags?

Type: grilling
Status: resolved
Blocked by: None

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

How do a menu item's tags change what each parser shows and hides? Settle, for each parser:

- **Regex parser.** Whether a tag word in the text outside negation makes a wanted tag and one inside makes an unwanted tag, how that enters match confidence (a new factor beside type and exclusion?), and what happens when a query names both a food type and a tag ("ข้าวผัดกุ้ง", "ไก่ทอดไม่เผ็ด").
- **Jev parser.** Whether tags go beside the name in the unwanted question and the relatedness question (the idea in `PIPELINE.md` Known issues), or the parser asks tag nouls about the query like it asks food types, or both. What it costs per search.
- Whether tags hide menu items, only rank them, or both, and whether a query that names only a tag ("อยากกินกุ้ง") still shows every food type.
- What the card shows: the menu item's tags, and which tag matched.

## Answer

Settled by grilling on 2026-12-04. Nothing here is built yet: [Make the search use tags](07-search-uses-tags-build.md) builds it.

**Regex parser: tags hide, through the factors.**

- Tag words are found by substring, like food type keywords, but only in what is left after the food type keywords found in the same text are taken out. "ไม่เอาไก่ทอด" rejects the food type ไก่ทอด only, not every ไก่ and ทอด menu item; "ข้าวผัดกุ้ง" gives ข้าวผัด and the tag กุ้ง, and "ของหวานเย็นๆ" gives ของหวาน and เย็น. A wrong hit is fixed by adding the word to a food type's keywords, not by a separate word list: ไข่มุก goes under เครื่องดื่ม, so "ชานมไข่มุก" gives no ไข่. Matching whole tokenizer words was ruled out: AttaCut cuts ชานมไข่มุก into ชา · นม · ไข่ · มุก, and keeps ต้มยำกุ้ง and ส้มตำปูปลาร้า as one word each.
- A tag word in the text outside negation is a wanted tag; one in the text inside negation is an unwanted tag.
- A new **tag factor**: 1 when the menu item has every wanted tag, 0.5 when it has some, 0 when it has none, and 1 when the query names no tag. So "อยากกินกุ้งทอด" shows กุ้ง menu items and ทอด menu items, with those that have both first, and "หมูหรือไก่" shows both. Wanted food types stay as they are.
- An unwanted tag sets the exclusion factor to 0, as an unwanted food type does.
- Match confidence = type × tag × exclusion: 0, 0.5 or 1. The 0.5 cut is unchanged, so a partial tag match is shown, below full matches.
- A query that names only a tag ("อยากกินกุ้ง") wants every food type, so it shows only the กุ้ง menu items, of every food type.

**The split, both parsers.** ไม่ directly before a tag word is a negation scope of that one word: "ไก่ทอดไม่เผ็ด" gives outside "ไก่ทอด", inside "เผ็ด", and "ไม่เผ็ดไม่หวาน" puts both inside. Without it "ไม่เผ็ด" made a wanted เผ็ด, the opposite of what was asked. ไม่รีบ and ไม่ซ่า still reject nothing. See [ADR 0004](../../../../intent-search/docs/adr/0004-mai-before-a-tag.md).

**Jev parser: tags beside the name, no new nouls.** A menu item's kept tags are sent beside its name in the relatedness question and the unwanted question, without tag meanings: "is ข้าวหมูกรอบ (หมู, ทอด) a food that ของทอด names?". No noul asks about tags in the query, so there is no extra call; each question gets a few words longer, to be measured. Wanted tags only rank, through relatedness: "อยากกินกุ้ง" hides nothing and puts กุ้ง menu items first. Unwanted tags hide through the unwanted question. Tag nouls about the query were ruled out: one more noul per tag on every search, growing with the tag list, and Jev can infer tags the query never names (ต้มยำ → เผ็ด) and hide good matches.

**The page.** The card lists the menu item's tags. The answers panel shows the wanted and unwanted tags beside the food types. No highlight of the matched tag: the reader compares the two, and after the Regex parser a hidden menu item's tag factor says why.

**Restaurant page.** An unwanted tag counts as the query rejecting a menu item there too: after the Regex parser it hides the menu item and keeps it out of top-ups, and after the Jev parser the unwanted question in the goes-with call gets the tags beside the name. The goes-with question is unchanged.

**No switch for tags.** "Without tags" is today's code, measured by the baseline in [Which planted queries decide whether tags make the search better?](04-better-search-criteria.md).

**Known misses accepted.** ไม่ before a food type keyword that starts with a tag word ("ไม่ไก่ทอด") negates only the tag word. Other food type keywords hiding a tag word in seed names were not checked beyond the samples above.
