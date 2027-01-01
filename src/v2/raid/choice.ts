import { useCallback } from 'react';
import { useApp } from '../context';
import { areaAt } from '../data/starts';
import type { Exit, MapInfo } from '../types';

/** An exit by its name, as the data has no id. Some exits of Scavs carry the
 *  name of an exit for PMCs, who come first. */
export function exitOf(map: MapInfo, title: string) {
  const same = map.exits.filter((e) => e.title === title);
  return same.find((e) => e.faction !== 'scav') ?? same[0];
}
/** The exit chosen for this map. */
export function useExit() {
  const { map, book, exitOn } = useApp();
  const title = map && exitOn(book, map.id);
  return title ? exitOf(map, title) : undefined;
}

/** Where the raid began, once the player has marked it on this map. */
export function useStart() {
  const { map, prefs } = useApp();
  return map && prefs.start?.mapId === map.id ? prefs.start : null;
}

/** Tells whether an exit is closed to a raid that began at the marked point. */
export function useShut() {
  const { map } = useApp();
  const start = useStart();
  const area = map && start ? areaAt(map.key, start) : undefined;
  return useCallback(
    (e: Exit) => !!area && !!e.from && !e.from.includes(area),
    [area],
  );
}
