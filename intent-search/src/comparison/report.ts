// buildReport({ names, queries: [{ type, query, mustShow: [name], either: [name] }], scores: { arm: { query: { name: score } or one per run } },
//   jev?: { pricePerMillionInputTokens, runs: { query: [{ model, inputTokens, outputTokens, relatedness: { name: p } }] } }, compare?: [[arm, minus]] })
// -> { names (the count), overall: { arm: measured }, overallQueries, types: [{ type, queries (count), arms: like overall }],
//   differences: [{ arm, minus, rPrecision and averagePrecision: { mean, low, high } }],
//   queries: [{ type, query, mustShow, either (both counts), arms: { arm: measured and { top, tied } } }], jev? }
// measured is { rPrecision, averagePrecision }, the mean across runs, plus range: { measure: [min, max] } when there are several.
// Overall numbers and differences leave negation out; types holds it on its own.
// `jev` adds the arm of that name from its saved calls, and report.jev: { models, runs, calls, inputTokens, outputTokens, cost }.
// Optional `tags` and `growth` add report.tags and report.growth: see tagSuggestion and menuGrowth.
// `variants`: [{ query: base query, typo, english, romanized, chatty }], one per base query, scored with its answer key. Adds
//   report.variants: { kinds: [{ kind, arms: { arm: measured and drop }, negation?: like arms }] } and, on each query,
//   variants: [{ kind, query, arms: like the query's }]. drop is the base queries minus the variants, like a difference.
// `combine`: { arm: { first, then, top } } adds one combined arm per entry: the `first` arm's `top` names ordered by the `then`
// arm's score, one order per run of `then`, the rest after them in `first`'s order. Its scores are order keys: IN_TOP + the `then` score, else the `first` score.
// So `then` must be a probability and `first` never reach IN_TOP, as Jev's relatedness and a cosine similarity do.
//   Adds report.shortlists: { arm: { top, mustShowShare, costPer1000 } }. mustShowShare is the share of a query's must-show
//   names inside the shortlist, the mean over the queries outside negation. costPer1000 is an estimate: see shortlistCost.
// Every name that is neither must show nor either is must hide. Throws on a missing score or run, a key that cannot be
// scored, a missing variant, or a text used twice.
import { seededRandom } from '../lib/random.ts';

const MEASURES = ['rPrecision', 'averagePrecision'] as const;
const VARIANT_KINDS = ['typo', 'english', 'romanized', 'chatty'] as const;
const NEGATION = 'negation';
const TOP_PLACES = 10;
const RESAMPLES = 10_000;
const SEED = 1;
export const IN_TOP = 2;

type Measure = (typeof MEASURES)[number];
type Measures = Record<Measure, number>;
type Measured = Measures & { range?: Record<Measure, number[]> };
type Interval = { mean: number; low: number; high: number };
type Score = Record<string, number>;
type Query = { type?: string; query: string; mustShow: string[]; either: string[] };
type JevRun = { model: string; inputTokens: number; outputTokens: number; relatedness: Score };
type Jev = { pricePerMillionInputTokens: number; runs: Record<string, JevRun[]> };
type Tags = { tags: string[]; kept: Record<string, string[]>; scores: Record<string, Record<string, Score>> };
type JevRequest = { status?: number; error?: string; questions: number; answered: number; inputTokens?: number; model?: string };
type GrowthSize = { names: number; searches: Record<string, { ms: number; requests?: JevRequest[] }[]> };
type Growth<S> = { pricePerMillionInputTokens: number; sizes: S[] };
type Combine = { first: string; then: string; top: number };
type Tied = { score: number; names: number; mustShow: number };
type Top = { name: string; score: number; mark: 'mustShow' | 'either' | 'mustHide'; place: number | null; lastPlace: number | null };
type Names = { top: Top[]; tied: Tied | null };
type Scored = Record<string, { measuredRuns: Measures[] } & Names>;

