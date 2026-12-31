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
  task: '追加したタスク',
  active: '受注中のタスク',
  rest: 'ほかのタスク',
  route: 'ルート',
  me: '現在地',
  exit: 'PMCの脱出地点',
  scav: 'Scavの脱出地点',
  transit: '別マップへの移動',
  stash: '隠しスタッシュ',
  lock: '施錠された扉',
  boss: 'ボスの出現地点',
  hazard: '地雷・狙撃の範囲',
  pin: 'ピン',
  friend: '仲間の位置・タスク',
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
  /** The plan is folded away on a wide screen. Added after the first release. */
  folded: z.boolean().default(false),
  /** Whether the list of map layers stays open on a wide screen. */
  layers: z.boolean().default(true),
  /** Tasks that are neither chosen nor held. Undefined: while there are none. */
  rest: z.boolean().optional(),
  /** Names beside every mark, and the size of the marks in percent. */
  labels: z.boolean().default(false),
  size: z.number().min(70).max(170).default(100),
  /** Judges which tasks can be taken. Undefined: once something is entered. */
  judge: z.boolean().optional(),
  /** Tasks of teammates and their goals that are done. Not own progress. */
  guests: z.record(z.string(), z.array(z.string())).default({}),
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
  folded: false,
  layers: true,
  labels: false,
  size: 100,
  guests: {},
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
/** Level 1 without any loyalty is what a player has who entered nothing. */
export const judging = ({ judge, player: p }: Prefs) =>
  judge ??
  (p.level > 1 ||
    p.faction !== '' ||
    Object.keys(p.ll).length + Object.keys(p.rep).length > 0);
export const isFloor = (f: string) => floors.includes(f);
