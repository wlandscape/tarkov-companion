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
import {
  keyOf,
  saltSize,
  sealIndex,
  sealPictures,
} from '../../src/v2/pictures/seal';
import { App } from '../../src/v2/App';
import type { Dial } from '../../src/v2/room/line';
import { RoomStore } from '../../src/v2/room/store';
import { tutorial } from '../../src/v2/data/fixes';
import { localKey } from '../../src/v2/data/store';
import { defaultPrefs, type Prefs } from '../../src/v2/data/usePrefs';
import { setProgress } from '../../src/v2/logic/progress';
import type { Catalog } from '../../src/v2/types';
import { project } from '../../src/features/map/world';
import { customs, factory, prapor, raw, reserve } from './fixture';

const stored = vi.hoisted(() => new Map<string, unknown>());
vi.mock('../../src/repositories/cache', () => ({
  cache: async (key: string, value?: unknown) => {
    if (value !== undefined) stored.set(key, value);
    return stored.get(key);
  },
}));

const list = vi.hoisted(() => ({ common: '' }));
vi.mock('../../src/v2/pictures/common', () => list);

const vault = vi.hoisted(() => ({ sealed: new Map<string, string>() }));
vi.mock('../../src/v2/pictures/sealed', () => vault);

const site = 'tarkov-companion.app2.site';
let online = true,
  pictures = true;