const average = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const eachMeasure = <T>(value: (m: Measure) => T) => Object.fromEntries(MEASURES.map((m) => [m, value(m)])) as Record<Measure, T>;

export function buildReport<S extends GrowthSize>({
  names,
  queries,
  variants,
  scores,
  jev,
  compare = [],
  combine = {},
  tags,
  growth,
}: {
  names: string[];
  queries: Query[];
  // { query: base query, and one text per variant kind }
  variants?: Record<string, string>[];
  scores: Record<string, Record<string, Score | Score[]>>;
  jev?: Jev;
  compare?: [string, string][];
  combine?: Record<string, Combine>;
  tags?: Tags;
  growth?: Growth<S>;
}) {
  const arms = { ...scores };
  if (jev) {
    arms.jev = Object.fromEntries(Object.entries(jev.runs).map(([query, calls]) => [query, calls.map((c) => c.relatedness)]));
  }
  // Added last: a score missing from `first` or `then` is reported under their names before these arms are read.
  for (const [arm, { first, then, top }] of Object.entries(combine)) arms[arm] = combined(arms[first]!, arms[then]!, names, top);
  const runCount: Record<string, number> = {};
  // Every arm's runs on one text, against one answer key.
  const scoreText = (query: string, mustShow: string[], either: string[]): Scored => {
    const judged = names.filter((n) => !either.includes(n));
    const perArm = Object.entries(arms).map(([arm, byQuery]) => {
      const runs: Score[] = [byQuery[query] ?? {}].flat();
      for (const score of runs.length ? runs : [{} as Score]) {
        const missing = names.find((n) => !Number.isFinite(score[n]));
        if (missing !== undefined) throw new Error(`${arm} has no score for "${missing}" on "${query}"`);
      }
      runCount[arm] ??= runs.length;
      if (runs.length !== runCount[arm]) {
        const [few, many] = [runs.length, runCount[arm]].sort((a, b) => a - b);
        throw new Error(`${arm} has ${few} runs on "${query}" and ${many} on another query`);
      }
      // Rounded, so that floating point noise does not part names whose means are equal.
      const mean = Object.fromEntries(names.map((n) => [n, Number(average(runs.map((r) => r[n]!)).toFixed(12))]));
      return [arm, { measuredRuns: runs.map((score) => measures(judged, mustShow, score)), ...topNames(names, mustShow, either, mean) }] as const;
    });
    return Object.fromEntries(perArm);
  };
  const texts = variants && variantTexts(queries, variants);
  const rows = queries.map(({ type, query, mustShow, either }) => {
    checkKey(names, query, mustShow, either);
    return {
      type,
      query,
      mustShow: mustShow.length,
      either: either.length,
      arms: scoreText(query, mustShow, either),
      ...(texts && {
        variants: VARIANT_KINDS.map((kind) => ({ kind, query: texts[query]![kind]!, arms: scoreText(texts[query]![kind]!, mustShow, either) })),
      }),
    };
  });

  // Each run's mean over the queries, then the mean of those, and their min and max.
  const summary = (over: { arms: Scored }[]): Record<string, Measured> =>
    Object.fromEntries(
      Object.keys(arms).map((arm) => {
        const byRun = Array.from({ length: runCount[arm] ?? 0 }, (_, i) => eachMeasure((m) => average(over.map((row) => row.arms[arm]!.measuredRuns[i]![m]))));
        const values = (m: Measure) => byRun.map((run) => run[m]);
        const range = byRun.length > 1 && { range: eachMeasure((m) => [Math.min(...values(m)), Math.max(...values(m))]) };
        return [arm, { ...eachMeasure((m) => average(values(m))), ...range }];
      }),
    );
  const counted = rows.filter((row) => row.type !== NEGATION);
  const overall = summary(counted);
  const types = [...new Set(rows.map((row) => row.type))].map((type) => {
    const ofType = rows.filter((row) => row.type === type);
    return { type, queries: ofType.length, arms: summary(ofType) };
  });
  // Runs are averaged per query first: the interval resamples base queries, not runs.
  const perQuery = counted.map((row) => summary([row]));
  // One variant of each kind per base query, so these intervals resample base queries too.
  const ofKind = (over: typeof rows, kind: string): Record<string, Measured & { drop: Record<Measure, Interval> }> => {
    const asVariant = over.map((row) => row.variants!.find((v) => v.kind === kind)!);
    const measured = summary(asVariant);
    const drops = over.map((row, i) => [summary([row]), summary([asVariant[i]!])] as const);
    return Object.fromEntries(
      Object.entries(measured).map(([arm, m]) => [arm, { ...m, drop: eachMeasure((x) => bootstrap(drops.map(([base, variant]) => base[arm]![x] - variant[arm]![x]))) }]),
    );
  };
  const negated = rows.filter((row) => row.type === NEGATION);
  const differences = compare.map(([arm, minus]) => ({
    arm,
    minus,
    ...eachMeasure((m) => bootstrap(perQuery.map((q) => q[arm]![m] - q[minus]![m]))),
  }));

  const withMeasures = (byArm: Scored): Record<string, Measured & Names> => {
    const measured = summary([{ arms: byArm }]);
    return Object.fromEntries(Object.entries(byArm).map(([arm, { top, tied }]) => [arm, { ...measured[arm]!, top, tied }]));
  };

  const grown = growth && menuGrowth(growth);
  const shortlists = Object.fromEntries(
    Object.entries(combine).map(([arm, version]) => {
      const { first, top } = version;
      const shares = queries
        .filter((q) => q.type !== NEGATION)
        .map(({ query, mustShow }) => {
          const inTop = shortlist(arms[first]![query] as Score, names, top);
          return mustShow.filter((n) => inTop.has(n)).length / mustShow.length;
        });
      const measured = grown?.sizes.find((size) => size.names === names.length)?.arms ?? {};
      return [arm, { top, mustShowShare: average(shares), costPer1000: shortlistCost(version, combine, measured, names.length) }];
    }),
  );

  return {
    names: names.length,
    overall,
    overallQueries: counted.length,
    types,
    differences,
    queries: rows.map(({ arms: byArm, variants: ofQuery, ...row }) => ({
      ...row,
      arms: withMeasures(byArm),
      ...(ofQuery && { variants: ofQuery.map((v) => ({ ...v, arms: withMeasures(v.arms) })) }),
    })),
    ...(texts && {
      variants: {
        kinds: VARIANT_KINDS.map((kind) => ({ kind, arms: ofKind(counted, kind), ...(negated.length ? { negation: ofKind(negated, kind) } : {}) })),
      },
    }),
    ...(jev && { jev: jevUse(jev, runCount.jev ?? 0) }),
    ...(tags && { tags: tagSuggestion(tags) }),
    ...(grown && { growth: grown }),
    shortlists,
  };
}

