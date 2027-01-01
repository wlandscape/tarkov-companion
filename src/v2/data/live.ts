import { useEffect, useState } from 'react';
import { z } from 'zod';
import type { Mode } from '../../types/raid';

/** Things that change within hours. They are fetched only by the screen that
 *  shows them, are never saved, and everything works without them. */
interface Source<T> {
  path: string;
  /** How long an answer is used, in minutes. */
  lasts: number;
  read: (data: unknown) => T;
}
const answers = new Map<string, { at: number; value: Promise<unknown> }>();
/** For tests, which each begin with a new page. */
export const forget = () => answers.clear();

function load<T>({ path, lasts, read }: Source<T>): Promise<T> {
  const known = answers.get(path),
    at = Date.now();
  if (known && at - known.at < lasts * 60000) return known.value as Promise<T>;
  const value = fetch('https://json.tarkov.dev/' + path, {
    signal: AbortSignal.timeout(30000),
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-cache',
  }).then(async (res) => {
    if (!res.ok) throw Error('HTTP ' + res.status);
    return read(z.object({ data: z.unknown() }).parse(await res.json()).data);
  });
  answers.set(path, { at, value });
  // A failure is tried again the next time somebody asks.
  value.catch(() => {
    if (answers.get(path)?.value === value) answers.delete(path);
  });
  return value;
}

export type Live<T> = { value?: T; failed: boolean };
/** Without a source nothing is fetched. */
function useLive<T>(source: Source<T> | null): Live<T> {
  const [got, set] = useState<Live<T> & { path: string }>({
    path: '',
    failed: false,
  });
  const path = source?.path ?? '';
  useEffect(() => {
    if (!source) return;
    let active = true;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      load(source).then(
        (value) => active && set({ path, value, failed: false }),
        () =>
          active &&
          set((old) =>
            old.path === path && old.value ? old : { path, failed: true },
          ),
      );
    };
    ask();
    const timer = window.setInterval(ask, source.lasts * 60000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
    // The path says everything about a source.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return got.path === path ? got : { failed: false };
}

const price = z.object({
  avg24hPrice: z.number().nullish(),
  lastLowPrice: z.number().nullish(),
});
/** Roubles on the flea market by item id, as an average of the last day. */
export const readPrices = (data: unknown) =>
  new Map(
    Object.entries(
      z
        .object({
          prices: z.record(z.string(), z.object({ RUB: price.nullish() })),
        })
        .parse(data).prices,
    ).flatMap(([id, { RUB }]) => {
      const roubles = RUB?.avg24hPrice || RUB?.lastLowPrice;
      return roubles ? [[id, roubles] as const] : [];
    }),
  );
export const usePrices = (mode: Mode) =>
  useLive({ path: mode + '/prices', lasts: 30, read: readPrices });

/** Where players have met the three bosses who move between maps. */
export const readGoons = (data: unknown) =>
  z
    .object({
      goonReports: z.array(
        z.object({ map: z.string(), timestamp: z.coerce.number() }),
      ),
    })
    .parse(data)
    .goonReports.sort((a, b) => b.timestamp - a.timestamp);
export const useGoons = (mode: Mode) =>
  useLive({ path: mode + '/maps', lasts: 30, read: readGoons });

export const readRestocks = (data: unknown) =>
  new Map(
    Object.values(
      z
        .record(
          z.string(),
          z.object({
            id: z.string(),
            resetTime: z.string().nullish(),
            levels: z.array(z.unknown()).default([]),
          }),
        )
        .parse(data),
    ).flatMap((t) => {
      const at = Date.parse(t.resetTime ?? '');
      // The others, such as the driver of the BTR, have no goods for sale.
      return at && t.levels.length > 1 ? [[t.id, at] as const] : [];
    }),
  );
export const useRestocks = (mode: Mode, open: boolean) =>
  useLive(
    open ? { path: mode + '/traders', lasts: 10, read: readRestocks } : null,
  );

const services: Record<string, string> = {
  Global: 'ゲーム全体',
  Authentication: 'ログイン',
  Launcher: 'ランチャー',
  'Group lobby': 'グループ',
  Trading: '取引',
  Matchmaking: 'マッチング',
  'Friends and msg': 'フレンドとメッセージ',
  'Inventory operations': '所持品の操作',
};
/** Parts of the game's servers that are in trouble, by their names. */
export const readTrouble = (data: unknown) => [
  ...new Set(
    z
      .object({
        currentStatuses: z.array(
          z.object({ name: z.string(), status: z.number() }),
        ),
      })
      .parse(data)
      // Website and forum do not matter to a raid.
      .currentStatuses.filter((s) => s.status > 0 && services[s.name])
      .map((s) => services[s.name]!),
  ),
];
export const useTrouble = () =>
  useLive({ path: 'status', lasts: 10, read: readTrouble });
