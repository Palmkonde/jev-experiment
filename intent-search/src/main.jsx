import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FOOD_TYPES, PARSERS, QUESTION_OPTIONS, USER_LOCATION } from './constants.js';
import { RestaurantPage } from './restaurantPage.jsx';
import { categoryNames, getJson, km, minutes, pct, RawPanel, unwantedLine } from './shared.jsx';

const QUESTIONS = {
  type: { label: 'ประเภท', text: 'ผู้ค้นหาอยากกินอาหารประเภทใด?' },
  unwanted: { label: 'ไม่เอา', text: 'ผู้ค้นหาไม่อยากกินอาหารประเภทใด?' },
  wantedTags: { label: 'แท็ก', text: 'ผู้ค้นหาอยากได้เมนูที่มีแท็กใด?' },
  unwantedTags: { label: 'ไม่เอาแท็ก', text: 'ผู้ค้นหาไม่อยากได้เมนูที่มีแท็กใด?' },
};
const relatednessLine = (x) => x != null && <p className="calc">เกี่ยวข้อง {pct(x)}</p>;
const PRICE_CHOICES = [null, 50, 100, 200];
const MINUTE_CHOICES = [null, 15, 20, 30];

function App() {
  const [parser, setParser] = useState('regex');
  const [showHidden, setShowHidden] = useState(false);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({ maxPrice: null, maxMinutes: null });
  const [status, setStatus] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  const [basket, setBasket] = useState({ restaurantId: null, items: [] });
  const opener = useRef(null);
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
      next = { parser: p, result: await getJson('/api/search', params) };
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

  function openRestaurant({ id, name, price, restaurant, distanceKm, deliveryMinutes }, button) {
    opener.current = { button, scrollY: window.scrollY };
    window.scrollTo(0, 0);
    setRestaurant({ ...restaurant, distanceKm, deliveryMinutes });
    const item = { id, name, price };
    setBasket((b) => {
      if (b.restaurantId !== restaurant.id) return { restaurantId: restaurant.id, items: [item] };
      return b.items.some((m) => m.id === id) ? b : { ...b, items: [...b.items, item] };
    });
  }

  function toggleItem(item) {
    setBasket((b) => ({
      ...b,
      items: b.items.some((m) => m.id === item.id) ? b.items.filter((m) => m.id !== item.id) : [...b.items, item],
    }));
  }

  const addItems = (items) => setBasket((b) => ({ ...b, items: [...b.items, ...items] }));

  useEffect(() => {
    if (restaurant || !opener.current) return;
    const { button, scrollY } = opener.current;
    const resultsReplaced = !button.isConnected;
    if (resultsReplaced) return;
    window.scrollTo(0, scrollY);
    button.focus({ preventScroll: true });
  }, [restaurant]);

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
      <label className="toggle">
        <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
        แสดงที่ซ่อน
      </label>
      {restaurant && (
        <RestaurantPage
          restaurant={restaurant}
          basket={basket}
          parser={parser}
          status={status}
          showHidden={showHidden}
          onToggle={toggleItem}
          onAdd={addItems}
          onBack={() => setRestaurant(null)}
        />
      )}
      <div hidden={!!restaurant}>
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
            {Object.keys(QUESTIONS)
              .filter((q) => !status?.result || status.result.answers[q])
              .map((q) => <QuestionCard key={q} q={q} result={status?.result} />)}
          </aside>
          <section aria-label="ผลการค้นหา">
            {!status && <p>ยังไม่ได้ค้นหา</p>}
            {status?.loading && <p>กำลังค้นหา…</p>}
            {status?.error && <p className="error" role="alert">{status.error}</p>}
            {status?.result && <Results result={status.result} showHidden={showHidden} onOpen={openRestaurant} />}
          </section>
        </div>
        {status?.result && <RawPanel pairs={searchCalls(status.parser, status.result)} />}
      </div>
    </main>
  );
}

function searchCalls(parser, { raw, relatednessAndUnwantedRaw }) {
  return parser === 'jev' ? [['Wanted', raw.wanted], ['Relatedness and unwanted', relatednessAndUnwantedRaw]] : [['Parser', raw]];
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

function MenuItemCard({ m, muted, onOpen }) {
  return (
    <article className={muted ? 'card muted' : 'card'}>
      <h3>
        {muted ? m.name : <button type="button" className="open" onClick={(e) => onOpen(m, e.currentTarget)}>{m.name}</button>}
        <span className="price">{m.price} บาท</span>
      </h3>
      <p>{m.restaurant.name} · {km(m.distanceKm)} · {minutes(m.deliveryMinutes)}</p>
      {m.tags.length > 0 && <p className="calc">แท็ก: {m.tags.join(', ')}</p>}
      {muted && <p className="calc">{m.foodTypes.map((t) => FOOD_TYPES[t]).join(', ')}</p>}
      {m.factors && (
        <p className="calc">
          มั่นใจ {pct(m.confidence)} = {QUESTIONS.type.label} {m.factors.type.toFixed(2)} × {QUESTIONS.wantedTags.label}{' '}
          {m.factors.tag.toFixed(2)} × {QUESTIONS.unwanted.label} {m.factors.exclusion.toFixed(2)}
        </p>
      )}
      {relatednessLine(m.relatedness)}
      {unwantedLine(m.unwantedProbability)}
    </article>
  );
}

function Results({ result: { menuItems, hiddenMenuItems, restaurants }, showHidden, onOpen }) {
  return (
    <>
      <h2>เมนู ({menuItems.length})</h2>
      {menuItems.length === 0 && <p>ไม่พบเมนูที่ตรง</p>}
      {menuItems.map((m) => <MenuItemCard key={m.id} m={m} onOpen={onOpen} />)}
      {showHidden && (
        <section aria-label="เมนูที่ซ่อน">
          <h2>ที่ซ่อน ({hiddenMenuItems.length})</h2>
          {hiddenMenuItems.map((m) => <MenuItemCard key={m.id} m={m} muted />)}
        </section>
      )}
      {restaurants.length > 0 && (
        <section className="restaurants" aria-label="ร้านอาหารแนะนำ">
          <h2>ร้านอาหารแนะนำ</h2>
          <div className="row">
            {restaurants.map((r) => (
              <article key={r.id} className="card">
                <h3>
                  <button type="button" className="open" onClick={(e) => onOpen(menuItems.find((m) => m.restaurant.id === r.id), e.currentTarget)}>{r.name}</button>
                </h3>
                <p>{categoryNames(r.categories)}</p>
                <p>{km(r.distanceKm)} · {minutes(r.deliveryMinutes)}{r.confidence != null && ` · มั่นใจ ${pct(r.confidence)}`}</p>
                {relatednessLine(r.relatedness)}
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const root = createRoot(document.getElementById('root'));
// Loaded only at its own address: its saved scores are large, and the search page has no use for them.
if (location.pathname === '/bge-m3-vs-jev') {
  import('./comparisonPage.jsx').then(({ ComparisonPage }) => root.render(<ComparisonPage />));
} else root.render(<App />);
