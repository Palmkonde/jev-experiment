import { Fragment, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CATEGORIES, FOOD_TYPES, MIN_SPEND, PARSERS, QUESTION_OPTIONS, USER_LOCATION } from './constants.js';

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
const categoryNames = (keys) => keys.map((c) => CATEGORIES[c]).join(', ');

async function getJson(path, params) {
  const res = await fetch(`${path}?${new URLSearchParams(params)}`);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

function App() {
  const [parser, setParser] = useState('regex');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({ maxPrice: null, maxMinutes: null });
  const [status, setStatus] = useState(null);
  const [restaurant, setRestaurant] = useState(null); // the open restaurant page's header, or null on the results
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

  // `card` is the menu item card that was opened, or the first one of a recommended restaurant.
  function openRestaurant({ id, name, price, restaurant, distanceKm, deliveryMinutes }) {
    opener.current = document.activeElement;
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

  // Focusing the card that opened the page also scrolls the results back to it.
  useEffect(() => {
    if (!restaurant) opener.current?.focus();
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
      {restaurant && (
        <RestaurantPage
          restaurant={restaurant}
          basket={basket.items}
          parser={parser}
          search={status}
          onToggle={toggleItem}
          onAdd={addItems}
          onBack={() => setRestaurant(null)}
        />
      )}
      {/* Hidden, not removed, so the back button returns to the results as they were. */}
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
            {Object.keys(QUESTIONS).map((q) => <QuestionCard key={q} q={q} result={status?.result} />)}
          </aside>
          <section aria-label="ผลการค้นหา">
            {!status && <p>ยังไม่ได้ค้นหา</p>}
            {status?.loading && <p>กำลังค้นหา…</p>}
            {status?.error && <p className="error" role="alert">{status.error}</p>}
            {status?.result && <Results result={status.result} onOpen={openRestaurant} />}
          </section>
        </div>
        {status?.result && <RawPanel pairs={searchCalls(status.parser, status.result)} />}
      </div>
    </main>
  );
}

function searchCalls(parser, { raw, relatednessRaw }) {
  const parserCalls = parser === 'jev' ? [['Wanted', raw.wanted], ['Unwanted', raw.unwanted]] : [['Parser', raw]];
  return [...parserCalls, ['Relatedness', relatednessRaw]];
}

// `pairs` is [[label, { request, response } or null for a call that was not made]].
function RawPanel({ pairs }) {
  return (
    <details className="raw">
      <summary>Raw request / response</summary>
      {pairs.map(
        ([label, pair]) =>
          pair && (
            <Fragment key={label}>
              <h4>{label} request</h4>
              <pre>{JSON.stringify(pair.request, null, 2)}</pre>
              <h4>{label} response</h4>
              <pre>{JSON.stringify(pair.response, null, 2)}</pre>
            </Fragment>
          ),
      )}
    </details>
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

function Results({ result: { menuItems, restaurants }, onOpen }) {
  return (
    <>
      <h2>เมนู ({menuItems.length})</h2>
      {menuItems.length === 0 && <p>ไม่พบเมนูที่ตรง</p>}
      {menuItems.map((m) => (
        <article key={m.id} className="card">
          <h3>
            <button type="button" className="open" onClick={() => onOpen(m)}>{m.name}</button>
            <span className="price">{m.price} บาท</span>
          </h3>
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
                <h3>
                  <button type="button" className="open" onClick={() => onOpen(menuItems.find((m) => m.restaurant.id === r.id))}>{r.name}</button>
                </h3>
                <p>{categoryNames(r.categories)}</p>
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

// The reply to `query` only: nothing from the moment the query changes, and a late reply to an older one is dropped.
function useTopUps(query) {
  const [reply, setReply] = useState(null);
  useEffect(() => {
    setReply(null);
    if (!query) return;
    let current = true;
    getJson('/api/top-ups', query).then(
      (body) => current && setReply({ ...body, query }),
      (err) => current && setReply({ error: err.message, query }),
    );
    return () => {
      current = false;
    };
  }, [query]);
  return reply?.query === query ? reply : null;
}

// `search` is the last search's status: loading, error or result.
function RestaurantPage({ restaurant, basket, parser, search, onToggle, onAdd, onBack }) {
  const [menu, setMenu] = useState(null);
  useEffect(() => {
    let current = true;
    getJson('/api/menu', { restaurant: restaurant.id }).then(
      (body) => current && setMenu(body),
      (err) => current && setMenu({ error: err.message }),
    );
    return () => {
      current = false;
    };
  }, [restaurant.id]);

  const inBasket = new Set(basket.map((m) => m.id));
  const total = basket.reduce((sum, m) => sum + m.price, 0);
  // Undefined while there is no search result, and then no top-up request is sent.
  const unwanted = search.result?.answers.unwanted.chosen.filter((k) => k !== 'none');
  const topUpQuery = unwanted
    ? String(new URLSearchParams({ restaurant: restaurant.id, parser, basket: [...inBasket].join(), unwanted: unwanted.join() }))
    : null;
  const reply = useTopUps(topUpQuery);
  const toggle = (item) => {
    const label = inBasket.has(item.id) ? 'เอาออก' : 'เพิ่ม';
    return (
      <button type="button" aria-label={`${label} ${item.name}`} onClick={() => onToggle(item)}>
        {label}
      </button>
    );
  };

  return (
    <>
      <button type="button" autoFocus onClick={onBack}>← กลับไปผลการค้นหา</button>
      <h2 className="restaurant-name">{restaurant.name}</h2>
      <p>
        {categoryNames(restaurant.categories)} · {km(restaurant.distanceKm)} · {minutes(restaurant.deliveryMinutes)}
      </p>
      <div className="restaurant-layout">
        <section aria-label="เมนู">
          <h2>เมนู</h2>
          {!menu && <p>กำลังโหลดเมนู…</p>}
          {menu?.error && <p className="error" role="alert">{menu.error}</p>}
          {menu?.menuItems?.map((m) => {
            const goesWith = reply?.probabilities?.[m.id];
            return (
              <article key={m.id} className="card line">
                <div>
                  <span>{m.name} · {m.price} บาท</span>
                  {goesWith != null && (
                    <p className="calc">
                      <meter min="0" max="1" value={goesWith} aria-label={`เข้ากัน ${m.name}`} /> เข้ากัน {pct(goesWith)}
                    </p>
                  )}
                </div>
                {toggle(m)}
              </article>
            );
          })}
        </section>
        <aside className="side">
          <section className="card" aria-label="ตะกร้า">
            <h2>ตะกร้า</h2>
            <ul>
              {basket.map((m) => (
                <li key={m.id} className="line">
                  <span>{m.name} · {m.price} บาท</span>
                  {toggle(m)}
                </li>
              ))}
            </ul>
            <p role="status">
              {total} / {MIN_SPEND} บาท · {total < MIN_SPEND ? `ขาดอีก ${MIN_SPEND - total} บาท` : 'ถึงยอดขั้นต่ำแล้ว'}
            </p>
            <progress max={MIN_SPEND} value={total} aria-label="ยอดขั้นต่ำ" />
          </section>
          <section aria-label="แนะนำ">
            <h2>แนะนำ</h2>
            {basket.length === 0 ? (
              <p>เลือกเมนูใส่ตะกร้าก่อน</p>
            ) : (
              <TopUps search={search} parser={parser} reply={reply} total={total} menuItems={menu?.menuItems} onAdd={onAdd} />
            )}
            {unwanted?.length > 0 && <p>ไม่แนะนำ: {unwanted.map((t) => FOOD_TYPES[t]).join(', ')} (จากคำค้นหา)</p>}
          </section>
        </aside>
      </div>
      {reply?.raw && <RawPanel pairs={[['Goes-with', reply.raw]]} />}
    </>
  );
}

// The first line that applies wins, so the order of these returns matters.
function TopUps({ search, parser, reply, total, menuItems, onAdd }) {
  if (search.loading) return <p>กำลังค้นหา…</p>;
  if (search.error) return <p className="error" role="alert">{search.error}</p>;
  if (parser === 'jev' && !reply) return <p>กำลังถาม Jev…</p>;
  if (reply?.error) return <p className="error" role="alert">{reply.error}</p>;
  if (total >= MIN_SPEND) return <p>ถึงยอดขั้นต่ำแล้ว</p>;
  // The cards take names and prices from the menu request, so they wait for it too.
  if (!reply || !menuItems) return null;
  if (!reply.topUps.length) return <p>ไม่มีชุดเมนูที่ถึงยอดขั้นต่ำ</p>;
  return reply.topUps.map((topUp) => {
    const items = topUp.menuItemIds.map((id) => menuItems.find((m) => m.id === id));
    const label = items.length === 1 ? 'เพิ่ม' : `เพิ่มทั้ง ${items.length} เมนู`;
    return (
      <article key={topUp.menuItemIds.join()} className="card">
        <ul>
          {items.map((m) => (
            <li key={m.id}>{m.name} · {m.price} บาท</li>
          ))}
        </ul>
        <p>+{topUp.total - total} บาท · รวม {topUp.total} บาท · เกิน {topUp.total - MIN_SPEND} บาท</p>
        <button type="button" aria-label={`${label} ${items.map((m) => m.name).join(', ')}`} onClick={() => onAdd(items)}>
          {label}
        </button>
      </article>
    );
  });
}

createRoot(document.getElementById('root')).render(<App />);
