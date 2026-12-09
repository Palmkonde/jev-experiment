# Ticket 12 explained: how the person scores the summaries

Visual aid for [How does the person check and score the summaries?](../issues/12-checking-summaries.md). The restaurant below is invented for this example only; it is not seed data. Open this file in a Mermaid-aware viewer (GitHub, VS Code with a Mermaid extension).

## 1. Where the main points come from (Q2)

Example: one restaurant, 7 invented reviews. The Answer key holds one polarity per aspect: `+` positive, `0` neutral, `-` negative, blank = not mentioned.

| # | Review text | English gloss | taste | speed | packaging | price | rider |
|---|---|---|---|---|---|---|---|
| R1 | ไก่นุ่มมาก อร่อยสุด ๆ แต่ส่งช้าไปหน่อย | tender chicken, delicious, a bit slow | + | - | | | |
| R2 | รอเกือบชั่วโมง แถมราคาแพงไม่คุ้ม | waited almost an hour, expensive, not worth it | | - | | - | |
| R3 | อร่อยค่ะ ราคาไม่แพง | delicious, price not high | + | | | + | |
| R4 | รสชาติโอเค ถุงแน่นหนา ไรเดอร์สุภาพ | taste ok, sturdy bag, polite rider | 0 | | + | | + |
| R5 | น้ำซุปจืดไปนิด ส่งช้าด้วย | soup a bit bland, slow too | - | - | | | |
| R6 | อร่อยเหมือนเดิม คุ้มราคา | tasty as always, good value | + | | | + | |
| R7 | ส่งไว ทันใจ อร่อย แต่ช่วงนี้ราคาขึ้น | fast, tasty, but prices went up | + | + | | - | |

Count per aspect, then apply the rule:

| Aspect | Mentions | `+` | `0` | `-` | Biggest share | Result |
|---|---|---|---|---|---|---|
| taste | 6 | 4 | 1 | 1 | 4/6 = 67% | **main point: positive** (just reaches two thirds) |
| speed | 4 | 1 | 0 | 3 | 3/4 = 75% | **main point: negative** |
| price | 4 | 2 | 0 | 2 | 2/4 = 50% | **main point: opinions split** |
| packaging | 1 | 1 | 0 | 0 | | not a main point (fewer than 3 mentions) |
| rider | 1 | 1 | 0 | 0 | | not a main point (fewer than 3 mentions) |

```mermaid
flowchart TD
    A["Answer key of one restaurant<br/>(written by hand, before any summary exists)"] --> B["For each aspect:<br/>count the reviews that mention it"]
    B --> C{"3 or more mentions?"}
    C -- no --> D["Not a main point"]
    C -- yes --> E{"Does one polarity have<br/>at least 2/3 of the mentions?"}
    E -- yes --> F["Main point:<br/>aspect + that polarity<br/>e.g. taste positive"]
    E -- no --> G["Main point:<br/>aspect + opinions split<br/>e.g. price split"]
    F --> H["List saved and frozen<br/>before any summary is seen"]
    G --> H
```

## 2. Scoring one summary (Q1)

Example summary written by some model (name hidden when scored) for the same restaurant:

```mermaid
flowchart LR
    S["Summary, 4 bullets"] --> B1["1. อาหารอร่อย ไก่นุ่ม<br/>(tasty, tender chicken)"]
    S --> B2["2. ส่งช้าบ่อย<br/>(often slow)"]
    S --> B3["3. ราคาถูกมาก<br/>(very cheap)"]
    S --> B4["4. ไรเดอร์สุภาพ<br/>(polite rider)"]

    B1 --> L1["SUPPORTED<br/>R1 R3 R6 R7 say tasty"]
    B2 --> L2["SUPPORTED<br/>R1 R2 R5 say slow"]
    B3 --> L3["PARTLY SUPPORTED<br/>2 of 4 price mentions say cheap,<br/>2 say expensive"]
    B4 --> L4["SUPPORTED<br/>R4 (one review is enough for<br/>a supported bullet)"]

    S --> M["Main points from section 1"]
    M --> M1["taste positive: PRESENT<br/>(bullet 1)"]
    M --> M2["speed negative: PRESENT<br/>(bullet 2)"]
    M --> M3["price split: ABSENT<br/>(bullet 3 says cheap, never shows the split)"]

    S --> F["Fluency: natural / odd / broken<br/>-> natural"]
```

Recorded for this summary: 4 bullets; 3 supported, 1 partly, 0 not; 2 of 3 main points present; fluency natural.

Two things to notice:

- A bullet can be true but cover a minor point (bullet 4). It is supported, and it fills no main point.
- A bullet can be about a main point and still not make it present (bullet 3). The direction or the split has to match the Answer key.

## 3. One sitting: hide the method names, shuffle the order (Q3)

**Why hide the names.** If you know a summary came from the template floor, or from the model you hope wins, that knowledge colours your labels. So while scoring you see only a letter.

**Why shuffle.** If "A" always meant Qwen, after two restaurants you would guess it. So the computer draws new letters for every restaurant.

What the person sees for one restaurant (the reviews R1 to R7 are shown above this):

```
Restaurant X  (3 of 8)

Summary A
  - อาหารอร่อย ไก่นุ่ม      ( ) supported  ( ) partly  ( ) not
  - ส่งช้าบ่อย               ( ) supported  ( ) partly  ( ) not
  main points:  [ ] taste positive  [ ] speed negative  [ ] price split
  fluency:      ( ) natural  ( ) odd  ( ) broken

Summary B
  ...                                   (up to Summary H, 8 in all)
```

No model name appears anywhere on this screen.

What the computer keeps in a map the person does not look at until all scores are saved (example for two restaurants):

| Letter | Restaurant X | Restaurant Y |
|---|---|---|
| A | Qwen3.5-4B | extractive floor |
| B | template floor | SEA-LION v5 E4B |
| C | OpenThai 2.1 Bolt E4B | Typhoon 2.5 4B |
| D | Chinda 4B | Qwen3.5-4B |
| E | extractive floor | OpenThai 2.1 Bolt E4B |
| F | SEA-LION v5 E2B | template floor |
| G | Typhoon 2.5 4B | Chinda 4B |
| H | SEA-LION v5 E4B | SEA-LION v5 E2B |

"C" is OpenThai in X but Typhoon in Y, so "C is always the good one" cannot be learned. The order of the restaurants is shuffled too.

```mermaid
sequenceDiagram
    participant Script
    participant Person
    participant Report as Report page
    Script->>Script: for each restaurant, shuffle the 8 summaries and give them letters A to H
    Script->>Person: show letters and summaries only, never the method names
    Person->>Script: labels, main-point ticks, fluency, per letter
    Note over Person,Script: the person scores all restaurants without seeing the map
    Script->>Script: use the saved map to turn each letter back into a method
    Script->>Report: scores with method names
```

A written guide sits beside the screen: for each of the three labels, one good and one bad example. The 2 trial restaurants are how that guide gets written.

## 4. The whole workflow (Q4 and Q5)

```mermaid
flowchart TD
    S0["0. Freeze (script, once)<br/>reviews + Answer key + main-point list"] --> S1["1. Generate (script)<br/>8 methods x 20 restaurants = 160 summaries saved"]
    S1 --> S2["2. Trial<br/>score 2 restaurants (16 summaries), write the guide<br/>trial scores are thrown away"]
    S2 --> S3["3. Stage 1<br/>8 restaurants x 8 methods = 64 summaries<br/>8 sittings, names hidden, order shuffled<br/>(set includes planted cases and the 3-review restaurant)"]
    S3 --> R["Reveal names, per-method table with both floors"]
    R --> CH["4. Choose the method<br/>(the rule is a round 2 question)"]
    CH --> S5["5. Stage 2<br/>chosen method only, the other 12 restaurants<br/>12 summaries, 1 or 2 sittings"]
    S3 -. "optional, nothing waits" .-> S6["6. Friend check<br/>friend scores the same random 20% of stage 1,<br/>about 13 summaries, names hidden"]
    S5 --> S7["7. Report<br/>this is one person's reading;<br/>% agreement with the friend if the check was run"]
    S6 -.-> S7
    S7 --> P["Restaurant page may show the 20 scored summaries<br/>(what happens if the check fails: round 2)"]
```

Effort for the person: 16 (trial) + 64 (stage 1) + 12 (stage 2) = about 92 summaries, against 160 for scoring everything once. The friend check is extra work for the friend, not the person.

## 5. Where scores are saved and shown (Q6)

```mermaid
flowchart LR
    SP["Scoring page in the web app<br/>(letters only, no names)"] -- "writes" --> J["Saved JSON file in the repo<br/>(beside the saved summaries)"]
    J -- "reads" --> RP["Report page in the web app<br/>names revealed, labels and ticks next to each summary,<br/>one table per method with both floors"]
    J -- "reads" --> RS["Restaurant page<br/>only the chosen method's summaries"]
```

This is my reading of "save locally and show in some page of the web app": the scoring page is a page of the app that writes the local JSON file, and the report page reads it. Tell me if you meant a spreadsheet or a separate tool for the scoring step.