const requests: string[] = [];
beforeEach(() => {
  localStorage.clear();
  // Most tests are about the records of PvP. PvE is what a new visitor gets.
  localStorage[site] = JSON.stringify({ mode: 'regular', name: 'momo' });
  stored.clear();
  requests.length = 0;
  online = pictures = true;
  list.common = '';
  vault.sealed.clear();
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
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The link that the dialog offers, as the address of this page. */
const shared = () =>
  '#' +
  screen
    .getByLabelText<HTMLTextAreaElement>('共有する文章')
    .value.split('#')
    .at(-1)!;
const saved = () =>
  bookSchema.parse(JSON.parse(localStorage[localKey('book', 'regular')]));
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));
const visit = (hash: string) =>
  act(async () => {
    location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
async function open(dial?: Dial) {
  const runtime = await createRuntime({ mode: 'local' });
  await act(async () => {
    render(
      <StrictMode>
        <App runtime={runtime} dial={dial} />
      </StrictMode>,
    );
  });
}
const ready = () => screen.findByLabelText('first nameをレイドに追加する');

it('plans, runs and records a raid without touching the current records', async () => {
  const old = JSON.stringify(blank());
  localStorage[bookKey('regular')] = old;
  await open();
  fireEvent.click(await ready());
  // Choosing is a plan; the trader still has to hand out the task.
  expect(saved().progress.first?.status).toBe('open');
  press('受注中にする');
  expect(screen.queryByText(/未受注のタスク/)).toBeNull();
  expect(saved().progress.first).toMatchObject({
    status: 'active',
    chosen: true,
  });
  // The same code stands in the list and on the map.
  expect(document.querySelector('.mark-task')?.textContent).toBe('P232');
  expect(document.querySelector('.task.chosen .code')?.textContent).toBe(
    'P232',
  );
  fireEvent.click(screen.getByRole('tab', { name: /^持ち物/ }));
  fireEvent.click(screen.getByLabelText('金のネックレス ×3を準備済みにする'));
  expect(saved().checklist).toEqual([
    { name: '金のネックレス ×3', done: true },
  ]);
  press(/^レイド開始/);
  expect(saved().start).toBeTypeOf('number');
  for (let i = 0; i < 3; i++)
    fireEvent.click(screen.getAllByRole('button', { name: '1つ増やす' })[0]!);
  expect(saved().progress.first?.counts).toEqual({ hide: 3 });
  press('レイドを終了して記録する');
  const dialog = document.querySelector('dialog')!;
  fireEvent.click(
    within(dialog).getByLabelText(
      'トレーダーへの報告を済ませ、タスクを完了にする',
    ),
  );
  fireEvent.click(
    within(dialog).getByRole('button', { name: '記録して終了する' }),
  );
  expect(saved()).toMatchObject({ start: null, checklist: [] });
  expect(saved().progress.first?.status).toBe('done');
  press(/^元に戻す：レイド/);
  expect(saved().progress.first?.status).toBe('active');
  expect(localStorage[bookKey('regular')]).toBe(old);
});
it('switches what the map shows with one press while in a raid', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  await open();
  fireEvent.click(await ready());
  const marks = (look: string) =>
    document.querySelectorAll('.leaflet-marker-pane .mark-' + look).length;
  const bar = () =>
    screen.queryByRole('group', { name: '地図の表示の切り替え' });
  // The list with the same switches is open before the raid.
  expect(bar()).toBeNull();
  press(/^レイド開始/);
  const button = (name: RegExp) => within(bar()!).getByRole('button', { name });
  const state = (name: RegExp) => button(name).getAttribute('aria-pressed');
  expect([state(/^鍵/), marks('key')]).toEqual(['true', 1]);
  fireEvent.click(button(/^鍵/));
  expect([state(/^鍵/), marks('key')]).toEqual(['false', 0]);
  fireEvent.click(button(/^鍵/));
  expect([state(/^鍵/), marks('key')]).toEqual(['true', 1]);
  // With an exit chosen, a press goes on from it to all of them and to none.
  const all = marks('exit');
  fireEvent.click(button(/^脱出/));
  expect(marks('exit')).toBe(0);
  const choice = screen.getByLabelText<HTMLSelectElement>('脱出地点');
  fireEvent.change(choice, { target: { value: 'Crossroads' } });
  expect([state(/^脱出/), marks('exit')]).toEqual(['true', 1]);
  fireEvent.click(button(/^脱出/));
  expect([state(/^脱出/), marks('exit')]).toEqual(['true', all]);
  fireEvent.click(button(/^脱出/));
  expect([state(/^脱出/), marks('exit')]).toEqual(['false', 0]);
  fireEvent.click(button(/^脱出/));
  expect([state(/^脱出/), marks('exit')]).toEqual(['true', 1]);
  press('表示');
  expect(bar()).toBeNull();
});
it('takes back what was chosen on the map, and hides a kind from its mark', async () => {
  await open();
  await ready();
  const mark = (name: string) =>
    document.querySelector(`.leaflet-marker-pane [aria-label^="${name}"]`);
  const choice = () =>
    screen.getByLabelText<HTMLSelectElement>('脱出地点').value;
  fireEvent.click(mark('Crossroads')!);
  press('この脱出地点を使う');
  expect(choice()).toBe('Crossroads');
  // The switch for the chosen exit is apart from the one for the others.
  press('表示');
  fireEvent.click(screen.getByLabelText('選んだ脱出地点'));
  expect(mark('Crossroads')).toBeNull();
  fireEvent.click(screen.getByLabelText('選んだ脱出地点'));
  fireEvent.click(mark('Crossroads')!);
  press('この脱出地点の選択を解除する');
  expect([choice(), !!mark('Crossroads')]).toEqual(['', true]);
  fireEvent.click(mark('Crossroads')!);
  press('この種類を隠す');
  expect(mark('Crossroads')).toBeNull();
  press(/^元に戻す：「脱出地点」/);
  expect(mark('Crossroads')).not.toBeNull();
  // Choosing one brings it back, as it is meant to be seen.
  fireEvent.click(screen.getByLabelText('PMCの脱出地点'));
  expect(mark('Crossroads')).toBeNull();
  fireEvent.change(screen.getByLabelText('脱出地点'), {
    target: { value: 'Crossroads' },
  });
  expect(mark('Crossroads')).not.toBeNull();
});
it('takes back the older of two changes and keeps the newer one', async () => {
  await open();
  await ready();
  const exit = () =>
    document.querySelector('.leaflet-marker-pane [aria-label^="Crossroads"]');
  fireEvent.click(exit()!);
  press('この種類を隠す');
  expect(exit()).toBeNull();
  press('表示');
  const other = screen.getByLabelText<HTMLInputElement>('ほかのタスク'),
    was = other.checked;
  fireEvent.click(other);
  fireEvent.click(
    screen.getAllByRole('checkbox', { name: /レイドに追加/ })[0]!,
  );
  const taken = () =>
    document.querySelectorAll('.pick[aria-checked="true"]').length;
  expect(taken()).toBe(1);
  press(/^元に戻す：「脱出地点」/);
  expect(exit()).not.toBeNull();
  expect([other.checked, taken()]).toEqual([!was, 1]);
});
it('takes pins and the start off the map from their cards', async () => {
  const pin = {
    id: 'p',
    name: '集合場所',
    mapId: customs,
    x: 50,
    y: 50,
    floor: '1F',
    color: 'amber',
    icon: 'pin',
    note: '',
    shared: false,
    temporary: false,
  } as const;
  localStorage[localKey('book', 'regular')] = JSON.stringify({
    ...blank(),
    pins: [pin],
  });
  localStorage[localKey('prefs', 'regular')] = JSON.stringify({
    ...defaultPrefs,
    mapId: customs,
    start: { mapId: customs, x: 40, y: 40, floor: '1F' },
  });
  await open();
  await ready();
  const mark = (name: string) =>
    document.querySelector(`.leaflet-marker-pane [aria-label^="${name}"]`);
  fireEvent.click(mark('集合場所')!);
  press('ピンを削除する');
  expect([saved().pins, mark('集合場所')]).toEqual([[], null]);
  press(/^元に戻す：「集合場所」/);
  expect(saved().pins).toEqual([pin]);
  // The same with the keyboard.
  if (!screen.queryByRole('button', { name: 'ピンを削除する' }))
    fireEvent.click(mark('集合場所')!);
  // Not from another screen, where nobody sees what it does.
  await visit('#/tasks');
  fireEvent.keyDown(document.body, { key: 'Delete' });
  expect(saved().pins).toEqual([pin]);
  await visit('#/raid');
  fireEvent.keyDown(document.body, { key: 'Delete' });
  expect(saved().pins).toEqual([]);
  fireEvent.click(mark('湧いた地点')!);
  press('湧いた地点を削除する');
  expect(mark('湧いた地点')).toBeNull();
  press(/^元に戻す：湧いた地点/);
  expect(mark('湧いた地点')).not.toBeNull();
});
/** Pins on two floors, in the book of the mode that is open. */
function pinsOn(mapId: string, x: number, y: number, floors: string[]) {
  localStorage[localKey('book', 'regular')] = JSON.stringify({
    ...blank(),
    pins: floors.map((floor) => ({
      id: 'p' + floor,
      name: '集合場所' + floor,
      mapId,
      x,
      y,
      floor,
      color: 'amber',
      icon: 'pin',
      note: '',
      shared: false,
      temporary: false,
    })),
  });
  localStorage[localKey('prefs', 'regular')] = JSON.stringify({
    ...defaultPrefs,
    mapId,
  });
}
const placed = (name: string) =>
  [
    ...document.querySelectorAll<HTMLElement>(
      `.leaflet-marker-pane [aria-label^="${name}"]`,
    ),
  ].map((e) => e.style.transform);
const titles = () =>
  [...document.querySelectorAll('.sheet-title')].map((e) => e.textContent);
it('shows all floors of Factory side by side until one is chosen', async () => {
  const { x, y } = project({ x: 20, y: 0, z: 30 });
  pinsOn(factory, x, y, ['1F', '2F']);
  await open();
  await waitFor(() => expect(titles()).toHaveLength(4));
  const floor = screen.getByLabelText<HTMLSelectElement>('階');
  expect([floor.value, floor.selectedOptions[0]!.text]).toEqual([
    '',
    '並べて表示',
  ]);
  // Both are at the same place, each on the drawing of its floor.
  const [[first], [second]] = [placed('集合場所1F'), placed('集合場所2F')];
  expect(first).toBeTruthy();
  expect(second).toBeTruthy();
  expect(first).not.toBe(second);
  expect(document.querySelectorAll('.canvas .drawing')).toHaveLength(4);
  press('2Fだけを表示');
  expect(prefs().floor).toBe('2F');
  expect([placed('集合場所1F').length, placed('集合場所2F').length]).toEqual([
    0, 1,
  ]);
  press('全階を並べて表示');
  await waitFor(() => expect(titles()).toHaveLength(4));
  // Without it, the floors lie on top of each other as on other maps.
  press('表示');
  fireEvent.click(screen.getByRole('switch', { name: '全階を並べて表示' }));
  expect([prefs().sheets, titles()]).toEqual([false, []]);
  expect(placed('集合場所1F')).toEqual(placed('集合場所2F'));
  expect(floor.selectedOptions[0]!.text).toBe('重ねて表示');
});
it('offers the same floors whatever is switched on', async () => {
  pinsOn(factory, 0, 0, ['1F']);
  await open();
  await waitFor(() => expect(titles()).toHaveLength(4));
  const floor = screen.getByLabelText<HTMLSelectElement>('階'),
    offered = () => [...floor.options].map((o) => o.text);
  const all = offered();
  expect(all).toEqual([
    '並べて表示',
    '重ねて表示',
    ...['B1', '1F', '2F', '3F'],
  ]);
  const choose = (value: string) =>
    fireEvent.change(floor, { target: { value } });
  const side = () =>
    screen.getByRole<HTMLInputElement>('switch', { name: '全階を並べて表示' });
  press('表示');
  const rows = screen
    .getAllByRole('switch')
    .map((e) => e.closest('label')!.textContent);
  for (let i = 0; i < 2 * rows.length; i++) {
    const row = rows[i >> 1]!;
    const now = screen
      .getAllByRole('switch')
      .find((e) => e.closest('label')!.textContent!.startsWith(row));
    expect(now, row).toBeDefined();
    fireEvent.click(now!);
    expect(offered(), row).toEqual(all);
    expect(floor.selectedIndex, row).toBeGreaterThanOrEqual(0);
  }
  // The choice and the switch say the same.
  choose('stacked');
  expect([prefs().sheets, prefs().floor, side().checked]).toEqual([
    false,
    '',
    false,
  ]);
  choose('2F');
  expect([prefs().sheets, prefs().floor]).toEqual([false, '2F']);
  choose('');
  expect([prefs().sheets, side().checked]).toEqual([true, true]);
});
it('shows every floor of a building beside the map', async () => {
  const { x, y } = project({ x: 178, y: 0, z: 170 });
  pinsOn(customs, x, y, ['1F', '3F']);
  await open();
  await ready();
  await waitFor(() => expect(document.querySelector('.building')).toBeTruthy());
  const building = (name: string) =>
    document.querySelector<HTMLElement>(
      `.building[aria-label^="社員寮（3階建て）の${name}"]`,
    );
  expect([placed('集合場所3F').length, titles()]).toEqual([1, []]);
  fireEvent.click(building('詳細図を表示')!);
  await waitFor(() => expect(titles()).toHaveLength(5));
  expect(titles().map((t) => t!.slice(0, 2))).toEqual([
    '社員',
    '閉じ',
    '3F',
    '2F',
    '1F',
  ]);
  const rooms = [...document.querySelectorAll('.room')].map(
    (e) => e.textContent,
  );
  for (const name of ['314', '監督の部屋', '101'])
    expect(rooms).toContain(name);
  // On the map and on its floor, whichever floor the map shows.
  expect(new Set(placed('集合場所3F')).size).toBe(2);
  fireEvent.change(screen.getByLabelText('階'), { target: { value: '1F' } });
  expect([placed('集合場所1F').length, placed('集合場所3F').length]).toEqual([
    2, 1,
  ]);
  // The card of the one beside the map is the card of the same pin.
  const [pin] = document.querySelectorAll(
    '.leaflet-marker-pane [aria-label^="集合場所3F"]',
  );
  fireEvent.click(pin!);
  press('ピンを削除する');
  expect(placed('集合場所3F')).toEqual([]);
  press(/^元に戻す：「集合場所3F」/);
  // The keyboard goes from the button that closes to the one that opens.
  const close = document.querySelector<HTMLElement>('.sheet-title.close')!;
  close.focus();
  fireEvent.keyDown(close, { key: 'Enter' });
  expect(titles()).toEqual([]);
  expect(document.activeElement).toBe(building('詳細図を表示'));
  // A card offers the same as the button on the map.
  fireEvent.change(screen.getByLabelText('階'), { target: { value: '' } });
  fireEvent.keyDown(
    document.querySelector('.leaflet-marker-pane [aria-label^="集合場所3F"]')!,
    { key: 'Enter' },
  );
  const card = screen.getByRole('region', { name: '選択した地点' });
  fireEvent.click(
    within(card).getByRole('button', {
      name: '社員寮（3階建て）の詳細図を表示',
    }),
  );
  await waitFor(() => expect(titles()).toHaveLength(5));
  // The card would lie on the floors that it has opened.
  expect(screen.queryByRole('region', { name: '選択した地点' })).toBeNull();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(titles()).toEqual([]);
});
it('points at a task on the map only while the pointer is on its row', async () => {
  await open();
  const row = () =>
    [...document.querySelectorAll<HTMLElement>('.task')].find((e) =>
      e.textContent.includes('first name'),
    )!;
  await ready();
  fireEvent.pointerOver(row());
  expect(row().className).toContain('hot');
  // The row moves to another list, without the pointer ever leaving it.
  fireEvent.click(row().querySelector('.pick')!);
  fireEvent.pointerOver(document.querySelector('.top')!);
  expect(document.querySelectorAll('.hot')).toHaveLength(0);
});
it('closes what is below the ground and brings it back', async () => {
  localStorage[localKey('prefs', 'regular')] = JSON.stringify({
    ...defaultPrefs,
    mapId: reserve,
  });
  await open();
  await waitFor(() => expect(titles()).toHaveLength(5));
  const floor = screen.getByLabelText<HTMLSelectElement>('階'),
    now = () => floor.selectedOptions[0]!.text;
  expect(now()).toBe('地上と地下');
  press('地下の図を閉じる');
  expect([now(), titles()]).toEqual(['地上のみ', []]);
  press(/^元に戻す/);
  await waitFor(() => expect(titles()).toHaveLength(5));
  fireEvent.change(floor, { target: { value: 'stacked' } });
  expect(titles()).toEqual([]);
  fireEvent.change(floor, { target: { value: '' } });
  await waitFor(() => expect(titles()).toHaveLength(5));
});
it('calls the map with the inside drawn into it what it is', async () => {
  const data: Record<string, unknown> = raw();
  const { maps } = data.maps as { maps: Record<string, object> };
  Object.assign(maps[reserve]!, { normalizedName: 'interchange' });
  const usual = fetch;
  vi.stubGlobal('fetch', async (input: string) =>
    input.endsWith('/maps') ? Response.json({ data: data.maps }) : usual(input),
  );
  localStorage[localKey('prefs', 'regular')] = JSON.stringify({
    ...defaultPrefs,
    mapId: reserve,
  });
  await open();
  await waitFor(() => expect(titles().length).toBeGreaterThan(0));
  const floor = screen.getByLabelText<HTMLSelectElement>('階');
  expect([...floor.options].slice(0, 2).map((o) => o.text)).toEqual([
    '並べて表示',
    '重ねて表示',
  ]);
});
it('gives each way up the same number below the ground and above', async () => {
  localStorage[localKey('prefs', 'regular')] = JSON.stringify({
    ...defaultPrefs,
    mapId: reserve,
  });
  await open();
  await waitFor(() => expect(titles()).toHaveLength(5));
  const marks = (name: string) => [
    ...document.querySelectorAll<HTMLElement>(
      `.leaflet-marker-pane [aria-label^="${name}"]`,
    ),
  ];
  const gate = () => marks('地下の出入口9：キング');
  expect(gate().map((e) => e.querySelectorAll('.tile').length)).toEqual([2, 3]);
  // The one that is pressed shows the other one.
  fireEvent.click(gate()[0]!);
  expect(gate().every((e) => e.querySelector('.selected'))).toBe(true);
  const card = screen.getByRole('region', { name: '選択した地点' });
  expect(card.textContent).toContain('地下から上がると、ここに出ます');
  expect(card.textContent).not.toContain('高さ');
  press('この種類を隠す');
  expect([gate().length, marks('地下の出入口').length]).toEqual([0, 0]);
  // The chess pieces stay on every floor, and nothing switches them off.
  const all = () => document.querySelectorAll('.mark-piece').length;
  expect(all()).toBe(9);
  fireEvent.change(screen.getByLabelText('階'), { target: { value: 'B1' } });
  expect([all(), marks('キング（').length]).toEqual([9, 1]);
});
it('shows the time in the game and keeps the one that was chosen for the raid', async () => {
  // Midnight UTC: 0:00 and 12:00 in the game.
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2027-01-01T00:00:00Z'));
  await open();
  await ready();
  const choice = () => screen.getByRole('group', { name: 'ゲーム内の時刻' });
  const time = (name: string) => within(choice()).getByRole('button', { name });
  expect(time('12:00').getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(time('0:00'));
  expect(time('0:00').getAttribute('aria-pressed')).toBe('true');
  const header = () => document.querySelector('.game-time')!.textContent;
  expect(header()).toBe('ゲーム内0:0012:00');
  press(/^レイド開始/);
  expect(header()).toBe('ゲーム内0:00');
  // To correct a plan, the choice stays. The next raid begins anew.
  press('レイドを中止する');
  expect(time('0:00').getAttribute('aria-pressed')).toBe('true');
  press(/^レイド開始/);
  press('レイドを終了して記録する');
  press('記録して終了する');
  expect(time('12:00').getAttribute('aria-pressed')).toBe('true');
});
it('closes a question about the raid when another screen is opened', async () => {
  await open();
  fireEvent.click(await ready());
  press('一括クリア');
  expect(document.querySelector('dialog')).not.toBeNull();
  // An open one would keep the whole page from being used.
  await visit('#/tasks');
  await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
  await visit('#/raid');
  expect(document.querySelector('dialog')).toBeNull();
  expect(saved().progress.first?.chosen).toBe(true);
});
it('cancels a raid as if it had never begun, and takes that back', async () => {
  await open();
  fireEvent.click(await ready());
  const prefs = () =>
    JSON.parse(localStorage[localKey('prefs', 'regular')]!) as {
      before: unknown;
    };
  const more = () =>
    fireEvent.click(screen.getAllByRole('button', { name: '1つ増やす' })[0]!);
  // One was hidden in an earlier raid.
  press(/^レイド開始/);
  more();
  press('レイドを終了して記録する');
  press('記録して終了する');
  expect(saved().progress.first).toMatchObject({ counts: { hide: 1 } });
  expect(prefs().before).toBeNull();
  press(/^レイド開始/);
  more();
  press('レイドを中止する');
  expect(saved()).toMatchObject({
    start: null,
    progress: { first: { chosen: true, counts: { hide: 1 } } },
  });
  expect(prefs().before).toBeNull();
  press(/^元に戻す：レイドを中止し/);
  expect(saved().start).toBeTypeOf('number');
  expect(saved().progress.first?.counts).toEqual({ hide: 2 });
  // The start is known again, so it can be cancelled once more.
  press('レイドを中止する');
  expect(saved().progress.first?.counts).toEqual({ hide: 1 });
});
it('records a raid without a way out: found items and lost keys are gone', async () => {
  await open();
  await ready();
  fireEvent.click(screen.getByLabelText('second nameをレイドに追加する'));
  fireEvent.click(await ready());
  fireEvent.click(screen.getByRole('tab', { name: /^鍵/ }));
  press('寮の鍵 Aを持っている');
  const prefs = () =>
    JSON.parse(localStorage[localKey('prefs', 'regular')]!) as {
      keys: string[];
    };
  press(/^レイド開始/);
  fireEvent.click(screen.getByLabelText('達成：either text'));
  // The key was used for a goal that is done by now.
  for (let i = 0; i < 3; i++)
    fireEvent.click(screen.getAllByRole('button', { name: '1つ増やす' })[0]!);
  press('レイドを終了して記録する');
  const dialog = within(document.querySelector('dialog')!);
  const complete = () =>
    dialog.getAllByLabelText<HTMLInputElement>(
      'トレーダーへの報告を済ませ、タスクを完了にする',
    );
  expect(complete().filter((c) => c.checked)).toHaveLength(1);
  expect(dialog.queryByText('元に戻す目標')).toBeNull();
  fireEvent.click(dialog.getByRole('button', { name: '帰還できなかった' }));
  expect(complete().filter((c) => c.checked)).toHaveLength(0);
  const back = within(dialog.getByRole('region', { name: '元に戻す目標' }));
  const risk = back.getByRole<HTMLInputElement>('checkbox');
  expect(risk.checked).toBe(true);
  // Whoever knows better keeps it.
  fireEvent.click(risk);
  expect(complete().filter((c) => c.checked)).toHaveLength(1);
  fireEvent.click(risk);
  fireEvent.click(dialog.getByLabelText('寮の鍵 A'));
  fireEvent.click(dialog.getByRole('button', { name: '記録して終了する' }));
  expect(saved()).toMatchObject({
    start: null,
    progress: {
      first: { chosen: true, counts: { hide: 3 } },
      second: { status: 'open', chosen: true, counts: { either: 0 } },
    },
  });
  expect(prefs().keys).toEqual([]);
  press(/^元に戻す：帰還できなかった/);
  expect(saved().start).toBeTypeOf('number');
  expect(saved().progress.second?.counts).toEqual({ either: 1 });
  expect(prefs().keys).toEqual(['key-1']);
});
it('shows the bundled drawing with its author and license', async () => {
  await open();
  await waitFor(() => expect(document.querySelector('.drawing')).toBeTruthy());
  expect(
    screen
      .getByRole('link', { name: '地図：Shebukaほか' })
      .getAttribute('href'),
  ).toBe('https://github.com/the-hideout/tarkov-dev-svg-maps');
  expect(screen.getByRole('link', { name: 'CC BY-NC-SA 4.0' })).toBeTruthy();
  const floor = screen.getByLabelText('階') as HTMLSelectElement;
  expect([...floor.options].map((o) => o.text)).toEqual([
    'すべての階',
    'B1',
    '1F',
    '2F',
    '3F',
    '4F（画像なし）',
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
  expect(screen.getByRole('heading', { name: /third name$/ })).toBeTruthy();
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
  expect(name('bear name')).toBe('P300bear nameBEAR');
  expect(name('first name')).toBe('P232first nameKappa');
});
it('shows Kappa as a separate view with its own checks', async () => {
  localStorage[bookKey('regular')] = JSON.stringify(
    setProgress({ third: { status: 'done' } })(blank()),
  );
  await open();
  await ready();
  await visit('#/tasks/kappa');
  expect(
    screen.getByRole('heading', { name: 'Kappaコンテナの入手条件' }),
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
it('renews data saved by an older version and keeps it when offline', async () => {
  await open();
  await ready();
  cleanup();
  const key = [...stored.keys()][0]!;
  const data = stored.get(key) as Catalog;
  const old = {
    ...data,
    version: 1,
    tasks: data.tasks.map((t) => ({ ...t, wiki: undefined })),
  };
  stored.set(key, old);
  online = false;
  await open();
  await ready();
  expect(stored.get(key)).toBe(old);
  cleanup();
  online = true;
  await open();
  await ready();
  await waitFor(() =>
    expect((stored.get(key) as Catalog).tasks[0]!.wiki).toBeTruthy(),
  );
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
  ).toEqual(['レイド', 'タスク', '設定', '使い方']);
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
  expect(screen.queryByLabelText('first nameをレイドに追加する')).toBeNull();
  fireEvent.change(field, { target: { value: 'FIRST' } });
  const row = (await ready()).closest('li')!;
  expect(row.textContent).toContain('完了');
  expect(row.textContent).toContain('Prapor');
  fireEvent.change(field, { target: { value: 'no such task' } });
  await screen.findByText('このマップに0件');
});
it('lets nobody guess a level, so a new visitor sees every task', async () => {
  await open();
  const groups = () =>
    [...document.querySelectorAll('.group h3')].map((h) => h.textContent);
  await ready();
  expect(groups()).toEqual(['未受注3']);
  expect(screen.queryByText('未解放')).toBeNull();
  await visit('#/settings');
  fireEvent.click(
    within(screen.getByRole('group', { name: 'PraporのLL' })).getByRole(
      'button',
      { name: 'LL2' },
    ),
  );
  await visit('#/raid');
  expect(groups()).toEqual(['受注可能1', '未解放2']);
  await visit('#/settings');
  fireEvent.click(
    screen.getByLabelText('受注可能なタスクと未解放のタスクを分けて表示する'),
  );
  await visit('#/raid');
  expect(groups()).toEqual(['未受注3']);
  // A state that is not offered any more does not filter any more.
  const state = () =>
    screen.getByLabelText<HTMLSelectElement>('状態で絞り込む');
  fireEvent.change(state(), { target: { value: 'open' } });
  expect(state().value).toBe('open');
  await visit('#/settings');
  fireEvent.click(
    screen.getByLabelText('受注可能なタスクと未解放のタスクを分けて表示する'),
  );
  await visit('#/raid');
  expect(state().value).toBe('');
  await waitFor(() => expect(groups()).toEqual(['受注可能1', '未解放2']));
});
it('narrows the tasks of the map by trader, state and Kappa', async () => {
  await open();
  await ready();
  const pick = (name: string, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  pick('状態で絞り込む', 'done');
  await screen.findByText('このマップに0件');
  pick('状態で絞り込む', '');
  pick('トレーダーで絞り込む', prapor);
  await screen.findByText('このマップに2件');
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
  await waitFor(() => expect(mark('P232 first name')).toBeTruthy());
  floor('2F');
  expect(mark('P232 first name')).toBeNull();
  expect(mark('Crossroads')).toBeTruthy();
  floor('1F');
  expect(mark('P232 first name')).toBeTruthy();
});
it('shows the keys for the tasks in the raid, and no others', async () => {
  await open();
  await ready();
  const marks = () =>
    document.querySelectorAll('.leaflet-marker-pane .mark-key').length;
  press('表示');
  expect(marks()).toBe(0);
  expect(screen.queryByLabelText('タスクに必要な鍵')).toBeNull();
  fireEvent.click(await ready());
  await waitFor(() => expect(marks()).toBe(1));
  fireEvent.click(screen.getByLabelText('タスクに必要な鍵'));
  expect(marks()).toBe(0);
  fireEvent.click(screen.getByLabelText('タスクに必要な鍵'));
  expect(marks()).toBe(1);
  // The task has moved to the list of added ones.
  fireEvent.click(await ready());
  await waitFor(() => expect(marks()).toBe(0));
});
it('leaves only the keys on the map that the player has', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  const data: Record<string, unknown> = raw();
  const marked = '5780cf7f2459777de4559322',
    other = '5780cf942459777df90dcb72';
  const maps = (data.maps as { maps: Record<string, { locks?: object[] }> })
    .maps;
  maps[customs]!.locks!.push(
    { position: { x: 50, y: 0, z: 50 }, key: marked },
    { position: { x: 90, y: 0, z: 90 }, key: other },
  );
  Object.assign(data.items_ja as object, {
    [marked + ' Name']: 'マークの刻まれた鍵',
    [other + ' Name']: '別の部屋の鍵',
  });
  vi.stubGlobal('fetch', async (input: string) =>
    Response.json({ data: data[input.split('/').at(-1)!] ?? {} }),
  );
  await open();
  fireEvent.click(await ready());
  const marks = () =>
    [...document.querySelectorAll('.leaflet-marker-pane .mark-key')].length;
  await waitFor(() => expect(marks()).toBe(1));
  fireEvent.click(screen.getByRole('tab', { name: /^鍵/ }));
  press('マークの刻まれた鍵を持っている');
  expect(marks()).toBe(2);
  // Off takes the key away, on brings it back. The one for the task stays.
  const tab = () =>
    screen.getByLabelText<HTMLInputElement>('持っている鍵を地図に表示する');
  fireEvent.click(tab());
  expect([marks(), tab().checked]).toEqual([1, false]);
  fireEvent.click(tab());
  expect([marks(), tab().checked]).toEqual([2, true]);
  // Whatever was switched before, no switch is without an effect.
  const group = () => screen.getByRole('region', { name: '鍵' });
  for (let step = 0; step < 60; step++) {
    const all = within(group()).getAllByRole<HTMLInputElement>('switch'),
      one = all[(step * step + 3 * step) % all.length]!,
      name = one.closest('li')!.textContent,
      before = marks(),
      on = one.checked;
    fireEvent.click(one);
    expect([name, one.checked, marks() > before]).toEqual([name, !on, !on]);
    expect(marks()).not.toBe(before);
  }
  for (const name of ['持っている鍵', 'タスクに必要な鍵', 'レアな鍵']) {
    const one = within(group()).getByLabelText<HTMLInputElement>(
      new RegExp('^' + name),
    );
    if (!one.checked) fireEvent.click(one);
  }
  const rest =
    within(group()).getByLabelText<HTMLInputElement>('持っていない鍵');
  // It may be on, and only kept out by the classes that are off.
  if (!rest.checked) fireEvent.click(rest);
  fireEvent.click(rest);
  expect(marks()).toBe(2);
  // Looking a key up by its name does not keep it on the map for good.
  fireEvent.click(tab());
  const own = () =>
    within(document.querySelector<HTMLElement>('#plan-panel')!).getByRole(
      'button',
      { name: 'マークの刻まれた鍵を持っている' },
    );
  const names = [
    ...document.querySelectorAll<HTMLElement>('#plan-panel .item .plain'),
  ];
  fireEvent.click(names.find((n) => n.textContent.startsWith('マーク'))!);
  expect([marks(), tab().checked]).toEqual([2, false]);
  fireEvent.click(own());
  expect(marks()).toBe(1);
  fireEvent.click(own());
  expect(marks()).toBe(2);
  // The same with the button above the map, also during the raid.
  press(/^レイド開始/);
  const button = () =>
    within(
      screen.getByRole('group', { name: '地図の表示の切り替え' }),
    ).getByRole('button', { name: /^鍵/ });
  const seen: [number, boolean][] = [];
  for (let i = 0; i < 4; i++) {
    seen.push([marks(), button().textContent.includes('所持')]);
    fireEvent.click(button());
  }
  expect(seen).toEqual([
    [2, false],
    [1, true],
    [0, false],
    [2, false],
  ]);
});
it('switches each kind of mark, their names and the exits in the list', async () => {
  await open();
  await ready();
  const marks = (look: string) =>
    document.querySelectorAll('.mark-' + look).length;
  press('表示');
  // What was asked for at the start. The rest is a switch away.
  const on = () =>
    screen
      .getAllByRole<HTMLInputElement>('switch')
      .filter((s) => s.checked)
      .map((s) => s.closest('label')!.querySelector('.grow')!.textContent);
  expect(on()).toEqual([
    '追加したタスク',
    'PMCの脱出地点',
    '漁る場所',
    '隠しスタッシュ',
    '目立つ建物・残骸',
    '地名',
  ]);
  expect(marks('rest')).toBe(0);
  fireEvent.click(screen.getByLabelText('ほかのタスク'));
  await waitFor(() => expect(marks('rest')).toBeGreaterThan(0));
  fireEvent.click(screen.getByLabelText('ほかのタスク'));
  expect(marks('rest')).toBe(0);
  fireEvent.click(screen.getByLabelText('アイコン名を常に表示'));
  expect(document.querySelector('.mark-name')!.textContent).toBe('Crossroads');
  const exits = () =>
    document.querySelectorAll('.leaflet-marker-pane .mark-exit').length;
  expect(exits()).toBe(1);
  fireEvent.click(screen.getByLabelText('PMCの脱出地点'));
  expect(exits()).toBe(0);
  // Asking for an exit in the list shows just this one, and keeps the switches.
  fireEvent.click(screen.getByRole('tab', { name: 'マップ情報' }));
  for (const name of [/^Crossroads/, /^Old Road/]) {
    fireEvent.click(screen.getByRole('button', { name }));
    expect(exits()).toBe(1);
  }
  expect(on()).not.toContain('PMCの脱出地点');
  expect(on()).not.toContain('Scavの脱出地点');
});
it('fetches the game data again from the header and the settings', async () => {
  await open();
  await ready();
  // The header only offers it once the data is some days old.
  expect(
    screen.queryByRole('button', { name: /^ゲームデータを更新する/ }),
  ).toBeNull();
  const now = Date.now();
  vi.spyOn(Date, 'now').mockImplementation(() => now + 4 * 86400000);
  cleanup();
  await open();
  await ready();
  await visit('#/settings');
  for (const name of [/^ゲームデータを更新する/, '最新のデータに更新する']) {
    const before = requests.length;
    press(name);
    await waitFor(() => expect(requests.length).toBeGreaterThan(before));
    await screen.findByText('ゲームデータを更新しました。');
    press('通知を閉じる');
  }
});
it('opens a task in the list when its mark on the map is pressed', async () => {
  await open();
  await ready();
  const mark = () =>
    document.querySelector<HTMLElement>('.mark-box[aria-label$="first name"]');
  press('表示');
  fireEvent.click(screen.getByLabelText('ほかのタスク'));
  await waitFor(() => expect(mark()).toBeTruthy());
  fireEvent.click(mark()!);
  const row = [...document.querySelectorAll('.task-name')].find((e) =>
    e.textContent.startsWith('P232first name'),
  );
  expect(row?.getAttribute('aria-expanded')).toBe('true');
  // The state can be changed right there.
  const states = within(
    screen.getByRole('group', { name: 'first nameの状態' }),
  );
  fireEvent.click(states.getByRole('button', { name: '受注中' }));
  expect(saved().progress.first?.status).toBe('active');
  fireEvent.click(
    within(screen.getByRole('region', { name: '選択した地点' })).getByRole(
      'button',
      { name: '閉じる' },
    ),
  );
  expect(screen.queryByRole('region', { name: '選択した地点' })).toBeNull();
});
it('narrows the map together with the list and keeps the filter', async () => {
  await open();
  await ready();
  const places = () =>
    document.querySelectorAll('.mark-rest, .mark-active').length;
  // Only a filter brings up the tasks that are not in the raid.
  expect(places()).toBe(0);
  fireEvent.change(screen.getByLabelText('このマップのタスクを検索'), {
    target: { value: 'ネックレス' },
  });
  await screen.findByText('このマップに1件');
  const found = places();
  expect(found).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('tab', { name: '持ち物' }));
  fireEvent.click(screen.getByRole('tab', { name: 'タスク' }));
  expect(screen.getByText('このマップに1件')).toBeTruthy();
  expect(places()).toBe(found);
  press('絞り込みを解除する');
  expect(places()).toBe(0);
});
it('goes from the page of a task to its place on the map', async () => {
  await open();
  await ready();
  await visit('#/tasks/first');
  press(/^Customsの地点を見る/);
  await waitFor(() => expect(window.location.hash).toBe('#/raid'));
  const card = await screen.findByRole('region', { name: '選択した地点' });
  expect(within(card).getByRole('heading').textContent).toBe('P232 first name');
});
it('folds the plan away, remembers it, and always shows the raid time', async () => {
  await open();
  await ready();
  const time = () => document.querySelector('.timer')?.textContent;
  // Before a raid, the field in the plan already has the length.
  expect(time()).toBeUndefined();
  press('計画を隠す');
  cleanup();
  await open();
  await screen.findByRole('button', { name: '計画を表示する' });
  press('計画を表示する');
  press(/^レイド開始/);
  expect(document.querySelector('.clock')!.textContent).toMatch(/^\d+:\d\d/);
  press('計画を隠す');
  expect(time()).toMatch(/^レイドの残り時間\d+:\d\d$/);
});
it('keeps the settings that were saved before folding existed', async () => {
  const key = localKey('prefs', 'regular');
  await open();
  await ready();
  press('計画を隠す');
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
  expect(
    (screen.getByLabelText('プレイヤーレベル') as HTMLInputElement).value,
  ).toBe('42');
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
      fireEvent.change(
        screen.getByLabelText('書き出したファイルから復元する'),
        {
          target: { files: [{ size: text.length, text: async () => text }] },
        },
      );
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
    press(/^元に戻す：記録を復元/);
    expect(saved().pins).toEqual([]);
    expect(saved().progress.first?.status).toBe('done');
  },
);
it('does not clear what another tab saved while the question was open', async () => {
  const key = localKey('book', 'regular');
  await open();
  await ready();
  await visit('#/settings');
  press('記録をすべて削除する');
  localStorage[key] = JSON.stringify(
    setProgress({ first: { status: 'done' } })(saved()),
  );
  press('削除する');
  expect(saved().progress.first?.status).toBe('done');
  expect(screen.getByRole('alert').textContent).toContain('処理を中止しました');
  press('記録をすべて削除する');
  press('削除する');
  expect(saved()).toEqual(blank());
  press(/^元に戻す：記録をすべて削除/);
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
    screen.queryByRole('button', {
      name: '旧版V1の記録を取り込み直す',
    }),
  ).toBeNull();
  press('記録をすべて削除する');
  press('削除する');
  for (const [key, value] of Object.entries(theirs))
    expect(localStorage[key]).toBe(value);
});
it('links every task to its wiki page wherever tasks are listed', async () => {
  const page = 'https://wikiwiki.jp/eft/Prapor/first%20name';
  const links = () =>
    screen
      .getAllByRole('link', { name: 'Wiki：first name' })
      .map((a) => (a as HTMLAnchorElement).href);
  await open();
  await ready();
  expect(links()).toEqual([page]);
  // Pictures of the place are only linked, for tasks that have any.
  expect(document.querySelector('.pictures')).toBeNull();
  fireEvent.click(document.querySelector('.task-name')!);
  expect(
    screen.getByRole<HTMLAnchorElement>('link', { name: /^場所の画像を見る/ })
      .href,
  ).toBe('https://escapefromtarkov.fandom.com/wiki/first#Guide');
  await visit('#/tasks');
  expect(links()).toEqual(expect.arrayContaining([page]));
  expect(new Set(links())).toEqual(new Set([page]));
});
it('offers to copy records only where the current site has some', async () => {
  await open();
  await ready();
  await visit('#/settings');
  const name = '旧版V1の記録を取り込み直す';
  expect(screen.queryByRole('button', { name })).toBeNull();
  cleanup();
  localStorage[bookKey('regular')] = JSON.stringify(
    setProgress({ first: { status: 'done' } })(blank()),
  );
  await open();
  expect(await screen.findByRole('button', { name })).toBeTruthy();
});
it('opens the plan of a teammate without touching the own records', async () => {
  const before = setProgress({ first: { status: 'done' } })(blank());
  localStorage[localKey('book', 'regular')] = JSON.stringify(before);
  await open();
  await screen.findByLabelText('このマップのタスクを検索');
  await visit('#/join/regular/customs/Crossroads/P232-P999.1.B');
  const dialog = document.querySelector('dialog')!;
  expect(dialog.textContent).toContain('仲間の計画：Customs');
  expect(dialog.textContent).toContain('1件のタスクが、このブラウザのデータに');
  // Nothing happens before it is agreed to.
  expect(document.querySelector('.mark-task')).toBeNull();
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'レイドに追加する' }),
  );
  expect(document.querySelector('.mark-task')?.textContent).toBe('P232B');
  expect(names(document.querySelector('.task.chosen')!)).toEqual(['B']);
  expect(saved().exit).toBe('Crossroads');
  // The things to carry are up to the teammate.
  fireEvent.click(screen.getByRole('tab', { name: /^持ち物/ }));
  const theirs = screen.getByRole('heading', {
    name: '仲間のタスクに必要なもの',
  }).parentElement!;
  expect(theirs.textContent).toContain('金のネックレス');
  expect(theirs.querySelector('input')).toBeNull();
  press(/^レイド開始/);
  fireEvent.click(
    within(document.querySelector('#plan-panel')!).getByRole('checkbox'),
  );
  expect(document.querySelector('.mark-task')).toBeNull();
  press('レイドを終了して記録する');
  expect(document.querySelector('dialog')!.textContent).toContain(
    '記録する自分のタスクはありません',
  );
  // It leaves the raid with its record, and comes back with it.
  press('記録して終了する');
  expect(document.querySelector('.task.chosen')).toBeNull();
  press(/^元に戻す：レイドを記録/);
  expect(saved().start).toBeTypeOf('number');
  expect(
    within(document.querySelector('.live-task')!).getByRole<HTMLInputElement>(
      'checkbox',
    ).checked,
  ).toBe(true);
  expect(saved().progress).toEqual(before.progress);
});
it('asks before it changes the mode for a plan, and explains a broken link', async () => {
  await open();
  await ready();
  await visit('#/join/pve/customs/-/P232.1.B');
  press('PvEに切り替える');
  await waitFor(() =>
    expect(document.querySelector('dialog')?.textContent).toContain(
      'first name',
    ),
  );
  await visit('#/join/regular/nowhere/-/P232.1.B');
  expect(document.querySelector('dialog')?.textContent).toContain(
    'リンクを読み取れません',
  );
});
it('offers the plan as text with the map, the names and the tasks', async () => {
  await open();
  fireEvent.click(await ready());
  press('仲間に共有する');
  const text = screen.getByLabelText<HTMLTextAreaElement>('共有する文章').value;
  expect(text.split('\n')).toEqual([
    'Customs（PvP）',
    '【momo】',
    'P232 first name',
    expect.stringMatching(/#\/join\/regular\/customs\/-\/P232\.\w{6}\.momo$/),
  ]);
  press('コピーする');
  await screen.findByText(/コピーできませんでした/);
});
it('keeps lists, exit and clock within reach during a raid', async () => {
  await open();
  fireEvent.click(await ready());
  press(/^レイド開始/);
  const tab = (name: RegExp) => screen.getByRole('tab', { name });
  expect(tab(/^進行/).getAttribute('aria-selected')).toBe('true');
  expect(screen.queryByText('地図の表示項目')).toBeNull();
  // The names of the exits show without pointing at them.
  expect(document.querySelector('.mark-exit')!.textContent).toContain(
    'Crossroads',
  );
  const start = saved().start!;
  press('−1分');
  expect(saved().start).toBe(start - 60000);
  press('+1分');
  expect(saved().start).toBe(start);
  fireEvent.change(screen.getByLabelText('脱出地点'), {
    target: { value: 'Crossroads' },
  });
  expect(saved().exit).toBe('Crossroads');
  // A task that a teammate names can still be found and added.
  fireEvent.click(tab(/^タスク/));
  const second = [...document.querySelectorAll('.task')].find((e) =>
    e.textContent.includes('second name'),
  )!;
  const code = second.querySelector('.code')!.textContent;
  fireEvent.change(screen.getByLabelText('このマップのタスクを検索'), {
    target: { value: code.toLowerCase() + 'b' },
  });
  await screen.findByText('このマップに1件');
  fireEvent.click(screen.getByLabelText('second nameをレイドに追加する'));
  fireEvent.click(tab(/^進行/));
  expect(
    [...document.querySelectorAll('.live-task .code')].map(
      (e) => e.textContent,
    ),
  ).toEqual(['P232', code]);
  // Its two candidates are told apart by a letter, on the map as well.
  expect(
    [...document.querySelectorAll('.live-places button')].map(
      (e) => e.textContent,
    ),
  ).toEqual(['', 'a', 'b']);
  expect(
    [...document.querySelectorAll('.mark-task')].map((e) => e.textContent),
  ).toEqual(expect.arrayContaining([code + 'a', code + 'b']));
});
it('leads from a landmark to a picture of it', async () => {
  await open();
  await ready();
  const bridge = () =>
    document.querySelector<HTMLElement>('[aria-label^="川に架かる橋"]');
  await waitFor(() => expect(bridge()).toBeTruthy());
  fireEvent.click(bridge()!);
  const card = screen.getByRole('region', { name: '選択した地点' });
  expect(
    within(card).getByRole<HTMLAnchorElement>('link', {
      name: 'この場所の写真を見る（英語版Wiki）',
    }).href,
  ).toBe(
    'https://escapefromtarkov.fandom.com/wiki/File:Customs%20Showcase%2020.png',
  );
});
it('shows hidden stashes with a drawing and a link to the real thing', async () => {
  await open();
  await ready();
  const marks = () => [
    ...document.querySelectorAll<HTMLElement>('.mark-box:has(.mark-stash)'),
  ];
  await waitFor(() => expect(marks()).toHaveLength(2));
  // One stop of the Tab key for all of them, then the arrow keys.
  expect(marks().map((e) => e.tabIndex)).toEqual([0, -1]);
  marks()[0]!.focus();
  fireEvent.keyDown(marks()[0]!, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(marks()[1]);
  fireEvent.click(marks()[1]!);
  const card = screen.getByRole('region', { name: '選択した地点' });
  expect(within(card).getByRole('heading').textContent).toBe('隠しスタッシュ2');
  expect(
    within(card).getByRole('img', { name: '隠しバレルの見た目のイラスト' }),
  ).toBeTruthy();
  expect(
    within(card).getByRole<HTMLAnchorElement>('link', {
      name: '実物の写真を見る（英語版Wiki）',
    }).href,
  ).toBe('https://escapefromtarkov.fandom.com/wiki/Buried_barrel_cache');
  // The wiki has a photo of the crate at this very place on Customs.
  fireEvent.click(marks()[0]!);
  expect(
    screen.getByRole<HTMLAnchorElement>('link', {
      name: 'この場所の写真を見る（英語版Wiki）',
    }).href,
  ).toBe(
    'https://escapefromtarkov.fandom.com/wiki/File:CustomsIMAdminGateCache.png',
  );
  press('表示');
  fireEvent.click(screen.getByLabelText(/隠しスタッシュ$/));
  expect(marks()).toHaveLength(0);
});

it('starts in PvE, keeps the chosen mode and points to older PvP records', async () => {
  delete localStorage[site];
  const pressed = () =>
    within(screen.getByRole('group', { name: 'ゲームモード' })).getByRole(
      'button',
      { pressed: true },
    ).textContent;
  await open();
  await ready();
  expect(pressed()).toBe('PvE');
  expect(requests.some((r) => r.includes('/pve/'))).toBe(true);
  expect(screen.queryByText(/最初に開くゲームモード/)).toBeNull();
  cleanup();
  localStorage.clear();
  localStorage[localKey('book', 'regular')] = JSON.stringify(blank());
  await open();
  await ready();
  expect(pressed()).toBe('PvE');
  press('PvPの記録を開く');
  await waitFor(() => expect(pressed()).toBe('PvP'));
  expect(screen.queryByText(/最初に開くゲームモード/)).toBeNull();
  cleanup();
  await open();
  await ready();
  expect(pressed()).toBe('PvP');
});
it('gathers the plans of a group in one link and shows who needs what', async () => {
  await open();
  await ready();
  await visit('#/join/regular/customs/-/P232.1.B/.1.C');
  press('レイドに追加する');
  const second = screen.getByLabelText('second nameをレイドに追加する');
  fireEvent.click(second);
  fireEvent.click(screen.getByLabelText('first nameをレイドに追加する'));
  // The task of B was taken out of the raid. As an own one it comes back.
  fireEvent.click(screen.getByLabelText('first nameをレイドに追加する'));
  press('仲間に共有する');
  const link = shared();
  expect(link).toMatch(
    /customs\/-\/P232-\w\d{3}\.\w{6}\.momo\/\.1\.B\/\.1\.C$/,
  );
  // The next one opens the link of two people who both need the first task.
  cleanup();
  localStorage.clear();
  localStorage[site] = JSON.stringify({ mode: 'regular', name: 'D' });
  location.hash = '';
  await open();
  fireEvent.click(await ready());
  await visit(link.replace('/.1.B', '/P232.1.B'));
  press('レイドに追加する');
  const row = screen
    .getByLabelText('first nameをレイドに追加する')
    .closest('li')!;
  expect(names(row)).toEqual(['自分', 'B', 'momo']);
  const codes = () =>
    [...document.querySelectorAll('.mark-task')].map(
      (e) => e.firstChild!.textContent + e.querySelector('small')!.textContent,
    );
  expect(codes()).toContain('P232BDM');
  expect(codes()).toHaveLength(3);
  // Only the tasks of one person, in the list and on the map.
  const people = screen.getByRole('group', {
    name: '地図と一覧に表示する人',
  });
  fireEvent.click(within(people).getByRole('button', { name: 'B' }));
  expect(codes()).toEqual(['P232BDM']);
  fireEvent.click(within(people).getByRole('button', { name: 'C' }));
  expect(codes()).toEqual([]);
  fireEvent.click(within(people).getByRole('button', { name: '全員' }));
  // A fifth person needs the place of somebody else.
  await visit('#/join/regular/customs/-/P232.2.E');
  const add = screen.getByRole<HTMLButtonElement>('button', {
    name: 'レイドに追加する',
  });
  expect(add.disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: 'C' }));
  expect(add.disabled).toBe(false);
  fireEvent.click(add);
  press('仲間に共有する');
  expect(shared()).toMatch(/\.D\/P232\.1\.B\/P232\.2\.E\/.*\.momo$/);
});
it('asks for a name before it makes a link', async () => {
  localStorage[site] = JSON.stringify({ mode: 'regular' });
  await open();
  fireEvent.click(await ready());
  press('仲間に共有する');
  expect(screen.queryByLabelText('共有する文章')).toBeNull();
  const copy = screen.getByRole<HTMLButtonElement>('button', {
    name: 'コピーする',
  });
  expect(copy.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/^自分の名前/), {
    target: { value: ' もも ' },
  });
  expect(shared()).toContain(encodeURIComponent('もも'));
  expect(JSON.parse(localStorage[site])).toMatchObject({
    mode: 'regular',
    name: 'もも',
  });
});
it('lists what to bring above the map, and folds the list into one line', async () => {
  await open();
  expect(screen.queryByRole('region', { name: '必要なもの' })).toBeNull();
  fireEvent.click(await ready());
  const bar = () => within(screen.getByRole('region', { name: '必要なもの' }));
  const head = () => bar().getByRole('button', { name: /^必要なもの/ });
  // The key and the three necklaces of the task, with its code.
  expect(head().textContent).toBe('必要なもの0/2');
  expect(
    bar()
      .getAllByRole('list')
      .map((l) => l.getAttribute('aria-label')),
  ).toEqual(['鍵', '設置・使用']);
  expect(
    bar().getByText('金のネックレス ×3').closest('li')!.querySelector('.code')!
      .textContent,
  ).toBe('P232');
  // A tick here is the same as one in the list of things to carry.
  fireEvent.click(bar().getByLabelText('金のネックレス ×3'));
  expect(head().textContent).toBe('必要なもの1/2');
  fireEvent.click(screen.getByRole('tab', { name: /^持ち物/ }));
  expect(
    screen.getByLabelText<HTMLInputElement>('金のネックレス ×3を準備済みにする')
      .checked,
  ).toBe(true);
  fireEvent.click(head());
  expect(head().getAttribute('aria-expanded')).toBe('false');
  expect(bar().queryByRole('list')).toBeNull();
  // The choice outlasts a reload.
  cleanup();
  await open();
  await screen.findByRole('region', { name: '必要なもの' });
  expect(head().getAttribute('aria-expanded')).toBe('false');
  // So does the open tab. Without tasks there is nothing to bring.
  expect(
    screen.getByRole('tab', { name: /^持ち物/ }).getAttribute('aria-selected'),
  ).toBe('true');
  fireEvent.click(screen.getByRole('tab', { name: /^タスク/ }));
  fireEvent.click(
    await screen.findByLabelText<HTMLInputElement>(
      /first nameをレイド(に追加する|から外す)/,
    ),
  );
  expect(screen.queryByRole('region', { name: '必要なもの' })).toBeNull();
});
it('outlines a task in the same colour in the list, on the map and above it', async () => {
  await open();
  fireEvent.click(await ready());
  fireEvent.click(screen.getByLabelText('second nameをレイドに追加する'));
  const border = (e: Element | null) => (e as HTMLElement).style.borderColor;
  const row = (name: string) =>
    [...document.querySelectorAll('.task.chosen')].find((e) =>
      e.textContent.includes(name),
    )!;
  const first = border(row('first name').querySelector('.code'));
  expect(first).toMatch(/^rgb/);
  expect(border(row('second name').querySelector('.code'))).not.toBe(first);
  expect(border(document.querySelector('.kit .code'))).toBe(first);
  const mark = [...document.querySelectorAll<HTMLElement>('.mark-task')].find(
    (e) => e.textContent === 'P232',
  )!;
  const probe = document.createElement('i');
  probe.style.borderColor = mark.style.getPropertyValue('--ring');
  expect(probe.style.borderColor).toBe(first);
  // Tasks that are not in the raid stay plain.
  expect(border(document.querySelector('.task:not(.chosen) .code'))).toBe('');
});
it('opens Factory where the night version was open in an older version', async () => {
  const key = localKey('prefs', 'regular');
  await open();
  await ready();
  cleanup();
  const old = JSON.parse(localStorage[key] ?? '{}') as Record<string, unknown>;
  localStorage[key] = JSON.stringify({
    ...defaultPrefs,
    ...old,
    mapId: '59fc81d786f774390775787e',
    customMaps: ['59fc81d786f774390775787e', 'customs'],
  });
  await open();
  await waitFor(() =>
    expect(document.querySelector('.picker-now strong')!.textContent).toBe(
      'factory',
    ),
  );
});
it('puts a place into the raid from the list and takes all of them out', async () => {
  await open();
  await ready();
  fireEvent.click(screen.getByRole('tab', { name: 'マップ情報' }));
  press(/^漁る場所/);
  const stashes = () => [
    ...document.querySelectorAll<HTMLElement>('.numbers button'),
  ];
  const taken = () =>
    stashes().filter((s) => s.getAttribute('aria-checked') === 'true').length;
  expect(stashes()).toHaveLength(2);
  fireEvent.click(stashes()[0]!);
  fireEvent.click(stashes()[1]!);
  expect(taken()).toBe(2);
  const prefs = () =>
    JSON.parse(localStorage[localKey('prefs', 'regular')]) as {
      spots: Record<string, string[]>;
    };
  await waitFor(() => expect(Object.values(prefs().spots)[0]).toHaveLength(2));
  press('すべて外す');
  expect(taken()).toBe(0);
  // It was a slip of the hand.
  press(/^元に戻す/);
  expect(taken()).toBe(2);
});
it('finds a key, marks it as owned, packs it, and remembers all of it', async () => {
  const data: Record<string, unknown> = raw();
  const marked = '5780cf7f2459777de4559322',
    bunker = '5d80c60f86f77440373c4ece';
  const maps = (data.maps as { maps: Record<string, { locks?: object[] }> })
    .maps;
  const at = (x: number) => ({ x, y: 0, z: x });
  maps[customs]!.locks!.push({ position: at(50), key: marked });
  maps[factory]!.locks = [{ position: at(20), key: bunker }];
  Object.assign(data.items_ja as object, {
    [marked + ' Name']: 'マークの刻まれた鍵',
    [marked + ' ShortName']: 'Dorm mrk.',
    [bunker + ' Name']: '兵舎の鍵',
  });
  vi.stubGlobal('fetch', async (input: string) =>
    Response.json({ data: data[input.split('/').at(-1)!] ?? {} }),
  );
  await open();
  await ready();
  const tab = () => fireEvent.click(screen.getByRole('tab', { name: /^鍵/ }));
  const rows = () =>
    [...document.querySelectorAll('#plan-panel .item .plain')].map(
      (e) => e.firstChild!.firstChild!.textContent,
    );
  const search = (value: string) =>
    fireEvent.change(screen.getByLabelText('鍵を検索'), { target: { value } });
  const marks = () =>
    document.querySelectorAll('.leaflet-marker-pane .mark-key').length;
  tab();
  // By class and not by tasks: the chosen ones are listed above the map.
  expect(rows()).toEqual(['マークの刻まれた鍵', '寮の鍵 A']);
  // Keys stay off the map until a task in the raid or the player has them.
  expect(marks()).toBe(0);
  // By the text on the key, by what lies behind the door, and by its English name.
  for (const words of ['dorm mrk', '武器ケース', 'room 314', '３１４号室']) {
    search('nothing');
    await waitFor(() => expect(rows()).toEqual([]));
    search(words);
    // Keys of other maps may follow below.
    await waitFor(() => expect(rows()[0]).toBe('マークの刻まれた鍵'));
  }
  // Its class is switched on with the key, even if it was switched off before.
  const layers = () =>
    JSON.parse(localStorage[localKey('prefs', 'regular')]!) as {
      hidden: string[];
    };
  press('表示');
  const row = (name: string) =>
    [...document.querySelectorAll('.layers li')].find((e) =>
      e.textContent.startsWith(name),
    )!;
  expect(row('レアな鍵').textContent).toContain('未所持');
  press('マークの刻まれた鍵を持っている');
  expect(marks()).toBe(1);
  fireEvent.click(screen.getByLabelText('レアな鍵'));
  expect(marks()).toBe(0);
  press('マークの刻まれた鍵を持っている');
  press('マークの刻まれた鍵を持っている');
  expect(marks()).toBe(1);
  expect(layers().hidden).not.toContain('keyRare');
  expect(layers().hidden).toContain('keyRest');
  // There is nothing to switch for a class without a key.
  expect(screen.queryByLabelText('うまい鍵')).toBeNull();
  press('マークの刻まれた鍵を持ち物に入れる');
  expect(
    screen.getByRole('region', { name: '必要なもの' }).textContent,
  ).toContain('マークの刻まれた鍵');
  // A key of another map goes into the bag for that map.
  search('兵舎');
  await waitFor(() => expect(rows()).toEqual(['兵舎の鍵']));
  press('兵舎の鍵を持ち物に入れる');
  await screen.findByText('「兵舎の鍵」を、factoryの持ち物に入れました。');
  // A map is found by its name and by what players call it.
  for (const words of ['factory', 'ファクトリー', '工場']) {
    search('dorm mrk');
    await waitFor(() => expect(rows()).toEqual(['マークの刻まれた鍵']));
    search(words);
    await waitFor(() => expect(rows()).toEqual(['兵舎の鍵']));
  }
  search('');
  await waitFor(() => expect(rows()).toHaveLength(2));
  const pick = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  pick('鍵を使うマップ', factory);
  expect(rows()).toEqual(['兵舎の鍵']);
  pick('鍵を使うマップ', 'all');
  pick('鍵の並び順', 'place');
  expect(
    [...document.querySelectorAll('#plan-panel .group h3')].map(
      (e) => e.textContent,
    ),
  ).toEqual(['Customsの鍵2', 'factoryの鍵1']);
  cleanup();
  await open();
  await screen.findByRole('tab', { name: /^鍵/, selected: true });
  await waitFor(() => expect(rows()).toHaveLength(3));
  const pressed = () =>
    screen
      .getAllByRole('button', { name: /を持っている$/, pressed: true })
      .map((b) => b.getAttribute('aria-label'));
  expect(pressed()).toEqual(['マークの刻まれた鍵を持っている']);
  expect(
    screen.getByRole('button', { name: 'マークの刻まれた鍵を持ち物から外す' }),
  ).toBeTruthy();
  // Another tab of the browser gives the key away.
  const key = localKey('prefs', 'regular');
  localStorage[key] = JSON.stringify({
    ...JSON.parse(localStorage[key]!),
    keys: [],
  });
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key }));
  });
  expect(
    screen.queryAllByRole('button', { pressed: true, name: /持っている$/ }),
  ).toEqual([]);
});
it('announces what is put on the map, and tells which added task is the closest', async () => {
  await open();
  await ready();
  const waves = () => document.querySelectorAll('.wave').length;
  const note = () =>
    screen.queryByRole('group', { name: 'いちばん近いタスク' });
  // What was there before is no news.
  expect(waves()).toBe(0);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const begin = (x: number) => {
    fireEvent.click(
      within(document.querySelector<HTMLElement>('.dock')!).getByRole(
        'button',
        { name: '湧いた地点' },
      ),
    );
    fireEvent.click(document.querySelector('.leaflet-container')!, {
      clientX: x,
      clientY: 300,
    });
  };
  begin(450);
  // No raid was started for it.
  expect(saved()?.start ?? null).toBeNull();
  expect(waves()).toBe(1);
  // Nothing was added, so it only says what it is for.
  expect(note()!.textContent).toContain('タスクをレイドに追加すると');
  expect(note()!.textContent).not.toContain('first name');
  await wait(3000);
  expect(waves()).toBe(0);
  await wait(3000);
  expect(note()).toBeNull();

  fireEvent.click(screen.getByLabelText('first nameをレイドに追加する'));
  begin(460);
  expect(within(note()!).getByText('first name')).toBeTruthy();
  // It waits for whoever is reading.
  fireEvent.pointerEnter(note()!);
  await wait(20000);
  expect(note()).not.toBeNull();
  fireEvent.pointerLeave(note()!);
  await wait(14000);
  expect(note()).not.toBeNull();
  await wait(2000);
  expect(note()).toBeNull();
  // Its mark has got a name in the meantime, and still takes the focus.
  const failed = vi.fn();
  window.addEventListener('error', failed);
  const mark = document.querySelector<HTMLElement>(
    '.mark-box[aria-label="湧いた地点"]',
  )!;
  mark.focus();
  expect(document.activeElement).toBe(mark);
  window.removeEventListener('error', failed);
  expect(failed).not.toHaveBeenCalled();
});
it('guides to an exit, until it is switched off for good', async () => {
  const guide = () => screen.queryByRole('region', { name: '使い方の案内' });
  const now = () => guide()!.querySelector('[aria-current=step]')!.textContent;
  const inGuide = (name: string) =>
    fireEvent.click(within(guide()!).getByRole('button', { name }));
  await open();
  await ready();
  expect(now()).toBe('1湧いた地点を置く');
  inGuide('地図に置く');
  // The same words are where the place is chosen.
  expect(guide()!.textContent).toContain('地図で選んでください');
  fireEvent.click(document.querySelector('.leaflet-container')!, {
    clientX: 450,
    clientY: 300,
  });
  expect(now()).toBe('2脱出地点を選ぶ');
  expect(guide()!.textContent).toMatch(/候補は\d+か所です/);
  // Only the current step is explained, with a page that shows all in pictures.
  expect(guide()!.querySelectorAll('p')).toHaveLength(1);
  expect(within(guide()!).getByRole('link').textContent).toBe('画像で見る');
  fireEvent.change(exit(), { target: { value: exit().options[1]!.value } });
  expect(now()).toBe('3方法を確認する');
  const more = within(guide()!).getByRole('link', {
    name: 'ほかの使い方を見る',
  });
  expect(more.getAttribute('href')).toBe('#/help');
  // Closed for now, it stays so in the other mode and comes back with a visit.
  inGuide('案内を閉じる');
  expect(guide()).toBeNull();
  press('PvE');
  await ready();
  expect(guide()).toBeNull();
  press('PvP');
  await ready();
  cleanup();
  await open();
  await ready();
  expect(guide()).not.toBeNull();
  fireEvent.click(within(guide()!).getByLabelText('今後は表示しない'));
  expect(guide()).not.toBeNull();
  inGuide('案内を閉じる');
  expect(document.querySelector('.toasts')!.textContent).toContain(
    'いつでも確認できます',
  );
  cleanup();
  await open();
  await ready();
  expect(guide()).toBeNull();
  // The settings have the same switch.
  await visit('#/settings');
  fireEvent.click(screen.getByLabelText('サイトを開いたときに表示する'));
  expect(JSON.parse(localStorage['tarkov-companion.app2.site']!)).toMatchObject(
    { guided: true },
  );
}, 15000);
it('guides players of an earlier version from the first step', async () => {
  const guide = () => screen.getByRole('region', { name: '使い方の案内' });
  const now = () => guide().querySelector('[aria-current=step]')!.textContent;
  const site = 'tarkov-companion.app2.site';
  const mark = (x: number) => {
    fireEvent.click(document.querySelector('[data-tool=start]')!);
    fireEvent.click(document.querySelector('.leaflet-container')!, {
      clientX: x,
      clientY: 300,
    });
  };
  const again = async () => {
    cleanup();
    // The record of a version that knew no guide.
    localStorage.setItem(
      site,
      JSON.stringify({ ...JSON.parse(localStorage[site]!), guided: undefined }),
    );
    await open();
    await ready();
  };
  await open();
  await ready();
  mark(450);
  fireEvent.change(exit(), { target: { value: exit().options[1]!.value } });
  await again();
  // What is left of the last raid is no step that was just done.
  expect(exit().value).not.toBe('');
  expect(now()).toBe('1湧いた地点を置く');
  const next = () =>
    fireEvent.click(within(guide()).getByRole('button', { name: '次へ' }));
  next();
  expect(now()).toBe('2脱出地点を選ぶ');
  next();
  expect(now()).toBe('3方法を確認する');
  await again();
  // Doing it anew goes on by itself.
  mark(420);
  expect(now()).toBe('2脱出地点を選ぶ');
  fireEvent.change(exit(), { target: { value: '' } });
  fireEvent.change(exit(), { target: { value: exit().options[1]!.value } });
  next();
  expect(now()).toBe('3方法を確認する');
});
it('explains each part in pictures, and lets the player try it', async () => {
  const guide = () => screen.queryByRole('region', { name: '使い方の案内' });
  const now = () => guide()!.querySelector('[aria-current=step]')!.textContent;
  await open();
  await ready();
  await visit('#/help');
  const list = screen.getByRole('navigation', { name: '使い方の項目' });
  const topics = within(list).getAllByRole('link');
  expect(list.querySelector('[aria-current=page]')).toBe(topics[0]);
  // Without rooms there is nothing to tell about friends.
  expect(within(list).queryByText('仲間と共有する')).toBeNull();
  const article = () => document.querySelector('.help article')!;
  expect(article().querySelectorAll('img')).toHaveLength(4);
  for (const topic of topics) {
    await visit(topic.getAttribute('href')!);
    expect(article().querySelector('h1')!.textContent).toBe(topic.textContent);
    // Every frame in a picture has its step, with the same number.
    const numbers = (where: string) =>
      [...article().querySelectorAll(where)].map((e) => e.textContent);
    expect(numbers('.help-shot > i')).toEqual(numbers('.help-part li > i'));
  }
  await visit('#/help/unknown');
  expect(article().querySelector('h1')!.textContent).toBe(
    topics[0]!.textContent,
  );
  await visit('#/help/task');
  press('地図で順番に試す');
  await waitFor(() => expect(location.hash).toBe('#/raid'));
  expect(now()).toBe('1タスクを追加する');
  fireEvent.click(screen.getByLabelText('first nameをレイドに追加する'));
  expect(now()).toBe('2場所を確認する');
  fireEvent.click(within(guide()!).getByRole('button', { name: '地図で見る' }));
  expect(now()).toBe('3必要なものを用意する');
  // A raid needs the room. The pages are still there, without trying it.
  press(/^レイド開始/);
  expect(guide()).toBeNull();
  await visit('#/help/task');
  expect(article().querySelector('h1')!.textContent).toBe('タスクを進める');
  expect(screen.queryByRole('button', { name: '地図で順番に試す' })).toBeNull();
}, 15000);
it('guides to a room, and sees who has joined', async () => {
  await open(relay.dial);
  await ready();
  const guide = () => screen.getByRole('region', { name: '使い方の案内' });
  const now = () => guide().querySelector('[aria-current=step]')!.textContent;
  await visit('#/help/crew');
  press('地図で順番に試す');
  await waitFor(() => expect(location.hash).toBe('#/raid'));
  expect(now()).toBe('1ルームを作る');
  fireEvent.click(
    within(guide()).getByRole('button', { name: '仲間の画面を開く' }),
  );
  await waitFor(() => expect(location.hash).toBe('#/friends'));
  const code = await room(false);
  await visit('#/raid');
  expect(now()).toBe('2招待リンクを送る');
  const bob = await friend(code);
  try {
    await waitFor(() => expect(now()).toBe('3計画を共有する'));
  } finally {
    bob.leave();
  }
});
it('says what to begin with, and where a task of another map is', async () => {
  await open();
  await ready();
  const plan = within(document.getElementById('plan-panel')!);
  fireEvent.change(plan.getByRole('searchbox'), {
    target: { value: 'third name' },
  });
  await plan.findByText('このマップに0件');
  // Nothing else has to be pressed to see it.
  expect(
    plan.getByRole('link', { name: /third name/ }).getAttribute('href'),
  ).toBe('#/tasks/third');
  expect(plan.queryByRole('button', { name: /^ほかのマップ/ })).toBeNull();
  fireEvent.change(plan.getByRole('searchbox'), { target: { value: '' } });
  // A task that is only chosen for the raid is no record of the game.
  fireEvent.click(await screen.findByLabelText('first nameをレイドに追加する'));
  await visit('#/tasks');
  const side = document.querySelector('.detail')!;
  expect(side.textContent).toContain('はじめに登録すること');
  fireEvent.click(screen.getAllByRole('button', { name: '受注中にする' })[0]!);
  expect(side.textContent).not.toContain('はじめに登録すること');
});
it('recommends no task that only a friend has added', async () => {
  localStorage[localKey('book', 'regular')] = JSON.stringify(
    setProgress({ second: { status: 'active' } })(blank()),
  );
  await open(relay.dial);
  await ready();
  const bob = await friend(await room(false), { tasks: { first: [] } });
  try {
    await visit('#/raid');
    await waitFor(() => expect(names(document.body)).toContain('Bob'));
    press('湧いた地点');
    fireEvent.click(document.querySelector('.leaflet-container')!, {
      clientX: 450,
      clientY: 300,
    });
    const note = screen.getByRole('group', { name: 'いちばん近いタスク' });
    // Nothing was added here, so it is the one that was accepted.
    expect(note.textContent).toMatch(/second name.*受注中/);
    expect(note.textContent).not.toContain('first name');
    // What was added comes first, wherever it is.
    fireEvent.click(
      screen.getAllByLabelText(/first nameをレイドに追加する/)[0]!,
    );
    expect(note.textContent).toContain('first name');
    expect(note.textContent).not.toContain('受注中');
  } finally {
    bob.leave();
  }
});
it('announces what a friend put on the map once it is seen', async () => {
  await open(relay.dial);
  await ready();
  const bob = await friend(await room(false));
  const waves = () => document.querySelectorAll('.wave').length;
  const away = (hidden: boolean) => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: hidden,
    });
    fireEvent(document, new Event('visibilitychange'));
  };
  const at = { mapId: customs, x: 40, y: 40, floor: '1F' };
  try {
    await visit('#/raid');
    await screen.findByText('2人が接続中');
    bob.share({ ...at, at: Date.now() });
    await waitFor(() => expect(waves()).toBe(1));
    await waitFor(() => expect(waves()).toBe(0), { timeout: 4000 });
    // Meanwhile the game is in front of the browser.
    away(true);
    bob.share({ ...at, x: 90, at: Date.now() });
    await waitFor(() =>
      expect(
        document.querySelector('.mark-box[aria-label="Bob"]'),
      ).toBeTruthy(),
    );
    await new Promise((done) => setTimeout(done, 500));
    expect(waves()).toBe(0);
    act(() => away(false));
    expect(waves()).toBe(1);
    act(() => away(false));
    expect(waves()).toBe(1);
  } finally {
    Reflect.deleteProperty(document, 'hidden');
    bob.leave();
  }
}, 15000);
it('ends a raid without the timer once nobody can be in it any more', async () => {
  await open();
  await ready();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const place = (tool: string) => {
    press(tool);
    fireEvent.click(document.querySelector('.leaflet-container')!, {
      clientX: 450,
      clientY: 300,
    });
  };
  const marks = (name: string) =>
    document.querySelectorAll('.mark-box[aria-label^="' + name + '"]').length;
  place('ピン');
  fireEvent.click(screen.getByLabelText('レイド終了時に削除する'));
  press('保存');
  place('湧いた地点');
  expect([marks('湧いた地点'), marks('ピン 1')]).toEqual([1, 1]);
  // Nobody plans a route here, so there is no tool for it.
  expect(screen.queryByRole('button', { name: '経由地' })).toBeNull();
  // This map has 35 minutes.
  await wait(34 * 60000);
  expect(marks('湧いた地点')).toBe(1);
  await wait(61000);
  expect([marks('湧いた地点'), marks('ピン 1')]).toEqual([0, 0]);
  // What is brought back stays.
  press(/^元に戻す：レイドの時間が過ぎたため/);
  await wait(60000);
  expect([marks('湧いた地点'), marks('ピン 1')]).toEqual([1, 1]);
});
it('turns the map with the compass and closes what is open with Escape', async () => {
  await open();
  await ready();
  const compass = () => screen.getByRole('button', { name: /^方位/ });
  const first = compass().getAttribute('aria-label');
  fireEvent.click(compass());
  expect(compass().getAttribute('aria-label')).not.toBe(first);
  for (let i = 0; i < 3; i++) fireEvent.click(compass());
  expect(compass().getAttribute('aria-label')).toBe(first);
  press('湧いた地点');
  const tool = () => screen.getByRole('button', { name: '湧いた地点' });
  expect(tool().getAttribute('aria-pressed')).toBe('true');
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(tool().getAttribute('aria-pressed')).toBe('false');
});

