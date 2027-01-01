import type { Page } from '@playwright/test';
import { built, expect, fits, local, test, widths } from './page';

const pin = (page: Page) =>
  page.locator('.leaflet-marker-pane [aria-label*="ピン 1"]');

/** Presses a tool below the map, and then the middle of the map. */
async function place(page: Page, tool: string) {
  const dock = page.locator('.dock');
  await dock.getByRole('button', { name: tool, exact: true }).click();
  const map = (await page.locator('.leaflet-container').boundingBox())!;
  await page.mouse.click(map.x + map.width / 2, map.y + map.height / 2);
}

for (const width of widths)
  test(`every screen of the new version fits ${width}px`, async ({
    player,
  }) => {
    const page = await player(width);
    await page.goto(built + 'v2/');
    // The built site without a server for rooms has no screen for friends.
    const links = page.locator('.top nav a');
    await expect(links).not.toHaveCount(0);
    for (const link of (await links.all()).reverse()) {
      await link.click();
      await expect(link).toHaveAttribute('aria-current', 'page');
      await fits(page);
    }
    // A phone shows either the plan or the map.
    const map = page.getByRole('button', { name: /^地図：/ });
    if (await map.isVisible()) await map.click();
    await expect(page.locator('.leaflet-container')).toBeInViewport();
    await expect(page.locator('.leaflet-marker-pane > *')).not.toHaveCount(0);
    await fits(page);
  });

test('a raid is planned, kept over a reload, and run', async ({ player }) => {
  const page = await player();
  await page.goto(built + 'v2/');
  await page.locator('.pick:visible').first().click();
  const chosen = page.locator('.pick[aria-checked=true]:visible');
  await expect(chosen).toHaveCount(1);
  await place(page, 'ピン');
  await page.locator('dialog button.primary').click();
  await expect(pin(page)).toHaveCount(1);

  await page.reload();
  await expect(chosen).toHaveCount(1);
  await pin(page).locator('svg').first().click();
  await page.keyboard.press('Delete');
  await expect(pin(page)).toHaveCount(0);

  const start = page.getByRole('button', { name: 'レイド開始' });
  await start.click();
  await expect(start).toHaveCount(0);
  await fits(page);
});

test('two players share a room', async ({ player }) => {
  const [host, guest] = await Promise.all([player(), player()]);
  await host.goto(local + 'v2/#/friends');
  await host.locator('input[name=name]').fill('host');
  await host.getByRole('button', { name: 'ルームを作る' }).click();
  await guest.goto(await host.getByLabel('招待リンク').inputValue());
  const dialog = guest.locator('dialog');
  await dialog.locator('input[name=name]').fill('guest');
  await dialog.getByRole('button', { name: '参加する', exact: true }).click();

  await host.goto(local + 'v2/#/raid');
  await expect(host.locator('.leaflet-container')).toBeVisible();
  await place(host, '現在地');
  const shown = guest.locator('.leaflet-marker-pane [aria-label="host"]');
  await host.getByRole('button', { name: '現在地を仲間と共有' }).click();
  await expect(shown).toHaveCount(1);
  await host.close();
  await expect(shown).toHaveCount(0);
});
