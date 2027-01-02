import type { Point } from '../../types/domain';
import { project } from '../../features/map/world';
import type { Building } from '../data/buildings';
import type { MapInfo } from '../types';
import { spreadOf, type Drawing, type Frame } from './drawings';
import type { Projection } from './projection';

/** A part of the map that is drawn once more in another place, for one floor. */
export interface Panel {
  id: string;
  floor: string;
  /** The view of the drawing on it, if that is not simply the floor. */
  view?: string;
  /** What it shows, on the plane of the map, and where it is drawn. */
  from: Frame;
  /** What is in the same frame but not a part of it. */
  gaps?: Frame[];
  to: Frame;
}
/** A point together with the panel on which it is drawn, if it is on one. */
export type Placed = Point & { panel?: string };
/** All floors at once, the floors of one building, or a part of the map. */
export interface Layout {
  panels: Panel[];
  /** Everything that is there besides the map itself. */
  whole: Frame;
  /** The floor of the map itself, when each floor has a place of its own. */
  ground?: string;
  /** What belongs to the map itself then. Outside of it there is nothing. */
  home?: Frame;
  /** It is there from the start, so nothing on it is on the map as well. */
  steady?: boolean;
  /** Places on the map, each with a line to where it is drawn beside it. */
  ties?: { from: Frame; to: Frame }[];
  /** What stands above the floors. */
  names?: Name[];
}
export interface Name {
  text: string;
  floor: string;
  /** Title of the place among the loot that it stands for. */
  loot?: string;
  /** Lower left corner. */
  at: Point;
}

/** Whether a place on the plane of the map is on a panel. */
export const isOn = ({ from, gaps }: Panel, p: Point) =>
  within(from, p) && !gaps?.some((g) => within(g, p));

const widthOf = (f: Frame) => f.right - f.left,
  heightOf = (f: Frame) => f.bottom - f.top;
const middleOf = (f: Frame): Point => ({
  x: (f.left + f.right) / 2,
  y: (f.top + f.bottom) / 2,
});
const within = (f: Frame, p: Point) =>
  p.x >= f.left && p.x <= f.right && p.y >= f.top && p.y <= f.bottom;
const around = (frames: Frame[]): Frame => ({
  left: Math.min(...frames.map((f) => f.left)),
  top: Math.min(...frames.map((f) => f.top)),
  right: Math.max(...frames.map((f) => f.right)),
  bottom: Math.max(...frames.map((f) => f.bottom)),
});
const wider = (f: Frame, by: number): Frame => ({
  left: f.left - by,
  top: f.top - by,
  right: f.right + by,
  bottom: f.bottom + by,
});

/** Where a building lies on the plane of the map. */
export function frameOfBox(
  [x1, z1, x2, z2]: Building['box'],
  projection: Projection,
): Frame {
  const corners = [
    [x1, z1],
    [x2, z2],
  ].map(([x, z]) => projection.forward(project({ x: x!, y: 0, z: z! })));
  return around(
    corners.map(({ x, y }) => ({ left: x, right: x, top: y, bottom: y })),
  );
}

/** Puts panels in rows. `first` is where the first one goes. */
function inRows(
  floors: readonly string[],
  columns: number,
  from: Frame,
  first: Point,
  scale: number,
  gap: number,
  title: number,
) {
  const width = widthOf(from) * scale,
    height = heightOf(from) * scale;
  return floors.map((floor, i) => {
    const left = first.x + (i % columns) * (width + gap),
      top = first.y + Math.floor(i / columns) * (height + title) + title;
    return {
      floor,
      to: { left, top, right: left + width, bottom: top + height },
    };
  });
}

/**
 * All floors of a small map next to each other, as the maps of the wiki show
 * them. The ground floor stays where it is, so nothing else has to move.
 */
