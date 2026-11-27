# Intent search pipeline

How a query such as "อยากกินไก่ทอดเร็วๆ ราคาไม่แพง" becomes ranked menu items and recommended restaurants. Terms follow [GLOSSARY.md](./GLOSSARY.md). Yellow boxes marked `A1`, `A2`, ... are adjust points: values you can tune without changing the design. They are listed in the table at the end.

## 1. One search, end to end

```mermaid
flowchart TD
    U["User types a query, presses Enter"] --> T{"Parser toggle"}
    T -->|Regex| R["Regex parser<br/>see chart 3"]
    T -->|Jev| J["Jev parser<br/>see chart 2"]
    R --> A["Answers for type, unwanted, budget, urgency<br/>a probability for every option"]
    J --> A
    A --> N{"A9 Price number<br/>in the query?"}
    N -->|yes| C["Budget = hard cap, price ≤ N"]
    N -->|no| K["Budget = level probabilities"]
    C --> S
    K --> S
    DB[("intent.db")] --> S["Match every menu item<br/>see chart 4"]
    S --> F{"A6 Match confidence ≥ 0.5?"}
    F -->|no| H["Hidden"]
    F -->|yes| M["Menu item cards<br/>highest confidence first, then cheapest"]
    M --> RR["A7 Recommended restaurants<br/>confidence = its best menu item<br/>top 5, ties by fastest delivery"]
    A --> P["Question cards: answer, confidence, P per option<br/>raw request / response panel"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class N,F,RR adjust
```

## 2. Jev parser

One call per search. Questions and criteria are in Thai. Choice keys stay English, and the page shows Thai labels.

```mermaid
flowchart LR
    Q["Query"] --> REQ["A8 One Jev request<br/>model jev-1.13.0<br/>state = { query }"]
    REQ --> T1["A1 A2 type · choice<br/>15 food types + ไม่ระบุ"]
    REQ --> T4["A1 A2 unwanted · choice<br/>15 food types + ไม่มี"]
    REQ --> T2["A2 budget · score<br/>ไม่ได้ระบุ · ปกติ · ประหยัด · ถูกมาก"]
    REQ --> T3["A2 urgency · score<br/>ไม่ได้ระบุ · ปกติ · รีบ · ด่วนมาก"]
    T1 --> OUT["Probability for every option<br/>question confidence = probability of the pick"]
    T4 --> OUT
    T2 --> OUT
    T3 --> OUT

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class REQ,T1,T4,T2,T3 adjust
```

## 3. Regex parser

Gives the same four answers, with 100% on the options it found, so chart 4 matches both parsers the same way. It reads no negation words, so in "อะไรก็ได้ที่ไม่ใช่ไก่ทอด" it reads ไก่ทอด as wanted.

```mermaid
flowchart LR
    Q["Query"] --> K1["A1 Food type keywords<br/>every keyword found counts"]
    Q --> K2["A10 Urgency words"]
    Q --> K3["A10 Budget words"]
    Q --> NO["unwanted = ไม่มี, always"]
    K1 -->|none found| NA["type = ไม่ระบุ"]
    K1 -->|found| FT["type = the set found"]
    K2 --> UL["One urgency level<br/>none found = ไม่ได้ระบุ"]
    K3 --> BL["One budget level<br/>none found = ไม่ได้ระบุ"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class K1,K2,K3 adjust
```

## 4. Match confidence of one menu item

```mermaid
flowchart TD
    I["Menu item<br/>price, food types,<br/>its restaurant's position and prep minutes"]
    I --> D["A5 Delivery time<br/>prep minutes + 3 min per km to user location"]
    I --> TF["Type factor<br/>Jev: P(any of its food types) + P(ไม่ระบุ)<br/>Regex: 1 if a found type matches, or none found, else 0"]
    I --> BF["A4 Budget factor<br/>sum of P(levels whose cap ≥ price)<br/>caps = cheapest 25 / 50 / 90 % of its food type<br/>two food types: the looser cap<br/>or 1 / 0 against the price number"]
    D --> UF["A3 Urgency factor<br/>sum of P(levels whose cap ≥ delivery time)<br/>caps = none / 45 / 30 / 20 min"]
    I --> EF["Exclusion factor<br/>1 − the largest unwanted share of its food types<br/>unwanted share of t = (1 − P(ไม่มี)) × P(t) / top, or 0 when top is 0<br/>top = the highest P over the 15 food types<br/>Regex: always 1"]
    TF --> X["Match confidence = type × exclusion × budget × urgency<br/>the card shows all four factors"]
    EF --> X
    BF --> X
    UF --> X

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class D,BF,UF adjust
```

Worked example for "อยากกินไก่ทอดเร็วๆ ราคาไม่แพง". Jev says type ไก่ทอด 0.9, unwanted ไม่มี 1.0, budget [ไม่ได้ระบุ .05, ปกติ .15, ประหยัด .70, ถูกมาก .10], and urgency [ไม่ได้ระบุ .05, ปกติ .10, รีบ .75, ด่วนมาก .10]. Assume the ไก่ทอด caps work out to ถูกมาก ≤ 50, ประหยัด ≤ 65 and ปกติ ≤ 90:

