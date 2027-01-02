import type { Closed } from './data/closed';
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
  /** From the lowest to the highest point of an area with several floors. */
  span?: readonly [low: number, high: number];
  floor?: string;
  /** The floor as people in the building count it, where the map has another
   *  name for it. */
  storey?: string;
  /** Building, floor and room. */
  place?: string;
  candidate?: boolean;
  outline?: Point[];
  /** A file of the English wiki that shows the place. */
  photo?: string;
}
export interface Goal {
  id: string;
  /** Building, floor and room. */
  place?: string;
  kind: Kind;
  text: string;
  count: number;
  optional: boolean;
  /** Empty when the goal is not tied to a map. */
  maps: string[];
  notes: string[];
  /** When it has to be done, such as "夜のみ". Missing for most goals. */
  time?: string;
  /** Has to be done in one raid or without dying. */
  once?: true;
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
  tier?: {
    level: number;
    count: number;
    /** The tasks that count. Missing in older data. */
    pool?: string[];
  };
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
  /** An exit for PMCs that Scavs can use as well, without helping. */
  scav?: boolean;
  /** Kinds of things it takes, the most telling one first. */
  ways?: Way[];
  /** What each player pays. */
  price?: string;
  /** The terms in a few words, for the map. */
  brief?: string;
  /** There are raids in which it cannot be used at all. */
  unsure?: boolean;
  /** What it takes to use this exit, as sentences without a full stop. */
  needs?: string[];
  /** What to do there, one step after another, written in the same way. */
  steps?: string[];
  /** Where each step is: the title of a switch, or nothing for the exit. Missing
   *  when all of it happens at the exit. */
  stops?: string[];
  /** What to bring. */
  bring?: string[];
  /** Areas a raid has to begin in. Missing: wherever it began. */
  from?: string[];
  /** Name in the English game where it differs from the Japanese one. */
  english?: string;
}
/** Names of the kinds, in the order in which lists show them. */
export const wayNames = {
  car: '車',
  paid: '有料',
  item: 'アイテム',
  flare: 'フレアを撃つ',
  power: '電源・レバー',
  coop: 'Scavと協力',
  lit: '緑フレア点灯時のみ',
  other: 'その他の条件',
} as const;
export type Way = keyof typeof wayNames;
/** "車 5,000₽", "電源・レバー、アイテム". Empty for an exit without terms. */
export const termsOf = ({ ways = [], price }: Exit) =>
  ways
    .map((w) =>
      price && (w === 'car' || w === 'paid')
        ? wayNames[w] + ' ' + price
        : wayNames[w],
    )
    .join('、');
export const sideOf = ({ faction, ways, scav }: Exit) =>
  ways?.includes('coop')
    ? 'PMCとScav（協力）'
    : scav
      ? 'PMCとScav'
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
  /** Who comes along with the boss. */
  guards: string[];
  name: string;
  chance: number;
  spots: Spot[];
}
/** A locked door. Its title is the name of the key, its key the item id. */
export interface Lock extends Spot {
  /** Id of the key. */
  key: string;
  /** What is written on the key in the inventory. */
  short?: string;
}
/** A lever, switch or button. */
export interface Lever extends Spot {
  /** What it does, as a sentence. */
  does: string;
  /** Title of the exit that cannot be used without it. */
  opens?: string;
}
export const dangerNames = {
  mine: '地雷原',
  claymore: 'クレイモア',
  border: 'マップ境界の狙撃手',
  mortar: '砲撃範囲',
  trap: '罠',
  sniper: '狙撃手のScav',
} as const;
export type Danger = keyof typeof dangerNames;
export interface Hazard extends Spot {
  kind: Danger;
  /** How many places close by the mark stands for. Missing: no own mark. */
  n?: number;
}
/** Enemies that come together, at one of several places. */
export interface Foe {
  name: string;
  /** Chance that they appear in a raid, from 0 to 1. */
  chance: number;
  /** They are there in every raid. */
  sure: boolean;
  /** The same in the night version of Factory, if it is another one. */
  night?: number;
  /** When they come, if they do not come at any time. */
  time?: string;
  /** Empty when the data does not know a place. */
  spots: Spot[];
  /** Number of people, when they come, and so on, as sentences. */
  lines: string[];
}
export const goodsNames = {
  safe: '金庫',
  pc: 'PC',
  weapon: '武器箱',
  tool: '工具箱',
  medical: '医療品の箱',
  supply: '補給クレート',
  hideout: 'ハイドアウト用の素材',
} as const;
export type Goods = keyof typeof goodsNames;
/** A place that is worth searching. The outline is its rough extent. */
export interface Loot extends Spot {
  has: Partial<Record<Goods, number>>;
  /** Whether guides name it, or only the game data shows it. */
  by: 'guide' | 'data';
  note?: string;
  /** Each thing with its place, to tell which floor it is on. */
  parts?: { kind: Goods; spot: Spot }[];
  /** What is there by floor. Undefined when nobody knows the floors. */
  levels?: Record<string, Partial<Record<Goods, number>>>;
}
export interface MapInfo extends GameMap {
  key: string;
  /** The map it is a variant of, and is opened from. */
  of?: string;
  /** Degrees that turn world axes to the usual north-up maps. */
  turn: number;
  minutes: number;
  /** Length of a raid at night, where it is another one. */
  nightMinutes?: number;
  players: string;
  dots: number[];
  faint: number[];
  places: (Point & { name: string })[];
  exits: Exit[];
  transits: Transit[];
  locks: Lock[];
  levers: Lever[];
  /** Ways that are blocked, or that need something else than a key. */
  closed: Closed[];
  hazards: Hazard[];
  stashes?: Stash[];
  loot: Loot[];
  /** One place per boss and zone, for the tasks that ask to kill them. */
  bosses: Boss[];
  /** The same and all other enemies as they are shown on the map. */
  foes: Foe[];
}
export interface Catalog {
  /** Raised when names or links that `normalize` writes change. */
  version: 7;
  updated: number;
  maps: MapInfo[];
  tasks: Task[];
  traders: Trader[];
}
export const emptyCatalog: Catalog = {
  version: 7,
  updated: 0,
  maps: [],
  tasks: [],
  traders: [],
};
