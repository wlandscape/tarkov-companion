import { it, expect } from 'vitest';
import { project, world, nearestOrder } from '../src/features/map/world';
import {
  fresh,
  blank,
  visibleOn,
  bookSchema,
  emptyProgress,
} from '../src/types/raid';
import { backup, restore } from '../src/repositories/book';

it('projects XZ independently of height', () => {
  const p = project({ x: 13, z: -25, y: 7 });
  expect(world(p)).toEqual({ x: 13, z: -25 });
  expect(p.altitude).toBe(7);
  expect(() => project({ x: 0, y: 0, z: 2049 })).toThrow();
});
const base = { x: 2, y: 5, mapId: 'yard', floor: '1F' };
it('excludes stale fixes, other floors and maps', () => {
  expect(fresh({ ...base, at: 0 }, 90000)).toBe(false);
  expect(fresh({ ...base, at: 0 }, 89999)).toBe(true);
  expect(visibleOn(base, 'yard', 'B1')).toBe(false);
  expect(visibleOn(base, 'ridge', '1F')).toBe(false);
});
it('orders waypoints without mutating original', () => {
  const points = [
    { ...base, x: 23 },
    { ...base, x: 4 },
  ];
  expect(nearestOrder(base, points)[0]?.x).toBe(4);
  expect(points[0]?.x).toBe(23);
});
const data = bookSchema.parse({
  ...blank(),
  planShared: true,
  start: 8,
  progress: { one: { ...emptyProgress, chosen: true } },
  pins: [
    {
      ...base,
      id: 'one',
      name: 'x',
      icon: 'flag',
      color: 'rose',
      shared: true,
      temporary: false,
      note: '',
    },
  ],
});
it('imports privately and leaves other backup sections untouched', () => {
  const b = restore(
    backup(data, 'regular', 'pins'),
    { ...blank(), minutes: 55 },
    'regular',
  );
  expect(b.pins[0]?.shared).toBe(false);
  expect(b.minutes).toBe(55);
  expect(b.progress).toEqual({});
  expect(
    restore(backup(data, 'regular', 'all'), blank(), 'regular'),
  ).toMatchObject({ start: null, planShared: false });
});
it('rejects duplicate pins, wrong mode, invalid positions, versions and unsafe IDs', () => {
  const raw = backup(data, 'pve', 'all');
  expect(() => restore(raw, blank(), 'regular')).toThrow();
  expect(() =>
    restore(raw.replace('"version": 2', '"version": 3'), blank(), 'pve'),
  ).toThrow();
  for (const p of [{ x: 1500 }, { id: '__proto__' }, { floor: '?' }])
    expect(
      bookSchema.safeParse({ ...data, pins: [{ ...data.pins[0], ...p }] })
        .success,
    ).toBe(false);
  expect(
    bookSchema.safeParse({ ...data, pins: [...data.pins, ...data.pins] })
      .success,
  ).toBe(false);
});
