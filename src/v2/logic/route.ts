import type { Point } from '../../types/domain';
import type { Route } from '../../types/raid';
import { countOf, type Patch } from './progress';
import { spotsOn, type TaskSpot } from './plan';
import type { Book } from '../../types/raid';
import type { Exit, Spot, Task } from '../types';

export const stop = (
  s: Pick<Spot, 'x' | 'y' | 'floor' | 'altitude'>,
  mapId: string,
  name: string,
): Route['points'][number] => ({
  x: s.x,
  y: s.y,
  altitude: s.altitude,
  floor: s.floor || '1F',
  mapId,
  name: name.trim().slice(0, 100) || '経由地',
  reached: false,
});

export const putRoute =
  (route: Route): Patch =>
  (book) => ({
    ...book,
    routes: book.routes.some((r) => r.id === route.id)
      ? book.routes.map((r) => (r.id === route.id ? route : r))
      : [...book.routes, route],
  });
/** The lowest number that no other one has, also after some were deleted. */
export function freeName(name: string, others: { name: string }[]) {
  let n = 1;
  while (others.some((o) => o.name === name + ' ' + n)) n++;
  return name + ' ' + n;
}
/** A place without a task, at one or at each of some spots. */
export interface Visit {
  title: string;
  spots: Spot[];
  any?: boolean;
}

/** Turns stretches around while that makes the way from start to exit shorter. */
export function untangle<T extends Point>(
  stops: T[],
  from: Point,
  exit?: Point,
): T[] {
  const way = [...stops];
  const far = (a: Point | undefined, b: Point | undefined) =>
    a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  for (let gained = true; gained;) {
    gained = false;
    for (let i = 0; i < way.length - 1; i++)
      for (let j = i + 1; j < way.length; j++) {
        const before = i ? way[i - 1] : from,
          after = way[j + 1] ?? exit;
        const gain =
          far(before, way[i]) +
          far(way[j], after) -
          far(before, way[j]) -
          far(way[i], after);
        if (gain < 0.01) continue;
        way.splice(i, j - i + 1, ...way.slice(i, j + 1).reverse());
        gained = true;
      }
  }
  return way;
}

/**
 * Orders the spots of the given tasks and places by straight-line distance,
 * beginning where the raid began. A goal with several alternative places only
 * takes as many as it still needs.
 */
export function suggestStops(
  tasks: { task: Task; book: Book; owner?: string; code?: string }[],
  mapId: string,
  from: Point,
  exit: Exit | undefined,
  visits: Visit[] = [],
) {
  const pool: { spots: (Spot & { name: string })[]; left: number }[] =
    visits.map(({ title, spots, any }) => ({
      spots: spots.map((s) => ({ ...s, name: title })),
      left: any ? 1 : spots.length,
    }));
  for (const { task, book, owner, code } of tasks) {
    const groups = new Map<string, TaskSpot[]>();
    for (const s of spotsOn(task, mapId, book)) {
      const key = s.goal?.id ?? '';
      groups.set(key, [...(groups.get(key) ?? []), s]);
    }
    for (const spots of groups.values()) {
      const goal = spots[0]!.goal;
      pool.push({
        spots: spots.map((s) => ({
          ...s,
          name:
            (owner ? owner + ': ' : '') +
            (code ? code + s.letter + ' ' : '') +
            s.task.name +
            (s.goal ? ': ' + s.goal.text : ''),
        })),
        left: goal
          ? Math.min(
              spots.length,
              Math.max(1, goal.count - countOf(book, task, goal)),
            )
          : spots.length,
      });
    }
  }
  const all = pool.flatMap((p) => p.spots);
  if (!all.length) return [];
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  let last = from;
  const out: Route['points'] = [];
  while (pool.length && out.length < 299) {
    let best = { group: pool[0]!, spot: pool[0]!.spots[0]! };
    for (const group of pool)
      for (const spot of group.spots)
        if (distance(last, spot) < distance(last, best.spot))
          best = { group, spot };
    const { group, spot } = best;
    out.push(stop(spot, mapId, spot.name));
    last = spot;
    group.spots = group.spots.filter((s) => s !== spot);
    if (!--group.left || !group.spots.length)
      pool.splice(pool.indexOf(group), 1);
  }
  // Goals at the same place become one stop.
  const merged: Route['points'] = [];
  for (const p of untangle(out, from, exit)) {
    const near = merged.at(-1);
    if (near && distance(near, p) < 6) {
      if (!near.name.includes(p.name))
        near.name = (near.name + '、' + p.name).slice(0, 100);
    } else merged.push(p);
  }
  if (exit) merged.push(stop(exit, mapId, '脱出 ' + exit.title));
  return merged;
}
