import { useEffect, useState } from 'react';
import { project } from '../../features/map/world';
import type { MapInfo } from '../types';
import type { Projection } from './projection';

/** Where a drawing lies on the projected plane. One unit is one meter. */
export interface Frame {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
interface Drawing {
  file: string;
  /** World X and Z of two opposite corners. */
  corners: [[number, number], [number, number]];
  /** Angle the drawing was made for, when it differs from the map data. */
  turn?: number;
  ground: string;
  /** Rooms on the entrance level that belong on top of the ground. */
  rooms?: string;
  floors?: Record<string, string>;
}

const ground = 'Ground_Level',
  rooms = 'First_Floor';
const factory: Drawing = {
  file: 'Factory',
  corners: [
    [77, -64.5],
    [-65.5, 67.4],
  ],
  ground: 'Ground_Floor',
  floors: { B1: 'Basement', '2F': 'Second_Floor', '3F': 'Third_Floor' },
};
const groundZero: Drawing = {
  file: 'GroundZero',
  corners: [
    [249, -124],
    [-99, 364],
  ],
  ground,
  rooms,
  floors: {
    B1: 'Underground_Level',
    '2F': 'Second_Floor',
    '3F': 'Third_Floor',
  },
};
// Corners come from the table that Tarkov.dev uses for the same files.
export const drawings: Record<string, Drawing> = {
  customs: {
    file: 'Customs',
    corners: [
      [698, -307],
      [-372, 237],
    ],
    ground,
    rooms,
    floors: {
      B1: 'Underground_Level',
      '2F': 'Second_Floor',
      '3F': 'Third_Floor',
    },
  },
  factory,
  'night-factory': factory,
  'ground-zero': groundZero,
  'ground-zero-21': groundZero,
  'ground-zero-tutorial': groundZero,
  interchange: {
    file: 'Interchange',
    corners: [
      [598, -442],
      [-433, 426],
    ],
    ground,
    rooms,
    floors: { B1: ground, '2F': 'Second_Floor' },
  },
  lighthouse: {
    file: 'Lighthouse',
    corners: [
      [515, -998],
      [-545, 725],
    ],
    ground,
  },
  reserve: {
    file: 'Reserve',
    turn: 180,
    corners: [
      [289, -274],
      [-303, 272],
    ],
    ground,
    floors: { B1: 'Bunkers' },
  },
  shoreline: {
    file: 'Shoreline',
    corners: [
      [504, -415],
      [-1056, 618],
    ],
    ground,
    rooms,
    floors: {
      B1: 'Underground_Level',
      '2F': 'Second_Floor',
      '3F': 'Third_Floor',
    },
  },
  'streets-of-tarkov': {
    file: 'StreetsOfTarkov',
    corners: [
      [323, -295],
      [-280, 532],
    ],
    ground,
    rooms,
    floors: {
      B1: 'Underground_Level',
      '2F': 'Second_Floor',
      '3F': 'Third_Floor',
      '4F': 'Fourth_Floor',
      '5F': 'Fifth_Floor',
    },
  },
  terminal: {
    file: 'Terminal',
    corners: [
      [463, -580],
      [-433, 475],
    ],
    ground,
    rooms,
  },
  woods: {
    file: 'Woods',
    corners: [
      [646, -914],
      [-761, 442],
    ],
    ground,
  },
};

const files = import.meta.glob<string>('./drawings/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
});

export function frameIn(drawing: Drawing, projection: Projection): Frame {
  const [a, b] = drawing.corners.map(([x, z]) =>
    projection.forward(project({ x, y: 0, z })),
  ) as [{ x: number; y: number }, { x: number; y: number }];
  return {
    left: Math.min(a.x, b.x),
    right: Math.max(a.x, b.x),
    top: Math.min(a.y, b.y),
    bottom: Math.max(a.y, b.y),
  };
}

/** Shows one floor by hiding the other groups. The file itself stays as is. */
export function withFloor(svg: string, drawing: Drawing, floor: string) {
  const upper = drawing.floors?.[floor];
  const show = (id: string, opacity = 1) =>
    `svg>g#${id}{display:inline!important;opacity:${opacity}!important}`;
  const style =
    'svg>g[id]{display:none!important}' +
    (upper && upper !== drawing.ground
      ? show(drawing.ground, 0.3) + show(upper)
      : show(drawing.ground) +
        (drawing.rooms && !upper ? show(drawing.rooms) : ''));
  const end = svg.lastIndexOf('</svg>');
  if (end < 0) throw Error('地図画像の形式が不正です');
  return svg.slice(0, end) + '<style>' + style + '</style>' + svg.slice(end);
}

const texts = new Map<string, Promise<string>>();
function read(file: string) {
  const known = texts.get(file);
  if (known) return known;
  const text = fetch(files['./drawings/' + file + '.svg']!).then((res) => {
    if (!res.ok) throw Error(String(res.status));
    return res.text();
  });
  texts.set(file, text);
  // A failed download is tried again the next time the map is opened.
  text.catch(() => texts.delete(file));
  return text;
}

const sheets = new Map<string, Promise<string>>();
/** The address of the drawing with one floor, for the small pictures of places.
 *  They share it, so it stays as long as the page is open. */
export function sheetOf(drawing: Drawing, floor: string) {
  const key = drawing.file + '/' + floor,
    known = sheets.get(key);
  if (known) return known;
  const sheet = read(drawing.file).then((svg) =>
    URL.createObjectURL(
      new Blob([withFloor(svg, drawing, floor)], { type: 'image/svg+xml' }),
    ),
  );
  sheets.set(key, sheet);
  sheet.catch(() => sheets.delete(key));
  return sheet;
}

/** The bundled drawing of one floor. Null when the map has none. */
export function useDrawing(map: MapInfo | undefined, floor: string) {
  const drawing = map && drawings[map.key];
  const key = drawing ? drawing.file + '/' + floor : '';
  const [found, set] = useState<{ key: string; image: Blob | null }>({
    key: '',
    image: null,
  });
  useEffect(() => {
    if (!drawing) return;
    let active = true;
    const done = (image: Blob | null) => {
      if (active) set({ key, image });
    };
    read(drawing.file)
      .then((svg) =>
        done(
          new Blob([withFloor(svg, drawing, floor)], { type: 'image/svg+xml' }),
        ),
      )
      .catch(() => done(null));
    return () => {
      active = false;
    };
  }, [drawing, key, floor]);
  if (!drawing) return null;
  const ready = found.key === key;
  return {
    drawing,
    image: ready ? found.image : null,
    failed: ready && !found.image,
  };
}
