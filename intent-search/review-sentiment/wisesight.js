// The sanity check on public data: downloads wisesight's test split, runs the word list and Jev on it, and saves
// the labels (no texts) to wisesight.json for the labels report page. One Jev call per message, about 2,600.
// Any message that keeps failing stops the job and saves nothing. Run from intent-search:
//   node review-sentiment/wisesight.js
// Needs TYPESAFE_API_KEY in intent-search/.env.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { wisesightJob } from '../src/review-report/wisesight.ts';
import { startTokenizerServer } from '../src/server/tokenizerServer.ts';

const here = (f) => new URL(f, import.meta.url);

process.loadEnvFile(here('../.env'));
const tokenizer = await startTokenizerServer(process.env.TOKENIZER_PORT);
try {
  const saved = await wisesightJob(process.env.TYPESAFE_API_KEY, tokenizer.url, JSON.parse(readFileSync(here('word-list.json'), 'utf8')), {
    onProgress: (done, of) => done % 250 === 0 && console.log(`Jev ${done} of ${of}`),
  });
  writeFileSync(here('wisesight.json.tmp'), JSON.stringify(saved) + '\n');
  renameSync(here('wisesight.json.tmp'), here('wisesight.json'));
  console.log(`wisesight.json: ${saved.rows} rows, ${saved.dropped} questions dropped`);
} finally {
  await tokenizer.stop();
}
