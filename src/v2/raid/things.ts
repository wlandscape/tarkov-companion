import { useMemo } from 'react';
import { useApp } from '../context';
import { useExit, useStart } from './choice';
import { useHours } from './useHours';
import { isDark, isOpen } from '../logic/time';
import { keyFacts } from '../data/keyFacts';
import { keyLayer, keys, worths } from '../data/keys';
import {
  keyPhotos,
  scenePhotos,
  switchPhotos,
  type Photos,
} from '../data/photos';
import { gates } from '../data/gates';
import { isExact, landmarks, sightPhoto } from '../data/landmarks';
import type { LayerName } from '../data/usePrefs';
import type { Point } from '../../types/domain';
import { floors, type Book } from '../../types/raid';
import { goalDone, progressOf } from '../logic/progress';
import { project } from '../../features/map/world';
import { onLevel } from '../map/levels';
import {
  dangerTiles,
  hues,
  keyTiles,
  looks,
  gateTiles,
  sightTile,
  type Tile,
} from '../map/glyphs';
import {
  dangerNames,
  goodsNames,
  type Catalog,
  type Danger,
  type Goods,
  type Lock,
  type Loot,
  type MapInfo,
  type Spot,
  type Stash,
  type Task,
} from '../types';

/** Something on the map apart from tasks and exits. The map, the legend and
 *  the list all draw it from this, so that it looks the same everywhere. */
export interface Thing {
  /** The same on every screen and with newer data, as long as it exists. */
  id: string;
  /** Shown while one of these is switched on. Listed under the first. */
  layers: LayerName[];
  look: 'lever' | 'key' | 'foe' | 'hazard' | 'closed' | 'loot' | 'landmark';
  tiles: Tile[];
  color: string;
  /** Not there in every raid, or only perhaps at this place. */
  dashed?: boolean;
  title: string;
  /** Second line below the name on the map. */
  note?: string;
  /** Empty when nobody knows the place. */
  spots: Spot[];
  /** What it is, for the card and the list. */
  lines: string[];
  /** Tasks that need it, the chosen ones first. */
  tasks?: Task[];
  /** The chosen tasks or exit need it, so it is on the map in any case. */
  urgent?: boolean;
  /** It was put into the raid by hand. */
  chosen?: boolean;
  photos?: Photos;
  /** What is written on a key in the inventory. */
  short?: string;
  /** The player has this key. */
  own?: boolean;
  /** Hours in which an enemy comes, and whether the raid is outside of them. */
  time?: string;
  absent?: boolean;
  /** What a place has on each floor, in place of the first line, and which
   *  rooms are locked there. */
  levels?: Record<string, { note: string; text: string; rooms: string[] }>;
}
/** The rest is there to be avoided, or comes along with the exit. */
export const choosable = (t: Thing) =>
  t.spots.length > 0 && ['loot', 'key', 'foe'].includes(t.look);
/** When an absent enemy comes. */
export const comesAt = (time: string) =>
  time.endsWith('のみ') ? time + '出現します。' : time + 'に出現します。';
const locked = '鍵のかかった部屋：';
/** The sentences about a thing for the chosen floor. Empty means every floor. */
export function linesOn({ levels, lines }: Thing, floor: string) {
  if (!levels) return lines;
  const known = floors.filter((f) => levels[f]),
    here = levels[floor] ? [floor] : known;
  return [
    ...here.map((f) =>
      known.length > 1 || f !== '1F'
        ? f + '：' + levels[f]!.text
        : levels[f]!.text,
    ),
    ...lines
      .slice(1)
      .flatMap((l) =>
        here.length === 1 && l.startsWith(locked)
          ? levels[here[0]!]!.rooms
          : [l],
      ),
  ];
}
/** Whether a thing is on a floor, at one of its places. */
export const thingOn = (t: Thing, floor: string, mapId?: string) =>
  !t.spots.length ||
  (t.levels
    ? onLevel(t, floor)
    : t.spots.some(
        // One key can open doors on several maps.
        (s) => (!mapId || s.mapId === mapId) && onLevel(s, floor),
      ));
/** Numbers of stashes shift when the game adds one, so the place counts. */
export const stashId = ({ x, y }: Stash) =>
  'stash/' + Math.round(x) + '/' + Math.round(y);