// Names tied with the last of the top are in it too, so that list order decides none.
function shortlist(score: Score, names: string[], top: number) {
  const cut = names.map((n) => score[n]!).sort((a, b) => b - a)[top - 1] ?? -Infinity;
  return new Set(names.filter((n) => score[n]! >= cut));
}

function combined(first: Record<string, Score | Score[]>, then: Record<string, Score | Score[]>, names: string[], top: number) {
  return Object.fromEntries(
    Object.entries(first).map(([query, scores]) => {
      const retrieved = scores as Score;
      const inTop = shortlist(retrieved, names, top);
      const runs = [then[query] ?? {}].flat() as Score[];
      return [query, runs.map((run) => Object.fromEntries(names.map((n) => [n, inTop.has(n) ? IN_TOP + run[n]! : retrieved[n]!])))];
    }),
  );
}

// The cost on the straight line through two measured searches on this menu: the `then` arm on every name, and a combined arm
// with the same `first` and `then` on its shortlist. A line, because a request has a fixed part beside its cost per name.
// The combined arm must have the same name in `combine` and in `growth`. null when either was not measured.
function shortlistCost({ first, then, top }: Combine, versions: Record<string, Combine>, measured: Record<string, { costPer1000: number | null }>, all: number) {
  const shorter = Object.entries(versions).find(([arm, v]) => v.first === first && v.then === then && v.top < all && measured[arm]);
  const allCost = measured[then]?.costPer1000 ?? null;
  const shorterCost = shorter ? measured[shorter[0]]!.costPer1000 : null;
  if (!shorter || allCost === null || shorterCost === null) return null;
  const from = shorter[1].top;
  return shorterCost + ((allCost - shorterCost) * (top - from)) / (all - from);
}

