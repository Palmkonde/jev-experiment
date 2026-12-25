import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMBINED_PROMPT } from '../lib/constants.ts';
import { rebuildDb } from '../server/db.ts';
import { chooseLabeller, COMBINED_GRAMMAR, handLabelProblems, labellerNames, savedFiles, textsHash, TYPHOON_PROMPTS, typhoonPrompts } from './labeller.ts';
import { QUESTIONS as WISESIGHT_QUESTIONS } from './wisesight.ts';

const url = (path: string) => new URL(`../../${path}`, import.meta.url);
const saved = existsSync(url('seed/review-labels.json'));
const read = (path: string) => readFileSync(url(path), 'utf8');

// The labelling job writes both files: until it has run there is nothing to test.
describe.skipIf(!saved)('saved labels', () => {
  // Red until the person has labelled every field under the cut: the failure lists what is left.
  it('has a hand label on every field under the cut, and on no other', () => {
    const hand = existsSync(url('seed/review-hand-labels.json')) ? JSON.parse(read('seed/review-hand-labels.json')) : {};
    expect(handLabelProblems(JSON.parse(read('seed/review-labels.json')).underCut, hand)).toEqual([]);
  });

  it('loads whole into the database', () => {
    expect(rebuildDb(':memory:').prepare('SELECT COUNT(*) AS n FROM review_label').get()).toEqual({ n: 155 * 7 });
  });
});

// Every labeller's runs, where they have been made. A stale one must not be scored.
const made = labellerNames
  .flatMap((name) => Object.values(savedFiles(name)).map((file) => [file, name] as const))
  .filter(([file]) => existsSync(url(file)));

describe.skipIf(!made.length)("labellers' saved runs", () => {
  it.each(made)('%s was made from the review texts and by the model as they are now', (file, name) => {
    const reviews = read('seed/reviews.jsonl').trim().split('\n').map((line) => JSON.parse(line));
    const saved = JSON.parse(read(file));
    const rerun = `Re-run: node review-sentiment/label.js ${name}`;
    expect(saved.textsHash, `A review text changed since the labels were made. ${rerun}`).toBe(textsHash(reviews));
    expect(saved.model, `The labeller's model changed since the labels were made. ${rerun}`).toBe(chooseLabeller(name, undefined).model);
    if (name === 'typhoon') expect(saved.prompts, `The prompts changed since the labels were made. ${rerun}`).toEqual(TYPHOON_PROMPTS);
    // The 30B gets the 4B's prompts, without the grammar it would ignore.
    if (name === 'typhoon-30b') expect(saved.prompts, `The prompts changed since the labels were made. ${rerun}`).toEqual(Object.fromEntries(Object.entries(TYPHOON_PROMPTS).map(([field, { prompt }]) => [field, { prompt }])));
    if (name === 'typhoon-combined') expect(saved.prompts, `The prompt changed since the labels were made. ${rerun}`).toEqual({ combined: { prompt: COMBINED_PROMPT, grammar: COMBINED_GRAMMAR } });
    if (name === 'typhoon-30b-combined') expect(saved.prompts, `The prompt changed since the labels were made. ${rerun}`).toEqual({ combined: { prompt: COMBINED_PROMPT } });
  });
});

const wisesight = JSON.parse(read('review-sentiment/wisesight.json'));

describe('labellers’ saved wisesight runs', () => {
  it.each(Object.keys(wisesight.compared ?? {}))('%s was made by the model as it is now, on every message Jev labelled', (name) => {
    const made = wisesight.compared[name];
    const rerun = `Re-run: node review-sentiment/wisesight.js ${name}`;
    expect(made.model, `The labeller's model changed. ${rerun}`).toBe(chooseLabeller(name, undefined).model);
    if (name === 'typhoon') expect(made.prompts, `The prompts changed. ${rerun}`).toEqual(typhoonPrompts(WISESIGHT_QUESTIONS));
    // A run skipped for its projected time has no labels.
    if (made.labels) expect(made.labels, rerun).toHaveLength(wisesight.key.length);
  });
});

describe('hand-label check', () => {
  const underCut = [
    { review_id: 'r007', field: 'packaging', label: 'positive', probability: 0.46 },
    { review_id: 'r023', field: 'overall', label: 'positive', probability: 0.54 },
  ] as const;

  it('passes when every field under the cut, and no other, has a hand label', () => {
    expect(handLabelProblems([...underCut], { r007: { packaging: 'positive' }, r023: { overall: 'mixed' } })).toEqual([]);
  });

  it('names each field under the cut that has none, and each hand label on a field that is not under it', () => {
    expect(handLabelProblems([...underCut], { r007: { packaging: 'positive', taste: 'negative' } })).toEqual([
      'r023 overall: no hand label',
      'r007 taste: not under the cut',
    ]);
  });
});
