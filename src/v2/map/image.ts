import { useEffect, useState } from 'react';
import { calibrate, findSheet } from '../../features/map/atlas';
import type { Adjustment } from '../../features/map/preferences';
import { cache } from '../../repositories/cache';
import type { MapInfo } from '../types';
import { turned, type Projection } from './projection';

/** Same storage key as the current site, so personal images are shared. */
export const pictureKey = (map: { id: string }, floor: string) =>
  'image/' + map.id + '/' + floor;

/** A personal picture for one floor, or null when there is none. */
export function usePicture(
  map: MapInfo | undefined,
  floor: string,
  seen: number,
) {
  const key = map ? pictureKey(map, floor) : '';
  const [found, set] = useState<{ key: string; blob: Blob | null }>({
    key: '',
    blob: null,
  });
  useEffect(() => {
    if (!key) return;
    let active = true;
    void cache<Blob>(key)
      .catch(() => undefined)
      .then((blob) => {
        if (active) set({ key, blob: blob instanceof Blob ? blob : null });
      });
    return () => {
      active = false;
    };
  }, [key, seen]);
  return found.key === key ? found.blob : null;
}

const directions = new Map<number, Projection>();
/** Stable per angle, because a new projection rebuilds the whole map. */
export function northUp(turn: number) {
  const known = directions.get(turn) ?? turned(turn);
  directions.set(turn, known);
  return known;
}
export function sheetView(
  map: MapInfo,
  images: Record<string, Blob>,
  floor: string,
  adjustment?: Adjustment,
) {
  const sheet = findSheet(map, images);
  if (!sheet) return null;
  const view = calibrate(sheet, floor, adjustment);
  return {
    sheet,
    image: images[sheet.key] ?? view.src,
    start: view.initial,
    view,
    projection: {
      width: view.width,
      height: view.height,
      forward: (p) => view.forward(p),
      inverse: (p) => view.inverse(p),
      covers: (p) => view.covers(p),
    } satisfies Projection,
  };
}
