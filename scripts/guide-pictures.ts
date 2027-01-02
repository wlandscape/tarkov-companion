/**
 * Takes the pictures of the page "使い方" from the site itself, so that they
 * can follow every change of it. Run by hand with the map that the texts name:
 *
 *   node scripts/guide-pictures.ts
 *
 * It starts the development server with its own relay, loads the public game
 * data once, and plays through the steps in an installed Chrome, or in the
 * program in BROWSER_PATH. Names of keys only take those pictures. The frames
 * with the numbers are not part of a picture. Their places go to frames.json.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Locator, type Page } from '@playwright/test';
import { createServer } from 'vite';

const target = 'src/v2/help/pictures',
  only = process.argv.slice(2);
type Box = { x: number; y: number; width: number; height: number };
interface Scene {
  size?: [number, number];
  take: (
    page: Page,
    friend: () => Promise<Page>,
  ) => Promise<{
    /** What the picture shows. The whole window without it. */
    of?: Box;
    /** What the steps are about, in their order. */
    marks: (Locator | Box)[];
  }>;
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const button = (at: Page | Locator, name: string | RegExp) =>
  at.getByRole('button', { name, exact: typeof name === 'string' });
const tab = (page: Page, name: string) =>
  page.getByRole('tab', { name: new RegExp('^' + name) }).click();
const markOf = (page: Page, name: string) =>
  page.locator(`.leaflet-marker-pane [aria-label*="${name}"]`).first();
async function put(page: Page, tool: string, x: number, y: number) {
  await button(page.locator('.dock'), tool).click();
  const map = (await page.locator('.leaflet-container').boundingBox())!;
  await page.mouse.click(map.x + map.width * x, map.y + map.height * y);
  await wait(400);
}
/** Notices say what was done just now, and are gone when one looks at it. */
async function quiet(page: Page) {
  await page.mouse.move(700, 4);
  await wait(600);
  await page.evaluate(() => {
    for (const x of document.querySelectorAll<HTMLElement>(
      '[aria-label="通知を閉じる"]',
    ))
      x.click();
  });
  await wait(3600);
}
async function add(page: Page, ...names: string[]) {
  await tab(page, 'タスク');
  const search = page.locator('#plan-panel').getByRole('searchbox');
  for (const name of names) {
    await search.fill(name);
    await page
      .getByLabel(name + 'をレイドに追加する')
      .first()
      .click();
  }
  await search.fill('');
}

/** Leaves the map to what the picture is about. */
async function bare(page: Page) {
  const panel = page.locator('.layers');
  if (await panel.isVisible()) await button(panel, /閉じる/).click();
}
const plan = (page: Page) => page.locator('#plan-panel');
/** What asks for the level at first is not part of any step. */
const later = (page: Page) => button(plan(page), 'あとで入力する').click();
const visit = (page: Page, hash: string) =>
  page.evaluate((to) => {
    location.hash = to;
  }, hash);
/** One frame around several things. */
async function around(...parts: Locator[]): Promise<Box> {
  const boxes = await Promise.all(
    parts.map(async (p) => (await p.first().boundingBox())!),
  );
  const x = Math.min(...boxes.map((b) => b.x)),
    y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}
async function host(page: Page) {
  await visit(page, '#/friends');
  await page.locator('input[name=name]').fill('momo');
  await button(page, 'ルームを作る').click();
  return page.getByLabel('招待リンク').inputValue();
}
/** In the west of the map, from where two exits cannot be used. */
const spawn = (page: Page) => put(page, '湧いた地点', 0.16, 0.56);
const way = 'ZB-1013';

const wide: [number, number] = [1280, 800],
  low: [number, number] = [1024, 700];
/** All but the bar at the top, which is the same in every picture. */
const below = (height = 700) => ({
  x: 0,
  y: 51,
  width: 1024,
  height: height - 51,
});

