import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rebuildDb } from '../server/db.ts';
import { textsHash } from './labeller.ts';

const url = (path: string) => new URL(`../../${path}`, import.meta.url);
const saved = existsSync(url('seed/review-labels.json'));
const read = (path: string) => readFileSync(url(path), 'utf8');

// The labelling job writes both files: until it has run there is nothing to test.
describe.skipIf(!saved)('saved labels', () => {
  it.each(['seed/review-labels.json', 'review-sentiment/label-runs.json'])('%s was made from the review texts as they are now', (file) => {
    const reviews = read('seed/reviews.jsonl').trim().split('\n').map((line) => JSON.parse(line));
    expect(JSON.parse(read(file)).textsHash, 'A review text changed since the labels were made. Re-run: node review-sentiment/label.js').toBe(textsHash(reviews));
  });

  it('loads whole into the database', () => {
    expect(rebuildDb(':memory:').prepare('SELECT COUNT(*) AS n FROM review_label').get()).toEqual({ n: 155 * 7 });
  });
});
