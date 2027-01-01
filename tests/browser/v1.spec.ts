import { expect, fits, local, test, widths } from './page';

for (const width of widths)
  test(`the current version fits ${width}px`, async ({ player }) => {
    const page = await player(width);
    await page.goto(local);
    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('.leaflet-container')).toBeVisible();
    await fits(page);
  });
