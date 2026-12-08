// The marking sheet for the base queries and their answer keys. Run from intent-search:
//   node bge-m3-vs-jev/sheet.js         writes base-queries.csv, blank (never over an existing one)
//   node bge-m3-vs-jev/sheet.js check   checks the filled sheet and writes base-queries.json
// In the sheet: write each query in row 2, then mark names in its column: x = must show, e = either, blank = must hide.
// Write each key from what the query asks, never from the tags shown beside the names.
// Save as CSV UTF-8: other CSV formats of Excel lose the Thai. No model fills it in. It calls none.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const TYPES = ['food name', 'ingredient', 'taste/temperature/method', 'vague want', 'situation', 'negation'];
const PER_TYPE = 5;
const MARKS = { x: 'mustShow', e: 'either' };
// Every query of an earlier planted case, test or worked example, copied by hand: docs/issues/ will be deleted.
// The feasibility check's queries are read from queries.json.
const EARLIER = `อยากกินกุ้ง|อยากกินกุ้งทอด|อะไรก็ได้ที่ไม่ใช่ของทอด|ไม่เผ็ด|ของหวานเย็นๆ|ข้าวผัดกุ้ง|ไก่ทอดไม่เผ็ด|ไม่เอาหมู|ชานมไข่มุก
ไก่|ไก่ทอด|ข้าวมันไก่ทอด|ข้าวไก่ทอด|ของหวาน|อะไรก็ได้|อยากกินอะไรก็ได้|อยากกินไก่ทอด|อยากกินไก่ทอดเร็วๆ ราคาไม่แพง ไม่เกิน 90 บาท
ไก่ทอดราคาไม่แพง|ไก่ทอดไม่รีบ|ไก่ทอดกับข้าวสวย|เครื่องดื่มซ่าๆ|เครื่องดื่มที่ไม่ซ่า|พิซซ่าไม่เอาเครื่องดื่มซ่าๆ|หมูหรือไก่
อะไรก็ได้ที่ไม่ใช่ไก่ทอด|อะไรก็ได้ที่ไม่ใช่พิซซ่ากับข้าวมันไก่|ข้าวอะไรก็ได้ที่ไม่ใช่เครื่องดื่มไก่ทอดพิซซ่า|ไม่ใช่พิซซ่า
ของหวานไม่เอาบิงซู|ขอของหวานแต่ไม่เอาบิงซู|ของหวานไม่เอาเครื่องดื่ม|ไม่เอาของหวาน|ไม่เอาบิงซู|ไม่เอาบิงซูขอกาแฟ|ไม่เอาส้มตำ|ยกเว้นพิซซ่าไม่กินส้มตำ
ไม่เอาไก่ทอด|ไม่ไก่ทอด|ไม่เอาไก่ทอดเอาข้าวผัด|ไม่เอาไก่ทอดขอข้าวผัด|ไม่เอาไก่ทอดขอพิซซ่า|ไม่เอาไก่ทอดพิซซ่า|ไม่เอาไก่ทอดข้าวผัดก็ได้
ไม่อยากกินไก่ทอดอยากกินข้าวผัด|ไม่เผ็ดไม่หวาน|ไม่เอาหมูไม่เผ็ด|ส้มตำไม่เผ็ด|อะไรเปรี้ยวๆ|อะไรเปรี้ยวๆ ไม่เผ็ด`.split(/[|\n]/);

const here = (f) => new URL(f, import.meta.url);
const text = (f) => readFileSync(here(f), 'utf8');
const read = (f) => JSON.parse(text(f));
const squash = (s) => s.replace(/\s/g, '');

