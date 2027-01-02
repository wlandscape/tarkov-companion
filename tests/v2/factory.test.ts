import { expect, it } from 'vitest';
import { blank } from '../../src/types/raid';
import { oneFactory } from '../../src/v2/data/factory';
import {
  factoryNight as night,
  groundZero,
  timeOf,
  tutorial,
} from '../../src/v2/data/fixes';
import { normalize } from '../../src/v2/data/normalize';
import { codesOf, colorsOf, outlines } from '../../src/v2/logic/codes';
import { apart, timesOf } from '../../src/v2/logic/plan';
import { customs, factory, prapor, raw, reserve } from './fixture';

const at = (x: number, z: number) => ({ x, y: 0, z });
const boss = (mob: string, spawnChance: number) => ({
  mob,
  spawnChance,
  spawnLocations: [{ positions: [at(1, 1)] }],
});
/** The sample data with both versions of Factory and tasks that name them. */
function both() {
  const data = raw();
  const maps = data.maps.maps as Record<string, Record<string, unknown>>;
  maps[factory]!.bosses = [boss('bossTagilla', 0.5)];
  maps[night] = {
    ...maps[factory],
    id: night,
    normalizedName: 'night-factory',
    raidDuration: 25,
    bosses: [boss('bossTagilla', 0.75), boss('sectantPriest', 0.12)],
  };
  maps[customs]!.transits = [
    { description: 'to night', map: night, position: at(0, 0) },
  ];
  const goal = (id: string, more: object) => ({
    id,
    type: 'shoot',
    description: id,
    optional: false,
    count: 1,
    ...more,
  });
  const zone = (map: string) => ({ map, position: at(7, 7) });
  (data.tasks.tasks as Record<string, unknown>).hours = {
    id: 'hours',
    name: 'hours name',
    trader: prapor,
    kappaRequired: false,
    map: night,
    neededKeys: [{ keys: ['key-1'], map: night }],
    objectives: [
      goal('63a9b3d7813bba58a50c9ee9', { maps: [factory] }),
      goal('5a6879be86f774284429b1bb', {
        type: 'visit',
        maps: [night, factory],
        zones: [zone(night), zone(factory)],
      }),
      goal('late', { maps: [customs], timeFromHour: 21, timeUntilHour: 4 }),
      goal('cult', { maps: [night], targetNames: ['sectantPriest'] }),
      goal('any', { maps: [factory], targetNames: ['bossTagilla'] }),
    ],
  };
  return normalize(data);
}

it('has one Factory, whichever version the data means', () => {
  const data = both(),
    map = data.maps.find((m) => m.id === factory)!,
    task = data.tasks.find((t) => t.id === 'hours')!;
  expect(data.maps.map((m) => m.id)).toEqual([customs, factory, reserve]);
  expect([map.minutes, map.nightMinutes]).toEqual([20, 25]);
  expect(data.maps[0]!.nightMinutes).toBeUndefined();
  expect(data.maps[0]!.transits[0]!.to).toBe(factory);
  expect(new Set(task.goals.flatMap((g) => g.maps))).toEqual(
    new Set([customs, factory]),
  );
  // Both versions name the same place, which is one place.
  expect(task.goals[1]!.spots).toHaveLength(1);
  expect(task.goals[1]!.maps).toEqual([factory]);
  expect(task.goals[0]!.needs).toContainEqual(
    expect.objectContaining({ role: 'key', names: ['寮の鍵 A'] }),
  );
});
it('says when an enemy of Factory only comes at night', () => {
  const { foes } = both().maps.find((m) => m.id === factory)!;
  expect(foes.map((f) => [f.chance, f.time])).toEqual([
    [0.5, undefined],
    [0.12, '夜のみ'],
  ]);
  expect(foes[0]!.lines[0]).toBe('夜の確率は75%です。');
});
it('tells the hours of a goal only where they are binding', () => {
  const task = both().tasks.find((t) => t.id === 'hours')!;
  expect(task.goals.map((g) => g.time)).toEqual([
    '昼のみ',
    '夜のみ',
    '21:00〜4:00',
    '22:00〜7:00',
    undefined,
  ]);
  expect(task.goals[2]!.notes).toEqual([]);
  expect(timesOf([task.goals[0]!, task.goals[0]!, task.goals[4]!])).toEqual([
    '昼のみ',
  ]);
  // Midnight to midnight is no condition.
  expect(
    timeOf({ id: 'x', timeFromHour: 0, timeUntilHour: 0 }),
  ).toBeUndefined();
});
it('moves old records of the night version to Factory', () => {
  const place = { x: 1, y: 1, mapId: night, floor: '1F' };
  const book = oneFactory({
    ...blank(),
    raidMap: night,
    pins: [
      {
        ...place,
        id: 'p',
        name: 'p',
        color: 'amber',
        icon: 'pin',
        note: '',
        shared: false,
        temporary: false,
      },
    ],
    manual: [{ ...place, taskId: 't', source: 's', certainty: '候補', at: 1 }],
    routes: [
      {
        id: 'r',
        name: 'r',
        mapId: night,
        shared: false,
        points: [{ ...place, name: 'a', reached: false }],
      },
    ],
  });
  expect(JSON.stringify(book)).not.toContain(night);
  expect(book.routes[0]!.points[0]!.mapId).toBe(factory);
  const other = { ...blank(), raidMap: customs };
  expect(oneFactory(other)).toEqual(other);
});

it('leaves out the tutorial, and opens variants from their main map', () => {
  const data = raw();
  const maps = data.maps.maps as Record<string, Record<string, unknown>>;
  const add = (id: string, normalizedName: string) =>
    (maps[id] = { ...maps[factory], id, normalizedName });
  add(tutorial, 'ground-zero-tutorial');
  add('dark', 'the-lab-dark');
  const only = normalize(data).maps;
  expect(only.map((m) => m.id)).not.toContain(tutorial);
  // Nobody could open it, if it were hidden without The Lab.
  expect(apart(only).map((m) => m.id)).toContain('dark');
  add('lab', 'the-lab');
  const both = normalize(data).maps;
  expect(both.find((m) => m.id === 'dark')!.of).toBe('lab');
  expect(apart(both)).toEqual(both.filter((m) => m.id !== 'dark'));
  expect(oneFactory({ ...blank(), raidMap: tutorial }).raidMap).toBe(
    groundZero,
  );
});

it('gives the tasks of a raid different outlines, the same for everybody', () => {
  const codes = codesOf(both()),
    ids = [...codes.keys()].slice(0, outlines.length);
  const mine = colorsOf(ids, codes),
    theirs = colorsOf([...ids].reverse(), codes);
  expect(new Set(mine.values()).size).toBe(ids.length);
  expect([...mine].sort()).toEqual([...theirs].sort());
  // A task alone in the raid has the colour that belongs to its code.
  const [first] = ids;
  expect(outlines).toContain(colorsOf([first!], codes).get(first!));
  expect(colorsOf(['unknown'], codes).size).toBe(0);
});
it('shares out the outlines evenly when there are too few', () => {
  const ids = Array.from(
      { length: 2 * outlines.length + 3 },
      (_, i) => 't' + i,
    ),
    codes = new Map(ids.map((id, i) => [id, 'P' + (i + 1)]));
  const counts = new Map<string, number>();
  for (const c of colorsOf(ids, codes).values())
    counts.set(c, (counts.get(c) ?? 0) + 1);
  expect(Math.max(...counts.values()) - Math.min(...counts.values())).toBe(1);
});
