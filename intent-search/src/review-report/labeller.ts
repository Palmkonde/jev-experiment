// The labeller's offline job (spec #3, section 5): a labeller labels every review, the whole set 3 times. Run by review-sentiment/label.js.
import { createHash } from 'node:crypto';
import { LABEL_CUT, LABEL_MODEL, LABEL_QUESTIONS } from '../lib/constants.ts';
import { askJev } from '../lib/jev.ts';
import type { Field, HandLabels, JevResponse, Label, Question } from '../lib/types.ts';
import { score, type Labels } from './scoring.ts';

const RUNS = 3;
// Ollama on this machine, and the model that review-sentiment/systemone.Modelfile creates.
const OLLAMA_URL = 'http://127.0.0.1:11434';
const SYSTEMONE_MODEL = 'openthai-systemone:0.8b-q8_0';
// Seven prompts to a small model on a laptop, so far longer than Jev is given.
const LOCAL_TIMEOUT_MS = 120_000;
// The WangchanBERTa server (wangchanberta/server.py) and the pinned checkpoint it runs.
const WANGCHANBERTA_URL = 'http://127.0.0.1:8766';
const WANGCHANBERTA_MODEL = 'thitiwutsuk/thai-sentiment-wangchanberta@cd22e447a16579d82c0e6c70c905ef487abc22f2';
// The checkpoint's four classes, as its card names them. We have no question label, so a question counts as neutral.
const WANGCHANBERTA_CLASSES: Record<string, Label> = { pos: 'positive', neu: 'neutral', neg: 'negative', q: 'neutral' };
// Jev's published price: $0.042 per million input tokens, output free.
const JEV_USD_PER_INPUT_TOKEN = 0.042 / 1e6;
type Text = { id: string; text: string };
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

// What a labeller is to the job: a name, the model (name and version or file) it runs, and how to label one text.
// ask gives the fields' labels and what the call cost in US dollars.
// load, for a model on this machine, loads it once before the runs and says what was loaded and how long it took.
export type LabelledFields = Awaited<ReturnType<typeof askLabels>>['fields'];
export type Labeller = {
  name: string;
  model: string;
  load?: () => Promise<Loaded>;
  ask: (text: string) => Promise<{ fields: LabelledFields; costUsd: number }>;
};
// memoryBytes is what the server says the loaded model takes; digest names its build, from the publisher's model it was made from.
// normaliser and maxLength are what WangchanBERTa's server does to a text before the model.
type Loaded = { loadMs: number; memoryBytes: number; quantization: string; digest: string; from: string; runtime: string; normaliser?: string; maxLength?: number };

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

const labellers: Record<string, (apiKey: string | undefined) => Labeller> = {
  jev: (apiKey) => ({
    name: 'jev',
    model: LABEL_MODEL,
    ask: async (text) => {
      const { fields, inputTokens } = await askLabels(text, apiKey);
      // The cost is recorded, so a reply that does not say what it cost is a failure.
      if (typeof inputTokens !== 'number') throw new Error(`Jev's response has no input token count`);
      return { fields, costUsd: inputTokens * JEV_USD_PER_INPUT_TOKEN };
    },
  }),
  // OpenThai-SystemOne takes Jev's request as it is. It runs here, so a call costs nothing (hardware is not counted).
  systemone: () => ({
    name: 'systemone',
    model: SYSTEMONE_MODEL,
    load: () => loadOllama(SYSTEMONE_MODEL),
    ask: async (text) => {
      const response = await ollama('/v1/systemone', { model: SYSTEMONE_MODEL, state: { review: text }, questions: LABEL_QUESTIONS });
      return { fields: fieldsOf(response, SYSTEMONE_MODEL, LABEL_QUESTIONS, 'SystemOne'), costUsd: 0 };
    },
  }),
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

export function chooseLabeller(name: string, apiKey: string | undefined) {
  const make = labellers[name];
  if (!make) throw new Error(`Unknown labeller "${name}". Choose one of: ${labellerNames.join(', ')}`);
  return make(apiKey);
}

// Where a labeller's runs are saved, from intent-search. Jev's first file is the one the page loads.
export const savedFiles = (name: string) =>
  name === 'jev'
    ? { labels: 'seed/review-labels.json', runs: 'review-sentiment/label-runs.json' }
    : { labels: `review-sentiment/${name}-labels.json`, runs: `review-sentiment/${name}-label-runs.json` };

async function oneRun(reviews: Text[], labeller: Labeller, run: number) {
  const labels: Labels[] = [];
  const probabilities: Probabilities[] = [];
  const underCut: UnderCut[] = [];
  const msPerReview: number[] = [];
  const costs: number[] = [];
  for (const { id, text } of reviews) {
    const start = performance.now();
    const { fields, costUsd } = await labeller.ask(text).catch((err: Error) => {
      throw new Error(`Run ${run}, review ${id}: ${err.message}`);
    });
    msPerReview.push(performance.now() - start);
    costs.push(costUsd);
    labels.push({ review_id: id, ...Object.fromEntries(fields.map((f) => [f.field, f.label])) } as Labels);
    probabilities.push({ review_id: id, ...Object.fromEntries(fields.map((f) => [f.field, f.probability])) });
    underCut.push(...fields.filter((f) => f.probability < LABEL_CUT).map((f) => ({ review_id: id, ...f })));
  }
  return { labels, probabilities, underCut, medianMsPerReview: median(msPerReview), costPerReview: costs.reduce((a, b) => a + b, 0) / costs.length };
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
  const loaded = await labeller.load?.();
  const runs = [];
  for (let run = 1; run <= RUNS; run++) {
    onRun(run);
    runs.push(await oneRun(reviews, labeller, run));
  }
  const made = { labeller: labeller.name, model: labeller.model, ...loaded, textsHash: textsHash(reviews) };
  const [first] = runs;
  return {
    // The page's labels: run 1.
    labelsFile: { ...made, cut: LABEL_CUT, ...first! },
    // For the report page only. Run 1's labels are in the other file.
    runsFile: {
      ...made,
      runs: runs.map(({ labels, probabilities, medianMsPerReview, costPerReview }, i) => ({
        run: i + 1,
        medianMsPerReview,
        costPerReview,
        ...(key && { macroF1: macroF1(key, labels, labeller.name) }),
        ...(i > 0 && { labels, probabilities }),
      })),
    },
  };
}