export function unfold(
  map: MapInfo,
  drawing: Drawing,
  projection: Projection,
): Layout | null {
  if (!drawing.sheets) return null;
  // Some exits are a little outside of the drawing.
  const points = [
    ...map.exits,
    ...map.transits,
    ...(drawing.gaps ?? []).flatMap((g) =>
      g.map(([x, z]) => project({ x, y: 0, z })),
    ),
  ].map((p) => projection.forward(p));
  const home = wider(
    around([
      spreadOf(drawing, projection),
      ...points.map(({ x, y }) => ({ left: x, right: x, top: y, bottom: y })),
    ]),
    4,
  );
  const { at, boxes } = drawing.sheets,
    gap = widthOf(home) * 0.03,
    width = widthOf(home) + gap,
    height = heightOf(home),
    title = height * 0.1;
  const panels = Object.entries(at).map(([floor, [right, below]]) => {
    const box = boxes?.[floor],
      from = box ? frameOfBox(box, projection) : home,
      // The next one begins where the ground floor ends, whatever was cut off.
      x =
        right < 0
          ? home.left - gap - from.right + (right + 1) * width
          : home.right + gap - from.left + (right - 1) * width,
      y = below * height;
    return {
      id: 'sheet/' + floor,
      floor,
      from,
      to: {
        left: from.left + x,
        right: from.right + x,
        top: from.top + y,
        bottom: from.bottom + y,
      },
    };
  });
  const whole = around([home, ...panels.map((p) => p.to)]);
  return {
    panels,
    whole: { ...whole, top: whole.top - title },
    ground: '1F',
    home,
  };
}

/** Width of the usual view of the map for its height. */
const view = 1.3;
/** Part of the map's size that a figure may have on the side it is added. */
const most = 0.8;
/** The name of a building is this much higher than those of its floors. */
const head = 1.7;
/** Of two sizes, the one that is larger on the screen once it is all in view. */
const extent = (width: number, height: number) =>
  Math.max(width / view, height);

/** The start of a length that is as close to a place as the edges allow. */
const along = (at: number, low: number, high: number, length: number) =>
  length >= high - low
    ? (low + high - length) / 2
    : Math.min(Math.max(at - length / 2, low), high - length);

/** The floors of a building before they have a place, in metres. */
interface Figure {
  width: number;
  height: number;
  panels: Omit<Panel, 'id'>[];
  names: Name[];
}

/** The parts of a building as they were put together by hand. */
function byHand(
  { box, sheet }: Building,
  projection: Projection,
): Figure | null {
  const spot = (x: number, z: number) =>
    projection.forward(project({ x, y: 0, z }));
  const first = spot(box[0], box[1]),
    last = spot(box[2], box[3]);
  // With the map turned, they would not fit together.
  if (!sheet || first.x > last.x || first.y > last.y) return null;
  const [width, height] = sheet.size,
    gap = 3,
    title = 7;
  const panels: Figure['panels'] = [],
    names: Name[] = [];
  for (const { floor, box, at, names: list } of sheet.pieces) {
    const from = frameOfBox(box, projection),
      left = gap + at[0],
      top = head * title + at[1];
    panels.push({
      floor,
      from,
      to: {
        left,
        top,
        right: left + widthOf(from),
        bottom: top + heightOf(from),
      },
    });
    for (const [text, x, z, loot] of list) {
      const p = spot(x, z);
      names.push({
        text,
        floor,
        loot,
        at: { x: left + p.x - from.left, y: top + p.y - from.top },
      });
    }
  }
  return {
    width: width + 2 * gap,
    height: head * title + height + gap,
    panels,
    names,
  };
}

