// Runs the baseline's word list over the seed reviews and saves its labels for the labels report page
// (/review-sentiment/labels). The other two floors need no tokenizer: the page works them out itself.
// Run from intent-search, after a review's text or word-list.json changes:
//   node review-sentiment/baseline.js
import { readFileSync, writeFileSync } from 'node:fs';
import { parseJsonl } from '../src/review-report/files.ts';
import { wordListFloor } from '../src/review-report/floors.ts';
import { startTokenizerServer } from '../src/server/tokenizerServer.ts';

const here = (f) => new URL(f, import.meta.url);
const text = (f) => readFileSync(here(f), 'utf8');
const reviews = parseJsonl(text('../seed/reviews.jsonl'));

const tokenizer = await startTokenizerServer(process.env.TOKENIZER_PORT);
try {
  const labels = await wordListFloor(reviews, tokenizer.url, JSON.parse(text('word-list.json')));
  writeFileSync(here('word-list-labels.json'), '[\n' + labels.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
  console.log(`word-list-labels.json: ${labels.length} reviews`);
} finally {
  await tokenizer.stop();
}
