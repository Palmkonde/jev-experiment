// buildReport({ names, queries: [{ query, mustShow: [name], either: [name] }], scores: { arm: { query: { name: score } } } })
// -> { names (the count), overall: { arm: { rPrecision, averagePrecision } }, queries: [{ query, mustShow, either (both counts), arms: like overall }] }
// Every name that is neither must show nor either is must hide. Throws on a missing score or a key that cannot be scored.
export function buildReport({ names, queries, scores }) {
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
  return { names: names.length, overall, queries: rows };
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
