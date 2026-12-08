import { describe, expect, it } from 'vitest';
import { buildReport } from './report.js';

// One query over `scores` ({ name: score }), scored for one arm.
const measure = (scores, mustShow, either = []) =>
  buildReport({ names: Object.keys(scores), queries: [{ query: 'q', mustShow, either }], scores: { arm: { q: scores } } }).queries[0].arms.arm;

describe('buildReport', () => {
  it('scores R-precision and average precision with either names removed', () => {
    // Without b the order is a, d, c, e: one of the top 2 is must show; AP = (1/1 + 2/3) / 2.
    const m = measure({ a: 4, b: 5, c: 2, d: 3, e: 1 }, ['a', 'c'], ['b']);
    expect(m.rPrecision).toBeCloseTo(1 / 2);
    expect(m.averagePrecision).toBeCloseTo(5 / 6);
  });

  it('averages tied scores over their possible orders', () => {
    // 3 orders of where the one must-show name falls, whatever order the names come in.
    const one = measure({ b: 0, c: 0, a: 0 }, ['a']);
    expect(one.rPrecision).toBeCloseTo(1 / 3);
    expect(one.averagePrecision).toBeCloseTo((1 + 1 / 2 + 1 / 3) / 3);
    // 2 must-show names at places {1,2}, {1,3} or {2,3}: AP 1, 5/6 or 7/12.
    const two = measure({ a: 0, b: 0, c: 0 }, ['a', 'b']);
    expect(two.rPrecision).toBeCloseTo(2 / 3);
    expect(two.averagePrecision).toBeCloseTo(29 / 36);
    // a is first; b, c, d tie across the cut at 2, so b is at place 2, 3 or 4.
    const across = measure({ d: 1, c: 1, a: 9, b: 1 }, ['a', 'b']);
    expect(across.rPrecision).toBeCloseTo(2 / 3);
    expect(across.averagePrecision).toBeCloseTo(31 / 36);
  });

  it('gives each arm its mean over the queries', () => {
    const report = buildReport({
      names: ['a', 'b'],
      queries: [
        { query: 'first', mustShow: ['a'], either: [] },
        { query: 'second', mustShow: ['b'], either: [] },
      ],
      scores: {
        same: { first: { a: 1, b: 0 }, second: { a: 1, b: 0 } },
        right: { first: { a: 1, b: 0 }, second: { a: 0, b: 1 } },
      },
    });
    expect(report.overall).toEqual({ same: { rPrecision: 0.5, averagePrecision: 0.75 }, right: { rPrecision: 1, averagePrecision: 1 } });
  });

  it('throws on a missing score', () => {
    expect(() => measure({ a: 1, b: undefined }, ['a'])).toThrow('arm has no score for "b" on "q"');
    expect(() => buildReport({ names: ['a'], queries: [{ query: 'q', mustShow: ['a'], either: [] }], scores: { arm: {} } })).toThrow(
      'arm has no score for "a" on "q"',
    );
    // An either name is not scored, yet its missing score still means the run is incomplete.
    expect(() => measure({ a: 1, b: null }, ['a'], ['b'])).toThrow('arm has no score for "b" on "q"');
  });

  it('refuses a key with no must-show name, or one that does not fit the names', () => {
    expect(() => measure({ a: 1 }, [])).toThrow('"q" has no must-show name');
    expect(() => measure({ a: 1 }, ['a', 'x'])).toThrow('"q" marks "x", which is not one of the names');
    expect(() => measure({ a: 1 }, ['a'], ['a'])).toThrow('"q" marks "a" twice');
  });
});
