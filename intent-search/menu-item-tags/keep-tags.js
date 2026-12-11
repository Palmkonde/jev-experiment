// Ticket 02: keep or drop the starter tags for every seed menu item name. Run from anywhere:
//   node keep-tags.js ask    asks Jev the tag noul (ticket 01, wording D, one request per tag); writes suggested-tags.json
//   node keep-tags.js sheet  writes review.md: every name with every starter tag in tag list order, no tag probabilities
//   node keep-tags.js html   writes review.html, the same sheet to click through; it downloads a ticked review.md
//   node keep-tags.js join  reads the ticked review.md, joins Jev's order; writes kept-tags.json and prints the counts
// Ticket 09:
//   node keep-tags.js score  ticket 05's pooled R-precision of kept-tags.json, overall and per kind of tag
// Ticket 06, adding ทะเล as the first new tag (answers already kept are only read, never written):
//   node keep-tags.js thale-ask    asks only the ทะเล noul for every name, once per tag meaning variant; writes added-tag.json
//   node keep-tags.js thale-sheet  writes review-thale.md: every name with one empty ทะเล column
//   node keep-tags.js thale-join   reads the ticked review-thale.md; adds the kept names to added-tag.json and prints ranks
// The review is blind (ticket 05): do not open suggested-tags.json until review.md is ticked and joined.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const here = (f) => new URL(f, import.meta.url);
const TAGS = {
  cooking: ['ทอด', 'ผัด', 'ต้ม', 'ดิบ'],
  ingredient: ['หมู', 'ไก่', 'เนื้อ', 'เป็ด', 'กุ้ง', 'ปลา', 'ปู', 'ไข่'],
  taste: ['เผ็ด', 'หวาน'],
  temperature: ['เย็น'],
};
const ALL_TAGS = Object.values(TAGS).flat();
const KIND_OF = Object.fromEntries(Object.entries(TAGS).flatMap(([k, ts]) => ts.map((t) => [t, k])));
// Tag meanings Jev sees beside an ambiguous tag word (ticket 01, wording D).
const TAG_MEANING = { เนื้อ: 'เนื้อวัว', ไข่: 'ไข่ไก่หรือไข่เป็ด', ดิบ: 'เนื้อสัตว์หรือปลาที่กินดิบ ไม่ผ่านความร้อน', ปลา: 'เนื้อปลา ไม่นับน้ำปลา' };
const tagNoul = (name, tag, meaning = TAG_MEANING[tag]) => ({
  type: 'noul',
  instructions: { candidate: name, tag: meaning ? `${tag} (${meaning})` : tag, question: 'แท็ก `tag` บอกลักษณะของเมนู `candidate` ได้ถูกต้องไหม' },
  criteria: {
    true: 'ถูกต้อง เมนูนี้ตามที่คนทั่วไปรู้จัก มีลักษณะตาม `tag` ไม่ว่าจะเป็นวิธีปรุง วัตถุดิบหลัก รสชาติ หรืออุณหภูมิ',
    false: 'ไม่ถูกต้อง เมนูนี้ตามที่คนทั่วไปรู้จัก ไม่มีลักษณะตาม `tag`',
  },
});

