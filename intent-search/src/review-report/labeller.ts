// The labeller's offline job (spec #3, section 5): a labeller labels every review, the whole set 3 times. Run by review-sentiment/label.js.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { ASPECTS, COMBINED_PROMPT, LABEL_CUT, LABEL_MODEL, LABEL_QUESTIONS, NOT_MENTIONED, POLARITIES } from '../lib/constants.ts';
import { askD1, D1_MODEL, d1Access } from '../lib/d1.ts';
import { askJev } from '../lib/jev.ts';
import { OLLAMA_URL, SYSTEMONE_MODEL } from '../lib/systemone.ts';
import type { Field, HandLabels, JevResponse, Label, Question } from '../lib/types.ts';
import { score, type Labels } from './scoring.ts';

const RUNS = 3;
// Seven prompts to a small model on a laptop, so far longer than Jev is given.
const LOCAL_TIMEOUT_MS = 120_000;
// The WangchanBERTa server (wangchanberta/server.py) and the pinned checkpoint it runs.
const WANGCHANBERTA_URL = 'http://127.0.0.1:8766';
const WANGCHANBERTA_MODEL = 'thitiwutsuk/thai-sentiment-wangchanberta@cd22e447a16579d82c0e6c70c905ef487abc22f2';
// The checkpoint's four classes, as its card names them. We have no question label, so a question counts as neutral.
const WANGCHANBERTA_CLASSES: Record<string, Label> = { pos: 'positive', neu: 'neutral', neg: 'negative', q: 'neutral' };
// Typhoon: the publisher's 4-bit file, pinned by revision and hash, run by a llama-server that the job starts itself.
const TYPHOON_MODEL = 'typhoon-ai/typhoon2.5-qwen3-4b-gguf@386874d02430a544367cb0878687f8983751bbd2/typhoon2.5-qwen3-4b-q4_k_m.gguf';
const TYPHOON_FILE = `${homedir()}/.cache/typhoon/typhoon2.5-qwen3-4b-q4_k_m.gguf`;
const TYPHOON_SHA256 = 'b365302922688f3a3c9ac8e3c00ab97a152cac0cdbf4eb5a734ecb483ae3e511';
const TYPHOON_PORT = 8767;
const TYPHOON_URL = `http://127.0.0.1:${TYPHOON_PORT}`;
// Typhoon 2.5 30B, through the publisher's hosted API, which gives no fixed version. Its limits are 5 requests a second and 200 a
// minute: one start every 310 ms stays under both.
const TYPHOON_30B_MODEL = 'typhoon-v2.5-30b-a3b-instruct';
const TYPHOON_30B_URL = 'https://api.opentyphoon.ai/v1/chat/completions';
const TYPHOON_30B_GAP_MS = 310;
// The waits before asking again after a busy or failed call: together over a minute, the window of the slower limit.
const TYPHOON_30B_WAITS_MS = [5000, 10_000, 20_000, 40_000];
const TYPHOON_30B_TIMEOUT_MS = 60_000;
// Jev's published price: $0.042 per million input tokens, output free.
const JEV_USD_PER_INPUT_TOKEN = 0.042 / 1e6;
type Text = { id: string; text: string };
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export type Probabilities = { review_id: string; [field: string]: string | number };
export type UnderCut = { review_id: string; field: Field; label: Label; probability: number };

// What the saved labels were made from. Stars, dates and reviewers are left out: the labeller does not see them.
export const textsHash = (reviews: Text[]) => createHash('sha256').update(JSON.stringify(reviews.map((r) => [r.id, r.text]))).digest('hex');

// What is wrong with the hand labels: each field under the cut needs one, and no other field may have one.
export function handLabelProblems(underCut: UnderCut[], hand: HandLabels) {
  const under = new Set(underCut.map((u) => `${u.review_id} ${u.field}`));
  const labelled = Object.entries(hand).flatMap(([id, fields]) => Object.keys(fields).map((field) => `${id} ${field}`));
  return [
    ...[...under].filter((u) => !labelled.includes(u)).map((u) => `${u}: no hand label`),
    ...labelled.filter((l) => !under.has(l)).map((l) => `${l}: not under the cut`),
  ];
}

