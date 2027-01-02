import { useMemo } from 'react';
import { useApp } from '../context';
import { nearTasks, wayOf, type Near } from '../logic/near';
import { turned } from '../map/projection';
import { useStart } from './choice';

/** Tasks around the place where the raid began, and in which direction. */
export function useNear(): (Near & { way: string })[] {
  const { map, plan, catalog, planned, verdicts } = useApp();
  const start = useStart();
  return useMemo(() => {
    if (!map || !start) return [];
    // North is up there, however the map is turned on the screen.
    const north = turned(map.turn),
      from = north.forward(start);
    return nearTasks(catalog.tasks, map.id, plan, start, planned, verdicts).map(
      (n) => {
        const to = north.forward(n.spot),
          angle = Math.atan2(to.x - from.x, from.y - to.y);
        return { ...n, way: wayOf((angle * 180) / Math.PI) };
      },
    );
  }, [map, start, plan, catalog, planned, verdicts]);
}
