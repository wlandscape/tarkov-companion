import pkg from '../../package.json' with { type: 'json' };
import type { Page } from '@playwright/test';
import { factory, raw } from '../v2/answers';
import { built, expect, fits, local, test, widths } from './page';

const pin = (page: Page) =>
  page.locator('.leaflet-marker-pane [aria-label*="ピン 1"]');

/** Presses a tool below the map, and then the middle of the map. */
async function place(page: Page, tool: string, aside = 0) {
  const dock = page.locator('.dock');
  await dock.getByRole('button', { name: tool, exact: true }).click();
  const map = (await page.locator('.leaflet-container').boundingBox())!;
  await page.mouse.click(map.x + map.width / 2 + aside, map.y + map.height / 2);
}

for (const width of widths)
  test(`every screen of V2 fits ${width}px`, async ({ player }) => {
    const page = await player(width);
    await page.goto(built);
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
  await page.goto(built);
  await page.locator('.pick:visible').first().click();
  const chosen = page.locator('.pick[aria-checked=true]:visible');
  await expect(chosen).toHaveCount(1);
  await place(page, 'ピン');
  await page.locator('dialog button.primary').click();
  await expect(pin(page)).toHaveCount(1);

  await page.goto(built + 'v2/#/raid');
  await expect(page).toHaveURL(built + '#/raid');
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

test('the guide leads to an exit and leaves the map free', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built);
  const guide = page.getByRole('region', { name: '使い方の案内' }),
    map = page.locator('.leaflet-container');
  const before = (await map.boundingBox())!,
    over = (await guide.boundingBox())!;
  expect(over.y + over.height).toBeLessThanOrEqual(before.y);
  await guide.getByRole('button', { name: '地図に置く' }).click();
  await page.mouse.click(
    before.x + before.width / 2,
    before.y + before.height / 2,
  );
  await expect(guide).toContainText('候補は');
  // The candidates are marked on the map for a moment.
  const exit = page
    .locator('.leaflet-marker-pane .mark-exit:not(.shut)')
    .first();
  expect(
    await exit.evaluate((e) => getComputedStyle(e, '::after').animationName),
  ).toBe('call');
  await exit.click();
  await page.getByRole('button', { name: 'この脱出地点を使う' }).click();
  // Two lines at most on a wide screen.
  expect((await guide.boundingBox())!.height).toBeLessThanOrEqual(60);
  await expect(guide.locator('[aria-current=step]')).toContainText(
    '方法を確認する',
  );
  await guide.getByLabel('今後は表示しない').check();
  await guide.getByRole('button', { name: '案内を閉じる' }).click();
  await expect(guide).toHaveCount(0);
  await expect
    .poll(async () => (await map.boundingBox())!.height)
    .toBeGreaterThan(before.height);
  await page.reload();
  await expect(map).toBeVisible();
  await expect(guide).toHaveCount(0);
  // The page with the pictures starts it again.
  await page.getByRole('link', { name: '使い方', exact: true }).click();
  await page
    .getByRole('link', { name: /脱出地点を決める/ })
    .first()
    .click();
  await page.getByRole('button', { name: '地図で順番に試す' }).click();
  await expect(guide).toBeVisible();
});

for (const width of widths)
  test(`the pictures of how to use V2 fit ${width}px`, async ({ player }) => {
    const page = await player(width);
    await page.goto(built + '#/help');
    const topics = page
      .getByRole('navigation', { name: '使い方の項目' })
      .getByRole('link');
    await expect(topics).toHaveCount(10);
    for (const topic of await topics.all()) {
      await topic.click();
      await expect(page.locator('.help h1')).toHaveText(
        (await topic.textContent())!,
      );
      await expect
        .poll(() =>
          page.evaluate(() =>
            [...document.querySelectorAll<HTMLImageElement>('.help img')].every(
              (i) => i.naturalWidth > 1000,
            ),
          ),
        )
        .toBe(true);
      await fits(page);
      expect(
        await page
          .locator('.help article')
          .evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollTop]),
      ).toEqual([0, 0]);
    }
  });

