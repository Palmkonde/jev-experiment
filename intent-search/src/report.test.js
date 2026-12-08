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

describe('buildReport tag suggestion', () => {
  const build = (kept, scores) =>
    buildReport({ names: ['x'], queries: [], scores: {}, tags: { tags: ['ทอด', 'ไก่', 'หมู'], kept, scores } }).tags;

  it('pools hits over all kept tags, a tie with the N-th tag counting as a hit', () => {
    // ไก่ทอด keeps 2: ไก่ is ranked 3rd but tied with the 2nd, so both hit. หมูกรอบ keeps 1, ranked 2nd: a miss.
    // น้ำเปล่า keeps nothing and adds nothing. Pooled: 2 of 3, not the mean of 1 and 0.
    const report = build(
      { ไก่ทอด: ['ทอด', 'ไก่'], หมูกรอบ: ['หมู'], น้ำเปล่า: [] },
      { jev: { ไก่ทอด: { หมู: 0.9, ทอด: 0.5, ไก่: 0.5 }, หมูกรอบ: { ทอด: 0.9, หมู: 0.2, ไก่: 0.1 }, น้ำเปล่า: { ทอด: 0, ไก่: 0, หมู: 0 } } },
    );
    expect(report).toMatchObject({ names: 3, withoutKeptTag: 1, tags: 3, kept: 3 });
    expect(report.arms.jev).toEqual({ hits: 2, rPrecision: 2 / 3 });
  });

  it('gives the floor a hit only for a kept tag whose word is in the name', () => {
    // ไก่ทอด holds both its kept tags. ข้าวมันไก่ holds ไก่ but not its other kept tag หมู: a tag not in the name never hits.
    const report = build({ ไก่ทอด: ['ทอด', 'ไก่'], ข้าวมันไก่: ['ไก่', 'หมู'] }, {});
    expect(report.arms.contains).toEqual({ hits: 3, rPrecision: 3 / 4 });
  });

  it('throws on a missing tag score or a kept tag outside the tags', () => {
    expect(() => build({ a: ['ทอด'] }, { jev: { a: { ทอด: 1, ไก่: 0 } } })).toThrow('jev has no score for tag "หมู" on "a"');
    expect(() => build({ a: ['ปู'] }, {})).toThrow('"a" keeps "ปู", which is not one of the tags');
  });
});

describe('buildReport menu growth', () => {
  const grow = (searches) =>
    buildReport({ names: ['x'], queries: [], scores: {}, growth: { pricePerMillionInputTokens: 0.042, sizes: [{ names: 1000, searches }] } }).growth;
  const request = (inputTokens, extra) => ({ status: 200, questions: 5, answered: 5, inputTokens, model: 'jev-1', ...extra });

  it('gives p50 and p95 of the searches (nearest rank), and no cost for an arm that sends no request', () => {
    // 1..20 ms in any order: the 10th and the 19th smallest.
    const searches = Array.from({ length: 20 }, (_, i) => ({ ms: ((i * 7) % 20) + 1 }));
    expect(grow({ bm25: searches }).sizes[0].arms.bm25).toMatchObject({ searches: 20, complete: 20, p50: 10, p95: 19, costPer1000: 0 });
  });

  it('costs a search by the input tokens of all its requests, per 1,000 searches', () => {
    const { arms } = grow({ jev: [{ ms: 5, requests: [request(60_000), request(40_000)] }, { ms: 7, requests: [request(50_000), request(50_000)] }] }).sizes[0];
    expect(arms.jev.requestsPerSearch).toBe(2);
    expect(arms.jev.costPer1000).toBeCloseTo(4.2);
  });

  it('keeps a search with a refused or short request out of latency and cost, and counts why', () => {
    const report = grow({
      jev: [
        { ms: 100, requests: [request(1000), request(1000)] },
        { ms: 1, requests: [request(1000), { status: 429, questions: 5, answered: 0 }] },
        { ms: 2, requests: [{ status: 429, questions: 5, answered: 0 }, { status: 529, questions: 5, answered: 0 }] },
        { ms: 3, requests: [request(1000, { answered: 4 }), { error: 'timeout', questions: 5, answered: 0 }] },
      ],
    });
    expect(report.sizes[0].arms.jev).toMatchObject({ searches: 4, complete: 1, p50: 100, p95: 100, failedRequests: { 429: 2, 529: 1, incomplete: 1, timeout: 1 } });
    expect(report.sizes[0].arms.jev.costPer1000).toBeCloseTo(0.084);
    const none = grow({ jev: [{ ms: 2, requests: [{ status: 429, questions: 5, answered: 0 }] }] }).sizes[0].arms.jev;
    expect(none).toMatchObject({ complete: 0, p50: null, p95: null, costPer1000: null });
  });

  it('lists every version Jev answered as', () => {
    const report = grow({ jev: [{ ms: 1, requests: [request(1), request(1, { model: 'jev-2' })] }] });
    expect(report.models).toEqual(['jev-1', 'jev-2']);
  });
});
