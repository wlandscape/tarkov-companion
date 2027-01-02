import { expect, fits, local, test, widths } from './page';

for (const width of widths)
  test(`V1 fits ${width}px`, async ({ player }) => {
    const page = await player(width);
    await page.goto(local + 'v1/');
    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('.leaflet-container')).toBeVisible();
    await expect(
      page.getByRole('link', { name: /現行版を開く/ }),
    ).toHaveAttribute('href', '../');
    await fits(page);
  });
