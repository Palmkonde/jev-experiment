// The Lark doc's charts that show the models added later (#49), drawn from the saved files: node figures/doc-charts.js (from the repo root).
// Writes PNGs to lark-docs/images, at 2x. Needs intent-search's node_modules and its Playwright Chromium.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const APP = join(__dirname, '../intent-search');
const OUT = join(__dirname, '../lark-docs/images');
const read = (f) => JSON.parse(readFileSync(join(APP, f), 'utf8'));
const load = (f) => import(join(APP, 'src', f));

const INK = '#1a2233';
const MUTED = '#55606e';
// Each method keeps its colour in every chart of its half of the doc.
const SEARCH = [['jev', 'Jev', '#2f6fde'], ['combined', 'BGE-M3 + Jev', '#d9822b'], ['bge-m3', 'BGE-M3', '#8b4fc4'], ['combined-d1', 'BGE-M3 + d1-2B', '#0f9d8a'], ['d1-2b', 'd1-2B', '#be185d'], ['combined-systemone', 'BGE-M3 + OpenThai-SystemOne', '#c9a400'], ['systemone', 'OpenThai-SystemOne', '#4d8b1f'], ['bm25', 'BM25', '#7b8794']];
const LABELLERS = [['jev', 'Jev', '#2f6fde'], ['typhoon', 'Typhoon 2.5 4B', '#f5823a'], ['d1-2b', 'd1-2B', '#be185d'], ['typhoon-30b', 'Typhoon 2.5 30B-A3B', '#8b5cf6'], ['systemone', 'OpenThai-SystemOne', '#22b492'], ['wangchanberta', 'WangchanBERTa', '#e8a91c']];
// Section 6 of the sentiment half (#56): the combined prompt is a lighter shade of its model's colour.
const PROMPTS = [['jev', 'Jev', '#2f6fde'], ['typhoon', '4B, 7 prompts', '#f5823a'], ['typhoon-combined', '4B, combined prompt', '#fccfb0'], ['typhoon-30b', '30B-A3B, 7 prompts', '#8b5cf6'], ['typhoon-30b-combined', '30B-A3B, combined prompt', '#d0bffc']];

