// The labelling sheet for the review answer key. How to label: labelling-guide.md. Run from intent-search:
//   node review-sentiment/sheet.js               writes answer-key.csv, blank (never over an existing one)
//   node review-sentiment/sheet.js check         checks the filled sheet and writes ../seed/answer-key.jsonl
//   node review-sentiment/sheet.js draw          writes key-check.csv, blank: 40 reviews to label again
//   node review-sentiment/sheet.js agree second  compares the filled key-check.csv with the key, writes key-check.json
//   node review-sentiment/sheet.js agree self    the same, when the first person did the relabelling (weaker)
//   node review-sentiment/sheet.js wongnai [seed]  samples 150 Wongnai reviews from wongnai/w_review_train.csv, writes wongnai/sample.json and
//                                                 wongnai/answer-key.csv, blank and without the stars. The wongnai/ folder is gitignored.
// Save as CSV UTF-8: other CSV formats of Excel lose the Thai. Claude drafted the labels of answer-key.csv (copy: answer-key-draft.csv); the 40-review check is labelled with no draft. This script calls no model.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseWongnai, sampleWongnai } from '../src/review-report/wongnai.ts';

const ASPECTS = ['taste', 'delivery_speed', 'packaging', 'price', 'portion', 'order_accuracy'];
const FIELDS = ['overall', ...ASPECTS];
const HEADER = ['review_id', 'stars', 'text', ...FIELDS];
const LABELS = { pos: 'positive', neg: 'negative', neu: 'neutral', mix: 'mixed' };
const CHECK_SIZE = 40;
const WONGNAI_DEFAULT_SEED = 28;
const CHECKED_BY = {
  second: 'a second person',
  self: 'the same person again: the weaker self-consistency check',
};

const here = (f) => new URL(f, import.meta.url);
const text = (f) => readFileSync(here(f), 'utf8');
const jsonl = (f) => text(f).trim().split('\n').map((line) => JSON.parse(line));