const scenes: Record<string, Scene> = {
  screen: {
    take: async (page) => {
      await quiet(page);
      return {
        marks: [
          page.locator('.picker-now'),
          page.locator('.plan .tabs'),
          page.locator('.departure'),
          page.locator('.dock .toolset'),
          page.locator('.layers'),
          page.locator('.top nav'),
        ],
      };
    },
  },
  task: {
    size: low,
    take: async (page) => {
      await bare(page);
      await later(page);
      await add(page, 'Golden Swag');
      await quiet(page);
      const row = page.locator('.pick[aria-checked=true]').first();
      return {
        of: below(),
        marks: [
          plan(page).getByRole('searchbox'),
          row,
          page.locator('.leaflet-marker-pane .mark-task').first(),
          page.locator('.kit'),
        ],
      };
    },
  },
  exit: {
    take: async (page) => {
      await bare(page);
      await later(page);
      await spawn(page);
      await markOf(page, way).locator('.mark').click();
      await quiet(page);
      return {
        of: { x: 0, y: 51, width: 1280, height: 749 },
        marks: [
          page.locator('.mark-box[aria-label="湧いた地点"] .mark').first(),
          markOf(page, 'ZB-1011').locator('.mark'),
          button(page, 'この脱出地点を使う'),
        ],
      };
    },
  },
  way: {
    size: low,
    take: async (page) => {
      await bare(page);
      await later(page);
      await spawn(page);
      await markOf(page, way).locator('.mark').click();
      await button(page, 'この脱出地点を使う').click();
      await quiet(page);
      return {
        of: below(),
        marks: [page.locator('.exit-needs'), page.locator('.stops')],
      };
    },
  },
  kit: {
    size: [1024, 860],
    take: async (page) => {
      await bare(page);
      await later(page);
      await add(page, 'Golden Swag');
      await tab(page, '鍵');
      const first = page.getByRole('button', { name: /を持っている$/ }).first();
      await first.click();
      await first.evaluate((e) => e.scrollIntoView({ block: 'end' }));
      await quiet(page);
      return {
        of: below(860),
        marks: [page.locator('.kit'), page.locator('#tab-keys'), first],
      };
    },
  },
  map: {
    take: async (page) => {
      await quiet(page);
      const more = page.locator('.building > span').first();
      return {
        of: { x: 400, y: 51, width: 880, height: 749 },
        marks: [
          page.getByLabel('階', { exact: true }),
          page.locator('.layers'),
          page.locator('.compass'),
          more,
          button(page, '全体を表示'),
        ],
      };
    },
  },
  pin: {
    size: low,
    take: async (page) => {
      await bare(page);
      await later(page);
      await put(page, '現在地', 0.34, 0.38);
      await put(page, 'ピン', 0.66, 0.5);
      await page.locator('dialog input').first().fill('集合');
      await page.locator('dialog button.primary').click();
      await quiet(page);
      const dock = page.locator('.dock');
      return {
        of: below(),
        marks: [
          button(dock, 'ピン'),
          button(dock, '現在地'),
          page.locator('.leaflet-marker-pane [aria-label*="集合"] .mark'),
        ],
      };
    },
  },
  room: {
    size: low,
    take: async (page) => {
      await host(page);
      await quiet(page);
      const link = page.getByLabel('招待リンク');
      // The address of the published site, and nobody's room.
      await link.evaluate((e) => {
        (e as HTMLInputElement).value =
          'https://wlandscape.github.io/tarkov-companion/#/room/…';
      });
      return {
        of: below(),
        marks: [
          await around(link, button(page, 'コピーする')),
          await around(
            page.getByText('自分の色'),
            page.getByText('地図と一覧で、この色が'),
          ),
        ],
      };
    },
  },
  crew: {
    size: low,
    take: async (page, friend) => {
      const link = await host(page),
        other = await friend();
      await other.goto(link);
      await other.locator('dialog input[name=name]').fill('mate');
      await button(other.locator('dialog'), '参加する').click();
      for (const p of [page, other]) {
        await visit(p, '#/raid');
        await bare(p);
        await later(p);
      }
      await add(other, 'Golden Swag');
      await add(page, 'Chemical - Part 4');
      await put(other, '現在地', 0.34, 0.38);
      await quiet(page);
      return {
        of: below(),
        marks: [
          page.getByRole('group', { name: '地図と一覧に表示する人' }),
          page
            .locator('.leaflet-marker-pane .mark-task', { hasText: 'S27' })
            .first(),
          markOf(page, 'mate').locator('.mark'),
        ],
      };
    },
  },
  raid: {
    size: low,
    take: async (page) => {
      await bare(page);
      await later(page);
      await add(page, 'Golden Swag');
      await button(page, /^レイド開始/).click();
      await quiet(page);
      return {
        of: below(),
        marks: [
          page.locator('.running .clock'),
          page.locator('.live-goal').first(),
          await around(
            button(page, 'レイドを中止する'),
            button(page, 'レイドを終了して記録する'),
          ),
        ],
      };
    },
  },
  end: {
    size: low,
    take: async (page) => {
      await bare(page);
      await add(page, 'Golden Swag');
      await button(page, /^レイド開始/).click();
      await button(page, 'レイドを終了して記録する').click();
      await wait(400);
      const dialog = page.locator('dialog[open]');
      return {
        of: below(),
        marks: [dialog.locator('.segmented').first(), dialog.locator('.goals')],
      };
    },
  },
  finished: {
    size: low,
    take: async (page) => {
      await visit(page, '#/tasks/finished');
      await wait(800);
      return {
        of: below(),
        marks: [
          page.locator('.finish .segmented').first(),
          await around(
            page.locator('.finish .profile .fields'),
            page.locator('.finish .loyalty > :nth-child(4)'),
          ),
          page.locator('.finish-foot button'),
        ],
      };
    },
  },
};

