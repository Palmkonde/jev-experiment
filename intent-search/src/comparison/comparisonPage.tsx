// The BGE-M3 vs Jev results at /bge-m3-vs-jev. It reads saved files only: no API call, no model.
import { Fragment, type ReactNode } from 'react';
import baseQueries from '../../bge-m3-vs-jev/base-queries.json';
import d1Base from '../../bge-m3-vs-jev/d1-base.json';
import jevBase from '../../bge-m3-vs-jev/jev-base.json';
import jevGrowth from '../../bge-m3-vs-jev/growth-jev.json';
import combinedGrowth from '../../bge-m3-vs-jev/growth-combined.json';
import d1Growth from '../../bge-m3-vs-jev/growth-d1.json';
import d1CombinedGrowth from '../../bge-m3-vs-jev/growth-d1-combined.json';
import systemoneBase from '../../bge-m3-vs-jev/systemone-base.json';
import systemoneGrowth from '../../bge-m3-vs-jev/growth-systemone.json';
import systemoneCombinedGrowth from '../../bge-m3-vs-jev/growth-systemone-combined.json';
import localGrowth from '../../bge-m3-vs-jev/growth-local.json';
import names from '../../bge-m3-vs-jev/names.json';
import throwawayQueries from '../../bge-m3-vs-jev/queries.json';
import queryVariants from '../../bge-m3-vs-jev/query-variants.json';
import localScores from '../../bge-m3-vs-jev/scores.json';
import tagScores from '../../bge-m3-vs-jev/tag-scores.json';
import tags from '../../bge-m3-vs-jev/tags.json';
import { buildReport, IN_TOP, repeatedRuns, reranked, scoreShifts, verdictOf } from './report.ts';

type Report = ReturnType<typeof build>;
type Measured = Record<'rPrecision' | 'averagePrecision', number> & { range?: Record<'rPrecision' | 'averagePrecision', number[]> };
type Row = { key: string; cells: ReactNode[]; measures: Measured };

const ARMS: Record<string, string> = { bm25: 'BM25', 'bge-m3': 'BGE-M3', jev: 'Jev', combined: 'BGE-M3 + Jev' };
// The combined arm: BGE-M3's top 20 ordered by Jev. arms.py (COMBINED_TOP) times a search with the same 20.
const COMBINED = { first: 'bge-m3', then: 'jev', top: 20 };
// The same with longer shortlists, shown in the shortlist table only.
const LONGER_SHORTLISTS = Object.fromEntries([30, 50, names.length].map((top) => [`combined-${top}`, { ...COMBINED, top }]));
// The typed-decision models added after the first results (#49), shown in their own section only.
const SIMILARITY: Record<string, Record<string, number>> = localScores.scores['bge-m3'];
type SavedCalls = { runs: Record<string, { relatedness: object }[]>; top20Runs: Record<string, { relatedness: object }[]>; top20Reversed: Record<string, { relatedness: object }> };
function addedModel(name: string, arm: string, saved: SavedCalls, growth: typeof d1Growth, combinedGrowth: typeof d1Growth, cost: string) {
  const relatednessOf = (runs: SavedCalls['runs']) =>
    Object.fromEntries(Object.entries(runs).map(([query, calls]) => [query, calls.map((c) => c.relatedness as Record<string, number>)]));
  const runs = relatednessOf(saved.runs);
  // Asked about BGE-M3's top 20 alone.
  const topRuns = relatednessOf(saved.top20Runs);
  const reversed = Object.fromEntries(Object.entries(saved.top20Reversed).map(([query, call]) => [query, call.relatedness as Record<string, number>]));
  const combined = Object.fromEntries(Object.entries(topRuns).map(([query, ofQuery]) => [query, ofQuery.map((run) => reranked(SIMILARITY[query]!, run))]));
  return { name, arm, combinedArm: `combined-${arm}`, runs, topRuns, reversed, scores: { [arm]: runs, [`combined-${arm}`]: combined }, growth, combinedGrowth, cost };
}
const D1 = addedModel('d1-2B', 'd1-2b', d1Base, d1Growth, d1CombinedGrowth, '$0 per call, server cost not included');
const SYSTEMONE = addedModel('OpenThai-SystemOne', 'systemone', systemoneBase, systemoneGrowth, systemoneCombinedGrowth, '$0 per call, Mac not included');
// Its query variants ran once, and a report needs as many runs on every query: so run 1 of each. baseReport has all 3 base runs.
const SYSTEMONE_RUN_1 = Object.fromEntries(
  Object.entries(SYSTEMONE.scores).map(([arm, byQuery]) => [arm, Object.fromEntries(Object.entries(byQuery).map(([query, runs]) => [query, runs[0]!]))]),
);
const ADDED_MODELS = [D1, SYSTEMONE];
const ADDED: Record<string, string> = Object.fromEntries(ADDED_MODELS.flatMap((m) => [[m.arm, m.name], [m.combinedArm, `BGE-M3 + ${m.name}`]]));
const ADDED_COMPARE = ADDED_MODELS.flatMap((m): [string, string][] => [[m.arm, 'jev'], [m.combinedArm, 'jev'], [m.combinedArm, 'combined']]);
const armName = (arm: string) => ADDED[arm] ?? ARMS[arm];
// Every arm of the per-query lists: the first arms, then the added ones.
const listedArms = <T extends object>(arms: Record<string, T>) => [...mainArms(arms), ...Object.keys(ADDED).map((arm) => [arm, arms[arm]!] as const)];
const mainArms = <T,>(arms: Record<string, T>) => Object.entries(arms).filter(([arm]) => !(arm in LONGER_SHORTLISTS) && !(arm in ADDED));
const TAG_METHODS: Record<string, string> = { jev: 'Jev (tag probability)', 'bge-m3': 'BGE-M3 (cosine)', contains: 'The name contains the tag word (floor)' };
const MEASURES = { rPrecision: 'R-precision', averagePrecision: 'Average precision' };
type Measure = keyof typeof MEASURES;
const MEASURE_KEYS = Object.keys(MEASURES) as Measure[];
// USD per million input tokens; output tokens are free (https://docs.typesafe.ai/models.md).
const JEV_PRICE = 0.042;
const REFERENCE_MS = 1000;
// Written down before any arm ran on the base queries: a reference, not a pass mark.
const REFERENCE_DIFFERENCE = -0.05;
const COMPARE: [string, string][] = [['jev', 'bge-m3'], ['bge-m3', 'bm25'], ['jev', 'bm25'], ['combined', 'bm25']];
const KINDS: Record<string, string> = { typo: 'Typo', english: 'English', romanized: 'Romanized Thai', chatty: 'Long chatty sentence' };
const MARKS: Record<string, string> = { mustShow: '✓ must show', mustHide: '✕ must hide', either: '~ either' };
// The base queries Claude suggested and the person picked (the spec's further notes).
const SUGGESTED = [
  'ซีฟู้ด',
  'อ่านหนังสือสอบอยู่ดึกๆ', 'เพื่อนมาบ้านหลายคน', 'เพิ่งออกกำลังกายเสร็จ', 'ดูบอลกับเพื่อน',
  'ไม่กินเนื้อ', 'แพ้อาหารทะเล', 'เบื่อข้าวแล้ว ขออย่างอื่น', 'อยากดื่มอะไรเย็นๆ แต่ไม่เอากาแฟ', 'ช่วงนี้งดน้ำตาล',
];

