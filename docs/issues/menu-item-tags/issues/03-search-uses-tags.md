# 03: How does the search use tags?

Type: grilling
Status: open
Blocked by: None

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

How do a menu item's tags change what each parser shows and hides? Settle, for each parser:

- **Regex parser.** Whether a tag word in the text outside negation makes a wanted tag and one inside makes an unwanted tag, how that enters match confidence (a new factor beside type and exclusion?), and what happens when a query names both a food type and a tag ("ข้าวผัดกุ้ง", "ไก่ทอดไม่เผ็ด").
- **Jev parser.** Whether tags go beside the name in the unwanted question and the relatedness question (the idea in `PIPELINE.md` Known issues), or the parser asks tag nouls about the query like it asks food types, or both. What it costs per search.
- Whether tags hide menu items, only rank them, or both, and whether a query that names only a tag ("อยากกินกุ้ง") still shows every food type.
- What the card shows: the menu item's tags, and which tag matched.
