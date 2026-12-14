import { useState } from 'react';
import { aspectChips, disagrees, polarityText } from '../lib/chips.ts';
import { MIN_REVIEWS_FOR_SUMMARY } from '../lib/constants.ts';
import type { Review, ReviewsReply, Stars } from '../lib/types.ts';

const STAR_CHOICES: Stars[] = [5, 4, 3, 2, 1];
// timeZone UTC: posted_on is a date alone, which must not move a day with the reader's time zone.
const thaiDate = (date: string) => new Date(date).toLocaleDateString('th-TH', { dateStyle: 'medium', timeZone: 'UTC' });

function StarRow({ value }: { value: number }) {
  return (
    <span className="stars" role="img" aria-label={`${value} จาก 5 ดาว`}>
      {'★'.repeat(value) + '☆'.repeat(5 - value)}
    </span>
  );
}

// The strip across the top of the restaurant page. reply is null while it loads.
export function ReviewStrip({ reply }: { reply: (Partial<ReviewsReply> & { error?: string }) | null }) {
  if (!reply) return <p>กำลังโหลดรีวิว…</p>;
  if (reply.error) return <p className="error" role="alert">{reply.error}</p>;
  const { averageStars, reviewCount, starCounts } = reply as ReviewsReply;
  return (
    <section className="card review-strip" aria-label="คะแนนรีวิว">
      {averageStars == null ? (
        <p>ยังไม่มีรีวิว</p>
      ) : (
        <>
          <div>
            <p className="average">{averageStars.toFixed(1)}</p>
            <StarRow value={Math.round(averageStars)} />
            <p>{reviewCount} รีวิว</p>
          </div>
          <ul className="star-graph">
            {STAR_CHOICES.map((s) => (
              <li key={s}>
                <span>{s} ★</span>
                <meter min="0" max={reviewCount} value={starCounts[s]} aria-label={`${s} ดาว`} />
                <span>{starCounts[s]}</span>
              </li>
            ))}
          </ul>
          {reviewCount < MIN_REVIEWS_FOR_SUMMARY && <p>รีวิวน้อยเกินไปที่จะสรุป</p>}
        </>
      )}
      <p className="calc note">รีวิวทั้งหมดเป็นข้อมูลสมมติสำหรับต้นแบบนี้</p>
    </section>
  );
}

// The reviews, in the order the API gives them (newest first), with the star filter.
export function ReviewList({ reviews, starCounts }: Pick<ReviewsReply, 'reviews' | 'starCounts'>) {
  const [star, setStar] = useState<Stars | null>(null);
  const shown = star == null ? reviews : reviews.filter((r) => r.stars === star);
  const choice = (value: Stars | null, label: string, count: number) => (
    <button key={label} type="button" aria-pressed={star === value} onClick={() => setStar(star === value ? null : value)}>
      {label} ({count})
    </button>
  );
  return (
    <section aria-label="รีวิว">
      <h2>รีวิว</h2>
      <div className="star-filter" role="group" aria-label="กรองตามดาว">
        {choice(null, 'ทั้งหมด', reviews.length)}
        {STAR_CHOICES.map((s) => choice(s, `${s} ★`, starCounts[s]))}
      </div>
      {shown.length === 0 && <p>ไม่มีรีวิว {star} ดาว</p>}
      {shown.map((r) => <ReviewCard key={r.id} review={r} />)}
    </section>
  );
}

function ReviewCard({ review: { stars, text, posted_on, reviewer, overall, aspects, byHand } }: { review: Review }) {
  const mentioned = aspectChips(aspects);
  return (
    <article className="card">
      <p className="calc">
        <strong>{reviewer.name}</strong> · {reviewer.reviewCount} รีวิว · เฉลี่ย {reviewer.averageStars.toFixed(1)} ★ ·{' '}
        <time dateTime={posted_on}>{thaiDate(posted_on)}</time>
      </p>
      <p>
        <StarRow value={stars} />
        {overall && <span className={`chip ${overall.label}`}>{polarityText(overall.label)}</span>}
        {/* A reviewer reviews a restaurant once, so their review count is how many restaurants they reviewed. */}
        {reviewer.flag && <span className="flag">⚑ ให้ {reviewer.flag} ดาวทุกร้าน ({reviewer.reviewCount} ร้าน)</span>}
        {disagrees(stars, overall) && <span className="chip warn">ดาวกับข้อความไม่ตรงกัน</span>}
        {byHand && <span className="chip by-hand">ตรวจโดยคน</span>}
      </p>
      <p>{text}</p>
      {mentioned.length > 0 && (
        <p className="aspect-chips">
          {mentioned.map((c) => <span key={c.aspect} className={`chip ${c.polarity}`}>{c.text}</span>)}
        </p>
      )}
    </article>
  );
}
