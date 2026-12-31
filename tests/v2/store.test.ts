// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bookKey } from '../../src/repositories/book';
import {
  LOCAL_PLAYER_ID,
  LOCAL_WORKSPACE_KEY,
} from '../../src/repositories/localWorkspaceRepository';
import { emptyWorkspace } from '../../src/repositories/workspaceRepository';
import type { Remote } from '../../src/repositories/room';
import { blank, bookSchema, emptyProgress } from '../../src/types/raid';
import { BookStore, localKey } from '../../src/v2/data/store';
import { setProgress } from '../../src/v2/logic/progress';

const read = (key: string) => bookSchema.parse(JSON.parse(localStorage[key]));
const done = (id: string) => setProgress({ [id]: { status: 'done' } });
beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

it('copies the current records once and never writes them back', () => {
  const old = JSON.stringify(done('old')(blank()));
  localStorage[bookKey('regular')] = old;
  const store = new BookStore({ mode: 'regular', remote: null });
  expect(store.get()).toMatchObject({ ready: true, copied: 1 });
  expect(store.change(done('new'))).toBe(true);
  expect(localStorage[bookKey('regular')]).toBe(old);
  expect(Object.keys(read(localKey('book', 'regular')).progress)).toEqual([
    'old',
    'new',
  ]);
  // Later edits in the current site do not reach this copy by themselves.
  localStorage[bookKey('regular')] = JSON.stringify(done('later')(blank()));
  const again = new BookStore({ mode: 'regular', remote: null });
  expect(again.get()).toMatchObject({ copied: 0 });
  expect(again.get().book.progress.later).toBeUndefined();
  expect(again.copyCurrent()).toBe(true);
  expect(Object.keys(again.get().book.progress)).toEqual(['later']);
});
it('takes over records in the oldest format of the current site', () => {
  const at = '2026-01-01T00:00:00.000Z';
  const raw = JSON.stringify({
    version: 1,
    ...emptyWorkspace(),
    markers: [
      {
        id: 'm1',
        name: '古いピン',
        color: 'amber',
        mapId: 'yard',
        x: 10,
        y: 20,
        createdBy: LOCAL_PLAYER_ID,
        createdAt: at,
        updatedAt: at,
      },
    ],
    taskProgress: [
      {
        playerId: LOCAL_PLAYER_ID,
        taskId: 'yard-terminal',
        completed: true,
        updatedAt: at,
      },
    ],
  });
  localStorage[LOCAL_WORKSPACE_KEY] = raw;
  const store = new BookStore({ mode: 'regular', remote: null });
  expect(store.get().book.pins[0]).toMatchObject({
    name: '古いピン',
    floor: '1F',
    shared: false,
  });
  expect(store.get().book.progress['yard-terminal']?.status).toBe('done');
  expect(localStorage[LOCAL_WORKSPACE_KEY]).toBe(raw);
  expect(localStorage[bookKey('regular')]).toBeUndefined();
});
it('does not empty its records when there is nothing to copy', () => {
  const store = new BookStore({ mode: 'regular', remote: null });
  store.change(done('mine'));
  expect(store.currentBook()).toBeNull();
  expect(store.copyCurrent()).toBe(false);
  expect(store.get().book.progress.mine?.status).toBe('done');
});
it('keeps modes and accounts apart', () => {
  new BookStore({ mode: 'regular', remote: null }).change(done('pvp'));
  expect(
    new BookStore({ mode: 'pve', remote: null }).get().book.progress,
  ).toEqual({});
  expect(
    new BookStore({ mode: 'regular', remote: null, owner: 'u1' }).get().book
      .progress,
  ).toEqual({});
});
it('leaves unreadable data alone and refuses edits', () => {
  const key = localKey('book', 'regular');
  localStorage[key] = '{broken';
  const store = new BookStore({ mode: 'regular', remote: null });
  expect(store.get().ready).toBe(false);
  expect(store.change(done('x'))).toBe(false);
  expect(localStorage[key]).toBe('{broken');
});
it('reports a full device instead of pretending to save', () => {
  const store = new BookStore({ mode: 'regular', remote: null });
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('quota');
  });
  expect(store.change(done('x'))).toBe(false);
  expect(store.get().problem).toContain('端末に保存できません');
  expect(store.get().book.progress).toEqual({});
  spy.mockRestore();
});