test('the closest task to the start does not cover the map', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built);
  const map = page.locator('.leaflet-container'),
    advice = page.getByRole('group', { name: 'いちばん近いタスク' });
  await page.getByLabel('first nameをレイドに追加する').click();
  await place(page, '湧いた地点');
  await expect(advice).toContainText('first name');
  // The place is announced where it is, and the list is beside the map.
  await expect(page.locator('.wave')).toHaveCount(1);
  expect(
    await page
      .locator('.wave')
      .evaluate((e: HTMLElement) => [e.offsetWidth, e.offsetHeight]),
  ).toEqual([0, 0]);
  const list = (await advice.boundingBox())!;
  expect(list.x + list.width).toBeLessThanOrEqual((await map.boundingBox())!.x);
  await advice.getByRole('button', { name: '通知を閉じる' }).click();
  await expect(advice).toHaveCount(0);
  await expect(page.locator('.wave')).toHaveCount(0);

  // Without the plan it is on the map, and what it is about moves aside.
  await page.getByRole('button', { name: '計画を隠す' }).click();
  const box = (await map.boundingBox())!;
  await page
    .locator('.dock')
    .getByRole('button', { name: '湧いた地点', exact: true })
    .click();
  await page.mouse.click(box.x + 300, box.y + 150);
  const mark = page.locator('.mark-box[aria-label="湧いた地点"] .mark');
  await expect
    .poll(async () => {
      const m = (await mark.boundingBox())!,
        over = (await advice.boundingBox())!;
      return m.x > over.x + over.width || m.y > over.y + over.height;
    })
    .toBe(true);
});

test('an open question does not block the page after going back', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built + '#/tasks');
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
  await page.goto(built);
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

test('a mark opens where it is seen, and its card hides neither it nor others', async ({
  player,
}) => {
  const page = await player(1280);
  await page.goto(built);
  const marks = page.locator('.leaflet-marker-pane .mark-box:has(.mark)');
  await expect(marks).not.toHaveCount(0);
  const card = page.locator('.dock .card');
  /** Where a mark can be pressed, unless others lie above it. */
  const look = (mark: (typeof all)[number]) =>
    mark.evaluate((el) => {
      const r = el.querySelector('.mark')!.getBoundingClientRect();
      for (const at of [0.5, 0.2, 0.8])
        for (const to of [0.5, 0.2, 0.8]) {
          const x = r.x + r.width * at,
            y = r.y + r.height * to;
          if (el.contains(document.elementFromPoint(x, y))) return { x, y };
        }
      return { x: 0, y: 0 };
    });
  const all = await marks.all();
  const name = async (mark: (typeof all)[number]) =>
    (await mark.getAttribute('aria-label'))!;
  let pressed = 0;
  for (const mark of all) {
    const { x, y } = await look(mark);
    if (x && pressed < 8) {
      pressed++;
      await page.mouse.click(x, y);
      const title = await card.locator('h3').first().innerText();
      expect(await name(mark)).toContain(title);
      // The map makes way in a moment, and goes back afterwards.
      await expect
        .poll(async () => {
          const m = (await mark.locator('.mark').boundingBox())!,
            c = (await card.boundingBox())!;
          return m.x + m.width / 2 < c.x || m.x + m.width / 2 > c.x + c.width;
        })
        .toBe(true);
      await page.keyboard.press('Escape');
      await expect(card).toHaveCount(0);
      await expect
        .poll(async () => Math.abs((await look(mark)).x - x))
        .toBeLessThan(2);
    }
  }
  expect(pressed).toBeGreaterThan(5);

  // Seen from afar, marks lie on each other. The card lists all of them.
  for (let i = 0; i < 3; i++)
    await page.getByRole('button', { name: '縮小' }).click();
  const rows = page.locator('.pile button');
  for (const mark of all) {
    await mark.press('Enter');
    await expect(card).toBeVisible();
    if (await rows.count()) break;
    await page.keyboard.press('Escape');
  }
  const other = rows.and(page.locator('[aria-pressed=false]')).first(),
    title = await other.innerText();
  await other.click();
  const row = rows.and(page.locator('[aria-pressed=true]'));
  await expect(row).toHaveText(title);
  await expect(card.locator('h3').first()).toHaveText(title);
  await expect(row).toBeInViewport({ ratio: 1 });
  await fits(page);
});

test('the dark variant of The Lab is opened from it, with the same drawing', async ({
  player,
}) => {
  const page = await player();
  const { maps } = raw() as { maps: { maps: Record<string, object> } };
  for (const key of ['the-lab', 'the-lab-dark'])
    maps.maps[key] = {
      ...maps.maps[factory],
      id: key,
      name: key,
      normalizedName: key,
    };
  await page.route('https://json.tarkov.dev/*/maps', (route) =>
    route.fulfill({
      json: { data: maps },
      headers: { 'access-control-allow-origin': '*' },
    }),
  );
  await page.goto(built);
  const now = page.locator('.picker-now');
  await now.click();
  await expect(page.locator('.picker-list')).not.toContainText('dark');
  await page.locator('.picker-list button', { hasText: 'the-lab' }).click();
  for (const [button, name] of [
    ['The Lab(dark)に切り替える', 'The Lab(dark)'],
    ['通常のthe-labに戻す', 'the-lab'],
    ['The Lab(dark)に切り替える', 'The Lab(dark)'],
  ] as const) {
    await page.getByRole('button', { name: button }).click();
    await expect(now).toContainText(name);
    await expect(page.locator('.drawing image').first()).toBeAttached();
    // The address of the picture that was there before ends with it.
    await page.waitForTimeout(400);
    await expect(page.getByText('地図画像を表示できません')).toHaveCount(0);
  }
});
test('a place knows its floor where all floors are shown', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built);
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