// Before a local .env file: made-up rooms never go to the real server.
process.env.VITE_SUPABASE_URL = '';
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = '';
const server = await createServer({
  server: { host: '127.0.0.1', port: 4182, strictPort: true },
  logLevel: 'error',
});
await server.listen();
const site = 'http://127.0.0.1:4182/';
const browser = await chromium.launch(
  process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : { channel: 'chrome' },
);
const answers = new Map<string, Promise<string>>();
async function open([width, height]: [number, number]) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    reducedMotion: 'reduce',
  });
  await context.route(
    (url) => url.origin + '/' !== site,
    async (route) => {
      const url = route.request().url();
      if (new URL(url).hostname !== 'json.tarkov.dev') return route.abort();
      if (!answers.has(url))
        answers.set(
          url,
          fetch(url).then((r) => r.text()),
        );
      await route.fulfill({
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: await answers.get(url)!,
      });
    },
  );
  await context.addInitScript(() => {
    if (!localStorage.getItem('tarkov-companion.app2.site'))
      localStorage.setItem(
        'tarkov-companion.app2.site',
        JSON.stringify({ guided: false, mode: 'pve' }),
      );
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  return page;
}

/** Every window prepares the game data for itself. */
const ready = (page: Page) =>
  page
    .locator('.mark-box')
    .first()
    .waitFor({ state: 'attached', timeout: 40_000 });

const frames = JSON.parse(
  await readFile(join(target, 'frames.json'), 'utf8').catch(() => '{}'),
) as Record<string, unknown>;
try {
  const warm = await open([800, 600]);
  await warm.goto(site + '#/raid', { timeout: 60_000 });
  await ready(warm);
  await warm.context().close();
  const one = async ([key, { size = wide, take }]: [string, Scene]) => {
    if (only.length && !only.includes(key)) return;
    const page = await open(size);
    await page.goto(site + '#/raid', { timeout: 60_000 });
    await ready(page);
    const { of, marks } = await take(page, () => open(size));
    const view = of ?? { x: 0, y: 0, width: size[0], height: size[1] };
    const shot = await page.screenshot({ clip: view });
    // The browser also writes the smaller format.
    const webp = await page.evaluate(async (png) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + png;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d')!.drawImage(image, 0, 0);
      return canvas.toDataURL('image/webp', 0.82).split(',')[1]!;
    }, shot.toString('base64'));
    const bytes = Buffer.from(webp, 'base64');
    await writeFile(join(target, key + '.webp'), bytes);
    const part = (n: number, all: number) => Math.round((n / all) * 1000) / 10;
    frames[key] = {
      size: [Math.round(view.width), Math.round(view.height)],
      marks: await Promise.all(
        marks.map(async (m) => {
          const b = 'x' in m ? m : (await m.boundingBox())!;
          return [
            part(b.x - view.x, view.width),
            part(b.y - view.y, view.height),
            part(b.width, view.width),
            part(b.height, view.height),
          ];
        }),
      ),
    };
    console.log(key, Math.round(bytes.length / 1024) + ' KB');
    await page.context().close();
  };
  // A few at a time, each in a window of its own.
  const rest = Object.entries(scenes);
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let s = rest.shift(); s; s = rest.shift()) await one(s);
    }),
  );
} finally {
  await writeFile(
    join(target, 'frames.json'),
    JSON.stringify(frames, null, 2) + '\n',
  );
  await browser.close();
  await server.close();
}
