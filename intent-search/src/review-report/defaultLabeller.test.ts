import { describe, expect, it } from 'vitest';
import { pickDefault } from './defaultLabeller.ts';

const a = (over: object) => ({ name: 'A', qualifies: true, macroF1: 0.9, medianMs: 300, costPerReview: 0.0001, ...over });

describe('pickDefault', () => {
  it('names the best labeller when it is clearly ahead of the others that qualify', () => {
    const pick = pickDefault([a({}), a({ name: 'B', macroF1: 0.7, costPerReview: 0 })], new Set());
    expect(pick.name).toBe('A');
    expect(pick.reason).toMatch(/clearly above the strongest simple method/);
  });

  it('breaks a close call by cost, then time: an interval that includes 0 is no clear difference', () => {
    const cheaper = pickDefault([a({}), a({ name: 'B', macroF1: 0.88, costPerReview: 0 })], new Set(['B']));
    expect(cheaper.name).toBe('B');
    expect(cheaper.reason).toMatch(/no clear difference/);
    expect(cheaper.reason).not.toMatch(/\btie\b/i);
    const faster = pickDefault([a({}), a({ name: 'B', macroF1: 0.88, medianMs: 30 })], new Set(['B']));
    expect(faster.name).toBe('B');
  });

  it('ignores a labeller that does not qualify, however cheap', () => {
    expect(pickDefault([a({}), a({ name: 'B', qualifies: false, macroF1: 0.95, costPerReview: 0 })], new Set(['B'])).name).toBe('A');
  });

  it('says none qualifies, with the reason, when no labeller does', () => {
    const pick = pickDefault([a({ qualifies: false }), a({ name: 'B', qualifies: false })], new Set());
    expect(pick.name).toBeNull();
    expect(pick.reason).toMatch(/No labeller is clearly above the strongest simple method/);
  });

  it('puts a labeller with no measured cost behind one with a cost', () => {
    const pick = pickDefault([a({ costPerReview: undefined }), a({ name: 'B', costPerReview: 0.5 })], new Set(['B']));
    expect(pick.name).toBe('B');
  });
});