| Menu item | Type | Exclusion | Budget | Urgency | Match confidence | Shown |
|---|---|---|---|---|---|---|
| ไก่ทอด, 60 บาท, 14 min | 0.90 | 1.00 | .05 + .15 + .70 = 0.90 | 1.00 | 0.81 | yes |
| ไก่ทอด, 85 บาท, 14 min | 0.90 | 1.00 | .05 + .15 = 0.20 | 1.00 | 0.18 | no |
| ไก่ทอด, 60 บาท, 40 min | 0.90 | 1.00 | 0.90 | .05 + .10 = 0.15 | 0.12 | no |

Worked example for the exclusion factor, "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" (prototype numbers). A `choice` spreads one probability, so Jev splits it: unwanted ไก่ทอด .39, เครื่องดื่ม .36, เบอร์เกอร์/พิซซ่า .20, ไม่มี .02, so top = .39. Type ไม่ระบุ .97; budget and urgency are 1:

| Menu item | Unwanted share | Exclusion | Match confidence | Shown |
|---|---|---|---|---|
| ไก่ทอด | .98 × .39 / .39 = .98 | 0.02 | 0.02 | no |
| ข้าวมันไก่ทอด (ข้าวมันไก่ + ไก่ทอด) | the larger, .98 | 0.02 | 0.02 | no |
| พิซซ่า | .98 × .20 / .39 = .50 | 0.50 | 0.48 | no, by 0.02 |
| ก๋วยเตี๋ยว | 0 | 1.00 | 0.97 | yes |

Jev's split moves between calls, so the พิซซ่า row lands on either side of the cut.

## 5. Where each step runs

The regex parser skips the Jev call. The Jev key never leaves the dev server.

```mermaid
sequenceDiagram
    participant B as Browser (React)
    participant S as Vite dev server middleware
    participant D as SQLite intent.db
    participant J as Jev API
    B->>S: GET /api/search?q=...&parser=jev
    S->>J: POST /v1/systemone, Bearer key from .env
    J-->>S: answers with probabilities
    S->>D: load restaurants, menu items, food types
    D-->>S: rows
    S->>S: match, keep ≥ 0.5, sort
    S-->>B: answers, menu items, recommended restaurants, raw request and response
```

## 6. Data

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

Each one becomes a single named value in the code.

| # | What it controls | Starting value |
|---|---|---|
| A1 | Food type list, and the regex keywords for each | 15 food types + ไม่ระบุ; keywords in `FOOD_TYPE_KEYWORDS`, `src/constants.js` |
| A2 | Thai wording of the four Jev questions (type, unwanted, budget, urgency) and their criteria | `JEV_QUESTIONS` in `src/constants.js` |
| A3 | Longest delivery time per urgency level | none / 45 / 30 / 20 min |
| A4 | Budget caps per level, as a share of the same food type's prices | cheapest 25 / 50 / 90 % |
| A5 | Delivery time formula | prep minutes + 3 min per km |
| A6 | Lowest match confidence that is shown | 0.5 |
| A7 | Recommended restaurants shown | 5 |
| A8 | Jev model version | `jev-1.13.0` |
| A9 | Words that mark a price number | ไม่เกิน, ต่ำกว่า, ไม่ถึง, ถูกกว่า, งบ, ประมาณ, บาท |
| A10 | Regex words for each urgency and budget level | see below |

## Regex words (A10)

| Level | Words |
|---|---|
| Urgency ด่วนมาก | ด่วนมาก, ด่วนๆ, เดี๋ยวนี้ |
| Urgency รีบ | เร็ว, เร็วๆ, รีบ, ด่วน, ใกล้, ใกล้ๆ, แถวนี้, ไม่ไกล, ส่งไว |
| Urgency ปกติ | none, so the regex never picks it |
| Urgency ไม่ได้ระบุ | ไม่รีบ, ไม่เร็ว, ช้าได้, or no word |
| Budget ถูกมาก | ถูกที่สุด, ถูกมาก |
| Budget ประหยัด | ถูก, ถูกๆ, ไม่แพง, ประหยัด |
| Budget ปกติ | ราคากลางๆ |
| Budget ไม่ได้ระบุ | ไม่ถูก, แพงได้, ไม่จำกัดงบ, or no word |

- The longest phrase is matched first, so ไม่รีบ wins over รีบ, ไม่เร็ว over เร็ว, ไม่ถูก over ถูก, ไม่แพง over แพง, and ถูกมาก over ถูก.
- When two levels are found, the stricter one wins.

## Data rules

- The generator gives every food type at least 4 menu items, so its price percentiles mean something.
- A menu item with two food types uses the looser budget cap of the two.
- The planted test cases sit in the seed data and in a Vitest file, run only by `npm test`. Jev cases are skipped without `TYPESAFE_API_KEY`.
- Vitest does not read `.env`, so to run the live Jev cases export the key in the shell: `TYPESAFE_API_KEY=… npm test`.

## Known issues

- The live test for "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า" fails about 2 runs in 5. Jev splits the unwanted answer differently between calls, so the เบอร์เกอร์/พิซซ่า menu items are hidden in only about 7 of 12 calls (see the exclusion worked example in chart 4). 18 A2 wordings were tried and none fixed it. A fix needs a change to the exclusion rule or to the shape of the unwanted question. The test is kept as it is.
