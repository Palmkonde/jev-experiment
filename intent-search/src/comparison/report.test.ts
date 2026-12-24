import { describe, expect, it } from 'vitest';
import { buildReport, IN_TOP, repeatedRuns, reranked, scoreShifts, verdictOf } from './report.ts';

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
  const request = (inputTokens, extra?: object) => ({ status: 200, questions: 5, answered: 5, inputTokens, model: 'jev-1', ...extra });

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

describe('buildReport runs of one arm', () => {
  const queries = [
    { query: 'first', mustShow: ['a'], either: [] },
    { query: 'second', mustShow: ['a'], either: [] },
  ];
  const right = { a: 1, b: 0 };
  const wrong = { a: 0, b: 1 };
  const build = (arm) => buildReport({ names: ['a', 'b'], queries, scores: { arm } });

  it('gives the mean and the min and max across runs, per query and overall', () => {
    // Run 1 is right on both queries, run 2 on neither but first, run 3 on neither: R-precision 1, 0.5, 0 overall.
    const report = build({ first: [right, right, wrong], second: [right, wrong, wrong] });
    expect(report.overall.arm.rPrecision).toBeCloseTo(1 / 2);
    expect(report.overall.arm.range.rPrecision).toEqual([0, 1]);
    expect(report.queries[1].arms.arm.rPrecision).toBeCloseTo(1 / 3);
    expect(report.queries[1].arms.arm.range.rPrecision).toEqual([0, 1]);
    expect(report.queries[1].arms.arm.range.averagePrecision).toEqual([0.5, 1]);
  });

  it('throws on a query with fewer runs than the others, or a run with a missing score', () => {
    expect(() => build({ first: [right, right], second: [right] })).toThrow('arm has 1 runs on "second" and 2 on another query');
    expect(() => build({ first: [right, right], second: [right, { a: 1 }] })).toThrow('arm has no score for "b" on "second"');
  });
});

describe('buildReport negation and query types', () => {
  const query = (name, type) => ({ query: name, type, mustShow: ['a'], either: [] });
  const right = { a: 1, b: 0 };
  const wrong = { a: 0, b: 1 };
  const report = buildReport({
    names: ['a', 'b'],
    queries: [query('one', 'ingredient'), query('two', 'situation'), query('not', 'negation')],
    scores: { x: { one: right, two: right, not: wrong }, y: { one: wrong, two: wrong, not: right } },
    compare: [['x', 'y']],
  });

  it('leaves negation out of the overall numbers and the differences', () => {
    expect(report.overallQueries).toBe(2);
    expect(report.overall.x.rPrecision).toBe(1);
    expect(report.overall.y.rPrecision).toBe(0);
    expect(report.differences[0].rPrecision).toEqual({ mean: 1, low: 1, high: 1 });
  });

  it('gives each query type its own numbers, negation too', () => {
    expect(report.types.map((t) => [t.type, t.queries, t.arms.x.rPrecision])).toEqual([
      ['ingredient', 1, 1],
      ['situation', 1, 1],
      ['negation', 1, 0],
    ]);
  });
});

describe('buildReport differences between arms', () => {
  // x is right and y wrong on the first `wins` queries; both are right on the rest.
  const build = (wins, count) => {
    const queries = Array.from({ length: count }, (_, i) => ({ query: `q${i}`, mustShow: ['a'], either: [] }));
    const scores = (isRight) => Object.fromEntries(queries.map((q, i) => [q.query, isRight(i) ? { a: 1, b: 0 } : { a: 0, b: 1 }]));
    return buildReport({ names: ['a', 'b'], queries, scores: { x: scores(() => true), y: scores((i) => i >= wins) }, compare: [['x', 'y']] })
      .differences[0];
  };

  it('gives the mean difference with a 95% bootstrap interval over the queries', () => {
    // Resampling 2 queries with differences 1 and 0 gives a mean of 0 or 1 a quarter of the time each.
    expect(build(1, 2)).toMatchObject({ arm: 'x', minus: 'y', rPrecision: { mean: 0.5, low: 0, high: 1 } });
  });

  it('draws the same resamples on every build', () => {
    const first = build(7, 25);
    expect(build(7, 25)).toEqual(first);
    // 7 wins in 25: the mean is 0.28, and the interval is about 0.28 ± 1.96 × sqrt(0.28 × 0.72 / 25).
    expect(first.rPrecision.mean).toBeCloseTo(0.28);
    expect(first.rPrecision.low).toBeGreaterThanOrEqual(0.08);
    expect(first.rPrecision.low).toBeLessThanOrEqual(0.16);
    expect(first.rPrecision.high).toBeGreaterThanOrEqual(0.4);
    expect(first.rPrecision.high).toBeLessThanOrEqual(0.48);
  });
});

