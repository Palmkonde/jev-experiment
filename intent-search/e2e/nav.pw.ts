import { expect, test } from '@playwright/test';

// The restaurant page is state on '/', so the navbar link points at the URL already showing.
test('the navbar search link leaves an open restaurant', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'ค้นหาเมนู' }).fill('บัวลอย');
  await page.keyboard.press('Enter');
  await page.getByRole('region', { name: 'ผลการค้นหา' }).locator('button.open').first().click();
  await expect(page.locator('.restaurant-layout')).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'ค้นหาอาหาร' }).click();

  await expect(page.locator('.restaurant-layout')).toHaveCount(0);
});
