# Intent search pipeline

How a query such as "อะไรก็ได้ที่ไม่ใช่ไก่ทอด", with the page's filters, becomes ranked menu items and recommended restaurants. Terms follow [GLOSSARY.md](./GLOSSARY.md). `A1`, `A2`, ... are adjust points: values you can tune without changing the design. Flowcharts show them as yellow boxes; sequence diagrams and tables name them in the text. They are listed in the table at the end. Chart 6 covers the top-ups on the restaurant page.

## 1. One search, end to end

Both parsers start the same way: the tokenizer splits the query into words, and the split cuts it at negation words. After that the two paths share only the filters, so each has its own chart. The parser switch picks the path; a parser switch or filter click re-runs the search.

### 1a. With the Regex parser

```mermaid
flowchart TD
    U["User types a query, presses Enter"] --> W["Tokenizer server<br/>AttaCut splits the query into words"]
    W -->|"error, or no answer in 10 s"| E["The page shows an error<br/>naming the tokenizer's address"]
    W --> SP["A14 A15 Split at negation words<br/>text outside every negation scope · text inside them<br/>both shown above the question cards"]
    SP --> R["Regex parser: type and unwanted answers<br/>a probability for every option, see chart 3"]
    R --> P["Question cards: every chosen food type, and P per option<br/>raw request / response panel: the query and the answers"]
    R --> S["Match every menu item in intent.db<br/>see chart 4"]
    S --> F{"A6 Match confidence ≥ 0.5?"}
    F -->|no| H["Hidden menu item<br/>see the table below"]
    F -->|yes| L{"Filters, buttons on the page<br/>price ≤ ราคาไม่เกิน: ไม่จำกัด · 50 · 100 · 200 บาท<br/>delivery time ≤ ส่งภายใน: ไม่จำกัด · 15 · 20 · 30 นาที"}
    L -->|no| H
    L -->|yes| M["Menu item cards<br/>highest confidence first, then cheapest, then fastest"]
    M --> RR["A7 Recommended restaurants, top 5<br/>best menu item = its first menu item card<br/>ranked by that menu item's confidence, ties by fastest delivery"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class SP,F,RR adjust
```

### 1b. With the Jev parser

```mermaid
flowchart TD
    U["User types a query, presses Enter"] --> W["Tokenizer server<br/>AttaCut splits the query into words"]
    W -->|"error, or no answer in 10 s"| E["The page shows an error<br/>naming the tokenizer's address"]
    W --> SP["A14 A15 Split at negation words<br/>text outside every negation scope · text inside them<br/>both shown above the question cards"]
    SP -->|"text outside negation"| J["Jev parser: type answer only<br/>see chart 2"]
    J --> P["Question card: the type card only<br/>raw request / response panel: the parser request,<br/>and the relatedness and unwanted call"]
    J --> WT{"Every menu item in intent.db:<br/>has a wanted food type,<br/>or ไม่ระบุ is chosen?"}
    WT -->|no| H["Hidden menu item<br/>see the table below"]
    WT -->|yes| LJ{"The same filters as 1a"}
    LJ -->|no| H
    LJ -->|yes| RQ["A12 A20 Relatedness and unwanted call, once per search<br/>skipped when no menu item is left<br/>see chart 5"]
    SP -->|"text inside negation"| RQ
    RQ --> UC{"A19 Unwanted probability > 0.5?<br/>asked only with text inside negation"}
    UC -->|yes| H
    UC -->|"no, or not asked"| MJ["Menu item cards<br/>relatedness first, then cheapest, then fastest<br/>no match confidence"]
    MJ --> RR["A7 Recommended restaurants, top 5<br/>in the order of those menu item cards,<br/>so the first one sells the first menu item"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class SP,RQ,UC,RR adjust
```

### Why a menu item is hidden in search results

| The menu item | Regex parser | Jev parser |
|---|---|---|
| has no wanted food type (every food type is wanted when ไม่ระบุ is chosen) | hidden: type factor 0, so match confidence 0 (A6) | hidden, before the relatedness call |
| has an unwanted food type | hidden: exclusion factor 0, so match confidence 0 (A6) | not a rule: the Jev parser gives no unwanted food types |
| has an unwanted probability over 0.5 (A19) | not asked | hidden; asked only when the text inside negation is not empty |
| costs more than ราคาไม่เกิน | hidden | hidden, before the relatedness call |
| has a delivery time over ส่งภายใน | hidden | hidden, before the relatedness call |

The "แสดงที่ซ่อน" switch, next to the parser switch and off by default, lists every hidden menu item below the shown ones as a greyed card with the same values a shown card has (its food types too): match confidence and factors after the Regex parser; relatedness and unwanted probability after the Jev parser when they were asked, none for a menu item hidden before the call. No reason label: the values say why. It only renders what the search already returned (`hiddenMenuItems`), so turning it on or off sends no request.

