// Derives each restaurant's Main points from the answer key and freezes them in main-points.json.
// Run from intent-search, before any summary exists:
//   node review-sentiment/main-points.js
import { existsSync, readFileSync } from 'node:fs';
import { parseJsonl, writeWhole } from '../src/review-report/files.ts';
import { mainPointsFile } from '../src/review-report/mainPoints.ts';

const here = (f) => new URL(f, import.meta.url);
const jsonl = (f) => parseJsonl(readFileSync(here(f), 'utf8'));
const out = here('main-points.json');
const body = JSON.stringify(mainPointsFile(jsonl('../seed/reviews.jsonl'), jsonl('../seed/answer-key.jsonl')), null, 1) + '\n';

if (existsSync(out) && readFileSync(out, 'utf8') !== body) {
  throw new Error('main-points.json is frozen and would change. Delete it by hand only if no summary has been scored, then re-run.');
}
writeWhole([[out, body]]);
console.log('main-points.json written');
