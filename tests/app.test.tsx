// @vitest-environment jsdom
import { AccessGate, Members } from '../src/features/auth/Access';
import { Rooms } from '../src/features/rooms/Rooms';
import type { Runtime } from '../src/app/runtime';
import type { Room } from '../src/repositories/room';
import * as atlas from '../src/features/map/atlas';
import { MapView } from '../src/features/map/MapView';
import { baseCatalog } from '../src/app/useCatalog';
import L from 'leaflet';
import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import {
  act,
  cleanup,
  screen,
  render,
  fireEvent,
  waitFor,
  renderHook,
} from '@testing-library/react';
import { StrictMode } from 'react';
import { App } from '../src/app/App';
import { createRuntime } from '../src/app/runtime';
import { bookKey, backup } from '../src/repositories/book';
import { blank, bookSchema } from '../src/types/raid';
import { useWorkspace } from '../src/app/useWorkspace';
import type { Remote } from '../src/repositories/room';
vi.mock('../src/repositories/cache', () => ({
  cache: async (key: string) =>
    key.startsWith('v3/')
      ? {
          updated: 1,
          maps: ['customs', 'factory'].map((id) => ({
            id,
            name: id,
            width: 1440,
            height: 1000,
            image: '',
          })),
          spots: [
            {
              layer: 'exit',
              title: 'test exit',
              x: 2048,
              y: 2048,
              mapId: 'customs',
            },
            {
              layer: 'exit',
              title: 'far exit',
              x: 10,
              y: 20,
              mapId: 'customs',
            },
            {
              layer: 'exit',
              title: 'upstairs',
              x: 2048,
              y: 2048,
              mapId: 'customs',
              floor: '3F',
            },
          ],
          missions: ['通信端末を確認する', '補給物資を回収する'].map(
            (name, i) => {
              const id = i ? 'supply' : 'terminal';
              return {
                id,
                name,
                trader: 'Scout',
                kappa: false,
                maps: ['customs'],
                keys: i ? ['倉庫の鍵'] : [],
                goals: [
                  {
                    id,
                    name: '目標',
                    items: [],
                    count: i ? 3 : 1,
                    optional: false,
                  },
                ],
                spots: [
                  {
                    x: 710,
                    y: 460,
                    mapId: 'customs',
                    title: '地点',
                    layer: 'task',
                    taskId: id,
                  },
                ],
              };
            },
          ),
        }
      : undefined,
}));
vi.mock('../src/features/map/world', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/features/map/world')>()),
  gridImage: () => 'test-grid',
}));
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('innerWidth', 1440);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('confirm', () => true);
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('offline')));
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    value: 900,
    configurable: true,
  });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    value: 600,
    configurable: true,
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    value: function (this: HTMLDialogElement) {
      this.open = true;
    },
    configurable: true,
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    value: function (this: HTMLDialogElement) {
      this.open = false;
    },
    configurable: true,
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const click = (name: string) => fireEvent.click(screen.getByText(name));
const change = (el: HTMLElement, value: string) =>
  fireEvent.change(el, { target: { value } });
const saved = () =>
  bookSchema.parse(JSON.parse(localStorage.getItem(bookKey('regular'))!));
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
const mark = () =>
  fireEvent.click(screen.getByLabelText('作戦マップ'), {
    clientX: 450,
    clientY: 300,
  });
