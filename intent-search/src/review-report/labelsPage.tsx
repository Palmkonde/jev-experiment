// The labeller check at /review-sentiment/labels: Jev and the baseline scored against the answer key. Saved files only: no API call, no model.
import wordList from '../../review-sentiment/word-list-labels.json';
import { ASPECTS, NOT_MENTIONED } from '../lib/constants.ts';
import type { Field, HandLabels, Polarity } from '../lib/types.ts';
import { leaderOf, noClearDifferenceIn, pickDefault } from './defaultLabeller.ts';
import { failures, type Cells } from './failures.ts';
import { handLabels, jsonApp, jsonlApp } from './files.ts';
import { majorityLabels, starsLabels } from './floors.ts';
import type { UnderCut } from './labeller.ts';
import { score, type Labels, type Method } from './scoring.ts';
import type { WisesightRun } from './wisesight.ts';

type Review = { id: string; stars: number; text: string };
type Table = ReturnType<typeof score>['tables'][number];
type SavedLabels = { model: string; cut: number; labels: Labels[]; underCut: UnderCut[] };
// Run 1's labels are not here: they are the ones in the labels file.
type Runs = { runs: { run: number; labels?: Labels[]; invalid?: unknown[]; medianMsPerReview?: number }[] };
type Wisesight = { dataset: string; split: string; revision: string; model: string; rows: number; dropped: number; key: Polarity[]; wordList: Polarity[]; jev: Polarity[]; compared?: Record<string, WisesightRun> };
// In the order of the columns.
const WISESIGHT_NAMES = { systemone: 'SystemOne', wangchanberta: 'WangchanBERTa', typhoon: 'Typhoon 2.5 4B' };
// Every labeller compared with Jev on the invented reviews. Those added here did not run on wisesight.
const OTHER_NAMES = {
  ...WISESIGHT_NAMES,
  'typhoon-30b': 'Typhoon 2.5 30B',
  'd1-2b': 'd1-2B',
  'typhoon-combined': 'Typhoon 2.5 4B, combined prompt',
  'typhoon-30b-combined': 'Typhoon 2.5 30B, combined prompt',
};
// What the WangchanBERTa checkpoint's card reports on wisesight, over four classes (question too).
const CARD_MACRO_F1 = 0.645;
// The setup check (#29), as printed by review-sentiment/wisesight-four-class.js on 2026-12-17.
const FOUR_CLASS = { macroF1: 0.642, accuracy: '74.0%', cardAccuracy: '73.9%', questionF1: 0.46 };

const SMALL_CLASS = 10;
const CASES: Record<string, string> = {
  negation: 'Negation',
  sarcasm: 'Sarcasm',
  slang: 'Slang',
  thai_english: 'Thai mixed with English',
  stars_disagree: 'Stars disagree with the text',
  opposite_aspects: 'Aspects with opposite polarities',
  no_opinion: 'No opinion',
};

const displayName = (field: string) => (field === 'pooled' ? 'All six aspects pooled' : (field[0]!.toUpperCase() + field.slice(1)).replaceAll('_', ' '));
const labelText = (label: string) => (label === NOT_MENTIONED ? 'not mentioned' : label);
const twoDecimals = (v: number) => v.toFixed(2);
const macro = (m: Table['methods'][number]) => `${twoDecimals(m.macroF1)} (${twoDecimals(m.low)} to ${twoDecimals(m.high)})`;