/** Unfinished tasks by the names of the keys they need. */
export function keyNeeds(catalog: Catalog, book: Book, faction: string) {
  const needs = new Map<string, Task[]>();
  for (const task of catalog.tasks) {
    const { status } = progressOf(book, task.id);
    if (status === 'done') continue;
    if (faction && task.faction !== 'Any' && task.faction !== faction) continue;
    const names = new Set(
      task.goals
        .filter((g) => !goalDone(book, task, g))
        .flatMap((g) => g.needs)
        .filter((n) => n.role === 'key')
        .flatMap((n) => n.names),
    );
    for (const n of names) needs.set(n, [...(needs.get(n) ?? []), task]);
  }
  return needs;
}

export const goodsText = (has: Partial<Record<Goods, number>>) =>
  (Object.keys(goodsNames) as Goods[])
    .filter((g) => has[g])
    .map((g) => goodsNames[g] + has[g] + (g === 'hideout' ? 'か所' : ''));
/** The two or three things that make a place worth the way. */
export const headline = (has: Partial<Record<Goods, number>>) =>
  (
    [
      ['safe', '金庫'],
      ['pc', 'PC'],
      ['weapon', '武器箱'],
      ['medical', '医療品'],
      ['tool', '工具箱'],
      ['supply', '補給箱'],
      ['hideout', '素材'],
    ] as const
  )
    .filter(([g]) => has[g])
    .slice(0, 2)
    .map(([g, name]) => name + has[g])
    .join('・');

/** Stands in for other players in PvE. */
export const soldier = 'AIのPMC';

const dangers: Record<Danger, string> = {
  mine: '地雷は見えません。踏むと爆発し、撤去もできません。',
  claymore: '通り道に向けて置かれた指向性の地雷です。前を横切ると爆発します。',
  border:
    'マップの外へ出ようとすると撃たれます。狙撃手は見えず、倒せません。すぐに引き返してください。',
  mortar:
    '砲撃が始まることがある範囲です。警告音が聞こえたら、建物の中へ入るか範囲の外へ出てください。',
  trap: '罠が作動する場所です。',
  sniper: '高い場所から狙ってくるScavが出現します。',
};

/** Names and numbers of the rooms in a circle that need a key. */
function lockedRooms(l: Loot, map: MapInfo, floor = '') {
  const far = (p: Point) => Math.hypot(p.x - l.x, p.y - l.y),
    radius = Math.max(0, ...(l.outline ?? []).map(far));
  const rooms = new Set(
    map.locks
      .filter((d) => far(d) <= radius && onLevel(d, floor))
      .map((d) => keys[d.key ?? '']?.[3])
      .filter((r) => r !== undefined)
      .sort((a, b) => a.localeCompare(b, 'ja', { numeric: true })),
  );
  return rooms.size ? [locked + [...rooms].join('、')] : [];
}

/** Each key answers to one of three switches, so that every one of them has an
 *  effect. Those for the classes narrow it down, but not for needed keys. */
export const sideOf = (t: Thing): LayerName =>
  t.own ? 'keyOwn' : t.urgent ? 'keyTask' : 'keyRest';
export const keyOn = (t: Thing, on: (l: LayerName) => boolean) =>
  on(sideOf(t)) && (!!t.urgent || t.layers.some(on));
/** One entry for each key, with all the doors that it opens. */
export function keysOf(
  locks: Lock[],
  needs: Map<string, Task[]>,
  planned: ReadonlySet<string>,
  owned: ReadonlySet<string>,
) {
  const doors = new Map<string, Lock[]>();
  for (const l of locks) doors.set(l.key, [...(doors.get(l.key) ?? []), l]);
  return [...doors].map(([id, spots]): Thing => {
    const { title, short } = spots[0]!,
      [worth, inside] = keys[id] ?? ['low', ''],
      [, uses] = keyFacts[id] ?? [],
      tasks = [...(needs.get(title) ?? [])].sort(
        (a, b) => Number(planned.has(b.id)) - Number(planned.has(a.id)),
      ),
      // Only a task in the raid makes a key one to bring.
      urgent = tasks.some((t) => planned.has(t.id));
    return {
      id: 'key/' + id,
      layers: [...(urgent ? (['keyTask'] as const) : []), keyLayer(id)],
      own: owned.has(id),
      look: 'key',
      tiles: keyTiles(urgent, worth),
      color: urgent
        ? hues.plain
        : { rare: hues.item, good: hues.money, low: hues.quiet }[worth],
      title,
      short,
      spots,
      lines: [
        (urgent ? 'タスクに必要な鍵' : tasks.length ? 'タスクに使う鍵' : '') +
          (tasks.length && worth !== 'low' ? '、' : '') +
          (tasks.length && worth === 'low' ? '' : worths[worth]),
        ...(inside ? ['扉の先：' + inside + '。'] : []),
        [short && '略称：' + short, uses && '使える回数：' + uses + '回']
          .filter(Boolean)
          .join('、'),
      ],
      tasks,
      urgent,
      photos: keyPhotos(id, spots.length),
    };
  });
}

