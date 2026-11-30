# Intent search pipeline

How a query such as "อะไรก็ได้ที่ไม่ใช่ไก่ทอด", with the page's filters, becomes ranked menu items and recommended restaurants. Terms follow [GLOSSARY.md](./GLOSSARY.md). Yellow boxes marked `A1`, `A2`, ... are adjust points: values you can tune without changing the design. They are listed in the table at the end.

## 1. One search, end to end

```mermaid
flowchart TD
    U["User types a query, presses Enter<br/>a parser switch or filter click re-runs it"] --> W["Tokenizer server<br/>AttaCut splits the query into words"]
    W -->|"error, or no answer in 10 s"| E["The page shows an error<br/>naming the tokenizer's address"]
    W --> SP["A14 A15 Split at negation words<br/>text outside every negation scope · text inside them<br/>both shown above the question cards"]
    SP --> T{"Parser toggle"}
    T -->|Regex| R["Regex parser<br/>see chart 3"]
    T -->|Jev| J["Jev parser<br/>see chart 2"]
    R --> A["Answers for type and unwanted<br/>a probability for every option"]
    J --> A
    A --> S
    DB[("intent.db")] --> S["Match every menu item<br/>see chart 4"]
    S --> F{"A6 Match confidence ≥ 0.5?"}
    F -->|no| H["Hidden"]
    F -->|yes| L{"Filters, buttons on the page<br/>price ≤ ราคาไม่เกิน: ไม่จำกัด · 50 · 100 · 200 บาท<br/>delivery time ≤ ส่งภายใน: ไม่จำกัด · 15 · 20 · 30 นาที"}
    L -->|no| H
    L -->|"yes, Regex parser"| M["Menu item cards<br/>highest confidence first, then cheapest, then fastest"]
    L -->|"yes, Jev parser"| G{"A11 Gate<br/>match confidence ≥ 0.8?"}
    G -->|no| H
    G -->|yes| RQ["A12 Second Jev call: relatedness, once per search<br/>skipped when no menu item passes<br/>see chart 5"]
    RQ --> MJ["Menu item cards<br/>relatedness first, then confidence, then cheapest, then fastest"]
    M --> RR["A7 Recommended restaurants, top 5<br/>best menu item = its first menu item card<br/>Regex parser: ranked by that menu item's confidence, ties by fastest delivery<br/>Jev parser: in the order of those menu item cards,<br/>so the first one sells the first menu item"]
    MJ --> RR
    A --> P["Question cards: every chosen food type, and P per option<br/>raw request / response panel, with the relatedness call after the Jev parser"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class SP,F,G,RQ,RR adjust
```

The split happens before either parser reads food types. A negation scope starts at a negation word (A14) and ends at the next scope-ending word (A15) or at the end of the query. Words match whole, so the ขอ at the start of ของหวาน ends nothing; a negation word may be one or several of the tokenizer's words (ไม่ · ใช่). Several stretches on one side are joined with a space. The Regex parser reads the two parts (chart 3); the Jev parser still asks about the whole query (chart 2). Why: [docs/adr/0002-negation-scope-split.md](./docs/adr/0002-negation-scope-split.md).

## 2. Jev parser

The first Jev call of a search; chart 5 is the second. Questions and criteria are in Thai. Question keys stay English, and the page shows Thai labels. Each of the two questions is one yes/no question (noul) per food type, 30 in all, keyed `type_<food type key>` and `unwanted_<food type key>`; each names its food type's Thai label, since keys are not sent to the model. Why: [docs/adr/0001-one-noul-per-food-type.md](./docs/adr/0001-one-noul-per-food-type.md).

```mermaid
flowchart LR
    Q["Query"] --> REQ["A8 One Jev request<br/>model jev-1.13.0<br/>state = { query }"]
    REQ --> T1["A1 A2 wanted · 15 nouls<br/>one per food type"]
    REQ --> T4["A1 A2 unwanted · 15 nouls<br/>one per food type"]
    T1 --> C1{"A13 noul probability > 0.5?"}
    C1 --> O1["Type answer<br/>chosen = every food type over the cut, or ไม่ระบุ when none is<br/>P per food type = its noul probability<br/>P(ไม่ระบุ) = 1 when chosen, else 0"]
    T4 --> C4{"A13 noul probability > 0.5?"}
    C4 --> O4["Unwanted answer<br/>chosen = every food type over the cut, or ไม่มี when none is<br/>P per food type = its noul probability<br/>P(ไม่มี) = 1 when chosen, else 0"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class REQ,T1,T4,C1,C4 adjust
```

