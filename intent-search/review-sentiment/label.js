// Jev labels every review, the whole set 3 times. Run 1 goes to seed/review-labels.json, which the page loads;
// runs 2 and 3, and every run's macro-F1, to label-runs.json for the report page. Any failed call stops the job
// and saves nothing. Run from intent-search, after a review's text or the pinned model changes:
//   node review-sentiment/label.js
// Needs TYPESAFE_API_KEY in intent-search/.env.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { labelJob } from '../src/review-report/labeller.ts';

const here = (f) => new URL(f, import.meta.url);
const jsonl = (f) => readFileSync(here(f), 'utf8').trim().split('\n').map((line) => JSON.parse(line));

process.loadEnvFile(here('../.env'));
const { labelsFile, runsFile } = await labelJob(jsonl('../seed/reviews.jsonl'), jsonl('../seed/answer-key.jsonl'), process.env.TYPESAFE_API_KEY, (run) =>
  console.log(`run ${run}…`),
);

// Both written aside first and then renamed: an interrupt must not leave half a file.
const files = [['../seed/review-labels.json', labelsFile], ['label-runs.json', runsFile]];
for (const [f, body] of files) writeFileSync(here(`${f}.tmp`), JSON.stringify(body, null, 1) + '\n');
for (const [f] of files) renameSync(here(`${f}.tmp`), here(f));

console.log(`${labelsFile.labels.length} reviews, ${labelsFile.underCut.length} fields under the cut of ${labelsFile.cut}`);
for (const { run, macroF1 } of runsFile.runs) {
  console.log(`run ${run} macro-F1:`, Object.entries(macroF1).map(([field, f1]) => `${field} ${f1.toFixed(3)}`).join(', '));
}
