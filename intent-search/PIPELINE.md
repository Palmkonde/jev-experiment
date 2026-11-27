# Intent search pipeline

How a query such as "อะไรก็ได้ที่ไม่ใช่ไก่ทอด", with the page's filters, becomes ranked menu items and recommended restaurants. Terms follow [GLOSSARY.md](./GLOSSARY.md). Yellow boxes marked `A1`, `A2`, ... are adjust points: values you can tune without changing the design. They are listed in the table at the end.

## 1. One search, end to end

```mermaid
flowchart TD
    U["User types a query, presses Enter<br/>a parser switch or filter click re-runs it"] --> T{"Parser toggle"}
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
    L -->|"yes, Regex parser"| M["Menu item cards<br/>highest confidence first, then cheapest"]
    L -->|"yes, Jev parser"| G{"A11 Gate<br/>match confidence ≥ 0.8?"}
    G -->|no| H
    G -->|yes| RQ["A12 Second Jev call: relatedness, once per search<br/>skipped when no menu item passes<br/>see chart 5"]
    RQ --> MJ["Menu item cards<br/>relatedness first, then confidence, then cheapest"]
    M --> RR["A7 Recommended restaurants<br/>best menu item = its first menu item card<br/>Regex parser: ranked by that menu item's confidence<br/>Jev parser: ranked by that menu item's relatedness<br/>top 5, ties by fastest delivery"]
    MJ --> RR
    A --> P["Question cards: answer, confidence, P per option<br/>raw request / response panel, with the relatedness call after the Jev parser"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class F,G,RQ,RR adjust
```

## 2. Jev parser

The first Jev call of a search; chart 5 is the second. Questions and criteria are in Thai. Choice keys stay English, and the page shows Thai labels.

```mermaid
flowchart LR
    Q["Query"] --> REQ["A8 One Jev request<br/>model jev-1.13.0<br/>state = { query }"]
    REQ --> T1["A1 A2 type · choice<br/>15 food types + ไม่ระบุ"]
    REQ --> T4["A1 A2 unwanted · choice<br/>15 food types + ไม่มี"]
    T1 --> OUT["Probability for every option<br/>question confidence = probability of the pick"]
    T4 --> OUT

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class REQ,T1,T4 adjust
```

## 3. Regex parser

Gives the same two answers, with 100% on the options it found, so chart 4 matches both parsers the same way. It reads no negation words, so in "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" it reads ไก่ทอด as wanted.

```mermaid
flowchart LR
    Q["Query"] --> K1["A1 Food type keywords<br/>every keyword found counts"]
    Q --> NO["unwanted = ไม่มี, always"]
    K1 -->|none found| NA["type = ไม่ระบุ"]
    K1 -->|found| FT["type = the set found"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class K1 adjust
```

## 4. Match confidence of one menu item

```mermaid
flowchart TD
    I["Menu item<br/>price, food types,<br/>its restaurant's position and prep minutes"]
    I --> D["A5 Delivery time<br/>prep minutes + 3 min per km to user location<br/>shown on the card, checked by the ส่งภายใน filter"]
    I --> TF["Type factor<br/>Jev: P(any of its food types) + P(ไม่ระบุ)<br/>Regex: 1 if a found type matches, or none found, else 0"]
    I --> EF["Exclusion factor<br/>1 − the largest unwanted share of its food types<br/>unwanted share of t = (1 − P(ไม่มี)) × P(t) / top, or 0 when top is 0<br/>top = the highest P over the 15 food types<br/>Regex: always 1"]
    TF --> X["Match confidence = type × exclusion<br/>the card shows both factors"]
    EF --> X

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class D adjust
```

Worked example for the exclusion factor, "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" (prototype numbers). A `choice` spreads one probability, so Jev splits it: unwanted ไก่ทอด .39, เครื่องดื่ม .36, เบอร์เกอร์/พิซซ่า .20, ไม่มี .02, so top = .39. Type ไม่ระบุ .97:

| Menu item | Unwanted share | Exclusion | Match confidence | Shown |
|---|---|---|---|---|
| ไก่ทอด | .98 × .39 / .39 = .98 | 0.02 | 0.02 | no |
| ข้าวมันไก่ทอด (ข้าวมันไก่ + ไก่ทอด) | the larger, .98 | 0.02 | 0.02 | no |
| พิซซ่า | .98 × .20 / .39 = .50 | 0.50 | 0.48 | no, by 0.02 |
| ก๋วยเตี๋ยว | 0 | 1.00 | 0.97 | yes |

Jev's split moves between calls, so the พิซซ่า row lands on either side of the cut. After the Jev parser the A11 gate (0.8) hides it anyway: over 8 calls it scored 0.35 to 0.60. The gate fixed the live test for this query, which used to fail about 2 runs in 5: it passed 13 of 13 runs.

## 5. Relatedness and the sort after the Jev parser

The second Jev call. It asks only about the menu items that pass the filters and the gate, one question per unique name, so the four น้ำเก๊กฮวย share one answer. The question shows the name only: no food types, restaurant, price or delivery time. Relatedness hides nothing and does not change match confidence.