/** All floors in rows, with as many next to each other as makes them largest. */
function inGrid({ box, floors, name }: Building, projection: Projection) {
  const from = frameOfBox(box, projection),
    // Gaps and titles are parts of it, so that they grow with the floors.
    gap = 0.04 * widthOf(from);
  const { columns, title, width, height } = floors
    .map((_, i) => {
      const columns = i + 1,
        rows = Math.ceil(floors.length / columns),
        width = columns * (widthOf(from) + gap) + gap,
        // At least as high as its text when the whole fills the screen.
        title = Math.max(width / 27, (rows * heightOf(from)) / 15),
        height = rows * (heightOf(from) + title) + head * title + gap;
      return { columns, title, width, height };
    })
    .reduce((best, next) =>
      extent(next.width, next.height) < extent(best.width, best.height)
        ? next
        : best,
    );
  const panels = inRows(
    floors,
    columns,
    from,
    { x: gap, y: head * title },
    1,
    gap,
    title,
  ).map((p) => ({ ...p, from }));
  return {
    width,
    height,
    panels,
    names: panels.map(({ floor, to }) => ({
      text: floor,
      floor,
      loot: name,
      at: { x: to.left, y: to.top },
    })),
  };
}

/**
 * All floors of one building, in the empty space beside the map. A wide map has
 * it above and below, a high one at its sides, and the nearer side is taken.
 */
export function unfoldBuilding(
  building: Building,
  drawing: Drawing,
  projection: Projection,
): Layout {
  const from = frameOfBox(building.box, projection),
    frame = spreadOf(drawing, projection),
    width = widthOf(frame),
    height = heightOf(frame),
    wide = width >= height,
    figure = byHand(building, projection) ?? inGrid(building, projection);
  const scale = Math.min(
      ((wide ? 1 : most) * width) / figure.width,
      ((wide ? most : 1) * height) / figure.height,
    ),
    size = { width: figure.width * scale, height: figure.height * scale },
    middle = middleOf(from),
    space = 0.03 * Math.max(width, height);
  const left = wide
      ? along(middle.x, frame.left, frame.right, size.width)
      : middle.x - frame.left < frame.right - middle.x
        ? frame.left - space - size.width
        : frame.right + space,
    top = wide
      ? middle.y - frame.top < frame.bottom - middle.y
        ? frame.top - space - size.height
        : frame.bottom + space
      : along(middle.y, frame.top, frame.bottom, size.height);
  const placed = (p: Point) => ({
    x: left + p.x * scale,
    y: top + p.y * scale,
  });
  const whole = {
    left,
    top,
    right: left + size.width,
    bottom: top + size.height,
  };
  return {
    panels: figure.panels.map(({ floor, from, to }, i) => {
      const a = placed({ x: to.left, y: to.top }),
        b = placed({ x: to.right, y: to.bottom });
      return {
        id: building.id + '/' + i,
        floor,
        from,
        to: { left: a.x, top: a.y, right: b.x, bottom: b.y },
      };
    }),
    whole,
    ties: [{ from, to: whole }],
    names: figure.names.map((n) => ({ ...n, at: placed(n.at) })),
  };
}

/**
 * Parts of a map that lie below the ground or inside of a building, next to the
 * map from the start. They go where the map and they are largest together.
 */
