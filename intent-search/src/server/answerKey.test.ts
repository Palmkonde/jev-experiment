import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const url = (path: string) => new URL(`../../${path}`, import.meta.url);
const jsonl = (path: string): any[] => readFileSync(url(path), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
const written = existsSync(url('seed/answer-key.jsonl'));
const aspects = ['taste', 'delivery_speed', 'packaging', 'price', 'portion', 'order_accuracy'];
const polarities = ['positive', 'neutral', 'negative', 'mixed'];

// A person writes the key (review-sentiment/sheet.js check): until then there is nothing to test.
describe.skipIf(!written)('answer key', () => {
  const key = written ? jsonl('seed/answer-key.jsonl') : [];

  it('has one row for each of the 155 reviews, with its planted case type', () => {
    const cases = JSON.parse(readFileSync(url('review-sentiment/planted-cases.json'), 'utf8'));
    expect(key).toHaveLength(155);
    expect(key.map((r) => r.review_id)).toEqual(jsonl('seed/reviews.jsonl').map((r) => r.id));
    for (const r of key) {
      expect(Object.keys(r).sort(), r.review_id).toEqual(['review_id', 'overall', ...aspects, 'case_type'].sort());
      expect(polarities, r.review_id).toContain(r.overall);
      for (const a of aspects) expect([...polarities, 'not_mentioned'], r.review_id).toContain(r[a]);
      expect(r.case_type, r.review_id).toBe(cases[r.review_id]);
    }
  });

  it.each(aspects)('mentions %s in 30 reviews or more, positive and negative 10 times or more each', (aspect) => {
    expect(key.filter((r) => r[aspect] !== 'not_mentioned').length).toBeGreaterThanOrEqual(30);
    expect(key.filter((r) => r[aspect] === 'positive').length).toBeGreaterThanOrEqual(10);
    expect(key.filter((r) => r[aspect] === 'negative').length).toBeGreaterThanOrEqual(10);
  });
});