The split happens before either parser reads food types. A negation scope starts at a negation word (A14) and ends at the next scope-ending word (A15) or at the end of the query. Words match whole, so the ขอ at the start of ของหวาน ends nothing; a negation word may be one or several of the tokenizer's words (ไม่ · ใช่). Several stretches on one side are joined with a space. The Regex parser reads both parts (chart 3). The Jev parser reads the text outside negation (chart 2) and asks about the text inside negation per menu item name (chart 5). Why: [docs/adr/0002-negation-scope-split.md](./docs/adr/0002-negation-scope-split.md) and [docs/adr/0003-unwanted-per-menu-item.md](./docs/adr/0003-unwanted-per-menu-item.md).

## 2. Jev parser

The first Jev call of a search; chart 5 is the last one. Questions and criteria are in Thai. Question keys stay English, and the page shows Thai labels. The question is one yes/no question (noul) per food type, keyed `type_<food type key>`; each names its food type's Thai label, since keys are not sent to the model. The wording (A2) asks only whether the text names a food of that food type. It is asked about the text outside negation only. The text inside negation is not sent here: the unwanted question asks about it per menu item name (chart 5). Why: [docs/adr/0001-one-noul-per-food-type.md](./docs/adr/0001-one-noul-per-food-type.md), [docs/adr/0002-negation-scope-split.md](./docs/adr/0002-negation-scope-split.md) and [docs/adr/0003-unwanted-per-menu-item.md](./docs/adr/0003-unwanted-per-menu-item.md).

```mermaid
sequenceDiagram
    participant S as Dev server
    participant J as Jev API
    alt text outside negation is empty
        Note right of S: nothing sent<br/>type answer = ไม่ระบุ at P 1, every food type at P 0
    else text outside negation is not empty
        S->>J: A8 wanted request, model jev-latest<br/>state = { query: text outside negation }<br/>A1 A2 15 nouls, one per food type, keyed type_ + food type key
        J-->>S: a noul probability per food type
        Note right of S: A13 chosen = every food type with P > 0.5, P per food type = its noul probability<br/>none over the cut: ไม่ระบุ at P 1, else P(ไม่ระบุ) = 0
    end
    Note over S,J: The text inside negation is not sent here: chart 5 asks about it
```

There is no unwanted answer after the Jev parser.

Cost, from the response's `usage` over the 5 live runs on `jev-1.13.0`: the wanted request of 15 nouls used 5,368 to 5,385 input tokens, so a search's parser request costs about 5.4k. It is the only parser request. The relatedness and unwanted call (chart 5) comes on top.

## 3. Regex parser

Gives a type answer and an unwanted answer, with 100% on the options it found, which chart 4 turns into match confidence. It reads negation through the split (chart 1): keywords outside every negation scope are wanted food types, keywords inside one are unwanted, so "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" rejects ไก่ทอด.

Both parts are read with the same food type keywords (A1, `FOOD_TYPE_KEYWORDS`), and every keyword found counts:

| | A keyword found | No keyword found |
|---|---|---|
| Text outside negation | type = the food types found | type = ไม่ระบุ |
| Text inside negation | unwanted = the food types found | unwanted = ไม่มี |

## 4. Match confidence of one menu item, after the Regex parser

Only the Regex parser gives match confidence. After the Jev parser a menu item has none: it is shown when it has a wanted food type, passes the filters and its unwanted probability is not over A19 (charts 1 and 5).

**Match confidence = type factor × exclusion factor**, and the card shows both factors:

| | Exclusion 1: no chosen unwanted food type | Exclusion 0: a chosen unwanted food type (keyword found in a negation scope) |
|---|---|---|
| **Type 1**: a chosen wanted food type (keyword found outside every negation scope), or ไม่ระบุ is chosen | 1, shown | 0, hidden |
| **Type 0**: no chosen wanted food type | 0, hidden | 0, hidden |

The card also shows the delivery time (A5): the restaurant's prep minutes plus 3 minutes per km to the user location. The ส่งภายใน filter checks it.

Worked example, "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า". The split gives "ข้าวอะไรก็ได้ที่" outside and "เครื่องดื่มไก่ทอดพิซซ่า" inside. Inside, the keywords เครื่องดื่ม, ไก่ทอด and พิซซ่า are found, so those three food types are unwanted. Outside, no keyword is found, so ไม่ระบุ is chosen and every type factor is 1:

| Menu item | Its food types | Type | Exclusion | Match confidence | Shown |
|---|---|---|---|---|---|
| ไก่ทอด | ไก่ทอด | 1 | 0 | 0 | no |
| ข้าวมันไก่ทอด | ข้าวมันไก่ + ไก่ทอด: one is unwanted | 1 | 0 | 0 | no |
| พิซซ่า | เบอร์เกอร์/พิซซ่า | 1 | 0 | 0 | no |
| ก๋วยเตี๋ยว | ก๋วยเตี๋ยว | 1 | 1 | 1 | yes |

