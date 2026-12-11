// What a review card's chips say (spec #3, section 6). A sign and a word on each, so colour is never the only cue.
import { ASPECTS } from '../review-report/scoring.ts';
import type { Aspect, Polarity, Review, ReviewLabel, Stars } from './types.ts';

const POLARITY_CHIPS: Record<Polarity, { sign: string; word: string }> = {
  positive: { sign: '＋', word: 'ดี' },
  negative: { sign: '－', word: 'แย่' },
  neutral: { sign: '○', word: 'กลางๆ' },
  mixed: { sign: '±', word: 'ผสม' },
};
const ASPECT_NAMES: Record<Aspect, string> = {
  taste: 'รสชาติ',
  delivery_speed: 'ความเร็วในการส่ง',
  packaging: 'บรรจุภัณฑ์',
  price: 'ราคา',
  portion: 'ปริมาณ',
  order_accuracy: 'ความถูกต้องของออเดอร์',
};

export const polarityText = (polarity: Polarity) => `${POLARITY_CHIPS[polarity].sign} ${POLARITY_CHIPS[polarity].word}`;

export const aspectChips = (aspects: Review['aspects']) =>
  ASPECTS.flatMap((aspect) => {
    const polarity = aspects[aspect]?.label;
    return polarity ? [{ aspect, polarity, text: `${ASPECT_NAMES[aspect]} ${POLARITY_CHIPS[polarity].sign}` }] : [];
  });

export const disagrees = (stars: Stars, overall: ReviewLabel | null) =>
  (stars >= 4 && overall?.label === 'negative') || (stars <= 2 && overall?.label === 'positive');
