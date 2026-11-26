import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BUDGET_LEVELS, CATEGORIES, PARSERS, TYPE_OPTIONS, URGENCY_LEVELS, USER_LOCATION } from './constants.js';

const pct = (x) => `${Math.round(x * 100)}%`;
const km = (x) => `${x.toFixed(1)} กม.`;
const minutes = (x) => `${Math.round(x)} นาที`;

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
      {state?.loading && <p>กำลังค้นหา…</p>}
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      {state?.result && <Result parser={state.parser} result={state.result} />}
    </main>
  );
}

function Result({ parser, result }) {
  const { answers, priceCap, menuItems, restaurants, raw } = result;
  const conf = (answer) => (parser === 'jev' ? ` ${pct(answer.confidence)}` : '');
  return (
    <>
      <ul className="chips" aria-label="สิ่งที่ค้นหาเข้าใจ">
        <li>ประเภท: {answers.type.chosen.map((k) => TYPE_OPTIONS[k]).join(', ')}{conf(answers.type)}</li>
        <li>งบ: {priceCap == null ? `${BUDGET_LEVELS[answers.budget.chosen[0]]}${conf(answers.budget)}` : `≤ ${priceCap} บาท จากตัวเลข`}</li>
        <li>ความเร็ว: {URGENCY_LEVELS[answers.urgency.chosen[0]]}{conf(answers.urgency)}</li>
      </ul>
      <div className="columns">
        <section aria-label="เมนู">
          {menuItems.length === 0 && <p>ไม่พบเมนูที่ตรง</p>}
          {menuItems.map((m) => (
            <article key={m.id} className="card">
              <h3>{m.name} <span className="price">{m.price} บาท</span></h3>
              <p>{m.restaurant.name} · {km(m.distanceKm)} · {minutes(m.deliveryMinutes)}</p>
              <p className="calc">
                มั่นใจ {pct(m.confidence)} = ประเภท {m.factors.type.toFixed(2)} × งบ {m.factors.budget.toFixed(2)} × ความเร็ว {m.factors.urgency.toFixed(2)}
              </p>
            </article>
          ))}
        </section>
        {restaurants.length > 0 && (
          <aside>
            <h2>ร้านอาหารแนะนำ</h2>
            {restaurants.map((r) => (
              <article key={r.id} className="card">
                <h3>{r.name}</h3>
                <p>{r.categories.map((c) => CATEGORIES[c]).join(', ')}</p>
                <p>{km(r.distanceKm)} · {minutes(r.deliveryMinutes)} · มั่นใจ {pct(r.confidence)}</p>
              </article>
            ))}
          </aside>
        )}
      </div>
      <details>
        <summary>Raw request / response</summary>
        <h4>Request</h4>
        <pre>{JSON.stringify(raw.request, null, 2)}</pre>
        <h4>Response</h4>
        <pre>{JSON.stringify(raw.response, null, 2)}</pre>
      </details>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