const cell = (s) => (/[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
const toCsv = (rows) => '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'; // the BOM makes Excel read Thai

function parseCsv(csv) {
  const rows = [[]];
  for (const [, quoted, plain, end] of csv.replace(/^\uFEFF/, '').matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1).push(quoted?.replaceAll('""', '"') ?? plain);
    if (end !== ',') rows.push([]);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

function blankSheet(names) {
  const types = TYPES.flatMap((t) => Array(PER_TYPE).fill(t));
  const blank = types.map(() => '');
  return [['type', ...types], ['query', ...blank], ...names.map((n) => [n, ...blank])];
}

// -> { queries: [{ type, query, mustShow, either }], problems: [string] }. `isUsed` says whether a query was planted or used before.
function readSheet(rows, names, isUsed) {
  const [typeRow = [], queryRow = [], ...marked] = rows;
  const problems = [];
  const inSheet = marked.map((r) => r[0]);
  for (const name of names) {
    const times = inSheet.filter((n) => n === name).length;
    if (times !== 1) problems.push(`"${name}" is in the sheet ${times} times, not once`);
  }
  for (const name of inSheet) if (!names.includes(name)) problems.push(`"${name}" is not one of the names`);

  const width = Math.max(...rows.map((r) => r.length));
  const queries = [];
  for (let i = 1; i < width; i++) {
    const q = { type: typeRow[i]?.trim() ?? '', query: queryRow[i]?.trim() ?? '', mustShow: [], either: [] };
    const marks = marked.map((r) => [r[0], r[i]?.trim().toLowerCase() ?? '']).filter(([, m]) => m);
    if (!q.type && !q.query && !marks.length) continue; // an empty column the spreadsheet added
    const at = `column ${i + 1}${q.query && ` "${q.query}"`}`;
    if (!TYPES.includes(q.type)) problems.push(`${at}: "${q.type}" is not a query type`);
    for (const [name, mark] of marks) {
      if (Object.hasOwn(MARKS, mark)) q[MARKS[mark]].push(name);
      else problems.push(`${at}: "${mark}" on "${name}" is neither x nor e`);
    }
    if (!q.query) problems.push(`${at}: no query`);
    else if (queries.some((other) => squash(other.query) === squash(q.query))) problems.push(`${at}: the same query twice`);
    else if (isUsed(q.query)) problems.push(`${at}: an earlier planted case or a query used in the feasibility check`);
    if (!q.mustShow.length) problems.push(`${at}: no must-show name`);
    queries.push(q);
  }
  for (const type of TYPES) {
    const count = queries.filter((q) => q.type === type).length;
    if (count !== PER_TYPE) problems.push(`${count} queries of type "${type}", not ${PER_TYPE}`);
  }
  return { queries, problems };
}

// self-check, on made-up queries
{
  const names = ['a (x, y)', 'b "c"'];
  const rows = blankSheet(names);
  assert.deepEqual(parseCsv(toCsv(rows)), rows);
  rows[1] = rows[1].map((c, i) => (i ? `q${i}` : c));
  rows[2] = rows[2].map((c, i) => (i ? 'X' : c));
  rows[3][1] = 'e';
  const good = readSheet(rows, names, () => false);
  assert.deepEqual(good.problems, []);
  assert.equal(good.queries.length, 30);
  assert.deepEqual(good.queries[0], { type: 'food name', query: 'q1', mustShow: ['a (x, y)'], either: ['b "c"'] });
  const extra = rows.map((r, i) => [...r, ['negaton', 'q31', 'x', ''][i]]);
  assert.deepEqual(readSheet(extra, names, () => false).problems, ['column 32 "q31": "negaton" is not a query type']);
  rows[1][2] = 'q1';
  rows[1][3] = 'used';
  rows[2][4] = '';
  rows[3][5] = 'ป';
  assert.deepEqual(readSheet(rows, names, (q) => q === 'used').problems, [
    'column 3 "q1": the same query twice',
    'column 4 "used": an earlier planted case or a query used in the feasibility check',
    'column 5 "q4": no must-show name',
    'column 6 "q5": "ป" on "b "c"" is neither x nor e',
  ]);
}

const names = read('names.json');
const [mode] = process.argv.slice(2);
if (!mode) {
  writeFileSync(here('base-queries.csv'), toCsv(blankSheet(names)), { flag: 'wx' });
  console.log(`base-queries.csv: ${names.length} names, ${TYPES.length * PER_TYPE} empty queries`);
} else if (mode === 'check') {
  const used = [...EARLIER, ...read('queries.json').map((q) => q.query)].map(squash);
  const isUsed = (q) => used.includes(squash(q));
  const { queries, problems } = readSheet(parseCsv(text('base-queries.csv')), names, isUsed);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  writeFileSync(here('base-queries.json'), JSON.stringify(queries, null, 1) + '\n');
  console.log(`base-queries.json: ${queries.length} queries`);
} else throw new Error(`Unknown mode "${mode}"`);