// -> { base query: its variants }. Scores are saved by text, so no text may stand for two queries.
function variantTexts(queries: Query[], variants: Record<string, string>[]) {
  const byQuery = Object.fromEntries(variants.map((v) => [v.query, v]));
  const bases = queries.map((q) => q.query);
  const extra = variants.find((v) => !bases.includes(v.query));
  if (extra) throw new Error(`"${extra.query}" has variants but is not a base query`);
  const used = [...bases];
  for (const query of bases) {
    for (const kind of VARIANT_KINDS) {
      const text = byQuery[query]?.[kind];
      if (!text) throw new Error(`"${query}" has no ${kind} variant`);
      if (used.includes(text)) throw new Error(`"${text}" is typed twice`);
      used.push(text);
    }
  }
  return byQuery;
}

// The names in score order until they fill the first max(10, R) places. Either names take no place, as they are not scored.
// Tied names share one range of places, place to lastPlace.
// A tied group that does not fit is counted, not listed: any part of it would be an arbitrary pick.
function topNames(names: string[], mustShow: string[], either: string[], score: Score): Names {
  const limit = Math.max(TOP_PLACES, mustShow.length);
  const mark = (name: string): Top['mark'] => (mustShow.includes(name) ? 'mustShow' : either.includes(name) ? 'either' : 'mustHide');
  const top: Top[] = [];
  let places = 0;
  for (const value of [...new Set(names.map((n) => score[n]))].sort((a, b) => b! - a!) as number[]) {
    if (places >= limit) break;
    const group = names.filter((n) => score[n] === value);
    const judged = group.filter((n) => !either.includes(n)).length;
    if (group.length > 1 && places + judged > limit) {
      return { top, tied: { score: value, names: group.length, mustShow: group.filter((n) => mustShow.includes(n)).length } };
    }
    const range = { place: places + 1, lastPlace: places + judged };
    for (const name of group) {
      top.push({ name, score: value, mark: mark(name), ...(either.includes(name) ? { place: null, lastPlace: null } : range) });
    }
    places += judged;
  }
  return { top, tied: null };
}

// The mean of the per-query differences with its 95% percentile bootstrap interval, from a fixed seed.
function bootstrap(differences: number[]): Interval {
  const random = seededRandom(SEED);
  const n = differences.length;
  const means = Array.from({ length: RESAMPLES }, () => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += differences[Math.floor(random() * n)]!;
    return sum / n;
  }).sort((a, b) => a - b);
  return { mean: average(differences), low: means[Math.floor(0.025 * RESAMPLES)]!, high: means[Math.ceil(0.975 * RESAMPLES) - 1]! };
}

// The issue's rule (#49): a difference is clear only when its 95% interval excludes 0.
export const verdictOf = ({ low, high }: Interval) => (low > 0 ? 'clearly better' : high < 0 ? 'clearly worse' : 'no clear difference');

// A combined arm's order keys from a run that asked about the shortlist alone, for a model whose scores change with the other
// names in the request. `combine` is for one whose scores do not.
export const reranked = (first: Score, run: Score): Score => Object.fromEntries(Object.entries(first).map(([name, s]) => [name, name in run ? IN_TOP + run[name]! : s]));