const count = (n: number) => n.toLocaleString('en-US');
const time = (ms: number | null) => (ms === null ? '–' : ms < 10 ? `${ms.toFixed(1)} ms` : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);
const bytes = (b: number) => (b < 1e9 ? `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0)} MB` : `${(b / 1e9).toFixed(2)} GB`);
const usd = (v: number | null) => (v === null ? '–' : v === 0 ? '$0' : `$${v.toFixed(v < 1 ? 3 : 2)}`);
const twoPlaces = (v: number) => v.toFixed(2);
const signed = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}`;
// The mean, with the lowest and highest run in brackets when there are several.
const measure = (measured: Measured, m: Measure) => `${twoPlaces(measured[m])}${measured.range ? ` (${measured.range[m].map(twoPlaces).join('–')})` : ''}`;
const interval = ({ mean, low, high }: { mean: number; low: number; high: number }) => `${signed(mean)} (${signed(low)} to ${signed(high)})`;
// A pair's score is an order key: say whose score it holds.
const shownScore = (arm: string, score: number) => {
  const second = arm === 'combined' ? 'Jev' : ADDED_MODELS.find((m) => m.combinedArm === arm)?.name.replace('-SystemOne', ''); // short, to fit the column
  if (!second) return score.toFixed(3);
  return score >= IN_TOP ? `${second} ${(score - IN_TOP).toFixed(3)}` : `BGE-M3 ${score.toFixed(3)}`;
};
const failures = (failed: Record<string, number>) =>
  Object.entries(failed).map(([why, n]) => `${why === '429' ? '429 rate limit' : why} × ${n}`).join(', ') || 'none';

// Built here, not at import: bad saved data must not take the search page down with it.
const build = () =>
  buildReport({
    names,
    queries: baseQueries,
    variants: queryVariants,
    scores: { ...localScores.scores, ...D1.scores, ...SYSTEMONE_RUN_1 },
    jev: { pricePerMillionInputTokens: JEV_PRICE, runs: jevBase.runs },
    compare: COMPARE,
    combine: { combined: COMBINED, ...LONGER_SHORTLISTS },
    tags: { tags: tags.tags, kept: tags.kept, scores: { jev: tags.jev, 'bge-m3': tagScores.scores } },
    growth: {
      pricePerMillionInputTokens: JEV_PRICE,
      sizes: localGrowth.sizes.map((size) => ({
        ...size,
        searches: {
          ...size.searches,
          jev: jevGrowth.sizes.find((j) => j.names === size.names)!.searches,
          combined: combinedGrowth.sizes.find((c) => c.names === size.names)!.searches,
        },
      })),
    },
  });

// Every added arm on the base queries, beside the two Jev arms they stand in for, with every run.
const baseReport = () =>
  buildReport({
    names,
    queries: baseQueries,
    scores: { 'bge-m3': SIMILARITY, ...Object.assign({}, ...ADDED_MODELS.map((m) => m.scores)) },
    jev: { pricePerMillionInputTokens: JEV_PRICE, runs: jevBase.runs },
    compare: ADDED_COMPARE,
    combine: { combined: COMBINED },
  });

export function ComparisonPage() {
  const report = build();
  return (
    <main lang="en">
      <header>
        <h1>BGE-M3 vs Jev</h1>
        <p>Search quality on the base queries and their query variants, menu growth and tag suggestion. There is no pass or fail.</p>
      </header>

      <Quality {...report} variants={report.variants!} jev={report.jev!} />
      <Added {...report} />
      <Growth {...report.growth!} />
      <TagSuggestion {...report.tags!} />

      <h2>Limits of this test</h2>
      <ul>
        <li>Jev reads the query and a name together; BGE-M3 reads each on its own.</li>
        <li>Hiding menu items is not tested: the arms only order them.</li>
        <li>The Jev parser's wanted food type and unwanted question, and the goes-with question, are not tested.</li>
        <li>Quality at 1,000 and 10,000 names was not measured: only latency and cost were.</li>
        <li>{report.overallQueries} base queries give wide intervals. A small gap is not settled by this test.</li>
        <li>Each base query has one query variant of each kind: other typos or wordings may do better or worse.</li>
      </ul>
    </main>
  );
}

type QualityProps = Omit<Report, 'variants' | 'jev' | 'tags' | 'growth'> & { variants: NonNullable<Report['variants']>; jev: NonNullable<Report['jev']> };

function Quality({ names: nameCount, overall, overallQueries, types, differences, variants, queries: rows, jev, shortlists }: QualityProps) {
  const negation = types.find((t) => t.type === 'negation')!;
  const armRows = (arms: Record<string, Measured>, before: ReactNode[] = [], key: string | undefined = ''): Row[] =>
    mainArms(arms).map(([arm, measures]) => ({ key: `${key} ${arm}`, cells: [...before, ARMS[arm]], measures }));
  return (
    <>
      <h2>Search quality</h2>
      <p>
        Each arm orders all {nameCount} menu item names, with their tags beside them, for the whole query as typed. {rows.length} base queries, each
        with an answer key written by hand before any arm ran on it, except for the two changes below. Jev ran {jev.runs} times per query and per query variant: its number is the mean across runs, with
        the lowest and highest run in brackets.
      </p>
      <p>
        Claude suggested {SUGGESTED.length} of the base queries and the person picked them: ซีฟู้ด (category); อ่านหนังสือสอบอยู่ดึกๆ,
        เพื่อนมาบ้านหลายคน, เพิ่งออกกำลังกายเสร็จ and ดูบอลกับเพื่อน (situation); and all 5 negation queries. The person wrote the other{' '}
        {rows.length - SUGGESTED.length} queries. The person wrote every answer key, except for the marks Claude suggested for one (below). The query type "category" replaced "vague want" before any arm ran on a base query.
      </p>

      <p>
        <strong>Two answer keys changed after the results were seen.</strong> On เผ็ด, ลาบหมู, ลาบเป็ด, น้ำตกเนื้อ and ส้มตำลาว went from must hide to
        must show. Claude pointed them out, by their เผ็ด tag and the arms' results, and the person said they had likely been missed.
      </p>
      <p>
        On เพิ่งออกกำลังกายเสร็จ, the key had one must-show name, ชาเขียวร้อน, and no either name. The person asked to widen it without fatty food.
        Claude suggested 5 more must-show and 22 either names, and the person accepted them as suggested. Claude judged from the names, not from
        any arm's list, but had seen that all three arms scored about zero on this query. This key is weaker evidence than the others. No other
        key was rechecked in either way.
      </p>

      <p>
        <strong>BGE-M3 + Jev:</strong> BGE-M3 picks a shortlist of {COMBINED.top} names, then Jev's relatedness orders them, and the other names follow in BGE-M3's order.
        Its quality is computed from the saved scores of those two arms, one order per Jev run, with no call of its own. A check before the runs
        found no change in a name's relatedness from the other names in its request that it could detect, on 3 queries; that does not show there
        is none.
      </p>

      <h3>Overall: {overallQueries} base queries, negation left out</h3>
      <Scores first="Arm" rows={armRows(overall)} />

      <h3>Differences between arms, same {overallQueries} queries</h3>
      <DifferenceChart differences={differences} />
      <div className="scores">
        <table>
          <Head columns={['Difference', ...Object.values(MEASURES)]} />
          <tbody>
            {differences.map((d) => (
              <tr key={`${d.arm} ${d.minus}`}>
                <th scope="row">{ARMS[d.arm]} − {ARMS[d.minus]}</th>
                {MEASURE_KEYS.map((m) => <td key={m}>{interval(d[m])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Mean difference with a 95% bootstrap interval that resamples base queries, after Jev's runs are averaged per query. A positive number favours
        the first arm. The line at {signed(REFERENCE_DIFFERENCE)} on Jev − BGE-M3 was written down before the runs.
      </p>

      <h3>Each query type</h3>
      <Scores
        first="Query type"
        extra={['Queries', 'Arm']}
        rows={types.filter((t) => t !== negation).flatMap((t) => armRows(t.arms, [t.type, t.queries], t.type))}
      />

      <h3>Negation, on its own</h3>
      <p>
        Not part of the overall numbers or the differences. The arms only order the names: the product's unwanted question, which handles negation, is
        not part of this test.
      </p>
      <Scores first="Arm" rows={armRows(negation.arms)} />

      <h3>Query variants: the same want typed another way</h3>
      <p>
        Each base query has {Object.keys(KINDS).length} query variants, scored with its answer key. Claude drafted them after the base query
        results existed, and the person confirmed them before any arm ran on them. Drop is the base queries' number minus the variants': a
        positive drop means the arm did worse on the variants. Its 95% interval resamples base queries.
      </p>
      <h4>Same {overallQueries} base queries as overall, negation left out</h4>
      <VariantScores base={overall} kinds={variants.kinds} of="arms" />
      <h4>Negation, on its own: {negation.queries} base queries</h4>
      <p>{negation.queries} base queries are very few: read these drops and intervals as rough, even where an interval stays clear of zero.</p>
      <VariantScores base={negation.arms} kinds={variants.kinds} of="negation" />

      <Shortlists names={nameCount} overall={overall} overallQueries={overallQueries} kinds={variants.kinds} shortlists={shortlists} />

      <h3>How to read the numbers</h3>
      <ul>
        <li>R is the number of must-show names. R-precision is the share of the first R names that are must show.</li>
        <li>Average precision also counts how far down the other must-show names fell.</li>
        <li>Either names are removed before scoring. Names with tied scores are averaged over every order they could take.</li>
        <li>Both run from 0 to 1, higher is better.</li>
      </ul>

      <h3>Each query: the top names</h3>
      <p>
        Open a query to see what each arm put first: its first 10 places, or R places when R is larger, with a line after place R. Either names take
        no place. Its query variants open below the base query's lists. Tied names share a range of places, and a dashed edge marks a tie that runs across place R: R-precision averages over its orders.
        A tied group that does not fit is counted, not listed. BM25's score is its own, BGE-M3's is cosine similarity, Jev's is the mean
        relatedness of its runs, so Jev's list is not the order of any one run. d1-2B's and OpenThai-SystemOne's is their
        relatedness. A pair such as BGE-M3 + Jev shows its second model's relatedness for BGE-M3's top {COMBINED.top} names, and BGE-M3's similarity for the rest. The
        d1-2B and OpenThai-SystemOne arms were added after the first results were seen.
      </p>
      {rows.map((q) => <QueryView key={q.query} {...q} />)}

      <h3>What the Jev runs used</h3>
      <p>
        {count(jev.calls)} answered calls: {count(jev.inputTokens)} input tokens and {count(jev.outputTokens)} output tokens, {usd(jev.cost)} at $
        {JEV_PRICE} per million input tokens; output is free. Jev answered as {jev.models.join(', ')}.{' '}
        {jev.models.length > 1 && (
          <strong>The version changed during the runs, so Jev's numbers mix models, and a drop to a query variant may come from the version.</strong>
        )}{' '}
        BGE-M3 is {localScores.bgeM3.model},
        revision {localScores.bgeM3.revision.slice(0, 8)}, dense vectors and cosine similarity.
      </p>
    </>
  );
}

// Each difference with its interval on one linear scale, with zero and, for Jev − BGE-M3, the reference line.
function DifferenceChart({ differences }: { differences: Report['differences'] }) {
  const ends = differences.flatMap((d) => MEASURE_KEYS.flatMap((m) => [d[m].low, d[m].high]));
  const low = Math.floor(Math.min(-0.1, ...ends) * 10);
  const high = Math.ceil(Math.max(0.1, ...ends) * 10);
  const at = (v: number) => `${((v * 10 - low) / (high - low)) * 100}%`;
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => (low + i) / 10);
  return (
    <figure className="latency differences" aria-label="Differences between arms; the table below holds the same numbers">
      <figcaption className="key">Dot: mean difference. Bar: 95% interval. Solid line: no difference. Dashed line: {signed(REFERENCE_DIFFERENCE)}, a reference.</figcaption>
      {MEASURE_KEYS.map((m) => (
        <div key={m}>
          <h3>{MEASURES[m]}</h3>
          {differences.map((d) => (
            <div className="row" key={`${d.arm} ${d.minus}`} title={`${ARMS[d.arm]} − ${ARMS[d.minus]}: ${interval(d[m])}`}>
              <span>{ARMS[d.arm]} − {ARMS[d.minus]}</span>
              <span className="track">
                {ticks.map((t) => <span key={t} className="grid" style={{ left: at(t) }} />)}
                <span className="zero" style={{ left: at(0) }} />
                {d.arm === 'jev' && d.minus === 'bge-m3' && <span className="reference" style={{ left: at(REFERENCE_DIFFERENCE) }} />}
                <span className="range" style={{ left: at(d[m].low), width: `calc(${at(d[m].high)} - ${at(d[m].low)})` }} />
                <span className="dot" style={{ left: at(d[m].mean) }} />
              </span>
              <span>{interval(d[m])}</span>
            </div>
          ))}
        </div>
      ))}
      <div className="row" aria-hidden="true">
        <span />
        <span className="track">
          {ticks.map((t) => <span key={t} className="tick" style={{ left: at(t) }}>{t.toFixed(1)}</span>)}
        </span>
        <span />
      </div>
    </figure>
  );
}

// The base queries' numbers, then each variant kind's with its drop from them. `of` picks a kind's counted or negation numbers.
function VariantScores({ base, kinds, of }: { base: Record<string, Measured>; kinds: NonNullable<Report['variants']>['kinds']; of: 'arms' | 'negation' }) {
  const groups: [string, string | undefined, Record<string, Measured & { drop?: Record<Measure, { mean: number; low: number; high: number }> }>][] = [['base', 'Base query', base], ...kinds.map((k) => [k.kind, KINDS[k.kind], k[of]!] as (typeof groups)[number])];
  return (
    <div className="scores">
      <table>
        <Head columns={['Typed as', 'Arm', ...Object.values(MEASURES).flatMap((label) => [label, `${label} drop`])]} />
        <tbody>
          {groups.flatMap(([key, label, arms]) =>
            mainArms(arms).map(([arm, measured]) => (
              <tr key={`${key} ${arm}`}>
                <th scope="row">{label}</th>
                <td>{ARMS[arm]}</td>
                {MEASURE_KEYS.map((m) => (
                  <Fragment key={m}>
                    <td>{measure(measured, m)}</td>
                    <td>{measured.drop ? interval(measured.drop[m]) : '–'}</td>
                  </Fragment>
                ))}
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}

// R-precision of the combined arm by shortlist length, on the base queries and each variant kind, negation left out.
function Shortlists({ names: nameCount, overall, overallQueries, kinds, shortlists }: Pick<QualityProps, 'names' | 'overall' | 'overallQueries' | 'shortlists'> & { kinds: QualityProps['variants']['kinds'] }) {
  const percent = (share: number) => `${Math.round(share * 100)}%`;
  return (
    <>
      <h3>BGE-M3 + Jev with a longer shortlist</h3>
      <p>
        BGE-M3 + Jev again, with more of BGE-M3's top names passed to Jev. The numbers are R-precision on the same {overallQueries} base queries
        and their query variants, negation left out, from the saved scores with no new model call. This was added after the first results were seen.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Arm', 'Base query', ...kinds.map((k) => KINDS[k.kind]!), 'Must-show names in the shortlist, base queries', 'Estimated cost per 1,000 searches']} />
          <tbody>
            {Object.entries(shortlists).map(([arm, { top, mustShowShare, costPer1000 }]) => (
              <tr key={arm}>
                <th scope="row">{top === nameCount ? `Jev alone (all ${top})` : `BGE-M3 + Jev (top ${top})`}</th>
                <td>{measure(overall[arm]!, 'rPrecision')}</td>
                {kinds.map((k) => <td key={k.kind}>{measure(k.arms[arm]!, 'rPrecision')}</td>)}
                <td>{percent(mustShowShare)}</td>
                <td>{usd(costPer1000)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul>
        <li>
          50 names is {percent(50 / nameCount)} of this menu, so this does not show that a shortlist of 50 is enough for a large one.
        </li>
        <li>
          Must-show names in the shortlist: the share of a query's must-show names that BGE-M3 passes to Jev, as the mean over the base queries. Jev
          cannot move up a name it never gets.
        </li>
        <li>
          The costs are estimates. Searches with {COMBINED.top} and with all {nameCount} names were measured, on a few throwaway queries (see As the
          menu grows); the lengths between are read off a straight line. They count Jev's input tokens only.
        </li>
      </ul>
    </>
  );
}

// The added models alone and after BGE-M3's top 20 (#49).
function Added({ names: nameCount, variants, growth }: Report) {
  const { overall, overallQueries, types, differences } = baseReport();
  const arms = ['jev', ...ADDED_MODELS.map((m) => m.arm), 'combined', ...ADDED_MODELS.map((m) => m.combinedArm)];
  const negation = types.find((t) => t.type === 'negation')!.arms;
  const against = (arm: string, minus: string) => {
    const d = differences.find((x) => x.arm === arm && x.minus === minus);
    return d ? `${interval(d.rPrecision)}: ${verdictOf(d.rPrecision)}` : '–';
  };
  // Priced at 0: the machine's own cost is not counted.
  const timed = Object.fromEntries(ADDED_MODELS.flatMap((m) => [[m.arm, m.growth], [m.combinedArm, m.combinedGrowth]]));
  const addedTimes = buildReport({
    names,
    queries: [],
    scores: {},
    growth: {
      pricePerMillionInputTokens: 0,
      sizes: growth!.sizes.map((size) => ({
        names: size.names,
        searches: Object.fromEntries(Object.entries(timed).flatMap(([arm, saved]) => saved.sizes.filter((s) => s.names === size.names).map((s) => [arm, s.searches]))),
      })),
    },
  }).growth!;
  const timeRows = growth!.sizes.flatMap((size, i) => {
    const measured = { ...size.arms, ...addedTimes.sizes[i]!.arms };
    return arms.filter((arm) => arm in measured).map((arm) => ({ names: size.names, arm, ...measured[arm]! }));
  });
  const runDates: Record<string, string> = Object.fromEntries([
    ['jev', jevGrowth.runDate],
    ['combined', combinedGrowth.runDate],
    ...ADDED_MODELS.flatMap((m) => [[m.arm, m.growth.runDate], [m.combinedArm, m.combinedGrowth.runDate]]),
  ]);
  const costOf = (arm: string) => ADDED_MODELS.find((m) => m.arm === arm || m.combinedArm === arm)?.cost;
  return (
    <>
      <h2>Other typed-decision models: d1-2B and OpenThai-SystemOne</h2>
      <p>
        <strong>These were added after the first results were seen.</strong> Both are open-weight typed-decision models. They got the same names, queries,
        answer keys and relatedness question as Jev, with no tuning. In BGE-M3 + d1-2B and BGE-M3 +
        OpenThai-SystemOne, BGE-M3 picks a shortlist of {COMBINED.top} names, then the other model orders them.
      </p>
      <ul>
        <li>
          <code>LiquidAI/d1-2B</code> ran as a 4-bit version, <code>{d1Base.model}</code>, on a company server with an NVIDIA T4, on the base queries and the
          query variants, {repeatedRuns(D1.runs).runs} times each.
        </li>
        <li>
          OpenThai-SystemOne (0.8B) ran as an 8-bit version, <code>{systemoneBase.model}</code>, on an Apple M2 Mac with 16 GB, {repeatedRuns(SYSTEMONE.runs).runs} times
          on the base queries and once on the query variants. Its
          server takes 64 questions at most, so the {nameCount} names go in requests of {systemoneGrowth.questionsPerRequest} and{' '}
          {nameCount - systemoneGrowth.questionsPerRequest}. That split was fixed before any score was seen.
        </li>
      </ul>
      <div className="scores">
        <table>
          <Head columns={['Arm', ...Object.values(MEASURES), 'R-precision minus Jev', 'R-precision minus BGE-M3 + Jev', 'R-precision on negation']} />
          <tbody>
            {arms.map((arm) => (
              <tr key={arm}>
                <th scope="row">{armName(arm)}</th>
                {MEASURE_KEYS.map((m) => <td key={m}>{measure(overall[arm]!, m)}</td>)}
                <td>{against(arm, 'jev')}</td>
                <td>{against(arm, 'combined')}</td>
                <td>{measure(negation[arm]!, 'rPrecision')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        The same {overallQueries} base queries as above, with negation only in the last column. A difference is clear only when its 95% interval excludes 0.
      </p>

      <h3>R-precision on the query variants</h3>
      <div className="scores">
        <table>
          <Head columns={['Arm', 'Base query', ...variants!.kinds.map((k) => KINDS[k.kind]!)]} />
          <tbody>
            {arms.map((arm) => (
              <tr key={arm}>
                <th scope="row">{armName(arm)}</th>
                <td>{measure(overall[arm]!, 'rPrecision')}</td>
                {variants!.kinds.map((k) => <td key={k.kind}>{measure(k.arms[arm]!, 'rPrecision')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Response time and cost of one search, as the menu grows</h3>
      <div className="scores">
        <table>
          <Head columns={['Names', 'Arm', 'Complete searches', 'Median response time', 'p95', 'Cost per 1,000 searches', 'Measured on']} />
          <tbody>
            {timeRows.map((t) => (
              <tr key={`${t.names} ${t.arm}`}>
                <th scope="row">{count(t.names)}</th>
                <td>{armName(t.arm)}</td>
                <td>{t.complete} of {t.searches}</td>
                <td>{time(t.p50)}</td>
                <td>{time(t.p95)}</td>
                <td>{costOf(t.arm) ?? usd(t.costPer1000)}</td>
                <td>{runDates[t.arm]!.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul>
        <li>
          These are response times from the author's Mac, not model speed. Jev's and d1-2B's include the network, and OpenThai-SystemOne ran on that Mac.
          Jev was measured on another day. Each arm had {d1Growth.sizes[0]!.searches.length} live searches per size, {d1Growth.pauseMs / 1000} s apart.
        </li>
        <li>
          Jev and d1-2B cycle {throwawayQueries.length} throwaway queries. OpenThai-SystemOne's server answers a repeated query faster, from a cache, so each of its
          searches has its own query, from the base queries.
        </li>
        <li>
          d1-2B's names go in requests of up to {d1Growth.questionsPerRequest}, sent in parallel. OpenThai-SystemOne's go in requests of up to{' '}
          {systemoneGrowth.questionsPerRequest}, one after another, because its server answers one at a time.
        </li>
        <li>The larger menus are the {nameCount} real names copied and numbered, so they show time only. Neither model was timed alone on 10,000 names.</li>
      </ul>

      <h3>Their relatedness depends on the other names in the request</h3>
      <p>
        So each arm after BGE-M3 is scored from requests with BGE-M3's top {COMBINED.top} names only, in BGE-M3's order. The numbers are how far a name's
        relatedness moved.
      </p>
      <ul>{ADDED_MODELS.map((m) => <Dependence key={m.arm} {...m} nameCount={nameCount} />)}</ul>
    </>
  );
}

function Dependence({ name, runs, topRuns, reversed, nameCount }: (typeof ADDED_MODELS)[number] & { nameCount: number }) {
  const first = (all: Record<string, Record<string, number>[]>) => Object.fromEntries(Object.entries(all).map(([query, [run]]) => [query, run!]));
  const neighbours = scoreShifts(first(topRuns), first(runs));
  const order = scoreShifts(reversed, first(topRuns));
  const [repeats, topRepeats] = [repeatedRuns(runs), repeatedRuns(topRuns)];
  const changed = repeats.changed + topRepeats.changed;
  const values = `${name}'s ${count(repeats.scores + topRepeats.scores)} relatedness values changed`;
  return (
    <li>
      <strong>{name}:</strong> with the top {COMBINED.top} alone instead of all {nameCount}, {count(neighbours.changed)} of {count(neighbours.scores)} moved, by{' '}
      {neighbours.mean.toFixed(2)} on average and {neighbours.widest.toFixed(2)} at most. With those {COMBINED.top} names reversed, on the{' '}
      {Object.keys(reversed).length} base queries, they moved by {order.mean.toFixed(2)} on average and {order.widest.toFixed(2)} at most. Between its {repeats.runs} runs,{' '}
      {changed ? `${count(changed)} of ${values}, by ${Math.max(repeats.widest, topRepeats.widest).toFixed(3)} at most` : `none of ${values}`}.
    </li>
  );
}