export function unfoldBeside(
  drawing: Drawing,
  projection: Projection,
): Layout | null {
  if (!drawing.beside) return null;
  const { rows, scale, tied } = drawing.beside,
    frame = spreadOf(drawing, projection),
    width = widthOf(frame),
    height = heightOf(frame),
    space = 0.02 * Math.max(width, height);
  const cut = rows.map((row) =>
    row.map((inset) => {
      const from = frameOfBox(inset.box, projection);
      return {
        ...inset,
        from,
        width: widthOf(from) * scale,
        height: heightOf(from) * scale,
      };
    }),
  );
  type Cell = (typeof cut)[number][number];
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0),
    at = (x: number) => projection.forward({ x, y: 0 }),
    // As on the maps of the wiki. Turned, what was a row becomes a column.
    lying = Math.abs(at(1).y - at(0).y) > 0.5,
    lines: Cell[][] = lying
      ? Array.from({ length: Math.max(...cut.map((r) => r.length)) }, (_, i) =>
          cut.flatMap((r) => r[i] ?? []),
        )
      : cut;
  const plans = [true, false].map((right) => {
    const rough = {
      width: Math.max(...lines.map((l) => sum(l.map((c) => c.width)))),
      height: sum(lines.map((l) => Math.max(...l.map((c) => c.height)))),
    };
    // Titles and gaps keep their size on the screen, whatever is in view.
    const title =
        0.042 *
        extent(
          width + (right ? rough.width : 0),
          height + (right ? 0 : rough.height),
        ),
      gap = title / 2,
      w =
        Math.max(
          ...lines.map(
            (l) => sum(l.map((c) => c.width)) + gap * (l.length - 1),
          ),
        ) +
        2 * gap,
      h = 1.3 * title + rough.height + title * (lines.length - 1) + gap;
    return {
      right,
      title,
      gap,
      w,
      h,
      size: right
        ? extent(width + space + w, Math.max(height, h))
        : extent(Math.max(width, w), height + space + h),
    };
  });
  const { right, title, gap, w, h } = plans.reduce((best, next) =>
    // On the maps of the wiki it is on the right, where that is not far smaller.
    next.size < 0.75 * best.size ? next : best,
  );
  // Close to the one place it shows, or in the middle beside the whole map.
  const froms = cut.flat().map((c) => c.from),
    near = tied && froms.length === 1 ? froms[0]! : frame;
  const left = right
      ? frame.right + space
      : along((near.left + near.right) / 2, frame.left, frame.right, w),
    top = right
      ? along((near.top + near.bottom) / 2, frame.top, frame.bottom, h)
      : frame.bottom + space;
  const panels: Panel[] = [],
    names: Name[] = [];
  let y = top + 1.3 * title;
  for (const line of lines) {
    let x = left + gap;
    for (const { floor, name, view, gaps, from, width, height } of line) {
      const id = 'beside/' + panels.length;
      panels.push({
        id,
        floor,
        view,
        from,
        gaps: gaps?.map((g) => frameOfBox(g, projection)),
        to: { left: x, top: y, right: x + width, bottom: y + height },
      });
      names.push({ text: floor + '　' + name, floor, at: { x, y } });
      x += width + gap;
    }
    y += Math.max(...line.map((c) => c.height)) + title;
  }
  return {
    panels,
    names,
    whole: { left, top, right: left + w, bottom: top + h },
    steady: true,
    // Floors above each other have the same place on the map.
    ties: !tied
      ? []
      : froms.some((f, i) => i > 0 && within(f, middleOf(froms[0]!)))
        ? [
            {
              from: around(froms),
              to: { left, top, right: left + w, bottom: top + h },
            },
          ]
        : panels.map(({ from, to }) => ({ from, to })),
  };
}

/** The plane of the map together with the panels on it. */
export function boardOf(projection: Projection, layout: Layout | null) {
  const panels = new Map(layout?.panels.map((p) => [p.id, p]));
  return {
    forward(p: Placed): Point {
      const at = projection.forward(p),
        panel = p.panel && panels.get(p.panel);
      if (!panel) return at;
      const { from, to } = panel,
        scale = widthOf(to) / widthOf(from);
      return {
        x: to.left + (at.x - from.left) * scale,
        y: to.top + (at.y - from.top) * scale,
      };
    },
    /** The place, and its floor where the panel tells it. */
    inverse(p: Point): (Point & { floor?: string }) | null {
      for (const panel of panels.values()) {
        const { floor, from, to } = panel;
        if (!within(to, p)) continue;
        const scale = widthOf(from) / widthOf(to);
        const on = {
          x: from.left + (p.x - to.left) * scale,
          y: from.top + (p.y - to.top) * scale,
        };
        // What is put into a gap would be on the map, but not here.
        const at = isOn(panel, on) ? projection.inverse(on) : null;
        return at && { ...at, floor };
      }
      if (layout?.home && !within(layout.home, p)) return null;
      // Between the panels of a building there is nothing either.
      if (layout && !layout.home && within(layout.whole, p)) return null;
      const at = projection.inverse(p);
      return at && layout?.ground ? { ...at, floor: layout.ground } : at;
    },
    covers: (p: Placed) => projection.covers(p),
  };
}
export type Board = ReturnType<typeof boardOf>;
