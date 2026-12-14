// The labeller's offline job (spec #3, section 5): Jev labels every review, the whole set 3 times. Run by review-sentiment/label.js.
import { createHash } from 'node:crypto';
import { LABEL_CUT, LABEL_MODEL, LABEL_QUESTIONS } from '../lib/constants.ts';
import { askJev } from '../lib/jev.ts';
import type { Field, HandLabels, Label } from '../lib/types.ts';
import { score, type Labels } from './scoring.ts';

const RUNS = 3;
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
  return Object.entries(questions).map(([field, { criteria }]) => {
    const { choice, probabilities } = response.answers?.[field] ?? {};
    const probability = probabilities?.[choice!];
    if (!choice || !(choice in criteria) || typeof probability !== 'number') throw new Error(`Jev's response has no ${field} label`);
    return { field: field as Field, label: choice as Label, probability };
  });
}

async function oneRun(reviews: Text[], apiKey: string | undefined, run: number) {
  const labels: Labels[] = [];
  const probabilities: Probabilities[] = [];
  const underCut: UnderCut[] = [];
  for (const { id, text } of reviews) {
    const fields = await askLabels(text, apiKey).catch((err: Error) => {
      throw new Error(`Run ${run}, review ${id}: ${err.message}`);
    });
    labels.push({ review_id: id, ...Object.fromEntries(fields.map((f) => [f.field, f.label])) } as Labels);
    probabilities.push({ review_id: id, ...Object.fromEntries(fields.map((f) => [f.field, f.probability])) });
    underCut.push(...fields.filter((f) => f.probability < LABEL_CUT).map((f) => ({ review_id: id, ...f })));
  }
  return { labels, probabilities, underCut };
}

// Each table's macro-F1, by the table's name.
const macroF1 = (key: Labels[], labels: Labels[]) =>
  Object.fromEntries(score(key, [], [{ name: 'Jev', labels }]).tables.map((t) => [t.field, t.methods[0]!.macroF1]));

// The two files to save. Any failed call rejects, so there is nothing partial to save.
export async function labelJob(reviews: Text[], key: Labels[], apiKey: string | undefined, onRun: (run: number) => void = () => {}) {
  const runs = [];
  for (let run = 1; run <= RUNS; run++) {
    onRun(run);
    runs.push(await oneRun(reviews, apiKey, run));
  }
  const made = { model: LABEL_MODEL, textsHash: textsHash(reviews) };
  const [first] = runs;
  return {
    // The page's labels: run 1.
    labelsFile: { ...made, cut: LABEL_CUT, ...first! },
    // For the report page only. Run 1's labels are in the other file.
    runsFile: {
      ...made,
      runs: runs.map(({ labels, probabilities }, i) => ({
        run: i + 1,
        macroF1: macroF1(key, labels),
        ...(i > 0 && { labels, probabilities }),
      })),
    },
  };
}
