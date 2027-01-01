import { useMemo } from 'react';
import { floors as levels } from '../../types/raid';
import { useApp } from '../context';
import { drawings } from '../map/drawings';
import { sheetView, usePicture } from '../map/image';
import { floorsOf } from '../map/levels';

/** The chosen floor of the open map. The map and the lists share it. */
export function useFloor() {
  const { map, plan: book, prefs, state, pictures, setPrefs } = useApp();
  const custom = map ? prefs.customMaps.includes(map.id) : false;
  const view = useMemo(
    () => map && !custom && sheetView(map, pictures.images, '1F'),
    [map, custom, pictures.images],
  );
  // Sheets with one drawing per floor cannot show all floors at once.
  const separate = useMemo(() => {
    const own = view ? Object.keys(view.sheet.sections ?? {}) : [];
    return own.length > 1 ? own : null;
  }, [view]);
  const floor = !separate
    ? prefs.floor
    : separate.includes(prefs.floor)
      ? prefs.floor
      : '1F';
  const picture = usePicture(map, floor || '1F', pictures.busy ? 0 : 1),
    own = !!(view || picture);
  const floors = useMemo(() => {
    if (!map) return [];
    if (separate) return separate;
    const used = [
      ...map.exits,
      ...book.pins,
      ...book.manual,
      ...book.routes.flatMap((r) => r.points),
      ...state.friends.flatMap((m) => m.book.pins),
    ].flatMap((p) => (p.mapId === map.id && p.floor ? [p.floor] : []));
    const known = new Set([
      '1F',
      ...floorsOf(map.key),
      ...(own ? [] : Object.keys(drawings[map.key]?.floors ?? {})),
      ...used,
      // The last pin on it can have been deleted while it was shown.
      ...(floor ? [floor] : []),
    ]);
    return levels.filter((f) => known.has(f));
  }, [map, own, separate, book, state.friends, floor]);
  return {
    custom,
    floor,
    floors,
    /** Floors of a picture that has one drawing for each. */
    separate,
    choose: (floor: string) => setPrefs({ floor }),
  };
}