```mermaid
flowchart TD
    K["Menu items that pass the filters and the A11 gate"] --> N["Unique names<br/>keys m0, m1, … mapped back to names"]
    N --> REQ["A8 One Jev request<br/>model jev-1.13.0<br/>state = { query }"]
    REQ --> QS["A12 One noul per name<br/>เมนู #quot;name#quot; กับคำค้นหาเกี่ยวข้องกันไหม<br/>yes = เกี่ยวข้องกันมากที่สุด · no = ไม่เกี่ยวข้องกันเลย"]
    QS --> R["Relatedness = P(yes) of its name<br/>a missing answer makes the search throw"]
    R --> SORT["Sort: relatedness highest first<br/>then match confidence highest first<br/>then cheapest"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class REQ,QS adjust
```

For "เครื่องดื่มซ่าๆ" one call gave โคล่า and น้ำมะนาวโซดา .92, น้ำแดงโซดา .86, and the other nine drink names .08 to .22, so the fizzy drinks come first although all 17 drinks have the same match confidence.

## 6. Where each step runs

The regex parser skips both Jev calls. The Jev key never leaves the dev server.

```mermaid
sequenceDiagram
    participant B as Browser (React)
    participant S as Vite dev server middleware
    participant D as SQLite intent.db
    participant J as Jev API
    B->>S: GET /api/search?q=...&parser=jev&maxPrice=...&maxMinutes=...
    S->>J: POST /v1/systemone, Bearer key from .env
    J-->>S: answers with probabilities
    S->>D: load restaurants, menu items, food types
    D-->>S: rows
    S->>S: match, keep ≥ 0.5 and within the filters, keep ≥ the 0.8 gate
    S->>J: POST /v1/systemone, one relatedness question per unique name (skipped when none pass the gate)
    J-->>S: P(yes) per name
    S->>S: sort by relatedness, then confidence, then price
    S-->>B: answers, menu items, recommended restaurants, raw and relatednessRaw request and response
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
| A2 | Thai wording of the two Jev questions (type, unwanted) and their criteria | `JEV_QUESTIONS` in `src/constants.js` |
| A5 | Delivery time formula | prep minutes + 3 min per km |
| A6 | Lowest match confidence that is shown | 0.5 |
| A7 | Recommended restaurants shown | 5 |
| A8 | Jev model version, for both Jev calls | `jev-1.13.0` |
| A11 | The gate: after the Jev parser, the lowest match confidence a menu item needs before its relatedness question is asked; below it the menu item is hidden | 0.8, `RELATEDNESS_GATE` in `src/constants.js` |
| A12 | Thai wording of the relatedness question and its criteria, with the menu item's name only | `relatednessQuestion` in `src/constants.js` |

## Data rules

- The planted test cases sit in the seed data and in a Vitest file, run only by `npm test`. Jev cases are skipped without `TYPESAFE_API_KEY`.
- Vitest does not read `.env`, so to run the live Jev cases export the key in the shell: `TYPESAFE_API_KEY=… npm test`.

## Known issues

- With the Regex parser, food type is still the finest thing the search understands; after the Jev parser, relatedness breaks the tie (chart 5). In "เครื่องดื่มซ่าๆ" the Regex parser's type answer is เครื่องดื่ม, so all 17 drink menu items get the same match confidence, and the cheapest-first tie-break puts น้ำเก๊กฮวย (20 บาท) above โคล่า (25 บาท). Words that describe a menu item within its food type, such as ซ่า, change nothing. The regex parser also misses the misspelling "เครื่องดิ่ม": it answers ไม่ระบุ and shows all 95 menu items in the same order.
- One relatedness question used about 130 input tokens (12 cost 1,563), so one call holds roughly 490 unique menu item names under Jev's 64k token cap. All 95 seed menu items fit, but a real catalog needs candidate retrieval first.
- The gate hides the menu items of the one food type a query names. When a query names one food type and no unwanted one, the unwanted question still puts some probability on that food type: ไก่ทอด .27 to .29 for "ไก่ทอด", ไก่ทอด .16 to .18 for "ไก่ทอดไม่รีบ", เครื่องดื่ม .17 to .21 for "เครื่องดื่มซ่าๆ". Their match confidence is then about P(ไม่มี): .71 to .73, .82 to .84 and .78 to .83, against the 0.8 gate. So "ไก่ทอด" shows no menu items after the Jev parser, and the other two land on either side of the gate between calls. A lower gate has no safe value: the เบอร์เกอร์/พิซซ่า menu items it must hide in "…ไก่ทอดพิซซ่า" scored up to .60. The live tests are kept as they are.
- The unwanted question reads the ไม่ in "เครื่องดื่มที่ไม่ซ่า" as unwanted เครื่องดื่ม (.80 to .81), so every drink is hidden before the gate and the relatedness question never sees them. A fix needs an A2 change. The live test is kept as it is.