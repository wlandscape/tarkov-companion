import { floors } from '../../types/raid';
import { world } from '../../features/map/world';
import { doorOf } from '../data/keys';
import { goalRooms, storeyOf } from '../data/rooms';
import type { Catalog, Goal, Loot, Spot } from '../types';

type Box = readonly [x1: number, z1: number, x2: number, z2: number];
/** Floor, lowest and highest altitude, and the buildings it applies to. */
type Level = readonly [string, number, number, (readonly Box[])?];

/**
 * Heights of the floors, from the table Tarkov.dev uses for the same maps
 * (tarkov-dev, src/data/maps.json, see tarkov-dev-LICENSE.txt).
 * The first row that fits counts. Changes: Shoreline is limited to the health
 * resort, because its hills are higher than an upper floor, Interchange is named
 * after its drawings, with the parking deck as B1, and the passage under the hill
 * of Lighthouse was added. Four rows follow the floors that the wiki tells: the
 * crane cabs of Factory, the northern building of the plant of Customs, the
 * abandoned factory of Streets, and a marked room of Reserve.
 */
const levels: Record<string, readonly Level[]> = {
  customs: [
    [
      '2F',
      2.7,
      6.5,
      [
        [165, 125, 243, 190],
        [72, -170, 116, -83],
        [341, -84, 356, -30],
        [321, -59, 334, -52],
        [577, -1, 589, 10],
        [532, -134, 580, -104],
        [599, -139, 625, -120],
      ],
    ],
    [
      '2F',
      5.7,
      Infinity,
      [
        [532, -134, 580, -104],
        [-223, -131, -199, -90],
        [169, -160, 239, 3],
        [316, -95, 336, -56],
        [556, -92, 584, -46],
        [65, -22, 93, 0],
      ],
    ],
    ['2F', 14, 15, [[450, -90, 497, -44]]],
    ['2F', 3.9, 7.6, [[22, -38, 73, 57]]],
    ['2F', 4.4, 6.5, [[100, -57, 119, -42]]],
    ['2F', 4.6, 7.9, [[246, -79, 279, -1.4]]],
    ['3F', 5.7, Infinity, [[165, 125, 243, 190]]],
    ['3F', 7.7, 11.3, [[22, -73, 73, -38]]],
    ['3F', 6.7, 11.6, [[88, -64, 126, -35]]],
    ['3F', 8.0, 11.1, [[246, -79, 279, -1.4]]],
    // What is the fourth floor in the other building is the third in this one.
    ['3F', 11.2, 16, [[246, -79, 279, -62]]],
    ['4F', 11.2, 54.7, [[246, -79, 279, -1.4]]],
    [
      'B1',
      -Infinity,
      0.5,
      [
        [620, -137, 635, -125],
        [458, -122, 473, -110],
        [308, -184, 314, -173],
        [323, -88, 349, -32],
        [193, -158, 219, -137],
        [88, -61, 122, -40],
      ],
    ],
  ],
  factory: [
    ['2F', 3, 5.7],
    ['3F', 5.7, Infinity],
    ['B1', -Infinity, -1],
  ],
  'ground-zero': [
    ['2F', 28, 32.3],
    ['2F', 26, 31, [[91, 216, 98, 228]]],
    ['3F', 32.3, Infinity],
    [
      'B1',
      -Infinity,
      21,
      [
        [43, -100, 117, 190],
        [117, 49, 143, 80],
      ],
    ],
  ],
  interchange: [
    ['1F', 25, 34, [[-222, -327, 120, 218]]],
    ['2F', 34, Infinity, [[-222, -327, 120, 218]]],
    ['B1', -Infinity, 25, [[-222, -327, 120, 218]]],
  ],
  lighthouse: [
    [
      'B1',
      -Infinity,
      9,
      [
        [-71, 306, -40, 338],
        [-94, 330, -49, 352],
        [-86, 346, -74, 382],
        [-121, 366, -73, 387],
        [-127, 375, -104, 409],
        [-184, 402, -111, 433],
      ],
    ],
  ],
  reserve: [
    // RB-BK is on the first floor, although RB-TB below the stairs is as high.
    ['1F', -9, -7, [[-161, 70, -150, 78]]],
    ['2F', 22.1, 25.7, [[-17, 164, 1, 199]]],
    [
      '2F',
      -3.5,
      -0.64,
      [
        [-177, 26, -77, 106],
        [51, 59, 62, 108],
      ],
    ],
    ['2F', -3.5, -0.64, [[-177, -37, -104, 5]]],
    ['2F', -3.9, -0.6, [[-85, -47, -47, -18]]],
    ['2F', -4.3, -2.2, [[-78, -13, -19.91, 39]]],
    ['2F', -3.8, -1.1, [[-2, -50, 99, 7]]],
    ['2F', -1.9, 11.3, [[137, -175, 191, -120]]],
    [
      '2F',
      1,
      8,
      [
        [-119, -156, -109, -147],
        [289, -92, 299, -82],
        [-7, -210, 3, -200],
        [185, -260, 195, -250],
        [266, 17, 276, 27],
      ],
    ],
    ['2F', -4.1, -1.2, [[-146, -139, -128, -120]]],
    ['3F', 25.7, 29.3, [[-17, 164, 1, 199]]],
    ['3F', -0.64, 2.23, [[-177, 26, -77, 106]]],
    ['3F', -0.64, 2.23, [[-177, -37, -104, 5]]],
    ['3F', -0.6, 10, [[-85, -47, -47, -18]]],
    ['3F', -2.2, 2.14, [[-78, -13, -19.91, 39]]],
    ['3F', -1.1, 1.6, [[-2, -50, 99, 7]]],
    ['4F', 29.3, 36, [[-17, 164, 1, 199]]],
    ['4F', 2.23, 5, [[-177, 26, -77, 106]]],
    ['4F', 2.15, 6.6, [[-78, -13, -19.91, 39]]],
    ['4F', 1.6, 4.7, [[-2, -50, 99, 7]]],
    ['5F', 5, 9.5, [[-177, 26, -77, 106]]],
    [
      'B1',
      -Infinity,
      -7.27,
      [
        [18, -208, 128, -33],
        [-176, -42, -46, 127],
      ],
    ],
    ['B1', -Infinity, -12, [[-124, 124, -40, 189]]],
    ['B1', -Infinity, 18, [[-65, 173, 23, 189]]],
    ['B1', -7.27, -3.2, [[19, -196, 74, -149]]],
    [
      'B1',
      -11,
      -4.6,
      [
        [-274, -79, -246, -53],
        [126, -26, 238, 45],
      ],
    ],
  ],
  shoreline: [
    ['2F', -1, 2, [[-365, -165, -130, -60]]],
    ['3F', 2, Infinity, [[-365, -165, -130, -60]]],
    [
      'B1',
      -Infinity,
      -5,
      [
        [-237, -104, -137, -68],
        [-268, -163, -234, -134],
      ],
    ],
    ['1F', -5, -1, [[-365, -165, -130, -60]]],
  ],
  'streets-of-tarkov': [
    ['2F', 10, 15],
    ['2F', 5, 10, [[-190, 222, -162, 237.5]]],
    ['3F', 9, 13, [[-145, 255, -115, 290]]],
    ['3F', 15, 20],
    ['4F', 20, 25],
    ['5F', 25, Infinity],
    ['B1', -Infinity, -6],
    ['B1', -Infinity, 0, [[-13, -16, 28, 33]]],
    ['B1', -Infinity, 2, [[151, 344, 275, 418]]],
  ],
  'the-lab': [
    ['2F', 3, Infinity, [[-271, -422, -101, -270]]],
    ['B1', -Infinity, -0.9],
  ],
};
const same: Record<string, string> = {
  'night-factory': 'factory',
  'ground-zero-21': 'ground-zero',
  'ground-zero-tutorial': 'ground-zero',
  'the-lab-dark': 'the-lab',
};
/** Only the rows of one building are known, so the rest stays open. */
const partly = ['shoreline', 'interchange', 'lighthouse'];
const table = (key: string) => levels[same[key] ?? key];

