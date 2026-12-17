import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rebuildDb } from '../server/db.ts';
import { handLabelProblems, savedFiles, textsHash } from './labeller.ts';

const url = (path: string) => new URL(`../../${path}`, import.meta.url);
const saved = existsSync(url('seed/review-labels.json'));
const read = (path: string) => readFileSync(url(path), 'utf8');

// The labelling job writes both files: until it has run there is nothing to test.
describe.skipIf(!saved)('saved labels', () => {
  it.each(['seed/review-labels.json', 'review-sentiment/label-runs.json'])('%s was made from the review texts as they are now', (file) => {
    const reviews = read('seed/reviews.jsonl').trim().split('\n').map((line) => JSON.parse(line));
    expect(JSON.parse(read(file)).textsHash, 'A review text changed since the labels were made. Re-run: node review-sentiment/label.js').toBe(textsHash(reviews));
  });

  // Red until the person has labelled every field under the cut: the failure lists what is left.
  it('has a hand label on every field under the cut, and on no other', () => {
    const hand = existsSync(url('seed/review-hand-labels.json')) ? JSON.parse(read('seed/review-hand-labels.json')) : {};
    expect(handLabelProblems(JSON.parse(read('seed/review-labels.json')).underCut, hand)).toEqual([]);
  });

  it('loads whole into the database', () => {
    expect(rebuildDb(':memory:').prepare('SELECT COUNT(*) AS n FROM review_label').get()).toEqual({ n: 155 * 7 });
  });
});

// The other labellers' runs, where they have been made. A stale one must not be scored.
const others = ['systemone', 'wangchanberta'].flatMap((name) => Object.values(savedFiles(name))).filter((file) => existsSync(url(file)));

describe.skipIf(!others.length)("other labellers' saved labels", () => {
  it.each(others)('%s was made from the review texts as they are now', (file) => {
    const reviews = read('seed/reviews.jsonl').trim().split('\n').map((line) => JSON.parse(line));
    expect(JSON.parse(read(file)).textsHash, 'A review text changed since the labels were made. Re-run: node review-sentiment/label.js with the labeller of that file').toBe(textsHash(reviews));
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
