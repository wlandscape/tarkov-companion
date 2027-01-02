import { useState, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { floors, type Mode } from '../../types/raid';
import { mapIdOf } from './factory';
import { factoryNight } from './fixes';
import { Saved } from './saved';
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
  exit: 'PMCの脱出地点',
  scav: 'Scavの脱出地点',
  transit: '別マップへの移動',
  lever: 'インタラクト',
  gate: '地下の出入口',
  loot: '漁る場所',
  stash: '隠しスタッシュ',
  keyOwn: '持っている鍵',
  keyTask: 'タスクに必要な鍵',
  keyRare: 'レアな鍵',
  keyGood: 'うまい鍵',
  keyLow: '優先度が低い鍵',
  keyRest: '持っていない鍵',
  sure: '確定で湧く敵',
  boss: '確率で湧くボス',
  hazard: '危険地帯',
  closed: '通れない場所',
  route: 'ルート',
  me: '現在地',
  pin: 'ピン',
  friend: '仲間の位置・タスク',
  landmark: '目立つ建物・残骸',
  place: '地名',
} as const;
export type LayerName = keyof typeof layerNames;
/** What can be chosen for a raid one by one. */
export type Kind = 'exit' | 'loot' | 'stash' | 'key' | 'foe';
export const layerGroups: [string, LayerName[]][] = [
  ['タスク', ['task', 'active', 'rest']],
  ['脱出と移動', ['exit', 'scav', 'transit', 'lever', 'gate']],
  ['探索', ['loot', 'stash']],
  ['鍵', ['keyOwn', 'keyTask', 'keyRest', 'keyRare', 'keyGood', 'keyLow']],
  ['敵と危険', ['sure', 'boss', 'hazard', 'closed']],
  ['目印', ['route', 'me', 'pin', 'friend', 'landmark', 'place']],
];

const player = z.object({
  level: z.number().int().min(1).max(79),
  faction: z.enum(['', 'BEAR', 'USEC']),
  ll: z.record(z.string(), z.number().int().min(1).max(4)),
  rep: z.record(z.string(), z.number()),
});
/** Anything unknown falls back on its own, so no other setting is lost. */
const text = z.string().catch('').default('');
const flag = z.boolean().catch(false).default(false);
const view = z.object({
  /** Tab beside the map, and the topic in the one about the map. */
  tab: text,
  topic: text,
  /** Whose tasks are shown, and which route. */
  person: text,
  route: text,
  /** The tasks beside the map. */
  trader: text,
  state: text,
  kappa: flag,
  /** The screen with all tasks. */
  tasks: z
    .object({
      view: text,
      trader: text,
      map: text,
      kind: text,
      kappa: flag,
      /** Only what is still missing for Kappa. */
      missing: flag,
    })
    .prefault({}),
  /** What the others in the room have done. */
  crew: z.object({ view: text, trader: text, map: text }).prefault({}),
  /** The list of keys. */
  keys: z
    .object({
      /** A map, "all", or empty for the open one. */
      map: text,
      kind: text,
      order: text,
      own: flag,
    })
    .prefault({}),
});
export type View = z.infer<typeof view>;
const firstView = view.parse({});
const finish = z.object({
  /** Everything in reach is finished but for some, or only some are. */
  all: z.boolean(),
  trader: text,
  /** Null: the tasks that are held. */
  left: z.array(z.string()).nullable(),
  extra: z.array(z.string()),
});
const firstFinish: z.infer<typeof finish> = {
  all: true,
  trader: '',
  left: null,
  extra: [],
};
const schema = z.object({
  mapId: z.string(),
  /** Empty means every floor. */
  floor: z.string(),
  hidden: z.array(z.string()),
  /** Which set of layers the list above knows about. */
  layered: z.number().default(1),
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
  /** Whether the bar with the needed things is unfolded. */
  needs: z.boolean().default(true),
  /** Whether the list of map layers stays open on a wide screen. */
  layers: z.boolean().default(true),
  /** Tasks that are neither chosen nor held. Undefined: what a filter found. */
  rest: z.boolean().optional(),
  /** Names beside every mark, and the size of the marks in percent. */
  labels: z.boolean().default(false),
  size: z.number().min(70).max(170).default(100),
  /** In a room, the others see the own position as soon as it is set. */
  beacon: z.boolean().default(true),
  /** Small maps with floors above each other show them side by side. */
  sheets: z.boolean().default(true),
  /** Quarter turns to the right, by map. */
  turns: z.record(z.string(), z.number().int().min(0).max(3)).default({}),
  /** Places, keys and enemies that were put into the raid, by map. */
  spots: z.record(z.string(), z.array(z.string())).default({}),
  /** Exits chosen for other maps than the one that the records name. */
  exits: z.record(z.string(), z.string()).default({}),
  /** Item ids of the keys that the player has. */
  keys: z.array(z.string()).default([]),
  /** The ones of `spots` that are done in the running raid. */
  seen: z.array(z.string()).default([]),
  /** By kind: whether the map leaves out what was not chosen. Where nothing is
   *  said, it does so for exits, and for the others in a raid. */
  only: z.record(z.string(), z.boolean()).default({}),
  /** Kinds of which not even the chosen ones are on the map. */
  muted: z.array(z.string()).default([]),
  /** The two settings that did this before, read once. */
  alone: z.boolean().optional(),
  otherExits: z.boolean().optional(),
  /** Which of the two times in the game the raid is played at. Null: the one
   *  with more daylight. */
  side: z
    .union([z.literal(0), z.literal(1)])
    .nullable()
    .default(null),
  /** Whether it is the night version of Factory. */
  night: z.boolean().default(false),
  /** Where the running raid began, as the player marked it on the map. */
  start: z
    .object({
      mapId: z.string(),
      x: z.number(),
      y: z.number(),
      floor: z.string(),
      /** When it was marked. Added after the first release. */
      at: z.number().optional(),
    })
    .nullable()
    .default(null),
  /** What was counted when the running raid began, to go back to it. */
  before: z
    .object({
      counts: z.record(z.string(), z.record(z.string(), z.number())),
      guests: z.record(z.string(), z.array(z.string())),
      only: z.record(z.string(), z.boolean()).default({}),
    })
    .nullable()
    .default(null),
  /** Judges which tasks can be taken. Undefined: once something is entered. */
  judge: z.boolean().optional(),
  /** Plans of up to three teammates, by map. They come from shared links. */
  team: z
    .array(
      z.object({
        name: z.string(),
        plans: z.record(
          z.string(),
          z.object({ tasks: z.array(z.string()), at: z.number() }),
        ),
      }),
    )
    .default([]),
  /** Goals of teammates' tasks that are done, by task. Not own progress. */
  guests: z.record(z.string(), z.array(z.string())).default({}),
  /** What was said about tasks from before this site, until it is entered. */
  finish: finish.catch(firstFinish).default(firstFinish),
  /** The tasks that were finished together the last time. */
  enrolled: z.array(z.string()).catch([]).default([]),
  /** What was open and narrowed to on each screen. */
  view: view.catch(firstView).default(firstView),
});
export type Prefs = z.infer<typeof schema>;
/** Shown only when asked for. What is left is enough to plan most raids. */
const rare: LayerName[] = [
  'active',
  'scav',
  'transit',
  'lever',
  // The classes of keys only show what the player has, without this one.
  'keyRest',
  'sure',
  'boss',
  'hazard',
  'closed',
];
/** What goes away together with the records of a mode. */
export const noPlans = {
  typed: [],
  spots: {},
  exits: {},
  keys: [],
  seen: [],
  muted: [],
  side: null,
  start: null,
  before: null,
  team: [],
  guests: {},
  finish: firstFinish,
  enrolled: [],
} satisfies Partial<Prefs>;
export const defaultPrefs: Prefs = {
  mapId: '',
  floor: '',
  hidden: [...rare],
  layered: 4,
  adjustments: {},
  customMaps: [],
  brightness: 100,
  contrast: 100,
  player: { level: 1, faction: '', ll: {}, rep: {} },
  known: false,
  ...noPlans,
  room: null,
  folded: false,
  night: false,
  needs: true,
  layers: true,
  labels: false,
  size: 100,
  beacon: true,
  sheets: true,
  turns: {},
  only: {},
  view: firstView,
};

