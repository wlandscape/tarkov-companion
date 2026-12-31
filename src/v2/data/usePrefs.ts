import { useCallback, useState } from 'react';
import { z } from 'zod';
import { floors, type Mode } from '../../types/raid';
import { localKey } from './store';

const adjustment = z.object({
  x: z.number(),
  y: z.number(),
  percent: z.number(),
  degrees: z.number(),
});
export const layerNames = {
  exit: 'PMC の脱出地点',
  scav: 'Scav の脱出地点',
  transit: '別マップへの移動地点',
  lock: '鍵のかかった扉',
  boss: 'ボスの出現候補',
  hazard: '地雷と狙撃の危険地帯',
  pin: 'ピン',
  friend: '仲間の位置とタスク',
  place: '地名',
} as const;
export type LayerName = keyof typeof layerNames;

const player = z.object({
  level: z.number().int().min(1).max(79),
  faction: z.enum(['', 'BEAR', 'USEC']),
  ll: z.record(z.string(), z.number().int().min(1).max(4)),
  rep: z.record(z.string(), z.number()),
});
const schema = z.object({
  mapId: z.string(),
  /** Empty means every floor. */
  floor: z.string(),
  hidden: z.array(z.string()),
  adjustments: z.record(z.string(), adjustment),
  customMaps: z.array(z.string()),
  brightness: z.number().min(40).max(180),
  contrast: z.number().min(40).max(180),
  player,
  /** False until the player has entered level and loyalty once. */
  known: z.boolean(),
  /** Checklist names written by hand, to tell them from generated ones. */
  typed: z.array(z.string()).max(500),
  room: z.object({ id: z.string(), name: z.string() }).nullable(),
});
export type Prefs = z.infer<typeof schema>;
export const defaultPrefs: Prefs = {
  mapId: '',
  floor: '',
  hidden: ['scav', 'lock', 'boss', 'hazard'],
  adjustments: {},
  customMaps: [],
  brightness: 100,
  contrast: 100,
  player: { level: 1, faction: '', ll: {}, rep: {} },
  known: false,
  typed: [],
  room: null,
};

function read(key: string, old: string): Prefs {
  const parse = (raw: string | null) => {
    try {
      return JSON.parse(raw ?? '') as unknown;
    } catch {
      return undefined;
    }
  };
  const own = schema.safeParse(parse(localStorage.getItem(key)));
  if (own.success) return own.data;
  // Take over only the picture settings of the current site.
  const before = schema
    .pick({
      mapId: true,
      adjustments: true,
      customMaps: true,
      brightness: true,
      contrast: true,
    })
    .safeParse(parse(localStorage.getItem(old)));
  return { ...defaultPrefs, ...(before.success ? before.data : {}) };
}
export function usePrefs(mode: Mode, owner?: string) {
  const key = localKey('prefs', mode, owner);
  const [prefs, set] = useState(() =>
    read(key, 'companion.prefs.' + (owner ?? 'local') + '.' + mode),
  );
  const change = useCallback(
    (part: Partial<Prefs> | ((now: Prefs) => Partial<Prefs>)) =>
      set((now) => {
        const next = {
          ...now,
          ...(typeof part === 'function' ? part(now) : part),
        };
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // The settings stay in memory for this visit.
        }
        return next;
      }),
    [key],
  );
  return { prefs, change };
}
export const isFloor = (f: string) => floors.includes(f);
