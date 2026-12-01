# 02: What does Jev ask to judge whether a menu item goes with the basket?

Type: prototype
Status: resolved
Blocked by: 01

Map: [Restaurant page and Jev top-ups](../map.md). Terms follow `intent-search/GLOSSARY.md`.

## Question

Which Jev question gives each menu item of the restaurant that is not in the basket a probability that it goes with the basket? Settle all four of these:

- The question type. A `noul` per menu item is the expected shape, like the relatedness question (A12).
- The Thai wording and criteria.
- The `state` shape: the basket by names only, or with food types. Decide whether the query goes in too.
- How the question keys map back to menu items.

Settle it with live runs on a few seed baskets, several runs each to see the spread. Example baskets:

- ไก่ทอดหาดใหญ่ (เล็ก) at `near-fried-chicken`. Expect ส้มตำไทย high.
- A dessert at `bua-loy`, where every menu item is a dessert.
- A ชาบู set at `shabu-ari`.
- A basket of two menu items.

Record these in the answer: the chosen wording, the state shape, the measured probabilities, and the input tokens per request. Also record any wording that failed, as PIPELINE.md does for A2.

Build on the findings of [How do TypeSafe's docs and cookbooks ask Jev whether items go together?](01-jev-goes-with-sources.md).

## Answer

One `noul` per menu item of the restaurant that is not in the basket, all in one request.

```js
{
  model: 'jev-latest',
  state: { basket: ['<menu item name>', ...] },
  questions: {
    [menuItem.id]: {
      type: 'noul',
      instructions: { candidate: menuItem.name, question: 'คนที่สั่งอาหารใน `basket` แล้ว น่าจะสั่ง `candidate` เพิ่มเพื่อกินด้วยกันไหม' },
      criteria: {
        true: 'น่าสั่งเพิ่ม เพราะเป็นของคนละอย่างที่ช่วยเสริมมื้อ เช่น กับข้าว ของกินเล่น เครื่องดื่ม หรือของหวาน',
        false: 'ไม่น่าสั่งเพิ่ม เพราะเป็นอาหารอย่างเดียวกับที่มีใน `basket` แล้ว แม้ต่างขนาดหรือเสิร์ฟพร้อมข้าว หรือกินด้วยกันไม่เข้า',
      },
    },
  },
}
```

- **State.** Basket menu item names only. No food types, no prices, no query.
- **Keys.** The question key is the menu item id. The API accepts it, so no index mapping is needed.
- **Model.** `jev-latest`, for every Jev call in the app (adjust point A8), not only this one. It resolved to `jev-1.14.0` on 2026-12-01. The alias moves on its own, so a later model can shift the probabilities measured here.

### Measured

Mean of 5 live runs on `jev-latest` (`jev-1.14.0`).

| Basket | Probability per candidate |
|---|---|
| ไก่ทอดหาดใหญ่ (เล็ก) | ส้มตำไทย .78, ไก่ทอดกับข้าวสวย .64, ข้าวไก่ทอดกระเทียม .51, ครอบครัว .15, ใหญ่ .12 |
| บัวลอยไข่หวาน | น้ำมะพร้าวปั่น .69, ทับทิมกรอบ .50, ลอดช่องสิงคโปร์ .47 |
| ชาบูชุดหมู | ชาเขียวเย็น .79, ไอศกรีมกะทิ .77, ชุดเนื้อ .24, สุกี้ชุดเล็ก .20, ชุดวากิว .16 |
| ส้มตำไทย + ลาบหมู | ต้มแซ่บกระดูกอ่อน .65, น้ำตกหมู .40, ส้มตำปูปลาร้า .29 |
| ชีสเบอร์เกอร์ | โคล่า .87, ไก่ป๊อป .63, ไก่ทอด 2 ชิ้น .54, ดับเบิ้ลชีสเบอร์เกอร์ .11 |
| ข้าวขาหมู | ชาเย็น .80, น้ำเก๊กฮวย .79, ข้าวขาหมู (พิเศษ) .14 |
| ข้าวหน้าหมูทงคัตสึ | ชาเขียวเย็น .78, ข้าวผัดญี่ปุ่น .34, ข้าวหน้าไก่เทริยากิ .19 |

- Input tokens: 1190 to 1837 per request, at most about $0.00008.
- Latency: about 270 to 330 ms per request.
- Spread across runs: at most .05.

### Weak spots

- ไก่ทอดกับข้าวสวย still scores .64 beside ไก่ทอดหาดใหญ่ (เล็ก). It ranks below ส้มตำไทย, but it is far from "no".
- "เสิร์ฟพร้อมข้าว" in the `false` criterion was written for that case. No other basket tests the phrase.
- No cut at 0.5 separates good from bad: น้ำตกหมู (.40) is below ข้าวไก่ทอดกระเทียม (.51). Use the probabilities to rank.

### What failed

Gap = lowest menu item expected to go minus highest expected not to. Negative means a wrong order. The expectations are hand labels.

- `เมนู "X" เข้ากันกับอาหารใน basket ไหม`: read as similarity. Other sizes and the double burger ranked high (gaps -.39 to -.04 on 1.13.0).
- `คนไทยนิยมกินเมนู "X" คู่กับ...ไหม`: probabilities low and bunched (gaps -.17 to .19 on 1.13.0).
- The "order more" question with criteria that said only `ซ้ำกับของที่มีอยู่`: ไก่ทอดกับข้าวสวย ranked above ส้มตำไทย on both 1.13.0 (.73 / .65) and 1.14.0 (.78 / .71).
- "Different kind" said in the question instead of the criteria: weaker on ชาบู and บัวลอย.
- Food types in `state`: น้ำตกหมู fell below ส้มตำปูปลาร้า.
- Query in `state`: it steers the answer. ส้มตำไทย went from .78 to .53 with the query "อยากกินของหวานเย็นๆ".

Prototype script and raw logs: branch `prototype/goes-with`, `intent-search/PROTOTYPE-goes-with*`.
