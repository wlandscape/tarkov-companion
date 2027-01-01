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

test('an open question does not block the page after going back', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built + 'v2/#/tasks');
  const nav = (name: string) => page.locator('.top nav a', { hasText: name });
  await nav('レイド').click();
  await page.locator('.pick:visible').first().click();
  await page.getByRole('button', { name: '一括クリア' }).first().click();
  await expect(page.locator('dialog')).toBeVisible();
  await page.goBack();
  await nav('設定').click();
  await expect(page).toHaveURL(/#\/settings$/);
});

test('a long card leaves the switches of a raid free', async ({ player }) => {
  const page = await player();
  await page.goto(built + 'v2/');
  await page.getByRole('button', { name: 'レイド開始' }).click();
  await place(page, 'ピン');
  await page.locator('dialog button.primary').click();
  const card = page.locator('.dock .card');
  if (!(await card.isVisible())) await pin(page).locator('svg').first().click();
  // As long as one with photographs, which the test data has none of.
  await page.addStyleTag({
    content:
      '.dock .card::after { content: ""; display: block; height: 2000px }',
  });
  const quick = (await page.locator('.quick').boundingBox())!,
    box = (await card.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(quick.y + quick.height);
  // Its button to close stays in sight, also at the end of the card.
  await card.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await card.getByRole('button', { name: '閉じる' }).click();
  await expect(card).toHaveCount(0);
});

test('a place knows its floor where all floors are shown', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built + 'v2/');
  const title = (name: string) =>
    page.locator('.sheet-title > span', { hasText: name });
  /** A free place on a floor, seen from its title. */
  const on = async (name: string) => {
    const box = (await title(name).boundingBox())!;
    return [box.x + 60, box.y + 120] as const;
  };
  const floor = page.locator('.card', { hasText: '階：' });

  // Dormitories: their floors are beside the map once they are asked for.
  // The sample tasks lie elsewhere, so the keyboard gets there first.
  await page.getByLabel('社員寮（3階建て）の詳細図を表示').press('Enter');
  await expect(title('3F')).toBeInViewport();
  await expect(title('1F')).toBeInViewport();
  await expect(page.locator('.room', { hasText: '314' })).toBeInViewport();
  await page.locator('.sheet-title.close > span').click();
  await expect(title('3F')).toHaveCount(0);

  // Factory: side by side from the start.
  await page.getByRole('button', { name: /マップを選ぶ$/ }).click();
  await page.getByRole('button', { name: /^factory/i }).click();
  await expect(title('B1')).toBeInViewport();
  await page
    .locator('.dock')
    .getByRole('button', { name: 'ピン', exact: true })
    .click();
  await page.mouse.click(...(await on('2F')));
  await page.locator('dialog button.primary').click();
  await pin(page).locator('svg').first().click();
  await expect(floor).toContainText('2F');
  await page.keyboard.press('Escape');
  await page.mouse.move(...(await on('2F')));
  await page.mouse.down();
  await page.mouse.move(...(await on('B1')), { steps: 8 });
  await page.mouse.up();
  await pin(page).locator('svg').first().click();
  await expect(floor).toContainText('B1');
  await fits(page);

  // Reserve: what is below the ground is beside the map, and the number of a
  // way up is in both places.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /マップを選ぶ$/ }).click();
  await page.getByRole('button', { name: /^reserve/i }).click();
  const gate = page.getByLabel(/^地下の出入口9：キング/);
  await expect(gate).toHaveCount(2);
  for (const one of await gate.all()) await expect(one).toBeInViewport();
  await gate.last().press('Enter');
  await expect(page.locator('.card')).toContainText('ここに出ます');
  await expect(page.locator('.mark-piece')).toHaveCount(9);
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
  // Nothing else has to be pressed.
  await expect(shown).toHaveCount(1);
  await host.getByRole('button', { name: '現在地の共有を停止' }).click();
  await expect(shown).toHaveCount(0);
  await host.getByRole('button', { name: '現在地を仲間と共有' }).click();
  await expect(shown).toHaveCount(1);
  await host.close();
  await expect(shown).toHaveCount(0);
});
