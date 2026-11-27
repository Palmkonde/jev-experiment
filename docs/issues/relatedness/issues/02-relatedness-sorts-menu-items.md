# 02: Relatedness sorts menu items after the Jev parser

Status: ready-for-agent

**What to build:** After the Jev parser, the search keeps only the menu items whose match confidence reaches the gate. It asks Jev one relatedness question per unique menu item name, all in one second call, and sorts the menu items by relatedness first. For "เครื่องดื่มซ่าๆ", โคล่า, น้ำมะนาวโซดา and น้ำแดงโซดา come first, and the other drinks follow. Each menu item card shows its relatedness as its own line, beside match confidence and the factors, and the raw panel shows the relatedness call under the parser call. The Regex parser does not change. `PIPELINE.md` matches the new behavior.

Spec: `docs/issues/relatedness/spec.md`. Terms follow `intent-search/GLOSSARY.md`.

**Blocked by:** 01 (Share the Jev request and its error handling).

The relatedness question (A12) is the wording measured during design. Only the menu item's name goes in, in place of `<name>`:

```jsonc
{
  "type": "noul",
  "instructions": "เมนู \"<name>\" กับคำค้นหาเกี่ยวข้องกันไหม",
  "criteria": { "true": "เกี่ยวข้องกันมากที่สุด", "false": "ไม่เกี่ยวข้องกันเลย" }
}
```

- [ ] A11, the gate (0.8), and A12, the relatedness question wording, are single named values next to the other adjust points.
- [ ] On the Jev parser path, the filters and then the gate run after match confidence. Menu items below the gate are hidden. The A6 cut stays in place.
- [ ] One relatedness call per search, using the shared Jev helper from 01: state is `{ query }`, the model is A8, and there is one `noul` per unique name of the menu items that pass. Question keys are short ASCII keys mapped back to names.
- [ ] The question shows the name only: no food types, restaurant, price or delivery time.
- [ ] Each shown menu item gets `relatedness`, the `noul` probability of yes for its name. Menu items with the same name share it. Relatedness does not change match confidence and hides nothing.
- [ ] Menu items are sorted by relatedness (highest first), then match confidence (highest first), then price (cheapest first).
- [ ] The result gets `relatednessRaw`, the relatedness call's exact request and response. It is null after the Regex parser, and null when no menu item passes the gate. In that case the call is skipped and no menu items are shown. `raw` stays the parser call.
- [ ] A failed relatedness call (no answer for a name, network error, timeout, non-2xx) makes the search throw, and the page shows the error. There is no fallback to the old order.
- [ ] Page: after the Jev parser, each menu item card shows a relatedness line. The raw panel shows the relatedness request and response when `relatednessRaw` is present.
- [ ] The live Jev test block's timeout rises from 20 s to 30 s: a search now makes two calls in a row.
- [ ] Live test: "เครื่องดื่มซ่าๆ" shows all 17 drink menu items, and the top 3 are โคล่า, น้ำมะนาวโซดา and น้ำแดงโซดา, in any order.
- [ ] Live test: "เครื่องดื่มที่ไม่ซ่า" puts those three as the last 3 of the 17 drink menu items.
- [ ] Live test, using the same calls: `relatednessRaw` has state `{ query }`, the pinned model and 12 `noul` questions. The four น้ำเก๊กฮวย menu items share one relatedness. Every shown menu item has match confidence of at least 0.8. The order follows relatedness, then match confidence, then price.
- [ ] Test: a Regex parser result has `relatednessRaw` null and no `relatedness` on its menu items.
- [ ] The existing tests still pass. The live "ไก่ทอด shows all 14 ไก่ทอด menu items" case must also have all 14 pass the gate. If a case fails on a thin margin, report it. Do not loosen the test.
- [ ] `PIPELINE.md` is updated:
  - Chart 1 and the sequence chart show the gate and the second Jev call after the Jev parser.
  - A new chart shows the relatedness question and the new sort.
  - A11 and A12 join the adjust point table.
  - The food-type tie bullet in Known issues says the tie now remains only with the Regex parser.
  - A new Known issues bullet: one relatedness question used about 130 input tokens, so one call holds roughly 490 unique names under the 64k token cap, and a real catalog needs candidate retrieval first.
  - Run the "…ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" live case several times. If it now passes every time, remove its Known issues bullet and say the gate fixed it.