/** Every floor the table knows for a map, in order from the bottom. */
export const floorsOf = (key: string) => {
  const rows = table(key);
  return rows
    ? floors.filter((f) => f === '1F' || rows.some(([floor]) => floor === f))
    : [];
};

/** The floor of a place, or undefined when the data does not tell. */
export function floorAt(
  key: string,
  spot: Pick<Spot, 'x' | 'y' | 'altitude'>,
): string | undefined {
  const rows = table(key),
    { altitude } = spot;
  if (!rows || altitude === undefined) return;
  const { x, z } = world(spot);
  const found = rows.find(
    ([, low, high, boxes]) =>
      altitude >= low &&
      altitude < high &&
      (!boxes ||
        boxes.some(
          ([x1, z1, x2, z2]) => x >= x1 && x <= x2 && z >= z1 && z <= z2,
        )),
  );
  return found?.[0] ?? (partly.includes(key) ? undefined : '1F');
}

/** What a place has on each floor. Nobody knows the floors of most places
 *  outside, so those stay in view on all of them. */
function byFloor({ parts = [] }: Loot, key: string) {
  const known = parts.map((p) => floorAt(key, p.spot));
  if (!known.some(Boolean)) return;
  const levels: NonNullable<Loot['levels']> = {};
  parts.forEach(({ kind }, i) => {
    const has = (levels[known[i] ?? '1F'] ??= {});
    has[kind] = (has[kind] ?? 0) + 1;
  });
  return levels;
}
/** Whether something is on the chosen floor. Empty means every floor. */
export const onLevel = (
  s: { floor?: string; levels?: Record<string, unknown> },
  floor: string,
) => !floor || (s.levels ? floor in s.levels : !s.floor || s.floor === floor);