const seed = readFileSync(here('../seed/restaurants.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
const NAMES = [...new Set(seed.flatMap((r) => r.menu_items.map((m) => m.name)))];

async function askJev(apiKey, questions) {
  const t0 = performance.now();
  const res = await fetch('https://api.typesafe.ai/v1/systemone', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'jev-latest', state: {}, questions }),
    signal: AbortSignal.timeout(120_000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Jev ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return { ms: Math.round(performance.now() - t0), model: body.model, usage: body.usage, answers: body.answers };
}

function apiKeyFromEnv() {
  process.loadEnvFile(here('../.env'));
  if (!process.env.TYPESAFE_API_KEY) throw new Error('Set TYPESAFE_API_KEY in intent-search/.env');
  return process.env.TYPESAFE_API_KEY;
}

async function ask() {
  process.loadEnvFile(here('../.env'));
  const apiKey = process.env.TYPESAFE_API_KEY;
  if (!apiKey) throw new Error('Set TYPESAFE_API_KEY in intent-search/.env');
  const p = Object.fromEntries(NAMES.map((n) => [n, {}]));
  const requests = [];
  const t0 = performance.now();
  let next = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < ALL_TAGS.length) {
        const tag = ALL_TAGS[next++];
        const r = await askJev(apiKey, Object.fromEntries(NAMES.map((n, i) => [`q${i}`, tagNoul(n, tag)])));
        NAMES.forEach((n, i) => (p[n][tag] = r.answers[`q${i}`].noul));
        requests.push({ tag, nouls: NAMES.length, ms: r.ms, model: r.model, usage: r.usage });
      }
    }),
  );
  const wallMs = Math.round(performance.now() - t0);
  const order = Object.fromEntries(NAMES.map((n) => [n, ALL_TAGS.map((t) => [t, p[n][t]]).sort((a, b) => b[1] - a[1])]));
  const input = requests.reduce((s, r) => s + r.usage.input_tokens, 0);
  writeFileSync(here('suggested-tags.json'), JSON.stringify({ runDate: new Date().toISOString(), models: [...new Set(requests.map((r) => r.model))], wallMs, inputTokens: input, requests, order }, null, 1) + '\n');
  console.log(`${requests.length} requests, ${NAMES.length * ALL_TAGS.length} nouls, ${input} input tokens, wall ${wallMs} ms, model ${[...new Set(requests.map((r) => r.model))]}`);
}

function sheet() {
  if (existsSync(here('review.md'))) throw new Error('review.md exists; delete it first to start the review over');
  const lines = [
    '# Keep or drop: every seed menu item name',
    '',
    'For [ticket 02](https://github.com/Palmkonde/jev-experiment/blob/ebfa3ae/docs/issues/menu-item-tags/issues/02-keep-seed-tags.md). Put `x` under every tag the name has, as its owner would. Leave the rest empty.',
    'Tags are in tag list order: cooking, main ingredient, taste, temperature. เนื้อ means beef. ไข่ means a chicken or duck egg.',
    'ดิบ means meat or fish eaten raw. ปลา means fish meat, not fish sauce. Do not open `suggested-tags.json` until this is joined.',
    'When done: `node keep-tags.js join`.',
    '',
    `| # | Name | ${ALL_TAGS.join(' | ')} |`,
    `|---|---|${ALL_TAGS.map(() => '---').join('|')}|`,
    ...NAMES.map((n, i) => `| ${i + 1} | ${n} |${ALL_TAGS.map(() => '   ').join('|')}|`),
  ];
  writeFileSync(here('review.md'), lines.join('\n') + '\n');
  console.log(`review.md: ${NAMES.length} names x ${ALL_TAGS.length} tags`);
}