export function LabelsPage() {
  // Read here, not at import: bad saved data must not take the search page down with it.
  const key = jsonlApp<Labels>('seed/answer-key.jsonl');
  const reviews = jsonlApp<Review>('seed/reviews.jsonl');
  const floors: Method[] = [
    { name: 'Majority class', labels: majorityLabels(key) },
    { name: 'Stars only', labels: starsLabels(reviews) },
    { name: 'Word list', labels: wordList as Labels[] },
  ];
  const jev = jsonApp<SavedLabels>('seed/review-labels.json');
  const { runs } = jsonApp<Runs>('review-sentiment/label-runs.json');
  const methods = [...floors, { name: 'Jev', labels: jev.labels }];
  const { tables } = score(key, floors, methods.slice(floors.length));
  // Scored now from each run's labels, not read from a saved score, so a corrected key moves this table with the others.
  const { tables: runTables } = score(key, [], runs.map(({ run, labels }) => ({ name: `Run ${run}`, labels: run === 1 ? jev.labels : labels! })));
  // The other labellers' saved runs on these reviews. A missing file throws: the table must not quietly drop a labeller.
  const others: Method[] = Object.entries(OTHER_NAMES).map(([id, name]) => ({ name, labels: jsonApp<SavedLabels>(`review-sentiment/${id}-labels.json`).labels }));
  const compared = [...methods.slice(floors.length), ...others];
  const runsOf = (id: string, name: string, first: Labels[]) => ({
    name,
    runs: [first, ...jsonApp<Runs>(`review-sentiment/${id}-label-runs.json`).runs.flatMap((r) => (r.labels ? [r.labels] : []))],
  });
  const labellers = [
    { name: 'Jev', runs: [jev.labels, ...runs.flatMap((r) => (r.labels ? [r.labels] : []))] },
    ...Object.entries(OTHER_NAMES).map(([id, name]) => runsOf(id, name, others.find((o) => o.name === name)!.labels)),
  ];
  // Run 1's time and cost, from each labeller's labels file. Jev's were measured by a re-run on 2026-12-21 whose labels were not kept.
  type Timed = { medianMsPerReview: number; costPerReview: number };
  const timed = (name: string, { medianMsPerReview, costPerReview }: Timed): Speed => ({ [name]: { medianMs: medianMsPerReview, costPerReview } });
  const speed: Speed = Object.assign(
    timed('Jev', jev as unknown as Timed),
    ...Object.entries(OTHER_NAMES).map(([id, name]) => timed(name, jsonApp<Timed>(`review-sentiment/${id}-labels.json`))),
  );
  for (const id of ['typhoon-30b', 'typhoon-30b-combined'] as const) speed[OTHER_NAMES[id]]!.costNote = 'free API';
  speed[OTHER_NAMES['d1-2b']]!.costNote = 'server cost not included';
  const { runs: runs30b } = jsonApp<Runs>('review-sentiment/typhoon-30b-label-runs.json');
  const promptRuns = (id: keyof typeof OTHER_NAMES) => ({
    labels: others.find((o) => o.name === OTHER_NAMES[id])!.labels,
    runs: jsonApp<Runs>(`review-sentiment/${id}-label-runs.json`).runs.map((r) => ({ medianMsPerReview: r.medianMsPerReview!, invalid: r.invalid?.length ?? 0 })),
  });
  const prompted = [
    { name: OTHER_NAMES.typhoon, seven: promptRuns('typhoon'), combined: promptRuns('typhoon-combined') },
    { name: OTHER_NAMES['typhoon-30b'], seven: promptRuns('typhoon-30b'), combined: promptRuns('typhoon-30b-combined') },
  ];
  const { tables: comparison } = score(key, floors, compared, { jev: 'Jev', labelSet: 'key-only' });
  // A labeller qualifies when it beats the strongest simple method in the overall table, and in the pooled aspects table if it has one.
  const beats = (field: string, name: string) => comparison.find((t) => t.field === field)!.methods.find((m) => m.name === name)?.verdict?.beats;
  const candidates = compared.map(({ name }) => ({
    name,
    qualifies: !!beats('overall', name) && beats('pooled', name) !== false,
    macroF1: macroOf(comparison, 'overall', name)!,
    ...speed[name],
  }));
  const leader = leaderOf(candidates);
  // Close calls are against the leader, so score again with the leader as the one compared against.
  const noClearDifference = noClearDifferenceIn(leader ? score(key, floors, compared, { jev: leader.name, labelSet: 'key-only' }).tables : []);
  const pick = pickDefault(candidates, noClearDifference);
  const ruleProps = {
    names: compared.map((m) => m.name),
    today: score(key, [], compared).tables,
    keyOnly: score(key, [], compared, { labelSet: 'key-only' }).tables,
  };
  const aspectTables = tables.filter((t) => t.field !== 'overall');

  return (
    <main lang="en">
      <header>
        <h1>Labeller check: Jev against the baseline</h1>
        <p>
          Jev gives the restaurant page its review labels. Here it is scored on {key.length} invented reviews, beside the baseline it has to beat: three
          simple methods.
        </p>
        <p>
          <strong>Every score here means “agrees with this person”.</strong> Claude drafted the answer key and one person corrected it, so that person may
          lean toward the draft. <strong>The key is unchecked:</strong> the planned 40-review check was never done, so there is no agreement or kappa
          number for it.
        </p>
        <p>
          <strong>5 labels in 4 reviews of the key were changed after Jev’s results were known.</strong> The same person labelled those fields again on a
          later day, among the fields Jev was unsure about, and kept the later label.
        </p>
      </header>

      <Verdict tables={tables} />
      <p>
        <strong>The scoring was corrected after the first results were seen,</strong> to scikit-learn’s definition of macro-F1 (below). The first results had
        Jev beating the baseline in all 8 tables.
      </p>

      <h2>The four methods</h2>
      <ul>
        <li>
          <strong>Jev:</strong> the labeller, pinned to {jev.model}. It reads the review text only, never the stars, with instructions frozen before it was
          first scored. The scores are of run 1, whose labels the restaurant page shows. Every top label is scored, however unsure Jev was, so the cut does
          not change the test.
        </li>
        <li><strong>Majority class:</strong> always the key’s most common label of each field. For an aspect that label can be “not mentioned”.</li>
        <li><strong>Stars only:</strong> 1 to 2 stars negative, 3 neutral, 4 to 5 positive. Overall polarity only.</li>
        <li>
          <strong>Word list:</strong> Thai polarity and aspect words with negation rules, frozen before it was first scored. It has no sarcasm handling and
          its failures are not fixed. Claude wrote it from the labelling guide, but had seen the first 19 reviews with their key labels, so its score may be
          a little high.
        </li>
      </ul>
      <p>
        The other labellers (OpenThai-SystemOne, Typhoon 2.5 4B, Typhoon 2.5 30B, d1-2B, WangchanBERTa, and both Typhoon models again with one combined
        prompt) are compared with Jev in the table of verdicts below. The sanity check at the end runs them on public data too, except Typhoon 2.5 30B, d1-2B
        and the two with the combined prompt.
      </p>

      <h2>Macro-F1</h2>
      <p>
        The plain mean of the F1 of each polarity, from 0 to 1, with a 95% bootstrap interval (2,000 re-draws of the reviews, seed 1). An aspect’s polarity
        is scored only where the key says the aspect is mentioned, and a method that misses the mention counts as wrong there. “Strongest” marks the simple
        method Jev is compared with in that row.
      </p>
      <p>
        Which polarities are averaged follows scikit-learn: those that the key or the method uses, in the whole set and again in each re-draw. A polarity
        the key does not have counts as 0 for a method that says it, and one that neither has is left out. “Not mentioned” is not a polarity, so it is never
        averaged.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Table', 'Labels scored', ...methods.map((m) => m.name)]} />
          <tbody>
            {tables.map((t) => (
              <tr key={t.field}>
                <th scope="row">{displayName(t.field)}</th>
                <td>{t.cells}</td>
                {methods.map(({ name }) => {
                  const m = t.methods.find((x) => x.name === name);
                  return <td key={name}>{!m ? '–' : name === t.strongestFloor ? <strong>{macro(m)} · strongest</strong> : macro(m)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>– : stars only labels no aspects.</p>

      <LabelSetRules {...ruleProps} />

      <Comparison tables={comparison} speed={speed} />
      <p>
        <strong>Typhoon 2.5 30B is not a like-for-like step up from the 4B.</strong> It got the same prompts, but it is a hosted model behind a free API. Its
        replies were not forced to be one of the allowed answers. Its time includes the network and waiting at the server, so it moves with the load there:{' '}
        {runs30b.map((r) => `${time(r.medianMsPerReview)} in run ${r.run}`).join(', ')}.
        The provider can change the model without notice.
      </p>
      <p>
        <strong>d1-2B is an open-weight typed-decision model</strong> (<code>LiquidAI/d1-2B</code>). It got Jev’s frozen questions as they are, as a 4-bit version,{' '}
        <code>{jsonApp<SavedLabels>('review-sentiment/d1-2b-labels.json').model}</code>, on a company server with an NVIDIA T4. Its time is a response time from the author’s Mac, network included. It ran on
        another day than Jev.
      </p>
      <p>
        A reply that is not one of the allowed answers is invalid and counts as wrong. Invalid replies of Typhoon 2.5 30B with seven prompts, out of{' '}
        {(key.length * (1 + ASPECTS.length)).toLocaleString('en')} in each run: {runs30b.map((r) => `${r.invalid!.length} in run ${r.run}`).join(', ')}.
      </p>

      <PromptComparison answerKey={key} models={prompted} />

      <h2>Default labeller</h2>
      <p>
        <strong>{pick.name ? `${pick.name} is the Default labeller for Thai review sentiment on these reviews.` : 'No Default labeller: none qualifies.'}</strong>{' '}
        {pick.reason}
      </p>
      <p>
        A labeller qualifies only if it is clearly above the strongest simple method in the overall table and in the pooled aspects table, those it has: the
        95% interval of the difference is above 0 and no polarity is clearly worse. Labellers that qualify and show no clear difference from the best one are
        a close call, settled by cost per 1,000 reviews and then median time per review. This rule was fixed after the scores were seen, and Typhoon 2.5 30B, d1-2B and the two
        labellers with the combined prompt were added after the first scores were seen. The reviews are invented
        and the key is ours.
      </p>

      <WhereTheyFail answerKey={key} labellers={labellers} />

      <h2>The 3 runs</h2>
      <p>
        {jev.model} labelled the whole set {runs.length} times. Each run’s macro-F1, and the spread: the highest minus the lowest. Where a polarity has only
        one or two reviews, or a run says one that the key does not have, one changed label moves macro-F1 a lot.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Table', ...runs.map((r) => `Run ${r.run}`), 'Spread']} />
          <tbody>
            {runTables.map(({ field, methods: scored }) => {
              const values = scored.map((m) => m.macroF1);
              return (
                <tr key={field}>
                  <th scope="row">{displayName(field)}</th>
                  {values.map((v, i) => <td key={i}>{twoDecimals(v)}</td>)}
                  <td>{twoDecimals(Math.max(...values) - Math.min(...values))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2>Each polarity</h2>
      <p>
        F1, then how many the method got right out of how many times it said that polarity. “In the key” is how many there were to find. – : neither the key
        nor the method has that polarity, so it is not in the method’s macro-F1.
      </p>
      {tables.map((t) => <ClassTable key={t.field} {...t} />)}

      <h2>Is the aspect mentioned?</h2>
      <p>Scored apart from the polarity: F1 of saying that a review speaks about the aspect at all.</p>
      <div className="scores">
        <table>
          <Head columns={['Aspect', 'In the key', ...aspectTables[0]!.methods.map((m) => m.name)]} />
          <tbody>
            {aspectTables.map((t) => (
              <tr key={t.field}>
                <th scope="row">{displayName(t.field)}</th>
                <td>{t.cells}</td>
                {t.methods.map(({ name, mention }) => (
                  <td key={name}>{twoDecimals(mention!.f1)} · {mention!.tp} right of {mention!.predicted} said</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Planted cases, one by one</h2>
      <p>
        Reviews written to be hard on purpose. “Stars disagree with the text” is hard only for the Stars only method: the others never see the stars. Each
        cell shows the overall polarity, then every aspect that the key or the method says is mentioned. ✓ agrees with the key, ✗ does not.
      </p>
      {Object.entries(CASES).map(([type, title]) => (
        <Planted key={type} title={title} cases={key.filter((r) => r.case_type === type)} reviews={reviews} methods={methods} />
      ))}

      <UnderCutFields cut={jev.cut} underCut={jev.underCut} reviews={reviews} hand={handLabels()} />

      <WisesightCheck saved={jsonApp<Wisesight>('review-sentiment/wisesight.json')} />
    </main>
  );
}

const macroOf = (tables: Table[], field: string, name: string) => tables.find((t) => t.field === field)!.methods.find((m) => m.name === name)?.macroF1;
const scoreOrDash = (v: number | undefined) => (v === undefined ? '–' : twoDecimals(v));

// Each labeller alone under both ways of choosing which polarities are averaged (#35 chose key-only, #38 shows what the other rule would have said).
export function LabelSetRules({ names, today, keyOnly }: { names: string[]; today: Table[]; keyOnly: Table[] }) {
  return (
    <>
      <h2>Which polarities are averaged: each labeller under both rules</h2>
      <p>
        Today’s rule averages the polarities that the key or the labeller uses. Key-only, the one chosen, averages only those the key has: a polarity the key
        has and the labeller never says still counts as 0, but one the labeller says and the key lacks does not. Only macro-F1 is shown, with no verdict. –
        : the labeller gives no polarity for that table.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Table', ...names.flatMap((n) => [`${n}, today’s`, `${n}, key-only`])]} />
          <tbody>
            {today.map(({ field }) => (
              <tr key={field}>
                <th scope="row">{displayName(field)}</th>
                {names.flatMap((n) => [
                  <td key={`${n} today`}>{scoreOrDash(macroOf(today, field, n))}</td>,
                  <td key={`${n} key-only`}>{scoreOrDash(macroOf(keyOnly, field, n))}</td>,
                ])}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// Each labeller's median time and cost per review, measured from one Mac.
export type Speed = Record<string, { medianMs?: number; costPerReview?: number; costNote?: string }>;
const time = (ms?: number) => (ms === undefined ? 'not measured' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);
const per1000 = (cost?: number) => (cost === undefined ? 'not measured' : `$${(cost * 1000).toFixed(2)}`);

// Every other labeller against Jev (#30), scored under key-only with the floors as context, then the summary. `tables` come from score(..., { jev: 'Jev' }).
export function Comparison({ tables, speed }: { tables: Table[]; speed: Speed }) {
  const others = tables[0]!.methods.filter((m) => !m.floor && m.name !== 'Jev');
  const method = (t: Table, name: string) => t.methods.find((m) => m.name === name);
  const threeClass = others.flatMap((m) => (m.threeClass ? [{ name: m.name, ...m.threeClass }] : []));
  const summary = [tables[0]!.methods.find((m) => m.name === 'Jev')!, ...others].map((m) => m.name);
  return (
    <>
      <h2>Each labeller against Jev</h2>
      <p>
        Scored under key-only. Each cell is the labeller’s macro-F1 minus Jev’s, with a 95% paired-bootstrap interval, and what it says: “clearly better” or
        “clearly worse” only where the interval is above or below 0, and “no clear difference” where it includes 0. The strongest simple method is context.
        – : the labeller gives no polarity for that table.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Table', 'Jev', 'Strongest simple method', ...others.map((m) => m.name)]} />
          <tbody>
            {tables.map((t) => {
              const jev = method(t, 'Jev')!;
              const floor = t.methods.find((m) => m.name === t.strongestFloor)!;
              return (
                <tr key={t.field}>
                  <th scope="row">{displayName(t.field)}</th>
                  <td>{twoDecimals(jev.macroF1)}</td>
                  <td>{floor.name} {twoDecimals(floor.macroF1)}</td>
                  {others.map(({ name }) => {
                    const m = method(t, name);
                    const v = m?.vsJev;
                    if (!m || !v) return <td key={name}>–</td>;
                    const worse = v.worseRecall.length ? `; clearly worse at finding ${v.worseRecall.join(' and ')}` : '';
                    return <td key={name}>{twoDecimals(m.macroF1 - jev.macroF1)} ({twoDecimals(v.low)} to {twoDecimals(v.high)}) {v.outcome}{worse}</td>;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {threeClass.map((m) => (
        <p key={m.name}>
          {m.name} cannot say mixed. On the {m.reviews} reviews whose key is not mixed, its overall macro-F1 is {twoDecimals(m.macroF1)}.
        </p>
      ))}

      <h2>Summary</h2>
      <p>
        Quality is macro-F1 under key-only, from run 1; the run-to-run table above shows how far each labeller moves. Time is the median per review of run 1, on one Mac (Apple M2, 16 GB) or through an API. Cost is per 1,000 reviews. Local hardware
        is not counted, so a local model costs $0.00.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Labeller', 'Overall', 'All six aspects pooled', 'Median time per review', 'Cost per 1,000 reviews']} />
          <tbody>
            {summary.map((name) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {(['overall', 'pooled'] as const).map((field) => <td key={field}>{scoreOrDash(macroOf(tables, field, name))}</td>)}
                <td>{time(speed[name]?.medianMs)}</td>
                <td>{per1000(speed[name]?.costPerReview)}{speed[name]?.costNote && ` (${speed[name].costNote})`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

type Prompted = { labels: Labels[]; runs: { medianMsPerReview: number; invalid: number }[] };

// The same model asked two ways (#56): one prompt a question, or all 7 questions in one prompt. Scored under key-only, from run 1.
export function PromptComparison({ answerKey, models }: { answerKey: Labels[]; models: { name: string; seven: Prompted; combined: Prompted }[] }) {
  return (
    <>
      <h2>Seven prompts or one combined prompt</h2>
      <p>
        Both Typhoon models were first asked one question at a time: 7 prompts a review. Here one combined prompt asks for all 7 labels at once. It keeps the
        wording of the frozen questions, says their shared rules once, and wants one JSON object back: the six aspects first, the overall polarity last. Both
        models got the same text. It was written once and frozen before its first scored run.
      </p>
      <p>
        The difference is the combined prompt’s macro-F1 minus the seven prompts’, under key-only, from run 1, with a 95% paired-bootstrap interval. “Clearly”
        is used only where the interval does not include 0.
      </p>
      {models.map(({ name, seven, combined }) => {
        // `jev` names the labeller compared against: here, the seven prompts.
        const { tables } = score(answerKey, [], [{ name: 'seven', labels: seven.labels }, { name: 'combined', labels: combined.labels }], { jev: 'seven', labelSet: 'key-only' });
        return (
          <div className="scores" key={name}>
            <table>
              <Head columns={[name, 'Seven prompts', 'Combined prompt', 'Difference (95% interval)', 'Result']} />
              <tbody>
                {tables.map(({ field, methods: [before, after] }) => {
                  const { low, high, outcome, worseRecall } = after!.vsJev!;
                  return (
                    <tr key={field}>
                      <th scope="row">{displayName(field)}</th>
                      <td>{twoDecimals(before!.macroF1)}</td>
                      <td>{twoDecimals(after!.macroF1)}</td>
                      <td>{twoDecimals(after!.macroF1 - before!.macroF1)} ({twoDecimals(low)} to {twoDecimals(high)})</td>
                      <td>{outcome}{worseRecall.length > 0 && `; clearly worse at finding ${worseRecall.join(' and ')}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
      <p>
        Time and invalid replies, run by run. The 4B is held to the allowed answers by a grammar, so it cannot give an invalid reply. The 30B is not, so its
        replies are checked: a missing key or an answer off the list makes that field invalid, and a reply that is not JSON makes all 7 invalid. The 30B’s
        time also moves with the load on its server.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Labeller', 'Median time per review, each run', 'Invalid replies, each run']} />
          <tbody>
            {models.flatMap(({ name, seven, combined }) =>
              ([['seven prompts', seven], ['combined prompt', combined]] as const).map(([prompt, { runs }]) => (
                <tr key={`${name} ${prompt}`}>
                  <th scope="row">{name}, {prompt}</th>
                  <td>{runs.map((r) => time(r.medianMsPerReview)).join(', ')}</td>
                  <td>{runs.map((r) => r.invalid).join(', ')}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

// A case type the key has no review of has no cell either.
const wrongOf = (c?: Cells) => (c?.cells ? `${c.wrong} of ${c.cells}` : '–');
const spread = (values: number[]) => twoDecimals(Math.max(...values) - Math.min(...values));

// Where each labeller fails (#39): run 1's wrong cells by field and by case type, then each run's macro-F1 under key-only. runs[0] is run 1.
export function WhereTheyFail({ answerKey, labellers }: { answerKey: Labels[]; labellers: { name: string; runs: Labels[][] }[] }) {
  const first = labellers.map(({ name, runs }) => ({ name, ...failures(answerKey, runs[0]!) }));
  const cases: Record<string, string> = { ...CASES, none: 'No planted case' };
  if (new Set(labellers.map((l) => l.runs.length)).size > 1) throw new Error('The labellers have different numbers of runs');
  const scored = labellers.map(({ name, runs }) => {
    const { tables } = score(answerKey, [], runs.map((labels, i) => ({ name: `Run ${i + 1}`, labels })), { labelSet: 'key-only' });
    const byReview = runs.map((labels) => new Map(labels.map((r) => [r.review_id, r])));
    const macroFs = (field: string) => tables.find((t) => t.field === field)!.methods.map((m) => m.macroF1);
    const swings = ASPECTS.filter((a) => macroFs(a).length).map((a) => ({ aspect: a, swing: Math.max(...macroFs(a)) - Math.min(...macroFs(a)) }));
    // The first of equal swings wins.
    const widest = swings.reduce<(typeof swings)[number] | undefined>((w, x) => (!w || x.swing > w.swing ? x : w), undefined);
    const answers = runs[0]!.flatMap(({ review_id }) => {
      const rows = byReview.map((run) => run.get(review_id)!);
      return (['overall', ...ASPECTS] as Field[]).filter((f) => rows[0]![f] !== undefined).map((f) => rows.every((r) => r[f] === rows[0]![f]));
    });
    return { name, overall: macroFs('overall'), widest, changed: `${answers.filter((same) => !same).length} of ${answers.length.toLocaleString('en')}` };
  });
  return (
    <>
      <h2>Where each labeller fails</h2>
      <p>
        These reviews are invented and the key is ours, so this says where a labeller breaks on this set, not how often it fails on real reviews. A cell is
        one field of one review: the overall polarity, or an aspect that the key or the labeller says is mentioned. It is wrong when it differs from the
        key. The totals differ between labellers: one that says an aspect is mentioned where the key says it is not adds cells. Run 1 of each labeller. – : the
        labeller has no cell there.
      </p>
      <h3>By field</h3>
      <div className="scores">
        <table>
          <Head columns={['Field', ...first.map((f) => f.name)]} />
          <tbody>
            {(['overall', ...ASPECTS] as Field[]).map((field) => (
              <tr key={field}>
                <th scope="row">{displayName(field)}</th>
                {first.map((f) => <td key={f.name}>{wrongOf(f.byField[field])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>By case type</h3>
      <p>No labeller sees the stars, so “Stars disagree with the text” should score like ordinary text.</p>
      <div className="scores">
        <table>
          <Head columns={['Case type', ...first.map((f) => f.name)]} />
          <tbody>
            {Object.entries(cases).map(([type, title]) => (
              <tr key={type}>
                <th scope="row">{title}</th>
                {first.map((f) => <td key={f.name}>{wrongOf(f.byCase[type])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Planted cases, overall polarity right</h3>
      <p>Run 1. Aspects are not counted here.</p>
      <div className="scores">
        <table>
          <Head columns={['Case type', ...labellers.map((l) => l.name)]} />
          <tbody>
            {Object.entries(CASES).map(([type, title]) => ({ type, title, planted: answerKey.filter((r) => r.case_type === type) })).filter((c) => c.planted.length).map(({ type, title, planted }) => (
              <tr key={type}>
                <th scope="row">{title}</th>
                {labellers.map(({ name, runs }) => {
                  const right = planted.filter((k) => runs[0]!.find((r) => r.review_id === k.review_id)!.overall === k.overall);
                  return <td key={name}>{right.length} of {planted.length}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Run to run</h3>
      <p>Overall macro-F1 of each run under key-only, the spread (highest minus lowest), the aspect whose macro-F1 moved most between runs, and how many answers were not the same in every run.</p>
      <div className="scores">
        <table>
          <Head columns={['Labeller', ...scored[0]!.overall.map((_, i) => `Run ${i + 1}`), 'Spread', 'Widest aspect spread', 'Answers that changed']} />
          <tbody>
            {scored.map(({ name, overall, widest, changed }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {overall.map((v, i) => <td key={i}>{twoDecimals(v)}</td>)}
                <td>{spread(overall)}</td>
                <td>{widest ? `${displayName(widest.aspect)} ${twoDecimals(widest.swing)}` : '–'}</td>
                <td>{changed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

type UnderCutProps = { cut: number; underCut: UnderCut[]; reviews: { id: string; text: string }[]; hand: HandLabels };

// The fields for a person, each with Jev's label and, once written, the hand label the restaurant page shows in its place.
export function UnderCutFields({ cut, underCut, reviews, hand }: UnderCutProps) {
  const labelled = underCut.filter((u) => hand[u.review_id]?.[u.field]).length;
  return (
    <>
      <h2>Fields Jev was unsure about</h2>
      <p>
        {underCut.length} fields are under the cut of {cut}: the probability of Jev’s top label in run 1 is below it, so a person labels them by hand.{' '}
        {labelled} of {underCut.length} have a hand label. The restaurant page shows a hand label in place of Jev’s. Every score on this page is of Jev’s
        labels alone.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Review', 'Field', 'Jev’s label', 'Probability', 'Hand label']} />
          <tbody>
            {underCut.map(({ review_id, field, label, probability }) => {
              const handLabel = hand[review_id]?.[field];
              return (
                <tr key={`${review_id} ${field}`}>
                  <th scope="row">
                    {review_id}<br />
                    <span lang="th">{reviews.find((r) => r.id === review_id)!.text}</span>
                  </th>
                  <td>{displayName(field)}</td>
                  <td>{labelText(label)}</td>
                  <td>{twoDecimals(probability)}</td>
                  <td>{handLabel ? labelText(handLabel) : 'none yet'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

// Public data with its own labels, overall polarity only. No verdict here: it is not a gate (spec #3, section 4.5).
function WisesightCheck({ saved }: { saved: Wisesight }) {
  const { dataset, split, revision, model, rows, dropped, key, wordList, jev, compared = {} } = saved;
  const labels = (overall: Labels['overall'][]): Labels[] => overall.map((label, i) => ({ review_id: String(i), overall: label }));
  const dataKey = labels(key);
  const floors = [
    { name: 'Majority class', labels: majorityLabels(dataKey) },
    { name: 'Word list', labels: labels(wordList) },
  ];
  const others = Object.entries(WISESIGHT_NAMES).flatMap(([id, name]) => (compared[id]?.labels ? [{ name, labels: labels(compared[id].labels) }] : []));
  const [overall] = score(dataKey, floors, [{ name: 'Jev', labels: labels(jev) }, ...others]).tables;
  const wangchanberta = overall!.methods.find((m) => m.name === WISESIGHT_NAMES.wangchanberta);
  const { timing } = compared.typhoon ?? {};
  return (
    <>
      <h2>Sanity check on public data, not a gate</h2>
      <p>
        The {split} split of <code>{dataset}</code> (revision {revision.slice(0, 7)}): Thai social media messages that other people labelled. Of its {rows}{' '}
        messages, the {dropped} questions are dropped, leaving {key.length}. Every method gets the same three choices: positive, neutral, negative. It
        cannot decide whether Jev beats the baseline.
      </p>
      <p>
        <strong>Its “neutral” is not quite ours:</strong> it includes news and ads, so it may differ from the neutral in the answer key.
      </p>
      <ul>
        <li>Majority class is the most common label of these messages. Stars only cannot run: there are no stars.</li>
        <li>The word list is the same frozen one. Where it says mixed, that counts as neutral.</li>
        <li>
          {model} got the labeller’s overall question with the mixed choice taken out. The rest of the wording is unchanged, so it still calls each message
          a review of a food delivery order and still mentions mixed. One run.
        </li>
        {compared.systemone && <li>SystemOne ({compared.systemone.model}) got the same question. One run.</li>}
        {compared.wangchanberta && <li>WangchanBERTa takes no question. Its question class counts as neutral. It was fine-tuned on wisesight, so this is its home ground. One run.</li>}
        {timing && (
          <li>
            {WISESIGHT_NAMES.typhoon} got the same question. A timing of {timing.messages} messages took {Math.round(timing.seconds)} s, so the full run
            was projected at {Math.round(timing.projectedSeconds / 60)} minutes: {compared.typhoon!.labels ? 'under an hour, so it ran. One run.' : 'an hour or more, so it did not run.'}
          </li>
        )}
      </ul>
      <ClassTable {...overall!} keyColumn="In the data" />
      {wangchanberta && (
        <p>
          WangchanBERTa’s card reports {CARD_MACRO_F1} macro-F1 on wisesight, and it scores {twoDecimals(wangchanberta.macroF1)} here. The card counts
          questions as a fourth class, and here they are dropped. A one-off check over all {rows} messages and four classes gave {FOUR_CLASS.macroF1}{' '}
          macro-F1 and {FOUR_CLASS.accuracy} accuracy (card: {FOUR_CLASS.cardAccuracy}), so the setup matches the card. The gap is the question class,
          its weakest (F1 {FOUR_CLASS.questionF1}), leaving the mean.
        </p>
      )}
    </>
  );
}

// What the rule said about one table (spec #3, section 4.4).
function result({ beats, low, high, worseRecall }: NonNullable<Table['methods'][number]['verdict']>) {
  if (beats) return 'Beats it';
  const recall = worseRecall.length ? `clearly worse at finding ${worseRecall.join(' and ')}` : '';
  const difference = high < 0 ? 'clearly worse' : low <= 0 ? 'no clear difference at this size' : '';
  return `Not beaten: ${[difference, recall].filter(Boolean).join(', ')}`;
}

export function Verdict({ tables }: { tables: Table[] }) {
  const rows = tables.map((t) => {
    const jev = t.methods.find((m) => !m.floor)!;
    return { field: t.field, jev, floor: t.methods.find((m) => m.name === t.strongestFloor)!, verdict: jev.verdict! };
  });
  const lost = rows.filter((r) => !r.verdict.beats);
  return (
    <>
      <h2>Does Jev beat the baseline?</h2>
      <p>
        <strong>
          {lost.length
            ? `Baseline not beaten in ${lost.length} of ${rows.length} tables: ${lost.map((r) => displayName(r.field)).join(', ')}.`
            : `Jev beats the baseline in all ${rows.length} tables.`}
        </strong>
        {lost.length > 0 && ' Jev’s labels still show on the restaurant page, and the labeller is not swapped.'}
      </p>
      <p>
        Jev beats the baseline in a table only when the 95% paired-bootstrap interval of its macro-F1 minus the strongest simple method’s is above zero, and
        it is not clearly worse than that method at finding any one polarity.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Table', 'Jev macro-F1', 'Strongest simple method', 'Difference (95% interval)', 'Result']} />
          <tbody>
            {rows.map(({ field, jev, floor, verdict }) => (
              <tr key={field}>
                <th scope="row">{displayName(field)}</th>
                <td>{macro(jev)}</td>
                <td>{floor.name} {macro(floor)}</td>
                <td>{twoDecimals(jev.macroF1 - floor.macroF1)} ({twoDecimals(verdict.low)} to {twoDecimals(verdict.high)})</td>
                <td><strong>{result(verdict)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

const Head = ({ columns }: { columns: string[] }) => (
  <thead>
    <tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
  </thead>
);

function ClassTable({ field, methods, keyColumn = 'In the key' }: Table & { keyColumn?: string }) {
  const classes = methods[0]!.classes;
  return (
    <>
      <h3>{field === 'overall' ? 'Overall polarity' : displayName(field)}</h3>
      <div className="scores">
        <table>
          <Head columns={['Polarity', keyColumn, ...methods.map((m) => m.name)]} />
          <tbody>
            {classes.map(({ label, support }, i) => (
              <tr key={label}>
                <th scope="row">{displayName(label)}</th>
                <td>{support}{support < SMALL_CLASS && ` · fewer than ${SMALL_CLASS}, read with care`}</td>
                {methods.map(({ name, classes: of }) => {
                  const { f1, tp, predicted } = of[i]!;
                  // Neither the key nor this method has the polarity: it is not in this method's macro-F1.
                  return <td key={name}>{predicted || support ? `${twoDecimals(f1)} · ${tp} of ${predicted}` : '–'}</td>;
                })}
              </tr>
            ))}
            <tr>
              <th scope="row">Macro-F1</th>
              <td>{classes.reduce((sum, c) => sum + c.support, 0)}</td>
              {methods.map((m) => <td key={m.name}><strong>{macro(m)}</strong></td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

function Planted({ title, cases, reviews, methods }: { title: string; cases: Labels[]; reviews: Review[]; methods: Method[] }) {
  const answers = methods.map(({ name, labels }) => ({ name, byId: new Map(labels.map((r) => [r.review_id, r])) }));
  const right = (byId: Map<string, Labels>) => cases.filter((c) => byId.get(c.review_id)!.overall === c.overall).length;
  return (
    <>
      <h3>{title}</h3>
      <p>Overall polarity right: {answers.map((a) => `${a.name} ${right(a.byId)} of ${cases.length}`).join(', ')}.</p>
      <div className="scores">
        <table>
          <Head columns={['Review', 'Key', ...methods.map((m) => m.name)]} />
          <tbody>
            {cases.map((keyRow) => {
              const review = reviews.find((r) => r.id === keyRow.review_id)!;
              return (
                <tr key={review.id}>
                  <th scope="row">
                    {review.id} · {review.stars} ★<br />
                    <span lang="th">{review.text}</span>
                  </th>
                  <td>
                    {keyRow.overall}
                    {ASPECTS.filter((a) => keyRow[a] !== NOT_MENTIONED).map((a) => <div key={a}>{displayName(a)}: {keyRow[a]}</div>)}
                  </td>
                  {answers.map(({ name, byId }) => {
                    const answer = byId.get(review.id)!;
                    const mark = (field: Field) => (answer[field] === keyRow[field] ? '✓' : '✗');
                    return (
                      <td key={name}>
                        {mark('overall')} {answer.overall}
                        {ASPECTS.filter((a) => answer[a] !== undefined && (answer[a] !== NOT_MENTIONED || keyRow[a] !== NOT_MENTIONED)).map((a) => (
                          <div key={a}>{mark(a)} {displayName(a)}: {labelText(answer[a]!)}</div>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
