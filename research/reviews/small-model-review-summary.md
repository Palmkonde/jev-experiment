# OpenThai, and a review summary with p95 under 200 ms

Research date: 2026-12-08. Web pages, prices and model lists were read on this date.

This note continues [delivery-sentiment-analysis.md](./delivery-sentiment-analysis.md). Read that one for how delivery apps summarise reviews, how to check sentiment labels, and the larger models and APIs. Its section 4 names old file paths: `intent-search` has since moved to Next.js and TypeScript (`src/lib/jev.ts`, `src/server/db.ts`, `src/app/api/`, `src/components/restaurantPage.tsx`).

Labels used below:

- *verified*: I read the source that owns the claim.
- *partial*: I saw only search-result text, or only part of the source.
- *unverified*: I could not check it.
- *derived*: I calculated it. The calculation is shown.
- *my inference* / *my recommendation*: my own judgement, not a fact from a source.

Nothing here was run on a model. No model weights were downloaded and no paid API was called. For token counts only, I downloaded five `tokenizer.json` files to a temporary folder outside the repo (section 2.1).

## Short summary

- **"OpenThai" is now the new name of OpenThaiGPT.** The project was renamed on 19 July 2026 ([rename notice](https://openthai.ai/openthai-rebranding)). iApp Technology develops it, with the association AIEAT. *verified*
- **Small OpenThai models exist.** Two matter here: **OpenThai 2.1 Bolt E4B** (writes text, "8B parameters, 4B effective") and **OpenThai-SystemOne** (0.8B, answers typed questions like Jev, writes no text).
- **No published sentiment or summary score exists for the OpenThai text writer.** SystemOne has Thai sentiment numbers, and they are weak on social media text (51.6% accuracy).
- **Live generation in under 200 ms is very tight.** At 200 ms, published speeds of small models allow about 0 to 66 output tokens (*derived* from averages, not p95). A two-sentence Thai summary needs about 25 to 65 tokens, depending on the tokenizer. I found **no published p95** for this task.
- **On this laptop (Apple M2, 16 GB) live generation under 200 ms is not realistic** (*my inference*).
- **My recommendation:** make the summary **when reviews change**, save it, and only **read** it at page view. Start with a **template** built from aspect counts. Add a small model as an offline writer later. Then "p95 under 200 ms" is a database and web server target, not a model target.
- **Ask the supervisor first** what 200 ms measures (section 7).

## 1. "OpenThai"

### 1.1 What is under this name

| Name | What it is | Status | Is it the one meant? |
|---|---|---|---|
| **OpenThai** ([openthai.ai](https://openthai.ai/intro), HF [`iapp`](https://huggingface.co/iapp) and [`openthaigpt`](https://huggingface.co/openthaigpt)) | The renamed OpenThaiGPT project. Text, vision, speech, OCR and Thai NLP models. | Very active. Releases in the last week. | **Most likely** (*my inference*) |
| **OpenThaiGPT** | The old name. Versions 1.0 to 1.6 and R1 keep it ([rename notice](https://openthai.ai/openthai-rebranding)). | Downloadable. New work uses "OpenThai". | Likely, if the supervisor uses the old name |
| **OpenThaiLLM** (NECTEC): [Prebuilt-7B](https://huggingface.co/nectec/OpenThaiLLM-Prebuilt-7B), [DoodNiLT-7B](https://huggingface.co/nectec/OpenThaiLLM-DoodNiLT-V1.0.0-Beta-7B) | A separate NECTEC model line | Last changed Nov 2024. NECTEC's newer models are named [Pathumma](https://huggingface.co/nectec). | Unlikely |
| [JonusNattapong/OpenThai-NER](https://huggingface.co/JonusNattapong/OpenThai-NER) | A person's named-entity model | Small | No |
| OpenThaiRAG, OpenThaiOCR and many GitHub demos | Tools around the models above | Mixed | No |

The rename notice gives two reasons: OpenAI opposed the "GPT" trademark, and the old logo used the national flag. The project stays free and open ([rename notice](https://openthai.ai/openthai-rebranding)). *verified*

### 1.2 Versions

| Version | When | Base model | Size | Licence |
|---|---|---|---|---|
| OpenThaiGPT 0.1 and 1.0 alpha/beta | 2023 | various | 7B, 13B ([HF list](https://huggingface.co/openthaigpt)) | not checked |
| [1.0.0](https://huggingface.co/openthaigpt/openthaigpt-1.0.0-7b-chat) | 8 Apr 2024 | LLaMA 2 | 7B, 13B, 70B | llama2 |
| [1.5](https://huggingface.co/openthaigpt/openthaigpt1.5-7b-instruct) ([paper](https://arxiv.org/abs/2411.07238)) | Sep to Oct 2024 | Qwen2.5 | 7B, 14B, 72B | Qwen licence on the card |
| [1.6](https://huggingface.co/openthaigpt/openthaigpt-1.6-72b-instruct) and [R1](https://huggingface.co/openthaigpt/openthaigpt-r1-32b-instruct) | repos from Mar 2025 | Qwen family | 72B, 32B | Qwen licence on the card |
| [ThaiLLM-8B v0.7.2](https://huggingface.co/openthaigpt/openthaigpt-thaillm-8b-instruct-v0.7.2-research-preview) | Dec 2025 | ThaiLLM-8B / Qwen3-8B | 8B | Apache-2.0, research preview |
| [Chinda 4B](https://huggingface.co/iapp/chinda-qwen3-4b) (iApp, shown as "OpenThai Chinda 4B") | repo May 2025 | Qwen3-4B | 4.0B | Apache-2.0 |
| [2.0](https://huggingface.co/iapp/openthai2.0-qwen3.8-27b) | 27 Aug 2026 ([launch](https://iapp.co.th/en/blog/openthai2p0-launch)) | Qwen3.8-27B | 27B | Apache-2.0 |
| [2.0 Legal](https://huggingface.co/iapp/openthai2.0-legal-thaillm-nemotron-3-nano-30b-a3b) | repo Jul 2026 | Nemotron 3 Nano | 30B-A3B | not checked |
| [**SystemOne**](https://huggingface.co/iapp/OpenThai-SystemOne) v0.3 | 22 Sep 2026 | Qwen3.5-0.8B | **0.8B** | Apache-2.0 |
| [2.1 Bolt 74B](https://huggingface.co/iapp/OpenThai2.1-Nemotron-3.5-Bolt-74B-A9B) | repo Oct 2026 | Nemotron 3.5 Bolt 74B | 74B (9B active) | OpenMDW-1.1 |
| [**2.1 Bolt E4B**](https://huggingface.co/iapp/OpenThai2.1-Nemotron-3.5-Bolt-E4B) | 11 and 15 Nov 2026 | NVIDIA Nemotron 3.5 Bolt E4B (made from Gemma 4 E4B) | **7.9B total, "4B effective"** | OpenMDW-1.1 |
| [2.2](https://huggingface.co/iapp/OpenThai2.2-Qwen4-35b-a3b) (2.2.1) | 7 Dec 2026 | Qwen4-35B-A3B | 35B (3B active) | Apache-2.0 |

Also: OCR, speech-to-text and [NLP Core Lite](https://huggingface.co/iapp/OpenThai2.0-NLP-Core-Lite) (sentence and word splitting, part of speech, entities; 26.5M parameters; CPU; CC BY-SA 4.0). NLP Core Lite has no sentiment or summary task.

**Licence warning.** The site's [licence page](https://openthai.ai/license) says all OpenThaiGPT models are Apache-2.0 and commercial use is allowed. Several model cards say otherwise (llama2, Qwen, OpenMDW-1.1). Follow the model card, and ask a lawyer before commercial use (*my recommendation*). The [1.5 card](https://huggingface.co/openthaigpt/openthaigpt1.5-7b-instruct) says commercial use is allowed, with a separate licence needed above 100 million monthly users. The [NVIDIA base card](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16) says it is ready for commercial use.

### 1.3 The small OpenThai models in detail

**OpenThai 2.1 Bolt E4B** ([card](https://huggingface.co/iapp/OpenThai2.1-Nemotron-3.5-Bolt-E4B), [GGUF card](https://huggingface.co/iapp/OpenThai2.1-Nemotron-3.5-Bolt-E4B-GGUF)) *verified*

- Thai benchmarks, thinking off, by the vendor: ThaiExam 67.3, OpenThaiEval 68.0, IFEval-TH 79.5, MT-Bench-Thai 6.05 (judged by their own model).
- The card says the difference from the NVIDIA base is noise. The training mainly adds the OpenThai identity.
- Sentiment or summary score: **none published**.
- Run: vLLM, or llama.cpp with GGUF (Q4_K_M 5.30 GB, Q8_0 7.97 GB). There is also an [NVFP4](https://huggingface.co/iapp/OpenThai2.1-Nemotron-3.5-Bolt-E4B-NVFP4) build. I saw no official Ollama or MLX build.
- Set `--reasoning off` in llama-server. Without it the server turns thinking on, which adds many tokens.
- Vendor smoke tests on a 32-thread CPU: 125 tokens in 5.1 s, 283 tokens in 11.0 s. That is about 25 tokens/s (*derived*: 283 / 11.0 = 25.7). One run each, not p95.
- Hosted API: none found for this model.

**OpenThai-SystemOne** ([card](https://huggingface.co/iapp/OpenThai-SystemOne), [docs](https://iapp.co.th/en/docs/llm/openthai-systemone)) *verified*

- Writes no text. Input is a state and typed questions (`choice`, `score`, `noul`). Output is probabilities.
- The card says the request and reply shape copies TypeSafe's `POST /v1/systemone`. It is not a TypeSafe product. So `intent-search/src/lib/jev.ts` could point to it with small changes (*my inference*, untested).
- Vendor Thai results (not independent): Wongnai review stars 63.5% (n = 6,203). Wisesight 4-class sentiment **51.6%, macro-F1 0.448** (n = 2,671, held out). The card calls this its weakest Thai set. Compare the fine-tuned WangchanBERTa numbers in the earlier note, section 5.2. The setups differ.
- Run: its own Python package or `transformers`; Ollama 0.35 or newer (812 MB Q8_0, 529 MB Q4_K_M); [GGUF](https://huggingface.co/iapp/OpenThai-SystemOne-Ollama); MLX builds on [HF](https://huggingface.co/iapp).
- Hosted API: 0.002 IC per request, up to 5 requests a second and 100 a minute. IC costs 1.25 THB before VAT at the base rate ([pricing](https://iapp.co.th/en/pricing)), so 1,000 requests cost 2.5 THB (*derived*: 1,000 × 0.002 × 1.25). The docs page says it was free until pricing started on 1 December 2026.
- Latency is in section 4.

**Chinda 4B** ([card](https://huggingface.co/iapp/chinda-qwen3-4b)): older (2025). Vendor scores: OpenThaiEval 0.651, IFEval-TH 0.683. Run with vLLM, [GGUF](https://huggingface.co/iapp/openthai-chinda-v1.0-qwen3-4b-gguf) (2.5 GB) or [Ollama](https://ollama.com/iapp/chinda-qwen3-4b). No sentiment or summary score.

### 1.4 Larger OpenThai models (not "small")

- [2.2 card](https://huggingface.co/iapp/OpenThai2.2-Qwen4-35b-a3b): ThaiExam 73.3, OpenThaiEval 75.7 (thinking off). vLLM, GGUF (from 28.9 GB), MLX 4-bit (31.5 GB). Too large for a 16 GB laptop.
- Hosted: only **2.0** has a documented text route ([docs](https://iapp.co.th/en/docs/llm/openthai2p0)): 0.01 IC per 1,000 input tokens, 0.02 IC per 1,000 output tokens, 30 requests a minute. At 1.25 THB per IC that is 12.5 and 25 THB per million tokens (*derived*). No retirement notice seen.
- The [1.5 7B card](https://huggingface.co/openthaigpt/openthaigpt1.5-7b-instruct) offers GGUF, vLLM and Ollama, and lists a free third-party API. Whether that API still works is *unverified*.

## 2. Latency math

For one request:

```
latency = network + app work + TTFT + (N - 1) / r

TTFT = queue wait + reading the prompt (prefill)
N    = output tokens
r    = output tokens per second for this one request, under the load
```

[Groq's latency guide](https://console.groq.com/docs/production-readiness/optimizing-latency) uses the same parts. *verified*

Rules:

- **p95** means 95 of 100 requests are at or under this time. Calculate it from the **total time of each request**. Do not add the p95 of each part.
- State the load: how many requests run at the same time, input length, output length.
- Rearranged: `N max ≈ (0.200 - TTFT - overhead) × r`.
- Load matters. On one H100, OpenThai 2.2 writes 161 tokens/s for one request, and 2,106 tokens/s in total for 32 requests ([card](https://huggingface.co/iapp/OpenThai2.2-Qwen4-35b-a3b)). That is about 66 tokens/s each (*derived*: 2,106 / 32). This model is not small. It only shows the effect.

### 2.1 How many tokens is a Thai summary

Tokens per Thai character differ a lot by tokenizer. I counted two texts that **I wrote**, with the candidates' `tokenizer.json` from Hugging Face and the `tokenizers` library already in `intent-search/bge-m3-vs-jev/.venv`. No model ran. No special or chat-template tokens are counted.

- Summary example, 111 characters:

  > ลูกค้าส่วนใหญ่ชมว่าอาหารอร่อยและให้เยอะ ราคาคุ้มค่า แต่บางรีวิวบอกว่าส่งช้าในช่วงเย็น และมีน้ำซุปหกจากกล่องบ้าง

- Eight short invented reviews joined by line breaks, 277 characters, with some slang and English.

| Tokenizer file | Summary: tokens (per character) | Reviews: tokens (per character) |
|---|---|---|
| [Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B) | 26 (0.23) | 91 (0.33) |
| [Gemma 4 E2B](https://huggingface.co/google/gemma-4-E2B-it) and [E4B](https://huggingface.co/google/gemma-4-E4B-it) | 37 (0.33) | 117 (0.42) |
| [Nemotron 3.5 Bolt E4B](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16) | 37 (0.33) | 117 (0.42) |
| [Typhoon 2.5 4B](https://huggingface.co/typhoon-ai/typhoon2.5-qwen3-4b) (Qwen3 base) | 63 (0.57) | 163 (0.59) |

This is a very small sample. Count again on real review text. For comparison, the [JAI-1 paper](https://arxiv.org/html/2510.08620) (Table 1) reports 0.34 for Gemma 3, 0.47 for Llama 3 and 0.55 for Qwen 3 on a larger Thai set.

So the example summary needs **26 to 63 output tokens**. If TTFT is 50 ms, the model must write at 173 to 420 tokens/s (*derived*: 26 / 0.15 and 63 / 0.15). This leaves nothing for the network or the app.

Input grows with the number of reviews. At about 15 tokens per short review (*derived*: 117 / 8, Gemma 4), 50 reviews are about 730 tokens before the instructions. Real reviews are often longer (*my inference*).

### 2.2 What fits in 200 ms

These use published speeds from section 4. They assume **zero** network and app time, so they are optimistic. They come from averages or from numbers with no stated statistic. **They are not p95.** A p95 will be worse.

| Hardware and model | Calculation (*derived*) | Max output tokens |
|---|---|---|
| H200, SEA-LION E2B, FP8 | 0.2 × 331.4 | about 66 |
| H200, SEA-LION E2B, BF16 | 0.2 × 283.8 | about 56 |
| H200, SEA-LION E4B, BF16 | 0.2 × 198.4 | about 39 |
| RTX PRO 6000, Bolt E4B, no drafter | 0.2 × 126.5 (TTFT not given) | at most 25 |
| RTX PRO 6000, Bolt E4B, with drafter | 0.2 × 302.0 (TTFT not given) | at most 60 |
| MacBook Pro M4 Max GPU, Gemma 4 E2B | (0.2 - 0.1) × 160 | about 16 |
| RTX 4090, Gemma 4 E2B (LiteRT) | (0.2 - 0.1) × 143 | about 14 |
| M4 Max GPU, Gemma 4 E4B | TTFT 0.4 s | 0 |
| RTX 5070, Bolt E4B, 3K-token prompt | TTFT 548 ms | 0 |
| Apple M2 10-core GPU, LLaMA 7B Q4 | reading 1,024 tokens: 1,024 / 179.57 = 5.7 s | 0 |

The H200 rows use no "- TTFT" term, because that source's tokens/s already includes TTFT.

**Reading (*my inference*):** a short summary can fit only on a data-centre GPU, with a short prompt, a small output and low load. On a laptop or consumer GPU it does not fit in these tests. A summary of many reviews has a long prompt, which makes TTFT longer.

## 3. Small candidates (about 4B and under)

### 3.1 Models that write text

"E2B" and "E4B" models have more total parameters than the name suggests.

| Model | Size (total) | Thai | Licence | Run | SEA-HELM Thai: overall / summary / sentiment |
|---|---|---|---|---|---|
| [Nemotron-SEA-LION-v5-E4B](https://huggingface.co/aisingapore/Nemotron-SEA-LION-v5-E4B) (Nov 2026) | 8.0B ("4B effective") | Listed | MIT tag; base is OpenMDW-1.1 | vLLM, SGLang, [GGUF](https://huggingface.co/aisingapore/Nemotron-SEA-LION-v5-E4B-GGUF) | 65.3 / 23.4 / 38.8 |
| [Gemma-SEA-LION-v5-E2B](https://huggingface.co/aisingapore/Gemma-SEA-LION-v5-E2B) (Nov 2026) | 5.1B ("2.3B effective") | Listed | MIT tag; base Gemma 4 is Apache-2.0 | vLLM, SGLang, [GGUF](https://huggingface.co/aisingapore/Gemma-SEA-LION-v5-E2B-GGUF) (Q4_K_M language file 3.43 GB) | 59.0 / 22.5 / 37.8 |
| [Nemotron 3.5 Bolt E4B](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-BF16) (base of OpenThai Bolt E4B) | 8.0B ("4B effective") | Card lists `th` | OpenMDW-1.1 | vLLM; [4 GB build](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Bolt-E4B-4GB) | 59.2 / 23.3 / 32.9 |
| OpenThai 2.1 Bolt E4B | 7.9B | Yes | OpenMDW-1.1 | vLLM, GGUF | not listed |
| [Gemma 4 E4B](https://huggingface.co/google/gemma-4-E4B-it) | 8.0B | "35+ languages"; I saw no list naming Thai | Apache-2.0 | many | 58.5 / 22.6 / 35.6 |
| [Gemma 4 E2B](https://huggingface.co/google/gemma-4-E2B-it) | 5.1B | same | Apache-2.0 | many | 52.6 / 12.2 / 35.4 |
| [Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B) (also [2B](https://huggingface.co/Qwen/Qwen3.5-2B), [0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B)) | 4.7B (2.3B, 0.9B) | "201 languages"; Thai not checked on the card | Apache-2.0 | many | 58.5 / 22.3 / 34.9 (4B only) |
| [Typhoon 2.5 4B](https://huggingface.co/typhoon-ai/typhoon2.5-qwen3-4b) (Sep 2025) | 4.0B | Thai-focused | Apache-2.0 | transformers, [GGUF](https://huggingface.co/typhoon-ai/typhoon2.5-qwen3-4b-gguf) | not listed |
| [Typhoon 2.1 4B](https://huggingface.co/typhoon-ai/typhoon2.1-gemma3-4b) | 3.9B | Thai-focused | Gemma | | not listed |
| [Typhoon 2 1B / 3B](https://huggingface.co/typhoon-ai/llama3.2-typhoon2-1b-instruct) (Dec 2024) | 1.2B / 3.2B | Thai-focused | llama3.2 | | not listed |

Scores are from the [SEA-HELM Thai page](https://leaderboard.sea-lion.ai/detailed/TH) (updated 24 Nov 2026), *verified* from its page data. They are SEA-HELM scores, not accuracy. The summary task uses [XL-Sum](https://docs.sea-lion.ai/benchmarks/sea-helm) (**news**, 1 or 2 sentences), scored with ROUGE-L ([paper](https://arxiv.org/html/2502.14301v2)). It is **not** review summarising. The summary scores of most 4B models are within about 1 point, with overlapping intervals.

I saw no newer Typhoon general model under 4B on [Hugging Face](https://huggingface.co/typhoon-ai), and no Qwen4 small model on [Qwen's list](https://huggingface.co/Qwen).

**Thinking mode:** SEA-LION v5 turns thinking on by default ([card](https://huggingface.co/aisingapore/Gemma-SEA-LION-v5-E2B)). Turn it off for any latency test. I did not check which mode the SEA-HELM scores used.

### 3.2 Thai summary models (seq2seq) and extractive methods

| Option | Facts | Problem |
|---|---|---|
| [csebuetnlp/mT5_multilingual_XLSum](https://huggingface.co/csebuetnlp/mT5_multilingual_XLSum) | Thai ROUGE-1/2/L 37.40 / 17.28 / 28.88 (self-reported). Weights file 2.33 GB. | News. No licence tag on the model. The [XL-Sum data](https://github.com/csebuetnlp/xl-sum) is non-commercial (CC BY-NC-SA 4.0). |
| [thanathorn/mt5-cpe-kmutt-thai-sentence-sum](https://huggingface.co/thanathorn/mt5-cpe-kmutt-thai-sentence-sum) | mT5-base, student project, 2022 | Card says **not** for paragraph text. No licence tag. |
| [StelleX/mt5-base-thaisum](https://huggingface.co/StelleX/mt5-base-thaisum-text-summarization) | mT5-base, 582M parameters, self-reported ROUGE-L 0.43 | No licence tag. Card example uses 15 beams, which is slow (*my inference*). |
| [PyThaiNLP `summarize`](https://github.com/PyThaiNLP/pythainlp/blob/dev/pythainlp/summarize/core.py) | Default engine `frequency`: picks the sentences with the most frequent words. No model. Apache-2.0 library. | Copies sentences. Cannot say "most customers". |
| Sentence splitting: [NLP Core Lite](https://huggingface.co/iapp/OpenThai2.0-NLP-Core-Lite) | Vendor: about 25,000 characters per second on one CPU thread for sentences | Split only. 2,000 characters take about 80 ms (*derived*: 2,000 / 25,000). |

None of the seq2seq models was trained on reviews, as far as their cards say. They summarise **one** text, not many opinions (*my inference*). I found no latency number for any of them.

## 4. Published speed numbers

Only first-party sources. **None gives a p95.**

| Source | Model | Hardware | Load / lengths | TTFT | Speed | Statistic |
|---|---|---|---|---|---|---|
| [SEA-LION FP8 card](https://huggingface.co/aisingapore/Gemma-SEA-LION-v5-E2B-FP8) | E2B BF16 / FP8 / INT4 | 1 × H200, vLLM, GuideLLM | concurrency, input and output length **not stated**; 120 s run; localhost | 0.01 / 0.01 / 0.02 s | 283.8 / 331.4 / 291.2 t/s | **mean** ± SD. t/s = output tokens / total request time |
| [SEA-LION INT4 card](https://huggingface.co/aisingapore/Nemotron-SEA-LION-v5-E4B-INT4) | E4B BF16 / FP8 / INT4 | same | same | 0.01 / 0.02 / 0.02 s | 198.4 / 211.8 / 226.9 t/s | **mean** |
| [NVIDIA report](https://arxiv.org/html/2611.20771), Table 11 | Bolt E4B BF16, thinking off | RTX PRO 6000, one GPU, NIM | concurrency 1 and 8; max 1,024 output | not given | 126.5 and 117.8 t/s; with drafter 302.0 and 273.3 | **mean**. Mean request latency 1.4 to 3.7 s |
| [NVIDIA page](https://research.nvidia.com/labs/nemotron/Nemotron-3.5-Bolt-E4B-4GB/) | Bolt E4B Q4_K_M | RTX 5070 12 GB, llama.cpp | batch 1; 3,000 in / 50 out | 548 ms | 133.4 t/s | not stated |
| same | same | Jetson AGX Orin | same | 3,687 ms | 24.0 t/s | not stated |
| [LiteRT E2B card](https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm) | Gemma 4 E2B | MacBook Pro M4 Max, GPU / CPU | 1,024 in / 256 out | 0.1 / 1.1 s | 160.2 / 41.6 t/s | not stated; warm caches, load time excluded |
| same | same | RTX 4090 | same | 0.1 s | 143.4 t/s | not stated |
| [Google LiteRT-LM page](https://developers.google.com/edge/litert-lm/models/gemma-4) | Gemma 4 E4B | M4 Max GPU | see E2B card | 0.4 s | 101 t/s | not stated. The page labels the E2B Mac row "M4", the card says "M4 Max". |
| [llama.cpp Apple table](https://github.com/ggml-org/llama.cpp/discussions/4167) | **LLaMA 7B** Q4_0 | **M2, 10 GPU cores** | batch 1; 512 prompt, 128 output | prefill 179.57 t/s | 21.91 t/s | mean ± SD. Old build (Nov 2023) |
| [SystemOne card](https://huggingface.co/iapp/OpenThai-SystemOne) | SystemOne 0.8B (labels only) | H100 | batch 1; 3 questions, 166 tokens | n/a | about 40 ms | not stated |
| same | same | MacBook M3 Max (MPS) | same | n/a | 154 ms | not stated |
| same, Ollama table | same, Q8_0 | idle H100 | 1 / 3 Thai questions | n/a | 23 / 136 ms | **median**, end to end |

All rows were read by me (*verified*).

### 4.1 This machine

Read with `sysctl` and `system_profiler`: **Apple M2, 8 CPU cores (4 fast + 4 efficient), 10 GPU cores, 16 GB memory**, macOS 26.6.2. `ollama` and `llama-server` are not installed.

(*my inference*)

- It can probably hold: SystemOne (0.8 GB), Chinda or Typhoon 4B at 4 bits (about 2.5 GB), SEA-LION E2B Q4 (3.4 GB), OpenThai Bolt E4B Q4 (5.3 GB). Memory use is higher than file size.
- It cannot hold OpenThai 2.2 (28.9 GB or more).
- A 2B to 4B model should be faster than the 7B row above. I found no number for this exact machine and these models. Even several times faster, reading a long review prompt takes more than 200 ms.
- SystemOne took 154 ms on an M3 Max. A base M2 is a weaker chip, so under 200 ms is not safe.
- Use this laptop to write summaries **offline**, and to test the pipeline. Do not use it to prove a server latency target.

### 4.2 Hosted options

| Provider | Small Thai model hosted? | Published speed | Notes |
|---|---|---|---|
| [Groq](https://console.groq.com/docs/models) | No model of 4B or less for chat. `gpt-oss-20b`, Qwen3.8-27B (preview) | 1,000 and 450 t/s (no percentile) | `gpt-oss-20b` $0.17 / $0.36 per million tokens. Sydney site announced [17 Nov 2025](https://groq.com/newsroom/groq-expands-to-asia-pacific-with-sydney-data-center-to-power-the-next-generation-of-ai-inference). Which region serves a request: check the `x-groq-region` header. Thai quality *unverified*. |
| [Cerebras](https://inference-docs.cerebras.ai/models/overview) | No. `gpt-oss-120b`, Qwen 3.8 27B | about 3,000 and 1,850 t/s | Region not stated |
| [Typhoon API](https://docs.opentyphoon.ai/en/models/) | No. 12B and 30B text models | none published | 5 requests/s, 200/min |
| [iApp OpenThai 2.0](https://iapp.co.th/en/docs/llm/openthai2p0) | No. 27B | none for short answers | 30 requests/min |
| [iApp SystemOne](https://iapp.co.th/en/docs/llm/openthai-systemone) | Yes, but labels only | **0.23 s** round trip, 3-question Thai ticket (statistic not stated) | Already over 200 ms |
| Jev (this repo) | Labels only | 272 to 560 ms measured here (`intent-search/PIPELINE.md`, chart 5; large batches) | Already over 200 ms |

General LLM APIs (Claude, OpenAI, Gemini) and their prices are in the earlier note, section 5.3. I found no published p95 for them on this task.

**Network from Thailand**

- Server in another region: [Azure's table](https://learn.microsoft.com/en-us/azure/networking/azure-network-latency) gives **median** round trips from Southeast Asia (Singapore): East Asia 36 ms, Japan East 72 ms, Australia East 95 ms, West US 170 ms, East US 224 ms. *verified*. These are Azure's own backbone, not the public internet, and not from Thailand. A US server alone can use the whole budget (*my inference*).
- My quick local check: 20 TCP connections each, time minus DNS lookup, one network, one moment, time zone +07. Medians: `api.iapp.co.th` 15 ms, `api.typesafe.ai` 14 ms, `api.groq.com` 14 ms, `api.cerebras.ai` 14 ms, `api.opentyphoon.ai` 43 ms (worst 179 ms). **Warning:** for Groq, Cerebras and TypeSafe this reaches only a Cloudflare edge in Bangkok, not the GPU. It is not API latency. A new TLS connection took about 40 to 100 ms (median), so reuse connections.

## 5. Designs

| Design | How | What "p95 under 200 ms" means | Realistic? | Risk |
|---|---|---|---|---|
| A. Live generation | Page view calls the model | model queue + prefill + all tokens + network | Only with a strong GPU, tiny output, low load (section 2) | High. Cost grows with views. Unchecked text reaches users. |
| B. **Precompute** | When reviews change, a job writes the summary. Page view reads it from the database. | web server + one database read + network. **Model time is not in it.** | Yes (*my inference*; measure it) | Summary is a little old. Needs a rule for when to rebuild. |
| C. **Template from aspect counts** | Count labels per aspect. Fill fixed Thai sentences. | counting or one read + render | Yes | Sounds fixed. Only says what the aspects cover. No invented facts. |
| D. Extractive | Show real review sentences | splitting + scoring, or one read if precomputed | Likely yes if precomputed | A copied sentence may not represent the others. |
| E. Small classifier + template | A classifier labels each **new** review (SystemOne, WangchanBERTa or Jev). Then C. | At page view same as C. At write time it is the classifier's latency. | Yes | Label errors. SystemOne is weak on Wisesight. |
| F. Streaming | Send tokens as they appear | **time to first token** only. The full text arrives later. | Possible on a strong GPU with a short prompt | The target may be met while the user still waits. Text cannot be checked before it shows. |

### Recommendation (*my recommendation*)

**B with C (and E for the labels).** Add D or a model-written paragraph only if the supervisor wants more natural text.

1. Label each review once, when it arrives. This is Option A of the earlier note, section 4.
2. Count labels per restaurant and aspect. Build the sentence from a template. Show the number of reviews behind it. Show nothing when there are too few.
3. Save the result. The page only reads it.
4. If a **small model must write the text**, run it in the same offline step. Compare OpenThai 2.1 Bolt E4B and SEA-LION v5 E4B (or E2B) on about 20 restaurants. A person checks each summary: is every claim in the reviews? Is any main complaint missing? Show the template if the check fails. [Grab](https://engineering.grab.com/automated-merchant-review-summary-system-with-integrated-feedback) also checks summaries and hides failed ones.

In this repo, the smallest form is a seed file such as `seed/review_summaries.jsonl`, loaded by `rebuildDb` in `src/server/db.ts`, which rebuilds the tables at server start. The restaurant page reads it through an API route. No model server is needed at page view.

New words such as **Review**, **Aspect** and **Review summary** belong in `intent-search/GLOSSARY.md` first.

## 6. How to measure p95

**What to record per request:** total time, TTFT (if streaming), input tokens, output tokens, success or error. Also note hardware, model, quantisation, thinking on/off, engine version and date.

**Steps (*my recommendation*)**

1. Write the target first, for example: "p95 of `GET /api/review-summary` at the server, 8 requests at once, under 200 ms".
2. Run the production server, `npm run build` then `npm run start`. Do not measure `next dev`, because it compiles on first use.
3. **Warm up:** send 20 to 50 requests and throw them away. Report the first cold request separately.
4. **Number:** at least 1,000 measured requests. With 200, only about 10 are slower than p95. With 1,000, about 50 are (*derived*: 5%).
5. **Concurrency:** run at 1 and at the expected peak. A fixed arrival rate (requests per second) is closer to real users than "send the next when one ends".
6. Use many restaurants and real review lengths. One repeated request can hit a cache and look too good.
7. **Percentile:** sort all times; take item number `ceil(0.95 × n)` (nearest rank). Say which method you used. [NumPy's default](https://numpy.org/doc/stable/reference/generated/numpy.percentile.html) interpolates and can differ a little.
8. Never average the p95 of several runs. Put all samples together. Repeat on another day and report both.
9. Count errors and timeouts. Do not drop slow failures.
10. Report p50, p95, p99, maximum and n.

**Fit for this repo:** one small Node script with `fetch` and `performance.now()`, no new package. Put it in its own folder, as `bge-m3-vs-jev/` does. Save raw times to JSON so the percentile can be checked.

**For a model server** (if design A or F is tested): vLLM's [serving benchmark](https://github.com/vllm-project/vllm/blob/main/vllm/benchmarks/serve.py) has `--num-warmups`, `--request-rate`, `--max-concurrency` and `--metric-percentiles 95` (the default is 99). It uses `np.percentile`. *verified*. Use `--ignore-eos` only if you want a fixed output length.

**Browser page load is a different measure.** Google's [LCP](https://web.dev/articles/lcp) guide uses the 75th percentile and 2.5 s. It is not a 200 ms p95 target.

## 7. Questions for the supervisor

1. What does 200 ms measure: the whole page load, the API call for the summary, model inference, or the first token?
2. Measured where: at the server, or on a phone in Thailand?
3. Must the summary be written **at** page view? Or can it be made when reviews change?
4. If made earlier, how old may it be: minutes, hours, a day?
5. "Small model": a limit on parameters, memory, cost, or "runs on our own machine"? Does "8B total, 4B effective" count?
6. How much load: page views per second at peak, new reviews per day?
7. What hardware is there: this laptop, a cloud GPU (which), CPU only? What budget?
8. May review text leave our servers? Is a hosted API allowed?
9. Does "OpenThai" mean a model we must use, or an example?
10. How long is the summary, and must it be a free paragraph? Are counts and fixed sentences enough?
11. What quality is good enough, and who checks it?
12. Is the model for commercial use? This changes which licences are acceptable.

## 8. Gaps

- No published **p95** for any small Thai model or API on summarising.
- No Thai **review summary** benchmark. XL-Sum is news.
- No sentiment or summary score for OpenThai 2.1 Bolt E4B, Chinda 4B or Typhoon 4B.
- No independent check of OpenThai-SystemOne. All its numbers are the vendor's.
- No speed number for these models on an Apple M2.
- Token counts come from a very small sample of my own text, not real reviews.
- No measured API round trip from Thailand to any model server. Section 4.2 shows only connection setup.
- Where iApp, Typhoon and Cerebras run their servers.
- Licence terms were read as card tags and short statements, not as full legal texts.
- OpenThaiGPT 0.1 to 1.0 beta and the OCR and speech models were only listed, not studied.
