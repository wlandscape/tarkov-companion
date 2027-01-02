import { expect, it } from 'vitest';
import { blank, type Book, type Pin } from '../../src/types/raid';
import { setProgress } from '../../src/v2/logic/progress';
import { revert, takeBack } from '../../src/v2/logic/undo';

const item = (name: string, done = false) => ({ name, done });
const pin = (id: string, x = 1): Pin => ({
  id,
  name: id,
  x,
  y: 1,
  mapId: 'map',
  floor: '1F',
  color: 'amber',
  note: '',
  icon: 'pin',
  shared: false,
  temporary: false,
});
const stop = (name: string, reached = false) => ({
  ...{ name, reached, x: 1, y: 1 },
  ...{ mapId: 'map', floor: '1F' as const },
});
const book = (part: Partial<Book>): Book => ({ ...blank(), ...part });

it('takes back one change and keeps what was done after it', () => {
  const before = {
    hidden: ['a', 'b'],
    only: { key: true } as Record<string, boolean>,
    rest: undefined as boolean | undefined,
    floor: '1F',
  };
  const after = { ...before, hidden: ['a', 'b', 'loot'], only: {} };
  // Something else was hidden and shown since, and a switch was turned.
  const now = {
    ...after,
    hidden: ['b', 'loot', 'stash'],
    only: { foe: false },
    rest: false,
    floor: '2F',
  };
  expect(takeBack(before, after, now)).toEqual({
    hidden: ['b', 'stash'],
    only: { foe: false, key: true },
    rest: false,
    floor: '2F',
  });
  // Nothing was done since: it is exactly as before.
  expect(takeBack(before, after, after)).toBe(before);
  expect(takeBack(before, before, now)).toBe(now);
});

it('puts things back in their place, and only once', () => {
  const before = book({
    checklist: [item('A'), item('B'), item('C')],
    pins: [pin('p'), pin('q')],
  });
  const after = book({ checklist: [item('B'), item('C')], pins: [pin('q')] });
  const now = book({
    checklist: [item('C', true), item('D')],
    pins: [pin('q', 5), pin('r')],
  });
  const back = revert(before, after)(now);
  expect(back.checklist).toEqual([item('A'), item('C', true), item('D')]);
  expect(back.pins).toEqual([pin('p'), pin('q', 5), pin('r')]);
  // A room repeats changes that were not confirmed.
  expect(revert(before, after)(back)).toEqual(back);
});

it('knows the stops of a route without ids, also the same one twice', () => {
  const route = (...points: ReturnType<typeof stop>[]) =>
    book({
      routes: [{ id: 'r', name: 'R', mapId: 'map', shared: false, points }],
    });
  const twice = route(stop('A'), stop('B'), stop('A')),
    once = route(stop('A'), stop('B'));
  expect(revert(twice, once)(once)).toEqual(twice);
  const undone = revert(twice, once)(route(stop('A'), stop('B', true)));
  expect(undone).toEqual(route(stop('A'), stop('B', true), stop('A')));
});

it('undoes the progress of a task without touching the others', () => {
  const before = setProgress({ old: { counts: { g: 1 } } })(blank());
  const after = setProgress({
    old: { status: 'done' },
    first: { status: 'done' },
  })(before);
  const now = setProgress({
    first: { counts: { g: 2 } },
    other: { chosen: true },
  })(after);
  const back = revert(before, after)(now).progress;
  expect(back).toEqual({
    old: { status: 'open', chosen: false, counts: { g: 1 } },
    first: { status: 'open', chosen: false, counts: { g: 2 } },
    other: { status: 'open', chosen: true, counts: {} },
  });
  expect(revert(before, after)(after)).toEqual(before);
});

it('leaves a value alone that was set again since', () => {
  const raid = (exit: string, start: number | null) => book({ exit, start });
  expect(revert(raid('A', 1), raid('', null))(raid('B', null))).toMatchObject({
    exit: 'B',
    start: 1,
  });
});

it('finds its way back from any order of changes', () => {
  // Every pair of changes to different things, undone in both orders, ends where it began.
  const changes: ((b: Book) => Book)[] = [
    (b) => ({ ...b, pins: b.pins.filter((p) => p.id !== 'p') }),
    (b) => ({ ...b, pins: [...b.pins, pin('new')] }),
    (b) => ({ ...b, checklist: b.checklist.slice(1) }),
    (b) => ({
      ...b,
      checklist: b.checklist.map((c) => ({ ...c, done: c.name === 'B' })),
    }),
    (b) => ({ ...b, exit: '', start: null }),
    setProgress({ t: { status: 'done', chosen: false } }),
    setProgress({ u: { chosen: true } }),
  ];
  const first = setProgress({ t: { chosen: true } })(
    book({
      pins: [pin('p'), pin('q')],
      checklist: [item('A'), item('B')],
      exit: 'E',
      start: 1,
    }),
  );
  for (const a of changes)
    for (const b of changes) {
      if (a === b) continue;
      const one = a(first),
        two = b(one);
      const undoA = revert(first, one),
        undoB = revert(one, two);
      expect(undoA(undoB(two))).toEqual(first);
      expect(undoB(undoA(two))).toEqual(first);
    }
});
