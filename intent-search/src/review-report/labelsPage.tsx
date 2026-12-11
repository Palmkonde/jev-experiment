// The labeller check at /review-sentiment/labels: the baseline scored against the answer key. Saved files only: no API call, no model.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import wordList from '../../review-sentiment/word-list-labels.json';
import { majorityLabels, starsLabels } from './floors.ts';
import { ASPECTS, NOT_MENTIONED, score, type Labels, type Method } from './scoring.ts';

type Review = { id: string; stars: number; text: string };
type Table = ReturnType<typeof score>['tables'][number];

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

const jsonl = <T,>(file: string): T[] => readFileSync(resolve(/*turbopackIgnore: true*/ process.cwd(), file), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
const named = (field: string) => (field === 'pooled' ? 'All six aspects pooled' : (field[0]!.toUpperCase() + field.slice(1)).replaceAll('_', ' '));
const two = (v: number) => v.toFixed(2);
const macro = (m: Table['methods'][number]) => `${two(m.macroF1)} (${two(m.low)} to ${two(m.high)})`;

export function LabelsPage() {
  // Read here, not at import: bad saved data must not take the search page down with it.
  const key = jsonl<Labels>('seed/answer-key.jsonl');
  const reviews = jsonl<Review>('seed/reviews.jsonl');
  const floors: Method[] = [
    { name: 'Majority class', labels: majorityLabels(key) },
    { name: 'Stars only', labels: starsLabels(reviews) },
    { name: 'Word list', labels: wordList },
  ];
  const { tables } = score(key, floors);
  const aspectTables = tables.filter((t) => t.field !== 'overall');

  return (
    <main lang="en">
      <header>
        <h1>Labeller check: the baseline</h1>
        <p>
          How far three simple methods get on {key.length} invented reviews. A labeller has to beat the strongest of them. No labeller is scored on this
          page yet.
        </p>
        <p>
          A labeller beats the baseline only when the 95% interval of its macro-F1 minus the strongest method’s is above zero, and it is not clearly worse
          than that method at finding any one polarity.
        </p>
        <p>
          <strong>Every score here means “agrees with this person”.</strong> Claude drafted the answer key and one person corrected it, so that person may
          lean toward the draft. <strong>The key is unchecked:</strong> the planned 40-review check was never done, so there is no agreement or kappa
          number for it.
        </p>
      </header>

      <h2>The three methods</h2>
      <ul>
        <li><strong>Majority class:</strong> always the key’s most common label of each field. For an aspect that label can be “not mentioned”.</li>
        <li><strong>Stars only:</strong> 1 to 2 stars negative, 3 neutral, 4 to 5 positive. Overall polarity only.</li>
        <li>
          <strong>Word list:</strong> Thai polarity and aspect words with negation rules, frozen before it was first scored. It has no sarcasm handling and
          its failures are not fixed. Claude wrote it from the labelling guide, but had seen the first 19 reviews with their key labels, so its score may be
          a little high.
        </li>
      </ul>

      <h2>Macro-F1</h2>
      <p>
        The plain mean of the F1 of each polarity, from 0 to 1, with a 95% bootstrap interval (2,000 re-draws of the reviews, seed 1). An aspect’s polarity
        is scored only where the key says the aspect is mentioned, and a method that misses the mention counts as wrong there. “Strongest” marks the floor a
        labeller is compared with in that row.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Table', 'Labels scored', ...floors.map((f) => f.name)]} />
          <tbody>
            {tables.map((t) => (
              <tr key={t.field}>
                <th scope="row">{named(t.field)}</th>
                <td>{t.cells}</td>
                {floors.map(({ name }) => {
                  const m = t.methods.find((x) => x.name === name);
                  return <td key={name}>{!m ? '–' : name === t.strongestFloor ? <strong>{macro(m)} · strongest</strong> : macro(m)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>– : stars only labels no aspects.</p>

      <h2>Each polarity</h2>
      <p>F1, then how many the method got right out of how many times it said that polarity. “In the key” is how many there were to find.</p>
      {tables.map((t) => <ClassTable key={t.field} {...t} />)}

      <h2>Is the aspect mentioned?</h2>
      <p>Scored apart from the polarity: F1 of saying that a review speaks about the aspect at all.</p>
      <div className="scores">
        <table>
          <Head columns={['Aspect', 'In the key', ...aspectTables[0]!.methods.map((m) => m.name)]} />
          <tbody>
            {aspectTables.map((t) => (
              <tr key={t.field}>
                <th scope="row">{named(t.field)}</th>
                <td>{t.cells}</td>
                {t.methods.map(({ name, mention }) => (
                  <td key={name}>{two(mention!.f1)} · {mention!.tp} right of {mention!.predicted} said</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Planted cases, one by one</h2>
      <p>
        Reviews written to be hard on purpose. Each cell shows the overall polarity, then every aspect that the key or the method says is mentioned. ✓
        agrees with the key, ✗ does not.
      </p>
      {Object.entries(CASES).map(([type, title]) => (
        <Planted key={type} title={title} cases={key.filter((r) => r.case_type === type)} reviews={reviews} methods={floors} />
      ))}
    </main>
  );
}

const Head = ({ columns }: { columns: string[] }) => (
  <thead>
    <tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
  </thead>
);

function ClassTable({ field, methods }: Table) {
  const classes = methods[0]!.classes;
  return (
    <>
      <h3>{field === 'overall' ? 'Overall polarity' : named(field)}</h3>
      <div className="scores">
        <table>
          <Head columns={['Polarity', 'In the key', ...methods.map((m) => m.name)]} />
          <tbody>
            {classes.map(({ label, support }, i) => (
              <tr key={label}>
                <th scope="row">{named(label)}</th>
                <td>{support}{support < SMALL_CLASS && ` · fewer than ${SMALL_CLASS}, read with care`}</td>
                {methods.map(({ name, classes: of }) => <td key={name}>{two(of[i]!.f1)} · {of[i]!.tp} of {of[i]!.predicted}</td>)}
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
            {cases.map((truth) => {
              const review = reviews.find((r) => r.id === truth.review_id)!;
              return (
                <tr key={review.id}>
                  <th scope="row">
                    {review.id} · {review.stars} ★<br />
                    <span lang="th">{review.text}</span>
                  </th>
                  <td>
                    {truth.overall}
                    {ASPECTS.filter((a) => truth[a] !== NOT_MENTIONED).map((a) => <div key={a}>{named(a)}: {truth[a]}</div>)}
                  </td>
                  {answers.map(({ name, byId }) => {
                    const said = byId.get(review.id)!;
                    const mark = (field: string) => (said[field] === truth[field] ? '✓' : '✗');
                    return (
                      <td key={name}>
                        {mark('overall')} {said.overall}
                        {ASPECTS.filter((a) => said[a] !== undefined && (said[a] !== NOT_MENTIONED || truth[a] !== NOT_MENTIONED)).map((a) => (
                          <div key={a}>{mark(a)} {named(a)}: {said[a] === NOT_MENTIONED ? 'not mentioned' : said[a]}</div>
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