## 3. Regex parser

Gives the same two answers, with 100% on the options it found, so chart 4 matches both parsers the same way. It reads negation through the split (chart 1): keywords outside every negation scope are wanted food types, keywords inside one are unwanted, so "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" rejects ไก่ทอด.

```mermaid
flowchart LR
    O["Text outside negation"] --> K1["A1 Food type keywords<br/>every keyword found counts"]
    I["Text inside negation"] --> K2["A1 The same keywords"]
    K1 -->|none found| NA["type = ไม่ระบุ"]
    K1 -->|found| FT["type = the set found"]
    K2 -->|none found| NO["unwanted = ไม่มี"]
    K2 -->|found| UT["unwanted = the set found"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class K1,K2 adjust
```

## 4. Match confidence of one menu item

```mermaid
flowchart TD
    I["Menu item<br/>price, food types,<br/>its restaurant's position and prep minutes"]
    I --> D["A5 Delivery time<br/>prep minutes + 3 min per km to user location<br/>shown on the card, checked by the ส่งภายใน filter"]
    I --> TF["Type factor<br/>1 if it has a chosen wanted food type, or ไม่ระบุ is chosen, else 0<br/>Jev: chosen = noul over the A13 cut<br/>Regex: chosen = keyword found"]
    I --> EF["Exclusion factor<br/>0 if it has a chosen unwanted food type, else 1<br/>Jev: chosen = noul over the A13 cut<br/>Regex: chosen = keyword found in a negation scope"]
    TF --> X["Match confidence = type × exclusion<br/>the card shows both factors"]
    EF --> X

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class D adjust
```

Worked example, "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า". The unwanted noul probabilities are ranges over 5 runs: ไก่ทอด .61 to .68, เบอร์เกอร์/พิซซ่า .82 to .86, เครื่องดื่ม .71 to .74, so all three are chosen. The next highest, ข้าวมันไก่ at .14 to .17, is not. No wanted noul is over .07, so ไม่ระบุ is chosen and every type factor is 1:

| Menu item | Unwanted noul of its food types | Type | Exclusion | Match confidence | Shown |
|---|---|---|---|---|---|
| ไก่ทอด | .61 to .68 | 1 | 0 | 0 | no |
| ข้าวมันไก่ทอด (ข้าวมันไก่ + ไก่ทอด) | .14 to .17 and .61 to .68: one is over the cut | 1 | 0 | 0 | no |
| พิซซ่า | .82 to .86 | 1 | 0 | 0 | no |
| ก๋วยเตี๋ยว | .05 | 1 | 1 | 1 | yes |

## 5. Relatedness and the sort after the Jev parser

The second Jev call. It asks only about the menu items that pass the filters and the gate, one question per unique name, so the four น้ำเก๊กฮวย share one answer. The question shows the name only: no food types, restaurant, price or delivery time. Relatedness hides nothing and does not change match confidence.

```mermaid
flowchart TD
    K["Menu items that pass the filters and the A11 gate"] --> N["Unique names<br/>keys m0, m1, … mapped back to names"]
    N --> REQ["A8 One Jev request<br/>model jev-1.13.0<br/>state = { query }"]
    REQ --> QS["A12 One noul per name<br/>เมนู #quot;name#quot; กับคำค้นหาเกี่ยวข้องกันไหม<br/>yes = เกี่ยวข้องกันมากที่สุด · no = ไม่เกี่ยวข้องกันเลย"]
    QS --> R["Relatedness = P(yes) of its name<br/>a missing answer makes the search throw"]
    R --> SORT["Sort: relatedness highest first<br/>then match confidence highest first<br/>then cheapest, then fastest"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class REQ,QS adjust
```

For "เครื่องดื่มซ่าๆ" one call gave โคล่า and น้ำมะนาวโซดา .92, น้ำแดงโซดา .86, and the other nine drink names .08 to .22, so the fizzy drinks come first although all 17 drinks have the same match confidence.

## 6. Where each step runs

