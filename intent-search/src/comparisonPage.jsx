// The BGE-M3 vs Jev results at /bge-m3-vs-jev. It reads saved files only: no API call, no model.
import names from '../bge-m3-vs-jev/names.json';
import queries from '../bge-m3-vs-jev/queries.json';
import scores from '../bge-m3-vs-jev/scores.json';
import { buildReport } from './report.js';

const ARMS = { bm25: 'BM25' };
const MEASURES = { rPrecision: 'R-precision', averagePrecision: 'Average precision' };

export function ComparisonPage() {
  // Built here, not at import: bad saved data must not take the search page down with it.
  const { names: nameCount, overall, queries: rows } = buildReport({ names, queries, scores });
  return (
    <main lang="en">
      <header>
        <h1>BGE-M3 vs Jev</h1>
        <p>
          Each arm orders all {nameCount} menu item names, with their tags beside them, for each query. So far only BM25 has run, on {rows.length}{' '}
          throwaway queries with throwaway answer keys: these numbers check that the comparison works, and compare nothing.
        </p>
      </header>

      <h2>All {rows.length} queries (mean)</h2>
      <Scores first="Arm" rows={Object.entries(overall).map(([arm, measures]) => ({ key: arm, cells: [ARMS[arm]], measures }))} />

      <h2>Each query</h2>
      <Scores
        first="Query"
        extra={['Must show', 'Either', 'Arm']}
        rows={rows.flatMap((q) =>
          Object.entries(q.arms).map(([arm, measures]) => ({ key: `${q.query} ${arm}`, cells: [q.query, q.mustShow, q.either, ARMS[arm]], measures })),
        )}
      />

      <h2>How to read the numbers</h2>
      <ul>
        <li>R is the number of must-show names. R-precision is the share of the first R names that are must show.</li>
        <li>Average precision also counts how far down the other must-show names fell.</li>
        <li>Either names are removed before scoring. Names with tied scores are averaged over every order they could take.</li>
        <li>Both run from 0 to 1, higher is better. There is no pass or fail.</li>
      </ul>

      <h2>Limits of this test</h2>
      <ul>
        <li>Jev reads the query and a name together; BGE-M3 reads each on its own.</li>
        <li>Hiding menu items is not tested: the arms only order them.</li>
        <li>The Jev parser's wanted food type and unwanted question, and the goes-with question, are not tested.</li>
        <li>Quality is measured on today's {nameCount} names only, not on a larger menu.</li>
      </ul>
    </main>
  );
}

// rows: [{ key, cells: [one per first and extra column], measures }]
function Scores({ first, extra = [], rows }) {
  return (
    <div className="scores">
      <table>
        <thead>
          <tr>
            {[first, ...extra, ...Object.values(MEASURES)].map((h) => <th key={h} scope="col">{h}</th>)}
          </tr>
        </thead>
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