const rPrecisions = (arms: Record<string, Measured>) => `R-precision: ${listedArms(arms).map(([arm, m]) => `${armName(arm)} ${twoPlaces(m.rPrecision)}`).join(', ')}`;

function QueryView({ type, query, mustShow, either, arms, variants }: Report['queries'][number]) {
  return (
    <details className="card query">
      <summary>
        <strong lang="th">{query}</strong> · {type} · {mustShow} must show, {either} either
        {SUGGESTED.includes(query) && ' · suggested by Claude'}
        <span className="calc">{rPrecisions(arms)}</span>
      </summary>
      <TopNames arms={arms} mustShow={mustShow} />
      {variants!.map((v) => (
        <details className="variant" key={v.kind}>
          <summary>
            {KINDS[v.kind]}: <strong lang="th">{v.query}</strong>
            <span className="calc">{rPrecisions(v.arms)}</span>
          </summary>
          <TopNames arms={v.arms} mustShow={mustShow} />
        </details>
      ))}
    </details>
  );
}

function TopNames({ arms, mustShow }: { arms: Report['queries'][number]['arms']; mustShow: number }) {
  return (
    <div className="tops">
      {listedArms(arms).map(([arm, { top, tied, ...measured }]) => (
        <section key={arm}>
          <h4>{armName(arm)}</h4>
          <p className="calc">
            R-precision {measure(measured, 'rPrecision')}, average precision {measure(measured, 'averagePrecision')}
          </p>
          <ol>
            {top.map((t, i) => (
              <li
                key={t.name}
                className={[
                  t.mark,
                  top[i + 1]?.score !== t.score && top.some((o) => o.score === t.score && o.lastPlace === mustShow) && 'cut',
                  t.place! <= mustShow && mustShow < t.lastPlace! && 'across',
                ].filter(Boolean).join(' ')}
              >
                <span>{t.place === null ? '–' : t.place === t.lastPlace ? t.place : `${t.place}–${t.lastPlace}`}</span>
                <span lang="th">{t.name}</span>
                <span>{MARKS[t.mark]} · {shownScore(arm, t.score)}</span>
              </li>
            ))}
          </ol>
          {tied && <p className="calc">Then {tied.names} names tied at {shownScore(arm, tied.score)}, {tied.mustShow} of them must show.</p>}
        </section>
      ))}
    </div>
  );
}