/** The people shown with something, without their letters. */
const names = (box: Element) =>
  [...box.querySelectorAll('.people .who')].map(
    (e) => e.lastChild!.textContent,
  );

/** A friend in the same room, without a page. */
async function friend(code: string, more: object = {}) {
  const kept = new Map<string, string>();
  const store = new RoomStore(relay.dial, () => ({
    getItem: (k) => kept.get(k) ?? null,
    setItem: (k, v) => void kept.set(k, v),
    removeItem: (k) => void kept.delete(k),
  }));
  store.open(code);
  const say = (next: object) =>
    store.tell({
      name: 'Bob',
      mode: 'regular',
      mapId: customs,
      raid: null,
      exit: { mapId: '', title: '' },
      tasks: {},
      held: [],
      done: null,
      spots: {},
      seen: [],
      pins: [],
      routes: [],
      pictures: [],
      ...next,
    });
  say(more);
  await waitFor(() => expect(store.get().live).toBe(true));
  return Object.assign(store, { say });
}
const relay = (() => {
  const ears = new Set<{ topic: string; hear: (text: string) => void }>();
  const dial: Dial = (topic, on) => {
    const ear = { topic, hear: on.text };
    ears.add(ear);
    queueMicrotask(() => on.ready(true));
    return {
      send: (text) =>
        ears.forEach((e) => e !== ear && e.topic === topic && e.hear(text)),
      close: () => ears.delete(ear),
    };
  };
  return { dial, ears };
})();
it('offers no room where no server is set up', async () => {
  await open();
  await ready();
  await visit('#/friends');
  expect(screen.queryByRole('button', { name: 'ルームを作る' })).toBeNull();
  await visit('#/room/' + 'a'.repeat(24));
  expect(document.querySelector('dialog')!.textContent).toContain(
    'ルームを利用できません',
  );
});
it('keeps a position to itself that was set before the room', async () => {
  await open(relay.dial);
  await ready();
  const me = () =>
    within(screen.getByRole('group', { name: '地図の操作' })).getByRole(
      'button',
      { name: '現在地' },
    );
  fireEvent.click(me());
  press('座標を入力する');
  for (const name of ['X', 'Z'])
    fireEvent.change(screen.getByLabelText(name), { target: { value: '10' } });
  press('置く');
  await visit('#/friends');
  press('ルームを作る');
  const code = screen
    .getByLabelText<HTMLInputElement>('招待リンク')
    .value.split('/')
    .at(-1)!;
  const bob = await friend(code);
  try {
    await visit('#/raid');
    fireEvent.click(await ready());
    await waitFor(() =>
      expect(bob.get().people[0]?.person.tasks).toHaveProperty('first'),
    );
    expect(bob.get().people[0]!.person.fix).toBeNull();
    expect(
      screen.getByRole('button', { name: '現在地を仲間と共有' }),
    ).toBeTruthy();
  } finally {
    bob.leave();
  }
});
it('sends a position once it is set by hand, and none after that was stopped', async () => {
  localStorage[localKey('book', 'regular')] = JSON.stringify({
    ...blank(),
    pins: [
      {
        id: crypto.randomUUID(),
        x: 1,
        y: 2,
        mapId: customs,
        floor: '1F',
        name: '前のピン',
        color: 'amber',
        icon: 'pin',
        note: '',
        shared: true,
        temporary: false,
      },
    ],
  });
  await open(relay.dial);
  await ready();
  await visit('#/friends');
  press('ルームを作る');
  const code = screen
    .getByLabelText<HTMLInputElement>('招待リンク')
    .value.split('/')
    .at(-1)!;
  const bob = await friend(code);
  try {
    await visit('#/raid');
    const received = () => bob.get().people[0]?.person.fix;
    await waitFor(() => expect(received()).toBeNull());
    fireEvent.click(
      within(screen.getByRole('group', { name: '地図の操作' })).getByRole(
        'button',
        { name: '現在地' },
      ),
    );
    press('座標を入力する');
    for (const name of ['X', 'Z']) {
      fireEvent.change(screen.getByLabelText(name), {
        target: { value: '10' },
      });
    }
    press('置く');
    const share = '現在地を仲間と共有';
    const stop = '現在地の共有を停止';
    await waitFor(() => expect(received()?.mapId).toBe(customs));
    press(stop);
    await waitFor(() => expect(received()).toBeNull());
    // Whoever has stopped it does not share the next one unasked.
    const me = () =>
      within(screen.getByRole('group', { name: '地図の操作' })).getByRole(
        'button',
        { name: '現在地' },
      );
    fireEvent.click(me());
    const choice = () =>
      screen.getByLabelText<HTMLInputElement>(
        '置いた現在地を仲間と90秒間共有する',
      );
    expect(choice().checked).toBe(false);
    press('座標を入力する');
    for (const name of ['X', 'Z'])
      fireEvent.change(screen.getByLabelText(name), {
        target: { value: '20' },
      });
    press('置く');
    expect(screen.getByRole('button', { name: share })).toBeTruthy();
    // Another change arrives, and the position is still not part of it.
    fireEvent.click(await ready());
    await waitFor(() =>
      expect(bob.get().people[0]?.person.tasks).toHaveProperty('first'),
    );
    expect(received()).toBeNull();
    press(share);
    await waitFor(() => expect(received()?.mapId).toBe(customs));
    fireEvent.click(
      within(screen.getByRole('group', { name: '地図の操作' })).getByRole(
        'button',
        { name: '現在地' },
      ),
    );
    press('現在地を削除する');
    await waitFor(() => expect(received()).toBeNull());
    expect(screen.queryByRole('button', { name: stop })).toBeNull();
    await visit('#/friends');
    const bobFix = { x: 1, y: 2, mapId: customs, floor: '1F', at: Date.now() };
    bob.share(bobFix);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Bobの現在地を見る' }),
    );
    await waitFor(() => expect(location.hash).toBe('#/raid'));
    // A pin that an older version has marked as shared is not sent unasked.
    await visit('#/friends');
    const pins = () => bob.get().people[0]!.person.pins;
    expect(pins()).toEqual([]);
    press('ピンをすべて共有する');
    await waitFor(() => expect(pins()).toHaveLength(1));
    // The next room gets nothing that was chosen for this one.
    press('退出する');
    press('ルームを作る');
    const next = await friend(
      screen
        .getByLabelText<HTMLInputElement>('招待リンク')
        .value.split('/')
        .at(-1)!,
    );
    try {
      await waitFor(() => expect(next.get().people).toHaveLength(1));
      expect(next.get().people[0]!.person.pins).toEqual([]);
      press('ピンをすべて共有する');
      await waitFor(() =>
        expect(next.get().people[0]!.person.pins).toHaveLength(1),
      );
      press('すべて共有しない');
      await waitFor(() =>
        expect(next.get().people[0]!.person.pins).toHaveLength(0),
      );
    } finally {
      next.leave();
    }
  } finally {
    bob.leave();
  }
});