The regex parser skips both Jev calls. The Jev key never leaves the dev server. The tokenizer server is a small Python server (`tokenizer/`) on 127.0.0.1 only, port `TOKENIZER_PORT` in `.env` (default 8765). The dev server and the test run start it and wait up to 60 s for `/health`, or reuse one whose `/health` already answers; one they started exits when they do.

```mermaid
sequenceDiagram
    participant B as Browser (React)
    participant S as Vite dev server middleware
    participant W as Tokenizer server (Python, AttaCut)
    participant D as SQLite intent.db
    participant J as Jev API
    B->>S: GET /api/search?q=...&parser=jev&maxPrice=...&maxMinutes=...
    S->>W: POST /tokenize { text }
    W-->>S: { words }
    S->>S: split at negation words
    S->>J: POST /v1/systemone, Bearer key from .env
    J-->>S: answers with probabilities
    S->>D: load restaurants, menu items, food types
    D-->>S: rows
    S->>S: match, keep ≥ 0.5 and within the filters, keep ≥ the 0.8 gate
    S->>J: POST /v1/systemone, one relatedness question per unique name (skipped when none pass the gate)
    J-->>S: P(yes) per name
    S->>S: sort by relatedness, then confidence, then price, then delivery time
    S-->>B: split, answers, menu items, recommended restaurants, raw and relatednessRaw request and response
```

## 7. Data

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

Each one becomes a single named value in the code. A3, A4, A9 and A10 were the budget and urgency adjust points; they were removed with those questions, and their numbers are not reused.

| # | What it controls | Starting value |
|---|---|---|
| A1 | Food type list, and the regex keywords for each | 15 food types + ไม่ระบุ; keywords in `FOOD_TYPE_KEYWORDS`, `src/constants.js` |
| A2 | Thai wording of the wanted noul and the unwanted noul (one of each per food type), and their criteria | `wantedNoul` and `unwantedNoul` in `src/constants.js` |
| A5 | Delivery time formula | prep minutes + 3 min per km |
| A6 | Lowest match confidence that is shown | 0.5 |
| A7 | Recommended restaurants shown | 5 |
| A8 | Jev model version, for both Jev calls | `jev-1.13.0` |
| A11 | The gate: after the Jev parser, the lowest match confidence a menu item needs before its relatedness question is asked; below it the menu item is hidden. While match confidence is 0 or 1 it hides nothing beyond A6 | 0.8, `RELATEDNESS_GATE` in `src/constants.js` |
| A12 | Thai wording of the relatedness question and its criteria, with the menu item's name only | `relatednessQuestion` in `src/constants.js` |
| A13 | The Jev parser chooses a food type, wanted or unwanted, when its noul probability is strictly greater than this | 0.5, `MIN_NOUL_PROBABILITY` in `src/constants.js` |
| A14 | Negation words: each starts a negation scope | ไม่เอา, ไม่ใช่, ไม่อยากกิน, ไม่กิน, ยกเว้น; `NEGATION_WORDS` in `src/constants.js` |
| A15 | Scope-ending words: each ends a negation scope, matched as a whole word | เอา, อยาก, ขอ, แต่; `SCOPE_ENDING_WORDS` in `src/constants.js` |

## Data rules

- The planted test cases sit in the seed data and in a Vitest file, run only by `bun run test`. Live Jev cases are skipped without `TYPESAFE_API_KEY`. The canned Jev response cases stub only Jev's URL and always run; they check the A13 rule on both questions, the error that names a missing noul or one that is not a number, and the noul keys of the request.
- The tests need Python and uv: `bun run test` starts the tokenizer server (or reuses a running one) and fails, naming the setup step, when it cannot. Setup: install uv, then run `uv sync` in `intent-search/tokenizer` (uv fetches Python 3.12 and the locked packages; without this step the first start downloads them, and must finish within its 60 s wait). The split and the Regex parser cases use the real tokenizer server, and so do the Jev cases.
- Vitest does not read `.env` for the key (only for `TOKENIZER_PORT`), so to run the live Jev cases export the key in the shell: `TYPESAFE_API_KEY=… bun run test`.

## Known issues