it('renders Leaflet, switches maps, edits a pin, persists and deletes it', async () => {
  await open();
  expect(
    document.querySelector('.leaflet-image-layer')?.getAttribute('src'),
  ).toContain('test-grid');
  change(screen.getByLabelText('マップ'), 'factory');
  expect((screen.getByLabelText('マップ') as HTMLSelectElement).value).toBe(
    'factory',
  );
  fireEvent.click(screen.getByTitle('拡大'));
  fireEvent.click(screen.getByTitle('縮小'));
  fireEvent.click(screen.getByTitle('ピン'));
  mark();
  change(screen.getByLabelText('ピン名'), 'TEST');
  click('ピンを保存');
  expect(saved().pins[0]?.name).toBe('TEST');
  fireEvent.click(screen.getByText(/TEST/));
  change(screen.getByLabelText('ピン名'), 'EDIT');
  click('ピンを保存');
  cleanup();
  await open();
  expect(screen.getByTitle(/EDIT/)).toBeTruthy();
  fireEvent.click(screen.getByTitle(/EDIT/));
  click('削除');
  expect(saved().pins).toEqual([]);
});
it('filters tasks, tracks goals, adds waypoints, uses manual location and ends a raid', async () => {
  await open();
  change(
    screen.getByPlaceholderText('タスク・目標・鍵・アイテムを検索'),
    '倉庫',
  );
  expect(screen.queryByText('通信端末を確認する')).toBeNull();
  click('補給物資を回収する');
  change(screen.getByLabelText('タスク状態'), 'active');
  click('レイドに追加');
  click('＋');
  expect(saved().progress['supply']).toMatchObject({
    status: 'active',
    chosen: true,
    counts: { supply: 1 },
  });
  click('経由＋');
  expect(saved().routes[0]?.points).toHaveLength(1);
  fireEvent.click(screen.getByTitle('現在地'));
  mark();
  expect(document.querySelector('.symbol.me')).toBeTruthy();
  click('準備');
  click('レイド開始');
  expect(saved().start).toBeGreaterThan(0);
  click('レイド終了');
  expect(saved().start).toBeNull();
  expect(document.querySelector('.symbol.me')).toBeNull();
});
it('retains cache after API failure and accepts only valid backup files', async () => {
  await open();
  click('データ更新');
  expect(await screen.findByText(/API の取得に失敗/)).toBeTruthy();
  expect(screen.getByText('通信端末を確認する')).toBeTruthy();
  fireEvent.click(screen.getByTitle('データ管理・設定'));
  const restore = (raw: string) =>
    fireEvent.change(screen.getByLabelText('JSON を復元'), {
      target: { files: [new File([raw], 'b.json')] },
    });
  restore('{');
  expect(await screen.findByText(/読み込めません。形式/)).toBeTruthy();
  restore(backup({ ...blank(), minutes: 25 }, 'regular', 'all'));
  await waitFor(() => expect(saved().minutes).toBe(25));
});
it('stops on a failed room snapshot, resubscribes, sends and clears position without a local fallback', async () => {
  let connect: (s: string) => void = () => {};
  const channel = {
    on: vi.fn().mockReturnThis(),
    subscribe: (fn: typeof connect) => {
      connect = fn;
    },
  };
  const id = crypto.randomUUID(),
    rpc = vi.fn(),
    removeChannel = vi.fn();
  const remote = {
    userId: id,
    room: { id },
    client: {
      channel: () => channel,
      realtime: { setAuth: async () => {} },
      rpc,
      removeChannel,
    },
  } as unknown as Remote;
  const reply = (data: unknown, error?: unknown) => ({
    abortSignal: async () => ({ data, error }),
  });
  rpc.mockReturnValueOnce(reply(null, Error('offline'))).mockReturnValue(
    reply([
      {
        userId: id,
        name: 'A',
        color: 'mint',
        online: true,
        revision: null,
        book: null,
        fix: null,
      },
    ]),
  );
  const { result, unmount } = renderHook(() => useWorkspace('regular', remote));
  await waitFor(() => expect(result.current.offline).toBe(true));
  act(() => result.current.update(blank()));
  expect(localStorage.length).toBe(0);
  await act(async () => connect('SUBSCRIBED'));
  expect(result.current.status).toBe('同期中');
  const p = { x: 0, y: 2, at: Date.now(), mapId: 'yard', floor: '1F' };
  await act(async () => {
    await result.current.position(p, true);
  });
  expect(rpc).toHaveBeenCalledWith(
    'set_position',
    expect.objectContaining({ p_fix: p }),
  );
  await act(async () => {
    await result.current.position(null, false);
  });
  expect(rpc).toHaveBeenCalledWith(
    'set_position',
    expect.objectContaining({ p_fix: null }),
  );
  rpc.mockReturnValueOnce(reply(null, Error('lost acknowledgement')));
  await act(async () => {
    expect(await result.current.position(p, true)).toBe(false);
  });
  expect(result.current.sharing).toBe(false);
  expect(result.current.unconfirmed).toBe(true);
  expect(result.current.fix).toEqual(p);
  await act(async () => {
    await result.current.position(p, false);
  });
  expect(rpc).toHaveBeenLastCalledWith(
    'set_position',
    expect.objectContaining({ p_fix: null }),
  );
  expect(result.current.unconfirmed).toBe(false);
  unmount();
  expect(removeChannel).toHaveBeenCalledWith(channel);
});