it('shares tasks, places and the exit in a room, and takes nothing over unasked', async () => {
  await open(relay.dial);
  fireEvent.click(await ready());
  await visit('#/friends');
  press('ルームを作る');
  const link = () =>
    screen.getByLabelText<HTMLInputElement>('招待リンク').value;
  const code = link().split('/').at(-1)!;
  expect(link()).toContain('#/room/');
  // Who comes in later is news, so it has to be later by the clock.
  await new Promise((r) => setTimeout(r, 5));
  const bob = await friend(code, {
    tasks: { second: [] },
    exit: { mapId: customs, title: 'Crossroads' },
  });
  await screen.findByText('Bobがルームに参加しました。');
  // Bob hears about the own plan.
  await waitFor(() =>
    expect(bob.get().people[0]?.person).toMatchObject({
      name: 'momo',
      tasks: { first: [] },
    }),
  );
  await visit('#/raid');
  const row = [...document.querySelectorAll('.task.chosen')].find((e) =>
    e.textContent.includes('second name'),
  )!;
  expect(row.textContent).toContain('Bob');
  expect(saved().progress.second).toBeUndefined();
  // Both can need the same task.
  const both = screen.getByLabelText('second nameをレイドに追加する');
  expect(both.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(both);
  expect(saved().progress.second!.chosen).toBe(true);
  await waitFor(() =>
    expect(bob.get().people[0]!.person.tasks).toHaveProperty('second'),
  );
  fireEvent.click(screen.getByLabelText('second nameをレイドに追加する'));
  expect(saved().progress.second!.chosen).toBe(false);
  expect(document.querySelectorAll('.live-task, .task.chosen')).toHaveLength(2);
  // The exit of Bob is an offer.
  expect(saved().exit).toBe('');
  press('同じにする');
  expect(saved().exit).toBe('Crossroads');
  await waitFor(() =>
    expect(bob.get().people[0]!.person.exit.title).toBe('Crossroads'),
  );
  // Accepted tasks that are not in the raid are only sent while that is chosen.
  const theirs = () => bob.get().people[0]!.person;
  const first = () => screen.getByLabelText('first nameをレイドに追加する');
  await visit('#/tasks/first');
  fireEvent.click(await screen.findByRole('button', { name: '受注中' }));
  await visit('#/raid');
  fireEvent.click(first());
  await waitFor(() => expect(theirs().tasks).toEqual({}));
  expect([saved().progress.first!.status, theirs().held]).toEqual([
    'active',
    [],
  ]);
  await visit('#/friends');
  const also = () => screen.getByLabelText(/受注中のタスクも共有する/);
  fireEvent.click(also());
  await waitFor(() => expect(theirs().held).toEqual(['first']));
  fireEvent.click(also());
  await waitFor(() => expect(theirs().held).toEqual([]));
  await visit('#/raid');
  fireEvent.click(first());
  // Both raids can run on the same clock.
  bob.say({ raid: { mapId: customs, start: Date.now() - 60000, minutes: 35 } });
  fireEvent.click(
    await screen.findByRole('button', { name: '合わせて開始する' }),
  );
  expect(Math.abs(Date.now() - 60000 - saved().start!)).toBeLessThan(3000);
  // Once Bob has left, his tasks are gone as well.
  bob.leave();
  await waitFor(() =>
    expect(document.querySelectorAll('.live-task')).toHaveLength(1),
  );
  await visit('#/friends');
  press('退出する');
  expect(localStorage.getItem('tarkov-companion.app2.room')).toBeNull();
  expect(
    await screen.findByRole('button', { name: 'ルームを作る' }),
  ).toBeTruthy();
});
it('enters the room of a link only after a name and a press', async () => {
  localStorage[site] = JSON.stringify({ mode: 'regular', name: '' });
  const bob = await friend('b'.repeat(24), { tasks: { second: [] } });
  await open(relay.dial);
  await ready();
  await visit('#/room/' + 'b'.repeat(24));
  const dialog = () => within(document.querySelector('dialog')!);
  expect(bob.get().people).toEqual([]);
  fireEvent.change(dialog().getByRole('textbox'), { target: { value: 'Aki' } });
  fireEvent.click(dialog().getByRole('button', { name: '参加する' }));
  await waitFor(() => expect(bob.get().people[0]?.person.name).toBe('Aki'));
  await waitFor(() =>
    expect(document.querySelector('.task.chosen')!.textContent).toContain(
      'second name',
    ),
  );
  bob.leave();
});

/** A second map to plan for, with an exit, a task and things to bring. */
function twoMaps() {
  const data: Record<string, unknown> = raw();
  const { maps } = data.maps as { maps: Record<string, object> };
  const at = { x: 20, y: 0, z: 20 };
  maps[factory] = {
    ...maps[factory],
    extracts: [{ name: 'Gate 3', faction: 'pmc', position: at }],
    locks: [{ position: at, key: 'key-9' }],
  };
  const { tasks } = data.tasks as { tasks: Record<string, object> };
  tasks.hunt = {
    ...tasks.hunt,
    objectives: [
      {
        id: 'mark',
        type: 'plantItem',
        description: 'mark text',
        optional: false,
        count: 1,
        maps: [factory],
        items: ['marker'],
        zones: [{ map: factory, position: at }],
      },
    ],
  };
  Object.assign(data.items_ja as object, {
    'marker Name': 'マーカー',
    'key-9 Name': '工場の鍵',
  });
  vi.stubGlobal('fetch', async (input: string) =>
    Response.json({ data: data[input.split('/').at(-1)!] ?? {} }),
  );
}
it('opens the dark variant of The Lab only from The Lab', async () => {
  twoMaps();
  const answer = fetch as unknown as (url: string) => Promise<Response>;
  vi.stubGlobal('fetch', async (url: string) => {
    const body = (await (await answer(url)).json()) as {
      data: { maps: Record<string, { name: string }> };
    };
    if (url.endsWith('/maps')) {
      const { maps } = body.data;
      for (const [id, normalizedName] of [
        ['lab', 'the-lab'],
        ['dark', 'the-lab-dark'],
        [tutorial, 'ground-zero-tutorial'],
      ] as const)
        maps[id] = {
          ...maps[factory]!,
          id,
          name: normalizedName,
          normalizedName,
        } as (typeof maps)[string];
    }
    return Response.json(body);
  });
  await open();
  await ready();
  fireEvent.click(document.querySelector('.picker-now')!);
  const names = [...document.querySelectorAll('.picker-list strong')].map(
    (e) => e.textContent,
  );
  expect(names).toHaveLength(4);
  expect(names).toContain('the-lab');
  expect(screen.queryByText('The Lab(dark)に切り替える')).toBeNull();
  fireEvent.click(document.querySelector('.picker-now')!);
  go('the-lab');
  press('The Lab(dark)に切り替える');
  expect(document.querySelector('.picker-now strong')!.textContent).toBe(
    'The Lab(dark)',
  );
  expect(prefs().mapId).toBe('dark');
  press('通常のthe-labに戻す');
  expect(prefs().mapId).toBe('lab');
});
const go = (map: string) => {
  fireEvent.click(document.querySelector('.picker-now')!);
  fireEvent.click(
    within(document.querySelector<HTMLElement>('.picker-list')!).getByRole(
      'button',
      { name: new RegExp('^' + map) },
    ),
  );
};
const tab = (name: string) =>
  fireEvent.click(screen.getByRole('tab', { name: new RegExp('^' + name) }));
const exit = () => screen.getByLabelText<HTMLSelectElement>('脱出地点');
const prefs = () =>
  JSON.parse(localStorage[localKey('prefs', 'regular')]!) as Prefs;
const ticked = () =>
  saved()
    .checklist.filter((c) => c.done)
    .map((c) => c.name)
    .sort();
/** Plans both maps and ends on Customs. */
async function planBoth() {
  twoMaps();
  await open();
  await ready();
  go('factory');
  fireEvent.click(await screen.findByLabelText('hunt nameをレイドに追加する'));
  fireEvent.change(exit(), { target: { value: 'Gate 3' } });
  tab('鍵');
  press('工場の鍵を持っている');
  press('工場の鍵を持ち物に入れる');
  tab('持ち物');
  for (const name of ['マーカー', '工場の鍵'])
    fireEvent.click(screen.getByLabelText(name + 'を準備済みにする'));
  go('Customs');
  tab('タスク');
  fireEvent.click(await ready());
  fireEvent.change(exit(), { target: { value: 'Crossroads' } });
  tab('鍵');
  press('寮の鍵 Aを持っている');
  tab('持ち物');
  for (const box of screen.getAllByLabelText(/を準備済みにする$/))
    fireEvent.click(box);
  tab('タスク');
}

it('keeps what is planned for every map until a raid uses it up', async () => {
  await planBoth();
  const before = ticked();
  expect(before).toEqual(
    expect.arrayContaining(['マーカー', '工場の鍵', '金のネックレス ×3']),
  );
  cleanup();
  await open();
  await ready();
  expect(exit().value).toBe('Crossroads');
  go('factory');
  expect(exit().value).toBe('Gate 3');
  go('Customs');
  expect(exit().value).toBe('Crossroads');
  expect(ticked()).toEqual(before);

  press(/^レイド開始/);
  press('レイドを終了して記録する');
  press('記録して終了する');
  // The necklaces went into the raid. Keys and the other map are untouched.
  expect(ticked()).toEqual(
    before.filter((name) => name !== '金のネックレス ×3'),
  );
  expect(saved().progress.first?.chosen).toBe(true);
  expect(saved().progress.hunt?.chosen).toBe(true);
  expect(prefs().keys.sort()).toEqual(['key-1', 'key-9']);
  expect(exit().value).toBe('Crossroads');
  go('factory');
  expect(exit().value).toBe('Gate 3');
  press(/^元に戻す：レイド/);
  expect(ticked()).toEqual(before);
});

it('clears plans at once, for one map or for all, and brings them back', async () => {
  await planBoth();
  const all = () => {
    const { spots, exits, keys } = prefs();
    return {
      tasks: ['first', 'hunt'].filter((id) => saved().progress[id]?.chosen),
      packed: Object.values(spots).flat().length,
      exits: [saved().exit, exits[factory] ?? ''],
      ticks: ticked(),
      keys: [...keys].sort(),
    };
  };
  const before = all();
  expect(before).toMatchObject({
    tasks: ['first', 'hunt'],
    packed: 1,
    exits: ['Crossroads', 'Gate 3'],
  });
  const clear = (more: () => void = () => {}) => {
    press('一括クリア');
    const dialog = within(document.querySelector('dialog')!);
    more();
    fireEvent.click(dialog.getByRole('button', { name: 'クリアする' }));
  };
  clear(() => {
    // Nothing of the other map is offered.
    const text = document.querySelector('dialog')!.textContent;
    expect(text).toContain('追加したタスク1件');
    expect(text).not.toContain('持ち物に入れた鍵');
  });
  expect(all()).toEqual({
    tasks: ['hunt'],
    packed: 1,
    exits: ['', 'Gate 3'],
    ticks: ['マーカー', '工場の鍵'],
    keys: ['key-1', 'key-9'],
  });
  press(/^元に戻す：追加したタスク/);
  expect(all()).toEqual(before);

  clear(() => {
    press('全マップ');
    fireEvent.click(screen.getByLabelText(/^持っている鍵/));
  });
  expect(all()).toEqual({
    tasks: [],
    packed: 0,
    exits: ['', ''],
    ticks: [],
    keys: [],
  });
  cleanup();
  await open();
  await ready();
  expect(all().tasks).toEqual([]);
  expect(exit().value).toBe('');
});

it('shows the common list of pictures from the first visit on', async () => {
  const id = '1AbCdEfGhIjKlMnOpQrStUvWxYz_012345';
  list.common = '1SheetSheetSheetSheetSheet_0123456789/0';
  const before = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) =>
    String(input).startsWith('https://docs.google.com/')
      ? new Response(`"P232","https://drive.google.com/file/d/${id}/view","棚"`)
      : before(input, init),
  );
  location.hash = '#/tasks/first';
  await open();
  await screen.findByAltText('棚');
  // Whoever does not want it stays without it.
  await visit('#/settings');
  press('一覧を外す');
  cleanup();
  location.hash = '#/tasks/first';
  await open();
  await screen.findAllByText('first name');
  expect(screen.queryByAltText('棚')).toBeNull();
  await visit('#/settings');
  press('共通の一覧を使う');
  await visit('#/tasks/first');
  await screen.findByAltText('棚');
});

