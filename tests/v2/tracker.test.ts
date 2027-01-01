import { afterEach, expect, it, vi } from 'vitest';
import {
  askTracker,
  isOther,
  isToken,
  news,
  refusals,
} from '../../src/v2/data/tracker';
import { setProgress } from '../../src/v2/logic/progress';
import { blank } from '../../src/types/raid';
import { catalog } from './fixture';

afterEach(() => void vi.unstubAllGlobals());

it('sends a token to one place only, and knows those of the other site', async () => {
  const asked = vi.fn(async () =>
    Response.json({ data: { tasksProgress: [] } }),
  );
  vi.stubGlobal('fetch', asked);
  await askTracker('abcdef0123456789');
  expect(asked).toHaveBeenCalledExactlyOnceWith(
    'https://tarkovtracker.io/api/v2/progress',
    expect.objectContaining({
      headers: { Authorization: 'Bearer abcdef0123456789' },
      credentials: 'omit',
      redirect: 'error',
    }),
  );
  expect(isToken('abcdef0123456789')).toBe(true);
  for (const text of ['', 'short', 'two words here', 'https://site.invalid/a'])
    expect(isToken(text)).toBe(false);
  for (const text of ['PVE_abc', 'PVP_abc', 'SZN_abc'])
    expect(isOther(text)).toBe(true);
  expect(isOther('PVEabc')).toBe(false);
});

it('says what to do when the other site refuses', async () => {
  for (const [answer, text] of [
    [() => new Response('{}', { status: 401 }), refusals.token],
    [() => new Response('{}', { status: 429 }), refusals.busy],
    [() => new Response('<html>'), refusals.other],
    [() => Response.json({ data: {} }), refusals.other],
    [() => Promise.reject(new TypeError('offline')), refusals.other],
  ] as const) {
    vi.stubGlobal('fetch', async () => answer());
    await expect(askTracker('abcdef0123456789')).rejects.toThrow(text);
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
        // It also reports what can no longer be done.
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
