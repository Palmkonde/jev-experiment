# 10: Write down the tag design that worked

Type: grilling
Status: open
Blocked by: 09

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Both answers are yes ([Run the planted cases with tags and write the decision](09-run-and-decide.md)). What is the tag design that worked, written down in this map for the onboarding map to build on? Settle:

- The tag design, from the decisions so far: the tag list, how Jev makes tag probabilities (the tag noul, tag meanings), and how each parser uses tags.
- Whether the Jev parser keeps tags beside menu item names in its relatedness and unwanted questions. They improved no case by the bar, and they cost about 9 input tokens a question. ไม่เผ็ด improved through the split alone.
- What goes into `PIPELINE.md`, any new adjust points, and whether any choice earns an ADR beyond ADR 0004.
- Which parts of **A growing tag list over time** (map, Not yet specified) this map must decide, and which belong to the onboarding map.
