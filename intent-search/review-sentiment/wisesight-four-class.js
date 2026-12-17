// Setup check for WangchanBERTa (#29): all of wisesight's test split with the checkpoint's own four classes,
// to set beside its card (macro-F1 0.645, accuracy 73.9%). Prints only. Run from intent-search, with its server
// up (see wangchanberta/server.py):
//   node review-sentiment/wisesight-four-class.js
// Printed on 2026-12-17: 2671 messages, macro-F1 0.6417, accuracy 0.7398, F1 pos 0.540, neu 0.787, neg 0.784, q 0.455.
const ROWS = 'https://datasets-server.huggingface.co/rows?dataset=pythainlp/wisesight_sentiment&config=wisesight_sentiment&split=test';
// The dataset's category numbers in order.
const CLASSES = ['pos', 'neu', 'neg', 'q'];

async function json(url, init) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.json();
}

const rows = [];
for (let total = 1; rows.length < total; ) {
  const page = await json(`${ROWS}&offset=${rows.length}&length=100`);
  if (!page.rows?.length) throw new Error('Hugging Face sent no rows');
  total = page.num_rows_total;
  rows.push(...page.rows.map((r) => r.row));
}

const got = [];
for (const { texts: text } of rows) {
  const { label } = await json('http://127.0.0.1:8766/classify', { method: 'POST', body: JSON.stringify({ text }) });
  got.push(CLASSES.indexOf(label));
}

const right = (c) => rows.filter((r, i) => r.category === c && got[i] === c).length;
const f1 = CLASSES.map((_, c) => (2 * right(c)) / (rows.filter((r) => r.category === c).length + got.filter((g) => g === c).length));
const accuracy = rows.filter((r, i) => r.category === got[i]).length / rows.length;
console.log(`${rows.length} messages, macro-F1 ${(f1.reduce((a, b) => a + b) / f1.length).toFixed(4)}, accuracy ${accuracy.toFixed(4)}`);
console.log(CLASSES.map((name, c) => `F1 ${name} ${f1[c].toFixed(3)}`).join(', '));
