// Main points (spec #3, section 8.4) and the template floor (section 8.1), which follows the same rule over the labels the page shows.
import { createHash } from 'node:crypto';
import { ASPECT_NAMES } from '../lib/chips.ts';
import { ASPECTS, NOT_MENTIONED, POLARITIES } from '../lib/constants.ts';
import type { Aspect, Label, Polarity } from '../lib/types.ts';
import { textsHash } from './labeller.ts';

const MIN_MENTIONS = 3;
const MAX_BULLETS = 5;
const WORDING: Record<MainPoint['polarity'], string> = {
  positive: 'รีวิวส่วนใหญ่ชม',
  negative: 'รีวิวส่วนใหญ่ติ',
  neutral: 'รีวิวส่วนใหญ่เฉยๆ',
  mixed: 'มีทั้งชมและติ',
  split: 'ความเห็นแบ่งกัน',
};

export type AspectLabels = Partial<Record<Aspect, Label>>;
export type MainPoint = { aspect: Aspect; polarity: Polarity | 'split'; mentions: number };

// One restaurant's main points from one row of labels per review, the most mentioned first, ties in the aspect order.
export function mainPoints(rows: AspectLabels[]): MainPoint[] {
  return ASPECTS.flatMap((aspect) => {
    const said = rows.map((r) => r[aspect]).filter((l) => l && l !== NOT_MENTIONED);
    if (said.length < MIN_MENTIONS) return [];
    // In whole numbers: two thirds of 3 is exactly 2.
    const shared = POLARITIES.find((p) => said.filter((l) => l === p).length * 3 >= said.length * 2);
    return [{ aspect, polarity: shared ?? ('split' as const), mentions: said.length }];
  }).sort((a, b) => b.mentions - a.mentions);
}

export function templateBullets(rows: AspectLabels[]) {
  const bullets = mainPoints(rows).slice(0, MAX_BULLETS).map((p) => `${ASPECT_NAMES[p.aspect]}: ${WORDING[p.polarity]}`);
  return bullets.length ? bullets : ['ยังไม่มีประเด็นที่รีวิวพูดตรงกัน'];
}

// The file review-sentiment/main-points.json: every restaurant's main points, from the answer key's rows.
export function mainPointsFile(reviews: { id: string; restaurant_id: string; text: string }[], key: ({ review_id: string } & AspectLabels)[]) {
  const byId = new Map(key.map((r) => [r.review_id, r]));
  const restaurants = [...new Set(reviews.map((r) => r.restaurant_id))].map((id) => {
    const rows = reviews.filter((r) => r.restaurant_id === id).map((r) => {
      const row = byId.get(r.id);
      if (!row) throw new Error(`The answer key has no row for ${r.id}`);
      return row;
    });
    return [id, mainPoints(rows)];
  });
  return {
    inputsHash: createHash('sha256').update(JSON.stringify([textsHash(reviews), key])).digest('hex'),
    restaurants: Object.fromEntries(restaurants) as Record<string, MainPoint[]>,
  };
}
