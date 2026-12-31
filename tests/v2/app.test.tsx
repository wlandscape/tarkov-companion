// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { StrictMode } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRuntime } from '../../src/app/runtime';
import { backup, bookKey } from '../../src/repositories/book';
import { blank, bookSchema } from '../../src/types/raid';
import { App } from '../../src/v2/App';
import { localKey } from '../../src/v2/data/store';
import { setProgress } from '../../src/v2/logic/progress';
import { raw } from './fixture';

const stored = vi.hoisted(() => new Map<string, unknown>());
vi.mock('../../src/repositories/cache', () => ({
  cache: async (key: string, value?: unknown) => {
    if (value !== undefined) stored.set(key, value);
    return stored.get(key);
  },
}));

let online = true,
  pictures = true;
const requests: string[] = [];
beforeEach(() => {
  localStorage.clear();
  stored.clear();
  requests.length = 0;
  online = pictures = true;
  location.hash = '';
  vi.stubGlobal('innerWidth', 1440);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  URL.createObjectURL = () => 'blob:drawing';
  URL.revokeObjectURL = () => {};
  const data: Record<string, unknown> = raw();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      requests.push(input);
      const drawing = /(\w+)\.svg/.exec(input)?.[1];
      if (drawing) {
        if (!pictures) throw Error('offline');
        return new Response(
          readFileSync('src/v2/map/drawings/' + drawing + '.svg', 'utf8'),
        );
      }
      if (!online) throw Error('offline');
      return Response.json({ data: data[input.split('/').at(-1)!] });
    }),
  );
  for (const [key, value] of [
    ['clientWidth', 900],
    ['clientHeight', 600],
  ] as const)
    Object.defineProperty(HTMLElement.prototype, key, {
      value,
      configurable: true,
    });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const saved = () =>
  bookSchema.parse(JSON.parse(localStorage[localKey('book', 'regular')]));
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));
const visit = (hash: string) =>
  act(async () => {
    location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
async function open() {
  const runtime = await createRuntime({ mode: 'local' });
  await act(async () => {
    render(
      <StrictMode>
        <App runtime={runtime} />
      </StrictMode>,
    );
  });
}
const ready = () => screen.findByLabelText('first name をこのレイドに入れる');

it('plans, runs and records a raid without touching the current records', async () => {
  const old = JSON.stringify(blank());
  localStorage[bookKey('regular')] = old;
  await open();
  fireEvent.click(await ready());
  // Choosing is a plan; the trader still has to hand out the task.
  expect(saved().progress.first?.status).toBe('open');
  press('受注した');
  expect(screen.queryByText(/未受注のタスク/)).toBeNull();
  expect(saved().progress.first).toMatchObject({
    status: 'active',
    chosen: true,
  });
  // The same letter stands in the list and on the map.
  expect(document.querySelector('.mark-task')?.textContent).toBe('A');
  fireEvent.click(screen.getByRole('tab', { name: /^持ち物/ }));
  fireEvent.click(screen.getByLabelText('金のネックレス ×3 を用意した'));
  expect(saved().checklist).toEqual([
    { name: '金のネックレス ×3', done: true },
  ]);
  press(/^レイド開始/);
  expect(saved().start).toBeTypeOf('number');
  for (let i = 0; i < 3; i++)
    fireEvent.click(screen.getAllByRole('button', { name: '1 増やす' })[0]!);
  expect(saved().progress.first?.counts).toEqual({ hide: 3 });
  press('レイドを終えて記録する');
  const dialog = document.querySelector('dialog')!;
  fireEvent.click(
    within(dialog).getByLabelText('トレーダーに報告してタスクを完了にする'),
  );
  fireEvent.click(
    within(dialog).getByRole('button', { name: '記録して終える' }),
  );
  expect(saved()).toMatchObject({ start: null, checklist: [] });
  expect(saved().progress.first?.status).toBe('done');
  press(/^元に戻す: レイド/);
  expect(saved().progress.first?.status).toBe('active');
  expect(localStorage[bookKey('regular')]).toBe(old);
});
it('shows the bundled drawing with its author and license', async () => {
  await open();
  await waitFor(() => expect(document.querySelector('.drawing')).toBeTruthy());
  expect(
    screen
      .getByRole('link', { name: '地図 Shebuka ほか' })
      .getAttribute('href'),
  ).toBe('https://github.com/the-hideout/tarkov-dev-svg-maps');
  expect(screen.getByRole('link', { name: 'CC BY-NC-SA 4.0' })).toBeTruthy();
  const floor = screen.getByLabelText('階') as HTMLSelectElement;
  expect([...floor.options].map((o) => o.text)).toEqual([
    '全部の階',
    'B1',
    '1F',
    '2F',
    '3F',
  ]);
  // One download serves every floor.
  await act(async () => {
    fireEvent.change(floor, { target: { value: '3F' } });
  });
  expect(document.querySelector('.drawing')).toBeTruthy();
  expect(requests.filter((r) => r.includes('.svg')).length).toBeLessThanOrEqual(
    1,
  );
});
it('finds, completes and restores tasks from the list', async () => {
  await open();
  await ready();
  await visit('#/tasks/third');
  expect(screen.getByRole('heading', { name: 'third name' })).toBeTruthy();
  // Finishing a later task also finishes the ones that must come before it.
  fireEvent.click(
    within(screen.getByRole('group', { name: /状態$/ })).getByRole('button', {
      name: '完了',
    }),
  );
  expect(
    ['first', 'second', 'third'].map((id) => saved().progress[id]?.status),
  ).toEqual(['done', 'done', 'done']);
  press(/^元に戻す/);
  expect(saved().progress).toEqual({});
});
it('tells tasks for one faction apart', async () => {
  await open();
  await ready();
  await visit('#/tasks');
  const name = (text: string) =>
    screen.getAllByText(text, { exact: false, selector: '.result-name' })[0]!
      .textContent;
  expect(name('bear name')).toBe('bear nameBEAR');
  expect(name('first name')).toBe('first nameKappa');
});
it('shows Kappa as a separate view with its own checks', async () => {
  localStorage[bookKey('regular')] = JSON.stringify(
    setProgress({ third: { status: 'done' } })(blank()),
  );
  await open();
  await ready();
  await visit('#/tasks/kappa');
  expect(
    screen.getByRole('heading', { name: 'Kappa コンテナまで' }),
  ).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/おもちゃ/));
  expect(Object.values(saved().progress).some((p) => p.counts.toy === 1)).toBe(
    true,
  );
});
it('offers another try when the game data cannot be loaded', async () => {
  online = false;
  await open();
  const retry = await screen.findByRole('button', {
    name: /もう一度|再取得|取得/,
  });
  online = true;
  await act(async () => {
    fireEvent.click(retry);
  });
  expect(await ready()).toBeTruthy();
});
it('opens without login in production and asks only for public data', async () => {
  vi.stubEnv('PROD', true);
  await open();
  expect(await ready()).toBeTruthy();
  expect(document.querySelector('input[type=password]')).toBeNull();
  expect(
    within(screen.getByRole('navigation', { name: '画面' }))
      .getAllByRole('link')
      .map((a) => a.textContent),
  ).toEqual(['レイド', 'タスク', '設定']);
  // A saved link to the friends screen leads to the raid.
  await visit('#/friends');
  expect(await ready()).toBeTruthy();
  expect(
    requests.filter(
      (r) => !r.includes('.svg') && !r.startsWith('https://json.tarkov.dev/'),
    ),
  ).toEqual([]);
  vi.unstubAllEnvs();
});
const pin = {
  id: crypto.randomUUID(),
  name: '復元したピン',
  color: 'amber',
  mapId: 'm',
  x: 1,
  y: 2,
  createdBy: 'me',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  floor: '1F',
  icon: 'pin',
  temporary: false,
  shared: false,
  note: '',
} as const;
it.each([true, false])(
  'restores one part on top of what another tab saved (told: %s)',
  async (told) => {
    const key = localKey('book', 'regular');
    await open();
    await ready();
    await visit('#/settings');
    const text = backup({ ...blank(), pins: [pin] }, 'regular', 'pins');
    await act(async () => {
      fireEvent.change(screen.getByLabelText('書き出したファイルから復元'), {
        target: { files: [{ size: text.length, text: async () => text }] },
      });
    });
    const dialog = document.querySelector('dialog')!;
    // Another tab finishes a task while the question is open.
    localStorage[key] = JSON.stringify(
      setProgress({ first: { status: 'done' } })(saved()),
    );
    if (told)
      act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key }));
      });
    fireEvent.click(within(dialog).getByRole('button', { name: '復元する' }));
    expect(saved().pins.map((p) => p.name)).toEqual(['復元したピン']);
    expect(saved().progress.first?.status).toBe('done');
    // Undo gives back the pins only.
    press(/^元に戻す: 記録を復元/);
    expect(saved().pins).toEqual([]);
    expect(saved().progress.first?.status).toBe('done');
  },
);
it('does not clear what another tab saved while the question was open', async () => {
  const key = localKey('book', 'regular');
  await open();
  await ready();
  await visit('#/settings');
  press('ワイプ後に記録を空にする');
  localStorage[key] = JSON.stringify(
    setProgress({ first: { status: 'done' } })(saved()),
  );
  press('空にする');
  expect(saved().progress.first?.status).toBe('done');
  expect(screen.getByRole('alert').textContent).toContain('置き換えていません');
  press('ワイプ後に記録を空にする');
  press('空にする');
  expect(saved()).toEqual(blank());
  press(/^元に戻す: 記録を空に/);
  expect(saved().progress.first?.status).toBe('done');
});
it('never shows or changes the records of an account on the same device', async () => {
  const theirs = {
    [bookKey('regular', 'account-1')]: JSON.stringify(
      setProgress({ first: { status: 'done' } })(blank()),
    ),
    [localKey('book', 'regular', 'account-1')]: JSON.stringify(
      setProgress({ second: { status: 'done' } })(blank()),
    ),
  };
  Object.assign(localStorage, theirs);
  await open();
  await ready();
  expect(saved()).toEqual(blank());
  await visit('#/settings');
  expect(
    screen.queryByRole('button', { name: '現在の版の記録を写し直す' }),
  ).toBeNull();
  press('ワイプ後に記録を空にする');
  press('空にする');
  for (const [key, value] of Object.entries(theirs))
    expect(localStorage[key]).toBe(value);
});
it('offers to copy records only where the current site has some', async () => {
  await open();
  await ready();
  await visit('#/settings');
  const name = '現在の版の記録を写し直す';
  expect(screen.queryByRole('button', { name })).toBeNull();
  cleanup();
  localStorage[bookKey('regular')] = JSON.stringify(
    setProgress({ first: { status: 'done' } })(blank()),
  );
  await open();
  expect(await screen.findByRole('button', { name })).toBeTruthy();
});
