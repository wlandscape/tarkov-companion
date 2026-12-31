import { neutral, type Adjustment } from './preferences';
import type { GameMap, Point } from '../../types/domain';
import type { Catalog } from '../../types/raid';
import { size, world } from './world';

// Two affine rows: offset + coefficient for world X + coefficient for world Z.
// Reference sizes are downsampled units only. Leaflet renders the full resolution file.
type Row = [number, number, number];
interface Sheet {
  key: string;
  ids: string[];
  name: string;
  width: number;
  height: number;
  u: Row;
  v: Row;
  sections?: Record<string, [number, number, number, number]>;
}
export const sheets: Sheet[] = [
  {
    key: 'customs',
    ids: ['56f40101d2720b2a4d8b45d6'],
    name: 'Customs',
    width: 1080,
    height: 566,
    u: [704.97, -1.03114, 0.00068],
    v: [288.56, -0.00162, 1.03224],
  },
  {
    key: 'factory',
    ids: ['55f2d3fd4bdc2d5f408b4567', '59fc81d786f774390775787e'],
    name: 'Factory',
    width: 1080,
    height: 535,
    u: [658.37, -0.03742, -1.93143],
    v: [223.53, -1.97122, -0.00125],
    sections: {
      '1F': [0, 0, 658, 213],
      '2F': [-259, 0, 399, 213],
      '3F': [-522, 0, 136, 213],
      B1: [258, 0, 916, 213],
    },
  },
  {
    key: 'ground',
    ids: ['653e6760052c01c1c805532f', '65b8d6f5cdde2479cb2a3125'],
    name: 'Ground Zero',
    width: 920,
    height: 920,
    u: [477.5, -1.49, 0],
    v: [216, 0.03, 1.42],
    sections: { '1F': [0, 0, 335, 426] },
  },
  {
    key: 'interchange',
    ids: ['5714dbc024597771384a510d'],
    name: 'Interchange',
    width: 1080,
    height: 607,
    u: [336.85, -0.58409, 0.00764],
    v: [344.61, 0.0011, 0.59213],
    sections: { '1F': [0, 0, 315, 315] },
  },
  {
    key: 'labs',
    ids: ['5b0fc42d86f7744a585f9105', '6a294a5b5eb5f9a1700417b7'],
    name: 'The Lab',
    width: 1080,
    height: 560,
    u: [1088, 0, 1.6],
    v: [704, 1.6, 0],
    sections: {
      '1F': [0, 0, 536, 390],
      B1: [-392, -212, 147, 166],
      '2F': [352, -230, 888, 160],
    },
  },
  {
    key: 'lighthouse',
    ids: ['5704e4dad2720bb55b8b4567'],
    name: 'Lighthouse',
    width: 530,
    height: 920,
    u: [251.33, -0.48185, -0.00683],
    v: [574.83, -0.00184, 0.47932],
  },
  {
    key: 'reserve',
    ids: ['5704e5fad2720bc05b8b4567'],
    name: 'Reserve',
    width: 1080,
    height: 640,
    u: [394.35, -1.17445, 0.32048],
    v: [331.96, 0.2472, 1.157],
    sections: { '1F': [0, 0, 395, 318] },
  },
  {
    key: 'shoreline',
    ids: ['5704e554d2720bac5b8b456e'],
    name: 'Shoreline',
    width: 1080,
    height: 740,
    u: [296.39, -0.53957, 0.00427],
    v: [407.36, 0.00446, 0.52803],
  },
  {
    key: 'streets',
    ids: ['5714dc692459777137212e12'],
    name: 'Streets of Tarkov',
    width: 1080,
    height: 833,
    u: [591.94, -0.86172, 0.00879],
    v: [292.47, -0.00328, 0.87734],
  },
  {
    key: 'woods',
    ids: ['5704e3c2d2720bac5b8b4567'],
    name: 'Woods',
    width: 940,
    height: 920,
    u: [438.11, -0.64265, 0.00115],
    v: [609.3, 0.00125, 0.63823],
  },
];
export function withSheets(catalog: Catalog, keys: string[]): Catalog {
  const first = sheets
    .filter((s) => keys.includes(s.key))
    .map((s) => {
      const id = s.ids[0]!;
      return (
        catalog.maps.find((m) => m.id === id) ?? {
          id,
          name: s.name,
          width: size,
          height: size,
          image: '',
        }
      );
    });
  return {
    ...catalog,
    maps: [
      ...first,
      ...catalog.maps.filter((m) => !first.some((x) => x.id === m.id)),
    ],
  };
}
export const findSheet = (map: GameMap, images: Record<string, Blob> = {}) =>
  sheets.find(
    (s) =>
      (__ATLAS_KEYS__.includes(s.key) || Object.hasOwn(images, s.key)) &&
      s.ids.includes(map.id),
  );
export function calibrate(
  sheet: Sheet,
  floor: string,
  adjust: Adjustment = neutral,
) {
  const {
    u: [ox, a, b],
    v: [oy, c, d],
    width,
    height,
    sections,
  } = sheet;
  const [dx, dy, cx, cy] = sections?.[floor] ??
    sections?.['1F'] ?? [0, 0, width / 2, height / 2];
  // Correct around this floor's center, in the same units as the atlas.
  const angle = (adjust.degrees * Math.PI) / 180,
    scale = adjust.percent / 100;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const det = a * d - b * c;
  const area =
    sheet.key === 'factory'
      ? 310
      : sheet.key === 'labs'
        ? 396
        : sheet.key === 'interchange'
          ? 590
          : sheet.key === 'reserve'
            ? 710
            : 0;
  return {
    width,
    height,
    src: '/__atlas/' + sheet.key,
    initial: area ? { cx, cy, half: area / 2 } : null,
    forward(p: Point): Point {
      const { x, z } = world(p);
      const u = ox + dx + a * x + b * z - cx,
        v = oy + dy + c * x + d * z - cy;
      return {
        x: cx + adjust.x + scale * (u * cos - v * sin),
        y: cy + adjust.y + scale * (u * sin + v * cos),
      };
    },
    covers(p: Point): boolean {
      const q = this.forward(p);
      return q.x >= 0 && q.y >= 0 && q.x <= width && q.y <= height;
    },
    align(anchor: Point, placed: Point): Adjustment | null {
      const from = this.forward(anchor),
        to = this.forward(placed);
      const x = Math.round(adjust.x + to.x - from.x),
        y = Math.round(adjust.y + to.y - from.y);
      if (Math.abs(x) > 120 || Math.abs(y) > 120) return null;
      return { ...adjust, x, y };
    },
    inverse(p: Point): Point | null {
      if (p.x < 0 || p.y < 0 || p.x > width || p.y > height) return null;
      const sx = (p.x - cx - adjust.x) / scale,
        sy = (p.y - cy - adjust.y) / scale;
      const u = sx * cos + sy * sin + cx - ox - dx,
        v = sy * cos - sx * sin + cy - oy - dy;
      const x = size / 2 + (d * u - b * v) / det,
        y = size / 2 - (a * v - c * u) / det;
      return x >= 0 && x <= size && y >= 0 && y <= size ? { x, y } : null;
    },
  };
}