// The same blind sheet as a page to click through: ticks autosave in the browser; the button downloads review.md for join.
function html() {
  const header = readFileSync(here('review.md'), 'utf8').split('\n').filter((l) => !/^\|\s*\d+\s*\|/.test(l)).join('\n').trimEnd();
  const kindStart = new Set(Object.values(TAGS).map((ts) => ts[0]));
  const page = `<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8"><title>Keep or drop: seed menu item tags</title>
<style>
body { font: 15px system-ui, sans-serif; margin: 0 1rem 4rem; }
header { position: sticky; top: 0; background: #fff; padding: .6rem 0; display: flex; gap: 1rem; align-items: center; border-bottom: 1px solid #ccc; z-index: 2; }
table { border-collapse: collapse; margin-top: .5rem; }
th { position: sticky; top: 3rem; background: #f4f4f4; padding: .3rem .4rem; }
td { border-top: 1px solid #eee; padding: 0; text-align: center; }
td.name { text-align: left; padding: .3rem .8rem .3rem .3rem; white-space: nowrap; }
td label { display: block; padding: .35rem .55rem; cursor: pointer; }
.k { border-left: 2px solid #999; }
tr:hover td { background: #fafae6; }
td:has(input:checked) { background: #d6ecd2; }
input { width: 1.1rem; height: 1.1rem; cursor: pointer; }
button { font: inherit; padding: .4rem .9rem; }
</style></head><body>
<header><button id="save">Download review.md</button><span id="count"></span>
<span>Put it in <code>assets/</code>, then <code>node keep-tags.js join</code>. Ticks are kept in this browser until you download.</span></header>
<p>Tick every tag the name has, as its owner would. เนื้อ = beef. ไข่ = chicken or duck egg. ดิบ = meat or fish eaten raw. ปลา = fish meat, not fish sauce.</p>
<table><thead><tr><th>#</th><th>Name</th>${ALL_TAGS.map((t) => `<th${kindStart.has(t) ? ' class="k"' : ''}>${t}</th>`).join('')}</tr></thead><tbody></tbody></table>
<script>
const NAMES = ${JSON.stringify(NAMES)}, TAGS = ${JSON.stringify(ALL_TAGS)}, KIND_START = ${JSON.stringify([...kindStart])};
const HEADER = ${JSON.stringify(header)};
const KEY = 'keep-tags-review';
const ticks = JSON.parse(localStorage.getItem(KEY) || '{}');
const tbody = document.querySelector('tbody');
NAMES.forEach((n, i) => {
  const tr = tbody.insertRow();
  tr.innerHTML = '<td>' + (i + 1) + '</td><td class="name"></td>' + TAGS.map((t) =>
    '<td' + (KIND_START.includes(t) ? ' class="k"' : '') + '><label><input type="checkbox" data-n="' + i + '" data-t="' + t + '"></label></td>').join('');
  tr.cells[1].textContent = n;
});
const count = () => (document.getElementById('count').textContent =
  Object.values(ticks).filter((ts) => ts.length).length + ' of ' + NAMES.length + ' names have a tick, ' + Object.values(ticks).flat().length + ' ticks');
document.querySelectorAll('input').forEach((box) => {
  const n = NAMES[box.dataset.n];
  box.checked = (ticks[n] || []).includes(box.dataset.t);
  box.onchange = () => {
    ticks[n] = TAGS.filter((t) => document.querySelector('input[data-n="' + box.dataset.n + '"][data-t="' + t + '"]').checked);
    localStorage.setItem(KEY, JSON.stringify(ticks));
    count();
  };
});
count();
document.getElementById('save').onclick = () => {
  const rows = NAMES.map((n, i) => '| ' + (i + 1) + ' | ' + n + ' |' + TAGS.map((t) => ((ticks[n] || []).includes(t) ? ' x ' : '   ')).join('|') + '|');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([HEADER + '\\n' + rows.join('\\n') + '\\n'], { type: 'text/markdown' }));
  a.download = 'review.md';
  a.click();
};
</script></body></html>
`;
  writeFileSync(here('review.html'), page);
  console.log('review.html written');
}

function join() {
  const rows = readFileSync(here('review.md'), 'utf8').split('\n').filter((l) => /^\|\s*\d+\s*\|/.test(l));
  const kept = {};
  for (const row of rows) {
    const cells = row.split('|').slice(1, -1).map((c) => c.trim());
    const [, name, ...ticks] = cells;
    if (!NAMES.includes(name) || name in kept) throw new Error(`unknown or repeated name: ${name}`);
    if (ticks.length !== ALL_TAGS.length || ticks.some((c) => !['', 'x', 'X'].includes(c))) throw new Error(`bad row: ${row}`);
    kept[name] = ALL_TAGS.filter((_, i) => ticks[i]);
  }
  const missing = NAMES.filter((n) => !(n in kept));
  if (missing.length) throw new Error(`names missing from review.md: ${missing.join(', ')}`);
  const { order, models, runDate } = JSON.parse(readFileSync(here('suggested-tags.json'), 'utf8'));
  const names = Object.fromEntries(NAMES.map((n) => [n, { kept: kept[n], dropped: ALL_TAGS.filter((t) => !kept[n].includes(t)), jevOrder: order[n] }]));
  writeFileSync(here('kept-tags.json'), JSON.stringify({ joinedAt: new Date().toISOString(), jevRun: { runDate, models }, names }, null, 1) + '\n');
  const nKept = Object.values(kept).flat();
  console.log(`kept ${nKept.length}, dropped ${NAMES.length * ALL_TAGS.length - nKept.length}, names with no kept tag ${NAMES.filter((n) => !kept[n].length).length}`);
  for (const kind of Object.keys(TAGS)) console.log(`  ${kind}: kept ${nKept.filter((t) => KIND_OF[t] === kind).length}`);
}