test('a pin goes where the map is pressed, also on the name of a mark', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built);
  const name = page.locator('.leaflet-marker-pane .mark-name:visible').first();
  await expect(name).toBeInViewport();
  const { x, y, width, height } = (await name.boundingBox())!,
    at = [x + width - 6, y + height / 2] as const;
  await page
    .locator('.dock')
    .getByRole('button', { name: 'ピン', exact: true })
    .click();
  await page.mouse.click(...at);
  await page.locator('dialog button.primary').click();
  // It drops onto the place, and stays there.
  await expect(page.locator('.landed')).toHaveCount(0);
  const put = (await pin(page).locator('.mark').first().boundingBox())!;
  expect(Math.abs(put.x + put.width / 2 - at[0])).toBeLessThan(3);
  expect(Math.abs(put.y + put.height / 2 - at[1])).toBeLessThan(3);
});

/** Whether all of a mark is on the map that is seen. */
const seen = (page: Page, mark: string) =>
  page.evaluate((label) => {
    const el = document.querySelector(
        `.mark-box[aria-label^="${label}"] .mark`,
      ),
      map = document.querySelector('.canvas')!.getBoundingClientRect(),
      r = el?.getBoundingClientRect();
    return (
      !!r &&
      r.left > map.left &&
      r.right < map.right &&
      r.top > map.top &&
      r.bottom < map.bottom
    );
  }, mark);

test('the place of a task is shown, whatever the map showed before', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built);
  await page.getByRole('button', { name: /マップを選ぶ$/ }).click();
  await page.getByRole('button', { name: /^reserve/i }).click();
  const sight = page.locator('.mark-box:has(.mark-landmark)').first(),
    title = (await sight.getAttribute('aria-label'))!;
  await sight.press('Enter');
  const card = page.locator('.dock .card');
  await expect(card).toContainText(title);
  // The task is on another map, where the card of this one is of no use.
  await page.goto(built + 'v2/#/tasks/first');
  await page.getByRole('button', { name: /の地点を見る/ }).click();
  await expect(card).toContainText('first name');
  await expect.poll(() => seen(page, 'P')).toBe(true);
  // A card does not turn into the one of another place on the next map.
  await page.locator('.mark-box[aria-label="Crossroads"]').press('Enter');
  await expect(card).toContainText('Crossroads');
  await page.getByRole('button', { name: /マップを選ぶ$/ }).click();
  await page.getByRole('button', { name: /^reserve/i }).click();
  await expect(page.locator('.mark-box[aria-label^="D-2"]')).toHaveCount(2);
  await expect(card).toHaveCount(0);
});

test('the map gets to the last place that was asked for', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built);
  await expect(page.locator('.mark-box').first()).toBeAttached();
  await page.getByRole('tab', { name: 'マップ情報' }).click();
  const mark = page.locator('.mark-box[aria-label^="Old Road"] .mark');
  /** Where the second place ends up, pressed this long after the first. */
  const after = async (wait: number) => {
    await page.getByRole('button', { name: '全体を表示' }).click();
    await page.waitForTimeout(400);
    await page.evaluate((wait) => {
      const press = (name: string) =>
        [...document.querySelectorAll<HTMLElement>('.item button.plain')]
          .find((b) => b.innerText.startsWith(name))!
          .click();
      press('Crossroads');
      setTimeout(() => press('Old Road'), wait);
    }, wait);
    await page.waitForTimeout(wait + 600);
    const { x, y } = (await mark.boundingBox())!;
    return { x: Math.round(x), y: Math.round(y) };
  };
  const calm = await after(700);
  // The map still moves to the first one.
  for (const wait of [20, 60, 120, 200]) {
    const { x, y } = await after(wait);
    expect(Math.hypot(x - calm.x, y - calm.y), wait + ' ms').toBeLessThan(4);
  }
});