export function thingsOn(
  map: MapInfo,
  needs: Map<string, Task[]>,
  planned: ReadonlySet<string>,
  /** Title of the chosen exit. */
  exit?: string,
  chosen: ReadonlySet<string> = new Set(),
  /** Ids of the keys that the player has. */
  owned: ReadonlySet<string> = new Set(),
  /** The night version of Factory. */
  dark = false,
): Thing[] {
  const list = listed(map, needs, planned, owned, dark, exit),
    used = new Map<string, number>();
  return list.map((t) => {
    // Several groups of the same enemy can begin at the same place.
    const n = (used.get(t.id) ?? 0) + 1,
      id = n > 1 ? t.id + '/' + n : t.id;
    used.set(t.id, n);
    return { ...t, id, chosen: chosen.has(id) };
  });
}
function listed(
  map: MapInfo,
  needs: Map<string, Task[]>,
  planned: ReadonlySet<string>,
  owned: ReadonlySet<string>,
  dark: boolean,
  exit?: string,
): Thing[] {
  return [
    ...map.levers.map((l): Thing => ({
      id: 'lever/' + l.title,
      layers: ['lever'],
      look: 'lever',
      tiles: [{ glyph: 'lever', color: hues.act }],
      color: hues.act,
      title: l.title,
      spots: [l],
      lines: [l.does + '。'],
      urgent: !!l.opens && l.opens === exit,
      photos: switchPhotos(map, l.title),
    })),
    ...map.loot.map((l): Thing => ({
      id: 'loot/' + l.title,
      layers: ['loot'],
      look: 'loot',
      tiles: [{ glyph: 'bag', color: hues.money }],
      color: hues.money,
      title: l.title,
      note: headline(l.has),
      levels:
        l.levels &&
        Object.fromEntries(
          Object.entries(l.levels).map(([floor, has]) => [
            floor,
            {
              note: headline(has),
              text: goodsText(has).join('、'),
              rooms: lockedRooms(l, map, floor),
            },
          ]),
        ),
      spots: [l],
      lines: [
        goodsText(l.has).join('、'),
        ...(l.note ? [l.note] : []),
        ...lockedRooms(l, map),
        l.by === 'guide'
          ? '攻略サイトでも紹介されている場所です。'
          : 'ゲームデータで、コンテナや素材が集まっている場所です。',
      ],
      photos: scenePhotos('loot/' + l.title),
    })),
    ...keysOf(map.locks, needs, planned, owned),
    ...map.foes
      .map((f): Thing => {
        // In PvE, every raid has many of these. Only the certain ones are drawn.
        const drawn = f.sure || !f.name.startsWith(soldier),
          away = f.spots.length > 1,
          [at] = f.spots;
        return {
          id:
            'foe/' +
            f.name +
            (at ? '/' + Math.round(at.x) + '/' + Math.round(at.y) : ''),
          layers: [f.sure ? 'sure' : 'boss'],
          look: 'foe',
          tiles: [{ glyph: 'boss', color: hues.danger, dark: !f.sure }],
          color: hues.danger,
          dashed: !f.sure || away,
          title: f.name,
          time: f.time,
          note:
            (f.sure
              ? '確定'
              : Math.round(((dark && f.night) || f.chance) * 100) + '%') +
            (away ? '・候補地点' : '') +
            (f.time ? '・' + f.time : ''),
          spots: drawn ? f.spots : [],
          lines: f.lines,
          photos: scenePhotos('foe/' + f.name),
        };
      })
      .sort((a, b) => Number(!a.spots.length) - Number(!b.spots.length)),
    ...(Object.keys(dangerNames) as Danger[]).flatMap((kind): Thing[] => {
      const spots = map.hazards.filter((h) => h.kind === kind && h.n);
      return spots.length
        ? [
            {
              id: 'hazard/' + kind,
              layers: ['hazard'],
              look: 'hazard',
              tiles: [dangerTiles[kind]],
              color: hues.danger,
              dashed: kind === 'mortar' || kind === 'sniper',
              title: dangerNames[kind],
              spots,
              lines: [dangers[kind]],
              photos: scenePhotos('hazard/' + kind, map.key),
            },
          ]
        : [];
    }),
    ...map.closed.map((c): Thing => ({
      id: 'closed/' + c.title,
      layers: ['closed'],
      look: 'closed',
      tiles: [{ glyph: 'closed', color: hues.danger, dark: true }],
      color: hues.danger,
      title: c.title,
      spots: c.spots,
      lines: [c.text + '。'],
      photos: scenePhotos('closed/' + c.title),
    })),
    ...(landmarks[map.key] ?? []).map(([sight, title, ...places]): Thing => {
      const exact = isExact(places[0]!);
      return {
        id: 'landmark/' + title,
        layers: ['landmark'],
        look: 'landmark',
        tiles: [sightTile(sight)],
        color: hues.sight,
        title,
        spots: places.map((p, i): Spot => {
          const [x, height, z, floor] = isExact(p)
              ? p
              : [p[0], undefined, p[1]],
            at = project({ x, y: height ?? 0, z });
          return {
            x: at.x,
            y: at.y,
            altitude: height,
            mapId: map.id,
            title,
            floor,
            photo: sightPhoto(map.key, title, i),
          };
        }),
        lines: [
          '今いる場所を見分けるための目印です。',
          exact
            ? '位置は、ゲームのタスクのデータで確認しています。'
            : '位置は、地図から読み取ったおおよその場所です。',
        ],
      };
    }),
  ];
}

