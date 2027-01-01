import { useEffect, useState } from 'react';
import { project } from '../../features/map/world';
import type { MapInfo } from '../types';
import { turned, type Projection } from './projection';
import type { Gap } from './terrain';
import { sideTunnel } from './tunnel';

/** Where a drawing lies on the projected plane. One unit is one meter. */
export interface Frame {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Drawing {
  file: string;
  /** World X and Z of two opposite corners. */
  corners: [[number, number], [number, number]];
  /** Angle at which the map is shown, when it differs from the map data. */
  turn?: number;
  /** Angle the file was drawn for, when it is turned a little to be shown. */
  made?: number;
  /** World X and Z of places on its edge, as a turned file has empty corners. */
  rim?: [number, number][];
  /** Quarter turns to the right with which the map is shown at first. */
  quarters?: number;
  ground: string;
  /** Rooms on the entrance level that belong on top of the ground. */
  rooms?: string;
  floors?: Record<string, string>;
  /** The drawing is a little too wide or too high and has to be fitted. */
  stretched?: boolean;
  /** Parts of the map that it leaves out, as two corners in world X and Z. */
  gaps?: [[number, number], [number, number]][];
  /** The map is small and has floors above each other, so they are all shown
   *  side by side. The ground floor stays where the map has it, and each of the
   *  others lies so many of its own widths and heights to the right and below. */
  sheets?: {
    at: Record<string, readonly [right: number, below: number]>;
    /** World X and Z of two corners, where a floor does not need all the room. */
    boxes?: Record<string, Inset['box']>;
    names: Record<string, string>;
  };
  /** Floors that lie next to the map from the start, because on the map they
   *  would be hidden under it or mixed up with what is outside. */
  beside?: {
    /** What stands above the map and above them. */
    names: readonly [map: string, beside: string];
    /** In metres of the figure for each metre of the map. */
    scale: number;
    /** From the top to the bottom, and from the left to the right. */
    rows: Inset[][];
    /** The view of the map itself meanwhile. */
    view?: string;
    /** Each of them has a line to its place on the map. */
    tied?: boolean;
  };
  /** Other ways to show the drawing than one of its floors, as a style. */
  views?: Record<string, string>;
  /** What was drawn for this site on top of the file, as a group with an id. */
  added?: string;
}
/** A part of one floor that is cut out of the drawing. */
export interface Inset {
  floor: string;
  name: string;
  /** World X and Z of two opposite corners. */
  box: readonly [number, number, number, number];
  /** One of the views, if the floor alone is not what is meant. */
  view?: string;
  /** Corners of the box that belong to the surroundings. */
  gaps?: readonly Inset['box'][];
}

const show = (id: string, opacity = 1) =>
  `svg>g#${id}{display:inline!important;opacity:${opacity}!important}`;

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
  sheets: {
    at: { '3F': [-2, 0], '2F': [-1, 0], B1: [1, 0] },
    names: { '3F': '最上階', '2F': '中間階', '1F': '地上階', B1: '地下通路' },
  },
};
/** The names on all maps with something below the ground. */
const below = ['地上', '地下'] as const;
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
  beside: {
    names: below,
    scale: 1.5,
    rows: [
      [{ floor: 'B1', name: '地下道と駐車場', box: [158, -104, 40, 194] }],
    ],
  },
};
/** The shopping mall, which fills the middle of Interchange. */
const mall = {
  box: [111, -318, -201, 205] as const,
  gaps: [
    [-153, -318, -201, -197],
    [-153, 86, -201, 205],
  ] as const,
};
// The project has no corners for this file. They were worked out from the 17
// locked doors, and the lifts, switches and containers of all three floors fit.
const lab: Drawing = {
  file: 'Labs',
  turn: 270,
  corners: [
    [-291.1, -441.3],
    [-94.8, -221.4],
  ],
  ground: 'First_Level',
  floors: { B1: 'Technical_Level', '2F': 'Second_Level' },
  // As on the map of the wiki: the first level in the middle, below the others.
  sheets: {
    at: { B1: [-1, -0.7], '2F': [1, -0.7] },
    boxes: { B1: [-292, -446, -92, -238], '2F': [-295, -466, -92, -215] },
    names: { '2F': '第2層', '1F': '第1層', B1: '技術層' },
  },
  stretched: true,
  // The quarters behind the cargo lift, and the room with the black card.
  gaps: [
    [
      [-129, -480],
      [-60, -421],
    ],
    [
      [-276, -378],
      [-255, -364.5],
    ],
  ],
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
    views: {
      // From outside, the mall is one building like the others.
      outdoors:
        show(ground) +
        '#Garage path,#Garage rect,#Structure path{fill:#55646c!important}' +
        '#Ramps{display:none}',
      garage:
        show(ground) +
        `#${ground}>g:not(#Structure,#Pavement,#Ramps),#Outdoors{display:none}` +
        '#Structure path{fill:#1a2632!important}' +
        '#Garage path,#Garage rect{fill:#70777f!important}',
      shops: show(rooms),
    },
    beside: {
      names: ['屋外', '屋内（ショッピングモール）'],
      scale: 1.5,
      view: 'outdoors',
      tied: true,
      rows: [
        [
          { floor: 'B1', name: '駐車場', ...mall, view: 'garage' },
          { floor: '1F', name: '店舗', ...mall, view: 'shops' },
          { floor: '2F', name: '店舗', box: [111, -182, -76, 74] },
        ],
      ],
    },
  },
  lighthouse: {
    file: 'Lighthouse',
    corners: [
      [515, -998],
      [-545, 725],
    ],
    ground,
    floors: { B1: 'Side_Tunnel' },
    added: sideTunnel,
    beside: {
      names: below,
      scale: 4,
      tied: true,
      rows: [
        [
          {
            floor: 'B1',
            name: '地下通路（Side Tunnel）',
            box: [-26, 302, -186, 438],
          },
        ],
      ],
    },
  },
  reserve: {
    file: 'Reserve',
    made: 180,
    rim: [
      [201, -275],
      [-303, -92],
      [283, 29],
      [72, 141],
      [-191, 274],
      [-278, 78],
      [240, 141],
      [-140, -189],
    ],
    corners: [
      [289, -274],
      [-303, 272],
    ],
    ground,
    floors: { B1: 'Bunkers' },
    beside: {
      names: below,
      scale: 1.25,
      rows: [
        [
          { floor: 'B1', name: '地下倉庫', box: [100.6, -209.7, 37, -31.8] },
          {
            floor: 'B1',
            name: '司令部の地下壕',
            box: [-49.7, -57, -131.8, 224.3],
          },
        ],
      ],
    },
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
    beside: {
      names: below,
      scale: 3,
      tied: true,
      rows: [
        [{ floor: 'B1', name: '地下道', box: [37, -21, -19, 35] }],
        [
          {
            floor: 'B1',
            name: 'コンコルディアの地下駐車場',
            box: [278, 338, 148, 417],
          },
        ],
      ],
    },
  },
  'the-lab': lab,
  'the-lab-dark': lab,
  terminal: {
    file: 'Terminal',
    turn: 165.3,
    made: 180,
    quarters: 1,
    corners: [
      [463, -580],
      [-433, 475],
    ],
    rim: [
      [-392, 336],
      [-30, 430],
      [207, 278],
      [360, -210],
      [311, -400],
      [145, -525],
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

/** Where the map is on the plane, without the empty corners of its file. */
export const spreadOf = (drawing: Drawing, projection: Projection): Frame => {
  if (!drawing.rim) return frameIn(drawing, projection);
  const rim = drawing.rim.map(([x, z]) =>
    projection.forward(project({ x, y: 0, z })),
  );
  return {
    left: Math.min(...rim.map((p) => p.x)),
    right: Math.max(...rim.map((p) => p.x)),
    top: Math.min(...rim.map((p) => p.y)),
    bottom: Math.max(...rim.map((p) => p.y)),
  };
};
/** A picture on the plane, turned around its middle. */
export interface Turned {
  x: number;
  y: number;
  width: number;
  height: number;
  /** In degrees to the right. */
  angle: number;
}
/** Where the file of a drawing lies, whichever way the map is turned. */
export function pictureIn(
  drawing: Drawing,
  projection: Projection,
  quarters: number,
): Turned {
  const made = turned(drawing.made ?? 0),
    file = drawing.made === undefined ? null : frameIn(drawing, made),
    frame = frameIn(drawing, projection),
    at = {
      x: (frame.left + frame.right) / 2,
      y: (frame.top + frame.bottom) / 2,
    };
  const width = frame.right - frame.left,
    height = frame.bottom - frame.top;
  if (!file)
    return {
      ...at,
      width: quarters % 2 ? height : width,
      height: quarters % 2 ? width : height,
      angle: 90 * quarters,
    };
  // Where the plane of the file has its right, and where that is now.
  const from = projection.forward(made.inverse({ x: 2000, y: 2000 })!),
    to = projection.forward(made.inverse({ x: 2100, y: 2000 })!);
  return {
    ...at,
    width: file.right - file.left,
    height: file.bottom - file.top,
    angle: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI,
  };
}

export const gapsOf = (drawing?: Drawing): Gap[] | undefined =>
  drawing?.gaps?.map((corners) => {
    const [a, b] = corners.map(([x, z]) => project({ x, y: 0, z }));
    return {
      left: Math.min(a!.x, b!.x),
      right: Math.max(a!.x, b!.x),
      top: Math.min(a!.y, b!.y),
      bottom: Math.max(a!.y, b!.y),
    };
  });

/** The drawing for the surroundings of one place, unless it leaves that out. */
export function drawingAt(map: MapInfo, { x, y }: { x: number; y: number }) {
  const drawing = drawings[map.key];
  return gapsOf(drawing)?.some(
    (g) => x >= g.left && x <= g.right && y >= g.top && y <= g.bottom,
  )
    ? undefined
    : drawing;
}

/** Shows one floor or view by hiding the other groups. The file itself stays as
 *  it is. */
export function withFloor(
  svg: string,
  drawing: Drawing,
  floor: string,
  /** How much of the ground floor shines through below another one. */
  ghost = 0.3,
) {
  const upper = drawing.floors?.[floor];
  const style =
    'svg>g[id]{display:none!important}' +
    (drawing.views?.[floor] ??
      (upper && upper !== drawing.ground
        ? show(drawing.ground, ghost) + show(upper)
        : show(drawing.ground) +
          (drawing.rooms && !upper ? show(drawing.rooms) : '')));
  const end = svg.lastIndexOf('</svg>');
  if (end < 0) throw Error('地図画像の形式が不正です');
  const whole = drawing.stretched
    ? svg.replace('<svg ', '<svg preserveAspectRatio="none" ')
    : svg;
  const cut = whole.length - svg.length + end;
  return (
    whole.slice(0, cut) +
    (drawing.added ?? '') +
    '<style>' +
    style +
    '</style>' +
    whole.slice(cut)
  );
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
/** The address of the drawing with one floor. Small pictures of places and the
 *  floors beside a map share it, so it stays as long as the page is open. */
export function sheetOf(drawing: Drawing, floor: string, ghost?: number) {
  const key = [drawing.file, floor, ghost].join('/'),
    known = sheets.get(key);
  if (known) return known;
  const sheet = read(drawing.file).then((svg) =>
    URL.createObjectURL(
      new Blob([withFloor(svg, drawing, floor, ghost)], {
        type: 'image/svg+xml',
      }),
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

/** The addresses of several floors of one drawing, as they arrive. */
export function useSheets(
  drawing: Drawing | undefined,
  floors: readonly string[],
  ghost: number,
) {
  const key =
    drawing && floors.length ? [drawing.file, ghost, ...floors].join() : '';
  const [found, set] = useState<{
    key: string;
    urls: Record<string, string>;
    failed: boolean;
  }>({ key: '', urls: {}, failed: false });
  useEffect(() => {
    const [, , ...wanted] = key.split(',');
    if (!drawing || !wanted.length) return;
    let active = true;
    Promise.all(wanted.map((f) => sheetOf(drawing, f, ghost)))
      .then((urls) => {
        if (active)
          set({
            key,
            urls: Object.fromEntries(wanted.map((f, i) => [f, urls[i]!])),
            failed: false,
          });
      })
      .catch(() => {
        if (active) set({ key, urls: {}, failed: true });
      });
    return () => {
      active = false;
    };
  }, [drawing, key, ghost]);
  return found.key === key ? found : { key, urls: {}, failed: false };
}
