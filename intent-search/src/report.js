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
// Every name that is neither must show nor either is must hide. Throws on a missing score or run, a key that cannot be
// scored, a missing variant, or a text used twice.
const MEASURES = ['rPrecision', 'averagePrecision'];
const VARIANT_KINDS = ['typo', 'english', 'romanized', 'chatty'];
const NEGATION = 'negation';
const TOP_PLACES = 10;
const RESAMPLES = 10_000;
const SEED = 1;

const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const eachMeasure = (value) => Object.fromEntries(MEASURES.map((m) => [m, value(m)]));

export function buildReport({ names, queries, variants, scores, jev, compare = [], tags, growth }) {
  const arms = { ...scores };
  if (jev) {
    arms.jev = Object.fromEntries(Object.entries(jev.runs).map(([query, calls]) => [query, calls.map((c) => c.relatedness)]));
  }
  const runCount = {};
  // Every arm's runs on one text, against one answer key.
  const scoreText = (query, mustShow, either) => {
    const judged = names.filter((n) => !either.includes(n));
    const perArm = Object.entries(arms).map(([arm, byQuery]) => {
      const runs = [byQuery[query] ?? {}].flat();
      for (const score of runs.length ? runs : [{}]) {
        const missing = names.find((n) => !Number.isFinite(score[n]));
        if (missing !== undefined) throw new Error(`${arm} has no score for "${missing}" on "${query}"`);
      }
      runCount[arm] ??= runs.length;
      if (runs.length !== runCount[arm]) {
        const [few, many] = [runs.length, runCount[arm]].sort((a, b) => a - b);
        throw new Error(`${arm} has ${few} runs on "${query}" and ${many} on another query`);
      }
      const mean = Object.fromEntries(names.map((n) => [n, average(runs.map((r) => r[n]))]));
      return [arm, { measuredRuns: runs.map((score) => measures(judged, mustShow, score)), ...topNames(names, mustShow, either, mean) }];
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
        variants: VARIANT_KINDS.map((kind) => ({ kind, query: texts[query][kind], arms: scoreText(texts[query][kind], mustShow, either) })),
      }),
    };
  });

  // Each run's mean over the queries, then the mean of those, and their min and max.
  const summary = (over) =>
    Object.fromEntries(
      Object.keys(arms).map((arm) => {
        const byRun = Array.from({ length: runCount[arm] ?? 0 }, (_, i) => eachMeasure((m) => average(over.map((row) => row.arms[arm].measuredRuns[i][m]))));
        const values = (m) => byRun.map((run) => run[m]);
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
  const ofKind = (over, kind) => {
    const asVariant = over.map((row) => row.variants.find((v) => v.kind === kind));
    const measured = summary(asVariant);
    const drops = over.map((row, i) => [summary([row]), summary([asVariant[i]])]);
    return Object.fromEntries(
      Object.entries(measured).map(([arm, m]) => [arm, { ...m, drop: eachMeasure((x) => bootstrap(drops.map(([base, variant]) => base[arm][x] - variant[arm][x]))) }]),
    );
  };
  const negated = rows.filter((row) => row.type === NEGATION);
  const differences = compare.map(([arm, minus]) => ({
    arm,
    minus,
    ...eachMeasure((m) => bootstrap(perQuery.map((q) => q[arm][m] - q[minus][m]))),
  }));

  const withMeasures = (byArm) => {
    const measured = summary([{ arms: byArm }]);
    return Object.fromEntries(Object.entries(byArm).map(([arm, { top, tied }]) => [arm, { ...measured[arm], top, tied }]));
  };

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
        kinds: VARIANT_KINDS.map((kind) => ({ kind, arms: ofKind(counted, kind), ...(negated.length && { negation: ofKind(negated, kind) }) })),
      },
    }),
    ...(jev && { jev: jevUse(jev, runCount.jev) }),
    ...(tags && { tags: tagSuggestion(tags) }),
    ...(growth && { growth: menuGrowth(growth) }),
  };
}