test('an exit that has to be opened first shows where and how', async ({
  player,
}) => {
  const page = await player(1366);
  await page.goto(built);
  await page.getByRole('button', { name: /マップを選ぶ$/ }).click();
  await page.getByRole('button', { name: /^reserve/i }).click();
  await page.getByLabel(/^脱出地点/).selectOption('D-2');
  const steps = page.getByRole('region', { name: '「D-2」を使うための手順' });
  await expect(steps.locator('li')).toHaveCount(3);
  await expect(steps).toBeInViewport({ ratio: 1 });
  // Both places are in view, above the steps.
  for (const name of ['D-2の電源', 'D-2（'])
    await expect.poll(() => seen(page, name)).toBe(true);
  const top = (await steps.boundingBox())!.y;
  for (const mark of await page.locator('.mark-box:has(.tile.dark)').all()) {
    const box = (await mark.locator('.mark').boundingBox())!;
    expect(box.y + box.height).toBeLessThan(top);
  }
  await fits(page);
  // The button leads to a place, and the raid begins with the whole map.
  await page.getByRole('button', { name: 'レイド開始' }).click();
  await expect(steps).toHaveCount(0);
  await page.getByRole('button', { name: '手順の場所と写真を見る' }).click();
  await expect(steps).toBeVisible();
  await steps.getByRole('button', { name: '手順を閉じる' }).click();
  await expect(steps).toHaveCount(0);
});

test('two players share a room', async ({ player }) => {
  const [host, guest] = await Promise.all([player(), player()]);
  await host.goto(local + '#/friends');
  await host.locator('input[name=name]').fill('host');
  await host.getByRole('button', { name: 'ルームを作る' }).click();
  const invite = await host.getByLabel('招待リンク').inputValue();
  expect(invite.startsWith(local + '#/room/')).toBe(true);
  // A bookmark sent before the move must reach the same confirmation dialog.
  await guest.goto(invite.replace(local, local + 'v2/'));
  const dialog = guest.locator('dialog');
  await dialog.locator('input[name=name]').fill('guest');
  await dialog.getByRole('button', { name: '参加する', exact: true }).click();

  for (const page of [host, guest]) {
    await page.goto(local + '#/raid');
    await expect(page.locator('.leaflet-container')).toBeVisible();
  }
  await guest.goto(local + '#/tasks');
  await place(host, '現在地');
  const shown = guest.locator('.leaflet-marker-pane [aria-label="host"]');
  // Nothing else has to be pressed.
  await expect(shown).toHaveCount(1);
  // The guest was not looking at the map, and is told as soon as they are.
  const news = guest.locator('.wave[data-look=friend]');
  await expect(news).toHaveCount(0);
  await guest.goto(local + '#/raid');
  await expect(news).toHaveCount(1);
  // The rings are round and around the mark only if this takes no room.
  expect(
    await news.evaluate((e: HTMLElement) => [e.offsetWidth, e.offsetHeight]),
  ).toEqual([0, 0]);
  await expect(news).toHaveCount(0);
  // Zoomed in somewhere else, an arrow points there.
  await guest
    .locator('.leaflet-container')
    .hover({ position: { x: 20, y: 200 } });
  for (let i = 0; i < 4; i++) {
    await guest.mouse.wheel(0, -500);
    await guest.waitForTimeout(150);
  }
  await expect(shown).not.toBeInViewport();
  await place(host, '現在地', 40);
  await expect(guest.locator('.wave.beyond[data-look=friend]')).toContainText(
    'host',
  );
  await host.getByRole('button', { name: '現在地の共有を停止' }).click();
  await expect(shown).toHaveCount(0);
  await host.getByRole('button', { name: '現在地を仲間と共有' }).click();
  await expect(shown).toHaveCount(1);
  await host.close();
  await expect(shown).toHaveCount(0);
});

test('old links lead to V2 settings and the legacy app remains accessible', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built + 'v2/?source=bookmark#/settings');
  await expect(page).toHaveURL(built + '?source=bookmark#/settings');
  await expect(page.locator('.app-version')).toContainText('v' + pkg.version);
  await page.getByRole('link', { name: '旧版V1を開く' }).click();
  await expect(page).toHaveURL(built + 'v1/');
  // Production V1 refuses to start without its Supabase settings.
  await expect(
    page.getByText('公開版には Supabase の接続設定が必要です。'),
  ).toBeVisible();
});

test('V2 opens offline from both addresses without caching V1', async ({
  player,
}) => {
  const page = await player();
  await page.goto(built + '#/settings');
  await expect(page.locator('.app-version')).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.context().setOffline(true);
  await page.goto(built + 'v2/#/settings');
  await expect(page).toHaveURL(built + '#/settings');
  await expect(page.locator('.app-version')).toBeVisible();
  await page.reload();
  await expect(page.locator('.app-version')).toBeVisible();
  expect(await page.evaluate(async () => !!(await caches.match('./v1/')))).toBe(
    false,
  );
});