## 5. Relatedness, the unwanted question and the sort after the Jev parser

The last Jev call. It asks only about the menu items that have a wanted food type (every menu item when ไม่ระบุ is chosen) and pass the filters, one relatedness question per unique name, so the four น้ำเก๊กฮวย share one answer. When the text inside negation is not empty, the same request also carries one unwanted question per unique name, beside its relatedness question, and the state carries that text as typed. When no menu item is left, no call is made. Both questions show the name only: no food types, restaurant, price or delivery time. Relatedness hides nothing; an unwanted probability over A19 hides the menu item. Why: [docs/adr/0003-unwanted-per-menu-item.md](./docs/adr/0003-unwanted-per-menu-item.md).

```mermaid
sequenceDiagram
    participant S as Dev server
    participant J as Jev API
    Note right of S: menu items with a wanted food type, within the filters<br/>unique names, keyed m0, m1, … and u0, u1, …
    alt no menu item left
        Note right of S: no call
    else menu items left
        S->>J: A8 one request, model jev-latest<br/>state = { query, unwanted: text inside negation }, unwanted left out when that text is empty<br/>A12 one relatedness noul per name (m0, m1, …): เมนู "name" กับคำค้นหาเกี่ยวข้องกันไหม<br/>A20 one unwanted noul per name (u0, u1, …), only with text inside negation:<br/>is the candidate (the name) a food that unwanted names?
        J-->>S: P(yes) per noul
        Note right of S: relatedness and unwanted probability = P(yes) of its name's nouls<br/>a missing answer makes the search throw
        Note right of S: A19 hide every menu item with unwanted probability > 0.5<br/>sort the rest: relatedness highest first, then cheapest, then fastest
    end
```

The relatedness noul's options are yes = เกี่ยวข้องกันมากที่สุด and no = ไม่เกี่ยวข้องกันเลย.

For "เครื่องดื่มซ่าๆ" one call on `jev-1.13.0` gave โคล่า and น้ำมะนาวโซดา .92, น้ำแดงโซดา .86, and the other nine drink names .08 to .22, so the fizzy drinks come first although all 17 drinks have the same food type:

```mermaid
xychart-beta
    title "Relatedness for เครื่องดื่มซ่าๆ, one call on jev-1.13.0"
    x-axis ["โคล่า", "น้ำมะนาวโซดา", "น้ำแดงโซดา", "Other 9: highest", "Other 9: lowest"]
    y-axis "Relatedness" 0 --> 1
    bar [0.92, 0.92, 0.86, 0.22, 0.08]
```

For "ของหวานไม่เอาบิงซู", a probe on `jev-latest` gave บิงซูมะม่วง an unwanted probability of .95 and every other dessert .03 to .09, so only บิงซูมะม่วง is hidden.

Cost, measured on `jev-latest` over 6 calls: the worst case, "อะไรก็ได้ที่ไม่ใช่ของทอด" over all 85 names (170 nouls), took 314 to 560 ms and 26,179 input tokens; "ของหวานไม่เอาบิงซู" over the 9 dessert names (18 nouls) took 272 ms and 3,001 input tokens. A search is then the wanted request (about 5.4k, chart 2) plus this call, so "ของหวานไม่เอาบิงซู" costs about 8.4k input tokens where the two parser requests and the relatedness call cost about 12k. The 10 s timeout is far off.

## 6. Top-ups on the restaurant page

The page asks for top-ups when it opens and after each basket change, with the search result's unwanted food types (Regex parser) and its text inside negation as typed (Jev parser). The query is not sent and nothing is parsed again. No debounce and no cache.

```mermaid
flowchart TD
    Q["Top-up request<br/>restaurant, parser, basket,<br/>unwanted food types, text inside negation"] --> P{"Jev parser, basket not empty,<br/>and a menu item left outside it?"}
    P -->|yes| C["A8 A17 Goes-with call, one request<br/>model jev-latest<br/>state = { basket: menu item names, unwanted: text inside negation }<br/>unwanted left out when that text is empty<br/>one goes-with noul per menu item not in the basket, keyed by menu item id<br/>A20 and, only with text inside negation, one unwanted noul beside it,<br/>keyed unwanted-menu item id"]
    C --> PR["Goes-with and unwanted probability per menu item<br/>a missing noul or one that is not a number is an error naming it<br/>goes-with shown on the menu item as a meter and เข้ากัน N%"]
    P -->|"no: no probabilities"| B
    PR --> B{"A16 Basket not empty<br/>and its total below 80 บาท?"}
    B -->|no| NONE["No top-ups"]
    B -->|yes| L["A19 Leave out menu items that are in the basket,<br/>have any unwanted food type (Regex parser)<br/>or an unwanted probability over 0.5 (Jev parser)"]
    L --> M["A16 Every minimal set that brings the basket total to 80 บาท or more<br/>minimal: removing any one menu item drops it below<br/>no set reaches it: no top-ups"]
    M --> O{"Parser"}
    O -->|Jev| J["Score = mean goes-with probability × 80 ÷ basket total after the top-up<br/>highest first, then lower total, fewer menu items, menu order"]
    O -->|Regex| R["Lower total, then fewer menu items, then menu order"]
    J --> T["A18 At most 3 top-ups<br/>no probability cut"]
    R --> T

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class C,B,L,M,T adjust
```

