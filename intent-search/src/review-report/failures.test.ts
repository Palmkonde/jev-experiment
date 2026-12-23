import { describe, expect, it } from 'vitest';
import { failures } from './failures.ts';
import type { Labels } from './scoring.ts';

const none = { taste: 'not_mentioned', delivery_speed: 'not_mentioned', packaging: 'not_mentioned', price: 'not_mentioned', portion: 'not_mentioned', order_accuracy: 'not_mentioned' } as const;
const key = [
  { review_id: 'r1', overall: 'positive', ...none, taste: 'positive', case_type: 'negation' },
  { review_id: 'r2', overall: 'negative', ...none, case_type: 'none' },
] as Labels[];

describe('failures', () => {
  it('counts the wrong cells by field and by case type', () => {
    const labels = [
      { review_id: 'r1', overall: 'negative', ...none, taste: 'positive' },
      { review_id: 'r2', overall: 'negative', ...none, taste: 'positive' },
    ] as Labels[];
    const { byField, byCase } = failures(key, labels);
    expect(byField.overall).toEqual({ cells: 2, wrong: 1 });
    // r1 taste is right; r2 taste is said where the key has none, which is wrong.
    expect(byField.taste).toEqual({ cells: 2, wrong: 1 });
    // Not mentioned by both is no cell.
    expect(byField.price).toEqual({ cells: 0, wrong: 0 });
    expect(byCase.negation).toEqual({ cells: 2, wrong: 1 });
    expect(byCase.none).toEqual({ cells: 2, wrong: 1 });
  });

  it('counts a mention the labeller misses as wrong, and gives no aspect cells to a labeller that gives only the overall polarity', () => {
    const missed = failures(key, [
      { review_id: 'r1', overall: 'positive', ...none },
      { review_id: 'r2', overall: 'negative', ...none },
    ] as Labels[]);
    expect(missed.byField.taste).toEqual({ cells: 1, wrong: 1 });
    const overallOnly = failures(key, key.map(({ review_id, overall }) => ({ review_id, overall })));
    expect(overallOnly.byField.taste).toEqual({ cells: 0, wrong: 0 });
    expect(overallOnly.byField.overall).toEqual({ cells: 2, wrong: 0 });
  });

  it('counts an invalid reply as a wrong cell, also where the key says "not mentioned"', () => {
    const { byField } = failures(key, [
      { review_id: 'r1', overall: 'invalid', ...none, taste: 'invalid' },
      { review_id: 'r2', overall: 'negative', ...none, taste: 'invalid' },
    ]);
    expect(byField.overall).toEqual({ cells: 2, wrong: 1 });
    expect(byField.taste).toEqual({ cells: 2, wrong: 2 });
  });
});
