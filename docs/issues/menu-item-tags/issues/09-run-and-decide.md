# 09: Run the planted cases with tags and write the decision

Type: task
Status: open
Blocked by: 05, 07

Map: [Menu item tags](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Do tags make the search better, and are suggested tags good enough to show an owner? Done when:

- The 8 planted cases from [Which planted queries decide whether tags make the search better?](04-better-search-criteria.md) are run on the search with tags from [Make the search use tags](07-search-uses-tags-build.md): the Regex parser once, the Jev parser 5 times, back to back with 5 fresh baseline runs on today's code and the same recorded Jev version. Score both with `assets/score.js`.
- Each case on each parser is read as improve, same or worse, and the bar from ticket 04 is checked per parser, with the existing test suite as the no-break set.
- The two charts from ticket 04 are drawn from one long table: errors per case, baseline beside tags, and tags minus baseline per case.
- The suggested tags are scored against the bar from [How good must suggested tags be to show an owner?](05-suggestion-criteria.md).
- The decision on both questions is written into the map.

Record the Jev version, the input tokens and time, and any case whose answer key a person would now write differently.