it('draws a picture of every place without any list', async () => {
  location.hash = '#/tasks/second';
  await open();
  const places = within(await screen.findByRole('list', { name: '場所の図' }));
  expect(places.getAllByRole('listitem')).toHaveLength(2);
  fireEvent.click(
    places.getAllByRole('button', { name: /^場所の図を大きく表示する/ })[0]!,
  );
  const large = within(await screen.findByRole('dialog'));
  large.getByText('1/2');
  // The licence of the map asks for its makers to be named.
  large.getByText('Shebukaほかの地図');
  large.getByText('CC BY-NC-SA 4.0');
  fireEvent.click(large.getByRole('button', { name: '次の場所' }));
  large.getByText('2/2');
  fireEvent.click(large.getByRole('button', { name: '地図で見る' }));
  await waitFor(() => expect(location.hash).toBe('#/raid'));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('shows pictures of the wiki only to those with the password', async () => {
  const pass = 'four-friends-only';
  const salt = crypto.getRandomValues(new Uint8Array(saltSize)),
    key = await keyOf(pass, salt);
  const files = new Map([
    ['/index.bin', await sealIndex(key, salt, { first: 'a1' })],
    [
      '/a1.bin',
      await sealPictures(key, [
        {
          note: 'The office',
          page: 'https://escapefromtarkov.fandom.com/wiki/File:Office.png',
          by: 'Somebody',
          data: new Uint8Array([1, 2, 3]),
        },
      ]),
    ],
  ]);
  vault.sealed.set('index', '/index.bin').set('a1', '/a1.bin');
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:picture' }),
  );
  const before = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const file = files.get(String(input));
    return file ? new Response(file) : before(input, init);
  });
  location.hash = '#/tasks/first';
  await open();
  await screen.findAllByText('first name');
  expect(screen.queryByRole('list', { name: 'Wikiの画像' })).toBeNull();

  await visit('#/settings');
  fireEvent.change(screen.getByLabelText('パスワード'), {
    target: { value: 'not-the-password' },
  });
  press('画像を表示する');
  await screen.findByText('パスワードが違います。', {}, { timeout: 5000 });

  // The link of a friend is enough, and does not stay in the address.
  await visit('#/pass/' + pass);
  await screen.findByText(
    'Wikiの画像を表示できるようになりました。',
    {},
    { timeout: 5000 },
  );
  expect(location.hash).toBe('#/raid');
  cleanup();

  // It is kept for the next visit.
  location.hash = '#/tasks/first';
  await open();
  const shown = within(
    await screen.findByRole('list', { name: 'Wikiの画像' }, { timeout: 5000 }),
  );
  expect(shown.getByAltText('The office').getAttribute('src')).toBe(
    'blob:picture',
  );
  fireEvent.click(shown.getByRole('button'));
  const large = within(await screen.findByRole('dialog'));
  large.getByText('投稿者：Somebody');
  expect(
    large.getByRole('link', { name: '元のページを開く' }).getAttribute('href'),
  ).toBe('https://escapefromtarkov.fandom.com/wiki/File:Office.png');
  fireEvent.click(large.getByRole('button', { name: '閉じる' }));

  await visit('#/settings');
  press('表示をやめる');
  await visit('#/tasks/first');
  expect(screen.queryByRole('list', { name: 'Wikiの画像' })).toBeNull();
});