/** Answers like the SQL functions: a stale revision is refused. */
function room() {
  const me = crypto.randomUUID(),
    server = { revision: 0, book: blank(), down: false, fix: null as unknown };
  const calls: string[] = [];
  const answer = (name: string, p: Record<string, unknown>) => {
    calls.push(name);
    if (server.down) return { data: null, error: { message: 'down' } };
    if (name === 'room_snapshot')
      return {
        error: null,
        data: [
          {
            userId: me,
            name: 'me',
            color: 'mint',
            online: true,
            revision: server.revision,
            book: server.book,
            fix: null,
          },
        ],
      };
    if (name === 'set_position') {
      server.fix = p.p_fix;
      return { data: null, error: null };
    }
    if (p.p_revision !== server.revision)
      return { data: null, error: { message: 'conflict' } };
    server.book = p.p_body as typeof server.book;
    return { data: ++server.revision, error: null };
  };
  const channel = { on: () => channel, subscribe: () => channel };
  const client = {
    rpc: (name: string, p: Record<string, unknown>) => ({
      abortSignal: async () => answer(name, p),
    }),
    channel: () => channel,
    removeChannel: async () => {},
    realtime: { setAuth: async () => {} },
  } as unknown as Remote['client'];
  const store = new BookStore({
    mode: 'regular',
    remote: {
      client,
      userId: me,
      room: { id: crypto.randomUUID(), name: 'r', invite: crypto.randomUUID() },
    },
  });
  return { store, server, calls };
}
const settle = () => vi.waitFor(() => {});

it('shows room edits at once and saves edits made during a save', async () => {
  const { store, server } = room();
  const stop = store.start();
  await vi.waitFor(() => expect(store.get().ready).toBe(true));
  store.change(done('a'));
  store.change(done('b'));
  expect(Object.keys(store.get().book.progress)).toEqual(['a', 'b']);
  await vi.waitFor(() => expect(store.get().pending).toBe(0));
  expect(Object.keys(server.book.progress)).toEqual(['a', 'b']);
  // A room book is never written to the device.
  expect(Object.keys(localStorage)).toEqual([]);
  stop();
});
it('keeps both changes when another device saved first', async () => {
  const { store, server } = room();
  const stop = store.start();
  await vi.waitFor(() => expect(store.get().ready).toBe(true));
  server.book = done('elsewhere')(server.book);
  server.revision++;
  store.change(done('here'));
  await vi.waitFor(() => expect(store.get().pending).toBe(0));
  expect(Object.keys(server.book.progress).sort()).toEqual([
    'elsewhere',
    'here',
  ]);
  stop();
});
it('keeps unsaved changes while the server is down, then retries', async () => {
  const { store, server } = room();
  const stop = store.start();
  await vi.waitFor(() => expect(store.get().ready).toBe(true));
  server.down = true;
  store.change(done('a'));
  await vi.waitFor(() => expect(store.get().offline).toBe(true));
  expect(store.get()).toMatchObject({ pending: 1 });
  expect(store.get().book.progress.a?.status).toBe('done');
  expect(Object.keys(localStorage)).toEqual([]);
  server.down = false;
  store.retry();
  await vi.waitFor(() => expect(store.get().pending).toBe(0));
  expect(server.book.progress.a?.status).toBe('done');
  server.down = true;
  store.change(done('b'));
  await vi.waitFor(() => expect(store.get().offline).toBe(true));
  store.discard();
  expect(store.get().book.progress.b).toBeUndefined();
  stop();
});
it('sends a position only while sharing and clears it afterwards', async () => {
  const { store, server, calls } = room();
  const stop = store.start();
  await vi.waitFor(() => expect(store.get().ready).toBe(true));
  const fix = { x: 1, y: 2, mapId: 'm', floor: '1F', at: Date.now() } as const;
  await store.position(fix, false);
  await settle();
  expect(calls).not.toContain('set_position');
  await store.position(fix, true);
  expect(server.fix).toEqual(fix);
  server.down = true;
  expect(await store.position(fix, false)).toBe(false);
  expect(store.get()).toMatchObject({ unconfirmed: true, sharing: false });
  server.down = false;
  expect(await store.position(fix, false)).toBe(true);
  expect(server.fix).toBeNull();
  stop();
});
it('stores progress in the format of the current site', () => {
  const store = new BookStore({ mode: 'regular', remote: null });
  store.change(done('a'));
  expect(read(localKey('book', 'regular')).progress.a).toEqual({
    ...emptyProgress,
    status: 'done',
  });
});
