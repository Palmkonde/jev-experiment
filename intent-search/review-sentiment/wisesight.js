// The sanity check on public data: downloads wisesight's test split, runs a labeller on it, and saves the labels
// (no texts) to wisesight.json for the labels report page. Any message that keeps failing stops the job and saves
// nothing. Run from intent-search:
//   node review-sentiment/wisesight.js [jev|systemone|typhoon|wangchanberta]   (jev is the default)
// jev also runs the word list, one call per message, about 2,600, and needs TYPESAFE_API_KEY in intent-search/.env.
// The others run after it, one message at a time, and save beside it under `compared`. Start them as for label.js.
// typhoon times 200 messages first, and runs the rest only if the full run projects to under an hour.
import { existsSync, readFileSync } from 'node:fs';
import { writeWhole } from '../src/review-report/files.ts';
import { wisesightJob, wisesightLabellerJob } from '../src/review-report/wisesight.ts';
import { startTokenizerServer } from '../src/server/tokenizerServer.ts';

const here = (f) => new URL(f, import.meta.url);
const readJson = (f) => JSON.parse(readFileSync(here(f), 'utf8'));
const write = (saved) => writeWhole([[here('wisesight.json'), JSON.stringify(saved) + '\n']]);
const old = existsSync(here('wisesight.json')) ? readJson('wisesight.json') : undefined;
const name = process.argv[2] ?? 'jev';

if (name === 'jev') {
  process.loadEnvFile(here('../.env'));
  const tokenizer = await startTokenizerServer(process.env.TOKENIZER_PORT);
  try {
    const saved = await wisesightJob(process.env.TYPESAFE_API_KEY, tokenizer.url, readJson('word-list.json'), {
      onProgress: (done, of) => done % 250 === 0 && console.log(`Jev ${done} of ${of}`),
    });
    // The other labellers' runs stay while they are still of the same messages.
    write({ ...saved, ...(old?.revision === saved.revision && old.compared && { compared: old.compared }) });
    console.log(`wisesight.json: ${saved.rows} rows, ${saved.dropped} questions dropped`);
  } finally {
    await tokenizer.stop();
  }
} else {
  if (!old) throw new Error('Run Jev first: node review-sentiment/wisesight.js');
  const made = await wisesightLabellerJob(old, name, { timeFirst: name === 'typhoon' ? 200 : 0 });
  write({ ...old, compared: { ...old.compared, [name]: made } });
  if (made.timing) console.log(`${made.timing.messages} messages in ${made.timing.seconds.toFixed(0)} s, full run projected at ${(made.timing.projectedSeconds / 60).toFixed(0)} min`);
  console.log(made.labels ? `wisesight.json: ${made.labels.length} messages labelled by ${name}` : `${name}: full run skipped, only the timing is saved`);
}
