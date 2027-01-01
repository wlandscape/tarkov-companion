import { expect, it } from 'vitest';
import {
  readGoons,
  readPrices,
  readRestocks,
  readTrouble,
} from '../../src/v2/data/live';
import { withFloors } from '../../src/v2/map/levels';
import { normalize } from '../../src/v2/data/normalize';
import { hauls } from '../../src/v2/data/loot';
import {
  brightSide,
  gameTime,
  hoursOf,
  isOpen,
  opensIn,
  timeText,
} from '../../src/v2/logic/time';
import { linesOn, thingOn, thingsOn } from '../../src/v2/raid/things';
import { raw } from './fixture';

const real = Date.parse('2027-01-01T00:00:00Z');
const minute = 60000;
it('knows the two times of the game from the real one', () => {
  // Midnight UTC is a multiple of a day, so an offset would be left.
  const days = (real / 86400000) * 7;
  expect(days).toBe(Math.round(days));
  expect([gameTime(real, 0), gameTime(real, 1)].map(timeText)).toEqual([
    '0:00',
    '12:00',
  ]);
  // Ten real minutes are seventy in the game.
  expect(timeText(gameTime(real + 10 * minute, 0))).toBe('1:10');
  // A day of the game ends after 24 / 7 hours.
  expect(gameTime(real + (1440 / 7) * minute, 0)).toBeCloseTo(0);
  // What a player read in the game, a few seconds before writing it down.
  const read = Date.parse('2027-01-01T15:13:45Z');
  expect([gameTime(read, 0), gameTime(read, 1)].map(timeText)).toEqual([
    '10:36',
    '22:36',
  ]);
  expect(brightSide(real)).toBe(1);
  expect(brightSide(real + 60 * minute)).toBe(0);
});
it('tells whether hours that pass midnight have come', () => {
  const night = '22:00〜7:00';
  expect([22 * 60, 0, 6 * 60 + 59].map((t) => isOpen(t, night))).toEqual([
    true,
    true,
    true,
  ]);
  expect([7 * 60, 21 * 60 + 59].map((t) => isOpen(t, night))).toEqual([
    false,
    false,
  ]);
  expect(opensIn(21 * 60 + 53, night)).toBeCloseTo(1);
  expect(opensIn(23 * 60, night)).toBe(0);
  expect(isOpen(12 * 60, '昼のみ')).toBe(true);
  expect(isOpen(12 * 60, '夜のみ')).toBe(false);
  // Something that cannot be read hides nothing.
  expect(hoursOf('いつか')).toBeUndefined();
  expect(isOpen(0, 'いつか')).toBe(true);
});
it('gives cultists their hours on the maps that the wiki names', () => {
  const data = raw();
  const map = Object.values(data.maps.maps)[0] as {
    bosses: { mob: string }[];
  };
  map.bosses.push({ ...map.bosses[0]!, mob: 'sectantPriest' });
  const [customs] = normalize(data).maps;
  expect(customs!.foes.map((f) => f.time)).toEqual([undefined, '22:00〜7:00']);
});
it('tells what a place has on each floor', () => {
  const data = raw(),
    [name, x, z] = hauls.customs!.find(([n]) => n.includes('3階建て'))!;
  const map = Object.values(data.maps.maps)[0] as {
    lootContainers: { position: object; lootContainer?: string }[];
  };
  const box = { lootContainer: 'box' };
  Object.assign(data.maps, {
    lootContainers: { box: { normalizedName: 'safe' } },
  });
  map.lootContainers.push(
    { ...box, position: { x, y: -1, z } },
    { ...box, position: { x, y: 3, z } },
    { ...box, position: { x, y: 3, z } },
  );
  const [customs] = withFloors(normalize(data)).maps;
  const things = thingsOn(customs!, new Map(), new Set()).filter(
    (t) => t.look === 'loot',
  );
  const place = things.find((t) => t.title === name)!;
  expect(Object.keys(place.levels!).sort()).toEqual(['1F', '2F']);
  expect([
    thingOn(place, ''),
    thingOn(place, '2F'),
    thingOn(place, '3F'),
  ]).toEqual([true, true, false]);
  expect(linesOn(place, '2F')[0]).toMatch(/^2F：.*2$/);
  expect(
    linesOn(place, '')
      .slice(0, 2)
      .map((l) => l.slice(0, 3)),
  ).toEqual(['1F：', '2F：']);
  // Without anything to tell the floor, a place stays in view.
  expect(
    thingOn(
      things.find((t) => !t.levels)!,
      '3F',
    ),
  ).toBe(true);
});
it('reads what changes within hours, and nothing that is broken', () => {
  const prices = readPrices({
    prices: {
      a: { RUB: { avg24hPrice: 1200, lastLowPrice: 900 } },
      b: { RUB: { avg24hPrice: null, lastLowPrice: 900 } },
      c: { USD: { avg24hPrice: 5 } },
    },
  });
  expect([...prices]).toEqual([
    ['a', 1200],
    ['b', 900],
  ]);
  expect(
    readGoons({
      goonReports: [
        { map: 'old', timestamp: '1000' },
        { map: 'new', timestamp: '2000' },
      ],
    }).map((r) => r.map),
  ).toEqual(['new', 'old']);
  const resetTime = '2027-01-01T10:37:41.000Z';
  expect([
    ...readRestocks({
      prapor: { id: 'prapor', resetTime, levels: [1, 2] },
      // The driver of the BTR has no goods.
      btr: { id: 'btr', resetTime, levels: [1] },
      none: { id: 'none', resetTime: null, levels: [1, 2] },
    }).keys(),
  ]).toEqual(['prapor']);
  expect(
    readTrouble({
      currentStatuses: [
        { name: 'Website', status: 2 },
        { name: 'Trading', status: 0 },
        { name: 'Matchmaking', status: 2 },
        { name: 'Matchmaking', status: 1 },
      ],
    }),
  ).toEqual(['マッチング']);
  for (const read of [readPrices, readGoons, readTrouble])
    expect(() => read(undefined)).toThrow();
});