// How far the names of one run per query moved from the same names in another run.
export function scoreShifts(run: Record<string, Score>, from: Record<string, Score>) {
  const shifts = Object.entries(run).flatMap(([query, score]) => Object.entries(score).map(([name, s]) => Math.abs(s - from[query]![name]!)));
  return { scores: shifts.length, changed: shifts.filter((s) => s > 0).length, mean: average(shifts), widest: shifts.reduce((a, b) => Math.max(a, b), 0) };
}

// How far an arm's runs differ, over the queries that ran more than once: of all its query and name pairs, how many do not score the same in every run, and the widest gap.
export function repeatedRuns(byQuery: Record<string, Score[]>) {
  const repeated = Object.values(byQuery).filter((runs) => runs.length > 1);
  const gaps = repeated.flatMap((runs) =>
    Object.keys(runs[0]!).map((name) => {
      const scores = runs.map((r) => r[name]!);
      return Math.max(...scores) - Math.min(...scores);
    }),
  );
  return { runs: repeated[0]?.length ?? 1, scores: gaps.length, changed: gaps.filter((g) => g > 0).length, widest: gaps.reduce((a, b) => Math.max(a, b), 0) };
}

// Tokens and cost of the saved calls, which are the answered ones.
function jevUse({ pricePerMillionInputTokens, runs }: Jev, runsPerQuery: number) {
  const calls = Object.values(runs).flat();
  const total = (field: 'inputTokens' | 'outputTokens') => calls.reduce((sum, c) => sum + c[field], 0);
  const inputTokens = total('inputTokens');
  return {
    models: [...new Set(calls.map((c) => c.model))].sort(),
    runs: runsPerQuery,
    calls: calls.length,
    inputTokens,
    outputTokens: total('outputTokens'),
    cost: (inputTokens / 1e6) * pricePerMillionInputTokens,
  };
}

// tags: { tags: [tag], kept: { name: [tag] }, scores: { arm: { name: { tag: score } } } }
// -> { names, withoutKeptTag, tags, kept (all counts), arms: { arm and `contains`: { hits, rPrecision } } }
// Pooled R-precision as in the menu item tags result: a kept tag is a hit when it scores at least as high as the N-th tag,
// N being the name's number of kept tags; all hits over all kept tags.
// `contains` is the floor, "the name contains the tag word": a tag that is not in the name is never a hit, tie or not.
function tagSuggestion({ tags, kept, scores }: Tags) {
  const rows = Object.entries(kept);
  for (const [name, ofName] of rows) {
    const unknown = ofName.find((t) => !tags.includes(t));
    if (unknown !== undefined) throw new Error(`"${name}" keeps "${unknown}", which is not one of the tags`);
  }
  const total = rows.reduce((sum, [, ofName]) => sum + ofName.length, 0);
  const pooled = (isHit: (name: string, tag: string) => boolean) => {
    const hits = rows.reduce((sum, [name, ofName]) => sum + ofName.filter((tag) => isHit(name, tag)).length, 0);
    return { hits, rPrecision: hits / total };
  };
  const arms = Object.entries(scores).map(([arm, byName]) => {
    const nth: Score = {};
    for (const [name, ofName] of rows) {
      const missing = tags.find((t) => !Number.isFinite(byName[name]?.[t]));
      if (missing !== undefined) throw new Error(`${arm} has no score for tag "${missing}" on "${name}"`);
      nth[name] = tags.map((t) => byName[name]![t]!).sort((a, b) => b - a)[ofName.length - 1]!;
    }
    return [arm, pooled((name, tag) => byName[name]![tag]! >= nth[name]!)] as const;
  });
  const byArm: Record<string, { hits: number; rPrecision: number }> = { contains: pooled((name, tag) => name.includes(tag)), ...Object.fromEntries(arms) };
  return {
    names: rows.length,
    withoutKeptTag: rows.filter(([, ofName]) => !ofName.length).length,
    tags: tags.length,
    kept: total,
    arms: byArm,
  };
}