/** With `shown`, only the chosen places of whoever is shown count as chosen. */
export function useThings(shown = false) {
  const { catalog, map, plan, planned, prefs, ownKeys, ...app } = useApp(),
    spots = shown ? app.shownSpots : app.spots;
  const { faction } = prefs.player,
    exit = useExit()?.title,
    { begun, fixed } = useHours(),
    // All known hours begin and end on the hour.
    hour = Math.floor(begun / 60),
    dark = fixed && isDark(begun);
  const needs = useMemo(
    () => keyNeeds(catalog, plan, faction),
    [catalog, plan, faction],
  );
  return useMemo(
    () =>
      map
        ? thingsOn(map, needs, planned, exit, spots, ownKeys, dark).map((t) =>
            t.time && !isOpen(hour * 60, t.time) ? { ...t, absent: true } : t,
          )
        : [],
    [map, needs, planned, exit, spots, ownKeys, dark, hour],
  );
}

/** Something that was put into the raid by hand, as the lists show it. */
export interface Choice {
  id: string;
  title: string;
  /** What to expect there, or where it is. */
  note: string;
  spots: Spot[];
  /** One of the places is enough, as nobody knows which one it is. */
  any?: boolean;
  /** Missing for a stash, which has a mark of its own. */
  thing?: Thing;
  stash?: Stash;
}
export function choicesOf(
  map: MapInfo,
  things: Thing[],
  chosen: ReadonlySet<string>,
): Choice[] {
  return [
    ...things
      .filter((t) => chosen.has(t.id) && choosable(t))
      .map((t): Choice => ({
        id: t.id,
        title: t.title,
        note:
          t.look === 'key'
            ? [...new Set(t.spots.map((s) => s.place).filter(Boolean))].join(
                '、',
              )
            : (t.note ?? ''),
        spots: t.spots,
        any: t.look === 'foe',
        thing: t,
      })),
    ...(map.stashes ?? [])
      .filter((s) => chosen.has(stashId(s)))
      .map((s): Choice => ({
        id: stashId(s),
        title: '隠しスタッシュ' + s.n,
        note: s.title,
        spots: [s],
        stash: s,
      })),
  ];
}
/** The chosen places in one line. Stashes share their name. */
export function choiceText(choices: Choice[]) {
  const stashes = choices.flatMap((c) => c.stash?.n ?? []);
  return [
    ...choices.filter((c) => c.thing).map((c) => c.title),
    ...(stashes.length ? ['隠しスタッシュ' + stashes.join('・')] : []),
  ].join('、');
}
export function useChoices() {
  const { map, spots } = useApp();
  const things = useThings();
  return useMemo(
    () => (map ? choicesOf(map, things, spots) : []),
    [map, things, spots],
  );
}

