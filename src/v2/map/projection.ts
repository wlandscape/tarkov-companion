import type { Point } from '../../types/domain';
import { size } from '../../features/map/world';

/** Converts stored grid coordinates to the plane that is drawn on screen. */
export interface Projection {
  width: number;
  height: number;
  forward(p: Point): Point;
  inverse(p: Point): Point | null;
  covers(p: Point): boolean;
}

/** The coordinate grid turned to match the usual north-up maps. */
export function turned(degrees: number): Projection {
  const angle = (degrees * Math.PI) / 180,
    cos = Math.cos(angle),
    sin = Math.sin(angle),
    half = size / 2;
  return {
    width: size,
    height: size,
    forward(p) {
      const x = p.x - half,
        y = p.y - half;
      return { x: half + x * cos + y * sin, y: half - x * sin + y * cos };
    },
    inverse(p) {
      const x = p.x - half,
        y = p.y - half;
      const q = { x: half + x * cos - y * sin, y: half + x * sin + y * cos };
      return q.x >= 0 && q.y >= 0 && q.x <= size && q.y <= size ? q : null;
    },
    covers: () => true,
  };
}

const turns = new WeakMap<Projection, Projection[]>();
/** The same plane after quarter turns to the right. Stable per input, because
 *  a new projection rebuilds the whole map. */
export function spun(base: Projection, quarters: number): Projection {
  if (!quarters) return base;
  const known = turns.get(base) ?? [];
  turns.set(base, known);
  const { width: w, height: h } = base;
  const there = ({ x, y }: Point): Point =>
      quarters === 1
        ? { x: h - y, y: x }
        : quarters === 2
          ? { x: w - x, y: h - y }
          : { x: y, y: w - x },
    back = ({ x, y }: Point): Point =>
      quarters === 1
        ? { x: y, y: h - x }
        : quarters === 2
          ? { x: w - x, y: h - y }
          : { x: w - y, y: x };
  return (known[quarters] ??= {
    width: quarters === 2 ? w : h,
    height: quarters === 2 ? h : w,
    forward: (p) => there(base.forward(p)),
    inverse: (p) => base.inverse(back(p)),
    covers: (p) => base.covers(p),
  });
}

/**
 * Where north is on the screen, in degrees to the right of straight up. The
 * game data says for each map by how much its axes differ from north.
 */
export function northAt(
  projection: Projection,
  map: { turn: number },
  near: Point,
) {
  const up = turned(map.turn),
    middle = { x: size / 2, y: size / 2 },
    step = up.inverse({ x: middle.x, y: middle.y - 50 })!;
  const a = projection.forward(near),
    b = projection.forward({
      x: near.x + step.x - middle.x,
      y: near.y + step.y - middle.y,
    });
  const angle = (Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI;
  return (Math.round(angle) + 360) % 360;
}

/** Bounds that ignore a few stray points far from the playable area. */
export function frameOf(points: Point[]) {
  if (!points.length) return null;
  const cut = (values: number[]) => {
    const sorted = values.sort((a, b) => a - b),
      skip = Math.floor(sorted.length * 0.01);
    return [sorted[skip]!, sorted[sorted.length - 1 - skip]!] as const;
  };
  const [left, right] = cut(points.map((p) => p.x)),
    [top, bottom] = cut(points.map((p) => p.y));
  return { left, right, top, bottom };
}
