// The BGE-M3 vs Jev results at /bge-m3-vs-jev. It reads saved files only: no API call, no model.
import jevGrowth from '../bge-m3-vs-jev/growth-jev.json';
import localGrowth from '../bge-m3-vs-jev/growth-local.json';
import names from '../bge-m3-vs-jev/names.json';
import queries from '../bge-m3-vs-jev/queries.json';
import scores from '../bge-m3-vs-jev/scores.json';
import tagScores from '../bge-m3-vs-jev/tag-scores.json';
import tags from '../bge-m3-vs-jev/tags.json';
import { buildReport } from './report.js';

const ARMS = { bm25: 'BM25', 'bge-m3': 'BGE-M3', jev: 'Jev' };
const TAG_METHODS = { jev: 'Jev (tag probability)', 'bge-m3': 'BGE-M3 (cosine)', contains: 'The name contains the tag word (floor)' };
const MEASURES = { rPrecision: 'R-precision', averagePrecision: 'Average precision' };
// USD per million input tokens; output tokens are free (https://docs.typesafe.ai/models.md).
const JEV_PRICE = 0.042;
const REFERENCE_MS = 1000;

const count = (n) => n.toLocaleString('en-US');
const time = (ms) => (ms === null ? '–' : ms < 10 ? `${ms.toFixed(1)} ms` : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);
const bytes = (b) => (b < 1e9 ? `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0)} MB` : `${(b / 1e9).toFixed(2)} GB`);
const usd = (v) => (v === null ? '–' : v === 0 ? '$0' : `$${v.toFixed(v < 1 ? 3 : 2)}`);
const failures = (failed) =>
  Object.entries(failed).map(([why, n]) => `${why === '429' ? '429 rate limit' : why} × ${n}`).join(', ') || 'none';

export function ComparisonPage() {
  // Built here, not at import: bad saved data must not take the search page down with it.
  const report = buildReport({
    names,
    queries,
    scores,
    tags: { tags: tags.tags, kept: tags.kept, scores: { jev: tags.jev, 'bge-m3': tagScores.scores } },
    growth: {
      pricePerMillionInputTokens: JEV_PRICE,
      sizes: localGrowth.sizes.map((size) => ({
        ...size,
        searches: { ...size.searches, jev: jevGrowth.sizes.find((j) => j.names === size.names).searches },
      })),
    },
  });
  const { names: nameCount, overall, queries: rows } = report;
  return (
    <main lang="en">
      <header>
        <h1>BGE-M3 vs Jev</h1>
        <p>
          Menu growth and tag suggestion are measured. Search quality is not compared yet: only BM25 has run on it. There is no pass or fail.
        </p>
      </header>

      <Growth {...report.growth} />
      <TagSuggestion {...report.tags} />

      <h2>Search quality: not compared yet</h2>
      <p>
        Each arm orders all {nameCount} menu item names, with their tags beside them, for each query. So far only BM25 has run, on {rows.length}{' '}
        throwaway queries with throwaway answer keys: these numbers check that the comparison works, and compare nothing.
      </p>

      <h3>All {rows.length} queries (mean)</h3>
      <Scores first="Arm" rows={Object.entries(overall).map(([arm, measures]) => ({ key: arm, cells: [ARMS[arm]], measures }))} />

      <h3>Each query</h3>
      <Scores
        first="Query"
        extra={['Must show', 'Either', 'Arm']}
        rows={rows.flatMap((q) =>
          Object.entries(q.arms).map(([arm, measures]) => ({ key: `${q.query} ${arm}`, cells: [q.query, q.mustShow, q.either, ARMS[arm]], measures })),
        )}
      />

      <h3>How to read the numbers</h3>
      <ul>
        <li>R is the number of must-show names. R-precision is the share of the first R names that are must show.</li>
        <li>Average precision also counts how far down the other must-show names fell.</li>
        <li>Either names are removed before scoring. Names with tied scores are averaged over every order they could take.</li>
        <li>Both run from 0 to 1, higher is better.</li>
      </ul>

      <h2>Limits of this test</h2>
      <ul>
        <li>Jev reads the query and a name together; BGE-M3 reads each on its own.</li>
        <li>Hiding menu items is not tested: the arms only order them.</li>
        <li>The Jev parser's wanted food type and unwanted question, and the goes-with question, are not tested.</li>
        <li>Quality at 1,000 and 10,000 names was not measured: only latency and cost were.</li>
      </ul>
    </main>
  );
}

function Growth({ sizes, models }) {
  const rows = sizes.flatMap((size) => Object.entries(size.arms).map(([arm, measured]) => ({ names: size.names, arm, ...measured })));
  return (
    <>
      <h2>As the menu grows</h2>
      <p>
        Quality at 1,000 and 10,000 names was not measured. The larger menus are the {count(sizes[0].names)} real names copied and numbered, used only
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
        <li>The 20 searches cycle {queries.length} throwaway queries. BM25 and BGE-M3 get one untimed search first; Jev's times may include opening
          connections again after the pause between searches.</li>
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
function LatencyChart({ sizes }) {
  const all = sizes.flatMap((s) => Object.values(s.arms).flatMap((a) => [a.p50, a.p95])).filter((v) => v !== null);
  const low = Math.floor(Math.log10(Math.min(REFERENCE_MS, ...all)));
  const high = Math.ceil(Math.log10(Math.max(REFERENCE_MS * 10, ...all)));
  const at = (ms) => `${((Math.log10(ms) - low) / (high - low)) * 100}%`;
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => 10 ** (low + i));
  const tickName = (ms) => (ms < 1000 ? `${ms} ms` : `${ms / 1000} s`);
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

function TagSuggestion({ names: nameCount, withoutKeptTag, tags: tagCount, kept, arms }) {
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
                <td>{arms[arm].hits}</td>
                <td>{kept}</td>
                <td>{arms[arm].rPrecision.toFixed(3)}</td>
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

function Head({ columns }) {
  return (
    <thead>
      <tr>
        {columns.map((c) => <th key={c} scope="col">{c}</th>)}
      </tr>
    </thead>
  );
}

// rows: [{ key, cells: [one per first and extra column], measures }]
function Scores({ first, extra = [], rows }) {
  return (
    <div className="scores">
      <table>
        <Head columns={[first, ...extra, ...Object.values(MEASURES)]} />
        <tbody>
          {rows.map(({ key, cells, measures }) => (
            <tr key={key}>
              {cells.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>))}
              {Object.keys(MEASURES).map((m) => <td key={m}>{measures[m].toFixed(2)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
