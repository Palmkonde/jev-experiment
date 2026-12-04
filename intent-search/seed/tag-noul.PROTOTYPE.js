// PROTOTYPE, throwaway. Probe for "What does Jev ask to give a tag probability?"
// (docs/issues/menu-item-tags/issues/01-tag-noul.md). Not used by the app.
// Run from intent-search/:  node seed/tag-noul.PROTOTYPE.js [wordings|groupings|all]
// Writes seed/tag-noul.PROTOTYPE-output.md and seed/tag-noul.PROTOTYPE-raw.json.
import fs from 'node:fs';

const KEY = fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').match(/TYPESAFE_API_KEY=(.*)/)[1].trim();
const OUT = new URL('./tag-noul.PROTOTYPE-output.md', import.meta.url);
const RAW = new URL('./tag-noul.PROTOTYPE-raw.json', import.meta.url);

const TAGS = {
  cooking: ['ทอด', 'ผัด', 'ต้ม', 'ดิบ'],
  ingredient: ['หมู', 'ไก่', 'เนื้อ', 'เป็ด', 'กุ้ง', 'ปลา', 'ปู', 'ไข่'],
  taste: ['เผ็ด', 'หวาน'],
  temperature: ['เย็น'],
};
const KIND_OF = Object.fromEntries(Object.entries(TAGS).flatMap(([k, ts]) => ts.map((t) => [t, k])));
const ALL_TAGS = Object.values(TAGS).flat();

// Wording A: one wording for every tag.
const generic = (name, tag) => ({
  type: 'noul',
  instructions: { candidate: name, tag, question: 'แท็ก `tag` บอกลักษณะของเมนู `candidate` ได้ถูกต้องไหม' },
  criteria: {
    true: 'ถูกต้อง เมนูนี้ตามที่คนทั่วไปรู้จัก มีลักษณะตาม `tag` ไม่ว่าจะเป็นวิธีปรุง วัตถุดิบหลัก รสชาติ หรืออุณหภูมิ',
    false: 'ไม่ถูกต้อง เมนูนี้ตามที่คนทั่วไปรู้จัก ไม่มีลักษณะตาม `tag`',
  },
});

// Wording B: one wording per kind of tag.
const KIND_WORDING = {
  cooking: {
    question: 'ส่วนหลักของเมนู `candidate` ปรุงด้วยวิธี `tag` ไหม (ดิบ หมายถึงกินโดยไม่ผ่านความร้อน)',
    true: 'ใช่ ส่วนหลักของเมนูนี้ตามที่คนทั่วไปรู้จัก ทำด้วยวิธี `tag` แม้ชื่อเมนูจะไม่ได้บอกตรงๆ',
    false: 'ไม่ใช่ ส่วนหลักของเมนูนี้ไม่ได้ทำด้วยวิธี `tag`',
  },
  ingredient: {
    question: 'เมนู `candidate` มี `tag` เป็นวัตถุดิบหลักไหม',
    true: 'ใช่ `tag` เป็นวัตถุดิบหลักของเมนูนี้ตามที่คนทั่วไปรู้จัก แม้ชื่อเมนูจะไม่ได้บอกตรงๆ',
    false: 'ไม่ใช่ เมนูนี้ไม่มี `tag` หรือมีเป็นแค่ส่วนประกอบเล็กน้อย',
  },
  taste: {
    question: 'โดยปกติเมนู `candidate` มีรส `tag` เด่นไหม',
    true: 'ใช่ คนทั่วไปรู้จักเมนูนี้ว่ามีรส `tag` เด่น',
    false: 'ไม่ใช่ เมนูนี้ไม่ได้มีรส `tag` เด่น',
  },
  temperature: {
    question: 'โดยปกติเมนู `candidate` เสิร์ฟ `tag` ไหม',
    true: 'ใช่ เมนูนี้เสิร์ฟ `tag` หรือใส่น้ำแข็ง',
    false: 'ไม่ใช่ เมนูนี้เสิร์ฟร้อนหรืออุณหภูมิห้อง',
  },
};
const perKind = (name, tag) => {
  const w = KIND_WORDING[KIND_OF[tag]];
  return { type: 'noul', instructions: { candidate: name, tag, question: w.question }, criteria: { true: w.true, false: w.false } };
};
// Wording C: wording A, with a short meaning beside a tag whose word alone is ambiguous.
const TAG_MEANING = { เนื้อ: 'เนื้อวัว', ไข่: 'ไข่ไก่หรือไข่เป็ด', ดิบ: 'กินโดยไม่ผ่านความร้อน' };
const withMeaning = (name, tag) => generic(name, TAG_MEANING[tag] ? `${tag} (${TAG_MEANING[tag]})` : tag);
// Wording D: wording C, with ดิบ and ปลา narrowed (C matched drinks on ดิบ and ไก่ทอดน้ำปลา on ปลา).
const TAG_MEANING_D = { ...TAG_MEANING, ดิบ: 'เนื้อสัตว์หรือปลาที่กินดิบ ไม่ผ่านความร้อน', ปลา: 'เนื้อปลา ไม่นับน้ำปลา' };
const withMeaningD = (name, tag) => generic(name, TAG_MEANING_D[tag] ? `${tag} (${TAG_MEANING_D[tag]})` : tag);
const WORDINGS = { A_generic: generic, B_per_kind: perKind, C_generic_meaning: withMeaning, D_generic_meaning_narrow: withMeaningD };

