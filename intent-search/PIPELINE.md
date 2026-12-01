# Intent search pipeline

How a query such as "อะไรก็ได้ที่ไม่ใช่ไก่ทอด", with the page's filters, becomes ranked menu items and recommended restaurants. Terms follow [GLOSSARY.md](./GLOSSARY.md). Yellow boxes marked `A1`, `A2`, ... are adjust points: values you can tune without changing the design. They are listed in the table at the end. Chart 6 covers the top-ups on the restaurant page.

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
    G -->|yes| RQ["A12 Relatedness call, once per search<br/>skipped when no menu item passes<br/>see chart 5"]
    RQ --> MJ["Menu item cards<br/>relatedness first, then confidence, then cheapest, then fastest"]
    M --> RR["A7 Recommended restaurants, top 5<br/>best menu item = its first menu item card<br/>Regex parser: ranked by that menu item's confidence, ties by fastest delivery<br/>Jev parser: in the order of those menu item cards,<br/>so the first one sells the first menu item"]
    MJ --> RR
    A --> P["Question cards: every chosen food type, and P per option<br/>raw request / response panel, with the relatedness call after the Jev parser"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class SP,F,G,RQ,RR adjust
```

The split happens before either parser reads food types. A negation scope starts at a negation word (A14) and ends at the next scope-ending word (A15) or at the end of the query. Words match whole, so the ขอ at the start of ของหวาน ends nothing; a negation word may be one or several of the tokenizer's words (ไม่ · ใช่). Several stretches on one side are joined with a space. Both parsers read the two parts (charts 2 and 3), so the parser toggle compares only how each recognises food names. Why: [docs/adr/0002-negation-scope-split.md](./docs/adr/0002-negation-scope-split.md).

## 2. Jev parser

The first Jev calls of a search; chart 5 is the last one. Questions and criteria are in Thai. Question keys stay English, and the page shows Thai labels. Each of the two questions is one yes/no question (noul) per food type, keyed `type_<food type key>` and `unwanted_<food type key>`; each names its food type's Thai label, since keys are not sent to the model. Both share one wording (A2), which asks only whether the text names a food of that food type: the part of the split it is asked about is what makes the food wanted or unwanted. The two requests are sent in parallel, and an empty part is not sent. Why: [docs/adr/0001-one-noul-per-food-type.md](./docs/adr/0001-one-noul-per-food-type.md) and [docs/adr/0002-negation-scope-split.md](./docs/adr/0002-negation-scope-split.md).

```mermaid
flowchart LR
    O["Text outside negation"] --> E1{"Empty?"}
    I["Text inside negation"] --> E4{"Empty?"}
    E1 -->|no| REQ1["A8 Wanted request<br/>model jev-latest<br/>state = { query: outside }"]
    E4 -->|no| REQ4["A8 Unwanted request<br/>model jev-latest<br/>state = { query: inside }"]
    E1 -->|"yes: not sent"| O1
    E4 -->|"yes: not sent"| O4
    REQ1 --> T1["A1 A2 wanted · 15 nouls<br/>one per food type"]
    REQ4 --> T4["A1 A2 unwanted · 15 nouls<br/>one per food type"]
    T1 --> C1{"A13 noul probability > 0.5?"}
    C1 --> O1["Type answer<br/>chosen = every food type over the cut, or ไม่ระบุ when none is<br/>P per food type = its noul probability<br/>P(ไม่ระบุ) = 1 when chosen, else 0"]
    T4 --> C4{"A13 noul probability > 0.5?"}
    C4 --> O4["Unwanted answer<br/>chosen = every food type over the cut, or ไม่มี when none is<br/>P per food type = its noul probability<br/>P(ไม่มี) = 1 when chosen, else 0"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class REQ1,REQ4,T1,T4,C1,C4 adjust
```

A part that was not sent answers ไม่ระบุ or ไม่มี at P 1, with every food type at P 0.

Cost, from the response's `usage` over the 5 live runs on `jev-1.13.0`: one parser request of 15 nouls used 5,368 to 5,385 input tokens, so a search with one part (no negation word, or nothing but a negation scope) uses about 5.4k. A search with both parts used 10,740 to 10,763 input tokens over its two requests (30 searches of 5 queries in those runs). The relatedness call (chart 5) comes on top.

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

Worked example, "ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า". The split gives "ข้าวอะไรก็ได้ที่" outside and "เครื่องดื่มไก่ทอดพิซซ่า" inside. The noul probabilities are ranges over 5 runs on `jev-1.13.0`. Unwanted: ไก่ทอด .92 to .93, เบอร์เกอร์/พิซซ่า .87 to .89, เครื่องดื่ม .89 to .92, so all three are chosen; no other is over .04. No wanted noul is over .07, so ไม่ระบุ is chosen and every type factor is 1:

| Menu item | Unwanted noul of its food types | Type | Exclusion | Match confidence | Shown |
|---|---|---|---|---|---|
| ไก่ทอด | .92 to .93 | 1 | 0 | 0 | no |
| ข้าวมันไก่ทอด (ข้าวมันไก่ + ไก่ทอด) | .03 and .92 to .93: one is over the cut | 1 | 0 | 0 | no |
| พิซซ่า | .87 to .89 | 1 | 0 | 0 | no |
| ก๋วยเตี๋ยว | .03 | 1 | 1 | 1 | yes |

## 5. Relatedness and the sort after the Jev parser

The last Jev call. It asks only about the menu items that pass the filters and the gate, one question per unique name, so the four น้ำเก๊กฮวย share one answer. The question shows the name only: no food types, restaurant, price or delivery time. Relatedness hides nothing and does not change match confidence.

```mermaid
flowchart TD
    K["Menu items that pass the filters and the A11 gate"] --> N["Unique names<br/>keys m0, m1, … mapped back to names"]
    N --> REQ["A8 One Jev request<br/>model jev-latest<br/>state = { query }"]
    REQ --> QS["A12 One noul per name<br/>เมนู #quot;name#quot; กับคำค้นหาเกี่ยวข้องกันไหม<br/>yes = เกี่ยวข้องกันมากที่สุด · no = ไม่เกี่ยวข้องกันเลย"]
    QS --> R["Relatedness = P(yes) of its name<br/>a missing answer makes the search throw"]
    R --> SORT["Sort: relatedness highest first<br/>then match confidence highest first<br/>then cheapest, then fastest"]

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class REQ,QS adjust
```

For "เครื่องดื่มซ่าๆ" one call on `jev-1.13.0` gave โคล่า and น้ำมะนาวโซดา .92, น้ำแดงโซดา .86, and the other nine drink names .08 to .22, so the fizzy drinks come first although all 17 drinks have the same match confidence.

## 6. Top-ups on the restaurant page

The page asks for top-ups when it opens and after each basket change, with the search result's unwanted food types. The query is not sent and nothing is parsed again. No debounce and no cache.

```mermaid
flowchart TD
    Q["Top-up request<br/>restaurant, parser, basket, unwanted food types"] --> P{"Jev parser, basket not empty,<br/>and a menu item left outside it?"}
    P -->|yes| C["A8 A17 Goes-with call, one request<br/>model jev-latest<br/>state = { basket: menu item names }<br/>one noul per menu item not in the basket, unwanted ones too,<br/>keyed by menu item id"]
    C --> PR["Goes-with probability per menu item<br/>a missing noul or one that is not a number is an error naming it<br/>shown on the menu item as a meter and เข้ากัน N%"]
    P -->|"no: no probabilities"| B
    PR --> B{"A16 Basket not empty<br/>and its total below 80 บาท?"}
    B -->|no| NONE["No top-ups"]
    B -->|yes| L["Leave out menu items that are in the basket<br/>or have any unwanted food type"]
    L --> M["A16 Every minimal set that brings the basket total to 80 บาท or more<br/>minimal: removing any one menu item drops it below<br/>no set reaches it: no top-ups"]
    M --> O{"Parser"}
    O -->|Jev| J["Score = mean goes-with probability × 80 ÷ basket total after the top-up<br/>highest first, then lower total, fewer menu items, menu order"]
    O -->|Regex| R["Lower total, then fewer menu items, then menu order"]
    J --> T["A18 At most 3 top-ups<br/>no probability cut"]
    R --> T

    classDef adjust fill:#fde68a,stroke:#b45309,color:#000
    class C,B,M,T adjust
```

Menu order is the order in the seed file. The state holds basket menu item names only: no food types, prices or query. The ราคาไม่เกิน and ส่งภายใน filters do not apply to top-ups.

Why the score and no cut:

- Overspend is in the score because as a tie-break only, a 599 บาท menu item could be shown to close a 41 บาท gap, and a hard limit adds a value to tune and can leave no top-ups.
- There is no probability cut because no cut separates good from bad, and a cut leaves some baskets with no top-up although one reaches the minimum spend.

## 7. Where each step runs

The regex parser skips every Jev call. The Jev key never leaves the dev server. The tokenizer server is a small Python server (`tokenizer/`) on 127.0.0.1 only, port `TOKENIZER_PORT` in `.env` (default 8765). The dev server and the test run start it and wait up to 60 s for `/health`, or reuse one whose `/health` already answers; one they started exits when they do.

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
    par outside text, skipped when empty
        S->>J: POST /v1/systemone, 15 wanted nouls, Bearer key from .env
        J-->>S: answers with probabilities
    and inside text, skipped when empty
        S->>J: POST /v1/systemone, 15 unwanted nouls
        J-->>S: answers with probabilities
    end
    S->>D: load restaurants, menu items, food types
    D-->>S: rows
    S->>S: match, keep ≥ 0.5 and within the filters, keep ≥ the 0.8 gate
    S->>J: POST /v1/systemone, one relatedness question per unique name (skipped when none pass the gate)
    J-->>S: P(yes) per name
    S->>S: sort by relatedness, then confidence, then price, then delivery time
    S-->>B: split, answers, menu items, recommended restaurants, raw and relatednessRaw request and response
    Note over B,J: Opening the restaurant page
    B->>S: GET /api/menu?restaurant=...
    S->>D: load the restaurant's menu items in seed order
    D-->>S: rows
    S-->>B: menu items (never calls Jev)
    Note over B,J: When the page opens and after each basket change
    B->>S: GET /api/top-ups?restaurant=...&parser=jev&basket=...&unwanted=...
    S->>D: load the restaurant's menu items and their food types
    D-->>S: rows
    opt Jev parser, basket not empty and not the whole menu
        S->>J: POST /v1/systemone, one goes-with noul per menu item not in the basket
        J-->>S: goes-with probabilities
    end
    S->>S: pick top-ups (chart 6)
    S-->>B: probabilities, top-ups, raw goes-with request and response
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

Each one becomes a single named value in the code. A3, A4, A9 and A10 were the budget and urgency adjust points; they were removed with those questions, and their numbers are not reused.

| # | What it controls | Starting value |
|---|---|---|
| A1 | Food type list, and the regex keywords for each | 15 food types + ไม่ระบุ; keywords in `FOOD_TYPE_KEYWORDS`, `src/constants.js` |
| A2 | Thai wording of the noul per food type and its criteria, one template for the wanted and the unwanted request: whether the text names a food of that food type | `foodNoul` in `src/constants.js` |
| A5 | Delivery time formula | prep minutes + 3 min per km |
| A6 | Lowest match confidence that is shown | 0.5 |
| A7 | Recommended restaurants shown | 5 |
| A8 | Jev model, for every Jev call. `jev-latest` is an alias that moves on its own, so only the live tests catch a regression | `jev-latest`, `JEV_MODEL` in `src/constants.js` |
| A11 | The gate: after the Jev parser, the lowest match confidence a menu item needs before its relatedness question is asked; below it the menu item is hidden. While match confidence is 0 or 1 it hides nothing beyond A6 | 0.8, `RELATEDNESS_GATE` in `src/constants.js` |
| A12 | Thai wording of the relatedness question and its criteria, with the menu item's name only | `relatednessQuestion` in `src/constants.js` |
| A13 | The Jev parser chooses a food type, wanted or unwanted, when its noul probability is strictly greater than this | 0.5, `MIN_NOUL_PROBABILITY` in `src/constants.js` |
| A14 | Negation words: each starts a negation scope | ไม่เอา, ไม่ใช่, ไม่อยากกิน, ไม่กิน, ยกเว้น; `NEGATION_WORDS` in `src/constants.js` |
| A15 | Scope-ending words: each ends a negation scope, matched as a whole word | เอา, อยาก, ขอ, แต่; `SCOPE_ENDING_WORDS` in `src/constants.js` |
| A16 | Minimum spend, the same for every restaurant | 80 บาท, `MIN_SPEND` in `src/constants.js` |
| A17 | Thai wording of the goes-with question and its criteria, with the menu item's name only | `goesWithQuestion` in `src/constants.js` |
| A18 | Top-ups shown on the restaurant page | 3, `MAX_TOP_UPS` in `src/constants.js` |

## Data rules

- The planted test cases sit in the seed data and in a Vitest file, run only by `bun run test`. Live Jev cases are skipped without `TYPESAFE_API_KEY`. The canned Jev response cases stub only Jev's URL and always run; they check the A13 rule on both questions, the error that names a missing noul or one that is not a number, and the nouls and state of each parser request.
- Planted top-up cases, from the seed as it is, in `src/topUps.test.js`:

| Basket | Restaurant | Expected top-ups | What it shows |
|---|---|---|---|
| ไก่ทอดหาดใหญ่ (เล็ก) | `near-fried-chicken` | ส้มตำไทย first | goes-with beats the same food |
| ไอศกรีมกะทิ | `shabu-ari` | ชาเขียวเย็น first | overspend counts against a set |
| บัวลอยไข่หวาน | `bua-loy` | น้ำมะพร้าวปั่น first, ทับทิมกรอบ + ลอดช่องสิงคโปร์ second | a top-up of two menu items |
| ส้มตำไทย, with ไก่ทอด unwanted | `near-fried-chicken` | none | unwanted food types leave nothing |

- The first three are live cases: they assert those places and the request shape with model `jev-latest`, never probabilities, scores or the version that answers. The fourth needs no Jev and always runs, as do the canned goes-with cases and the picker cases.
- The tests need Python and uv: `bun run test` starts the tokenizer server (or reuses a running one) and fails, naming the setup step, when it cannot. Setup: install uv, then run `uv sync` in `intent-search/tokenizer` (uv fetches Python 3.12 and the locked packages; without this step the first start downloads them, and must finish within its 60 s wait). The split and the Regex parser cases use the real tokenizer server, and so do the Jev cases.
- Vitest does not read `.env` for the key (only for `TOKENIZER_PORT`), so to run the live Jev cases export the key in the shell: `TYPESAFE_API_KEY=… bun run test`.

## Known issues

- Known miss: in "ไม่เอาไก่ทอดข้าวผัดก็ได้" the split reads ข้าวผัด as inside the negation scope, since no scope-ending word comes before it, so both parsers reject ข้าวผัด too (Jev parser: unwanted ข้าวผัด .97 in one call on `jev-1.13.0`). On `jev-latest`, unwanted ข้าวมันไก่ for the same query ranged .35 to .52 over 30 runs and was over the A13 cut once. No test asserts either.
- The tokenizer can join a scope-ending word to its neighbour, and then the negation scope never ends: the food asked for after it is rejected too. AttaCut cuts "ไม่เอาไก่ทอดขอพิซซ่า" into ไม่ · เอา · ไก่ · ทอดขอ · พิซซ่า, so ไก่ทอด and เบอร์เกอร์/พิซซ่า are both read as inside the negation scope, and "ไม่เอาบิงซูขอกาแฟ" into ไม่ · เอา · บิงซู · ขอกาแฟ, so ของหวาน and เครื่องดื่ม are. Checked against the tokenizer server; the Jev parser was not measured on these. With a space before ขอ, both split right. No test asserts it.
- Food type is the finest thing the search filters on: "ขอของหวานแต่ไม่เอาบิงซู" wants ของหวาน and, since บิงซู is a ของหวาน, rejects it too, so every dessert is hidden and nothing is shown, with either parser (Jev parser, one call on `jev-1.13.0`: wanted ของหวาน .92, unwanted ของหวาน .95).
- With the Regex parser, food type is still the finest thing the search understands; after the Jev parser, relatedness breaks the tie (chart 5). In "เครื่องดื่มซ่าๆ" the Regex parser's type answer is เครื่องดื่ม, so all 17 drink menu items get the same match confidence, and the cheapest-first tie-break puts น้ำเก๊กฮวย (20 บาท) above โคล่า (25 บาท). Words that describe a menu item within its food type, such as ซ่า, change nothing. The regex parser also misses the misspelling "เครื่องดิ่ม": it answers ไม่ระบุ and shows all 95 menu items in the same order.
- One relatedness question used about 130 input tokens on `jev-1.13.0` (12 cost 1,563), so one call holds roughly 490 unique menu item names under Jev's 64k token cap. All 95 seed menu items fit, but a real catalog needs candidate retrieval first.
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
