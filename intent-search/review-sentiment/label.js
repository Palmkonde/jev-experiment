// A labeller labels every review, the whole set 3 times: run 1 to one file, runs 2 and 3 to another for the
// report page. Any failed call stops the job and saves nothing. Run from intent-search, after a review's text or
// the pinned model changes:
//   node review-sentiment/label.js [jev|systemone|typhoon|typhoon-30b|typhoon-combined|typhoon-30b-combined|wangchanberta|d1-2b]   (jev is the default; savedFiles() says where each one saves)
// jev needs TYPESAFE_API_KEY in intent-search/.env, and its files also hold each run's macro-F1.
// systemone needs `ollama serve` and, once: ollama pull hf.co/iapp/OpenThai-SystemOne-Ollama:Q8_0
//   ollama create openthai-systemone:0.8b-q8_0 -f review-sentiment/systemone.Modelfile
// Its build was tested on Ollama 0.35.1; 0.40.22 rejected it.
// typhoon needs its model file, once (the job checks its hash), and llama-server on the PATH; the job starts and stops it:
//   curl -L --create-dirs -o ~/.cache/typhoon/typhoon2.5-qwen3-4b-q4_k_m.gguf https://huggingface.co/typhoon-ai/typhoon2.5-qwen3-4b-gguf/resolve/386874d02430a544367cb0878687f8983751bbd2/typhoon2.5-qwen3-4b-q4_k_m.gguf
//   nix shell nixpkgs#llama-cpp -c node review-sentiment/label.js typhoon
// typhoon-30b needs TYPHOON, a Typhoon API key, in intent-search/.env. It sends the review texts to that API. A reply that is not an
//   allowed answer is saved as invalid, and the run goes on.
// typhoon-combined and typhoon-30b-combined are the same two models, set up the same way, with all 7 questions in one prompt.
// wangchanberta needs its server: see wangchanberta/server.py. It gives the overall polarity only.
// d1-2b needs LOCAL_DECITION_API_URL and LOCAL_DECITION_API_KEY in intent-search/.env: LiquidAI/d1-2B on a company server. It sends the review texts there.
// Only Jev's runs are scored here: the others' wait until the label-set rule is picked (#25).
import { readFileSync } from 'node:fs';
import { parseJsonl, writeWhole } from '../src/review-report/files.ts';
import { chooseLabeller, labelJob, savedFiles } from '../src/review-report/labeller.ts';

const root = (f) => new URL(`../${f}`, import.meta.url);
const jsonl = (f) => parseJsonl(readFileSync(root(f), 'utf8'));

const name = process.argv[2] ?? 'jev';
const jev = name === 'jev';
const keyName = { jev: 'TYPESAFE_API_KEY', 'typhoon-30b': 'TYPHOON', 'typhoon-30b-combined': 'TYPHOON', 'd1-2b': 'LOCAL_DECITION_API_KEY' }[name];
if (keyName) process.loadEnvFile(root('.env'));
const labeller = chooseLabeller(name, process.env[keyName]);
// Only Jev is scored here: with no answer key, the job computes no score to print or save.
const key = jev ? jsonl('seed/answer-key.jsonl') : null;
const { labelsFile, runsFile } = await labelJob(jsonl('seed/reviews.jsonl'), key, labeller, (run) => console.log(`run ${run}…`));

const paths = savedFiles(name);
writeWhole([[paths.labels, labelsFile], [paths.runs, runsFile]].map(([f, body]) => [root(f), JSON.stringify(body, null, 1) + '\n']));

console.log(`${labelsFile.labels.length} reviews, ${labelsFile.underCut.length} fields under the cut of ${labelsFile.cut}`);
if (labelsFile.loadMs) console.log(`load ${(labelsFile.loadMs / 1000).toFixed(2)} s, ${(labelsFile.memoryBytes / 1e9).toFixed(2)} GB, ${labelsFile.quantization}`);
for (const { run, medianMsPerReview, macroF1, invalid } of runsFile.runs) {
  console.log(`run ${run}: median ${Math.round(medianMsPerReview)} ms a review, ${invalid.length} invalid replies`);
  if (macroF1) console.log(`run ${run} macro-F1:`, Object.entries(macroF1).map(([field, f1]) => `${field} ${f1.toFixed(3)}`).join(', '));
}