describe('buildReport top names of a query', () => {
  const top = (scores, mustShow, either = []) => measure(scores, mustShow, either);

  it('lists the names in score order with their mark, either names taking no place', () => {
    const m = top({ a: 1, b: 3, c: 2 }, ['a'], ['c']);
    expect(m.top).toEqual([
      { name: 'b', score: 3, mark: 'mustHide', place: 1, lastPlace: 1 },
      { name: 'c', score: 2, mark: 'either', place: null, lastPlace: null },
      { name: 'a', score: 1, mark: 'mustShow', place: 2, lastPlace: 2 },
    ]);
    expect(m.tied).toBeNull();
  });

  it('gives tied names the same range of places, so that list order decides none', () => {
    const m = top({ a: 2, b: 1, c: 1, d: 1 }, ['a', 'c'], ['d']);
    expect(m.top.map((t) => [t.name, t.place, t.lastPlace])).toEqual([
      ['a', 1, 1],
      ['b', 2, 3],
      ['c', 2, 3],
      ['d', null, null],
    ]);
  });

  it('stops at 10 places, or R when larger, and counts a tied group that does not fit instead of listing part of it', () => {
    const names = Array.from({ length: 15 }, (_, i) => `n${i}`);
    const scores = Object.fromEntries(names.map((n, i) => [n, i < 2 ? 5 - i : 0]));
    const few = top(scores, ['n0', 'n14']);
    expect(few.top.map((t) => t.name)).toEqual(['n0', 'n1']);
    expect(few.tied).toEqual({ score: 0, names: 13, mustShow: 1 });
    const many = top(Object.fromEntries(names.map((n, i) => [n, 15 - i])), names.slice(0, 12));
    expect(many.top).toHaveLength(12);
    expect(many.tied).toBeNull();
  });

  it('orders an arm with several runs by its mean score', () => {
    const report = buildReport({
      names: ['a', 'b'],
      queries: [{ query: 'q', mustShow: ['a'], either: [] }],
      scores: { arm: { q: [{ a: 0.75, b: 0.5 }, { a: 0, b: 0.5 }] } },
    });
    expect(report.queries[0].arms.arm.top.map((t) => [t.name, t.score])).toEqual([['b', 0.5], ['a', 0.375]]);
  });
});

describe('buildReport Jev calls', () => {
  const call = (relatedness, extra?: object) => ({ model: 'jev-1', inputTokens: 1_000_000, outputTokens: 5, relatedness, ...extra });
  const build = (runs) =>
    buildReport({ names: ['a', 'b'], queries: [{ query: 'q', mustShow: ['a'], either: [] }], scores: {}, jev: { pricePerMillionInputTokens: 0.042, runs } });

  it('scores Jev from its calls, and totals the tokens they used and what they cost', () => {
    const report = build({ q: [call({ a: 0.9, b: 0.1 }), call({ a: 0.1, b: 0.9 })] });
    expect(report.overall.jev.rPrecision).toBeCloseTo(0.5);
    expect(report.jev).toMatchObject({ models: ['jev-1'], runs: 2, calls: 2, inputTokens: 2_000_000, outputTokens: 10 });
    expect(report.jev.cost).toBeCloseTo(0.084);
  });

  it('lists every version Jev answered as', () => {
    expect(build({ q: [call({ a: 1, b: 0 }), call({ a: 1, b: 0 }, { model: 'jev-2' })] }).jev.models).toEqual(['jev-1', 'jev-2']);
  });

  it('throws when a base query has no call', () => {
    expect(() => build({})).toThrow('jev has no score for "a" on "q"');
  });
});

