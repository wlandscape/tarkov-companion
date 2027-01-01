import { world } from '../../features/map/world';
import type { Point } from '../../types/domain';

/**
 * Which exits a PMC can use depends on where the raid began, says the guide of
 * the wiki. The game divides the starting points of a map into areas and lists
 * for every exit the areas it is open to. Both were compared with the location
 * data of December 2026; every starting point lies on the right side of the
 * borders below. Only the facts are kept here, not the data.
 */
type Area = string;
const nearest =
  (seeds: readonly (readonly [number, number, Area])[]) =>
  (x: number, z: number) =>
    seeds.reduce((a, b) =>
      Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a,
    )[2];
/** Each area is named after an exit close to it. */
const areas: Record<string, (x: number, z: number) => Area | undefined> = {
  customs: (x) => (x > 200 ? 'zb-1011' : 'crossroads'),
  woods: (x, z) => (x > 150 && z > -650 ? 'outskirts' : 'roadblock'),
  // The points between the two are new. Nobody has listed their exits yet.
  shoreline: (x) => (x < -500 ? 'checkpoint' : x > 200 ? 'tunnel' : undefined),
  interchange: (x, z) => (z > 1.4 * x - 30 ? 'checkpoint' : 'railway'),
  'streets-of-tarkov': nearest([
    [-185, 395, '61'],
    [170, -10, '34'],
    [185, 185, '34'],
    [55, -140, '34'],
    [75, 415, '12'],
    [235, 410, '12'],
    [155, 430, '12'],
    [-80, 335, '12'],
    [-205, 200, '56'],
    [-95, -75, '45'],
    [220, 370, '23'],
    [185, 460, '23'],
    [270, 375, '23'],
    [175, 235, '23'],
  ]),
};
/** The areas from which an exit can be used. Any other exit is open to all. */
const open: Record<string, Record<string, Area[]>> = {
  customs: {
    ex_customs_pmc_crossroads: ['zb-1011'],
    ex_customs_pmc_trailerpark: ['zb-1011'],
    ex_customs_pmc_zb1011: ['crossroads'],
    ex_customs_pmc_gasstation: ['crossroads'],
  },
  woods: {
    Outskirts: ['roadblock'],
    'ZB-014': ['roadblock'],
    'ZB-016': ['outskirts'],
    'UN Roadblock': ['outskirts'],
    'RUAF Gate': ['outskirts'],
    'un-sec': ['outskirts'],
  },
  shoreline: {
    Tunnel: ['checkpoint'],
    'Road to Customs': ['tunnel'],
    Road_at_railbridge: ['tunnel'],
    'CCP Temporary': ['tunnel'],
  },
  interchange: {
    ex_interchange_pmc_railway: ['checkpoint'],
    ex_interchange_pmc_emercom: ['railway'],
  },
  'streets-of-tarkov': {
    E1: ['61', '12'],
    E2: ['12', '23'],
    E3: ['23', '34'],
    E4: ['34', '45'],
    E5: ['45', '56'],
    E6: ['56', '61'],
    E7: ['56', '61'],
  },
};
/** All starting points of these maps share one list of exits. */
const same = ['factory', 'reserve', 'the-lab', 'the-lab-dark', 'the-labyrinth'];

export const opensFrom = (map: string, exit: string) => open[map]?.[exit];
export function areaAt(map: string, p: Point) {
  const { x, z } = world(p);
  return areas[map]?.(x, z);
}
/** What is known about the map: areas, no difference, or nothing for sure. */
export const startRule = (map: string) =>
  map in areas ? 'areas' : same.includes(map) ? 'same' : 'unknown';
