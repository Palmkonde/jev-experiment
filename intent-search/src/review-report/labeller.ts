// The labeller's offline job (spec #3, section 5): Jev labels every review, the whole set 3 times. Run by review-sentiment/label.js.
import { createHash } from 'node:crypto';
import { LABEL_CUT, LABEL_MODEL, LABEL_QUESTIONS } from '../lib/constants.ts';
import { askJev } from '../lib/jev.ts';
import type { Field, HandLabels, Label } from '../lib/types.ts';
import { score, type Labels } from './scoring.ts';

const RUNS = 3;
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

// One request: each field's top label and its probability. Throws when any field has none.
export async function askLabels(text: string, apiKey: string | undefined, questions = LABEL_QUESTIONS) {
  const response = await askJev({ model: LABEL_MODEL, state: { review: text }, questions }, apiKey);
  if (response?.model !== LABEL_MODEL) throw new Error(`Asked ${LABEL_MODEL}, answered by ${response?.model}`);
  const fields = Object.entries(questions).map(([field, { criteria }]) => {
    const { choice, probabilities } = response.answers?.[field] ?? {};
    const probability = probabilities?.[choice!];
    if (!choice || !(choice in criteria) || typeof probability !== 'number') throw new Error(`Jev's response has no ${field} label`);
    return { field: field as Field, label: choice as Label, probability };
  });
  return { fields, inputTokens: response.usage?.input_tokens };
}

// What a labeller is to the job: a name, the model (name and version or file) it runs, and how to label one text.
// ask gives the fields' labels and what the call cost in US dollars.
export type LabelledFields = Awaited<ReturnType<typeof askLabels>>['fields'];
export type Labeller = { name: string; model: string; ask: (text: string) => Promise<{ fields: LabelledFields; costUsd: number }> };

// Jev is the only labeller so far.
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
};

export function chooseLabeller(name: string, apiKey: string | undefined) {
  const make = labellers[name];
  if (!make) throw new Error(`Unknown labeller "${name}". Choose one of: ${Object.keys(labellers).join(', ')}`);
  return make(apiKey);
}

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
export async function labelJob(reviews: Text[], key: Labels[], labeller: Labeller, onRun: (run: number) => void = () => {}) {
  const runs = [];
  for (let run = 1; run <= RUNS; run++) {
    onRun(run);
    runs.push(await oneRun(reviews, labeller, run));
  }
  const made = { labeller: labeller.name, model: labeller.model, textsHash: textsHash(reviews) };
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
        macroF1: macroF1(key, labels, labeller.name),
        ...(i > 0 && { labels, probabilities }),
      })),
    },
  };
}