const NEW_TAG = 'ทะเล';
// Ticket 06: ทะเล with no meaning, as any seafood, and as mixed seafood (the menu sense of กะเพราทะเล).
const THALE_MEANINGS = { none: null, seafood: 'อาหารทะเล เช่น กุ้ง ปลา ปู หอย หมึก', mixed: 'อาหารทะเลรวมหลายอย่างในจานเดียว เช่น กุ้ง ปลา ปู หอย หมึก' };

async function thaleAsk() {
  const apiKey = apiKeyFromEnv();
  const before = readFileSync(here('kept-tags.json'), 'utf8') + readFileSync(here('suggested-tags.json'), 'utf8');
  const variants = {};
  await Promise.all(
    Object.entries(THALE_MEANINGS).map(async ([key, meaning]) => {
      const r = await askJev(apiKey, Object.fromEntries(NAMES.map((n, i) => [`q${i}`, tagNoul(n, NEW_TAG, meaning)])));
      variants[key] = { meaning, ms: r.ms, model: r.model, usage: r.usage, p: Object.fromEntries(NAMES.map((n, i) => [n, r.answers[`q${i}`].noul])) };
      console.log(`${key}: ${r.usage.input_tokens} input tokens, ${r.ms} ms, ${r.model}`);
    }),
  );
  const after = readFileSync(here('kept-tags.json'), 'utf8') + readFileSync(here('suggested-tags.json'), 'utf8');
  if (before !== after) throw new Error('kept-tags.json or suggested-tags.json changed during the ask');
  writeFileSync(here('added-tag.json'), JSON.stringify({ tag: NEW_TAG, runDate: new Date().toISOString(), variants }, null, 1) + '\n');
  console.log('answers already kept are untouched; added-tag.json written');
}

function thaleSheet() {
  if (existsSync(here('review-thale.md'))) throw new Error('review-thale.md exists; delete it first to start the review over');
  const lines = [
    `# Keep or drop ${NEW_TAG}: every seed menu item name`,
    '',
    `For [ticket 06](https://github.com/Palmkonde/jev-experiment/blob/ebfa3ae/docs/issues/menu-item-tags/issues/06-add-first-tag.md). Put \`x\` where the name has ${NEW_TAG}, as its owner would. Leave the rest empty.`,
    'The other tags are already kept and are not shown. Do not open `added-tag.json` until this is joined.',
    'When done: `node keep-tags.js thale-join`.',
    '',
    `| # | Name | ${NEW_TAG} |`,
    '|---|---|---|',
    ...NAMES.map((n, i) => `| ${i + 1} | ${n} |   |`),
  ];
  writeFileSync(here('review-thale.md'), lines.join('\n') + '\n');
  console.log(`review-thale.md: ${NAMES.length} names`);
}

