import { useMemo } from 'react';
import { useApp } from '../context';
import { nearestTask, wayOf, type Near } from '../logic/near';
import { progressOf } from '../logic/progress';
import { turned } from '../map/projection';
import { useStart } from './choice';

/**
 * The closest of the own tasks to the place where the raid began, and in which
 * direction. These are the ones in the raid, or the accepted ones as long as
 * those lead nowhere on this map. Tasks that only teammates need do not count.
 */
export function useNear(): (Near & { way: string }) | undefined {
  const { map, plan, book, catalog, prefs } = useApp();
  const start = useStart();
  return useMemo(() => {
    if (!map || !start) return;
    // A finished task that was added to help somebody.
    const helped = prefs.team.find((m) => !m.name)?.plans[map.id]?.tasks;
    const nearest = (wanted: (id: string) => boolean | undefined) =>
      nearestTask(
        catalog.tasks.filter((t) => wanted(t.id)),
        map.id,
        plan,
        start,
      );
    const near =
      nearest((id) => progressOf(book, id).chosen || helped?.includes(id)) ??
      nearest((id) => progressOf(book, id).status === 'active');
    if (!near) return;
    // North is up there, however the map is turned on the screen.
    const north = turned(map.turn),
      from = north.forward(start),
      to = north.forward(near.spot),
      angle = Math.atan2(to.x - from.x, from.y - to.y);
    return { ...near, way: wayOf((angle * 180) / Math.PI) };
  }, [map, start, plan, book, catalog, prefs.team]);
}
