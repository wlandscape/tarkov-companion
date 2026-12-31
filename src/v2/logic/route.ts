import type { Point } from '../../types/domain';
import type { Route } from '../../types/raid';
import { countOf } from './progress';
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

/**
 * Orders the spots of the given tasks by straight-line distance. A goal with
 * several alternative places only takes as many as it still needs.
 */
export function suggestStops(
  tasks: { task: Task; book: Book; owner?: string; code?: string }[],
  mapId: string,
  from: Point | null,
  exit: Exit | undefined,
) {
  const pool: {
    spots: TaskSpot[];
    left: number;
    owner?: string;
    code?: string;
  }[] = [];
  for (const { task, book, owner, code } of tasks) {
    const groups = new Map<string, TaskSpot[]>();
    for (const s of spotsOn(task, mapId, book)) {
      const key = s.goal?.id ?? '';
      groups.set(key, [...(groups.get(key) ?? []), s]);
    }
    for (const spots of groups.values()) {
      const goal = spots[0]!.goal;
      pool.push({
        spots,
        owner,
        code,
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
  // Without a known position, begin at the far side from the exit.
  let last: Point =
    from ??
    (exit
      ? all.reduce((a, b) => (distance(b, exit) > distance(a, exit) ? b : a))
      : all[0]!);
  const out: Route['points'] = [];
  while (pool.length && out.length < 299) {
    let best = { group: pool[0]!, spot: pool[0]!.spots[0]! };
    for (const group of pool)
      for (const spot of group.spots)
        if (distance(last, spot) < distance(last, best.spot))
          best = { group, spot };
    const { group, spot } = best;
    out.push(
      stop(
        spot,
        mapId,
        (group.owner ? group.owner + ': ' : '') +
          (group.code ? group.code + spot.letter + ' ' : '') +
          spot.task.name +
          (spot.goal ? ': ' + spot.goal.text : ''),
      ),
    );
    last = spot;
    group.spots = group.spots.filter((s) => s !== spot);
    if (!--group.left || !group.spots.length)
      pool.splice(pool.indexOf(group), 1);
  }
  // Goals at the same place become one stop.
  const merged: Route['points'] = [];
  for (const p of out) {
    const near = merged.at(-1);
    if (near && distance(near, p) < 6) {
      if (!near.name.includes(p.name))
        near.name = (near.name + '、' + p.name).slice(0, 100);
    } else merged.push(p);
  }
  if (exit) merged.push(stop(exit, mapId, '脱出 ' + exit.title));
  return merged;
}
