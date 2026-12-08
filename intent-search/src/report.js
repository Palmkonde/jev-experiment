// buildReport({ names, queries: [{ query, mustShow: [name], either: [name] }], scores: { arm: { query: { name: score } } } })
// -> { names (the count), overall: { arm: { rPrecision, averagePrecision } }, queries: [{ query, mustShow, either (both counts), arms: like overall }] }
// Optional `tags` and `growth` add report.tags and report.growth: see tagSuggestion and menuGrowth.
// Every name that is neither must show nor either is must hide. Throws on a missing score or a key that cannot be scored.
export function buildReport({ names, queries, scores, tags, growth }) {
  const rows = queries.map(({ query, mustShow, either }) => {
    checkKey(names, query, mustShow, either);
    const judged = names.filter((n) => !either.includes(n));
    const arms = Object.fromEntries(
      Object.entries(scores).map(([arm, byQuery]) => {
        const score = byQuery[query] ?? {};
        const missing = names.find((n) => !Number.isFinite(score[n]));
        if (missing !== undefined) throw new Error(`${arm} has no score for "${missing}" on "${query}"`);
        return [arm, measures(judged, mustShow, score)];
      }),
    );
    return { query, mustShow: mustShow.length, either: either.length, arms };
  });
  const mean = (arm, measure) => rows.reduce((sum, row) => sum + row.arms[arm][measure], 0) / rows.length;
  const overall = Object.fromEntries(
    Object.keys(scores).map((arm) => [arm, { rPrecision: mean(arm, 'rPrecision'), averagePrecision: mean(arm, 'averagePrecision') }]),
  );
  return { names: names.length, overall, queries: rows, ...(tags && { tags: tagSuggestion(tags) }), ...(growth && { growth: menuGrowth(growth) }) };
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