describe('buildReport query variants', () => {
  const right = { a: 1, b: 0 };
  const wrong = { a: 0, b: 1 };
  const query = (name, type) => ({ query: name, type, mustShow: ['a'], either: [] });
  const queries = [query('one', 'ingredient'), query('two', 'situation'), query('not', 'negation')];
  const variant = (name) => ({ query: name, typo: `${name} typo`, english: `${name} english`, romanized: `${name} romanized`, chatty: `${name} chatty` });
  const variants = queries.map((q) => variant(q.query));
  // The arm is right everywhere except on the texts in `misses`.
  const scores = (...misses) => {
    const texts = [...queries.map((q) => q.query), ...variants.flatMap((v) => Object.values(v).slice(1))];
    return Object.fromEntries(texts.map((t) => [t, misses.includes(t) ? wrong : right]));
  };
  const build = (arm, given = variants) => buildReport({ names: ['a', 'b'], queries, variants: given, scores: { arm } });

  it('gives each variant kind its quality and its drop from the base queries, negation on its own', () => {
    // typo misses one of the 2 counted queries, english misses the negation query only, and `two` itself is missed.
    const { overall, variants: { kinds } } = build(scores('two', 'one typo', 'two typo', 'not english'));
    expect(overall.arm.rPrecision).toBe(0.5); // the base queries alone
    expect(kinds.map((k) => [k.kind, k.arms.arm.rPrecision, k.arms.arm.drop.rPrecision.mean, k.negation.arm.rPrecision, k.negation.arm.drop.rPrecision.mean])).toEqual([
      ['typo', 0, 0.5, 1, 0],
      ['english', 1, -0.5, 0, 1],
      ['romanized', 1, -0.5, 1, 0],
      ['chatty', 1, -0.5, 1, 0],
    ]);
  });

  it('gives the drop an interval that resamples base queries, not variants or runs', () => {
    // Of 2 base queries one drops by 1 and one by 0: a resample's mean is 0 or 1 a quarter of the time each.
    const arm = Object.fromEntries(Object.entries(scores('one typo')).map(([t, s]) => [t, [s, s, s]]));
    expect(build(arm).variants.kinds[0].arms.arm.drop.rPrecision).toEqual({ mean: 0.5, low: 0, high: 1 });
  });

  it('scores each variant with its base query\'s answer key, and lists it under that query', () => {
    const [one] = build(scores('one english')).queries;
    expect(one.variants.map((v) => [v.kind, v.query, v.arms.arm.rPrecision, v.arms.arm.top[0].mark])).toEqual([
      ['typo', 'one typo', 1, 'mustShow'],
      ['english', 'one english', 0, 'mustHide'],
      ['romanized', 'one romanized', 1, 'mustShow'],
      ['chatty', 'one chatty', 1, 'mustShow'],
    ]);
  });

  it('throws on a missing variant or score, or a text used twice', () => {
    expect(() => build(scores(), variants.slice(1))).toThrow('"one" has no typo variant');
    expect(() => build(scores(), [...variants, variant('three')])).toThrow('"three" has variants but is not a base query');
    const { 'two chatty': _, ...unrun } = scores();
    expect(() => build(unrun)).toThrow('arm has no score for "a" on "two chatty"');
    // Scores are saved by text: a variant typed like another query would silently take its scores.
    expect(() => build(scores(), [{ ...variants[0], typo: 'two' }, ...variants.slice(1)])).toThrow('"two" is typed twice');
  });
});

