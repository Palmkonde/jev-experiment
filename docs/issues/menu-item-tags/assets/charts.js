// Ticket 09: draws ticket 04's two charts from long-table.csv (node compare.js) into charts.html. Run: node charts.js.
// Chart 1: errors per case, baseline beside tags, one panel per parser, each Jev run a faint dot, the mean a solid one.
// Chart 2: tags minus baseline per case (means), coloured improve/same/worse; Jev's whisker runs from the lowest to the
// highest tags run, each minus the baseline mean. Regex errors reach 88 and Jev's 16, so each panel has its own scale.
import { readFileSync, writeFileSync } from 'node:fs';

const here = (f) => new URL(f, import.meta.url);
const keys = JSON.parse(readFileSync(here('answer-keys.json'), 'utf8'));
const [head, ...lines] = readFileSync(here('long-table.csv'), 'utf8').trim().split('\n');
const rows = lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [head.split(',')[i], /^-?\d+$/.test(v) ? Number(v) : v])));
const PARSERS = ['Regex', 'Jev'];
const VARIANTS = { baseline: 'var(--series-2)', tags: 'var(--series-1)' };
const VERDICT = { improve: 'var(--good)', same: 'var(--neutral)', worse: 'var(--critical)' };

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1));
const runs = (parser, c, variant) => rows.filter((r) => r.parser === parser && r.case === c && r.variant === variant).map((r) => r.errors);
// Same rule as compare.js: Regex any change; Jev a mean change of 1 or more.
const verdictOf = (parser, d) => (parser === 'Regex' ? (d < 0 ? 'improve' : d > 0 ? 'worse' : 'same') : d <= -1 ? 'improve' : d >= 1 ? 'worse' : 'same');
const cases = PARSERS.flatMap((parser) =>
  keys.map(({ query }, i) => {
    const base = runs(parser, i + 1, 'baseline');
    const tags = runs(parser, i + 1, 'tags');
    const delta = mean(tags) - mean(base);
    return { parser, n: i + 1, query, base, tags, delta, lo: Math.min(...tags) - mean(base), hi: Math.max(...tags) - mean(base), verdict: verdictOf(parser, delta) };
  }),
);

const W = 760, LABEL = 230, ROW = 30, TOP = 28, RIGHT = 140;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const svg = (h, body, title) => `<svg viewBox="0 0 ${W} ${h}" width="${W}" role="img" aria-label="${esc(title)}">${body}</svg>`;
const rowLabel = (c, y) => `<text x="${LABEL - 10}" y="${y + 4}" text-anchor="end" class="label">${c.n}. ${esc(c.query)}</text>`;
const ticks = (scale, values, y0, y1) =>
  values.map((t) => `<line x1="${scale(t)}" x2="${scale(t)}" y1="${y0}" y2="${y1}" class="grid"/><text x="${scale(t)}" y="${y0 - 8}" text-anchor="middle" class="axis">${fmt(t)}</text>`).join('');

function dots(parser) {
  const cs = cases.filter((c) => c.parser === parser);
  const max = Math.max(1, ...cs.flatMap((c) => [...c.base, ...c.tags]));
  const x = (v) => LABEL + (v / max) * (W - LABEL - RIGHT);
  const h = TOP + cs.length * ROW + 8;
  const body = cs.map((c, i) => {
    const y = TOP + i * ROW + ROW / 2;
    const [b, t] = [mean(c.base), mean(c.tags)];
    const faint = parser === 'Jev' ? Object.entries({ baseline: c.base, tags: c.tags }).flatMap(([v, xs]) => xs.map((e, k) => `<circle cx="${x(e)}" cy="${y + (v === 'baseline' ? -6 : 6) + (k - 2) * 1.2}" r="3" fill="${VARIANTS[v]}" opacity=".3"/>`)).join('') : '';
    const tip = `${c.n}. ${c.query}: baseline ${fmt(b)}, tags ${fmt(t)}${parser === 'Jev' ? ` (runs ${c.base.join('/')} → ${c.tags.join('/')})` : ''}`;
    return `<g><title>${esc(tip)}</title><rect x="0" y="${y - ROW / 2}" width="${W}" height="${ROW}" fill="transparent"/>${rowLabel(c, y)}
      <line x1="${x(b)}" x2="${x(t)}" y1="${y}" y2="${y}" class="link"/>${faint}
      <circle cx="${x(b)}" cy="${y}" r="5" fill="${VARIANTS.baseline}" class="ring"/><circle cx="${x(t)}" cy="${y}" r="5" fill="${VARIANTS.tags}" class="ring"/>
      <text x="${W - RIGHT + 8}" y="${y + 4}" class="value">${fmt(b)} → ${fmt(t)}</text></g>`;
  });
  return svg(h, ticks(x, [0, max / 2, max], TOP, h - 8) + body.join(''), `${parser}: errors per case, baseline and tags`);
}