function checkModel(asked: string, answered: string | undefined) {
  if (answered !== asked) throw new Error(`Asked ${asked}, answered by ${answered}`);
}

// Each field's top label and its probability, from a System One reply. Throws when any field has none.
function fieldsOf(response: JevResponse, model: string, questions: Record<string, Question>, who: string) {
  checkModel(model, response?.model);
  return Object.entries(questions).map(([field, { criteria }]) => {
    const { choice, probabilities } = response.answers?.[field] ?? {};
    const probability = probabilities?.[choice!];
    if (!choice || !(choice in criteria) || typeof probability !== 'number') throw new Error(`${who}'s response has no ${field} label`);
    return { field: field as Field, label: choice as Label, probability };
  });
}

// One request to Jev.
export async function askLabels(text: string, apiKey: string | undefined, questions = LABEL_QUESTIONS) {
  const response = await askJev({ model: LABEL_MODEL, state: { review: text }, questions }, apiKey);
  return { fields: fieldsOf(response, LABEL_MODEL, questions, 'Jev'), inputTokens: response.usage?.input_tokens };
}

// One call to a model server on this machine: a POST when there is a body.
async function askLocal(who: string, base: string, path: string, body?: unknown): Promise<any> {
  const res = await fetch(base + path, {
    ...(body !== undefined && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(LOCAL_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${who} error ${res.status} on ${path}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}
const ollama = (path: string, body?: unknown) => askLocal('Ollama', OLLAMA_URL, path, body);
const wangchanberta = (path: string, body?: unknown) => askLocal('WangchanBERTa', WANGCHANBERTA_URL, path, body);
const llama = (path: string, body?: unknown) => askLocal('llama-server', TYPHOON_URL, path, body);

// What a labeller is to the job: a name, the model (name and version or file) it runs, and how to label one text.
// ask gives the fields' labels and what the call cost in US dollars.
// load runs once before the runs. For a model on this machine it loads it, and says what was loaded and how long it took; for the
// hosted Typhoon it only checks the key and gives the prompts, and for d1-2B it only checks the address and key.
// probability is missing from a labeller that only writes the answer.
// reply is what the model wrote where that is not an allowed answer: the label is then 'invalid'.
export type LabelledFields = { field: Field; label: Label | 'invalid'; probability?: number; reply?: string }[];
export type Labeller = {
  name: string;
  model: string;
  load?: () => Promise<Partial<Loaded>>;
  // Stops what load started.
  close?: () => void;
  // ms is the time the text took, from a labeller that also waits for its own reasons.
  ask: (text: string) => Promise<{ fields: LabelledFields; costUsd: number; ms?: number }>;
};
// memoryBytes is what the server says the loaded model takes; digest names its build, from the publisher's model it was made from.
// normaliser and maxLength are what WangchanBERTa's server does to a text before the model; prompts are Typhoon's.
type Loaded = { loadMs: number; memoryBytes: number; quantization: string; digest: string; from: string; runtime: string; normaliser?: string; maxLength?: number; prompts?: Record<string, { prompt: string; grammar?: string }> };

// Unloads first, so that the time is a whole load.
async function loadOllama(model: string): Promise<Loaded> {
  const { version } = await ollama('/api/version');
  await ollama('/api/generate', { model, keep_alive: 0 });
  const start = performance.now();
  await ollama('/api/generate', { model });
  const loadMs = performance.now() - start;
  const find = async (path: string) => {
    const found = (await ollama(path)).models?.find((m: { name: string }) => m.name === model);
    if (!found) throw new Error(`Ollama's ${path} does not list ${model}`);
    return found;
  };
  // /api/ps says how big the loaded model is; /api/tags knows the quantization.
  const [running, installed] = [await find('/api/ps'), await find('/api/tags')];
  return {
    loadMs,
    memoryBytes: running.size,
    quantization: installed.details.quantization_level,
    digest: installed.digest,
    from: installed.details.parent_model,
    runtime: `ollama ${version}`,
  };
}

// The server loads once, when it starts, and reports that load.
async function loadWangchanberta(): Promise<Loaded> {
  const { model, ...loaded } = await wangchanberta('/health');
  checkModel(WANGCHANBERTA_MODEL, model);
  return loaded;
}

// Jev's questions as text, each with a grammar that allows its answers only.
export const typhoonPrompts = (questions: Record<string, Question>) =>
  Object.fromEntries(
    Object.entries(questions).map(([field, { instructions, criteria }]) => [
      field,
      {
        prompt: `\`review\`:\n{review}\n\n${instructions}\n\nReply with one of these words only:\n${Object.entries(criteria).map(([answer, meaning]) => `${answer}: ${meaning}`).join('\n')}`,
        grammar: `root ::= ${Object.keys(criteria).map((answer) => `"${answer}"`).join(' | ')}`,
      },
    ]),
  );
// The review labeller's. Frozen: saved with every run.
export const TYPHOON_PROMPTS = typhoonPrompts(LABEL_QUESTIONS);

// What a Typhoon labeller asks about a text: its prompts, one request each, and how to read each one's reply.
type Asked = { name: string; prompts: Record<string, { prompt: string; grammar: string }>; maxTokens: number; read: (prompt: string, reply: string) => LabelledFields };

// An answer off the list is a result, not a failure: the label is invalid, with the whole reply kept.
const labelOf = (field: string, answer: unknown, allowed: readonly string[], reply: string): LabelledFields[number] => {
  const label = typeof answer === 'string' ? answer.trim() : '';
  return { field: field as Field, ...(allowed.includes(label) ? { label: label as Label } : { label: 'invalid', reply }) };
};

// One prompt a question.
const sevenPrompts = (name: string, questions: Record<string, Question>): Asked => ({
  name,
  prompts: typhoonPrompts(questions),
  maxTokens: 16,
  read: (field, reply) => [labelOf(field, reply, Object.keys(questions[field]!.criteria), reply)],
});

// All 7 labels in one reply. The grammar allows one JSON object, with its keys in the prompt's order.
const quoted = (words: readonly string[]) => words.map((w) => `"${w}"`).join(' | ');
const COMBINED_GRAMMAR = `root ::= "{" ${[...ASPECTS.map((a) => [a, 'aspect']), ['overall', 'polarity']].map(([field, rule]) => `"\\"${field}\\": \\"" ${rule} "\\""`).join(' ", " ')} "}"
polarity ::= ${quoted(POLARITIES)}
aspect ::= polarity | "${NOT_MENTIONED}"`;

function combinedPrompt(name: string, questions: Record<string, Question>): Asked {
  if (questions !== LABEL_QUESTIONS) throw new Error(`${name} asks the frozen questions only`);
  return {
    name,
    prompts: { combined: { prompt: COMBINED_PROMPT, grammar: COMBINED_GRAMMAR } },
    maxTokens: 256,
    read: (_, reply) => {
      let answers: any;
      try {
        answers = JSON.parse(reply);
      } catch {
        // Not JSON: every field is invalid.
      }
      return [...ASPECTS, 'overall'].map((field) => labelOf(field, answers?.[field], Object.keys(questions[field]!.criteria), reply));
    },
  };
}

function typhoon({ name, prompts, maxTokens, read }: Asked): Labeller {
  let server: ChildProcess | undefined;
  return {
    name,
    model: TYPHOON_MODEL,
    load: async () => {
      const healthy = () => llama('/health').then(() => true, () => false);
      // The load is timed, and the memory read, from a server of our own.
      if (await healthy()) throw new Error(`A server is already answering on ${TYPHOON_URL}: stop it first`);
      const start = performance.now();
      // No prompt cache: it would make runs 2 and 3 faster than run 1, and hold memory that the model does not need.
      server = spawn('llama-server', ['-m', TYPHOON_FILE, '--alias', TYPHOON_MODEL, '--port', String(TYPHOON_PORT), '--reasoning', 'off', '-c', '4096', '-np', '1', '--cache-ram', '0'], { stdio: 'ignore' });
      let failed: Error | undefined;
      server.on('error', (err) => (failed = err));
      while (!(await healthy())) {
        if (failed || server.exitCode !== null) throw new Error(`llama-server did not start: ${failed?.message ?? `exit ${server.exitCode}`}`);
        if (performance.now() - start > LOCAL_TIMEOUT_MS) throw new Error('llama-server took too long to load');
        await sleep(50);
      }
      const loadMs = performance.now() - start;
      // ps counts in kilobytes.
      const memoryBytes = Number(execFileSync('ps', ['-o', 'rss=', '-p', String(server.pid)], { encoding: 'utf8' })) * 1024;
      const digest = execFileSync('shasum', ['-a', '256', TYPHOON_FILE], { encoding: 'utf8' }).split(' ')[0]!;
      if (digest !== TYPHOON_SHA256) throw new Error(`${TYPHOON_FILE} is not the pinned file: its SHA-256 is ${digest}`);
      const { build_info } = await llama('/props');
      return { loadMs, memoryBytes, quantization: 'Q4_K_M', digest, from: TYPHOON_MODEL, runtime: `llama.cpp ${build_info}`, prompts };
    },
    close: () => void server?.kill(),
    // One request a prompt. It runs here, so a call costs nothing.
    ask: async (text) => {
      const fields: LabelledFields = [];
      for (const [asked, { prompt, grammar }] of Object.entries(prompts)) {
        const response = await llama('/v1/chat/completions', {
          // A function, so that a $ in a review is not read as a replacement pattern.
          messages: [{ role: 'user', content: prompt.replace('{review}', () => text) }],
          grammar,
          temperature: 0,
          max_tokens: maxTokens,
          cache_prompt: false,
        });
        checkModel(TYPHOON_MODEL, response.model);
        const reply = response.choices?.[0]?.message?.content;
        const got = read(asked, reply);
        // The grammar holds it to the allowed answers, so another reply is a broken setup.
        const bad = got.find((f) => f.label === 'invalid');
        if (bad) throw new Error(`Typhoon's response has no ${bad.field} label: ${JSON.stringify(reply)}`);
        fields.push(...got);
      }
      return { fields, costUsd: 0 };
    },
  };
}

// The 4B's frozen prompts, word for word. The API ignores a grammar, so none is sent.
function typhoon30b(apiKey: string | undefined, { name, prompts: held, maxTokens, read }: Asked): Labeller {
  const prompts = Object.fromEntries(Object.entries(held).map(([asked, { prompt }]) => [asked, { prompt }]));
  let nextStart = 0;
  // Resolves when the next request may start.
  const turn = () => {
    const start = Math.max(performance.now(), nextStart);
    nextStart = start + TYPHOON_30B_GAP_MS;
    return sleep(start - performance.now());
  };
  // One try: the reply's body, or what went wrong and whether asking again may help.
  const post = async (content: string): Promise<{ body: any } | { problem: string; again: boolean }> => {
    try {
      const res = await fetch(TYPHOON_30B_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model: TYPHOON_30B_MODEL, messages: [{ role: 'user', content }], temperature: 0, max_tokens: maxTokens }),
        signal: AbortSignal.timeout(TYPHOON_30B_TIMEOUT_MS),
      });
      if (res.ok) return { body: await res.json() };
      return { problem: `Typhoon API error ${res.status}: ${(await res.text()).slice(0, 200)}`, again: res.status === 429 || res.status >= 500 };
    } catch (err) {
      return { problem: `Typhoon API: ${(err as Error).message}`, again: true };
    }
  };
  // ms is the time of the requests, failed ones too, without the waits between them.
  const askOne = async (asked: string, content: string) => {
    let ms = 0;
    for (let tries = 0; ; tries++) {
      await turn();
      const start = performance.now();
      const got = await post(content);
      ms += performance.now() - start;
      if ('body' in got) {
        checkModel(TYPHOON_30B_MODEL, got.body.model);
        const reply = got.body.choices?.[0]?.message?.content;
        if (typeof reply !== 'string') throw new Error(`Typhoon's response has no ${asked} reply`);
        // Nothing holds the model to the allowed answers, so another reply is saved as invalid.
        return { fields: read(asked, reply), ms };
      }
      const wait = TYPHOON_30B_WAITS_MS[tries];
      if (!got.again || wait === undefined) throw new Error(got.problem);
      await sleep(wait);
    }
  };
  return {
    name,
    model: TYPHOON_30B_MODEL,
    load: async () => {
      if (!apiKey?.trim()) throw new Error('Typhoon 2.5 30B needs an API key: set TYPHOON in intent-search/.env');
      return { prompts };
    },
    // One request a prompt, all of a review's together, so the review takes as long as its slowest one. The free API costs nothing.
    ask: async (text) => {
      const answers = await Promise.all(Object.entries(prompts).map(([asked, { prompt }]) => askOne(asked, prompt.replace('{review}', () => text))));
      return { fields: answers.flatMap((a) => a.fields), costUsd: 0, ms: Math.max(...answers.map((a) => a.ms)) };
    },
  };
}

const labellers: Record<string, (apiKey: string | undefined, questions: Record<string, Question>) => Labeller> = {
  jev: (apiKey, questions) => ({
    name: 'jev',
    model: LABEL_MODEL,
    ask: async (text) => {
      const { fields, inputTokens } = await askLabels(text, apiKey, questions);
      // The cost is recorded, so a reply that does not say what it cost is a failure.
      if (typeof inputTokens !== 'number') throw new Error(`Jev's response has no input token count`);
      return { fields, costUsd: inputTokens * JEV_USD_PER_INPUT_TOKEN };
    },
  }),
  // OpenThai-SystemOne takes Jev's request as it is. It runs here, so a call costs nothing (hardware is not counted).
  systemone: (_apiKey, questions) => ({
    name: 'systemone',
    model: SYSTEMONE_MODEL,
    load: () => loadOllama(SYSTEMONE_MODEL),
    ask: async (text) => {
      const response = await ollama('/v1/systemone', { model: SYSTEMONE_MODEL, state: { review: text }, questions });
      return { fields: fieldsOf(response, SYSTEMONE_MODEL, questions, 'SystemOne'), costUsd: 0 };
    },
  }),
  // d1-2B takes Jev's request too. It runs on the company server, so a call costs nothing (the server is not counted).
  'd1-2b': (_apiKey, questions) => ({
    name: 'd1-2b',
    model: D1_MODEL,
    load: async () => {
      d1Access();
      return {};
    },
    ask: async (text) => ({ fields: fieldsOf(await askD1({ state: { review: text }, questions }), D1_MODEL, questions, 'd1-2B'), costUsd: 0 }),
  }),
  // An SLM + guard: a model that writes text, held to the allowed answers. Its labels have no probabilities.
  typhoon: (_apiKey, questions) => typhoon(sevenPrompts('typhoon', questions)),
  'typhoon-30b': (apiKey, questions) => typhoon30b(apiKey, sevenPrompts('typhoon-30b', questions)),
  // The same two models with all 7 questions in one prompt (#56).
  'typhoon-combined': (_apiKey, questions) => typhoon(combinedPrompt('typhoon-combined', questions)),
  'typhoon-30b-combined': (apiKey, questions) => typhoon30b(apiKey, combinedPrompt('typhoon-30b-combined', questions)),
  // A fine-tuned sentiment model, which takes no questions: it gives the overall polarity only. It runs here too.
  wangchanberta: () => ({
    name: 'wangchanberta',
    model: WANGCHANBERTA_MODEL,
    load: loadWangchanberta,
    ask: async (text) => {
      const { model, label: cls, probability } = await wangchanberta('/classify', { text });
      checkModel(WANGCHANBERTA_MODEL, model);
      const label = WANGCHANBERTA_CLASSES[cls];
      if (!label || typeof probability !== 'number') throw new Error(`WangchanBERTa's response has no overall label`);
      return { fields: [{ field: 'overall', label, probability }], costUsd: 0 };
    },
  }),
};

export const labellerNames = Object.keys(labellers);

// questions is what it is asked: the frozen review questions, unless a job has its own. WangchanBERTa takes none.
export function chooseLabeller(name: string, apiKey: string | undefined, questions = LABEL_QUESTIONS) {
  const make = labellers[name];
  if (!make) throw new Error(`Unknown labeller "${name}". Choose one of: ${labellerNames.join(', ')}`);
  return make(apiKey, questions);
}

// Where a labeller's runs are saved, from intent-search. Jev's first file is the one the page loads.
export const savedFiles = (name: string) =>
  name === 'jev'
    ? { labels: 'seed/review-labels.json', runs: 'review-sentiment/label-runs.json' }
    : { labels: `review-sentiment/${name}-labels.json`, runs: `review-sentiment/${name}-label-runs.json` };

export async function oneRun(reviews: Text[], labeller: Labeller, run: number) {
  const labels: Labels[] = [];
  const probabilities: Probabilities[] = [];
  const underCut: UnderCut[] = [];
  const invalid: { review_id: string; field: Field; reply: string }[] = [];
  const msPerReview: number[] = [];
  const costs: number[] = [];
  for (const { id, text } of reviews) {
    const start = performance.now();
    const { fields, costUsd, ms } = await labeller.ask(text).catch((err: Error) => {
      throw new Error(`Run ${run}, review ${id}: ${err.message}`);
    });
    msPerReview.push(ms ?? performance.now() - start);
    costs.push(costUsd);
    labels.push({ review_id: id, ...Object.fromEntries(fields.map((f) => [f.field, f.label])) } as Labels);
    probabilities.push({ review_id: id, ...Object.fromEntries(fields.map((f) => [f.field, f.probability])) });
    invalid.push(...fields.flatMap(({ field, reply }) => (reply === undefined ? [] : [{ review_id: id, field, reply }])));
    // A label with no probability is never under the cut.
    underCut.push(...fields.flatMap(({ probability, ...f }) => (probability !== undefined && probability < LABEL_CUT ? [{ review_id: id, field: f.field, label: f.label as Label, probability }] : [])));
  }
  return { labels, probabilities, underCut, invalid, medianMsPerReview: median(msPerReview), costPerReview: costs.reduce((a, b) => a + b, 0) / costs.length };
}

function median(xs: number[]) {
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

// Each table's macro-F1, by the table's name.
const macroF1 = (key: Labels[], labels: Labels[], name: string) =>
  Object.fromEntries(score(key, [], [{ name, labels }]).tables.map((t) => [t.field, t.methods[0]!.macroF1]));

// The two files to save. Any failed call rejects, so there is nothing partial to save.
// With no key, nothing is scored.
export async function labelJob(reviews: Text[], key: Labels[] | null, labeller: Labeller, onRun: (run: number) => void = () => {}) {
  let loaded: Partial<Loaded> | undefined;
  const runs = [];
  try {
    loaded = await labeller.load?.();
    for (let run = 1; run <= RUNS; run++) {
      onRun(run);
      runs.push(await oneRun(reviews, labeller, run));
    }
  } finally {
    labeller.close?.();
  }
  const made = { labeller: labeller.name, model: labeller.model, ...loaded, textsHash: textsHash(reviews) };
  const [first] = runs;
  return {
    // The page's labels: run 1.
    labelsFile: { ...made, cut: LABEL_CUT, ...first! },
    // For the report page only. Run 1's labels are in the other file.
    runsFile: {
      ...made,
      runs: runs.map(({ labels, probabilities, invalid, medianMsPerReview, costPerReview }, i) => ({
        run: i + 1,
        invalid,
        medianMsPerReview,
        costPerReview,
        ...(key && { macroF1: macroF1(key, labels, labeller.name) }),
        ...(i > 0 && { labels, probabilities }),
      })),
    },
  };
}