/** The mark of a layer, as the legend and the lists show it. */
export const layerTiles: Partial<
  Record<
    LayerName,
    {
      look: Thing['look'] | 'exit' | 'transit' | 'gate';
      tiles: Tile[];
      color: string;
      dashed?: boolean;
    }
  >
> = {
  exit: {
    look: 'exit',
    tiles: [{ glyph: 'run', color: hues.exit }],
    color: hues.exitFrame,
  },
  scav: {
    look: 'exit',
    tiles: [{ glyph: 'run', color: hues.quiet }],
    color: hues.exitFrame,
  },
  transit: {
    look: 'transit',
    tiles: [{ glyph: 'transit', color: hues.way }],
    color: hues.way,
  },
  lever: {
    look: 'lever',
    tiles: [{ glyph: 'lever', color: hues.act }],
    color: hues.act,
  },
  loot: {
    look: 'loot',
    tiles: [{ glyph: 'bag', color: hues.money }],
    color: hues.money,
  },
  keyTask: { look: 'key', tiles: keyTiles(true, 'low'), color: hues.plain },
  keyRare: { look: 'key', tiles: keyTiles(false, 'rare'), color: hues.item },
  keyGood: { look: 'key', tiles: keyTiles(false, 'good'), color: hues.money },
  keyLow: { look: 'key', tiles: keyTiles(false, 'low'), color: hues.quiet },
  sure: {
    look: 'foe',
    tiles: [{ glyph: 'boss', color: looks.sure[1] }],
    color: hues.danger,
  },
  boss: {
    look: 'foe',
    tiles: [{ glyph: 'boss', color: looks.boss[1], dark: true }],
    color: hues.danger,
    dashed: true,
  },
  hazard: {
    look: 'hazard',
    tiles: [{ glyph: 'hazard', color: looks.hazard[1] }],
    color: hues.danger,
  },
  closed: {
    look: 'closed',
    tiles: [{ glyph: 'closed', color: looks.closed[1], dark: true }],
    color: hues.danger,
  },
  landmark: {
    look: 'landmark',
    tiles: [sightTile('heli')],
    color: hues.sight,
  },
  gate: { look: 'gate', tiles: gateTiles(1).slice(0, 1), color: hues.way },
};

/** Tells whether the open map has anything of a layer. */
export function usePresent() {
  const { prefs, map, book, state } = useApp();
  const things = useThings(),
    start = useStart();
  const here = (p: { mapId: string }) => p.mapId === map!.id;
  /** `any`: also keys that are left out because the player has none of them. */
  return (l: LayerName, any?: boolean) => {
    // What the group itself puts on the map.
    if (l === 'route') return !!start && book.routes.some(here);
    if (l === 'me') return !!state.fix && here(state.fix);
    if (l === 'pin')
      return [book, ...state.friends.map((m) => m.book)].some((b) =>
        b.pins.some(here),
      );
    if (l === 'friend') return state.friends.length > 0;
    if (l === 'exit') return map!.exits.some((e) => e.faction !== 'scav');
    if (l === 'scav')
      return map!.exits.some((e) => e.faction === 'scav' || e.scav);
    if (l === 'transit') return map!.transits.length > 0;
    if (l === 'gate') return !!gates[map!.key];
    if (l === 'stash') return !!map!.stashes?.length;
    if (l.startsWith('key'))
      return things.some((t) => {
        if (t.look !== 'key' || !t.spots.length) return false;
        if (l === 'keyOwn') return any || !!t.own;
        if (l === 'keyTask') return !!t.urgent && (any || !t.own);
        if (l === 'keyRest') return sideOf(t) === l;
        return (
          !t.urgent &&
          t.layers.includes(l) &&
          (any || t.own || !prefs.hidden.includes('keyRest'))
        );
      });
    return (
      !layerTiles[l] ||
      things.some((t) => t.spots.length && t.layers.includes(l))
    );
  };
}