// -> { base query: its variants }. Scores are saved by text, so no text may stand for two queries.
function variantTexts(queries, variants) {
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
function topNames(names, mustShow, either, score) {
  const limit = Math.max(TOP_PLACES, mustShow.length);
  const mark = (name) => (mustShow.includes(name) ? 'mustShow' : either.includes(name) ? 'either' : 'mustHide');
  const top = [];
  let places = 0;
  for (const value of [...new Set(names.map((n) => score[n]))].sort((a, b) => b - a)) {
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
function bootstrap(differences) {
  let state = SEED;
  // mulberry32: Math.random takes no seed.
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const n = differences.length;
  const means = Array.from({ length: RESAMPLES }, () => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += differences[Math.floor(random() * n)];
    return sum / n;
  }).sort((a, b) => a - b);
  return { mean: average(differences), low: means[Math.floor(0.025 * RESAMPLES)], high: means[Math.ceil(0.975 * RESAMPLES) - 1] };
}

// Tokens and cost of the saved calls, which are the answered ones.
function jevUse({ pricePerMillionInputTokens, runs }, runsPerQuery) {
  const calls = Object.values(runs).flat();
  const total = (field) => calls.reduce((sum, c) => sum + c[field], 0);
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
function tagSuggestion({ tags, kept, scores }) {
  const rows = Object.entries(kept);
  for (const [name, ofName] of rows) {
    const unknown = ofName.find((t) => !tags.includes(t));
    if (unknown !== undefined) throw new Error(`"${name}" keeps "${unknown}", which is not one of the tags`);
  }
  const total = rows.reduce((sum, [, ofName]) => sum + ofName.length, 0);
  const pooled = (isHit) => {
    const hits = rows.reduce((sum, [name, ofName]) => sum + ofName.filter((tag) => isHit(name, tag)).length, 0);
    return { hits, rPrecision: hits / total };
  };
  const arms = Object.entries(scores).map(([arm, byName]) => {
    const nth = {};
    for (const [name, ofName] of rows) {
      const missing = tags.find((t) => !Number.isFinite(byName[name]?.[t]));
      if (missing !== undefined) throw new Error(`${arm} has no score for tag "${missing}" on "${name}"`);
      nth[name] = tags.map((t) => byName[name][t]).sort((a, b) => b - a)[ofName.length - 1];
    }
    return [arm, pooled((name, tag) => byName[name][tag] >= nth[name])];
  });
  return {
    names: rows.length,
    withoutKeptTag: rows.filter(([, ofName]) => !ofName.length).length,
    tags: tags.length,
    kept: total,
    arms: { contains: pooled((name, tag) => name.includes(tag)), ...Object.fromEntries(arms) },
  };
}

function checkKey(names, query, mustShow, either) {
  if (!mustShow.length) throw new Error(`"${query}" has no must-show name`);
  const marked = [...mustShow, ...either];
  const unknown = marked.find((n) => !names.includes(n));
  if (unknown !== undefined) throw new Error(`"${query}" marks "${unknown}", which is not one of the names`);
  const twice = marked.find((n, i) => marked.indexOf(n) !== i);
  if (twice !== undefined) throw new Error(`"${query}" marks "${twice}" twice`);
}

// The expected R-precision and average precision over every order of the tied names, in closed form.
function measures(judged, mustShow, score) {
  const R = mustShow.length;
  const ties = new Map();
  for (const name of judged) {
    const group = ties.get(score[name]) ?? { size: 0, wanted: 0 };
    group.size++;
    if (mustShow.includes(name)) group.wanted++;
    ties.set(score[name], group);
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
function menuGrowth({ pricePerMillionInputTokens, sizes }) {
  const models = new Set();
  const failure = (r) => (r.status !== 200 ? (r.status ?? r.error) : r.answered !== r.questions ? 'incomplete' : null);
  const measure = (searches) => {
    const failedRequests = {};
    const complete = searches.filter(({ requests = [] }) => {
      for (const r of requests) {
        if (r.model) models.add(r.model);
        if (failure(r) !== null) failedRequests[failure(r)] = (failedRequests[failure(r)] ?? 0) + 1;
      }
      return requests.every((r) => failure(r) === null);
    });
    const times = complete.map((s) => s.ms).sort((a, b) => a - b);
    const percentile = (p) => times[Math.ceil((p * times.length) / 100) - 1] ?? null;
    const tokens = complete.flatMap((s) => s.requests ?? []).reduce((sum, r) => sum + r.inputTokens, 0);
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
