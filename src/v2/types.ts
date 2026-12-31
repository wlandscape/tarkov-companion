import type { GameMap, Point } from '../types/domain';

export const kinds = {
  kill: 'キル',
  place: '設置',
  use: '使用',
  get: '入手',
  give: '納品',
  scout: '偵察',
  leave: '脱出',
  build: '改造',
  other: 'その他',
} as const;
export type Kind = keyof typeof kinds;

export const roles = {
  key: '鍵',
  weapon: '武器',
  mod: '武器パーツ',
  gear: '装備',
  avoid: '着用できない装備',
  tool: '使うアイテム',
  find: 'レイド内で入手するアイテム',
  hand: 'トレーダーに納品するアイテム',
  build: '改造する武器',
} as const;
export type Role = keyof typeof roles;

/** One requirement of a goal. `names` are alternatives; any one of them counts. */
export interface Need {
  role: Role;
  names: string[];
  more: number;
  count: number;
}
export interface Spot extends Point {
  mapId: string;
  title: string;
  altitude?: number;
  floor?: string;
  candidate?: boolean;
  outline?: Point[];
}
export interface Goal {
  id: string;
  kind: Kind;
  text: string;
  count: number;
  optional: boolean;
  /** Empty when the goal is not tied to a map. */
  maps: string[];
  notes: string[];
  needs: Need[];
  spots: Spot[];
  /** The keys or maps differ from the data because the wiki is right. */
  fixed?: boolean;
}
export interface TraderRule {
  trader: string;
  type: 'level' | 'reputation';
  op: string;
  value: number;
}
export interface Task {
  id: string;
  name: string;
  trader: string;
  kappa: boolean;
  level: number;
  faction: string;
  goals: Goal[];
  before: { task: string; status: string[] }[];
  rules: TraderRule[];
  /** Loyalty tier of the group and how many tasks of that tier open it. */
  tier?: { level: number; count: number };
  dialogue: boolean;
  prestige: boolean;
  /** Completing any of these fails this task. */
  failsWith: string[];
  xp: number;
  standing: { trader: string; value: number }[];
  wiki?: string;
  wikiEn?: string;
  /** Part of the English wiki page with pictures of the places to go to. */
  pictures?: string;
}
export interface Trader {
  id: string;
  name: string;
  levels: { level: number; player: number; rep: number }[];
}
export interface Exit extends Spot {
  faction: 'pmc' | 'scav' | 'shared';
  /** A PMC and a Scav have to leave together. */
  coop?: boolean;
  /** What it takes to use this exit, as sentences without a full stop. */
  needs?: string[];
  /** Name in the English game where it differs from the Japanese one. */
  english?: string;
}
export const sideOf = ({ faction, coop }: Exit) =>
  coop
    ? 'PMCとScavの協力'
    : { pmc: 'PMC', shared: 'PMCとScav', scav: 'Scav' }[faction];
/** A way to another map. */
export interface Transit extends Spot {
  to?: string;
}
/** A hidden stash. Its number is the same for everyone with the same data. */
export interface Stash extends Spot {
  kind: 'barrel' | 'crate';
  n: number;
}
export interface Boss {
  mob: string;
  name: string;
  chance: number;
  spots: Spot[];
}
export interface MapInfo extends GameMap {
  key: string;
  /** Degrees that turn world axes to the usual north-up maps. */
  turn: number;
  minutes: number;
  players: string;
  dots: number[];
  faint: number[];
  places: (Point & { name: string })[];
  exits: Exit[];
  transits: Transit[];
  locks: Spot[];
  hazards: Spot[];
  stashes?: Stash[];
  bosses: Boss[];
}
export interface Catalog {
  /** Raised when names or links that `normalize` writes change. */
  version: 2;
  updated: number;
  maps: MapInfo[];
  tasks: Task[];
  traders: Trader[];
}
export const emptyCatalog: Catalog = {
  version: 2,
  updated: 0,
  maps: [],
  tasks: [],
  traders: [],
};
