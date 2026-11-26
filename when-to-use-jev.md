# When to use Jev AI

Use Jev when the answer comes from a **fixed set** (yes/no, one label, a score) and code acts on it straight away. Don't use it when the task needs written text, long reasoning, or data that must stay in-house.

[Insert figure: Which tool? decision flowchart]

## Good fits and bad fits

| Task | Example | Jev? | Question type |
|---|---|---|---|
| Yes/no gate | Is this comment spam? Is this tool call risky? | Yes | `noul` |
| Classify or route | Which team gets this ticket? Which LLM should answer? | Yes | `choice` |
| Score or rank | How harmful is this, None to Severe? How relevant is this document? | Yes | `score` |
| Check another model's output | Does the document support this claim? | Yes | `noul` / `choice` |
| Label a large table | Tag 100k rows by topic | Yes | any |
| Write text | Summarise, reply to a customer | **No.** Jev is "not trained to generate text" ([docs](https://docs.typesafe.ai/model-jaggedness.md)) | - |
| Multi-step reasoning | "Is this a refund, and is it over policy?" | **Only if split** into separate questions, combined in code ([docs](https://docs.typesafe.ai/introduction.md)) | - |
| Learn from our own labels | Fine-tune on our past decisions | **No.** The same weights serve every customer ([docs](https://docs.typesafe.ai/models.md)) | - |
| Data that can't leave our servers | Private customer records | **No** on-prem option in the docs I read; zero data retention for enterprise only ([docs](https://docs.typesafe.ai/legal.md)) | - |
| Rules already work | Contains a URL, exact blocklist match | **No model needed** | - |

## Where Jev sits next to an LLM

Jev usually makes small decisions around an LLM ([Example use cases](https://docs.typesafe.ai/concepts/use-case-map.md)):

- **Screen:** a cheap `noul` filters items before the LLM ([Patterns](https://docs.typesafe.ai/patterns.md)).
- **Route:** a `choice` picks the LLM or tool ([LangChain](https://github.com/langchain-ai/langchainjs/tree/main/libs/providers/langchain-typesafe), [OpenRouter](https://openrouter.ai/~typesafe)).
- **Guard:** a `noul` checks the LLM's input or output ([cookbook](https://docs.typesafe.ai/cookbooks/llm_guardrails.md), [Cognetti 2026](https://arxiv.org/abs/2611.08845)).

Code acts on Jev's probability with a **confidence band**: confident answers are automatic, unsure ones go to a person. TypeSafe suggests starting at 0.7 / 0.3 ([Confidence](https://docs.typesafe.ai/confidence.md)). The share sent to a person depends on content: 4-6% on calm videos, 64-72% on heated political ones in our app.

[Insert figure: Where Jev sits next to an LLM, and the confidence band]

## "We already own a GPU and an SLM. Why pick Jev?"

- **An owned GPU is not free.** It still costs power, team time to run and monitor the model, and the other work the GPU could be doing. Even so, the price per call is close to zero, so **on price alone the SLM often wins.**
- **Jev's case is less work, not lower price.** It returns a typed answer with a probability for every option. With an SLM we build the output format, the guard and the calibration ourselves. In one preprint, Jev's probabilities were generally better calibrated than two open models, Qwen3.8-27B and Gemma-4-E4B ([Deußer et al. 2026](https://arxiv.org/abs/2609.37647), not peer-reviewed).
- **Nothing to host.** TypeSafe quotes 70-500 ms per call ([launch post](https://typesafe.ai/blog/introducing-system-one-models-and-jev)). Rate limits apply.
- **The SLM wins when** we need text, fine-tuning, data kept in-house, or very high volume that our GPU already handles.
- **Pin Jev's version.** The `jev-latest` alias moves with each release, so answers can change without any change to our code. TypeSafe advises sending a version ID instead ([docs](https://docs.typesafe.ai/models.md)).
- **It is not either/or.** Jev can take the fixed-answer tasks while the GPU keeps the SLM for the text work.

[Insert figure: Owned GPU + SLM vs Jev: what each option costs]
