# When to use an SLM with guarding, and when to use JEV

2026-11-06 · Follows [Hallucination Math vs JEV](./hallucination-math.md) · Applies to any task that maps an input to a fixed set of answers: classification, routing, triage, scoring, filtering. Every number links to the [reference list](#references), which says how it was checked.

Labels used in this page: *verified* quote read in the primary source · *partial* abstract only, third-party, or not re-read today · *assumption* no source: replace it with your own number · _derived_ my own math from the cited inputs.

**Step zero:** first check whether plain rules (if-else, regex, lookups) are enough on your own labelled data. If they are, you need no model at all (section 0). A fixed set of _answers_ does not mean a fixed _rule_: you need a model when choosing the answer means reading what the text means.

**Short answer:** if your task is "pick from a fixed set of answers" and rules are not enough, use JEV by default. Switch to a self-hosted SLM plus a guard model in one of three cases:

1.  JEV _cannot_ do the job: text output, multi-step reasoning, fine-tuning, or on-prem (section 1).
2.  Your monthly volume $N$ is above the price cut point $N^*(T) \approx 1.4 \times 10^{10} / T$, where $T$ is input tokens per item (section 2).
3.  On _your own labelled data_, the SLM makes enough fewer mistakes, or defers enough fewer items, to pay for its GPU (sections 2.3 and 3).

## 0. Do you need a model at all? (_derived_)

"Fixed answers" describes the **output**: a closed list of labels. It says nothing about how hard it is to get from the input to the right label. That is what decides between rules and a model.

| Approach | Who maps input to answer | Works when | Breaks on |
| --- | --- | --- | --- |
| Plain if-else | You do, by writing every rule | The input is already structured (numbers, enums, form fields), or an exact surface pattern settles the label (contains a URL, exact blocklist match) | Paraphrase, sarcasm, misspellings, slang, other languages, and context where one word is fine in one sentence and abusive in another. You cannot list every way to say the same thing. |
| Model + if-else | The model reads the text and returns a label or probability. Your if-else turns that number into an action. | The label depends on _meaning_, not on exact words | Costs money and time per call. It can still be wrong or over-confident, so you need thresholds and a human-review band. |

### Example: when rules are not enough

"Rules are not enough" means you cannot write if-else rules that reach your accuracy target, because the right answer depends on what the text _means_, not on which words it contains. Every rule you add to catch a missed case starts wrongly catching some other case.

Take this repo's task: label YouTube comments as `clean`, `spam` or `harassment`. A first try with rules:

```
SPAM   = ["subscribe", "http", "check my channel", "free"]
INSULT = ["idiot", "stupid", "trash"]

def label(text):
    t = text.lower()
    if any(w in t for w in SPAM):   return "spam"
    if any(w in t for w in INSULT): return "harassment"
    return "clean"
```

Run it on real-looking comments:

| Comment | Correct label | Rules give | Why the rule fails |
| --- | --- | --- | --- |
| "Sub to me and I'll sub back 🙏" | spam | clean | Says "sub", not "subscribe" |
| "Wow, what a genius take. Did you even watch the video?" | harassment | clean | Sarcasm, no insult word |
| "That trash-can mod was stupid good 😂" | clean | harassment | Insult words used as praise |
| "ไปดูช่องผมหน่อยครับ" ("go watch my channel") | spam | clean | Thai, no English keyword |
| "fr33 g1ft c4rds on my pr0file" | spam | clean | Deliberately misspelled |
| "Is there a free version of this software?" | clean | spam | "free" is part of a real question |

Now try to fix it:

-   **Add "sub" to the spam list.** Now "subtitles please" and "sub-par editing" are marked spam.
-   **Add "genius" to the insult list.** Now "this guy is a genius" is marked harassment.
-   **Remove "free".** Now real free-gift-card spam gets through.

Each patch moves the errors around instead of removing them. That is the sign the task depends on meaning: one word can be spam, praise or an attack depending on the rest of the sentence, and the same meaning can be written in endless ways, including other languages and misspellings.

**What a model does differently.** You ask JEV the question itself, with the same fixed answers: "Which category fits this comment: clean, spam, harassment?" It reads the whole comment, so sarcasm, Thai and misspellings are what it is built to handle. It is not guaranteed to be right, so you still check it on labelled data. The difference is that you no longer write a rule for every way of saying something.

**When rules are enough, for comparison.** The answer is already in structured data, or one exact pattern settles it:

-   Routing a support ticket by the product the user picked from a dropdown.
-   Flagging a comment that contains a phone number.
-   Approving a refund under \$50.

Here there is nothing to understand, so a model only adds cost and can only add mistakes.

The comments above are made-up examples to show the pattern, not measured results. *assumption*

### The same example with JEV and with an SLM

Once rules are not enough, the same three labels can go to JEV or to a self-hosted SLM. Both versions below return one probability per label, so the Auto-keep / Auto-flag / Human review thresholds work on either.

**JEV version**, the way this repo's app asks it:

```
QUESTIONS = {"category": {"type": "choice",
                          "instructions": "What is the main category of this YouTube comment?",
                          "criteria": LABELS}}
with TypeSafeClient(api_key=key, model="jev-latest") as client:
    result = client.system_one({"comment": comment}, QUESTIONS)
```

**SLM version**, a small open model on your own GPU:

```
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL = "Qwen/Qwen2.5-1.5B-Instruct"  # any small instruct model you host
LABELS = {
    "clean": "Normal comment: opinion, praise, question, or discussion",
    "spam": "Scams, bots, self-promotion, fake giveaways, suspicious links",
    "harassment": "Insults or attacks against a person",
}

tok = AutoTokenizer.from_pretrained(MODEL)
model = AutoModelForCausalLM.from_pretrained(MODEL, torch_dtype=torch.bfloat16, device_map="cuda")

# Only allow the label words: score the first token of each label, ignore everything else.
first = {lab: tok(lab, add_special_tokens=False).input_ids[0] for lab in LABELS}
assert len(set(first.values())) == len(LABELS), "labels must start with different tokens"

def prompt(comment):
    rules = "\n".join(f"- {k}: {v}" for k, v in LABELS.items())
    msg = f"Label this YouTube comment.\n{rules}\n\nComment: {comment}\nAnswer with one label only."
    return tok.apply_chat_template([{"role": "user", "content": msg}], tokenize=False, add_generation_prompt=True)

@torch.no_grad()
def label(comment):
    ids = tok(prompt(comment), return_tensors="pt").to(model.device)
    logits = model(**ids).logits[0, -1]               # next-token scores
    probs = logits[list(first.values())].softmax(0)    # renormalise over the 3 labels only
    return dict(zip(LABELS, probs.tolist()))

for c in ["Sub to me and I'll sub back 🙏",
          "Wow, what a genius take. Did you even watch the video?",
          "ไปดูช่องผมหน่อยครับ"]:
    print(c, label(c))
```

The SLM only scores the three label words, so, like JEV, it cannot answer outside your list.

**What the SLM version makes you do yourself:**

| Job | JEV | SLM |
| --- | --- | --- |
| Server and GPU | TypeSafe runs it | You host and monitor the model |
| Restrict answers to the labels | Built in (`choice`) | The first-token trick above |
| Probabilities you can put thresholds on | Calibrated by TypeSafe | The softmax above is not calibrated. Fit it on labelled data first (for example temperature scaling) before trusting 0.7 / 0.3 |
| Thai comments | Supported per TypeSafe; the preprint found weaker accuracy in low-resource languages<sup>[\[8\]](#references)[\[17\]](#references)</sup> | Depends on the model you pick. Check its model card for Thai |
| Several questions per comment (flag, category, severity) | One call | One forward pass per question, unless you combine them |
| Training on your own labels | Not possible<sup>[\[2\]](#references)</sup> | Possible, e.g. LoRA on your labelled comments. The SLM's main advantage |
| Data leaving your servers | It does | It doesn't |

**What "plus a guard model" adds.** A guard model such as Llama Guard or ShieldGemma checks text against its own fixed list of harm types, such as hate or violence<sup>[\[9\]](#references)[\[11\]](#references)</sup>. That list does not include spam, so here the guard only double-checks the harassment and hate side. It does not replace the classifier above.

**If you have labelled comments.** A small fine-tuned text classifier often beats prompting. For Thai it should be multilingual, for example XLM-RoBERTa. It trains straight on your labels: no prompt, no label trick, and it runs on a small GPU. That is the comparison to run against JEV in section 3.

The SLM code was not run: no GPU or local model runtime was available when this page was written. It shows the shape of the work, not measured results. *assumption*

### Rules and a model together

Most real systems use both. TypeSafe's own docs tell you to "combine the results with logic in your code"<sup>[\[3\]](#references)</sup> and suggest confidence thresholds of 0.7 and 0.3<sup>[\[5\]](#references)</sup>. Those thresholds are an if-else on top of JEV's output. This repo does the same in `comment-moderation/sections/common.py`: `flag <= low` means Auto-keep, `flag >= high` means Auto-flag, and anything between goes to Human review.

A common layout is three layers:

1.  **Rules first.** Cheap, deterministic checks catch the obvious cases (a known spam link, an empty comment).
2.  **The model only sees what the rules could not settle.** That lowers your monthly volume $N$, so every cost in section 2 drops with it.
3.  **Thresholds on the model's output** decide: act automatically, or send to a person.

**How to decide:** hand-label a sample (about 200 items is a reasonable start), or reuse the labelled set from section 3. Measure your rules' accuracy, and how many items they cover. If rules miss your target and every fix lowers another number, as in the example above, rules are not enough. If rules alone reach your accuracy target, stop and use no model. If they cover only some items with high accuracy, keep them as a pre-filter and send the rest to a model.

No external source for this section. It is ordinary engineering practice plus the two TypeSafe quotes above. Section 5 adds it as the first line of the decision rule.

## 1. Situations where JEV can't do the job

| Need | JEV (what TypeSafe says) | SLM + guard |
| --- | --- | --- |
| Write text, summarise, reply | No. "Jev is not trained to generate text. While you can force it to by chaining choices, this will not work well and will be very slow."<sup>[\[4\]](#references)</sup> | Yes |
| Multi-step reasoning | Limited. "If the question you want to ask would require extended reasoning ... decompose it. Ask each factor as a separate question, then combine the results with logic in your code."<sup>[\[3\]](#references)</sup> "A question about a property of a property or something that requires multiple hops of reasoning costs accuracy."<sup>[\[4\]](#references)</sup> | Yes, within the model's limits |
| Train on your own labels | No. "Jev is not fine-tuned or LoRA-adapted with customer data" and "the same weights serve every account."<sup>[\[2\]](#references)</sup> | Yes |
| Data cannot leave your servers | No on-prem or self-hosted option in the docs pages read. The docs offer "zero data retention (ZDR) for enterprise customers" and say "Jev is not trained on customer requests or responses."<sup>[\[2\]](#references)[\[6\]](#references)</sup> The /enterprise page was not checked. | Yes, self-hosted |
| Labels or a probability for a fixed set of options | Yes. "While Jev gives up string generation, it's optimized for structured outputs."<sup>[\[1\]](#references)</sup> | Possible, but you build the output format and calibration yourself |

## 2. Cost per item

For each item, the expected cost is (_derived_; it follows the expected-cost decision principle<sup>[\[14\]](#references)</sup>):

$$
C = c_{\text{call}} + P(\text{automatic answer wrong})\cdot c_{\text{err}} + P(\text{deferred})\cdot c_H
$$

-   $c_{\text{call}}$ is the API or GPU cost of one call.
-   $c_{\text{err}}$ is the cost of one wrong automatic answer.
-   $c_H$ is the cost of one item sent to a person or a slower system.

### 2.1 Inputs

| Input | Value | Source | Status |
| --- | --- | --- | --- |
| JEV input price | \$0.042 / 1M tokens, output free | "Input tokens: \$0.042 / MTok ... Output tokens: FREE"<sup>[\[1\]](#references)[\[2\]](#references)</sup> | *verified* |
| Input tokens per item $T$ (the input plus all questions in one call) | your number | Depends on your task. Measure it from the API's `usage` field. | *assumption* |
| GPU: AWS `g6.xlarge`, 1× NVIDIA L4, on-demand, us-east-1 | \$0.8048 / h ≈ \$587.50 / month | AWS's own page lists the L4 but no price<sup>[\[12\]](#references)</sup>. The price comes from a third-party price tracker<sup>[\[13\]](#references)</sup>. | *partial* |
| Can one L4 run an SLM plus a guard model at your volume? | unknown | Not measured. Benchmark it before deciding. | *assumption* |
| Engineering and operations time for self-hosting | not counted | Not counted below, so the SLM side is an _underestimate_ | *assumption* |
| Cost of one deferral $c_H$ | your number | No source. Section 2.3 solves for the break-even value instead. | *assumption* |

### 2.2 Price-only break-even (_derived_)

$$
N^*(T) = \frac{F_{\text{GPU}}}{T \cdot 0.042/10^6}
= \frac{\$587.50}{T \cdot 4.2\times10^{-8}}
\approx \frac{1.4 \times 10^{10}}{T}\ \text{items / month}
$$

| Tokens per item $T$ | Typical input (illustrative) | JEV cost / item | Break-even $N^*$ / month |
| --- | --- | --- | --- |
| 100 | A short text, one question | \$0.0000042 | ~140M |
| 500 | A message plus a few questions | \$0.000021 | ~28M |
| 1,000 | A ticket or email with context | \$0.000042 | ~14M |
| 5,000 | A long document or an agent trace | \$0.00021 | ~2.8M |
| 20,000 | Very long input | \$0.00084 | ~0.7M |

Below $N^*$, JEV is cheaper on price alone. Above it, one L4 is cheaper _only if_ it can keep up. At 14M items a month, that is about 5.4 items per second on average, with higher peaks. Shorter questions lower $T$ and raise $N^*$. Asking several questions in one call also lowers cost: TypeSafe's cookbook found that one call with N questions gives the same answers as N calls, and was cheaper and faster.<sup>[\[7\]](#references)</sup>

### 2.3 Deferrals and errors usually matter more than the price (_derived_)

Let $\Delta\text{err}$ and $\Delta\text{defer}$ be how much lower the SLM's error rate and deferral rate are. Let $\Delta F$ be its extra monthly cost (GPU minus JEV). The SLM wins when its savings beat that extra cost:

$$
\text{choose SLM} \iff N\,(\Delta\text{err}\cdot c_{\text{err}} + \Delta\text{defer}\cdot c_H) \;\gt\; \Delta F
\qquad\Rightarrow\qquad
c_H^{*} = \frac{\Delta F}{N\cdot\Delta\text{defer}} \quad(\text{if } \Delta\text{err}=0)
$$

Example below with $T = 1{,}000$ tokens per item, 1× L4, and an SLM that defers 2 percentage points fewer items.

| Items / month $N$ | JEV cost | $\Delta F$ | Break-even $c_H^{*}$ | Reading |
| --- | --- | --- | --- | --- |
| 100k | \$4.20 | \$583.30 | \$0.29 | The SLM pays off only if a deferral costs more than about 29 cents |
| 1M | \$42 | \$545.50 | \$0.027 | The SLM pays off if a deferral costs more than about 3 cents |
| 10M | \$420 | \$167.50 | \$0.0008 | Almost any deferral cost favours the SLM, if one GPU keeps up |
| any | — | — | n/a | If the SLM is _worse_ ($\Delta\text{defer} \lt 0$), JEV wins below $N^*$ |

So the deciding numbers are $\Delta\text{err}$ and $\Delta\text{defer}$. Only a labelled test can measure them.

## 3. The real cut point: measured accuracy and deferral rate

1.  Hand-label $n$ items from your real data.
2.  Run JEV and the SLM + guard on the **same** items.
3.  Compare the error rate at a fixed share of automatic answers, and the ECE. Use McNemar's test. Dietterich's comparison of tests for classifiers found McNemar's test has low type I error, and recommends it when each algorithm can be run only once.<sup>[\[15\]](#references)</sup>

Sample size per group for comparing two proportions, using the normal approximation (95% two-sided, 80% power, accuracy around 85%):<sup>[\[16\]](#references)</sup>

$$
n \approx \frac{(z_{0.975} + z_{0.8})^2\,\big[p_1(1-p_1) + p_2(1-p_2)\big]}{\Delta^2}
\approx \frac{(1.96 + 0.84)^2 \cdot 2 \cdot 0.85 \cdot 0.15}{\Delta^2}
$$

| Gap to detect $\Delta$ | $n$ per group | Meaning |
| --- | --- | --- |
| 10 points | ~200 | Enough only to catch large differences |
| 5 points | ~800 | Typical size for a serious model choice |
| 3 points | ~2,200 | Needed to separate close models |

This is the unpaired formula. A paired design (both systems on the same items) usually needs fewer. How many fewer depends on how often the two systems disagree, which you only learn by running them. The formula is the standard normal approximation. The cited calculator implements it<sup>[\[16\]](#references)</sup> but does not print the formula, so status is *partial*.

## 4. Things that move the cut point

| Factor | Favours | Evidence |
| --- | --- | --- |
| Your label set vs guard model categories | Depends | **Built-in categories:** off-the-shelf guard models cover _safety harms_ only.<br><br>• Llama Guard 3: 14 categories, such as S1 Violent Crimes, S10 Hate and S13 Elections.<sup>[\[9\]](#references)</sup><br>• ShieldGemma: sexually explicit content, hate speech, dangerous content, harassment, violence, and obscenity and profanity.<sup>[\[11\]](#references)</sup><br>**Other label sets:** for intent, routing, triage, sentiment, spam or topic, the guard model does not apply off the shelf. The SLM must do the classification itself, with your prompts, labels and calibration. Llama Guard supports "zero-shot or few-shot prompting with diverse taxonomies",<sup>[\[10\]](#references)</sup> but you have to test custom categories yourself. |
| Low-resource languages | Test first | The independent preprint reports JEV's accuracy falling in many low-resource languages.<sup>[\[8\]](#references)</sup> It tested `jev-1.13.0`. Version 1.14 claims "Better multilingual support".<sup>[\[17\]](#references)</sup> |
| Many yes/no labels per item (multi-label `noul`) | SLM (slightly) | Preprint ECE for multi-label `noul`: JEV 0.168 vs Qwen 0.119, lower is better.<sup>[\[8\]](#references)</sup> Single `noul` and `choice` were better calibrated with JEV. |
| Option order | Test first | "Jev leans toward the option that comes first." TypeSafe's fix: "reorder the options to double check that the answer stays consistent."<sup>[\[4\]](#references)</sup> |
| Speed | JEV | "End-to-end response time is 70ms-500ms."<sup>[\[1\]](#references)</sup> This is the vendor's own measurement ("run from our laptops on the West Coast"). SLM + guard needs two model passes on your own hardware. |
| Thresholds | Either | TypeSafe: "Good starting thresholds are 0.7 and 0.3 ... Give the band between 0.3 and 0.7 its own outcome in code."<sup>[\[5\]](#references)</sup> To set them from your own costs, see section 7 of the [math page](./hallucination-math.md). |
| Version drift | SLM | "An alias moves when a new release ships, so its answers can change without any change to your code." Their advice: "send that version's ID instead of the alias."<sup>[\[2\]](#references)</sup> A self-hosted SLM changes only when you change it. |
| Rate limits | Check | "Limits are measured in tokens per second and requests per second." "Higher limits are available on custom and enterprise plans."<sup>[\[2\]](#references)</sup> A self-hosted SLM is limited only by your hardware. |

## 5. Decision rule (_derived_ from sections 0–3)

```
if rules alone hit your accuracy target on labelled data:              no model (if-else / regex)
# otherwise keep rules as a pre-filter and send the rest below
elif needs text output / multi-step reasoning / fine-tuning / on-prem: SLM + guard
elif labelled test: N·(Δerr·c_err + Δdefer·c_H) > ΔF:                   SLM + guard
elif N > N*(T) ≈ 1.4e10 / T and your GPUs keep up:                      SLM + guard (on price)
else:                                                                  JEV
```

The same rule as a flowchart:

![slm-vs-jev-decision flowchart](charts/img/slm-vs-jev-decision.png)

Source: [charts/src/slm-vs-jev-decision.mmd](charts/src/slm-vs-jev-decision.mmd)

If you already own the GPU (_derived_): the fixed cost $\Delta F$ is no longer the \$587.50/month rental. It shrinks to power, your team's time to run the model, and whatever else the GPU could be doing. $N^*$ falls with it, so the price branch points to self-hosting much sooner. The labelled test (section 3) still decides on accuracy.

For fixed-answer tasks below $N^*(T)$, JEV wins on price. It also wins overall, unless a labelled test shows the SLM makes meaningfully fewer errors or deferrals. Run that labelled test on your own data before you choose.

## References

| # | Source | Used for | Status |
| --- | --- | --- | --- |
| 1 | [TypeSafe, "Introducing System One models and Jev" (blog)](https://typesafe.ai/blog/introducing-system-one-models-and-jev) | Price, output free, 70–500 ms, gives up string generation | *verified* 2026-11-06 |
| 2 | [TypeSafe docs: Models](https://docs.typesafe.ai/models.md) | Price, same weights, no fine-tuning, not trained on requests, alias drift, rate limits | *verified* 2026-11-06 |
| 3 | [TypeSafe docs: Introduction](https://docs.typesafe.ai/introduction.md) | Decompose multi-step questions | *verified* 2026-11-06 |
| 4 | [TypeSafe docs: Model jaggedness](https://docs.typesafe.ai/model-jaggedness.md) | No text generation, multi-hop cost, first-option bias | *verified* 2026-11-06 |
| 5 | [TypeSafe docs: Confidence](https://docs.typesafe.ai/confidence.md) | 0.7 / 0.3 thresholds | *verified* 2026-11-06 |
| 6 | [TypeSafe docs: Legal](https://docs.typesafe.ai/legal.md) | ZDR for enterprise. No on-prem mention. | *verified* 2026-11-06 (the /enterprise page was not read) |
| 7 | [TypeSafe cookbook: Parallel questions](https://docs.typesafe.ai/cookbooks/parallel_questions) | One call for N questions | *partial* not re-read today |
| 8 | [Deußer et al. 2026, "Evaluating and Benchmarking the System One Model Jev", arXiv:2609.37647](https://arxiv.org/abs/2609.37647) | ECE by question type, low-resource languages | *partial* preprint, not peer-reviewed. Read by the earlier research agent, not re-read today. |
| 9 | [Meta, Llama Guard 3 model card](https://www.llama.com/docs/model-cards-and-prompt-formats/llama-guard-3/) (redirects to dev.meta.ai) | Categories S1–S14 | *verified* 2026-11-06 |
| 10 | [Inan et al. 2023, "Llama Guard", arXiv:2312.06674](https://arxiv.org/abs/2312.06674) | Custom taxonomies through prompting | *verified* 2026-11-06 |
| 11 | [Zeng et al. 2024, "ShieldGemma", arXiv:2407.21772](https://arxiv.org/abs/2407.21772) | Six harm types, 2B–27B, outputs P(violation) | *verified* 2026-11-06 |
| 12 | [AWS, Amazon EC2 G6 instances](https://aws.amazon.com/ec2/instance-types/g6/) | `g6.xlarge` = 1× NVIDIA L4 | *verified* (the page shows no price) |
| 13 | [Holori, AWS g6.xlarge price (us-east-1)](https://calculator.holori.com/aws/ec2/g6.xlarge/us-east-1); also [DoiT](https://www.doit.com/compute/spot/us-east-1/g6.xlarge) | \$0.8048/h on-demand, ~\$587.50/month | *partial* third-party. Confirm in the [AWS Pricing Calculator](https://calculator.aws/). |
| 14 | [Elkan 2001, "The Foundations of Cost-Sensitive Learning", IJCAI, pp. 973–978](https://mlanthology.org/ijcai/2001/elkan2001ijcai-foundations) | Expected-cost decision principle | *partial* abstract only |
| 15 | [Dietterich 1998, "Approximate Statistical Tests for Comparing Supervised Classification Learning Algorithms", Neural Computation 10(7):1895–1923](https://doi.org/10.1162/089976698300017197) | McNemar's test for comparing two classifiers | *partial* abstract only |
| 16 | [MedCalc, Sample size: comparison of proportions](https://www.medcalc.org/en/manual/sample-size-comparison-of-proportions.php), citing Machin et al. 2009, _Sample Size Tables for Clinical Studies_, 3rd ed., Wiley-Blackwell | Per-group sample size for two proportions | *partial* the calculator is per group but does not print the formula |
| 17 | [TypeSafe docs: Changelog](https://docs.typesafe.ai/changelog.md) | Jev 1.14 "Better multilingual support" | *partial* read by the earlier research agent, not re-read today |
| 18 | [hallucination-mitigation-vs-jev.md](./hallucination-mitigation-vs-jev.md) · [hallucination-math.md](./hallucination-math.md) | Background and full literature list | Companion notes |