it('persists Leaflet drag results and ignores a drop outside the image', async () => {
  await open();
  const spy = vi.spyOn(L, 'marker');
  try {
    fireEvent.click(screen.getByTitle('ピン'));
    mark();
    click('ピンを保存');
    const draggable = () =>
      spy.mock.results.filter((a) => a.value.options.draggable).at(-1)
        ?.value as L.Marker;
    act(() => {
      draggable().setLatLng([-344, 222]).fire('dragend');
    });
    expect(saved().pins[0]).toMatchObject({ x: 222, y: 344 });
    act(() => {
      draggable().setLatLng([9, -9]).fire('dragend');
    });
    expect(saved().pins[0]).toMatchObject({ x: 222, y: 344 });
  } finally {
    spy.mockRestore();
  }
});

it('keeps mode data separate and rejects out of range coordinates', async () => {
  await open();
  change(screen.getByPlaceholderText('X'), '99999');
  change(screen.getByPlaceholderText('Z'), '0');
  click('位置を更新');
  expect(screen.getByText('座標が範囲外です。')).toBeTruthy();
  click('通信端末を確認する');
  change(screen.getByLabelText('タスク状態'), 'done');
  await act(async () => {
    change(screen.getByLabelText('モード'), 'pve');
  });
  expect(document.querySelector('.tag.done')).toBeNull();
  expect((screen.getByLabelText('モード') as HTMLSelectElement).value).toBe(
    'pve',
  );
  expect(saved().progress['terminal']?.status).toBe('done');
});

