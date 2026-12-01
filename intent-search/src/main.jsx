import { Fragment, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CATEGORIES, PARSERS, QUESTION_OPTIONS, USER_LOCATION } from './constants.js';

const pct = (x) => `${Math.round(x * 100)}%`;
const km = (x) => `${x.toFixed(1)} กม.`;
const minutes = (x) => `${Math.round(x)} นาที`;
const QUESTIONS = {
  type: { label: 'ประเภท', text: 'ผู้ค้นหาอยากกินอาหารประเภทใด?' },
  unwanted: { label: 'ไม่เอา', text: 'ผู้ค้นหาไม่อยากกินอาหารประเภทใด?' },
};
const relatednessLine = (x) => x != null && <p className="calc">เกี่ยวข้อง {pct(x)}</p>;
const PRICE_CHOICES = [null, 50, 100, 200];
const MINUTE_CHOICES = [null, 15, 20, 30];

function App() {
  const [parser, setParser] = useState('regex');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({ maxPrice: null, maxMinutes: null });
  const [status, setStatus] = useState(null);
  const latestRun = useRef(0);
  const lastSubmitted = useRef(null);

  async function run(s, p) {
    if (!s?.q.trim()) return;
    lastSubmitted.current = s;
    const n = ++latestRun.current;
    setStatus({ loading: true });
    let next;
    try {
      const params = { q: s.q, parser: p, ...(s.maxPrice != null && { maxPrice: s.maxPrice }), ...(s.maxMinutes != null && { maxMinutes: s.maxMinutes }) };
      const res = await fetch(`/api/search?${new URLSearchParams(params)}`);
      const body = await res.json();
      next = res.ok ? { parser: p, result: body } : { error: body.error };
    } catch (err) {
      next = { error: err.message };
    }
    if (n === latestRun.current) setStatus(next);
  }

  function switchParser(p) {
    setParser(p);
    run(lastSubmitted.current, p);
  }

  function setFilter(name, value) {
    const next = { ...filters, [name]: value };
    setFilters(next);
    if (lastSubmitted.current) run({ ...lastSubmitted.current, ...next }, parser);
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
          {status?.result && <Split split={status.result.split} />}
          <h2>คำถาม</h2>
          {Object.keys(QUESTIONS).map((q) => <QuestionCard key={q} q={q} result={status?.result} />)}
        </aside>
        <section aria-label="ผลการค้นหา">
          {!status && <p>ยังไม่ได้ค้นหา</p>}
          {status?.loading && <p>กำลังค้นหา…</p>}
          {status?.error && <p className="error" role="alert">{status.error}</p>}
          {status?.result && <Results result={status.result} />}
        </section>
      </div>
      {status?.result && (
        <details className="raw">
          <summary>Raw request / response</summary>
          <RawPairs parser={status.parser} result={status.result} />
        </details>
      )}
    </main>
  );
}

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