One menu item on the restaurant page, as the basket changes:

```mermaid
stateDiagram-v2
    direction LR
    state "Shown in เมนู<br/>button เพิ่ม<br/>can be in a top-up under แนะนำ" as Shown
    state "Hidden menu item<br/>greyed under ที่ซ่อน, only with แสดงที่ซ่อน on<br/>button เพิ่ม, in no top-up" as Hidden
    state "In the basket<br/>in เมนู and ตะกร้า, button เอาออก<br/>never hidden" as InBasket
    [*] --> InBasket: it opened the restaurant page
    [*] --> Shown: any other menu item
    Shown --> Hidden: a top-up reply lists it in hiddenMenuItemIds
    Hidden --> Shown: a later reply no longer lists it
    Shown --> InBasket: เพิ่ม, or เพิ่ม on a top-up that holds it
    Hidden --> InBasket: เพิ่ม
    InBasket --> Shown: เอาออก
```

A reply lists a menu item not in the basket that the query rejects. After the Regex parser that is one with an unwanted food type, from the first reply, empty basket included. After the Jev parser it is one with an unwanted probability over A19, and only when the basket is not empty, so emptying the basket brings those menu items back. While the next reply loads, the page keeps the last reply's list. After เอาออก, a rejected menu item is shown until the next reply lists it.

Menu order is the order in the seed file. The state holds basket menu item names and the text inside negation only: no food types, prices or query. The ไม่แนะนำ line is gone from the page: the Jev parser gives no unwanted food types to list. The ราคาไม่เกิน and ส่งภายใน filters do not apply to top-ups. The menu items not in the basket that the query rejects (an unwanted food type, or an unwanted probability over A19) are hidden menu items (`hiddenMenuItemIds`): they leave the เมนู list whatever the basket total, at the minimum spend too, and are in no top-up. The Regex parser hides them as soon as the page opens, empty basket included. The Jev parser asks the unwanted probability only through the goes-with call, so with an empty basket it hides nothing; no extra call is made. With "แสดงที่ซ่อน" on, hidden menu items show in เมนู below the shown ones, greyed, with the same values as a shown card (เข้ากัน and ไม่เอา when asked) and their เพิ่ม button, so one can still be put in the basket; no request is sent for it.

Why the score and no cut:

- Overspend is in the score because as a tie-break only, a 599 บาท menu item could be shown to close a 41 บาท gap, and a hard limit adds a value to tune and can leave no top-ups.
- There is no probability cut because no cut separates good from bad, and a cut leaves some baskets with no top-up although one reaches the minimum spend.

## 7. Where each step runs

The app is Next.js in TypeScript. In `src/`: `app/` holds the routes only, `components/` the search and restaurant pages, `lib/` the search itself, `server/` what runs only on the server (intent.db, the tokenizer server, the API reply), and `comparison/` the BGE-M3 vs Jev report and its page. Tests sit beside the file they test. Run it from `intent-search/` (the server reads `seed/` and `tokenizer/` from the working directory): `bun run dev` serves http://localhost:5173, `bun run build` then `bun run start` serves the built app, `bun run test` and `bun run typecheck` check it. All of them listen on localhost only, since the API spends the Jev key. Node 22.18 or later is needed: the scripts in `bge-m3-vs-jev/` and `seed/` import the `.ts` files directly.

The regex parser skips every Jev call. The Jev key never leaves the dev server. The tokenizer server is a small Python server (`tokenizer/`) on 127.0.0.1 only, port `TOKENIZER_PORT` in `.env` (default 8765). The dev server and the test run start it and wait up to 60 s for `/health`, or reuse one whose `/health` already answers; one they started exits when they do.

### 7a. A search, with the Jev parser

```mermaid
sequenceDiagram
    participant B as Browser (React)
    participant S as Next.js API route
    participant W as Tokenizer server (Python, AttaCut)
    participant D as SQLite intent.db
    participant J as Jev API
    B->>S: GET /api/search?q=...&parser=jev&maxPrice=...&maxMinutes=...
    S->>W: POST /tokenize { text }
    W-->>S: { words }
    S->>S: split at negation words
    opt outside text not empty
        S->>J: POST /v1/systemone, 15 wanted nouls, Bearer key from .env
        J-->>S: answers with probabilities
    end
    S->>D: load restaurants, menu items, food types
    D-->>S: rows
    S->>S: keep menu items with a wanted food type, within the filters
    S->>J: POST /v1/systemone, one relatedness noul per unique name, and one unwanted noul per name when the inside text is not empty (skipped when no menu item is left)
    J-->>S: P(yes) per name and question
    S->>S: hide unwanted probability over 0.5, sort by relatedness, then price, then delivery time
    S-->>B: split, answers, menu items, recommended restaurants, raw and relatednessAndUnwantedRaw request and response
```

