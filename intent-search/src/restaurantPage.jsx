import { useEffect, useState } from 'react';
import { FOOD_TYPES, MIN_SPEND } from './constants.js';
import { categoryNames, getJson, km, minutes, pct, RawPanel } from './shared.jsx';

function useReply(path, params) {
  const [reply, setReply] = useState(null);
  useEffect(() => {
    setReply(null);
    if (params == null) return;
    let current = true;
    getJson(path, params).then(
      (body) => current && setReply({ ...body, params }),
      (err) => current && setReply({ error: err.message, params }),
    );
    return () => {
      current = false;
    };
  }, [path, params]);
  return reply?.params === params ? reply : null;
}

export function RestaurantPage({ restaurant, basket, parser, status, showHidden, onToggle, onAdd, onBack }) {
  const menu = useReply('/api/menu', String(new URLSearchParams({ restaurant: restaurant.id })));

  const inBasket = new Set(basket.items.map((m) => m.id));
  const total = basket.items.reduce((sum, m) => sum + m.price, 0);
  const result = status.result;
  // The Regex parser gives unwanted food types; the Jev parser has none and asks about the text inside negation instead.
  const topUpParams = result
    ? String(
        new URLSearchParams({
          restaurant: restaurant.id,
          parser,
          basket: [...inBasket].join(),
          unwanted: (result.answers.unwanted?.chosen.filter((k) => k !== 'none') ?? []).join(),
          inside: result.split.inside,
        }),
      )
    : null;
  const reply = useReply('/api/top-ups', topUpParams);
  const toggleButton = (item) => {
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
                {toggleButton(m)}
              </article>
            );
          })}
        </section>
        <aside className="side">
          <section className="card" aria-label="ตะกร้า">
            <h2>ตะกร้า</h2>
            <ul>
              {basket.items.map((m) => (
                <li key={m.id} className="line">
                  <span>{m.name} · {m.price} บาท</span>
                  {toggleButton(m)}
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
            {basket.items.length === 0 ? (
              <p>เลือกเมนูใส่ตะกร้าก่อน</p>
            ) : (
              <TopUps status={status} parser={parser} reply={reply} total={total} menuItems={menu?.menuItems} onAdd={onAdd} />
            )}
          </section>
          {showHidden && reply?.dropped && (
            <section aria-label="เมนูที่ตัดออก">
              <h2>ตัดออก ({reply.dropped.length})</h2>
              {reply.dropped.map((m) => (
                <article key={m.id} className="card muted">
                  <p>{m.name} · {m.price} บาท</p>
                  <p className="calc">{m.foodTypes.map((t) => FOOD_TYPES[t]).join(', ')}</p>
                  {m.probability != null && <p className="calc">เข้ากัน {pct(m.probability)}</p>}
                  {m.unwantedProbability != null && <p className="calc">ไม่เอา {pct(m.unwantedProbability)}</p>}
                </article>
              ))}
            </section>
          )}
        </aside>
      </div>
      {reply?.raw && <RawPanel pairs={[['Goes-with', reply.raw]]} />}
    </>
  );
}

function TopUps({ status, parser, reply, total, menuItems, onAdd }) {
  if (status.loading) return <p>กำลังค้นหา…</p>;
  if (status.error) return <p className="error" role="alert">{status.error}</p>;
  if (parser === 'jev' && !reply) return <p>กำลังถาม Jev…</p>;
  if (reply?.error) return <p className="error" role="alert">{reply.error}</p>;
  if (total >= MIN_SPEND) return <p>ถึงยอดขั้นต่ำแล้ว</p>;
  if (!reply) return null;
  if (!reply.topUps.length) return <p>ไม่มีชุดเมนูที่ถึงยอดขั้นต่ำ</p>;
  if (!menuItems) return null;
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