const text = (x, y, s, { size = 12, fill = INK, anchor = 'start', bold = false } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${bold ? ' font-weight="700"' : ''}>${s}</text>`;
const line = (x1, y1, x2, y2, stroke = INK, width = 1.25, extra = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
const rect = (x, y, w, h, fill, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${rx}"/>`;
const svg = (w, h, parts) => ({ w, h, body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Helvetica, Arial, sans-serif">${rect(0, 0, w, h, '#fff')}${parts.flat(9).join('')}</svg>` });
// items: [name, colour], laid out left to right from x, about 6.1 px a character.
const legend = (x, y, items) => items.map(([name, colour]) => {
  const at = x;
  x += 34 + name.length * 6.1;
  return [rect(at, y - 9, 14, 10, colour), text(at + 19, y, name, { size: 11 })];
});

// Vertical bars on a 0 to 1 axis. groups: [{ label, bars: [{ colour, value, low?, high?, label? }] }]
function columns({ title, legendItems, groups, notes, width }) {
  const [left, right, top, plot] = [52, width - 20, legendItems ? 88 : 70, 270];
  const y = (v) => top + plot * (1 - v);
  const step = (right - left) / groups.length;
  return svg(width, top + plot + 48 + notes.length * 17 + 10, [
    text(width / 2, 27, title, { size: 17, anchor: 'middle', bold: true }),
    legendItems ? legend((width - legendItems.reduce((s, [n]) => s + 34 + n.length * 6.1, -20)) / 2, 54, legendItems) : [],
    [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [line(left, y(t), right, y(t), t ? '#e4e7eb' : '#98a1ab', 1), text(left - 8, y(t) + 4, t.toFixed(1), { anchor: 'end', fill: MUTED })]),
    groups.map(({ label, bars }, g) => {
      const gap = groups.length > 1 ? 2 : 0;
      const bar = (step - (groups.length > 1 ? 26 : 0)) / bars.length;
      const from = left + step * g + (groups.length > 1 ? 13 : 0);
      return [
        bars.map(({ colour, value, low, high, label: under }, i) => {
          const w = groups.length > 1 ? bar - gap : 84;
          const x = from + bar * i + (bar - w) / 2;
          const mid = x + w / 2;
          return [
            rect(x, y(value), w, plot * value, colour),
            low === undefined ? [] : [line(mid, y(low), mid, y(high)), line(mid - 9, y(low), mid + 9, y(low)), line(mid - 9, y(high), mid + 9, y(high))],
            text(mid, y(high ?? value) - 6, value.toFixed(2), { size: groups.length > 1 ? 10.5 : 12, anchor: 'middle', bold: true }),
            // A pair's name takes two lines.
            under ? under.split(/(?<= \+) /).map((part, l) => text(mid, top + plot + 20 + l * 15, part, { anchor: 'middle' })) : [],
          ];
        }),
        label ? text(from + (step - 26) / 2, top + plot + 20, label, { anchor: 'middle' }) : [],
      ];
    }),
    notes.map((n, i) => text(width / 2, top + plot + 56 + i * 17, n, { size: 11, fill: MUTED, anchor: 'middle' })),
  ]);
}

// Horizontal bars with intervals. groups: [{ label, bars: [{ colour, value, low, high }], note? }]
function rows({ title, legendItems, groups, axis }) {
  const [left, right, top] = [135, 695, 64];
  const x = (v) => left + (right - left) * v;
  let y = top + 11;
  const parts = groups.map(({ label, bars, note }) => {
    const start = y;
    const drawn = bars.map(({ colour, value, low, high }) => {
      const mid = y + 8;
      const bar = [rect(left, y, x(value) - left, 16, colour), line(x(low), mid, x(high), mid, INK, 1), line(x(low), mid - 3, x(low), mid + 3), line(x(high), mid - 3, x(high), mid + 3), text(x(high) + 7, mid + 4, value.toFixed(2), { size: 11 })];
      y += 17;
      return bar;
    });
    const name = text(left - 8, (start + y) / 2 + 4, label, { anchor: 'end' });
    const under = note ? text(left + 5, y + 11, note, { size: 9.5, fill: MUTED }) : [];
    y += 17;
    return [drawn, name, under];
  });
  return svg(750, y + 48, [
    text(left, 24, title, { size: 15, bold: true }),
    legend(left - 100, 46, legendItems),
    parts,
    line(left, top, left, y),
    line(left, y, right, y),
    [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [line(x(t), y, x(t), y + 4), text(x(t), y + 17, t.toFixed(1), { size: 11, anchor: 'middle' })]),
    text((left + right) / 2, y + 34, axis, { size: 10.5, anchor: 'middle' }),
  ]);
}

// Panels of time bars on one scale. panels: [{ title?, bars: [{ name, colour, ms }] }]; ms null is "not tested".
function times({ kicker, title, subtitle, panels, max, end, notes, width }) {
  const gap = 15;
  const w = (width - 60 - gap * (panels.length - 1)) / panels.length;
  const top = 114;
  const head = panels[0].title ? 40 : 10;
  const height = head + panels[0].bars.length * 54 + 34;
  return svg(width, top + height + notes.length * 18 + 22, [
    text(30, 40, kicker, { size: 10.5, fill: MUTED, bold: true }),
    text(30, 70, title, { size: 21, bold: true }),
    text(30, 91, subtitle, { size: 12.5, fill: MUTED }),
    panels.map((panel, p) => {
      const from = 30 + p * (w + gap);
      const [x0, x1] = [from + 17, from + w - 17];
      const x = (ms) => x0 + ((x1 - x0) * ms) / max;
      const foot = top + height - 14;
      return [
        rect(from, top, w, height, '#f7f8fc', 8),
        panel.title ? text(x0, top + 30, panel.title, { size: 15, bold: true }) : [],
        panel.bars.map(({ name, colour, ms }, i) => {
          const y = top + head + 20 + i * 54;
          return [
            text(x0, y, name, { size: 12.5, bold: true }),
            text(x1, y, ms === null ? 'not tested' : `${Math.round(ms).toLocaleString('en-US')} ms`, { size: 12.5, anchor: 'end', bold: ms !== null, fill: ms === null ? MUTED : INK }),
            rect(x0, y + 7, x1 - x0, 16, '#e5e9f0', 2),
            ms === null ? [] : rect(x0, y + 7, x(ms) - x0, 16, colour, 2),
            line(x(1000), y + 4, x(1000), y + 26, '#46505f', 1.5, 'stroke-dasharray="4 2"'),
          ];
        }),
        text(x0, foot, '0', { size: 11, fill: MUTED }),
        text(x(1000), foot, '1 s', { size: 11, fill: MUTED, anchor: 'middle', bold: true }),
        end ? text(x1, foot, end, { size: 11, fill: MUTED, anchor: 'end' }) : [],
      ];
    }),
    notes.map((n, i) => text(30, top + height + 24 + i * 18, n, { size: 11, fill: MUTED })),
  ]);
}

// Differences with their intervals around a zero line. groups: [{ title, rows: [{ name, colour, mean, low, high, verdict }] }]
function differences({ title, subtitle, groups, notes, min, max }) {
  const [width, left, right, top] = [900, 240, 700, 84];
  const x = (v) => left + ((right - left) * (v - min)) / (max - min);
  const signed = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}`;
  let y = top;
  const parts = groups.map((group) => {
    const head = text(30, y + 14, group.title, { size: 13.5, bold: true });
    y += 28;
    const drawn = group.rows.map(({ name, colour, mean, low, high, verdict }) => {
      const mid = y + 15;
      y += 34;
      return [
        text(left - 14, mid + 4, name, { anchor: 'end' }),
        line(x(low), mid, x(high), mid, colour, 3),
        `<circle cx="${x(mean)}" cy="${mid}" r="6.5" fill="${colour}"/>`,
        text(right + 16, mid + 4, signed(mean), { size: 13, bold: true }),
        text(right + 62, mid + 4, verdict, { fill: verdict.startsWith('clearly') ? INK : MUTED, bold: verdict.startsWith('clearly') }),
      ];
    });
    y += 14;
    return [head, drawn];
  });
  const ticks = Array.from({ length: Math.round((max - min) / 0.1) + 1 }, (_, i) => min + i * 0.1);
  return svg(width, y + 46 + notes.length * 17, [
    text(30, 32, title, { size: 17, bold: true }),
    text(30, 54, subtitle, { size: 12.5, fill: MUTED }),
    ticks.map((t) => [line(x(t), top, x(t), y, '#e4e7eb', 1), text(x(t), y + 17, Math.abs(t) < 0.01 ? '0' : signed(t), { size: 11, anchor: 'middle', fill: MUTED })]),
    line(x(0), top, x(0), y, INK, 1.5),
    parts,
    notes.map((n, i) => text(30, y + 44 + i * 17, n, { size: 11, fill: MUTED })),
  ]);
}

// One line per food, from its probability in the normal order to the one in the reversed order. panels: [{ title, colour, note, foods: [{ name, from, to }] }]
// The 3 foods that moved most are coloured and named.
function slopes({ title, subtitle, panels, notes }) {
  const [width, top, plot, gap] = [1000, 124, 330, 40];
  const w = (width - 60 - gap * (panels.length - 1)) / panels.length;
  const y = (v) => top + plot * (1 - v);
  return svg(width, top + plot + 50 + notes.length * 17, [
    text(30, 34, title, { size: 17, bold: true }),
    text(30, 56, subtitle, { size: 12.5, fill: MUTED }),
    panels.map(({ title: name, colour, note, foods }, p) => {
      const from = 30 + p * (w + gap);
      const [x0, x1] = [from + 40, from + w - 190];
      const moved = [...foods].sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));
      let labelY = -Infinity;
      const drawn = (f, stroke, width) => [line(x0, y(f.from), x1, y(f.to), stroke, width), ...[[x0, f.from], [x1, f.to]].map(([x, v]) => `<circle cx="${x}" cy="${y(v)}" r="${width + 1.5}" fill="${stroke}"/>`)];
      return [
        text(from, 84, name, { size: 14, bold: true }),
        text(from, 102, note, { size: 11.5, fill: MUTED }),
        [0, 0.5, 1].map((t) => [line(x0, y(t), x1, y(t), '#e4e7eb', 1), text(x0 - 10, y(t) + 4, t.toFixed(1), { size: 11, anchor: 'end', fill: MUTED })]),
        moved.slice(3).map((f) => drawn(f, '#c3cad3', 1.25)),
        moved.slice(0, 3).sort((a, b) => b.to - a.to).map((f) => {
          // Pushed down when it would touch the label above.
          labelY = Math.max(y(f.to), labelY + 34);
          return [drawn(f, colour, 3), text(x1 + 12, labelY - 2, f.name, { size: 12, bold: true }), text(x1 + 12, labelY + 13, `${f.from.toFixed(2)} to ${f.to.toFixed(2)}`, { size: 11, fill: MUTED })];
        }),
        text(x0, top + plot + 20, 'Normal order', { size: 11.5, anchor: 'middle' }),
        text(x1, top + plot + 20, 'Reversed', { size: 11.5, anchor: 'middle' }),
      ];
    }),
    notes.map((n, i) => text(30, top + plot + 48 + i * 17, n, { size: 11, fill: MUTED })),
  ]);
}

// Times as dots on one log scale. panels: [{ title, rows: [{ name, colour, ms }] }]; ms null is "not tested".
function logTimes({ title, subtitle, panels, min, max, notes }) {
  const [width, nameWidth, gap, top] = [1240, 200, 22, 100];
  const w = (width - 60 - nameWidth - gap * (panels.length - 1)) / panels.length;
  const height = 44 + panels[0].rows.length * 38 + 34;
  const shown = (ms) => (ms < 1000 ? `${(ms / 1000).toFixed(2)} s` : ms < 10_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 1000)} s`);
  const rowY = (i) => top + 62 + i * 38;
  return svg(width, top + height + notes.length * 18 + 22, [
    text(30, 40, title, { size: 21, bold: true }),
    text(30, 64, subtitle, { size: 12.5, fill: MUTED }),
    panels[0].rows.map(({ name }, i) => text(30, rowY(i) + 4, name, { size: 12.5, bold: true })),
    panels.map((panel, p) => {
      const from = 30 + nameWidth + p * (w + gap);
      const x = (ms) => from + 18 + ((w - 76) * Math.log10(ms / min)) / Math.log10(max / min);
      const ticks = [10, 100, 1000, 10_000, 100_000].filter((t) => t >= min && t <= max);
      return [
        rect(from, top, w, height, '#f7f8fc', 8),
        text(from + 14, top + 28, panel.title, { size: 15, bold: true }),
        ticks.map((t) => [
          line(x(t), top + 44, x(t), top + height - 32, t === 1000 ? '#46505f' : '#dfe3ea', t === 1000 ? 1.5 : 1, t === 1000 ? 'stroke-dasharray="4 2"' : ''),
          text(x(t), top + height - 14, `${t / 1000} s`, { size: 11, fill: MUTED, anchor: 'middle', bold: t === 1000 }),
        ]),
        panel.rows.map(({ colour, ms }, i) =>
          ms === null
            ? text(from + 18, rowY(i) + 4, 'not tested', { size: 12, fill: MUTED })
            : [`<circle cx="${x(ms)}" cy="${rowY(i)}" r="7" fill="${colour}"/>`, rect(x(ms) + 10, rowY(i) - 9, shown(ms).length * 7 + 5, 18, '#f7f8fc'), text(x(ms) + 13, rowY(i) + 4, shown(ms), { size: 12.5, bold: true })],
        ),
      ];
    }),
    notes.map((n, i) => text(30, top + height + 24 + i * 18, n, { size: 11, fill: MUTED })),
  ]);
}

async function searchCharts() {
  const { buildReport, reranked, verdictOf } = await load('comparison/report.ts');
  const { seededRandom } = await load('lib/random.ts');
  const saved = (f) => read(`bge-m3-vs-jev/${f}.json`);
  const local = saved('scores').scores;
  const relatedness = (runs, change = (_, r) => r) => Object.fromEntries(Object.entries(runs).map(([q, calls]) => [q, calls.map((c) => change(q, c.relatedness))]));
  // Run 1 only: OpenThai-SystemOne's query variants ran once, and no run of either model differs from run 1.
  const run1 = (calls) => Object.fromEntries(Object.entries(calls).map(([q, [first]]) => [q, [first]]));
  const added = (file, arm, combinedArm) => {
    const { runs, top20Runs } = saved(file);
    return { [arm]: relatedness(run1(runs)), [combinedArm]: relatedness(run1(top20Runs), (q, r) => reranked(local['bge-m3'][q], r)) };
  };
  const report = buildReport({
    names: saved('names'),
    queries: saved('base-queries'),
    variants: saved('query-variants'),
    scores: { ...local, ...added('d1-base', 'd1-2b', 'combined-d1'), ...added('systemone-base', 'systemone', 'combined-systemone') },
    jev: { pricePerMillionInputTokens: 0, runs: saved('jev-base').runs },
    combine: { combined: { first: 'bge-m3', then: 'jev', top: 20 } },
    compare: [['combined-systemone', 'combined'], ['combined-d1', 'combined'], ['d1-2b', 'jev'], ['systemone', 'jev'], ...['combined-systemone', 'combined-d1', 'd1-2b', 'systemone'].map((arm) => [arm, 'bge-m3'])],
  });
  // The 95% percentile bootstrap interval of one arm's own mean, over the queries.
  const own = (arm) => {
    const values = report.queries.filter((q) => q.type !== 'negation').map((q) => q.arms[arm].rPrecision);
    const random = seededRandom(1);
    const means = Array.from({ length: 10_000 }, () => values.reduce((s) => s + values[Math.floor(random() * values.length)], 0) / values.length).sort((a, b) => a - b);
    return { low: means[250], high: means[9749] };
  };
  const ranked = [...SEARCH].sort(([a], [b]) => report.overall[b].rPrecision - report.overall[a].rPrecision);
  const kinds = { 'food name': 'Food name', ingredient: 'Ingredient', 'taste/temperature/method': 'Taste, cooking way', category: 'Kind of food', situation: 'Situation' };
  const pairs = 'A + B: A picks 20 foods, then B orders them.';
  // The search of the doc's top 5 example.
  const example = 'ก๋วยเตี๋ยว';
  const negated = new Set(saved('base-queries').filter((q) => q.type === 'negation').map((q) => q.query));
  const later = 'The d1-2B and OpenThai-SystemOne methods were added after the first results were seen.';
  const time = (file, size) => {
    const found = saved(file).sizes.find((s) => s.names === size);
    return found ? found.searches : null;
  };
  // The nearest-rank median of the complete searches, as the results page has it.
  const p50 = (searches) => {
    const ms = searches.filter((s) => (s.requests ?? []).every((r) => r.status === 200 && r.answered === r.questions)).map((s) => s.ms).sort((a, b) => a - b);
    return ms[Math.ceil(ms.length / 2) - 1];
  };
  const timed = { jev: 'growth-jev', combined: 'growth-combined', 'combined-d1': 'growth-d1-combined', 'd1-2b': 'growth-d1', 'combined-systemone': 'growth-systemone-combined', systemone: 'growth-systemone' };
  const against = (pairs) => pairs.map(([arm, minus]) => {
    const [, name, colour] = SEARCH.find(([id]) => id === arm);
    const d = report.differences.find((x) => x.arm === arm && x.minus === minus).rPrecision;
    return { name, colour, ...d, verdict: verdictOf(d) };
  });
  const typed = { typo: 'Typo', english: 'English', romanized: 'Thai in English letters', chatty: 'Long sentence' };
  return {
    'search-overall-added': columns({
      width: 1180,
      title: 'Overall R-precision, 25 searches',
      groups: [{ bars: ranked.map(([arm, label, colour]) => ({ colour, label, value: report.overall[arm].rPrecision, ...own(arm) })) }],
      notes: ["Black lines: 95% bootstrap CI of each method's own score. Higher is better.", 'Overlapping lines do not mean two methods are equal: use the CI of the difference.', pairs, later],
    }),
    'search-by-kind-added': columns({
      width: 1240,
      title: 'R-precision by kind of search, 5 searches each (higher is better)',
      legendItems: SEARCH.map(([, name, colour]) => [name, colour]),
      groups: Object.entries(kinds).map(([type, label]) => ({ label, bars: SEARCH.map(([arm, , colour]) => ({ colour, value: report.types.find((t) => t.type === type).arms[arm].rPrecision })) })),
      notes: [pairs, 'Jev and BGE-M3 + Jev are the mean of 5 runs, the d1-2B and OpenThai-SystemOne methods of 3.', later],
    }),
    'search-latency-added': logTimes({
      title: 'Median time per search',
      subtitle: 'Further left is faster. Each step on the scale is 10 times longer.',
      min: 10,
      max: 100_000,
      panels: [85, 1000, 10_000].map((size) => ({
        title: `${size.toLocaleString('en-US')} foods`,
        rows: SEARCH.filter(([arm]) => arm in timed || arm === 'bge-m3').map(([arm, name, colour]) => {
          const searches = arm === 'bge-m3' ? time('growth-local', size)['bge-m3'] : time(timed[arm], size);
          return { name, colour, ms: searches && p50(searches) };
        }),
      })),
      notes: [
        pairs,
        'Dashed line = 1 second, for reference, not a pass/fail target. 20 searches per test, timed from one Mac; larger menus repeat the same 85 foods.',
        "At 10,000 foods, 18 of Jev's 20 searches completed; 2 failed because of network problems.",
        'd1-2B ran on a company server (NVIDIA T4) and OpenThai-SystemOne on the Mac (M2, 16 GB), on another day than Jev. Jev and d1-2B times include the network.',
      ],
    }),
    'search-differences-added': differences({
      title: 'Can an open-weight model do the job? Difference in R-precision',
      subtitle: 'Left of the zero line is worse. Lines are 95% intervals; a difference is clear only when its line does not touch zero.',
      min: -0.6,
      max: 0.2,
      groups: [
        { title: 'Against the Jev method it would replace', rows: against([['combined-systemone', 'combined'], ['combined-d1', 'combined'], ['d1-2b', 'jev'], ['systemone', 'jev']]) },
        { title: 'Against BGE-M3 alone, which needs no second model', rows: against([['combined-systemone', 'bge-m3'], ['combined-d1', 'bge-m3'], ['d1-2b', 'bge-m3'], ['systemone', 'bge-m3']]) },
      ],
      notes: [pairs, 'The "+" methods are compared with BGE-M3 + Jev, and the models alone with Jev alone. 25 searches, 85 foods.', later],
    }),
    // Without the negation searches, as in the overall scores.
    'search-order-added': slopes({
      title: 'The same 20 foods, listed in reverse, get other answers',
      subtitle: `Search: ${example}. Each line is one food, and its height is the model's probability that the food fits the search.`,
      panels: [['d1-base', 'd1-2b'], ['systemone-base', 'systemone']].map(([file, arm]) => {
        const { top20Runs, top20Reversed } = saved(file);
        const [, title, colour] = SEARCH.find(([id]) => id === arm);
        const topFive = (r) => Object.entries(r).sort(([, a], [, b]) => b - a).slice(0, 5).map(([n]) => n);
        const kept = Object.entries(top20Reversed).filter(([q]) => !negated.has(q)).map(([q, { relatedness: after }]) => topFive(top20Runs[q][0].relatedness).filter((n) => topFive(after).includes(n)).length);
        const to = top20Reversed[example].relatedness;
        return {
          title,
          colour,
          note: `Over ${kept.length} searches, ${(5 - kept.reduce((s, k) => s + k) / kept.length).toFixed(1)} of its top 5 foods change on average.`,
          foods: Object.entries(top20Runs[example][0].relatedness).map(([n, from]) => ({ name: n.replace(/ \([^(]*\)$/, ''), from, to: to[n] })),
        };
      }),
      notes: ['The 3 foods that moved most are coloured. A model that judged each food on its own would draw flat lines.'],
    }),
    'search-typed-added': columns({
      width: 1240,
      title: 'The same 25 searches, typed five ways: R-precision (higher is better)',
      legendItems: SEARCH.map(([, name, colour]) => [name, colour]),
      groups: [
        { label: 'Normal', bars: SEARCH.map(([arm, , colour]) => ({ colour, value: report.overall[arm].rPrecision })) },
        ...Object.entries(typed).map(([kind, label]) => ({ label, bars: SEARCH.map(([arm, , colour]) => ({ colour, value: report.variants.kinds.find((k) => k.kind === kind).arms[arm].rPrecision })) })),
      ],
      notes: [pairs, later],
    }),
  };
}

async function sentimentCharts() {
  const { score } = await load('review-report/scoring.ts');
  const { parseJsonl } = await load('review-report/files.ts');
  const key = parseJsonl(readFileSync(join(APP, 'seed/answer-key.jsonl'), 'utf8'));
  const saved = Object.fromEntries([...LABELLERS, ...PROMPTS].map(([id]) => [id, read(id === 'jev' ? 'seed/review-labels.json' : `review-sentiment/${id}-labels.json`)]));
  const { tables } = score(key, [], Object.entries(saved).map(([name, { labels }]) => ({ name, labels })), { labelSet: 'key-only' });
  const bars = (field, labellers = LABELLERS) => labellers.flatMap(([id, , colour]) => {
    const m = tables.find((t) => t.field === field).methods.find((x) => x.name === id);
    return m ? [{ colour, value: m.macroF1, low: m.low, high: m.high }] : [];
  });
  const items = LABELLERS.map(([, name, colour]) => [name, colour]);
  const axis = 'Macro-F1 (0 to 1, higher is better), run 1; whiskers are 95% intervals';
  const fields = { taste: 'Taste', delivery_speed: 'Delivery speed', packaging: 'Packaging', price: 'Price', portion: 'Portion', order_accuracy: 'Order accuracy' };
  return {
    'sentiment-headline-d1': rows({
      title: 'Jev against five other labellers, 155 invented reviews',
      legendItems: items,
      groups: [{ label: 'Overall polarity', bars: bars('overall') }, { label: 'Six aspects pooled', bars: bars('pooled'), note: 'WangchanBERTa gives no aspects' }],
      axis,
    }),
    'sentiment-aspect-scores-d1': rows({
      title: 'Every aspect (WangchanBERTa gives none)',
      legendItems: items.slice(0, -1),
      groups: Object.entries(fields).map(([field, label]) => ({ label, bars: bars(field) })),
      axis,
    }),
    'sentiment-latency-d1': times({
      width: 810,
      kicker: 'REVIEW LABELLING SPEED',
      title: 'Median time to label one review',
      subtitle: 'Shorter bars mean faster · all times in milliseconds',
      max: 9000,
      end: '9,000 ms',
      panels: [{ bars: LABELLERS.map(([id, name, colour]) => ({ name, colour, ms: saved[id].medianMsPerReview })) }],
      notes: [
        'Dashed line = 1 second, for reference, not a pass/fail target. 155 reviews, run 1.',
        'Jev and Typhoon 2.5 30B-A3B were called over the internet, and d1-2B on a company server (NVIDIA T4). The other three ran on one Mac (M2, 16 GB).',
        `Typhoon 2.5 30B-A3B depends on server load: its median was ${read('review-sentiment/typhoon-30b-label-runs.json').runs.map((r) => Math.round(r.medianMsPerReview).toLocaleString('en-US')).join(', ')} ms in runs 1, 2 and 3.`,
      ],
    }),
    'sentiment-prompts-scores': rows({
      title: 'Typhoon 2.5: seven prompts or one combined prompt',
      legendItems: PROMPTS.map(([, name, colour]) => [name, colour]),
      groups: [{ label: 'Whole review', bars: bars('overall', PROMPTS) }, { label: 'Six aspects', bars: bars('pooled', PROMPTS) }],
      axis,
    }),
    'sentiment-prompts-latency': times({
      width: 1240,
      kicker: 'REVIEW LABELLING SPEED',
      title: 'Typhoon 2.5: median time to label one review, by run',
      subtitle: 'Shorter bars mean faster · all times in milliseconds',
      max: 9000,
      end: '9,000 ms',
      panels: [0, 1, 2].map((run) => ({
        title: `Run ${run + 1}`,
        bars: PROMPTS.slice(1).map(([id, name, colour]) => ({ name, colour, ms: read(`review-sentiment/${id}-label-runs.json`).runs[run].medianMsPerReview })),
      })),
      notes: [
        'Dashed line = 1 second, for reference, not a pass/fail target. 155 reviews in each run.',
        'The 4B ran on one Mac (M2, 16 GB). The 30B-A3B was called over the internet, so its time depends on how busy the server is.',
      ],
    }),
  };
}

(async () => {
  const { chromium } = require(join(APP, 'node_modules/@playwright/test'));
  const charts = { ...(await searchCharts()), ...(await sentimentCharts()) };
  const browser = await chromium.launch();
  try {
    for (const [name, { w, h, body }] of Object.entries(charts)) {
      const page = await browser.newPage({ viewport: { width: w, height: Math.ceil(h) }, deviceScaleFactor: 2 });
      await page.setContent(`<style>body{margin:0}svg{display:block}</style>${body}`);
      await page.screenshot({ path: join(OUT, `${name}.png`) });
      await page.close();
      console.log('wrote', `${name}.png`);
    }
  } finally {
    await browser.close();
  }
})();