describe('buildReport combined arm', () => {
  const names = ['a', 'b', 'c', 'd'];
  const retriever = { a: 0.9, b: 0.8, c: 0.7, d: 0.6 };
  const jevRun = (relatedness) => ({ model: 'jev-1', inputTokens: 1, outputTokens: 1, relatedness });
  const version = (top) => ({ first: 'bge-m3', then: 'jev', top });
  const build = (runs, extra?: object) =>
    buildReport({
      names,
      queries: [{ query: 'q', mustShow: ['b'], either: [] }],
      scores: { 'bge-m3': { q: retriever } },
      jev: { pricePerMillionInputTokens: 0.042, runs },
      combine: { combined: version(2) },
      ...extra,
    });

  it("orders the retriever's top names by relatedness, and leaves the rest after them in the retriever's order", () => {
    // d has the highest relatedness and c more than a, but neither is in the top 2.
    const { top } = build({ q: [jevRun({ a: 0.1, b: 0.5, c: 0.2, d: 0.99 })] }).queries[0].arms.combined;
    expect(top.map((t) => t.name)).toEqual(['b', 'a', 'c', 'd']);
  });

  it('has one ordering for each Jev run, and enters the differences like any arm', () => {
    const right = jevRun({ a: 0.1, b: 0.5, c: 0, d: 0 });
    const wrong = jevRun({ a: 0.5, b: 0.1, c: 0, d: 0 });
    const report = build({ q: [right, wrong] }, { compare: [['combined', 'bge-m3']] });
    expect(report.overall.combined.rPrecision).toBe(0.5);
    expect(report.overall.combined.range.rPrecision).toEqual([0, 1]);
    expect(report.differences[0].rPrecision.mean).toBe(0.5);
  });

  it('orders the query variants too', () => {
    const texts = ['q', 't', 'e', 'r', 'c'];
    const run = jevRun({ a: 0.1, b: 0.5, c: 0, d: 0 });
    const report = build(Object.fromEntries(texts.map((t) => [t, [run]])), {
      variants: [{ query: 'q', typo: 't', english: 'e', romanized: 'r', chatty: 'c' }],
      scores: { 'bge-m3': Object.fromEntries(texts.map((t) => [t, retriever])) },
    });
    expect(report.variants.kinds.map((k) => k.arms.combined.rPrecision)).toEqual([1, 1, 1, 1]);
  });

  it('gives names with the same mean across runs the same places, whatever order floating point added them in', () => {
    // Both a and b average 0.2 over the runs; added as numbers, the two sums differ in the last digit.
    const run = (a, b) => jevRun({ a, b, c: 0, d: 0 });
    const { jev, combined } = build({ q: [run(0.1, 0.3), run(0.2, 0.2), run(0.3, 0.1)] }).queries[0].arms;
    for (const { top } of [jev, combined]) expect(top.slice(0, 2).map((t) => [t.place, t.lastPlace])).toEqual([[1, 2], [1, 2]]);
  });

  it('names the arm whose score is missing, not the combined arm', () => {
    expect(() => build({})).toThrow('jev has no score for "a" on "q"');
  });

  it('holds several versions at once, each with its own shortlist, and none changes another', () => {
    // d has the highest relatedness, but only the version that takes all 4 names asks about it.
    const runs = { q: [jevRun({ a: 0.1, b: 0.5, c: 0.2, d: 0.99 }), jevRun({ a: 0.6, b: 0.5, c: 0.2, d: 0.99 })] };
    const report = build(runs, { combine: { combined: version(2), longer: version(4) } });
    expect(report.queries[0].arms.longer.top.map((t) => t.name)).toEqual(['d', 'b', 'a', 'c']);
    expect(report.overall.longer).toEqual(report.overall.jev);
    expect(report.queries[0].arms.combined).toEqual(build(runs).queries[0].arms.combined);
  });

  it("gives each version's share of must-show names in its shortlist, the mean over the queries outside negation", () => {
    const query = (name, type, mustShow) => ({ query: name, type, mustShow, either: [] });
    const texts = ['one', 'two', 'not'];
    // The top 2 is a and b: it holds 1 of 1 and 1 of 3 must-show names (mean 2/3, pooled 2/4). The top 3 holds 2 of the 3.
    const { shortlists } = build(Object.fromEntries(texts.map((t) => [t, [jevRun(retriever)]])), {
      queries: [query('one', 'ingredient', ['a']), query('two', 'situation', ['b', 'c', 'd']), query('not', 'negation', ['d'])],
      scores: { 'bge-m3': Object.fromEntries(texts.map((t) => [t, retriever])) },
      combine: { combined: version(2), longer: version(3) },
    });
    expect(shortlists.combined).toMatchObject({ top: 2 });
    expect(shortlists.combined.mustShowShare).toBeCloseTo(2 / 3);
    expect(shortlists.longer.mustShowShare).toBeCloseTo((1 + 2 / 3) / 2);
  });

  it('estimates the cost of a shortlist from the searches measured on this menu, on a line between the two lengths', () => {
    const search = (inputTokens) => [{ ms: 1, requests: [{ status: 200, questions: 1, answered: 1, inputTokens, model: 'jev-1' }] }];
    // At $1 per million tokens, 1,000 searches cost $2 with 2 names and $3 with all 4, so $2.50 with 3. The larger menu does not count.
    const sizes = [
      { names: 4, searches: { jev: search(3000), combined: search(2000) } },
      { names: 1000, searches: { jev: search(900_000), combined: search(9000) } },
    ];
    const combine = { combined: version(2), longer: version(3), all: version(4) };
    const cost = (extra) => Object.values(build({ q: [jevRun(retriever)] }, { combine, ...extra }).shortlists).map((s) => s.costPer1000);
    const [two, three, four] = cost({ growth: { pricePerMillionInputTokens: 1, sizes } });
    expect(two).toBeCloseTo(2);
    expect(three).toBeCloseTo(2.5);
    expect(four).toBeCloseTo(3);
    expect(cost({})).toEqual([null, null, null]);
  });
});

