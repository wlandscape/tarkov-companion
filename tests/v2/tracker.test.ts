import { afterEach, expect, it, vi } from 'vitest';
import { askTracker, news, refusals, tokenOf } from '../../src/v2/data/tracker';
import { setProgress } from '../../src/v2/logic/progress';
import { blank } from '../../src/types/raid';
import { catalog } from './fixture';

afterEach(() => void vi.unstubAllGlobals());

it('sends a token to the site it belongs to, and nowhere else', async () => {
  const asked = vi.fn(async () =>
    Response.json({ data: { tasksProgress: [] } }),
  );
  vi.stubGlobal('fetch', asked);
  for (const [text, url, mode] of [
    [
      ' abcdef0123456789 ',
      'https://tarkovtracker.io/api/v2/progress',
      undefined,
    ],
    ['PVE_abcdef0123', 'https://api.tarkovtracker.org/progress', 'pve'],
    ['PVP_abcdef0123', 'https://api.tarkovtracker.org/progress', 'regular'],
    ['SZN_abcdef0123', 'https://api.tarkovtracker.org/progress', 'season'],
  ] as const) {
    const token = tokenOf(text)!;
    expect(token.mode).toBe(mode);
    await askTracker(token);
    expect(asked).toHaveBeenLastCalledWith(
      url,
      expect.objectContaining({
        headers: { Authorization: 'Bearer ' + text.trim() },
        credentials: 'omit',
        redirect: 'error',
      }),
    );
  }
  for (const text of ['', 'short', 'two words here', 'https://site.invalid/a'])
    expect(tokenOf(text)).toBeNull();
});

it('says what to do when the other site refuses', async () => {
  const token = tokenOf('abcdef0123456789')!;
  for (const [answer, text] of [
    [() => new Response('{}', { status: 401 }), refusals.token],
    [() => new Response('{}', { status: 429 }), refusals.busy],
    [() => new Response('<html>'), refusals.other],
    [() => Response.json({ data: {} }), refusals.other],
    [() => Promise.reject(new TypeError('offline')), refusals.other],
  ] as const) {
    vi.stubGlobal('fetch', async () => answer());
    await expect(askTracker(token)).rejects.toThrow(text);
  }
});

it('adds what is new, and takes nothing back', () => {
  const book = setProgress({
    second: { status: 'done' },
    first: { counts: { bring: 4 } },
    hunt: { chosen: true },
  })(blank());
  const found = news(
    {
      playerLevel: 23,
      tasksProgress: [
        { id: 'hunt', complete: true },
        { id: 'second', complete: false },
        // Both sites also report what can no longer be done.
        { id: 'third', complete: true, failed: true },
        { id: 'bear', complete: true, invalid: true },
        { id: 'somewhere-else', complete: true },
      ],
      taskObjectivesProgress: [
        { id: 'hide', complete: true },
        { id: 'bring', complete: false, count: 2 },
        { id: 'either', complete: false, count: 1 },
      ],
    },
    catalog(),
    book,
  );
  expect(found).toEqual({
    values: {
      first: { counts: { bring: 4, hide: 3 } },
      hunt: { status: 'done', chosen: false },
    },
    done: 1,
    partly: 1,
    unknown: 1,
    level: 23,
  });
  const after = setProgress(found.values)(book);
  expect(after.progress.second!.status).toBe('done');
});