/** Where the doors of keys are, by the name of the key. */
export const doorsOf = (catalog: Catalog) =>
  new Map(
    catalog.maps.flatMap((m) =>
      m.locks.flatMap((l) => {
        const door = doorOf(l.key ?? '');
        return door ? [[l.title, door] as const] : [];
      }),
    ),
  );
/** Adds floors and rooms to a catalog that only has positions. */
export function withFloors(catalog: Catalog): Catalog {
  const keys = new Map(catalog.maps.map((m) => [m.id, m.key])),
    doors = doorsOf(catalog);
  const put = <T extends Spot>(s: T, place = ''): T => {
    const key = keys.get(s.mapId) ?? '',
      // A little from the edges, which reach into the floors next to it.
      [low, high] = (s.span ?? []).map((y, i) =>
        floorAt(key, { ...s, altitude: y + (i ? -2 : 2) }),
      ),
      floor = s.floor ?? (low === high ? floorAt(key, s) : undefined),
      storey = storeyOf(place);
    return {
      ...s,
      ...(floor && { floor }),
      ...(place && { place }),
      ...(storey && storey !== floor && { storey }),
    };
  };
  const roomOf = (g: Goal) =>
    goalRooms[g.id] ??
    g.needs
      .filter((n) => n.role === 'key')
      .map((n) =>
        [...new Set(n.names.flatMap((k) => doors.get(k) ?? []))].join(
          ' または ',
        ),
      )
      .filter(Boolean)
      .join('、');
  // Exits at ground level are landmarks and stay visible on every floor.
  const landmark = <T extends Spot>(s: T): T => {
    const known = put(s);
    return known.floor === '1F' && !s.floor ? s : known;
  };
  return {
    ...catalog,
    maps: catalog.maps.map((m) => ({
      ...m,
      exits: m.exits.map(landmark),
      transits: m.transits.map(landmark),
      // A catalog of an older version does not say which key it is.
      locks: m.levers ? m.locks.map((l) => put(l, doorOf(l.key ?? ''))) : [],
      levers: m.levers?.map((l) => put(l)) ?? [],
      foes:
        m.foes?.map((f) => ({ ...f, spots: f.spots.map((s) => put(s)) })) ?? [],
      // A catalog of an older version has none until the new data is there.
      hazards: m.levers ? m.hazards : [],
      loot: m.loot?.map((l) => ({ ...l, levels: byFloor(l, m.key) })) ?? [],
      bosses: m.bosses.map((b) => ({
        ...b,
        spots: b.spots.map((s) => put(s)),
      })),
    })),
    tasks: catalog.tasks.map((t) => ({
      ...t,
      goals: t.goals.map((g) => {
        const place = roomOf(g);
        return {
          ...g,
          ...(place && { place }),
          spots: g.spots.map((s) => put(s, place)),
        };
      }),
    })),
  };
}