it('shows the photo of a stash instead of the drawing, in room kept for it', async () => {
  const pass = 'four-friends-only',
    photo = 'File:CustomsIMAdminGateCache.png';
  const salt = crypto.getRandomValues(new Uint8Array(saltSize)),
    key = await keyOf(pass, salt);
  const index = await sealIndex(key, salt, { [photo]: 'a1' }),
    picture = await sealPictures(key, [
      { note: '', page: '', by: 'Somebody', data: new Uint8Array([1, 2, 3]) },
    ]);
  vault.sealed.set('index', '/index.bin').set('a1', '/a1.bin');
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:photo' }),
  );
  localStorage.setItem('tarkov-companion.app2.pass', JSON.stringify({ pass }));
  // The photo is lost once, and arrives when it is asked for again.
  let arrive = () => {},
    asked = 0;
  const before = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (String(input) === '/index.bin') return new Response(index);
    if (String(input) !== '/a1.bin') return before(input, init);
    if (!asked++) return new Response('', { status: 500 });
    await new Promise<void>((done) => (arrive = done));
    return new Response(picture);
  });
  await open();
  await ready();
  const marks = () => [
    ...document.querySelectorAll<HTMLElement>('.mark-box:has(.mark-stash)'),
  ];
  await waitFor(() => expect(marks()).toHaveLength(2));
  fireEvent.click(marks()[0]!);
  const card = within(screen.getByRole('region', { name: '選択した地点' }));
  const room = () => document.querySelectorAll('.card .shot-room, .card .shot');
  // Never the drawing, not even while the password is being checked.
  expect(card.queryByRole('img', { name: /イラスト/ })).toBeNull();
  expect(room()).toHaveLength(1);
  await card.findByText('写真を読み込めませんでした。', {}, { timeout: 5000 });
  expect(room()).toHaveLength(1);
  fireEvent.click(card.getByRole('button', { name: 'もう一度読み込む' }));
  card.getByText('写真を読み込んでいます。');
  expect(room()).toHaveLength(1);
  await waitFor(() => expect(asked).toBe(2));
  arrive();
  fireEvent.click(
    await card.findByRole('button', { name: '写真を大きく表示する' }),
  );
  expect(room()).toHaveLength(1);
  within(await screen.findByRole('dialog')).getByText('投稿者：Somebody');
  // The one without a photo keeps its drawing.
  fireEvent.click(marks()[1]!);
  screen.getByRole('img', { name: '隠しバレルの見た目のイラスト' });
});

