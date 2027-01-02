import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { cache } from '../../repositories/cache';
import { withFloors } from '../map/levels';
import type { Mode } from '../../types/raid';
import { emptyCatalog, type Catalog } from '../types';
import { normalize, resources } from './normalize';

// Kept apart from the cache of the current site, which has another shape.
const cacheKey = (mode: Mode) => 'app2/1/' + mode;
const saved = z.looseObject({
  version: z.literal([1, 2, 3, 4, 5, 6, 7]),
  updated: z.number(),
  maps: z.array(z.looseObject({ id: z.string() })).min(1),
  tasks: z.array(z.looseObject({ id: z.string() })).min(1),
  traders: z.array(z.looseObject({ id: z.string() })),
});

export async function download(mode: Mode, step: (done: number) => void) {
  const signal = AbortSignal.timeout(60000);
  let done = 0;
  const parts = await Promise.all(
    resources.map(async (name) => {
      const res = await fetch('https://json.tarkov.dev/' + mode + '/' + name, {
        signal,
        credentials: 'omit',
        // The server allows copies for eight days. Who asks for new data gets it,
        // and only an answer without a body when nothing has changed.
        cache: 'no-cache',
        redirect: 'error',
      });
      if (!res.ok) {
        // Only adds the English names of a few exits.
        if (name === 'maps_en') return [name, {}] as const;
        throw Error('HTTP ' + res.status);
      }
      const body = z.object({ data: z.unknown() }).parse(await res.json());
      step(++done);
      return [name, body.data] as const;
    }),
  );
  return normalize(Object.fromEntries(parts));
}

export interface CatalogState {
  catalog: Catalog;
  /** "open" reads the device cache, "load" downloads, "idle" is at rest. */
  phase: 'open' | 'load' | 'idle';
  done: number;
  total: number;
  error: string;
  refresh: () => Promise<boolean>;
}

/** Downloads when the device has no data, or data from an older version of
 *  this site, which stays in use until then. Other updates are manual. */
export function useCatalog(mode: Mode): CatalogState {
  const [catalog, set] = useState<Catalog>(emptyCatalog),
    [phase, move] = useState<CatalogState['phase']>('open'),
    [done, step] = useState(0),
    [error, fail] = useState('');
  const running = useRef(false);

  const refresh = useCallback(async () => {
    if (running.current) return false;
    running.current = true;
    move('load');
    step(0);
    fail('');
    try {
      const next = await download(mode, step);
      set(withFloors(next));
      try {
        await cache(cacheKey(mode), next);
      } catch {
        fail(
          'ゲームデータをブラウザに保存できませんでした。次回も取得し直します。',
        );
      }
      return true;
    } catch {
      fail(
        'ゲームデータを取得できませんでした。通信状況を確認してから、もう一度お試しください。',
      );
      return false;
    } finally {
      running.current = false;
      move('idle');
    }
  }, [mode]);

  useEffect(() => {
    let active = true;
    void cache<unknown>(cacheKey(mode))
      .catch(() => undefined)
      .then((found) => {
        if (!active) return;
        if (saved.safeParse(found).success) {
          const old = found as Catalog;
          set(withFloors(old));
          if (old.version < emptyCatalog.version) void refresh();
          else move('idle');
        } else void refresh();
      });
    return () => {
      active = false;
    };
  }, [mode, refresh]);

  return { catalog, phase, done, total: resources.length, error, refresh };
}