- Known miss: in "ไม่เอาไก่ทอดข้าวผัดก็ได้" the split reads ข้าวผัด as inside the negation scope, since no scope-ending word comes before it, so the Regex parser rejects ข้าวผัด too. Today's Jev parser, which reads the whole query, also misses it (unwanted ข้าวผัด .60 in one call). No test asserts it.
- Food type is the finest thing the search filters on: "ขอของหวานแต่ไม่เอาบิงซู" wants ของหวาน and, since บิงซู is a ของหวาน, rejects it too, so with the Regex parser every dessert is hidden and nothing is shown.
- With the Regex parser, food type is still the finest thing the search understands; after the Jev parser, relatedness breaks the tie (chart 5). In "เครื่องดื่มซ่าๆ" the Regex parser's type answer is เครื่องดื่ม, so all 17 drink menu items get the same match confidence, and the cheapest-first tie-break puts น้ำเก๊กฮวย (20 บาท) above โคล่า (25 บาท). Words that describe a menu item within its food type, such as ซ่า, change nothing. The regex parser also misses the misspelling "เครื่องดิ่ม": it answers ไม่ระบุ and shows all 95 menu items in the same order.
- One relatedness question used about 130 input tokens (12 cost 1,563), so one call holds roughly 490 unique menu item names under Jev's 64k token cap. All 95 seed menu items fit, but a real catalog needs candidate retrieval first.
- The nouls (A2) put a little probability on food types the query does not name. Only a noul over the A13 cut (0.5) chooses a food type. The ranges below are over 5 runs of the live suite on `jev-1.13.0`, with all 30 nouls in the request.
- Wanted nouls, chosen: ไก่ทอด .87 to .90 for "ไก่ทอด", .93 to .94 for "ไก่ทอดไม่รีบ" and .94 to .96 for "ไก่ทอดราคาไม่แพง"; ไก่ทอด .89 to .92 and ข้าวมันไก่ .64 to .72 for "ข้าวไก่ทอด"; เครื่องดื่ม .83 to .85 for "เครื่องดื่มซ่าๆ" and .69 to .75 for "เครื่องดื่มที่ไม่ซ่า"; ข้าวผัด .93 to .95 for "ไม่เอาไก่ทอด เอาข้าวผัด".
- Wanted nouls, highest not chosen: ข้าวมันไก่ .14 to .17 for "ไก่ทอด", .26 to .31 for "ไก่ทอดไม่รีบ" and .08 to .13 for "ไม่เอาไก่ทอด เอาข้าวผัด"; ข้าวผัด .20 to .25 for "ข้าวไก่ทอด"; every food type under .10 for the other live planted queries.
- Unwanted nouls, not chosen: ไก่ทอด .04 for "ไก่ทอด", .07 to .08 for "ไก่ทอดไม่รีบ" and .03 for "ไก่ทอดราคาไม่แพง"; every food type .05 or less for "ข้าวไก่ทอด" and .04 or less for "เครื่องดื่มซ่าๆ"; เครื่องดื่ม .13 to .15 for "เครื่องดื่มที่ไม่ซ่า"; ข้าวมันไก่ .14 to .17 for "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" and .33 to .38 for "ไม่เอาไก่ทอด เอาข้าวผัด"; ไก่ทอด .13 to .19 for "อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่"; highest ข้าวมันไก่ .14 to .17 for "…เครื่องดื่มไก่ทอดพิซซ่า".
- Unwanted nouls, chosen: ไก่ทอด .95 to .96 for "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" and .96 for "ไม่เอาไก่ทอด เอาข้าวผัด"; ข้าวมันไก่ .91 to .93 and เบอร์เกอร์/พิซซ่า .93 to .94 for "…พิซซ่ากับข้าวมันไก่"; ไก่ทอด .61 to .68, เบอร์เกอร์/พิซซ่า .82 to .86 and เครื่องดื่ม .71 to .74 for "…เครื่องดื่มไก่ทอดพิซซ่า".
- The closest to the cut: unwanted ไก่ทอด .61 and wanted ข้าวมันไก่ .64 on the chosen side, unwanted ข้าวมันไก่ .38 and wanted ข้าวมันไก่ .31 on the other.
- Food types whose names share words leak into each other. Without the A2 whole-name sentence and its two ข้าวมันไก่ examples, unwanted ข้าวมันไก่ was .94 for "ไม่เอาไก่ทอด เอาข้าวผัด" and .52 for "อะไรก็ได้ที่ไม่ใช่ไก่ทอด". Other pairs of similar names are not covered by a planted case.