it('shows all photos of an exit, in room kept for them', async () => {
  const pass = 'four-friends-only',
    names = ['ZB013 Grate.png', 'ZB013 Switch.png', 'ZB-013 Building.png'];
  const salt = crypto.getRandomValues(new Uint8Array(saltSize)),
    key = await keyOf(pass, salt);
  const files = new Map([
    [
      '/index.bin',
      await sealIndex(
        key,
        salt,
        Object.fromEntries(names.map((n, i) => ['File:' + n, 'a' + i])),
      ),
    ],
  ]);
  vault.sealed.set('index', '/index.bin');
  for (const [i, name] of names.entries()) {
    vault.sealed.set('a' + i, `/a${i}.bin`);
    files.set(
      `/a${i}.bin`,
      await sealPictures(key, [
        { note: '', page: '/' + name, by: 'U' + i, data: new Uint8Array([i]) },
      ]),
    );
  }
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:photo' }),
  );
  localStorage.setItem('tarkov-companion.app2.pass', JSON.stringify({ pass }));
  let lost = true;
  const data = raw(),
    before = vi.mocked(fetch).getMockImplementation()!;
  data.maps.maps[customs]!.extracts!.push({
    name: 'ZB-1013',
    faction: 'pmc',
    position: { x: 40, y: 0, z: 40 },
  });
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const file = files.get(String(input));
    if (file && lost && String(input) === '/a2.bin')
      return new Response('', { status: 500 });
    if (file) return new Response(file);
    return String(input).endsWith('/maps')
      ? Response.json({ data: data.maps })
      : before(input, init);
  });
  await open();
  await ready();
  const mark = () =>
    document.querySelector<HTMLElement>('.mark-box[aria-label^="ZB-1013"]');
  await waitFor(() => expect(mark()).not.toBeNull());
  fireEvent.click(mark()!);
  const card = within(screen.getByRole('region', { name: '選択した地点' }));
  const room = () =>
    document.querySelectorAll('.card .shot-room, .card .shot').length;
  // One large and two small ones, before, without and with the pictures.
  expect(room()).toBe(3);
  await card.findByText('写真を読み込めませんでした。', {}, { timeout: 5000 });
  expect(room()).toBe(3);
  lost = false;
  fireEvent.click(card.getByRole('button', { name: 'もう一度読み込む' }));
  await card.findByRole('button', { name: '写真を大きく表示する' });
  expect(room()).toBe(3);
  fireEvent.click(
    card.getByRole('button', {
      name: '写真2を大きく表示する：スイッチの場所',
    }),
  );
  const large = within(await screen.findByRole('dialog'));
  large.getByText('投稿者：U1');
  fireEvent.click(large.getByRole('button', { name: '次の画像' }));
  large.getByText('投稿者：U2');
});

it('shows where an exit has to be opened first, and brings it back', async () => {
  const data = raw(),
    before = vi.mocked(fetch).getMockImplementation()!;
  Object.assign(data.maps.maps[customs]!, {
    extracts: [
      ...data.maps.maps[customs]!.extracts!,
      {
        name: 'ex_customs_pmc_zb1013',
        faction: 'pmc',
        position: { x: 40, y: 0, z: 40 },
      },
    ],
    switches: [
      {
        name: 'switch_custom_DesignStuff_00034_lever',
        position: { x: 140, y: 0, z: 90 },
      },
    ],
  });
  Object.assign(data.maps_ja, { ex_customs_pmc_zb1013: 'ZB-1013' });
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const name = String(input).split('/').at(-1)!;
    return name === 'maps' || name === 'maps_ja'
      ? Response.json({ data: data[name] })
      : before(input, init);
  });
  await open();
  await ready();
  const choose = (value: string) =>
    fireEvent.change(screen.getByLabelText('脱出地点'), { target: { value } });
  const panel = () =>
    screen.queryByRole('region', { name: '「ZB-1013」を使うための手順' });
  const marks = () =>
    [...document.querySelectorAll('.mark-box')]
      .map((m) => m.getAttribute('aria-label')!)
      .filter((l) => l.startsWith('ZB-1013'));
  await waitFor(() => expect(marks().length).toBeGreaterThan(0));
  choose('Crossroads');
  expect(document.querySelector('.stops')).toBeNull();
  choose('ZB-1013');
  // The switch first, and then the exit itself.
  const steps = within(panel()!).getAllByRole('button', {
    name: /倉庫4|ZB-1013の鍵/,
  });
  expect(steps.map((b) => b.textContent![0])).toEqual(['1', '2']);
  await waitFor(() =>
    expect(marks().some((l) => l.startsWith('ZB-1013の電源'))).toBe(true),
  );
  // A card needs the room, and the steps are back once it is closed.
  fireEvent.click(
    document.querySelector('.mark-box[aria-label^="ZB-1013の電源"]')!,
  );
  expect(panel()).toBeNull();
  fireEvent.click(
    within(screen.getByRole('region', { name: '選択した地点' })).getByRole(
      'button',
      { name: '閉じる' },
    ),
  );
  expect(panel()).not.toBeNull();
  press('手順を閉じる');
  expect(panel()).toBeNull();
  // The exit stays chosen, and a button below it opens them again.
  expect(screen.getByLabelText<HTMLSelectElement>('脱出地点').value).toBe(
    'ZB-1013',
  );
  press('手順の場所と写真を見る');
  expect(panel()).not.toBeNull();
  choose('');
  expect(panel()).toBeNull();
});

it('shows pictures from the cloud to everybody who has the link', async () => {
  const id = '1AbCdEfGhIjKlMnOpQrStUvWxYz_012345',
    sheet = '1SheetSheetSheetSheetSheet_0123456789';
  const csv = `"番号","画像のリンク","説明","出典"\n"p232","https://drive.google.com/file/d/${id}/view","入口の左","https://wikiwiki.jp/eft/"`;
  const before = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (!String(input).startsWith('https://docs.google.com/'))
      return before(input, init);
    requests.push(String(input));
    return new Response(csv);
  });
  let writes = '';
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (text: string) => void (writes = text) },
    configurable: true,
  });
  location.hash = '#/settings';
  await open();
  const field = await screen.findByLabelText('スプレッドシートの共有リンク');
  fireEvent.change(field, { target: { value: 'https://example.com/' } });
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'この一覧を使う' })
      .disabled,
  ).toBe(true);
  // Nothing is asked from the cloud before somebody wants it.
  expect(requests.some((r) => r.includes('google'))).toBe(false);
  fireEvent.change(field, {
    target: {
      value: 'https://docs.google.com/spreadsheets/d/' + sheet + '/edit#gid=3',
    },
  });
  fireEvent.click(screen.getByRole('button', { name: 'この一覧を使う' }));
  await screen.findByText(/^1枚の画像を表示しています/);
  expect(requests.filter((r) => r.includes('google'))).toEqual([
    'https://docs.google.com/spreadsheets/d/' +
      sheet +
      '/gviz/tq?tqx=out:csv&headers=0&gid=3',
  ]);
  fireEvent.click(
    screen.getByRole('button', { name: '仲間に送るリンクをコピーする' }),
  );
  await screen.findByText('仲間に送るリンクをコピーしました。');
  cleanup();

  // Somebody else opens the link in another browser.
  localStorage.removeItem('tarkov-companion.app2.pictures');
  location.hash = '#' + writes.split('#')[1]!;
  await open();
  fireEvent.click(
    await screen.findByRole('button', { name: 'この一覧を使う' }),
  );
  await waitFor(() =>
    expect(localStorage['tarkov-companion.app2.pictures']).toContain(id),
  );
  await visit('#/tasks/first');
  const shot = await screen.findByAltText('入口の左');
  expect(shot.getAttribute('src')).toBe(
    'https://lh3.googleusercontent.com/d/' + id + '=w1600',
  );
  expect(shot.getAttribute('referrerpolicy')).toBe('no-referrer');
  expect(
    screen.getByRole('link', { name: 'wikiwiki.jp' }).getAttribute('href'),
  ).toBe('https://wikiwiki.jp/eft/');
  // A file that is not shared says what to do.
  fireEvent.error(shot);
  expect(screen.getByText(/リンクを知っている全員/)).toBeTruthy();
});

it('takes over the progress of TarkovTracker once it is agreed to, and back', async () => {
  const before = vi.mocked(fetch).getMockImplementation()!;
  const token = 'x'.repeat(20);
  vi.mocked(fetch).mockImplementation(async (input, init) =>
    String(input).includes('tracker')
      ? Response.json({
          data: {
            playerLevel: 12,
            tasksProgress: [{ id: 'hunt', complete: true }],
            taskObjectivesProgress: [{ id: 'bring', count: 2 }],
          },
        })
      : before(input, init),
  );
  await open();
  await ready();
  await visit('#/settings');
  const field = screen.getByLabelText<HTMLInputElement>('APIトークン');
  const read = async (text: string) => {
    fireEvent.change(field, { target: { value: text } });
    await act(async () => press('読み込む'));
  };
  await read('PVE_' + 'x'.repeat(20));
  expect(
    screen.getByText(/^tarkovtracker.orgのトークンは使えません/),
  ).toBeTruthy();
  await read(token);
  expect(field.value).toBe('');
  const dialog = document.querySelector<HTMLElement>('dialog')!;
  expect(dialog.textContent).toContain('完了にするタスク1件');
  expect(dialog.textContent).toContain('1から12に変更');
  fireEvent.click(within(dialog).getByRole('button', { name: '取り込む' }));
  expect(saved().progress.hunt?.status).toBe('done');
  expect(saved().progress.first?.counts).toEqual({ bring: 2 });
  press(/^元に戻す：TarkovTracker/);
  expect(saved().progress.hunt).toBeUndefined();
  expect(saved().progress.first).toBeUndefined();
  expect(JSON.stringify({ ...localStorage })).not.toContain(token);
  expect(document.body.innerHTML).not.toContain(token);
});

it('registers the tasks that were finished before, and takes them back', async () => {
  await open();
  await ready();
  await visit('#/tasks/finished');
  const enter = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: 'まとめて登録する' });
  // Nothing is guessed before the level is known.
  expect(enter().disabled).toBe(true);
  press('終わったタスクを選ぶ');
  fireEvent.click(screen.getByRole('checkbox', { name: /third name/ }));
  expect(enter().disabled).toBe(false);
  fireEvent.click(enter());
  expect(document.querySelector('dialog')!.textContent).toContain(
    '3件を完了にしますか',
  );
  expect(saved().progress.third).toBeUndefined();
  press('登録する');
  const states = () =>
    ['first', 'second', 'third', 'hunt'].map(
      (id) => saved().progress[id]?.status ?? 'open',
    );
  expect(states()).toEqual(['done', 'done', 'done', 'open']);
  press('未受注に戻す');
  expect(states()).toEqual(['open', 'open', 'open', 'open']);
});

/** Makes a room and gives its code. */
async function room(agree: boolean) {
  await visit('#/friends');
  const box =
    screen.getByLabelText<HTMLInputElement>(
      /受注中と終了済みのタスクも共有する/,
    );
  // Nothing of it is sent unless it is asked for.
  expect(box.checked).toBe(false);
  if (agree) fireEvent.click(box);
  press('ルームを作る');
  return screen
    .getByLabelText<HTMLInputElement>('招待リンク')
    .value.split('/')
    .at(-1)!;
}
const withTasks = () => {
  localStorage[localKey('book', 'regular')] = JSON.stringify(
    setProgress({ first: { status: 'done' }, second: { status: 'active' } })(
      blank(),
    ),
  );
};

it('sends finished tasks only to a room for which that was agreed', async () => {
  withTasks();
  await open(relay.dial);
  await screen.findByLabelText('second nameをレイドに追加する');
  const bob = await friend(await room(false));
  const theirs = () => bob.get().people[0]!.person;
  try {
    await waitFor(() => expect(bob.get().people).toHaveLength(1));
    expect([theirs().done, theirs().held]).toEqual([null, []]);
    fireEvent.click(screen.getByLabelText('終了済みのタスクも共有する'));
    await waitFor(() => expect(theirs().done).toEqual(['first']));
    expect(theirs().held).toEqual([]);
    fireEvent.click(screen.getByLabelText('終了済みのタスクも共有する'));
    await waitFor(() => expect(theirs().done).toBeNull());
  } finally {
    bob.leave();
  }
});
it('keeps both kinds of tasks back from a room that was entered by a link', async () => {
  withTasks();
  const bob = await friend('b'.repeat(24));
  await open(relay.dial);
  await screen.findByLabelText('second nameをレイドに追加する');
  await visit('#/room/' + 'b'.repeat(24));
  expect(
    screen.getByLabelText<HTMLInputElement>(
      /受注中と終了済みのタスクも共有する/,
    ).checked,
  ).toBe(false);
  press('参加する');
  const theirs = () => bob.get().people[0]?.person;
  try {
    await waitFor(() =>
      expect(theirs()).toMatchObject({ held: [], done: null }),
    );
    // What is in the raid is shared as before.
    fireEvent.click(screen.getByLabelText('second nameをレイドに追加する'));
    await waitFor(() => expect(theirs()!.tasks).toEqual({ second: [] }));
    expect(theirs()).toMatchObject({ held: [], done: null });
    // A choice that was made lasts when the page is loaded again.
    await visit('#/friends');
    fireEvent.click(screen.getByLabelText('終了済みのタスクも共有する'));
    await waitFor(() => expect(theirs()!.done).toEqual(['first']));
    cleanup();
    await open(relay.dial);
    const box =
      await screen.findByLabelText<HTMLInputElement>(
        '終了済みのタスクも共有する',
      );
    expect(box.checked).toBe(true);
    expect(
      screen.getByLabelText<HTMLInputElement>(/受注中のタスクも共有する/)
        .checked,
    ).toBe(false);
  } finally {
    bob.leave();
  }
});

/** What the notes about sharing say, without the gaps of the layout. */
const notes = () =>
  [...document.querySelectorAll('.ask, .share')].map(
    (e) => e.textContent ?? '',
  );
const asks = '受注中のタスク1件は、仲間に表示されていません。';

