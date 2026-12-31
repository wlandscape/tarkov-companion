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