### 7b. Opening the restaurant page

```mermaid
sequenceDiagram
    participant B as Browser (React)
    participant S as Next.js API route
    participant D as SQLite intent.db
    B->>S: GET /api/menu?restaurant=...
    S->>D: load the restaurant's menu items in seed order
    D-->>S: rows
    S-->>B: menu items (never calls Jev)
    B->>S: GET /api/reviews?restaurant=... (sent together with the menu request)
    S->>D: load the restaurant's reviews and each reviewer's other reviews
    D-->>S: rows
    S-->>B: reviews, average, count per star, Reviewer flags
```

### 7c. Top-ups, when the restaurant page opens and after each basket change

```mermaid
sequenceDiagram
    participant B as Browser (React)
    participant S as Next.js API route
    participant D as SQLite intent.db
    participant J as Jev API
    B->>S: GET /api/top-ups?restaurant=...&parser=jev&basket=...&unwanted=...&inside=...
    S->>D: load the restaurant's menu items and their food types
    D-->>S: rows
    opt Jev parser, basket not empty and not the whole menu
        S->>J: POST /v1/systemone, one goes-with noul per menu item not in the basket, and one unwanted noul each when the inside text is not empty
        J-->>S: goes-with and unwanted probabilities
    end
    S->>S: pick top-ups (chart 6)
    S-->>B: probabilities, unwanted probabilities, top-ups, hidden menu item ids, raw goes-with request and response
```

## 8. Data

```mermaid
flowchart LR
    G["Generator script, run once<br/>randomizes positions and prep minutes"] --> JL["seed/restaurants.jsonl<br/>source of truth, in git"]
    JL --> BUILD["Every dev server start<br/>rebuilds intent.db"]
    BUILD --> DB[("intent.db<br/>gitignored")]
```

```mermaid
erDiagram
    RESTAURANT ||--o{ MENU_ITEM : sells
    RESTAURANT ||--o{ RESTAURANT_CATEGORY : has
    CATEGORY ||--o{ RESTAURANT_CATEGORY : groups
    MENU_ITEM ||--o{ MENU_ITEM_FOOD_TYPE : has
    FOOD_TYPE ||--o{ MENU_ITEM_FOOD_TYPE : groups
    RESTAURANT {
        text id PK
        text name
        real lat
        real lng
        int prep_minutes
    }
    MENU_ITEM {
        text id PK
        text restaurant_id FK
        text name
        int price
    }
    CATEGORY {
        text id PK
        text name
    }
    FOOD_TYPE {
        text id PK
        text name
    }
```

## Adjust points

Each one becomes a single named value in the code. A3, A4, A9 and A10 were the budget and urgency adjust points; they were removed with those questions. A11 was the gate, the lowest match confidence a menu item needed before its relatedness question was asked; it was removed when the Jev parser stopped giving match confidence (ADR 0003). Removed numbers are not reused.

| # | What it controls | Starting value |
|---|---|---|
| A1 | Food type list, and the regex keywords for each | 15 food types + ไม่ระบุ; keywords in `FOOD_TYPE_KEYWORDS`, `src/lib/constants.ts` |
| A2 | Thai wording of the noul per food type and its criteria, for the Jev parser's wanted request about the text outside negation: whether the text names a food of that food type. Unwanted food types come from the regex keywords (A1) after the Regex parser; the Jev parser uses A19 and A20 instead | `foodNoul` in `src/lib/constants.ts` |
| A5 | Delivery time formula | prep minutes + 3 min per km |
| A6 | Lowest match confidence that is shown, after the Regex parser | 0.5 |
| A7 | Recommended restaurants shown | 5 |
| A8 | Jev model, for every Jev call. `jev-latest` is an alias that moves on its own, so only the live tests catch a regression | `jev-latest`, `JEV_MODEL` in `src/lib/constants.ts` |
| A12 | Thai wording of the relatedness question and its criteria, with the menu item's name only | `relatednessQuestion` in `src/lib/constants.ts` |
| A13 | The Jev parser chooses a wanted food type when its noul probability is strictly greater than this | 0.5, `MIN_NOUL_PROBABILITY` in `src/lib/constants.ts` |
| A14 | Negation words: each starts a negation scope | ไม่เอา, ไม่ใช่, ไม่อยากกิน, ไม่กิน, ยกเว้น; `NEGATION_WORDS` in `src/lib/constants.ts` |
| A15 | Scope-ending words: each ends a negation scope, matched as a whole word | เอา, อยาก, ขอ, แต่; `SCOPE_ENDING_WORDS` in `src/lib/constants.ts` |
| A16 | Minimum spend, the same for every restaurant | 80 บาท, `MIN_SPEND` in `src/lib/constants.ts` |
| A17 | Thai wording of the goes-with question and its criteria, with the menu item's name only | `goesWithQuestion` in `src/lib/constants.ts` |
| A18 | Top-ups shown on the restaurant page | 3, `MAX_TOP_UPS` in `src/lib/constants.ts` |
| A19 | The unwanted cut: after the Jev parser, a menu item whose unwanted probability is strictly greater than this is hidden, and a top-up candidate over it is in no top-up | 0.5, `MAX_UNWANTED_PROBABILITY` in `src/lib/constants.ts` |
| A20 | Thai wording of the unwanted question and its criteria, with the menu item's name only; the text inside negation is in the state as `unwanted` | `unwantedQuestion` in `src/lib/constants.ts` |
| A21 | The labeller's cut: a review's overall polarity or aspect label whose probability is strictly under this is for a person to label by hand | 0.6, `LABEL_CUT` in `src/lib/constants.ts` |

