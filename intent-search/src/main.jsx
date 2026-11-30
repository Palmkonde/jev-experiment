import { Fragment, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CATEGORIES, PARSERS, QUESTION_OPTIONS, USER_LOCATION } from './constants.js';

const pct = (x) => `${Math.round(x * 100)}%`;
const km = (x) => `${x.toFixed(1)} กม.`;
const minutes = (x) => `${Math.round(x)} นาที`;
// The two question cards, in card order; the match confidence line reuses their labels for its factors.
// Each question is one noul per food type, so there are no single instructions to show as its text.
const QUESTIONS = {
  type: { label: 'ประเภท', text: 'ผู้ค้นหาอยากกินอาหารประเภทใด?' },
  unwanted: { label: 'ไม่เอา', text: 'ผู้ค้นหาไม่อยากกินอาหารประเภทใด?' },
};
// After the Jev parser, menu item and recommended restaurant cards show relatedness as its own line.
const relatednessLine = (x) => x != null && <p className="calc">เกี่ยวข้อง {pct(x)}</p>;
// The fixed filter choices the page offers; null is no filter. Picked so each splits the seed's 95 menu items usefully.
const PRICE_CHOICES = [null, 50, 100, 200];
const MINUTE_CHOICES = [null, 15, 20, 30];

function App() {
  const [parser, setParser] = useState('regex');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({ maxPrice: null, maxMinutes: null });
  const [state, setState] = useState(null); // { loading } | { error } | { parser, result }
  const latest = useRef(0);
  // The last search submitted: query and filters. A parser switch or a filter click re-runs only this,
  // never unsubmitted text (a Jev call costs).
  const submitted = useRef(null);

  async function run(s, p) {
    if (!s?.q.trim()) return;
    submitted.current = s;
    const n = ++latest.current;
    setState({ loading: true });
    let next;
    try {
      const params = { q: s.q, parser: p, ...(s.maxPrice != null && { maxPrice: s.maxPrice }), ...(s.maxMinutes != null && { maxMinutes: s.maxMinutes }) };
      const res = await fetch(`/api/search?${new URLSearchParams(params)}`);
      const body = await res.json();
      next = res.ok ? { parser: p, result: body } : { error: body.error };
    } catch (err) {
      next = { error: err.message };
    }
    // A slow Jev answer must not overwrite a newer search.
    if (n === latest.current) setState(next);
  }

  function switchParser(p) {
    setParser(p);
    run(submitted.current, p);
  }

  function setFilter(name, value) {
    const next = { ...filters, [name]: value };
    setFilters(next);
    if (submitted.current) run({ ...submitted.current, ...next }, parser);
  }

  return (
    <main>
      <header>
        <h1>ค้นหาอาหาร</h1>
        <p>ตำแหน่งของคุณ: {USER_LOCATION.label}</p>
      </header>
      <fieldset className="toggle">
        <legend>Parser</legend>
        {Object.entries(PARSERS).map(([key, label]) => (
          <label key={key}>
            <input type="radio" name="parser" checked={parser === key} onChange={() => switchParser(key)} />
            {label}
          </label>
        ))}
      </fieldset>
      <form onSubmit={(e) => { e.preventDefault(); run({ q: query, ...filters }, parser); }}>
        <input
          type="search"
          aria-label="ค้นหาเมนู"
          placeholder="เช่น อะไรก็ได้ที่ไม่ใช่ไก่ทอด แล้วกด Enter"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>
      <FilterChoices legend="ราคาไม่เกิน" unit="บาท" choices={PRICE_CHOICES} value={filters.maxPrice} onChange={(v) => setFilter('maxPrice', v)} />
      <FilterChoices legend="ส่งภายใน" unit="นาที" choices={MINUTE_CHOICES} value={filters.maxMinutes} onChange={(v) => setFilter('maxMinutes', v)} />
      <div className="layout">
        <aside aria-label="คำถาม">
          {state?.result && <Split split={state.result.split} />}
          <h2>คำถาม</h2>
          {Object.keys(QUESTIONS).map((q) => <QuestionCard key={q} q={q} result={state?.result} />)}
        </aside>
        <section aria-label="ผลการค้นหา">
          {!state && <p>ยังไม่ได้ค้นหา</p>}
          {state?.loading && <p>กำลังค้นหา…</p>}
          {state?.error && <p className="error" role="alert">{state.error}</p>}
          {state?.result && <Results result={state.result} />}
        </section>
      </div>
      {state?.result && (
        <details className="raw">
          <summary>Raw request / response</summary>
          <RawPairs parser={state.parser} result={state.result} />
        </details>
      )}
    </main>
  );
}