/** The first release had other layers, and Factory twice. What was hidden then
 *  stays hidden. */
function renewed(old: Prefs): Prefs {
  const { alone, otherExits } = old;
  const only = {
    ...(alone !== undefined && { loot: alone, stash: alone }),
    ...(alone !== undefined && { key: alone, foe: alone }),
    ...(otherExits && { exit: false }),
    ...old.only,
  };
  const late = (key: string) => key.startsWith(factoryNight);
  const prefs = {
    ...old,
    only,
    alone: undefined,
    otherExits: undefined,
    mapId: mapIdOf(old.mapId),
    customMaps: old.customMaps.filter((id) => !late(id)),
    adjustments: Object.fromEntries(
      Object.entries(old.adjustments).filter(([key]) => !late(key)),
    ),
  };
  if (prefs.layered > 3) return prefs;
  // Landmarks and names of places were hidden at first. They are shown to
  // everybody once, and stay away for those who hide them again.
  const shown = ['lock', 'landmark', 'place'],
    kept = prefs.hidden.filter((l) => !shown.includes(l)),
    added = prefs.layered > 1 ? [] : rare;
  return { ...prefs, layered: 4, hidden: [...new Set([...kept, ...added])] };
}
function read(raw: string | null, old: string): Prefs {
  const parse = (raw: string | null) => {
    try {
      return JSON.parse(raw ?? '') as unknown;
    } catch {
      return undefined;
    }
  };
  const saved = parse(raw),
    own = schema.safeParse(saved);
  if (own.success) return renewed(own.data);
  // One setting that cannot be read must not take the others along.
  if (saved && typeof saved === 'object' && 'mapId' in saved)
    return renewed(
      Object.entries(schema.shape).reduce<Prefs>((prefs, [name, type]) => {
        const part = type.safeParse((saved as Record<string, unknown>)[name]);
        return part.success ? { ...prefs, [name]: part.data } : prefs;
      }, defaultPrefs),
    );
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
  return renewed({
    ...defaultPrefs,
    ...(before.success ? before.data : {}),
  });
}
export const savedPrefs = (mode: Mode, owner?: string) =>
  new Saved<Prefs>(
    localKey('prefs', mode, owner),
    (raw) => read(raw, 'companion.prefs.' + (owner ?? 'local') + '.' + mode),
    ['mapId', 'floor', 'folded', 'needs', 'view'],
  );
export function usePrefs(mode: Mode, owner?: string) {
  const [saved] = useState(() => savedPrefs(mode, owner));
  const prefs = useSyncExternalStore(saved.subscribe, saved.get);
  return { prefs, change: saved.change, latest: saved.latest };
}
/** Level 1 without any loyalty is what a player has who entered nothing. */
export const judging = ({ judge, player: p }: Prefs) =>
  judge ??
  (p.level > 1 ||
    p.faction !== '' ||
    Object.keys(p.ll).length + Object.keys(p.rep).length > 0);
export const isFloor = (f: string) => floors.includes(f);