it('says that accepted tasks are kept back, and shows them after one press', async () => {
  withTasks();
  await open(relay.dial);
  await screen.findByLabelText('second nameをレイドに追加する');
  const bob = await friend(await room(false));
  const theirs = () => bob.get().people[0]!.person;
  try {
    await waitFor(() => expect(bob.get().people).toHaveLength(1));
    // Wherever tasks are accepted or looked up.
    for (const at of ['#/raid', '#/friends/tasks', '#/tasks']) {
      await visit(at);
      const main = document.querySelector<HTMLElement>(
        at === '#/raid' ? '.raid' : at === '#/tasks' ? '.browser' : '.room',
      )!;
      expect(within(main).getByText(asks)).toBeTruthy();
    }
    expect(theirs().held).toEqual([]);
    press('仲間にも表示する');
    await waitFor(() => expect(theirs().held).toEqual(['second']));
    expect(screen.queryByText(asks)).toBeNull();
    // Taken back, it is not asked again.
    press(/^元に戻す：受注中のタスクを/);
    await waitFor(() => expect(theirs().held).toEqual([]));
    expect(screen.queryByText(asks)).toBeNull();
    // Finished tasks are another matter.
    expect(theirs().done).toBeNull();
  } finally {
    bob.leave();
  }
});
it('does not ask again once accepted tasks are to stay private', async () => {
  withTasks();
  await open(relay.dial);
  await screen.findByLabelText('second nameをレイドに追加する');
  const code = await room(false);
  // Alone, there is nobody who could miss them.
  await visit('#/raid');
  expect(screen.queryByText(asks)).toBeNull();
  const bob = await friend(code);
  try {
    await screen.findByText(asks);
    press('表示しない');
    expect(screen.queryByText(asks)).toBeNull();
    cleanup();
    await open(relay.dial);
    await screen.findByLabelText('second nameをレイドに追加する');
    await screen.findByText('2人が接続中');
    expect(screen.queryByText(asks)).toBeNull();
    expect(bob.get().people[0]!.person.held).toEqual([]);
    // The same can still be chosen with the others.
    await visit('#/friends');
    fireEvent.click(screen.getByLabelText(/受注中のタスクも共有する/));
    await waitFor(() =>
      expect(bob.get().people[0]!.person.held).toEqual(['second']),
    );
  } finally {
    bob.leave();
  }
});
it('lists what a friend works on, and tells of what they add', async () => {
  await open(relay.dial);
  await ready();
  const bob = await friend(await room(false));
  try {
    await visit('#/raid');
    await screen.findByText('2人が接続中');
    bob.say({ held: ['first'] });
    const group = await screen.findByRole('button', {
      name: /^仲間が進めているタスク/,
    });
    expect(group.closest('section')!.textContent).toMatch(
      /first name.*Bobが進行中/,
    );
    // It is not listed twice.
    expect(
      screen.getAllByLabelText('first nameをレイドに追加する'),
    ).toHaveLength(1);
    await screen.findByText('Bobが受注中のタスク1件を共有しました。');
    bob.say({ held: [], tasks: { first: [] } });
    await screen.findByText(
      'Bobが「first name」をレイドに追加しました。',
      {},
      {
        timeout: 4000,
      },
    );
    expect(notes().join()).toContain(
      '追加したタスクと地点は、Bobの画面にも表示されます。',
    );
  } finally {
    bob.leave();
  }
});
it('says that nobody else is in the room yet', async () => {
  await open(relay.dial);
  await ready();
  const code = await room(false);
  await visit('#/raid');
  // Everybody may have made a room. The count alone would look like success.
  await screen.findByText('自分だけ');
  expect(notes().join()).toContain('ルームにいるのは自分だけです。');
  const bob = await friend(code);
  try {
    await screen.findByText('2人が接続中');
    expect(notes().join()).not.toContain('自分だけ');
  } finally {
    bob.leave();
  }
});
it('tells of tasks in the raid that a filter or a person hides', async () => {
  await open(relay.dial);
  await ready();
  const bob = await friend(await room(false), { tasks: { first: [] } });
  const added = () => document.querySelectorAll('.task.chosen').length;
  try {
    await visit('#/raid');
    await waitFor(() => expect(added()).toBe(1));
    fireEvent.click(
      within(
        screen.getByRole('group', { name: '地図と一覧に表示する人' }),
      ).getByRole('button', { name: /自分/ }),
    );
    expect(added()).toBe(0);
    expect(
      screen.getByText(/^自分のタスクだけを表示しています。/).textContent,
    ).toContain('1件');
    press('全員のタスクを表示する');
    expect(added()).toBe(1);
    const trader =
      screen.getByLabelText<HTMLSelectElement>('トレーダーで絞り込む');
    const jaeger = [...trader.options].find((o) => /jaeger/i.test(o.text))!;
    fireEvent.change(trader, { target: { value: jaeger.value } });
    expect(added()).toBe(0);
    expect(
      screen.getByText(/絞り込みの条件に合わないため/).textContent,
    ).toMatch(/レイドに追加したタスク1件/);
    press('絞り込みを解除する');
    expect(added()).toBe(1);
  } finally {
    bob.leave();
  }
});
it('finds a task of a friend that can be done on any map', async () => {
  const data = raw();
  const { hunt } = data.tasks.tasks as unknown as Record<
    string,
    { objectives: { targetNames: string[] }[] }
  >;
  hunt!.objectives[0]!.targetNames = ['savage'];
  const usual = fetch;
  vi.stubGlobal('fetch', async (input: string) =>
    input.endsWith('/tasks')
      ? Response.json({ data: data.tasks })
      : usual(input),
  );
  await open(relay.dial);
  await ready();
  const bob = await friend(await room(false), { tasks: { hunt: [] } });
  try {
    await visit('#/raid');
    // It is on no plan, as it belongs to no map.
    const group = await screen.findByRole('button', {
      name: /^マップの指定がないタスク/,
    });
    fireEvent.click(group);
    expect(group.closest('section')!.textContent).toContain('Bobが進行中');
  } finally {
    bob.leave();
  }
});
it('leads to the tasks of friends who are on another map or in another mode', async () => {
  await open(relay.dial);
  await ready();
  const bob = await friend(await room(false), { tasks: { first: [] } });
  try {
    await visit('#/raid');
    await waitFor(() =>
      expect(document.querySelectorAll('.task.chosen')).toHaveLength(1),
    );
    expect(notes().join()).not.toContain('ほかのマップ');
    // This player opens another map.
    fireEvent.click(document.querySelector('.picker-now')!);
    const other = [
      ...document.querySelectorAll<HTMLElement>('.picker-list button'),
    ].find((b) => b.getAttribute('aria-current') !== 'true')!;
    fireEvent.click(other);
    expect(notes().join()).toContain(
      '仲間がほかのマップに追加したタスクがあります。',
    );
    fireEvent.click(document.querySelector<HTMLElement>('.ask .row button')!);
    await waitFor(() =>
      expect(document.querySelectorAll('.task.chosen')).toHaveLength(1),
    );
    bob.say({ mode: 'pve', tasks: { first: [] } });
    await waitFor(() =>
      expect(notes().join()).toContain('BobはPvEを表示しています。'),
    );
    press('PvEに切り替える');
    await waitFor(() =>
      expect(document.querySelectorAll('.task.chosen')).toHaveLength(1),
    );
    expect(notes().join()).not.toContain('を表示しています。');
  } finally {
    bob.leave();
  }
});

const pinAt = (i: number) => ({
  id: crypto.randomUUID(),
  x: 1,
  y: 2,
  mapId: customs,
  floor: '1F',
  name: 'ピン ' + i,
  color: 'amber' as const,
  icon: 'pin' as const,
  note: '',
  shared: false,
  temporary: false,
});
const keep = (more: object) => {
  localStorage[localKey('book', 'regular')] = JSON.stringify({
    ...blank(),
    ...more,
  });
};
/** Another tab of the same browser. It changes the storage, and this page
 *  hears of it as soon as the test says so. */
function otherTab() {
  const store = new RoomStore(relay.dial);
  const stop = store.start();
  const heard = () =>
    act(async () => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'tarkov-companion.app2.room' }),
      );
    });
  return { store, stop, heard };
}

it('sends a pin to another room only if that was chosen for this room', async () => {
  const pin = pinAt(1);
  keep({ pins: [pin] });
  await open(relay.dial);
  await ready();
  const a = await room(false),
    alice = await friend(a),
    bob = await friend('b'.repeat(24));
  const other = otherTab();
  const pins = (who: typeof bob) =>
    who.get().people.flatMap((p) => p.person.pins.map((x) => x.note));
  const box = () =>
    screen.getByLabelText<HTMLInputElement>(/仲間と共有する/, {
      selector: 'dialog input',
    });
  const edit = async () => {
    await visit('#/raid');
    fireEvent.click(screen.getByRole('tab', { name: 'ピン' }));
    press('編集');
  };
  const note = (text: string) => {
    fireEvent.change(screen.getByLabelText('メモ'), {
      target: { value: text },
    });
    press('保存');
    expect(saved().pins[0]!.note).toBe(text);
  };
  try {
    press('ピンをすべて共有する');
    await waitFor(() => expect(pins(alice)).toEqual(['']));
    // In the same room it stays shared.
    await edit();
    expect(box().checked).toBe(true);
    note('1');
    await waitFor(() => expect(pins(alice)).toEqual(['1']));

    // Another tab goes into another room meanwhile.
    await edit();
    other.store.open('b'.repeat(24));
    await other.heard();
    expect(box().checked).toBe(false);
    expect(screen.getByText(/編集中にルームが変わりました/)).toBeTruthy();
    note('2');
    await waitFor(() => expect(bob.get().people).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 400));
    expect(pins(bob)).toEqual([]);

    // Saved before this page has heard of the other room.
    await edit();
    fireEvent.click(box());
    other.store.open(a);
    note('3');
    await new Promise((r) => setTimeout(r, 400));
    expect([pins(alice), pins(bob)]).toEqual([[], []]);

    // The same room again, or none at all.
    await edit();
    fireEvent.click(box());
    other.store.leave();
    await other.heard();
    other.store.open(a);
    await other.heard();
    expect(box().checked).toBe(false);
    note('4');
    await new Promise((r) => setTimeout(r, 400));
    expect(pins(alice)).toEqual([]);
    // Chosen anew, it is sent.
    await edit();
    fireEvent.click(box());
    note('5');
    await waitFor(() => expect(pins(alice)).toEqual(['5']));

    // To take back a change does not show anything to the next room.
    await visit('#/friends');
    press('すべて共有しない');
    await waitFor(() => expect(pins(alice)).toEqual([]));
    other.store.open('b'.repeat(24));
    await other.heard();
    press(/^元に戻す：ピンとルートの共有/);
    await new Promise((r) => setTimeout(r, 400));
    expect(pins(bob)).toEqual([]);
  } finally {
    other.stop();
    alice.leave();
    bob.leave();
  }
});

it.each([
  [99, 9],
  [100, 10],
  [101, 11],
])('says which of %i pins and %i routes are shared', async (pins, routes) => {
  const list = Array.from({ length: pins }, (_, i) => pinAt(i + 1));
  keep({
    pins: list,
    routes: Array.from({ length: routes }, (_, i) => ({
      id: crypto.randomUUID(),
      name: 'ルート ' + (i + 1),
      mapId: customs,
      shared: false,
      points: [],
    })),
  });
  // Routes start where the player came in.
  localStorage[localKey('prefs', 'regular')] = JSON.stringify({
    ...defaultPrefs,
    start: { mapId: customs, x: 1, y: 2, floor: '1F' },
  });
  await open(relay.dial);
  await ready();
  const bob = await friend(await room(false));
  const theirs = () => bob.get().people[0]!.person;
  const count = () =>
    /共有中：ピン(\d+)\/(\d+)個、ルート(\d+)\/(\d+)件/
      .exec(document.querySelector('.room')!.textContent)!
      .slice(1)
      .map(Number);
  const most = [Math.min(pins, 100), Math.min(routes, 10)] as const;
  try {
    expect(count()).toEqual([0, pins, 0, routes]);
    press('ピンをすべて共有する');
    await waitFor(() => expect(theirs().pins).toHaveLength(most[0]));
    expect(count()).toEqual([most[0], pins, 0, routes]);
    const over = () => screen.queryByText(/ピンは100個までです/)?.textContent;
    if (pins > 100) expect(over()).toContain('ピン 101（');
    else expect(over()).toBeUndefined();

    await visit('#/raid');
    fireEvent.click(screen.getByRole('tab', { name: 'ピン' }));
    const box = () =>
      screen.getByLabelText<HTMLInputElement>(/このルートを仲間と共有する/);
    const pick = (i: number) =>
      fireEvent.change(screen.getByLabelText(/^表示するルート/), {
        target: { value: saved().routes[i]!.id },
      });
    for (let i = 0; i < routes; i++) {
      pick(i);
      expect(box().disabled).toBe(i >= 10);
      if (i < 10) fireEvent.click(box());
    }
    await waitFor(() => expect(theirs().routes).toHaveLength(most[1]));
    // Once one of them is taken back, another one fits in.
    if (routes > 10) {
      pick(0);
      fireEvent.click(box());
      await waitFor(() => expect(theirs().routes).toHaveLength(9));
      pick(10);
      expect(box().disabled).toBe(false);
      fireEvent.click(box());
      await waitFor(() =>
        expect(theirs().routes.map((r) => r.name)).toContain('ルート 11'),
      );
    }
    const edit = (name: string) =>
      fireEvent.click(
        within(
          screen.getByText(name, { selector: '.item button' }).closest('li')!,
        ).getByRole('button', { name: '編集' }),
      );
    const shareBox = () =>
      screen.getByLabelText<HTMLInputElement>(/仲間と共有する/, {
        selector: 'dialog input',
      });
    if (pins > 100) {
      edit('ピン 101');
      expect([shareBox().checked, shareBox().disabled]).toEqual([false, true]);
      press('保存');
      edit('ピン 1');
      fireEvent.click(shareBox());
      press('保存');
      await waitFor(() => expect(theirs().pins).toHaveLength(99));
      // None moves up by itself.
      expect(theirs().pins.map((p) => p.name)).not.toContain('ピン 101');
      edit('ピン 101');
      fireEvent.click(shareBox());
      press('保存');
      await waitFor(() =>
        expect(theirs().pins.map((p) => p.name)).toContain('ピン 101'),
      );
    }
    await visit('#/friends');
    expect(count()).toEqual([most[0], pins, most[1], routes]);
    press('すべて共有しない');
    await waitFor(() =>
      expect([theirs().pins, theirs().routes]).toEqual([[], []]),
    );
    expect(count()).toEqual([0, pins, 0, routes]);
    // Nothing of it was lost here.
    expect([saved().pins.length, saved().routes.length]).toEqual([
      pins,
      routes,
    ]);
  } finally {
    bob.leave();
  }
});

it.each([299, 300, 301])(
  'ends the position for the others with %i places done',
  async (count) => {
    localStorage[localKey('prefs', 'regular')] = JSON.stringify({
      ...defaultPrefs,
      seen: Array.from({ length: count }, (_, i) => 'place' + i),
    });
    await open(relay.dial);
    await ready();
    const bob = await friend(await room(false));
    const theirs = () => bob.get().people[0]!.person;
    try {
      const told = screen.queryByText(/仲間に表示されません：/)?.textContent;
      if (count > 300) expect(told).toContain('チェックを付けた地点1件');
      else expect(told).toBeUndefined();
      await visit('#/raid');
      place();
      await waitFor(() => expect(theirs().fix?.mapId).toBe(customs));
      // The latest ones are of use to the others.
      expect(theirs().seen).toHaveLength(Math.min(count, 300));
      expect(theirs().seen).toContain('place' + (count - 1));
      press('現在地の共有を停止');
      await waitFor(() => expect(theirs().fix).toBeNull());
      fireEvent.click(await ready());
      await waitFor(() => expect(theirs().tasks).toHaveProperty('first'));
    } finally {
      bob.leave();
    }
  },
);

/** Sets the own position by hand. */
function place(at = '10') {
  fireEvent.click(
    within(screen.getByRole('group', { name: '地図の操作' })).getByRole(
      'button',
      { name: '現在地' },
    ),
  );
  press('座標を入力する');
  for (const name of ['X', 'Z'])
    fireEvent.change(screen.getByLabelText(name), { target: { value: at } });
  press('置く');
}
it('leaves the position behind when a raid ends, shared or not', async () => {
  keep({ pins: [pinAt(1)] });
  await open(relay.dial);
  await ready();
  const mark = () => document.querySelectorAll('.mark-me').length;
  const begin = () => press(/^レイド開始/);
  begin();
  place();
  expect(mark()).toBe(1);
  // To look at the record and go on changes nothing.
  press('レイドを終了して記録する');
  fireEvent.click(
    within(document.querySelector('dialog')!).getByRole('button', {
      name: '閉じる',
    }),
  );
  expect(mark()).toBe(1);
  press('レイドを終了して記録する');
  press('記録して終了する');
  expect(mark()).toBe(0);
  begin();
  expect(mark()).toBe(0);

  place();
  press('レイドを中止する');
  expect(mark()).toBe(0);
  // Whoever did not mean it gets the position back together with the raid.
  press(/^元に戻す：レイドを中止し/);
  expect(mark()).toBe(1);
  press('レイドを中止する');
  begin();
  expect(mark()).toBe(0);
  // A pin is not a position.
  expect(saved().pins).toHaveLength(1);

  // Another tab ends the raid.
  place();
  expect(mark()).toBe(1);
  const key = localKey('book', 'regular');
  localStorage[key] = JSON.stringify({ ...saved(), start: null });
  await act(async () => {
    window.dispatchEvent(new StorageEvent('storage', { key }));
  });
  expect(mark()).toBe(0);

  const bob = await friend(await room(false));
  const fix = () => bob.get().people[0]?.person.fix;
  try {
    await visit('#/raid');
    begin();
    place();
    await waitFor(() => expect(fix()?.mapId).toBe(customs));
    press('レイドを中止する');
    await waitFor(() => expect(fix()).toBeNull());
    press(/^元に戻す：レイドを中止し/);
    // The others do not get it back.
    expect(mark()).toBe(1);
    await new Promise((r) => setTimeout(r, 400));
    expect(fix()).toBeNull();
  } finally {
    bob.leave();
  }
});

it('shows who has finished which task and who wants to go where', async () => {
  withTasks();
  await open(relay.dial);
  await screen.findByLabelText('second nameをレイドに追加する');
  const bob = await friend(await room(true), {
    done: ['hunt'],
    held: ['first'],
    color: 'rose',
    exit: { mapId: customs, title: 'Crossroads' },
    tasks: { second: [] },
  });
  try {
    await waitFor(() =>
      expect(bob.get().people[0]!.person).toMatchObject({
        done: ['first'],
        held: ['second'],
      }),
    );
    await visit('#/friends/tasks');
    const cells = (name: string) =>
      [
        ...screen
          .getByRole('rowheader', { name: new RegExp(name) })
          .closest('tr')!
          .querySelectorAll('td'),
      ].map((c) => c.textContent);
    await waitFor(() =>
      expect(cells('second name')).toEqual(['受注中', 'レイドに追加']),
    );
    expect(cells('first name')).toEqual(['終了済み', '受注中']);
    fireEvent.click(screen.getByRole('button', { name: /^すべて/ }));
    expect(cells('hunt name')).toEqual(['未完了', '終了済み']);
    expect(cells('high name')).toEqual(['未完了', '未完了']);

    await visit('#/friends/places');
    expect(cells('second name')).toEqual(['', 'BBob']);
    expect(cells('脱出地点')).toEqual(['', 'BBob']);

    // The same letter and color are on the map.
    await visit('#/raid');
    const badge = document.querySelector<HTMLElement>(
      '.mark-task .mark-people > b',
    )!;
    expect(badge.textContent).toBe('B');
    const list = document.querySelector<HTMLElement>('.people .who > b')!;
    expect(list.style.backgroundColor).toBe(badge.style.backgroundColor);

    await visit('#/tasks/hunt');
    expect(screen.getByText('仲間の状況').parentElement!.textContent).toContain(
      'Bob 終了済み',
    );
  } finally {
    bob.leave();
  }
});