function thaleJoin() {
  const rows = readFileSync(here('review-thale.md'), 'utf8').split('\n').filter((l) => /^\|\s*\d+\s*\|/.test(l));
  const kept = rows.map((row) => row.split('|').slice(1, -1).map((c) => c.trim())).filter(([, , x]) => /^x$/i.test(x)).map(([, n]) => n);
  if (rows.length !== NAMES.length || kept.some((n) => !NAMES.includes(n))) throw new Error('review-thale.md does not list every name once');
  const added = JSON.parse(readFileSync(here('added-tag.json'), 'utf8'));
  const { names } = JSON.parse(readFileSync(here('kept-tags.json'), 'utf8'));
  added.kept = kept;
  for (const [key, v] of Object.entries(added.variants)) {
    // Rank of ทะเล among all 16 tags for a name: 1 + starter tags with a higher tag probability.
    const rank = (n) => 1 + names[n].jevOrder.filter(([, p]) => p > v.p[n]).length;
    const topN = NAMES.toSorted((a, b) => v.p[b] - v.p[a]).slice(0, kept.length);
    v.keptRanks = Object.fromEntries(kept.map((n) => [n, { p: v.p[n], rank: rank(n), nKept: names[n].kept.length + 1 }]));
    v.rPrecision = kept.length ? kept.filter((n) => topN.includes(n)).length / kept.length : null;
    console.log(`\n${key} (${v.meaning ?? 'no meaning'}): names kept in top ${kept.length} by p = ${v.rPrecision}`);
    for (const n of kept) console.log(`  ${n}: p ${v.p[n].toFixed(2)}, rank ${v.keptRanks[n].rank} of 16, tags kept now ${v.keptRanks[n].nKept}`);
    console.log('  highest dropped:', NAMES.filter((n) => !kept.includes(n)).toSorted((a, b) => v.p[b] - v.p[a]).slice(0, 6).map((n) => `${n} ${v.p[n].toFixed(2)}`).join(', '));
  }
  writeFileSync(here('added-tag.json'), JSON.stringify(added, null, 1) + '\n');
}

// Ticket 05's measure: a kept tag is a hit when Jev ranks it inside the top N for its name, N = the name's kept tags;
// a kept tag tied with the N-th tag's tag probability is a hit too. Pooled: all hits over all kept tags.
function rPrecision(names) {
  const tally = { all: { hits: 0, kept: 0 }, ...Object.fromEntries(Object.keys(TAGS).map((k) => [k, { hits: 0, kept: 0 }])) };
  for (const { kept, jevOrder } of Object.values(names)) {
    if (!kept.length) continue;
    const nth = jevOrder[kept.length - 1][1];
    for (const t of kept) {
      const hit = jevOrder.find(([tag]) => tag === t)[1] >= nth ? 1 : 0;
      for (const k of ['all', KIND_OF[t]]) (tally[k].hits += hit), (tally[k].kept += 1);
    }
  }
  return tally;
}

function score() {
  const { jevRun, names } = JSON.parse(readFileSync(here('kept-tags.json'), 'utf8'));
  const tally = rPrecision(names);
  console.log(`Jev run ${jevRun.runDate} (${jevRun.models.join(', ')}); names with no kept tag: ${Object.values(names).filter((n) => !n.kept.length).length}`);
  for (const [k, { hits, kept }] of Object.entries(tally)) console.log(`  ${k}: ${hits} of ${kept} = ${(hits / kept).toFixed(3)}`);
}
// self-check: a (N = 2) keeps a tag ranked 3rd but tied with the 2nd, so both are hits; b (N = 1) keeps its 2nd, a miss.
{
  const t = rPrecision({ a: { kept: ['ทอด', 'ไก่'], jevOrder: [['หมู', 0.9], ['ทอด', 0.5], ['ไก่', 0.5], ['เผ็ด', 0.1]] }, b: { kept: ['เผ็ด'], jevOrder: [['ทอด', 0.9], ['เผ็ด', 0.2]] }, c: { kept: [], jevOrder: [] } });
  if (t.all.hits !== 2 || t.all.kept !== 3 || t.taste.hits !== 0) throw new Error('rPrecision self-check failed');
}

const modes = { ask, sheet, html, join, score, 'thale-ask': thaleAsk, 'thale-sheet': thaleSheet, 'thale-join': thaleJoin };
const mode = modes[process.argv[2]];
if (!mode) throw new Error('usage: node keep-tags.js ask|sheet|html|join|score|thale-ask|thale-sheet|thale-join');
await mode();