## Data rules

- The planted test cases sit in the seed data and in a Vitest file, run only by `bun run test`. Live Jev cases are skipped without `TYPESAFE_API_KEY`. The canned Jev response cases stub only Jev's URL and always run; they check the A13 rule on the wanted question, the A19 rule on the unwanted question, the error that names a missing noul or one that is not a number, the nouls and state of the parser request and of the relatedness and unwanted request, and the sort after the Jev parser.
- Planted top-up cases, from the seed as it is, in `src/lib/topUps.test.ts`:

| Basket | Restaurant | Expected top-ups | What it shows |
|---|---|---|---|
| ไก่ทอดหาดใหญ่ (เล็ก) | `near-fried-chicken` | ส้มตำไทย first | goes-with beats the same food |
| ไอศกรีมกะทิ | `shabu-ari` | ชาเขียวเย็น first | overspend counts against a set |
| บัวลอยไข่หวาน | `bua-loy` | น้ำมะพร้าวปั่น first, ทับทิมกรอบ + ลอดช่องสิงคโปร์ second | a top-up of two menu items |
| ส้มตำไทย, with ไก่ทอด unwanted | `near-fried-chicken` | none | unwanted food types leave nothing |
| บัวลอยไข่หวาน, after a Jev search for "ของหวานไม่เอาเครื่องดื่ม" | `bua-loy` | none with น้ำมะพร้าวปั่น | the unwanted question drops the drink that would come first |

- The first three and the last are live cases: they assert those places and the request shape with model `jev-latest`, never probabilities, scores or the version that answers; the last also asserts น้ำมะพร้าวปั่น's unwanted probability is over A19. The fourth needs no Jev and always runs, as do the canned goes-with and unwanted cases and the picker cases.
- The tests need Python and uv: `bun run test` starts the tokenizer server (or reuses a running one) and fails, naming the setup step, when it cannot. Setup: install uv, then run `uv sync` in `intent-search/tokenizer` (uv fetches Python 3.12 and the locked packages; without this step the first start downloads them, and must finish within its 60 s wait). The split and the Regex parser cases use the real tokenizer server, and so do the Jev cases.
- Vitest does not read `.env` for the key (only for `TOKENIZER_PORT`), so to run the live Jev cases export the key in the shell: `TYPESAFE_API_KEY=… bun run test`.

## Known issues

