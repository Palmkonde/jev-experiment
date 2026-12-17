// Jev labels every review, the whole set 3 times. Run 1 goes to seed/review-labels.json, which the page loads;
// runs 2 and 3, and every run's macro-F1, to label-runs.json for the report page. Any failed call stops the job
// and saves nothing. Run from intent-search, after a review's text or the pinned model changes:
//   node review-sentiment/label.js [labeller]   (jev, the default, is the only one so far)
// Needs TYPESAFE_API_KEY in intent-search/.env.
import { readFileSync } from 'node:fs';
import { parseJsonl, writeWhole } from '../src/review-report/files.ts';
import { chooseLabeller, labelJob } from '../src/review-report/labeller.ts';

const here = (f) => new URL(f, import.meta.url);
const jsonl = (f) => parseJsonl(readFileSync(here(f), 'utf8'));

process.loadEnvFile(here('../.env'));
const { labelsFile, runsFile } = await labelJob(jsonl('../seed/reviews.jsonl'), jsonl('../seed/answer-key.jsonl'), chooseLabeller(process.argv[2] ?? 'jev', process.env.TYPESAFE_API_KEY), (run) =>
  console.log(`run ${run}…`),
);

const files = [['../seed/review-labels.json', labelsFile], ['label-runs.json', runsFile]];
writeWhole(files.map(([f, body]) => [here(f), JSON.stringify(body, null, 1) + '\n']));

console.log(`${labelsFile.labels.length} reviews, ${labelsFile.underCut.length} fields under the cut of ${labelsFile.cut}`);
for (const { run, macroF1 } of runsFile.runs) {
  console.log(`run ${run} macro-F1:`, Object.entries(macroF1).map(([field, f1]) => `${field} ${f1.toFixed(3)}`).join(', '));
}
