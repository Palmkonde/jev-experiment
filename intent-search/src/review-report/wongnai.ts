// The real-review sample (spec #25): 150 Wongnai training reviews, never committed (review-sentiment/wongnai/ is gitignored).
// Run by `node review-sentiment/sheet.js wongnai`.
import { seededRandom } from '../lib/random.ts';

export type WongnaiReview = { id: string; stars: number; text: string };
export type Sampled = WongnaiReview & { source: 'stratified' | 'delivery' };

const STARS = [1, 2, 3, 4, 5];
const PER_STAR = 20; // equal per star, not in proportion: in proportion a 100 would hold one 1-star review
const DELIVERY = 50;
// research/reviews/sentiment-labeller-comparison-gaps.md section 1.3: the strict delivery words and the narrow packaging words.
const DELIVERY_AND_PACKAGING_WORDS = [
  'เดลิเวอ', 'delivery', 'ไรเดอร์', 'rider', 'grab', 'แกร็บ', 'line man', 'ไลน์แมน', 'foodpanda', 'robinhood', 'shopeefood',
  'มาส่ง', 'ส่งไว', 'ส่งช้า', 'ส่งเร็ว', 'ค่าส่ง', 'สั่งกลับบ้าน', 'แพ็ค', 'แพค', 'บรรจุ',
];

// The corpus file: `review;stars`, the review in quotes (it holds new lines). Ids are the row numbers.
export function parseWongnai(csv: string): WongnaiReview[] {
  const rows: WongnaiReview[] = [];
  let text = '';
  let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i]!;
    if (quoted) {
      if (c !== '"') text += c;
      else if (csv[i + 1] === '"') (text += '"', i++);
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ';') {
      const end = csv.indexOf('\n', i);
      rows.push({ id: `wn${rows.length}`, stars: Number(csv.slice(i + 1, end < 0 ? undefined : end)), text });
      text = '';
      if (end < 0) break;
      i = end;
    }
  }
  return rows;
}

// The same seed gives the same sample. The delivery part never repeats a review of the stratified part.
export function sampleWongnai(reviews: WongnaiReview[], seed: number): Sampled[] {
  const random = seededRandom(seed);
  const shuffled = <T,>(list: T[]) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    return a;
  };
  const drawn = STARS.flatMap((stars) => {
    const pool = reviews.filter((r) => r.stars === stars);
    if (pool.length < PER_STAR) throw new Error(`Only ${pool.length} reviews with ${stars} star(s), need ${PER_STAR}`);
    return shuffled(pool).slice(0, PER_STAR);
  });
  const taken = new Set(drawn);
  const pool = reviews.filter((r) => !taken.has(r) && DELIVERY_AND_PACKAGING_WORDS.some((w) => r.text.toLowerCase().includes(w)));
  if (pool.length < DELIVERY) throw new Error(`Only ${pool.length} reviews with delivery or packaging words, need ${DELIVERY}`);
  return [
    ...drawn.map((r) => ({ ...r, source: 'stratified' as const })),
    ...shuffled(pool).slice(0, DELIVERY).map((r) => ({ ...r, source: 'delivery' as const })),
  ];
}
