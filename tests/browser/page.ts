import { test as base, expect, type Page } from '@playwright/test';
import { built, local } from '../../playwright.config';
import { raw } from '../v2/answers';

export { built, expect, local };
/** Widths that people use, a phone included. */
export const widths = [1440, 1280, 1024, 390];

/** Opens windows of separate players. They reach nothing but this site and a
 *  few sample tasks. An error of a script, or anything that the page policy
 *  stops, fails the test. */
export const test = base.extend<{ player: (width?: number) => Promise<Page> }>({
  player: async ({ browser }, use) => {
    const errors: string[] = [];
    const data = raw() as Record<string, unknown>;
    await use(async (width = 1440) => {
      const context = await browser.newContext({
        viewport: { width, height: 844 },
      });
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        // Requests to other places are refused below on purpose.
        if (m.type() === 'error' && !m.text().startsWith('Failed to load'))
          errors.push(m.text());
      });
      await context.route(
        (url) => ![built, local].includes(url.origin + '/'),
        (route) => {
          const url = new URL(route.request().url());
          const name = url.pathname.split('/').pop()!;
          if (url.hostname !== 'json.tarkov.dev' || !(name in data))
            return route.abort();
          return route.fulfill({
            json: { data: data[name] },
            headers: { 'access-control-allow-origin': '*' },
          });
        },
      );
      return page;
    });
    expect(errors).toEqual([]);
  },
});

/** Nothing may stick out at the side, where nobody finds it. */
export async function fits(page: Page) {
  const beyond = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(beyond).toBeLessThanOrEqual(0);
}