- Known miss: in "ไม่เอาไก่ทอดข้าวผัดก็ได้" the split reads ข้าวผัด as inside the negation scope, since no scope-ending word comes before it, so both parsers reject ข้าวผัด too (Jev parser: unwanted ข้าวผัด .97 in one call on `jev-1.13.0`). On `jev-latest`, unwanted ข้าวมันไก่ for the same query ranged .35 to .52 over 30 runs and was over the A13 cut once. No test asserts either.
- The tokenizer can join a scope-ending word to its neighbour, and then the negation scope never ends: the food asked for after it is rejected too. AttaCut cuts "ไม่เอาไก่ทอดขอพิซซ่า" into ไม่ · เอา · ไก่ · ทอดขอ · พิซซ่า, so ไก่ทอด and เบอร์เกอร์/พิซซ่า are both read as inside the negation scope, and "ไม่เอาบิงซูขอกาแฟ" into ไม่ · เอา · บิงซู · ขอกาแฟ, so ของหวาน and เครื่องดื่ม are. Checked against the tokenizer server; the Jev parser was not measured on these. With a space before ขอ, both split right. No test asserts it.
- With the Regex parser, food type is the finest thing the search rejects: "ขอของหวานแต่ไม่เอาบิงซู" wants ของหวาน and, since บิงซู is a ของหวาน, rejects it too, so every dessert is hidden and nothing is shown. The Jev parser did the same before ADR 0003 (one call on `jev-1.13.0`: wanted ของหวาน .92, unwanted ของหวาน .95); it now asks the unwanted question per menu item name, so "ของหวานไม่เอาบิงซู" hides บิงซูมะม่วง only.
- The unwanted question sees the menu item's name only, so a food whose name does not say what it is depends on what Jev knows of the name. In the probe, menu items with หมูกรอบ scored .54 to .63 for "ของทอด", close to the A19 cut. Adding food type labels to the question moved few answers and cost about 1.3k more input tokens, so they are left out. Tags on menu items, such as ทอด or เผ็ด, given to the question beside the name, are a possible way past this.
- Rejecting by name, "ไม่ใช่พิซซ่า" no longer hides burgers after the Jev parser: เบอร์เกอร์/พิซซ่า is one food type, but a burger's name is not a pizza. The Regex parser still hides both.
- Known miss: the unwanted question fails when the text inside negation names several foods with no space between them. For "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" the text inside negation is "เครื่องดื่มไก่ทอดพิซซ่า", and in two calls on `jev-latest` (2026-12-02) every ไก่ทอด name scored .08 to .17, the pizzas .21 to .28 and the drinks .03 to .07, so none is hidden and the live case fails. Sent as "เครื่องดื่ม ไก่ทอด พิซซ่า", one call gave ไก่ทอด 2 ชิ้น .94, the pizza .95, โคล่า .71, ชาเย็น .75 and ไก่ป๊อป .53, with the other foods .05 or less. Joining the tokenizer's words inside negation with spaces was tried and undone: AttaCut cuts finer than that, "เครื่อง ดื่ม ไก่ ทอด พิซซ่า", and one call with that text gave the pizzas .39 to .46, ไก่ทอด names .11 to .23 and drinks .09 to .25, so the case still failed. The text inside negation is sent as typed, and the live case is marked as an expected failure. A tokenizer that keeps เครื่องดื่ม and ไก่ทอด whole is future work. "พิซซ่ากับข้าวมันไก่" splits right without spaces.
- With the Regex parser, food type is still the finest thing the search understands; after the Jev parser, relatedness breaks the tie (chart 5). In "เครื่องดื่มซ่าๆ" the Regex parser's type answer is เครื่องดื่ม, so all 17 drink menu items get the same match confidence, and the cheapest-first tie-break puts น้ำเก๊กฮวย (20 บาท) above โคล่า (25 บาท). Words that describe a menu item within its food type, such as ซ่า, change nothing. The regex parser also misses the misspelling "เครื่องดิ่ม": it answers ไม่ระบุ and shows all 95 menu items in the same order.
- One relatedness question used about 130 input tokens on `jev-1.13.0` (12 cost 1,563), so one call holds roughly 490 unique menu item names under Jev's 64k token cap. With text inside negation each name also gets an unwanted question: 85 names cost 26,179 input tokens on `jev-latest`, about 310 per name, so roughly 200 unique names fit. All 95 seed menu items fit, but a real catalog needs candidate retrieval first; no cap, batching or caching is built.
- The unwanted nouls per food type in the next bullets and the `jev-latest` table were removed by ADR 0003; their figures stay as the record of how they behaved.
- The nouls (A2) put a little probability on food types the text does not name. Only a noul over the A13 cut (0.5) chooses a food type. The ranges below are over 5 runs of the live suite on `jev-1.13.0`, each noul asked about its own part of the split (the quoted text), 15 nouls per request.
- Wanted nouls, chosen (`jev-1.13.0`): ไก่ทอด .98 to .99 for "ไก่ทอด", .97 to .98 for "ไก่ทอดไม่รีบ" and .98 to .99 for "ไก่ทอดราคาไม่แพง"; ไก่ทอด .97 to .98 and ข้าวมันไก่ .55 to .59 for "ข้าวไก่ทอด"; เครื่องดื่ม .96 to .97 for "เครื่องดื่มซ่าๆ" and .95 to .96 for "เครื่องดื่มที่ไม่ซ่า"; ข้าวผัด .98 for "เอาข้าวผัด"; ของหวาน .97 for "ของหวาน".
- Wanted nouls, highest not chosen (`jev-1.13.0`): ข้าวมันไก่ .18 to .21 for "ไก่ทอด", .16 to .22 for "ไก่ทอดไม่รีบ" and .08 to .13 for "ไก่ทอดราคาไม่แพง"; ข้าวขาหมู .10 to .15 for "ข้าวไก่ทอด"; every food type .07 or less for "อะไรก็ได้ที่" and "ข้าวอะไรก็ได้ที่"; .05 or less for the other wanted parts.
- Unwanted nouls, chosen (`jev-1.13.0`): ไก่ทอด .98 to .99 for "ไก่ทอด"; ข้าวมันไก่ .97 and เบอร์เกอร์/พิซซ่า .93 for "พิซซ่ากับข้าวมันไก่"; ไก่ทอด .92 to .93, เบอร์เกอร์/พิซซ่า .87 to .89 and เครื่องดื่ม .89 to .92 for "เครื่องดื่มไก่ทอดพิซซ่า"; เครื่องดื่ม .97 for "เครื่องดื่ม"; ของหวาน .97 for "ของหวาน".
- Unwanted nouls, highest not chosen (`jev-1.13.0`): ไก่ทอด .27 to .39 for "พิซซ่ากับข้าวมันไก่"; ข้าวมันไก่ .17 to .24 for "ไก่ทอด"; every food type .04 or less for the other unwanted parts.
- The closest to the cut on `jev-1.13.0`: ข้าวมันไก่ .55 on the chosen side ("ข้าวไก่ทอด") and ไก่ทอด .39 on the other ("พิซซ่ากับข้าวมันไก่"). Food types whose names share words still lean on each other; other pairs of similar names are not covered by a planted case.
- Wordings that failed the live cases, measured while tuning A2 (single calls on `jev-1.13.0` unless said): asking whether the text names a food "in the food type" left a part that is only the type's own name unchosen (ของหวาน .11, เครื่องดื่ม .12); asking whether it mentions a food in the type, or the type, left ข้าวมันไก่ at .50 to .56 over six calls for "ข้าวไก่ทอด", and the cut is strictly over .5.
- Ranges on `jev-latest`, over 5 runs on 2026-12-01, when it answered as `jev-1.14.0`. This table, the relatedness bullet below it and the ข้าวมันไก่ range in the first known miss are the only figures re-measured, all on that date and version; every `jev-1.13.0` figure in this file is from before the model moved. The goes-with figures further down were measured on that date and version too.