it('handles login failure, creates, joins, leaves and signs out via the room UI with a test adapter', async () => {
  const user = crypto.randomUUID(),
    room: Room = {
      id: crypto.randomUUID(),
      name: 'Test',
      invite: crypto.randomUUID(),
    };
  let identify: (
    event: string,
    session: { user: { id: string } } | null,
  ) => void = () => {};
  const signInWithPassword = vi
    .fn()
    .mockResolvedValueOnce({ error: Error() })
    .mockImplementation(async () => {
      identify('SIGNED_IN', { user: { id: user } });
      return { error: null };
    });
  const signOut = vi.fn().mockResolvedValue({ error: null });
  const rpc = vi
    .fn()
    .mockReturnValue({ abortSignal: async () => ({ data: room.id }) });
  const response = Promise.resolve({ data: [room] });
  const client = {
    rpc,
    auth: {
      onAuthStateChange: (fn: typeof identify) => {
        identify = fn;
        identify('INITIAL_SESSION', null);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
      signInWithPassword,
      signOut,
    },
    from: () => ({
      select: () => Object.assign(response, { eq: () => response }),
    }),
  };
  const runtime = {
    mode: 'supabase',
    connection: { client, check: async () => {} },
  } as unknown as Runtime;
  const switchTo = vi.fn();
  let access = 'pending';
  rpc.mockImplementation((name: string) => ({
    abortSignal: async () => ({
      data: name === 'my_access' ? access : room.id,
    }),
  }));
  const gate = (remote: Remote | null) => (
    <AccessGate client={client as unknown as Remote['client']}>
      {(account) => (
        <Rooms
          user={account.userId}
          runtime={runtime}
          remote={remote}
          switchTo={switchTo}
        />
      )}
    </AccessGate>
  );
  const view = render(gate(null));
  change(screen.getByLabelText('メールアドレス'), 'room@example.invalid');
  change(screen.getByLabelText('パスワード'), 'mock');
  // Whoever has no account can go to the new version.
  const way = screen.getByRole('link', { name: /^現行版を開く/ });
  expect([way.getAttribute('href'), way.getAttribute('target')]).toEqual([
    '../',
    '_blank',
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'ログイン' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'ログイン' }));
  expect(await screen.findByText(/管理者の承認待ち/)).toBeTruthy();
  expect(screen.queryByPlaceholderText('表示名')).toBeNull();
  access = 'member';
  click('承認状態を再確認');
  change(await screen.findByPlaceholderText('表示名'), 'A');
  change(screen.getByPlaceholderText('新規ルーム名'), 'Test');
  click('作成 / コードで参加');
  await waitFor(() => expect(switchTo).toHaveBeenCalledTimes(1));
  expect(rpc).toHaveBeenCalledWith(
    'enter_room',
    expect.objectContaining({ p_invite: null }),
  );
  change(screen.getByPlaceholderText(/参加・名前変更/), room.invite);
  click('作成 / コードで参加');
  await waitFor(() => expect(switchTo).toHaveBeenCalledTimes(2));
  expect(rpc).toHaveBeenCalledWith(
    'enter_room',
    expect.objectContaining({ p_invite: room.invite }),
  );
  view.rerender(gate(switchTo.mock.calls[1]![0]));
  const copy = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal(
    'navigator',
    Object.create(navigator, { clipboard: { value: { writeText: copy } } }),
  );
  await act(async () => {
    click('招待コードをコピー');
  });
  expect(copy).toHaveBeenCalledWith(room.invite);
  click('退出して自分のデータを削除');
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith('leave_room', { p_room: room.id }),
  );
  // Leaving has to end first. Until then the button cannot be pressed.
  await waitFor(() =>
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'ログアウト' })
        .disabled,
    ).toBe(false),
  );
  await act(async () => {
    click('ログアウト');
  });
  expect(signOut).toHaveBeenCalledOnce();
});

it('keeps manual pins in world coordinates when switching between Factory floors', async () => {
  const factory = atlas.sheets.find((s) => s.key === 'factory')!;
  const map = atlas.withSheets(baseCatalog, [factory.key]).maps[0]!;
  const resolve = vi.spyOn(atlas, 'findSheet').mockReturnValue(factory);
  try {
    const click = vi.fn();
    const props = {
      map,
      imageVersion: 0,
      useFolder: true,
      nodes: [],
      lines: [],
      focus: null,
      home: vi.fn(),
      click,
      brightness: 100,
      contrast: 100,
      scale: 28,
      labels: false,
    };
    const view = render(<MapView {...props} floor="1F" />);
    expect(
      document.querySelector('.leaflet-image-layer')?.getAttribute('src'),
    ).toBe('/__atlas/factory');
    mark();
    const p = click.mock.calls[0]![0];
    view.rerender(
      <MapView
        {...props}
        floor="2F"
        nodes={[{ ...p, mapId: map.id, title: 'spot', layer: 'pin' }]}
      />,
    );
    mark();
    const q = click.mock.calls[1]![0];
    expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(1);
    expect(screen.getByTitle('spot')).toBeTruthy();
  } finally {
    resolve.mockRestore();
  }
});