// Probe names with the tags a person would keep (my guess, for scoring the probe only).
const PROBE = {
  'ไก่ทอดหาดใหญ่ (เล็ก)': ['ทอด', 'ไก่'],
  'ข้าวผัดกุ้ง': ['ผัด', 'กุ้ง'],
  'ชาเย็น': ['หวาน', 'เย็น'],
  'ซาชิมิแซลมอน': ['ดิบ', 'ปลา'],
  'ลาบเป็ด': ['เป็ด', 'เผ็ด'],
  'บัวลอยไข่หวาน': ['ไข่', 'หวาน'],
  'ข้าวมันไก่ต้ม': ['ต้ม', 'ไก่'],
  'ข้าวหมูกรอบ': ['ทอด', 'หมู'],
  'กะเพราหมูกรอบ': ['ทอด', 'ผัด', 'หมู', 'เผ็ด'],
  'ส้มตำไทย': ['เผ็ด'],
  'ต้มยำกุ้งน้ำข้น': ['ต้ม', 'กุ้ง', 'เผ็ด'],
  'ก๋วยเตี๋ยวต้มยำ': ['ต้ม', 'เผ็ด'],
  'ทับทิมกรอบ': ['หวาน', 'เย็น'],
  'ข้าวหน้าหมูทงคัตสึ': ['ทอด', 'หมู'],
  'ชาบูชุดวากิว': ['ต้ม', 'เนื้อ'],
  'ส้มตำปูปลาร้า': ['ปู', 'ปลา', 'เผ็ด'],
};

async function askJev(questions) {
  const request = { model: 'jev-latest', state: {}, questions };
  const t0 = performance.now();
  const res = await fetch('https://api.typesafe.ai/v1/systemone', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(120_000),
  });
  const body = await res.json().catch(() => null);
  const ms = Math.round(performance.now() - t0);
  if (!res.ok) throw new Error(`Jev ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return { ms, model: body.model, usage: body.usage, answers: body.answers };
}

// Asks every (name, tag) pair in groups; returns probabilities[name][tag] and per-request stats.
async function ask(wording, names, tags, groupOf, concurrency = 6) {
  const pairs = names.flatMap((name) => tags.map((tag) => ({ name, tag })));
  const groups = Object.values(Object.groupBy(pairs, groupOf));
  const p = Object.fromEntries(names.map((n) => [n, {}]));
  const stats = [];
  let next = 0;
  const t0 = performance.now();
  await Promise.all(
    Array.from({ length: Math.min(concurrency, groups.length) }, async () => {
      while (next < groups.length) {
        const g = groups[next++];
        const questions = Object.fromEntries(g.map((q, i) => [`q${i}`, wording(q.name, q.tag)]));
        const r = await askJev(questions);
        g.forEach((q, i) => (p[q.name][q.tag] = r.answers[`q${i}`].noul));
        stats.push({ nouls: g.length, ms: r.ms, input: r.usage.input_tokens, output: r.usage.output_tokens, model: r.model });
      }
    }),
  );
  return { p, stats, wallMs: Math.round(performance.now() - t0) };
}

const ranked = (row) => Object.entries(row).sort((a, b) => b[1] - a[1]);
const f2 = (x) => x.toFixed(2).replace(/^0/, '');
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const statLine = (s, wall) =>
  `${s.length} requests, ${sum(s.map((x) => x.nouls))} nouls, ${sum(s.map((x) => x.input)).toLocaleString()} input tokens ` +
  `(${Math.round(sum(s.map((x) => x.input)) / sum(s.map((x) => x.nouls)))} per noul), ` +
  `request time ${Math.min(...s.map((x) => x.ms))} to ${Math.max(...s.map((x) => x.ms))} ms, wall ${wall} ms, model ${[...new Set(s.map((x) => x.model))].join(', ')}`;

// Scores a run against PROBE: hits = expected tags in the top |expected|; lists misses and the strongest wrong tag.
function score(p) {
  let hits = 0, total = 0;
  const rows = Object.entries(PROBE).map(([name, expected]) => {
    const r = ranked(p[name]);
    const top = r.slice(0, expected.length).map(([t]) => t);
    const h = expected.filter((t) => top.includes(t)).length;
    hits += h; total += expected.length;
    const lowestKept = Math.min(...expected.map((t) => p[name][t]));
    const highestOther = Math.max(...r.filter(([t]) => !expected.includes(t)).map(([, v]) => v));
    return { name, expected, h, lowestKept, highestOther, r };
  });
  return { hits, total, rows };
}

const raw = fs.existsSync(RAW) ? JSON.parse(fs.readFileSync(RAW, 'utf8')) : {};
const md = [];
const mode = process.argv[2] ?? 'all';

if (mode === 'wordings' || mode === 'all') {
  md.push('## Wordings on 16 probe names (one request per name, 15 nouls)\n');
  md.push('Expected tags are a guess for scoring the probe. "Hits" counts expected tags inside the top N, N being how many are expected.\n');
  raw.wordings = {};
  for (const [wName, wording] of Object.entries(WORDINGS)) {
    for (const run of [1, 2]) {
      const { p, stats, wallMs } = await ask(wording, Object.keys(PROBE), ALL_TAGS, (q) => q.name);
      raw.wordings[`${wName}#${run}`] = { p, stats };
      const s = score(p);
      md.push(`### ${wName}, run ${run}: hits ${s.hits}/${s.total}\n`);
      md.push(statLine(stats, wallMs) + '\n');
      md.push('| Name | Expected | Hits | Lowest expected | Highest other | Top 5 |');
      md.push('|---|---|---|---|---|---|');
      for (const r of s.rows)
        md.push(`| ${r.name} | ${r.expected.join(' ')} | ${r.h}/${r.expected.length} | ${f2(r.lowestKept)} | ${f2(r.highestOther)} | ${r.r.slice(0, 5).map(([t, v]) => `${t} ${f2(v)}`).join(', ')} |`);
      md.push('');
    }
  }
}