describe('a shortlist scored in requests of its own', () => {
  it('puts the names that were asked about first, by their score, and the rest after them in the first order', () => {
    const similarity = { a: 0.9, b: 0.8, c: 0.7 };
    expect(reranked(similarity, { a: 0.1, b: 0.5 })).toEqual({ a: IN_TOP + 0.1, b: IN_TOP + 0.5, c: 0.7 });
  });
});

describe('score shifts', () => {
  it('compares the names of one run with the same names in another, over the queries of the first', () => {
    const shifts = scoreShifts({ q: { a: 0.5, b: 0.25 } }, { q: { a: 0.5, b: 0.75, c: 1 }, r: { a: 0 } });
    expect(shifts).toEqual({ scores: 2, changed: 1, mean: 0.25, widest: 0.5 });
  });
});

describe('repeated runs', () => {
  it('counts the query and name pairs whose score is not the same in every run, and the widest gap', () => {
    const same = { a: 0.5, b: 0.1 };
    expect(repeatedRuns({ q: [same, same, same], r: [same, { a: 0.5, b: 0.4 }, { a: 0.5, b: 0.2 }] })).toEqual({ runs: 3, scores: 4, changed: 1, widest: 0.4 - 0.1 });
    expect(repeatedRuns({ q: [same, same] })).toEqual({ runs: 2, scores: 2, changed: 0, widest: 0 });
    // A query that ran once shows nothing about repeats.
    expect(repeatedRuns({ once: [same], q: [same, same] })).toEqual({ runs: 2, scores: 2, changed: 0, widest: 0 });
  });
});

describe('verdict on a difference', () => {
  it('is clear only when the interval excludes 0', () => {
    expect(verdictOf({ mean: -0.2, low: -0.3, high: -0.1 })).toBe('clearly worse');
    expect(verdictOf({ mean: 0.2, low: 0.1, high: 0.3 })).toBe('clearly better');
    expect(verdictOf({ mean: 0.1, low: 0, high: 0.2 })).toBe('no clear difference');
    expect(verdictOf({ mean: -0.1, low: -0.2, high: 0 })).toBe('no clear difference');
  });
});
