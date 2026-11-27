import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BUDGET_LEVELS, CATEGORIES, JEV_QUESTIONS, PARSERS, TYPE_OPTIONS, UNWANTED_OPTIONS, URGENCY_LEVELS, USER_LOCATION } from './constants.js';

const pct = (x) => `${Math.round(x * 100)}%`;
const km = (x) => `${x.toFixed(1)} กม.`;
const minutes = (x) => `${Math.round(x)} นาที`;
// The four questions: card label and answer options, in card order.
const QUESTIONS = {
  type: ['ประเภท', TYPE_OPTIONS],
  unwanted: ['ไม่เอา', UNWANTED_OPTIONS],
  budget: ['งบ', BUDGET_LEVELS],
  urgency: ['ความเร็ว', URGENCY_LEVELS],
};

function App() {
  const [parser, setParser] = useState('regex');
  const [query, setQuery] = useState('');
  const [state, setState] = useState(null); // { loading } | { error } | { parser, result }
  const latest = useRef(0);
  // The last query searched with Enter. A parser switch re-runs only this, never unsubmitted text (a Jev call costs).
  const submitted = useRef('');

  async function run(q, p) {
    if (!q.trim()) return;
    submitted.current = q;
    const n = ++latest.current;
    setState({ loading: true });
    let next;
    try {
      const res = await fetch(`/api/search?${new URLSearchParams({ q, parser: p })}`);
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
      <form onSubmit={(e) => { e.preventDefault(); run(query, parser); }}>
        <input
          type="search"
          aria-label="ค้นหาเมนู"
          placeholder="เช่น ข้าวไก่ทอดใกล้ๆ ไม่เกิน 90 บาท แล้วกด Enter"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>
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
        </details>
      )}
    </main>
  );
}

// One question: collapsed it shows the chosen option(s) and, for Jev, the question confidence; expanded, P for every option.
function QuestionCard({ q, parser, result }) {
  const [label, options] = QUESTIONS[q];
  const answer = result?.answers[q];
  const head = (
    <>
      <span className="q-label">{label}</span>
      {/* No unwanted instructions until ticket 02 adds the question to JEV_QUESTIONS. */}
      <span className="q-text">{JEV_QUESTIONS[q]?.instructions}</span>
    </>
  );
  if (!answer) return <div className="card">{head}<span className="q-answer">รอ…</span></div>;
  const priceCap = q === 'budget' ? result.priceCap : null;
  return (
    <details className="card">
      <summary>
        {head}
        <span className="q-answer">
          <span>{priceCap == null ? answer.chosen.map((k) => options[k]).join(', ') : `≤ ${priceCap} บาท จากตัวเลข`}</span>
          {parser === 'jev' && <span>{pct(answer.confidence)}</span>}
        </span>
      </summary>
      {priceCap != null && <p className="calc">ใช้ราคาจากตัวเลขแทนคำตอบนี้</p>}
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
            มั่นใจ {pct(m.confidence)} = ประเภท {m.factors.type.toFixed(2)} × ไม่เอา {m.factors.exclusion.toFixed(2)} × งบ{' '}
            {m.factors.budget.toFixed(2)} × ความเร็ว {m.factors.urgency.toFixed(2)}
          </p>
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
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