| Noul | `jev-latest` |
|---|---|
| Lowest chosen on a planted case: ข้าวมันไก่ for "ข้าวไก่ทอด" | .60 to .64 |
| Highest not chosen, unwanted: ไก่ทอด for "พิซซ่ากับข้าวมันไก่" | .23 to .30 |
| Highest not chosen, wanted: ข้าวขาหมู for "ข้าวไก่ทอด" | .19 to .25 |
| Unwanted ไก่ทอด, เบอร์เกอร์/พิซซ่า, เครื่องดื่ม for "เครื่องดื่มไก่ทอดพิซซ่า" | .92 to .98 |
| Every food type for "อะไรก็ได้ที่" and "ข้าวอะไรก็ได้ที่" | .10 or less |

- Relatedness on `jev-latest`, over 12 drink names and 5 runs: "เครื่องดื่มซ่าๆ" gives the 3 fizzy drinks .86 to .93 and the other 9 .09 to .22; "เครื่องดื่มที่ไม่ซ่า" gives the other 9 .78 to .90 and the fizzy 3 .17 to .30.
- Goes-with calls (chart 6), measured on 2026-12-01, when `jev-latest` answered as `jev-1.14.0`: 1,190 to 1,837 input tokens and about 270 to 330 ms per request, at most about $0.00008. A restaurant visit costs one call plus one per basket change. Spread across 5 runs: at most .05.
- 36 of the 95 seed menu items cost 80 บาท or more, so many restaurant pages open at the minimum spend.
- ไก่ทอดกับข้าวสวย scores .64 beside ไก่ทอดหาดใหญ่ (เล็ก). "เสิร์ฟพร้อมข้าว" in the `false` criterion was written for this case, and no other basket tests it.
- No cut at 0.5 separates good from bad goes-with probabilities: น้ำตกหมู (.40) is below ข้าวไก่ทอดกระเทียม (.51).
- Jev judges each menu item against the basket only, not against the others in a set, so a top-up can hold clashing menu items. Of 163 top-ups shown for 59 one-item baskets, 4 paired menu items of the same food type, all ranked second.
- The first top-up changed between runs in 8 of those 59 baskets, none of them a planted case.
- Goes-with wordings (A17) that failed:
  - `เมนู "X" เข้ากันกับอาหารใน basket ไหม` was read as similarity: other sizes and the double burger ranked high (`jev-1.13.0`).
  - `คนไทยนิยมกินเมนู "X" คู่กับ...ไหม` gave low, bunched probabilities (`jev-1.13.0`).
  - Criteria saying only `ซ้ำกับของที่มีอยู่` ranked ไก่ทอดกับข้าวสวย above ส้มตำไทย (`jev-1.13.0` and `jev-1.14.0`).
  - "Different kind" said in the question instead of the criteria was weaker on ชาบู and บัวลอย.
  - Food types in `state` put น้ำตกหมู below ส้มตำปูปลาร้า.
  - The query in `state` steers the answer: ส้มตำไทย went from .78 to .53 with "อยากกินของหวานเย็นๆ".
