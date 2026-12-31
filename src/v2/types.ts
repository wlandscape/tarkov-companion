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
  avoid: '着けない装備',
  tool: '設置・使用する物',
  find: 'レイドで見つける物',
  hand: 'トレーダーに渡す物',
  build: '組み立てる武器',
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
}
export interface Trader {
  id: string;
  name: string;
  levels: { level: number; player: number; rep: number }[];
}
export interface Exit extends Spot {
  faction: 'pmc' | 'scav' | 'shared';
  cost?: string;
  power: boolean;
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
  transits: Spot[];
  locks: Spot[];
  hazards: Spot[];
  bosses: Boss[];
}
export interface Catalog {
  version: 1;
  updated: number;
  maps: MapInfo[];
  tasks: Task[];
  traders: Trader[];
}
export const emptyCatalog: Catalog = {
  version: 1,
  updated: 0,
  maps: [],
  tasks: [],
  traders: [],
};