function checkKey(names: string[], query: string, mustShow: string[], either: string[]) {
  if (!mustShow.length) throw new Error(`"${query}" has no must-show name`);
  const marked = [...mustShow, ...either];
  const unknown = marked.find((n) => !names.includes(n));
  if (unknown !== undefined) throw new Error(`"${query}" marks "${unknown}", which is not one of the names`);
  const twice = marked.find((n, i) => marked.indexOf(n) !== i);
  if (twice !== undefined) throw new Error(`"${query}" marks "${twice}" twice`);
}

// The expected R-precision and average precision over every order of the tied names, in closed form.
function measures(judged: string[], mustShow: string[], score: Score): Measures {
  const R = mustShow.length;
  const ties = new Map<number, { size: number; wanted: number }>();
  for (const name of judged) {
    const group = ties.get(score[name]!) ?? { size: 0, wanted: 0 };
    group.size++;
    if (mustShow.includes(name)) group.wanted++;
    ties.set(score[name]!, group);
  }
  let above = 0;
  let found = 0;
  let inTopR = 0;
  let precisions = 0;
  for (const [, { size, wanted }] of [...ties].sort(([a], [b]) => b - a)) {
    inTopR += (wanted * Math.max(0, Math.min(size, R - above))) / size;
    for (let i = 1; i <= size; i++) {
      // Must-show names expected before place i of the group, given that the name at place i is one.
      const before = i > 1 ? ((i - 1) * (wanted - 1)) / (size - 1) : 0;
      precisions += ((wanted / size) * (found + 1 + before)) / (above + i);
    }
    above += size;
    found += wanted;
  }
  return { rPrecision: inTopR / R, averagePrecision: precisions / R };
}

// growth: { pricePerMillionInputTokens, sizes: [{ names, searches: { arm: [{ ms, requests? }] }, ...kept as given }] }
// A request is { status or error, questions, answered, inputTokens, model }; an arm that runs on this Mac sends none.
// -> { models, sizes: [{ names, ..., arms: { arm: { searches, complete, p50, p95, costPer1000, requestsPerSearch, failedRequests } } }] }
// A search with a failed or short request is not complete: its time and tokens count nowhere, its failure is listed.
function menuGrowth<S extends GrowthSize>({ pricePerMillionInputTokens, sizes }: Growth<S>) {
  const models = new Set<string>();
  const failure = (r: JevRequest) => (r.status !== 200 ? (r.status ?? r.error) : r.answered !== r.questions ? 'incomplete' : null);
  const measure = (searches: GrowthSize['searches'][string]) => {
    const failedRequests: Record<string, number> = {};
    const complete = searches.filter(({ requests = [] }) => {
      for (const r of requests) {
        if (r.model) models.add(r.model);
        const why = failure(r);
        if (why !== null) failedRequests[String(why)] = (failedRequests[String(why)] ?? 0) + 1;
      }
      return requests.every((r) => failure(r) === null);
    });
    const times = complete.map((s) => s.ms).sort((a, b) => a - b);
    const percentile = (p: number) => times[Math.ceil((p * times.length) / 100) - 1] ?? null;
    const tokens = complete.flatMap((s) => s.requests ?? []).reduce((sum, r) => sum + r.inputTokens!, 0);
    return {
      searches: searches.length,
      complete: complete.length,
      p50: percentile(50),
      p95: percentile(95),
      costPer1000: complete.length ? (tokens / complete.length) * (pricePerMillionInputTokens / 1e6) * 1000 : null,
      requestsPerSearch: searches[0]?.requests?.length ?? 0,
      failedRequests,
    };
  };
  const measured = sizes.map(({ searches, ...size }) => ({
    ...size,
    arms: Object.fromEntries(Object.entries(searches).map(([arm, list]) => [arm, measure(list)])),
  }));
  return { models: [...models].sort(), sizes: measured };
}