if (mode === 'groupings' || mode === 'all') {
  const wName = process.argv[3] ?? 'B_per_kind';
  const wording = WORDINGS[wName];
  const lines = fs.readFileSync(new URL('./restaurants.jsonl', import.meta.url), 'utf8').trim().split('\n').map(JSON.parse);
  const names = [...new Set(lines.flatMap((r) => r.menu_items.map((m) => m.name)))];
  md.push(`## Groupings on all ${names.length} names, wording ${wName}\n`);
  raw.groupings = {};
  const groupings = {
    per_name: (q) => q.name, // 85 requests x 15 nouls
    per_tag: (q) => q.tag, // 15 requests x 85 nouls
    // 20 names (300 nouls, about 84k input tokens) was refused: max_tokens_exceeded over the 64k cap.
    batch_10_names: (q) => Math.floor(names.indexOf(q.name) / 10), // 9 requests x up to 150 nouls
  };
  for (const [gName, groupOf] of Object.entries(groupings)) {
    const { p, stats, wallMs } = await ask(wording, names, ALL_TAGS, groupOf);
    raw.groupings[gName] = { p, stats };
    md.push(`- **${gName}**: ${statLine(stats, wallMs)}`);
  }
  const ref = raw.groupings.per_name.p;
  for (const g of ['per_tag', 'batch_10_names']) {
    const d = names.flatMap((n) => ALL_TAGS.map((t) => Math.abs(raw.groupings[g].p[n][t] - ref[n][t])));
    md.push(`- ${g} against per_name: mean difference ${f2(sum(d) / d.length)}, largest ${f2(Math.max(...d))}`);
  }
  const newTag = raw.groupings.per_tag.stats[0];
  md.push(`- One new tag about every name (one per_tag request): ${newTag.input.toLocaleString()} input tokens, ${newTag.ms} ms\n`);

  md.push(`## Suggested tags for review, wording ${wName}, per_name grouping\n`);
  md.push('Every starter tag, highest first. A person keeps or drops each one.\n');
  md.push('| Name | Suggested tags |');
  md.push('|---|---|');
  for (const n of names) md.push(`| ${n} | ${ranked(ref[n]).map(([t, v]) => `${t} ${f2(v)}`).join(', ')} |`);
}

fs.writeFileSync(RAW, JSON.stringify(raw, null, 1));
const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
fs.writeFileSync(OUT, (mode === 'groupings' ? prev + '\n' : '# PROTOTYPE output: tag noul probe\n\n') + md.join('\n') + '\n');
console.log(md.join('\n'));
