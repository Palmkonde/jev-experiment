import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CATEGORIES, JEV_QUESTIONS, PARSERS, QUESTION_OPTIONS, USER_LOCATION } from './constants.js';

const pct = (x) => `${Math.round(x * 100)}%`;
const km = (x) => `${x.toFixed(1)} กม.`;
const minutes = (x) => `${Math.round(x)} นาที`;
// The two questions' card labels, in card order; the match confidence line reuses them for its factors.
const QUESTIONS = { type: 'ประเภท', unwanted: 'ไม่เอา' };
// Each card's question text. The unwanted question is one noul per food type, so it has no single instructions to show.
const CARD_TEXT = { type: JEV_QUESTIONS.type.instructions, unwanted: 'ผู้ค้นหาไม่อยากกินอาหารประเภทใด?' };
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
          <h2>คำถาม</h2>
          {Object.keys(QUESTIONS).map((q) => <QuestionCard key={q} q={q} parser={state?.parser} result={state?.result} />)}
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
          <h4>Request</h4>
          <pre>{JSON.stringify(state.result.raw.request, null, 2)}</pre>
          <h4>Response</h4>
          <pre>{JSON.stringify(state.result.raw.response, null, 2)}</pre>
          {state.result.relatednessRaw && (
            <>
              <h4>Relatedness request</h4>
              <pre>{JSON.stringify(state.result.relatednessRaw.request, null, 2)}</pre>
              <h4>Relatedness response</h4>
              <pre>{JSON.stringify(state.result.relatednessRaw.response, null, 2)}</pre>
            </>
          )}
        </details>
      )}
    </main>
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

// One question: collapsed it shows the chosen option(s) and, for Jev's type answer, the question confidence; expanded, P for
// every option.
function QuestionCard({ q, parser, result }) {
  const options = QUESTION_OPTIONS[q];
  const answer = result?.answers[q];
  const head = (
    <>
      <span className="q-label">{QUESTIONS[q]}</span>
      <span className="q-text">{CARD_TEXT[q]}</span>
    </>
  );
  if (!answer) return <div className="card">{head}<span className="q-answer">รอ…</span></div>;
  return (
    <details className="card">
      <summary>
        {head}
        <span className="q-answer">
          <span>{answer.chosen.map((k) => options[k]).join(', ')}</span>
          {parser === 'jev' && answer.confidence != null && <span>{pct(answer.confidence)}</span>}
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
            มั่นใจ {pct(m.confidence)} = {QUESTIONS.type} {m.factors.type.toFixed(2)} × {QUESTIONS.unwanted}{' '}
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
