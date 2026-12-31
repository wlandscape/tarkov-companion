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
import { prapor, raw } from './fixture';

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
    '4F 画像なし',
    'B2',
    '5F',
    '屋上',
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
it('finds any task of the map beside the map, also a finished one', async () => {
  localStorage[localKey('book', 'regular')] = JSON.stringify(
    setProgress({ first: { status: 'done' } })(blank()),
  );
  await open();
  const field = await screen.findByLabelText('このマップのタスクを検索');
  expect(screen.queryByLabelText('first name をこのレイドに入れる')).toBeNull();
  fireEvent.change(field, { target: { value: 'FIRST' } });
  const row = (await ready()).closest('li')!;
  expect(row.textContent).toContain('完了');
  expect(row.textContent).toContain('Prapor');
  fireEvent.change(field, { target: { value: 'no such task' } });
  await screen.findByText('このマップで 0 件');
});
it('lets nobody guess a level, so a new visitor sees every task', async () => {
  await open();
  const groups = () =>
    [...document.querySelectorAll('.group h3')].map((h) => h.textContent);
  await ready();
  expect(groups()).toEqual(['未着手3']);
  expect(screen.queryByText('未解放')).toBeNull();
  await visit('#/settings');
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Prapor の LL' })).getByRole(
      'button',
      { name: 'LL2' },
    ),
  );
  await visit('#/raid');
  expect(groups()).toEqual(['着手できる1', '未解放2']);
  await visit('#/settings');
  fireEvent.click(screen.getByLabelText('着手できるかを、この内容で判定する'));
  await visit('#/raid');
  expect(groups()).toEqual(['未着手3']);
});
it('narrows the tasks of the map by trader, state and Kappa', async () => {
  await open();
  await ready();
  const pick = (name: string, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  pick('状態で絞り込む', 'done');
  await screen.findByText('このマップで 0 件');
  pick('状態で絞り込む', '');
  pick('トレーダーで絞り込む', prapor);
  await screen.findByText('このマップで 2 件');
  press(/^ほかのマップなどの/);
  expect(
    screen
      .getAllByRole('link', { name: /third name/ })[0]!
      .getAttribute('href'),
  ).toBe('#/tasks/third');
});
it('shows the marks of the chosen floor and keeps the exits', async () => {
  await open();
  fireEvent.click(await ready());
  const mark = (name: string) =>
    document.querySelector('.mark-box[aria-label="' + name + '"]');
  const floor = (value: string) =>
    fireEvent.change(screen.getByLabelText('階'), { target: { value } });
  await waitFor(() => expect(mark('A first name')).toBeTruthy());
  floor('2F');
  expect(mark('A first name')).toBeNull();
  expect(mark('Crossroads')).toBeTruthy();
  floor('1F');
  expect(mark('A first name')).toBeTruthy();
});
it('switches each kind of mark, their names and the exits in the list', async () => {
  await open();
  await ready();
  const marks = (look: string) =>
    document.querySelectorAll('.mark-' + look).length;
  // Nothing is planned yet, so every task shows where it takes place.
  await waitFor(() => expect(marks('rest')).toBeGreaterThan(0));
  press('表示');
  fireEvent.click(screen.getByLabelText('ほかのタスク'));
  expect(marks('rest')).toBe(0);
  fireEvent.click(screen.getByLabelText('印の名前を常に表示'));
  expect(document.querySelector('.mark-name')!.textContent).toBe('Crossroads');
  fireEvent.click(screen.getByLabelText('PMC の脱出地点'));
  expect(marks('exit')).toBe(0);
  // Asking for an exit in the list brings its layer back.
  fireEvent.click(screen.getByRole('tab', { name: 'ルートと地点' }));
  fireEvent.click(screen.getByRole('button', { name: /^Crossroads/ }));
  expect(marks('exit')).toBe(1);
  fireEvent.click(screen.getByRole('button', { name: /^Old Road/ }));
  expect(marks('exit')).toBe(2);
});
it('fetches the game data again from the settings', async () => {
  await open();
  await ready();
  await visit('#/settings');
  const before = requests.length;
  press(/^ゲームデータを更新\(前回/);
  await screen.findByText('ゲームデータを更新しました。');
  expect(requests.length).toBeGreaterThan(before);
});
it('folds the plan away, remembers it, and always shows the raid time', async () => {
  await open();
  await ready();
  const time = () => document.querySelector('.timer')!.textContent;
  expect(time()).toMatch(/^レイドの時間\d+:00$/);
  press('計画をたたむ');
  cleanup();
  await open();
  await screen.findByRole('button', { name: '計画を開く' });
  press('計画を開く');
  press(/^レイド開始/);
  expect(time()).toMatch(/^レイドの残り時間\d+:\d\d$/);
});
it('keeps the settings that were saved before folding existed', async () => {
  const key = localKey('prefs', 'regular');
  await open();
  await ready();
  press('計画をたたむ');
  cleanup();
  // Only the fields of the first published version.
  const { folded, layers, labels, size, ...old } = JSON.parse(
    localStorage[key]!,
  );
  expect([folded, layers, labels, size]).toEqual([true, true, false, 100]);
  old.player.level = 42;
  localStorage[key] = JSON.stringify(old);
  await open();
  await visit('#/settings');
  expect((screen.getByLabelText('レベル') as HTMLInputElement).value).toBe(
    '42',
  );
  expect(JSON.parse(localStorage[key]!).player.level).toBe(42);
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
