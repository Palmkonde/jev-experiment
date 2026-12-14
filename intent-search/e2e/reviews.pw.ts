import { expect, test } from '@playwright/test';

const by = (label: string, byHand = false) => ({ label, byHand });
const reviewer = (name: string) => ({ name, reviewCount: 3, averageStars: 3, flag: null });
const review = (name: string, stars: number, overall: unknown, aspects = {}, byHand = false) => ({
  id: name, stars, text: `ข้อความของ ${name}`, posted_on: '2026-10-30', reviewer: reviewer(name), overall, aspects, byHand,
});
// Canned, so the test does not depend on what the labeller said about the seed reviews.
const reply = {
  reviews: [
    review('ลูกค้าพอใจ', 5, by('positive'), { taste: by('positive'), price: by('mixed') }),
    review('ดาวสูงข้อความแย่', 4, by('negative'), { delivery_speed: by('negative') }),
    review('ดาวต่ำข้อความดี', 2, by('positive')),
    review('กลางๆ', 1, by('neutral')),
    review('ยังไม่ติดป้าย', 1, null),
    review('คนตรวจแล้ว', 3, by('neutral', true), {}, true),
  ],
  averageStars: 2.6,
  reviewCount: 5,
  starCounts: { 1: 2, 2: 1, 3: 0, 4: 1, 5: 1 },
};
const DISAGREE = 'ดาวกับข้อความไม่ตรงกัน';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/reviews?*', (route) => route.fulfill({ json: reply }));
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'ค้นหาเมนู' }).fill('บัวลอย');
  await page.keyboard.press('Enter');
  await page.getByRole('region', { name: 'ผลการค้นหา' }).locator('button.open').first().click();
});

test('a review card shows the overall polarity chip and chips for the mentioned aspects only', async ({ page }) => {
  const card = (name: string) => page.getByRole('article').filter({ hasText: `ข้อความของ ${name}` });
  await expect(card('ลูกค้าพอใจ').locator('.chip')).toHaveText(['＋ ดี', 'รสชาติ ＋', 'ราคา ±']);
  await expect(card('กลางๆ').locator('.chip')).toHaveText(['○ กลางๆ']);
  await expect(card('ยังไม่ติดป้าย').locator('.chip')).toHaveCount(0);
});

test('the stars-and-text-disagree chip shows only where the rule applies', async ({ page }) => {
  const card = (name: string) => page.getByRole('article').filter({ hasText: `ข้อความของ ${name}` });
  await expect(card('ดาวสูงข้อความแย่').locator('.chip')).toHaveText(['－ แย่', DISAGREE, 'ความเร็วในการส่ง －']);
  await expect(card('ดาวต่ำข้อความดี').locator('.chip')).toHaveText(['＋ ดี', DISAGREE]);
  await expect(page.getByText(DISAGREE)).toHaveCount(2);
});

test('the checked-by-a-person chip shows only on a review with a hand-labelled field', async ({ page }) => {
  const card = (name: string) => page.getByRole('article').filter({ hasText: `ข้อความของ ${name}` });
  await expect(card('คนตรวจแล้ว').locator('.chip')).toHaveText(['○ กลางๆ', 'ตรวจโดยคน']);
  await expect(card('กลางๆ').getByText('ตรวจโดยคน')).toHaveCount(0);
});