// Every call of a search as sent and received; a call that was not made is left out.
function RawPairs({ parser, result: { raw, relatednessRaw } }) {
  const parserPairs = parser === 'jev' ? [['Wanted', raw.wanted], ['Unwanted', raw.unwanted]] : [['Parser', raw]];
  return [...parserPairs, ['Relatedness', relatednessRaw]].map(
    ([label, pair]) =>
      pair && (
        <Fragment key={label}>
          <h4>{label} request</h4>
          <pre>{JSON.stringify(pair.request, null, 2)}</pre>
          <h4>{label} response</h4>
          <pre>{JSON.stringify(pair.response, null, 2)}</pre>
        </Fragment>
      ),
  );
}

// One filter as a row of buttons, one pick at a time; radios underneath, like the parser toggle.
function FilterChoices({ legend, unit, choices, value, onChange }) {
  return (
    <fieldset className="toggle chips">
      <legend>{legend}</legend>
      {choices.map((c) => (
        <label key={c ?? 'any'}>
          <input type="radio" name={legend} checked={value === c} onChange={() => onChange(c)} />
          {c == null ? 'ไม่จำกัด' : `${c} ${unit}`}
        </label>
      ))}
    </fieldset>
  );
}

// Where the search thinks the negation scopes start and end.
function Split({ split: { outside, inside } }) {
  return (
    <dl className="card split">
      <dt>ข้อความนอกคำปฏิเสธ</dt>
      <dd>{outside || <span className="empty">(ว่าง)</span>}</dd>
      <dt>ข้อความในคำปฏิเสธ</dt>
      <dd>{inside || <span className="empty">(ว่าง)</span>}</dd>
    </dl>
  );
}

// One question: collapsed it shows the chosen option(s); expanded, P for every option.
function QuestionCard({ q, result }) {
  const options = QUESTION_OPTIONS[q];
  const answer = result?.answers[q];
  const head = (
    <>
      <span className="q-label">{QUESTIONS[q].label}</span>
      <span className="q-text">{QUESTIONS[q].text}</span>
    </>
  );
  if (!answer) return <div className="card">{head}<span className="q-answer">รอ…</span></div>;
  return (
    <details className="card">
      <summary>
        {head}
        <span className="q-answer">
          <span>{answer.chosen.map((k) => options[k]).join(', ')}</span>
        </span>
      </summary>
      <ul className="probs">
        {Object.entries(options).map(([k, name]) => (
          <li key={k} className={answer.chosen.includes(k) ? 'chosen' : undefined}>
            <span>{name}</span>
            <meter min="0" max="1" value={answer.probabilities[k]} aria-label={name} />
            <span>{pct(answer.probabilities[k])}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Results({ result: { menuItems, restaurants } }) {
  return (
    <>
      <h2>เมนู ({menuItems.length})</h2>
      {menuItems.length === 0 && <p>ไม่พบเมนูที่ตรง</p>}
      {menuItems.map((m) => (
        <article key={m.id} className="card">
          <h3>{m.name} <span className="price">{m.price} บาท</span></h3>
          <p>{m.restaurant.name} · {km(m.distanceKm)} · {minutes(m.deliveryMinutes)}</p>
          <p className="calc">
            มั่นใจ {pct(m.confidence)} = {QUESTIONS.type.label} {m.factors.type.toFixed(2)} × {QUESTIONS.unwanted.label}{' '}
            {m.factors.exclusion.toFixed(2)}
          </p>
          {relatednessLine(m.relatedness)}
        </article>
      ))}
      {restaurants.length > 0 && (
        <section className="restaurants" aria-label="ร้านอาหารแนะนำ">
          <h2>ร้านอาหารแนะนำ</h2>
          <div className="row">
            {restaurants.map((r) => (
              <article key={r.id} className="card">
                <h3>{r.name}</h3>
                <p>{r.categories.map((c) => CATEGORIES[c]).join(', ')}</p>
                <p>{km(r.distanceKm)} · {minutes(r.deliveryMinutes)} · มั่นใจ {pct(r.confidence)}</p>
                {relatednessLine(r.relatedness)}
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