function Growth({ sizes, models }: NonNullable<Report['growth']>) {
  const rows = sizes.flatMap((size) => Object.entries(size.arms).map(([arm, measured]) => ({ names: size.names, arm, ...measured })));
  return (
    <>
      <h2>As the menu grows</h2>
      <p>
        Quality at 1,000 and 10,000 names was not measured. The larger menus are the {count(sizes[0]!.names)} real names copied and numbered, used only
        for latency and cost.
      </p>
      <LatencyChart sizes={sizes} />
      <div className="scores">
        <table>
          <Head columns={['Names', 'Arm', 'Complete searches', 'p50', 'p95', 'Cost per 1,000 searches', 'Requests per search', 'Failed requests']} />
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.names} ${r.arm}`}>
                <th scope="row">{count(r.names)}</th>
                <td>{ARMS[r.arm]}</td>
                <td>{r.complete} of {r.searches}</td>
                <td>{time(r.p50)}</td>
                <td>{time(r.p95)}</td>
                <td>{usd(r.costPer1000)}</td>
                <td>{r.requestsPerSearch || '–'}</td>
                <td>{r.requestsPerSearch ? failures(r.failedRequests) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul>
        <li>Measured on an Apple M2 Mac with 16 GB. p95 from 20 searches is rough: it is the second slowest of 20, or the slowest of fewer.</li>
        <li>The 20 searches cycle {throwawayQueries.length} throwaway queries. BM25 and BGE-M3 get one untimed search first; Jev's times may include opening
          connections again after the pause between searches.</li>
        <li>
          A BGE-M3 + Jev search is timed whole, not added up: BGE-M3 reads the query and picks {COMBINED.top} names from menu vectors made beforehand,
          then Jev is asked about those only. Run on {combinedGrowth.runDate.slice(0, 10)}, {combinedGrowth.pauseMs / 1000} s between searches.
          BGE-M3 alone was timed with no pause between searches, and Jev alone some hours earlier, so network and machine conditions differ. BGE-M3 + Jev also needs everything in the
          BGE-M3 table below, and its cost counts Jev's tokens only.
        </li>
        <li>
          A Jev search is split into requests of up to {jevGrowth.questionsPerRequest} names, to stay under the 64k-token limit, sent in parallel and
          timed until the last one answers. Searches were {jevGrowth.pauseMs / 1000} s apart, with no retries. A search with a failed request is not
          complete, and counts in neither latency nor cost.
        </li>
        <li>
          The number added to each copied name costs a few tokens (about 130 input tokens a question, against 122 for the real names), so Jev's cost
          at the larger sizes is likely about 6% high for names like today's.
        </li>
        <li>
          Jev's cost is the input tokens it reported, at ${JEV_PRICE} per million; output is free. BM25 and BGE-M3 send no request, so $0 here: the
          Mac or a server that would run them is not priced.
        </li>
        <li>
          {rows.some((r) => r.failedRequests['429']) ? 'Rate-limit errors are in the table.' : 'No request got a rate-limit error.'} With searches
          apart like this, that says nothing about a steady stream of searches.
          {rows.some((r) => r.failedRequests.ENOTFOUND) && " ENOTFOUND means this Mac could not look up Jev's address: a network fault, not an answer from Jev."}
        </li>
        <li>
          Jev answered as {models.join(', ')}.{' '}
          {models.length > 1 && <strong>The version changed during the runs, so these numbers mix models.</strong>}
        </li>
      </ul>

      <h3>BGE-M3: what it needs before the first search</h3>
      <div className="scores">
        <table>
          <Head columns={['Names', 'Embed the menu once', 'Load the model', 'Peak resident memory', 'GPU memory', 'Model on disk', 'Menu vectors']} />
          <tbody>
            {sizes.map(({ names: size, bgeM3 }) => (
              <tr key={size}>
                <th scope="row">{count(size)}</th>
                <td>{time(bgeM3.embedSeconds * 1000)}</td>
                <td>{time(bgeM3.loadSeconds * 1000)}</td>
                <td>{bytes(bgeM3.peakResidentMemory)}</td>
                <td>{bytes(bgeM3.gpuMemory)}</td>
                <td>{bytes(bgeM3.disk)}</td>
                <td>{bytes(bgeM3.vectorBytes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>The menu is embedded after one warm-up call. GPU memory is read after the searches, not at its peak. Memory is shared on this chip, and the resident and GPU figures may overlap: do not add them.</p>
    </>
  );
}

// p50 and p95 per arm and size on one log scale, with the 1 second reference line. The table below holds the same numbers.
function LatencyChart({ sizes }: { sizes: NonNullable<Report['growth']>['sizes'] }) {
  const all = sizes.flatMap((s) => Object.values(s.arms).flatMap((a) => [a.p50, a.p95])).filter((v) => v !== null);
  const low = Math.floor(Math.log10(Math.min(REFERENCE_MS, ...all)));
  const high = Math.ceil(Math.log10(Math.max(REFERENCE_MS * 10, ...all)));
  const at = (ms: number) => `${((Math.log10(ms) - low) / (high - low)) * 100}%`;
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => 10 ** (low + i));
  const tickName = (ms: number) => (ms < 1000 ? `${ms} ms` : `${ms / 1000} s`);
  return (
    <figure className="latency" aria-label="Latency per arm and menu size; the table below holds the same numbers">
      <figcaption className="key">
        Search time, log scale. <span className="dot" />p50 <span className="dot p95" />p95. Dashed line: 1 second, a reference.
      </figcaption>
      {sizes.map(({ names: size, arms }) => (
        <div key={size}>
          <h3>{count(size)} names</h3>
          {Object.entries(arms).map(([arm, { p50, p95 }]) => (
            <div className="row" key={arm} title={`${ARMS[arm]}, ${count(size)} names: p50 ${time(p50)}, p95 ${time(p95)}`}>
              <span>{ARMS[arm]}</span>
              <span className="track">
                {ticks.map((t) => <span key={t} className="grid" style={{ left: at(t) }} />)}
                <span className="reference" style={{ left: at(REFERENCE_MS) }} />
                {p50 !== null && (
                  <>
                    <span className="range" style={{ left: at(p50), width: `calc(${at(p95)} - ${at(p50)})` }} />
                    <span className="dot p95" style={{ left: at(p95) }} />
                    <span className="dot" style={{ left: at(p50) }} />
                  </>
                )}
              </span>
              <span>{p50 === null ? 'no complete search' : `${time(p50)} / ${time(p95)}`}</span>
            </div>
          ))}
        </div>
      ))}
      <div className="row" aria-hidden="true">
        <span />
        <span className="track">
          {ticks.map((t) => <span key={t} className="tick" style={{ left: at(t) }}>{tickName(t)}</span>)}
        </span>
        <span />
      </div>
    </figure>
  );
}

function TagSuggestion({ names: nameCount, withoutKeptTag, tags: tagCount, kept, arms }: NonNullable<Report['tags']>) {
  return (
    <>
      <h2>Tag suggestion</h2>
      <p>
        {nameCount} names by {tagCount} starter tags, against the {kept} tags kept by hand, blind to Jev. Higher is better.
      </p>
      <div className="scores">
        <table>
          <Head columns={['Method', 'Hits', 'Kept tags', 'Pooled R-precision']} />
          <tbody>
            {Object.entries(TAG_METHODS).map(([arm, label]) => (
              <tr key={arm}>
                <th scope="row">{label}</th>
                <td>{arms[arm]!.hits}</td>
                <td>{kept}</td>
                <td>{arms[arm]!.rPrecision.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul>
        <li>
          For a name with N kept tags, a kept tag is a hit when it is among the N highest, or tied with the N-th. Pooled: all hits over all kept tags.
          The {withoutKeptTag} names with no kept tag add nothing.
        </li>
        <li>For the floor, a tag whose word is not in the name is never a hit, tied or not.</li>
        <li>
          Jev's tag probabilities are the stored run of {tags.jevRun.runDate.slice(0, 10)} ({tags.jevRun.models.join(', ')}). BGE-M3 got the name
          only, and each tag with its tag meaning.
        </li>
        <li>Jev's tag question and the tag meanings were chosen by trying them on Jev with some of these names. Nothing was tuned for BGE-M3.</li>
      </ul>
    </>
  );
}

function Head({ columns }: { columns: string[] }) {
  return (
    <thead>
      <tr>
        {columns.map((c) => <th key={c} scope="col">{c}</th>)}
      </tr>
    </thead>
  );
}

// rows: [{ key, cells: [one per first and extra column], measures }]
function Scores({ first, extra = [], rows }: { first: string; extra?: string[]; rows: Row[] }) {
  return (
    <div className="scores">
      <table>
        <Head columns={[first, ...extra, ...Object.values(MEASURES)]} />
        <tbody>
          {rows.map(({ key, cells, measures }) => (
            <tr key={key}>
              {cells.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>))}
              {MEASURE_KEYS.map((m) => <td key={m}>{measure(measures, m)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
