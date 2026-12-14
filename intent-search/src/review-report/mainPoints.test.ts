import { describe, expect, it } from 'vitest';
import { mainPoints, templateBullets } from './mainPoints.ts';

// One row per review. An aspect a row leaves out is not mentioned.
const rows = (aspect: string, ...labels: string[]) => labels.map((label) => ({ [aspect]: label }));

describe('main points', () => {
  it('needs 3 mentions of an aspect: not_mentioned and a missing aspect do not count', () => {
    expect(mainPoints([...rows('taste', 'positive', 'positive', 'not_mentioned'), {}])).toEqual([]);
    expect(mainPoints(rows('taste', 'positive', 'positive', 'positive'))).toEqual([{ aspect: 'taste', polarity: 'positive', mentions: 3 }]);
  });

  it('takes the polarity that at least two thirds of the mentions share', () => {
    expect(mainPoints(rows('price', 'negative', 'negative', 'positive'))[0]!.polarity).toBe('negative');
    expect(mainPoints(rows('price', 'mixed', 'mixed', 'mixed', 'mixed', 'positive', 'neutral'))[0]!.polarity).toBe('mixed');
  });

  it('says split when no polarity reaches two thirds', () => {
    expect(mainPoints(rows('price', 'positive', 'positive', 'negative', 'negative'))[0]!.polarity).toBe('split');
    // 3 of 5 is under two thirds.
    expect(mainPoints(rows('price', 'positive', 'positive', 'positive', 'negative', 'neutral'))[0]!.polarity).toBe('split');
  });

  it('orders by mention count, ties in the aspect order', () => {
    const labels = [
      ...rows('order_accuracy', 'positive', 'positive', 'positive', 'positive'),
      ...rows('price', 'positive', 'positive', 'positive'),
      ...rows('taste', 'positive', 'positive', 'positive'),
    ];
    expect(mainPoints(labels).map((p) => p.aspect)).toEqual(['order_accuracy', 'taste', 'price']);
  });
});

describe('template floor', () => {
  it('words one bullet per main point', () => {
    const three = (aspect: string, label: string) => rows(aspect, label, label, label);
    expect(
      templateBullets([...three('taste', 'positive'), ...three('delivery_speed', 'negative'), ...three('packaging', 'neutral'), ...three('price', 'mixed'), ...rows('portion', 'positive', 'negative', 'neutral')]),
    ).toEqual([
      'รสชาติ: รีวิวส่วนใหญ่ชม',
      'ความเร็วในการส่ง: รีวิวส่วนใหญ่ติ',
      'บรรจุภัณฑ์: รีวิวส่วนใหญ่เฉยๆ',
      'ราคา: มีทั้งชมและติ',
      'ปริมาณ: ความเห็นแบ่งกัน',
    ]);
  });

  it('has at most 5 bullets, the most mentioned', () => {
    const labels = ['taste', 'delivery_speed', 'packaging', 'price', 'portion', 'order_accuracy'].flatMap((a) => rows(a, 'positive', 'positive', 'positive'));
    const bullets = templateBullets([...labels, ...rows('order_accuracy', 'positive')]);
    expect(bullets).toHaveLength(5);
    expect(bullets[0]).toBe('ความถูกต้องของออเดอร์: รีวิวส่วนใหญ่ชม');
    expect(bullets.join()).not.toContain('ปริมาณ');
  });

  it('gives the one fallback bullet with no such aspect', () => {
    expect(templateBullets([{ taste: 'positive' }])).toEqual(['ยังไม่มีประเด็นที่รีวิวพูดตรงกัน']);
  });
});
