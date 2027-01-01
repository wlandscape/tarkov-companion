import { defineConfig } from '@playwright/test';

/** The built site, and the development server. The latter opens the current
 *  version without a login, and passes the messages of rooms on. */
export const built = 'http://127.0.0.1:4180/',
  local = 'http://127.0.0.1:4181/';

const serve = (command: string, url: string) => ({
  command: `node node_modules/vite/bin/vite.js ${command} --host 127.0.0.1 --port ${new URL(url).port} --strictPort`,
  url,
  reuseExistingServer: false,
  gracefulShutdown: { signal: 'SIGTERM' as const, timeout: 3_000 },
  // Never the shared server, whatever .env.local says.
  env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
});

/** Tests in a real browser: npm run build, then npm run test:browser. They use
 *  the installed Chrome, or the program in BROWSER_PATH. */
export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  timeout: 30_000,
  use: {
    actionTimeout: 8_000,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    ...(process.env.BROWSER_PATH
      ? { launchOptions: { executablePath: process.env.BROWSER_PATH } }
      : { channel: 'chrome' }),
  },
  webServer: [serve('preview', built), serve('', local)],
});