it('lists accounts for approval and protects the admin from changes', async () => {
  const me = crypto.randomUUID(),
    peer = crypto.randomUUID();
  const rpc = vi.fn((name: string) => ({
    abortSignal: async () => ({
      data:
        name === 'list_companion_users'
          ? [
              {
                id: me,
                email: 'owner@example.invalid',
                admin: true,
                approved: true,
                eligible: true,
              },
              {
                id: peer,
                email: 'peer@example.invalid',
                admin: false,
                approved: false,
                eligible: true,
              },
            ]
          : null,
    }),
  }));
  render(
    <Members
      connection={{
        client: { rpc } as unknown as Remote['client'],
        check: async () => false,
      }}
    />,
  );
  expect(await screen.findByText(/一般登録が有効/)).toBeTruthy();
  fireEvent.click(await screen.findByText('利用承認'));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith('set_member_approval', {
      p_user: peer,
      p_approve: true,
    }),
  );
  expect(screen.queryByText('利用停止')).toBeNull();
});
it('isolates personal saves from other accounts and retains the owner’s previous data', () => {
  localStorage.setItem(
    bookKey('regular'),
    JSON.stringify({ ...blank(), minutes: 26 }),
  );
  const a = renderHook(() => useWorkspace('regular', null, 'owner', true));
  expect(a.result.current.book.minutes).toBe(26);
  const b = renderHook(() => useWorkspace('regular', null, 'friend', false));
  expect(b.result.current.book.minutes).toBe(blank().minutes);
  act(() => b.result.current.update({ ...blank(), minutes: 44 }));
  expect(localStorage.getItem(bookKey('regular', 'friend'))).toContain(
    '"minutes":44',
  );
  expect(a.result.current.book.minutes).toBe(26);
});

it('blocks the dashboard on config errors, failed admission and revocation', async () => {
  const bad = render(<App runtime={{ mode: 'supabase', error: '設定不備' }} />);
  expect(screen.queryByLabelText('作戦マップ')).toBeNull();
  bad.unmount();
  const id = crypto.randomUUID();
  const check = vi
    .fn()
    .mockRejectedValueOnce(Error('down'))
    .mockResolvedValueOnce({ data: 'admin' })
    .mockResolvedValue({ data: 'pending' });
  const runtime = {
    mode: 'supabase',
    connection: {
      client: {
        auth: {
          onAuthStateChange: (
            fn: (e: string, s: { user: { id: string } }) => void,
          ) => {
            fn('INITIAL_SESSION', { user: { id } });
            return { data: { subscription: { unsubscribe: vi.fn() } } };
          },
        },
        rpc: () => ({ abortSignal: check }),
      },
    },
  } as unknown as Runtime;
  render(<App runtime={runtime} />);
  expect(await screen.findByText(/承認を確認できません/)).toBeTruthy();
  expect(screen.queryByLabelText('作戦マップ')).toBeNull();
  click('承認状態を再確認');
  expect(await screen.findByTitle('利用者管理')).toBeTruthy();
  expect(screen.getByLabelText('作戦マップ')).toBeTruthy();
  fireEvent.focus(window);
  expect(await screen.findByText(/管理者の承認待ち/)).toBeTruthy();
  expect(screen.queryByLabelText('作戦マップ')).toBeNull();
});

it('calibrates the current floor by dragging an exit without editing the raid book', async () => {
  const sheet = atlas.sheets.find((s) => s.key === 'customs')!;
  const resolve = vi.spyOn(atlas, 'findSheet').mockReturnValue(sheet);
  const spy = vi.spyOn(L, 'marker');
  try {
    await open();
    expect(screen.queryByTitle('far exit')).toBeNull();
    expect(screen.queryByTitle('upstairs')).toBeNull();
    click('画像外 · far exit');
    expect(screen.getByText(/画像の範囲外/)).toBeTruthy();
    click('位置の微調整 · 1F');
    change(screen.getByLabelText('位置合わせの基準点'), '0');
    const marker = spy.mock.results
      .filter((r) => r.value.options.draggable)
      .at(-1)?.value as L.Marker;
    const start = marker.getLatLng();
    act(() => {
      marker.setLatLng([start.lat - 4, start.lng + 9]).fire('dragend');
    });
    const settings = () =>
      JSON.parse(localStorage.getItem('companion.prefs.local.regular')!);
    expect(settings().adjustments['customs/1F']).toMatchObject({ x: 9, y: 4 });
    expect(localStorage.getItem(bookKey('regular'))).toBeNull();
    click('3F · upstairs');
    expect(screen.getByTitle('upstairs')).toBeTruthy();
    expect(settings().floor).toBe('3F');
    change(screen.getByLabelText('階層'), '1F');
    click('この階の補正をリセット');
    expect(settings().adjustments['customs/1F']).toMatchObject({ x: 0, y: 0 });
  } finally {
    spy.mockRestore();
    resolve.mockRestore();
  }
});
