// The sanity check on public data (spec #3, section 4.5): wisesight's test split, overall polarity only, three classes.
// Run by review-sentiment/wisesight.js. Not a gate: nothing here says whether Jev beats the baseline.
import { setTimeout as sleep } from 'node:timers/promises';
import { LABEL_MODEL, LABEL_QUESTIONS } from '../lib/constants.ts';
import type { Polarity } from '../lib/types.ts';
import type { Labels } from './scoring.ts';
import { wordListFloor, type WordList } from './floors.ts';
import { askLabels, chooseLabeller, oneRun, textsHash, type Labeller } from './labeller.ts';

const DATASET = 'pythainlp/wisesight_sentiment';
const ROWS_URL = `https://datasets-server.huggingface.co/rows?dataset=${DATASET}&config=wisesight_sentiment&split=test`;
const PAGE = 100;
// The dataset's category numbers in order: pos, neu, neg, then q (a question), which is dropped.
const CLASSES = ['positive', 'neutral', 'negative'];
const QUESTION = CLASSES.length;
const AT_ONCE = 8;
const ATTEMPTS = 4;

// The labeller's overall question as frozen, with the "mixed" choice taken out: wisesight has no such class.
const { mixed: _, ...criteria } = LABEL_QUESTIONS.overall!.criteria;
export const QUESTIONS = { overall: { ...LABEL_QUESTIONS.overall!, criteria } };

async function retried<T>(call: () => Promise<T>, retryMs: number): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (err) {
      if (attempt === ATTEMPTS) throw err;
      await sleep(retryMs * attempt);
    }
  }
}

async function getJson(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Hugging Face answered ${res.status} for ${url}`);
  return res.json();
}

// Downloaded, so not trusted: anything but a text with a known category stops the job.
async function testSplit(retryMs: number) {
  const rows: { id: string; text: string; category: number }[] = [];
  let total = Infinity;
  while (rows.length < total) {
    const page = await retried(() => getJson(`${ROWS_URL}&offset=${rows.length}&length=${PAGE}`), retryMs);
    if (!Number.isInteger(page?.num_rows_total) || !page.rows?.length) throw new Error('Hugging Face sent no rows');
    total = page.num_rows_total;
    for (const { row } of page.rows) {
      const { texts: text, category } = row ?? {};
      if (typeof text !== 'string' || ![0, 1, 2, 3].includes(category)) throw new Error(`Row ${rows.length} of ${DATASET} is not a text with a category`);
      rows.push({ id: `w${rows.length}`, text, category });
    }
  }
  return rows;
}

async function messages(retryMs: number) {
  const { sha } = await retried(() => getJson(`https://huggingface.co/api/datasets/${DATASET}`), retryMs);
  const all = await testSplit(retryMs);
  const kept = all.filter((r) => r.category !== QUESTION);
  return { revision: sha as string, all, kept, key: kept.map((r) => CLASSES[r.category]!) };
}

// The file to save: the key's labels and each method's, in the same order. No texts are kept.
export async function wisesightJob(
  apiKey: string | undefined,
  tokenizerUrl: string,
  list: WordList,
  { retryMs = 2000, onProgress = (_done: number, _of: number) => {} } = {},
) {
  const { revision, all, kept, key } = await messages(retryMs);
  // The word list can say mixed, which is not one of the three: no clear direction, so neutral.
  const wordList = (await wordListFloor(kept, tokenizerUrl, list)).map((r) => (r.overall === 'mixed' ? 'neutral' : r.overall));

  const jev: string[] = [];
  let next = 0, done = 0, failed = false;
  const worker = async () => {
    while (next < kept.length && !failed) {
      const i = next++;
      const { fields: [overall] } = await retried(() => askLabels(kept[i]!.text, apiKey, QUESTIONS), retryMs).catch((err: Error) => {
        failed = true;
        throw new Error(`Row ${kept[i]!.id}: ${err.message}`);
      });
      jev[i] = overall!.label;
      onProgress(++done, kept.length);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));

  return {
    dataset: DATASET,
    split: 'test',
    revision,
    model: LABEL_MODEL,
    rows: all.length,
    dropped: all.length - kept.length,
    key,
    wordList,
    jev,
  };
}

// Above this projected time, a timed labeller does not run the full set (#25, story 29).
const MAX_PROJECTED_SECONDS = 3600;
type Timing = { messages: number; seconds: number; projectedSeconds: number };
// What is saved for one more labeller, besides what its load reported. labels is missing where the full run was skipped.
export type WisesightRun = { model: string; textsHash: string; medianMsPerReview: number; timing?: Timing; labels?: Labels['overall'][]; prompts?: unknown };

// One more labeller over the messages Jev labelled: one run, one message at a time, all of it or nothing.
// With timeFirst, that many messages, spread over the split, are timed first.
export async function wisesightLabellerJob(saved: { revision: string; key: string[] }, name: string, { retryMs = 2000, timeFirst = 0 } = {}): Promise<WisesightRun> {
  const { revision, kept, key } = await messages(retryMs);
  if (revision !== saved.revision) throw new Error(`Jev labelled revision ${saved.revision} of ${DATASET}, and it is now ${revision}. Re-run Jev first`);
  if (JSON.stringify(key) !== JSON.stringify(saved.key)) throw new Error(`The kept rows of ${DATASET} are not the messages Jev labelled`);

  const labeller: Labeller = chooseLabeller(name, undefined, QUESTIONS);
  try {
    const loaded = await labeller.load?.();
    const made = { model: labeller.model, ...loaded, textsHash: textsHash(kept) };
    let timing: Timing | undefined;
    if (timeFirst) {
      const step = Math.max(1, Math.floor(kept.length / timeFirst));
      const sample = kept.filter((_, i) => i % step === 0).slice(0, timeFirst);
      const start = performance.now();
      const { medianMsPerReview } = await oneRun(sample, labeller, 1);
      const seconds = (performance.now() - start) / 1000;
      timing = { messages: sample.length, seconds, projectedSeconds: (seconds / sample.length) * kept.length };
      if (timing.projectedSeconds >= MAX_PROJECTED_SECONDS) return { ...made, timing, medianMsPerReview };
    }
    const { labels, medianMsPerReview } = await oneRun(kept, labeller, 1);
    return { ...made, ...(timing && { timing }), medianMsPerReview, labels: labels.map((l) => l.overall) };
  } finally {
    labeller.close?.();
  }
}
