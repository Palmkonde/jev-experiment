# 04: Which planted queries decide whether tags make the search better?

Type: grilling
Status: open
Blocked by: None

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Which queries, and which expected results, decide that tags make the search better? Set this before any tag exists, so the results can't shape the bar. Settle:

- The planted queries, each with the menu items it must show, hide or rank first. Start from today's misses: "อะไรก็ได้ที่ไม่ใช่ของทอด" (หมูกรอบ names near the cut after the Jev parser), "อยากกินกุ้ง" (the Regex parser shows all 95 menu items), "ไม่เผ็ด", "ของหวานเย็นๆ". Add queries that tags must not break: the existing planted cases in `intent-search/src/search.test.js`.
- The baseline: what each query gives today on both parsers, measured on the current code before tags.
- The bar: how many planted queries must improve, and how many may get worse, for a "yes". Whether both parsers must improve, or one is enough.