const cell = (s) => (/[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
const toCsv = (rows) => '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'; // the BOM makes Excel read Thai

function parseCsv(csv) {
  const rows = [[]];
  for (const [, quoted, plain, end] of csv.replace(/^﻿/, '').matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1).push(quoted?.replaceAll('""', '"') ?? plain);
    if (end !== ',') rows.push([]);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

// `stars` false leaves the stars column out, so that the person labelling does not see them.
const blankSheet = (reviews, stars = true) => [
  stars ? HEADER : HEADER.filter((h) => h !== 'stars'),
  ...reviews.map((r) => [r.id, ...(stars ? [String(r.stars)] : []), r.text, ...FIELDS.map(() => '')]),
];

// -> { labels: [{ review_id, overall, ...aspects }] in the order of `reviews`, problems: [string] }
function readSheet(rows, reviews) {
  const [header = [], ...filled] = rows;
  if (header.slice(0, HEADER.length).join() !== HEADER.join()) return { labels: [], problems: [`the first row must be ${HEADER.join()}`] };
  const problems = [];
  const found = new Map();
  for (const [id, , words, ...marks] of filled) {
    const review = reviews.find((r) => r.id === id);
    if (!review) {
      problems.push(`"${id}" is not a review of this sheet`);
      continue;
    }
    if (found.has(id)) problems.push(`${id}: in the sheet twice`);
    if (words !== review.text) problems.push(`${id}: the text changed (was it saved as CSV UTF-8?)`);
    const row = { review_id: id };
    FIELDS.forEach((field, i) => {
      const mark = marks[i]?.trim().toLowerCase() ?? '';
      const label = Object.entries(LABELS).find((pair) => pair.includes(mark))?.[1];
      if (label) row[field] = label;
      else if (mark) problems.push(`${id} ${field}: "${mark}" is not pos, neg, neu or mix`);
      else if (field === 'overall') problems.push(`${id}: no overall label`);
      else row[field] = 'not_mentioned';
    });
    found.set(id, row);
  }
  for (const { id } of reviews) if (!found.has(id)) problems.push(`${id}: not in the sheet`);
  return { labels: reviews.flatMap((r) => found.get(r.id) ?? []), problems };
}

const tally = (values) => values.reduce((n, v) => ({ ...n, [v]: (n[v] ?? 0) + 1 }), {});

// 40 key rows holding every overall class and every case type, in an order unrelated to their ids. Same key, same 40.
function draw(key) {
  const rank = (r) => createHash('sha256').update(r.review_id).digest('hex');
  const order = key.toSorted((a, b) => rank(a).localeCompare(rank(b)));
  const picked = new Set();
  for (const field of ['overall', 'case_type']) {
    for (const value of new Set(order.map((r) => r[field]))) {
      if (![...picked].some((r) => r[field] === value)) picked.add(order.find((r) => r[field] === value));
    }
  }
  for (const r of order) if (picked.size < CHECK_SIZE) picked.add(r);
  return order.filter((r) => picked.has(r));
}

// Raw agreement and Cohen's kappa per field. `first` and `second` list the same reviews in the same order.
function agreement(first, second) {
  const n = first.length;
  return Object.fromEntries(FIELDS.map((field) => {
    const same = first.filter((r, i) => r[field] === second[i][field]).length;
    const a = tally(first.map((r) => r[field]));
    const b = tally(second.map((r) => r[field]));
    const chance = Object.keys(a).reduce((sum, label) => sum + a[label] * (b[label] ?? 0), 0) / n ** 2;
    const kappa = chance === 1 ? null : (same / n - chance) / (1 - chance); // undefined when both used one label only
    return [field, { same, of: n, raw: same / n, kappa, key: a, check: b }];
  }));
}

// self-check, on made-up reviews
{
  const reviews = [{ id: 'a', stars: 5, text: 'ดี, "มาก"' }, { id: 'b', stars: 1, text: 'แย่' }];
  const rows = blankSheet(reviews);
  assert.deepEqual(parseCsv(toCsv(rows)), rows);
  assert.deepEqual(blankSheet(reviews, false)[1], ['a', 'ดี, "มาก"', ...FIELDS.map(() => '')]);
  assert(!blankSheet(reviews, false)[0].includes('stars'));
  rows[1].splice(3, 3, 'POS', 'mixed', 'neu');
  rows[2][3] = 'neg';
  const good = readSheet(rows, reviews);
  assert.deepEqual(good.problems, []);
  assert.deepEqual(good.labels[0], {
    review_id: 'a', overall: 'positive', taste: 'mixed', delivery_speed: 'neutral',
    packaging: 'not_mentioned', price: 'not_mentioned', portion: 'not_mentioned', order_accuracy: 'not_mentioned',
  });
  rows[1][2] = '??';
  rows[2].splice(3, 2, '', 'bad');
  assert.deepEqual(readSheet(rows, reviews).problems, [
    'a: the text changed (was it saved as CSV UTF-8?)',
    'b: no overall label',
    'b taste: "bad" is not pos, neg, neu or mix',
  ]);

  const key = Array.from({ length: 100 }, (_, i) => ({ review_id: `r${i}`, overall: i === 7 ? 'mixed' : 'positive', case_type: i === 93 ? 'sarcasm' : 'none' }));
  const drawn = draw(key);
  assert.equal(new Set(drawn).size, CHECK_SIZE);
  assert(drawn.includes(key[7]) && drawn.includes(key[93]));

  const labels = (...overall) => overall.map((o) => Object.fromEntries(FIELDS.map((f) => [f, o])));
  const half = agreement(labels('x', 'x', 'y', 'y'), labels('x', 'y', 'y', 'y')).overall;
  assert.deepEqual([half.same, half.raw, half.kappa], [3, 0.75, 0.5]);
}

const reviews = jsonl('../seed/reviews.jsonl');
const writeBlank = (file, rows, stars) => {
  writeFileSync(here(file), toCsv(blankSheet(rows, stars)), { flag: 'wx' });
  console.log(`${file}: ${rows.length} reviews to label`);
};
const readFilled = (rows, asked) => {
  const { labels, problems } = readSheet(rows, asked);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  return labels;
};

const [mode, arg] = process.argv.slice(2);
if (!mode) {
  writeBlank('answer-key.csv', reviews);
} else if (mode === 'check') {
  const cases = JSON.parse(text('planted-cases.json'));
  const key = readFilled(parseCsv(text('answer-key.csv')), reviews).map((r) => ({ ...r, case_type: cases[r.review_id] }));
  writeFileSync(here('../seed/answer-key.jsonl'), key.map((r) => JSON.stringify(r)).join('\n') + '\n');
  console.log(`seed/answer-key.jsonl: ${key.length} rows`);
  for (const field of FIELDS) console.log(field, tally(key.map((r) => r[field])));
  for (const aspect of ASPECTS) {
    const n = tally(key.map((r) => r[aspect]));
    const mentioned = key.length - (n.not_mentioned ?? 0);
    if (mentioned < 30 || !(n.positive >= 10) || !(n.negative >= 10)) {
      console.warn(`WARNING ${aspect}: needs 30 mentions with 10 positive and 10 negative`);
    }
  }
} else if (mode === 'draw') {
  const drawn = draw(jsonl('../seed/answer-key.jsonl'));
  writeBlank('key-check.csv', drawn.map((k) => reviews.find((r) => r.id === k.review_id)));
} else if (mode === 'wongnai') {
  // wx: a sample that exists is never replaced, because labels may already be written against it.
  const seed = Number(arg ?? WONGNAI_DEFAULT_SEED);
  if (!Number.isInteger(seed)) throw new Error(`The Wongnai seed must be a whole number, got "${arg}"`);
  const sample = sampleWongnai(parseWongnai(text('wongnai/w_review_train.csv')), seed);
  mkdirSync(here('wongnai/'), { recursive: true });
  writeFileSync(here('wongnai/sample.json'), JSON.stringify({ seed, reviews: sample }) + '\n', { flag: 'wx' });
  writeBlank('wongnai/answer-key.csv', sample, false);
} else if (mode === 'agree' && Object.hasOwn(CHECKED_BY, arg)) {
  const rows = parseCsv(text('key-check.csv'));
  const inSheet = new Set(rows.map((r) => r[0]));
  // In the sheet's order, so that a key corrected after the draw does not change which reviews are compared.
  const asked = [...inSheet].flatMap((id) => reviews.find((r) => r.id === id) ?? []);
  assert.equal(asked.length, CHECK_SIZE, `key-check.csv must hold ${CHECK_SIZE} reviews`);
  const second = readFilled(rows, asked);
  const key = jsonl('../seed/answer-key.jsonl');
  const first = asked.map((r) => key.find((k) => k.review_id === r.id));
  const result = { checked_by: CHECKED_BY[arg], review_ids: asked.map((r) => r.id), fields: agreement(first, second) };
  writeFileSync(here('key-check.json'), JSON.stringify(result, null, 1) + '\n');
  console.log(`key-check.json: checked by ${result.checked_by}`);
  for (const [field, f] of Object.entries(result.fields)) console.log(`${field}: ${f.same}/${f.of} agree, kappa ${f.kappa?.toFixed(2) ?? 'undefined'}`);
} else throw new Error('Use: sheet.js [check | draw | agree second | agree self | wongnai [seed]]');