function bars(parser) {
  const cs = cases.filter((c) => c.parser === parser);
  const ends = cs.flatMap((c) => [c.lo, c.hi, c.delta]);
  const [lo, hi] = [Math.min(-1, ...ends), Math.max(0, ...ends)];
  const x = (v) => LABEL + ((v - lo) / (hi - lo)) * (W - LABEL - RIGHT);
  const h = TOP + cs.length * ROW + 8;
  const body = cs.map((c, i) => {
    const y = TOP + i * ROW + ROW / 2;
    const [x0, x1] = [Math.min(x(0), x(c.delta)), Math.max(x(0), x(c.delta))];
    const whisker = parser === 'Jev' ? `<line x1="${x(c.lo)}" x2="${x(c.hi)}" y1="${y}" y2="${y}" class="whisker"/>` : '';
    const tip = `${c.n}. ${c.query}: ${c.verdict}, ${c.delta > 0 ? '+' : ''}${fmt(c.delta)}${parser === 'Jev' ? ` (tags runs ${fmt(c.lo)} to ${fmt(c.hi)} against the baseline mean)` : ''}`;
    return `<g><title>${esc(tip)}</title><rect x="0" y="${y - ROW / 2}" width="${W}" height="${ROW}" fill="transparent"/>${rowLabel(c, y)}
      <rect x="${x0}" y="${y - 8}" width="${Math.max(2, x1 - x0)}" height="16" rx="4" fill="${VERDICT[c.verdict]}"/>${whisker}
      <text x="${W - RIGHT + 8}" y="${y + 4}" class="value">${c.delta > 0 ? '+' : ''}${fmt(c.delta)} ${c.verdict}</text></g>`;
  });
  const zero = `<line x1="${x(0)}" x2="${x(0)}" y1="${TOP - 4}" y2="${h - 8}" class="zero"/>`;
  return svg(h, ticks(x, hi >= 1 ? [lo, 0, hi] : [lo, 0], TOP, h - 8) + zero + body.join(''), `${parser}: tags minus baseline per case`);
}

const legend = `<p class="legend"><span><i style="background:${VARIANTS.baseline}"></i>baseline (code before tags)</span><span><i style="background:${VARIANTS.tags}"></i>tags</span></p>`;
const verdictLegend = `<p class="legend">${Object.entries(VERDICT).map(([k, c]) => `<span><i style="background:${c}"></i>${k}</span>`).join('')}</p>`;
const table = `<table><tr><th>Parser</th><th>#</th><th>Query</th><th>Baseline errors</th><th>Tags errors</th><th>Tags − baseline</th><th>Verdict</th></tr>${cases
  .map((c) => `<tr><td>${c.parser}</td><td>${c.n}</td><td>${esc(c.query)}</td><td>${c.base.join(', ')}</td><td>${c.tags.join(', ')}</td><td>${fmt(c.delta)}</td><td>${c.verdict}</td></tr>`)
  .join('')}</table>`;

const css = `
.viz-root { color-scheme: light; --surface-1:#fff; --text-primary:#191919; --text-secondary:#666; --grid:#e5e5e5;
  --series-1:#257de0; --series-2:#f47230; --good:#0aac23; --critical:#dc3c3d; --neutral:#9c9c9c; }
@media (prefers-color-scheme: dark) { :root:where(:not([data-theme="light"])) .viz-root { color-scheme: dark; --surface-1:#191919;
  --text-primary:#efefef; --text-secondary:#9c9c9c; --grid:#333; --series-1:#338ced; --series-2:#e76624; --neutral:#6b6b6b; } }
:root[data-theme="dark"] .viz-root { color-scheme: dark; --surface-1:#191919; --text-primary:#efefef; --text-secondary:#9c9c9c;
  --grid:#333; --series-1:#338ced; --series-2:#e76624; --neutral:#6b6b6b; }
body { margin: 0; } .viz-root { background: var(--surface-1); color: var(--text-primary); font: 14px system-ui, sans-serif; padding: 24px; }
h1 { font-size: 18px; } h2 { font-size: 15px; margin: 24px 0 4px; } p.note { color: var(--text-secondary); max-width: 720px; }
.label, .value { fill: var(--text-primary); font-size: 13px; } .axis { fill: var(--text-secondary); font-size: 11px; }
.grid { stroke: var(--grid); } .zero { stroke: var(--text-secondary); } .link { stroke: var(--text-secondary); stroke-width: 2; }
.whisker { stroke: var(--text-primary); stroke-width: 2; } .ring { stroke: var(--surface-1); stroke-width: 2; }
g:hover rect[fill="transparent"] { fill: var(--grid); fill-opacity: .4; }
.legend span { margin-right: 16px; } .legend i { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 6px; }
table { border-collapse: collapse; margin-top: 8px; } td, th { padding: 3px 10px; text-align: left; border-bottom: 1px solid var(--grid); font-size: 13px; }`;

const page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Tags on the planted cases</title><style>${css}</style></head>
<body><div class="viz-root"><h1>Tags on the 8 planted cases (ticket 09)</h1>
<p class="note">Errors on each case's answer key, from long-table.csv. Regex parser: 1 run per variant. Jev parser: 5 runs per variant, faint dots; solid dots are means. Each panel has its own scale.</p>
<h2>Errors per case, baseline and tags</h2>${legend}${PARSERS.map((p) => `<h2>${p} parser</h2>${dots(p)}`).join('')}
<h2>Tags minus baseline per case</h2>${verdictLegend}<p class="note">Below zero is fewer errors. Jev's whisker spans its tags runs minus the baseline mean.</p>${PARSERS.map((p) => `<h2>${p} parser</h2>${bars(p)}`).join('')}
<h2>Table</h2>${table}</div></body></html>
`;
writeFileSync(here('charts.html'), page);
