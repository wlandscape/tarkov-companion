import { closedOn } from './closed';
import { opensFrom } from './starts';
import { z } from 'zod';
import { project, size } from '../../features/map/world';
import { id } from '../../types/raid';
import { turned } from '../map/projection';
import type {
  Catalog,
  Exit,
  Goal,
  Kind,
  MapInfo,
  Need,
  Role,
  Spot,
  Stash,
  Task,
} from '../types';
import { foesOf, hazardsOf, heart, leversOf, lootOf } from './extras';
import { dayAndNight, mapIdOf } from './factory';
import {
  correct,
  exitTerms,
  extraExits,
  factory,
  factoryNight,
  tutorial,
  timeOf,
  isOnce,
} from './fixes';
import {
  mobs,
  places,
  stops,
  turns,
  variantOf,
  variants,
  wikiPage,
} from './places';

const str = z.string();
const strings = z.array(str).nullish();
const point = z.object({ x: z.number(), y: z.number(), z: z.number() });
type World = z.infer<typeof point>;
const area = z.object({
  position: point,
  outline: z.array(point).nullish(),
  top: z.number().nullish(),
  bottom: z.number().nullish(),
});
const positioned = z.array(z.object({ position: point })).default([]);
const thing = z.object({ id: str, name: str });
// Optional numbers sometimes arrive as text. One odd value must not hide the
// other 500 tasks, so an unreadable one counts as missing.
const loose = z.coerce.number().nullish().catch(undefined);
const limit = z.object({ value: loose, compareMethod: str });

const objective = z.object({
  id,
  description: str,
  type: str,
  count: loose,
  optional: z.boolean(),
  foundInRaid: z.boolean().nullish(),
  items: strings,
  useAny: strings,
  item: str.nullish(),
  questItem: str.nullish(),
  markerItem: str.nullish(),
  maps: strings,
  requiredKeys: z.array(z.array(str)).nullish(),
  usingWeapon: strings,
  usingWeaponMods: z.array(z.array(str)).nullish(),
  wearing: z.array(z.array(thing)).nullish(),
  notWearing: z.array(thing).nullish(),
  targetNames: strings,
  bodyParts: strings,
  distance: limit.nullish(),
  timeFromHour: loose,
  timeUntilHour: loose,
  dogTagLevel: loose,
  minDurability: loose,
  exitName: str.nullish(),
  exitStatus: strings,
  level: loose,
  value: loose,
  zones: z.array(area.extend({ map: str })).nullish(),
  possibleLocations: z
    .array(z.object({ map: str, positions: z.array(point) }))
    .nullish(),
});
type Objective = z.infer<typeof objective>;
const task = z.object({
  id,
  name: str,
  trader: str,
  map: str.nullish(),
  wikiLink: str.nullish(),
  kappaRequired: z.boolean(),
  minPlayerLevel: loose,
  experience: loose,
  factionName: str.nullish(),
  requiredPrestige: z.unknown().optional(),
  taskRequirements: z
    .array(z.object({ task: str, status: z.array(str) }))
    .nullish(),
  traderRequirements: z
    .array(
      z.object({
        trader: str,
        requirementType: str,
        compareMethod: str,
        value: z.number(),
      }),
    )
    .nullish(),
  otherRequirements: z
    .array(
      z.object({
        type: str,
        variableId: str.nullish(),
        value: loose,
        quests: strings,
      }),
    )
    .nullish(),
  neededKeys: z
    .array(z.object({ map: str.nullish(), keys: z.array(str) }))
    .nullish(),
  failConditions: z
    .array(z.object({ type: str, task: str.nullish(), status: strings }))
    .nullish(),
  finishRewards: z
    .object({
      traderStanding: z
        .array(z.object({ trader: str, standing: z.number() }))
        .nullish(),
    })
    .nullish(),
  objectives: z.array(objective),
});
const gameMap = z.object({
  id,
  name: str,
  normalizedName: str,
  coordinateToCardinalRotation: loose,
  raidDuration: loose,
  players: str.nullish(),
  spawns: z
    .array(
      z.object({
        position: point,
        zoneName: str.nullish(),
        categories: z.array(str).default([]),
      }),
    )
    .default([]),
  extracts: z
    .array(
      area.extend({
        name: str,
        faction: str.nullish(),
        switches: z.array(z.unknown()).nullish(),
        transferItem: z.object({ item: str, count: z.number() }).nullish(),
      }),
    )
    .default([]),
  transits: z.array(area.extend({ map: str, description: str })).default([]),
  locks: z.array(z.object({ position: point, key: str })).default([]),
  padlocks: positioned,
  hazards: z.array(area.extend({ hazardType: str })).default([]),
  artillery: z.object({ zones: z.array(area).default([]) }).nullish(),
  switches: z.array(z.object({ name: str, position: point })).default([]),
  lootContainers: z
    .array(z.object({ position: point, lootContainer: str.nullish() }))
    .default([]),
  lootLoose: z
    .array(z.object({ position: point, items: z.array(str).default([]) }))
    .default([]),
  btrStops: z
    .array(z.object({ name: str, x: z.number(), z: z.number() }))
    .default([]),
  bosses: z
    .array(
      z.object({
        mob: str,
        spawnChance: loose,
        spawnTime: loose,
        spawnTrigger: str.nullish(),
        spawnLocations: z.array(
          z.object({ name: str.nullish(), positions: z.array(point) }),
        ),
        escorts: z
          .array(
            z.object({
              mob: str,
              amount: z
                .array(z.object({ count: z.number(), chance: z.number() }))
                .nullish(),
            }),
          )
          .nullish(),
      }),
    )
    .default([]),
});
const trader = z.object({
  id,
  levels: z
    .array(
      z.object({
        level: z.number(),
        requiredPlayerLevel: loose,
        requiredReputation: loose,
      }),
    )
    .default([]),
});
const dictionary = z.record(str, str);

export const resources = [
  'maps',
  'tasks',
  'traders',
  'maps_ja',
  'tasks_ja',
  'traders_ja',
  'items_ja',
  'maps_en',
] as const;

const kindOf: Record<string, Kind> = {
  shoot: 'kill',
  plantItem: 'place',
  plantQuestItem: 'place',
  mark: 'place',
  useItem: 'use',
  findItem: 'get',
  findQuestItem: 'get',
  giveItem: 'give',
  giveQuestItem: 'give',
  sellItem: 'give',
  visit: 'scout',
  extract: 'leave',
  buildWeapon: 'build',
};
// Goals tied to a place. On 2026-12-31 the English wiki had pictures under
// "Guide" for every task with such a goal on a known map, except one.
const placed = [
  'plantItem',
  'plantQuestItem',
  'mark',
  'visit',
  'findQuestItem',
  'useItem',
];
const noPictures = 'Sensory Analysis - Part 1';
const inRaid = (kind: Kind) => !['give', 'build', 'other'].includes(kind);

// Exits with a floor confirmed against the floor panels of the calibrated maps.
const exitFloors: Record<string, string> = {
  'Gate m': '1F',
  'Gate 0': '1F',
  'Gate 3': '1F',
  Gate_o: '1F',
  Cellars: 'B1',
  'Camera Bunker Door': 'B1',
  'Office Window': '3F',
  lab_Hangar_Gate: '1F',
  lab_Parking_Gate: '1F',
  lab_Elevator_Cargo: '2F',
  lab_Elevator_Med: 'B1',
  lab_Vent: 'B1',
  lab_Elevator_Main: 'B1',
  lab_Under_Storage_Collector: 'B1',
};

const inside = (p: { x: number; z: number }) =>
  Math.abs(p.x) <= size / 2 && Math.abs(p.z) <= size / 2;
const minutes = (length?: number | null) =>
  Math.min(180, Math.max(1, Math.round(length || 40)));
const middle = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
/** The English game may call an exit something else than the Japanese one. */
const renamed = (japanese?: string, english?: string) => {
  const plain = (s = '') =>
    s
      .toLowerCase()
      .replace(/'s|s'/g, 's')
      .replace(/[^a-z0-9]/g, '');
  return english && plain(japanese) !== plain(english) ? english : undefined;
};

/** The two kinds of container that are hidden outdoors. */
const stashes: Record<string, Stash['kind']> = {
  '5d6d2bb386f774785b07a77a': 'barrel',
  '5d6d2b5486f774785c2ba8ea': 'crate',
};
export const stashNames = {
  barrel: '隠しバレル',
  crate: '埋没クレート',
} as const;

/** Flat list of rounded grid coordinates without repeated points. */
function plot(rows: { position: World }[]) {
  const seen = new Set<string>(),
    out: number[] = [];
  for (const { position } of rows) {
    if (!inside(position)) continue;
    const p = project(position),
      x = Math.round(p.x),
      y = Math.round(p.y);
    if (seen.has(x + '/' + y)) continue;
    seen.add(x + '/' + y);
    out.push(x, y);
  }
  return out;
}

/** Exits that stand twice in the data, once for PMCs and once for others, are
 *  one place to players. One of them remains and says who may use it. */
function paired(exits: Exit[]): Exit[] {
  const twin = (a: Exit, b: Exit) =>
    a !== b &&
    a.title === b.title &&
    b.faction === 'pmc' &&
    Math.hypot(a.x - b.x, a.y - b.y) < 12;
  return exits
    .filter((e) => e.faction === 'pmc' || !exits.some((o) => twin(e, o)))
    .map((e) =>
      e.faction === 'pmc' &&
      exits.some((o) => o.faction === 'scav' && !o.unsure && twin(o, e))
        ? { ...e, scav: true }
        : e,
    );
}

export function normalize(raw: Record<string, unknown>): Catalog {
  const world = z
    .object({
      maps: z.record(str, gameMap),
      lootContainers: z
        .record(str, z.object({ normalizedName: str }))
        .default({}),
    })
    .parse(raw.maps);
  // The game has Factory twice, by day and by night. It is the same place.
  const all = Object.values(world.maps),
    night = all.find((m) => m.id === factoryNight),
    maps = all.filter(
      (m) => m.id !== tutorial && (m !== night || !world.maps[factory]),
    );
  const tasks = Object.values(
    z.object({ tasks: z.record(str, task) }).parse(raw.tasks).tasks,
  );
  const traderRoot = z.record(str, z.unknown()).parse(raw.traders);
  const traders = Object.values(
    z.record(str, trader).parse(traderRoot.traders ?? traderRoot),
  );
  if (!maps.length || !tasks.length) throw Error('empty');
  const mj = dictionary.parse(raw.maps_ja),
    tj = dictionary.parse(raw.tasks_ja),
    nj = dictionary.parse(raw.traders_ja),
    ij = dictionary.parse(raw.items_ja),
    me = dictionary.catch({}).parse(raw.maps_en);
  const item = (key: string) => ij[key + ' Name'] || tj[key + ' Name'] || key;
  const mobName = (mob: string) =>
    mobs[mob] ?? (mj[mob] || tj[mob] || mob).replace(/\s+/g, ' ');
  const known = new Set(maps.map((m) => m.id));
  const mapNames = new Map(
    all.map((m) => [m.id, me[m.name] || mj[m.name] || m.normalizedName]),
  );
  const spot = (
    position: World,
    outline?: World[] | null,
  ): Omit<Spot, 'mapId' | 'title'> | undefined => {
    if (!inside(position)) return;
    const { x, y, altitude } = project(position);
    return {
      x,
      y,
      altitude,
      outline:
        outline && outline.length > 2 && outline.every(inside)
          ? outline.map((p) => {
              const q = project(p);
              return { x: q.x, y: q.y };
            })
          : undefined,
    };
  };

  const mapList = maps.map((m): MapInfo => {
    const at = (
      position: World,
      title: string,
      outline?: World[] | null,
    ): Spot[] => {
      const p = spot(position, outline);
      return p ? [{ ...p, mapId: m.id, title }] : [];
    };
    const zones = new Map<string, World[]>();
    for (const s of m.spawns)
      if (s.zoneName)
        zones.set(s.zoneName, [...(zones.get(s.zoneName) ?? []), s.position]);
    const named = Object.entries(places[m.normalizedName] ?? {}).flatMap(
      ([zone, name]) => {
        const all = zones.get(zone);
        if (!all) return [];
        const p = spot({
          x: middle(all.map((q) => q.x)),
          y: 0,
          z: middle(all.map((q) => q.z)),
        });
        return p ? [{ x: p.x, y: p.y, name }] : [];
      },
    );
    const turn = turns[m.normalizedName] ?? m.coordinateToCardinalRotation ?? 0;
    // Counted from the west of the drawn map, so close numbers are close by.
    const west = (p: Spot) => turned(turn).forward(p).x;
    return {
      id: m.id,
      key: m.normalizedName,
      of: maps.find((o) => o.normalizedName === variantOf[m.normalizedName])
        ?.id,
      name: variants[m.normalizedName] ?? (mj[m.name] || m.normalizedName),
      image: '',
      width: size,
      height: size,
      turn,
      minutes: minutes(m.raidDuration),
      nightMinutes:
        m.id === factory && night ? minutes(night.raidDuration) : undefined,
      players: m.players ?? '',
      dots: plot([...m.lootContainers, ...m.locks, ...m.padlocks]),
      faint: plot([...m.lootLoose, ...m.spawns]),
      places: [
        ...named,
        ...m.btrStops.flatMap((b) => {
          const given = mj[b.name],
            name = given && (stops[given] ?? given);
          const p = spot({ x: b.x, y: 0, z: b.z });
          const near = (q: { x: number; y: number; name: string }) =>
            q.name === name || (p && Math.hypot(q.x - p.x, q.y - p.y) < 45);
          return p && name && !named.some(near)
            ? [{ x: p.x, y: p.y, name }]
            : [];
        }),
      ],
      exits: paired(
        [
          ...m.extracts,
          ...(m.extracts.length
            ? []
            : (extraExits[m.normalizedName] ?? []).map((e) => ({
                ...e,
                faction: 'pmc',
                outline: null,
              }))),
        ].flatMap((e): Exit[] =>
          at(e.position, mj[e.name] || e.name, e.outline).map((p) => ({
            ...p,
            floor: exitFloors[e.name],
            // Exits for a secret item are open to Scavs too, says the wiki.
            faction:
              e.faction === 'shared' || e.name.includes('secret')
                ? 'shared'
                : e.faction === 'scav'
                  ? 'scav'
                  : 'pmc',
            ...exitTerms(e, m.normalizedName, item),
            from: opensFrom(m.normalizedName, e.name),
            english: renamed(mj[e.name], me[e.name]),
          })),
        ),
      ),
      transits: m.transits.flatMap((t) =>
        // Some descriptions are missing in every language.
        at(
          t.position,
          mj[t.description] && mj[t.description] !== t.description
            ? mj[t.description]!
            : 'Transit to ' + (mapNames.get(t.map) ?? '?'),
          t.outline,
        ).map((p) => ({ ...p, to: mapIdOf(t.map) })),
      ),
      locks: m.locks.flatMap((l) =>
        at(l.position, item(l.key)).map((p) => ({
          ...p,
          key: l.key,
          short: ij[l.key + ' ShortName'] || undefined,
        })),
      ),
      closed: closedOn(m.normalizedName, at),
      levers: leversOf(
        m.normalizedName,
        m.switches,
        (exit) => mj[exit] || exit,
        at,
      ),
      hazards: hazardsOf(m.hazards, m.artillery?.zones ?? [], m.spawns, at),
      stashes: m.lootContainers
        .flatMap(({ position, lootContainer }) => {
          const kind = stashes[lootContainer ?? ''];
          return kind
            ? at(position, stashNames[kind]).map((p) => ({ ...p, kind }))
            : [];
        })
        .sort((a, b) => west(a) - west(b) || a.x - b.x || a.y - b.y)
        .map((p, i): Stash => ({ ...p, n: i + 1, floor: '1F' })),
      loot: lootOf(
        m.normalizedName,
        m.lootContainers.map((c) => ({
          position: c.position,
          kind: world.lootContainers[c.lootContainer ?? '']?.normalizedName,
        })),
        m.lootLoose,
        at,
      ),
      foes: [m, ...(m.id === factory && night ? [night] : [])]
        .map((v) => foesOf(m.normalizedName, v.bosses, mobName, at))
        .reduce(dayAndNight),
      bosses: m.bosses.flatMap((b) => {
        const name = mobName(b.mob);
        const spots = b.spawnLocations.flatMap(({ positions }) =>
          positions.length
            ? at(heart(positions), name + 'の出現地点').map((p) => ({
                ...p,
                candidate: true,
              }))
            : [],
        );
        return b.spawnChance
          ? [
              {
                mob: b.mob.toLowerCase(),
                guards: (b.escorts ?? []).map((e) => e.mob.toLowerCase()),
                name,
                chance: b.spawnChance,
                spots,
              },
            ]
          : [];
      }),
    };
  });

  // How many tasks of a group have to be done. Since the end of 2026 the data
  // also lists the tasks of the group.
  const counts = (r: { type: string; variableId?: string | null }) =>
    !!r.variableId && (r.type === 'questPool' || r.type === 'globalVariable');
  // The order of variable ids inside a trader equals loyalty tiers 1 to 4.
  const variables = new Map<string, string[]>();
  for (const t of tasks)
    for (const r of t.otherRequirements ?? [])
      if (counts(r) && r.variableId) {
        const all = variables.get(t.trader) ?? [];
        if (!all.includes(r.variableId)) all.push(r.variableId);
        variables.set(t.trader, all.sort());
      }

  const goalOf = (t: z.infer<typeof task>, raw: Objective): Goal => {
    const { goal: o, fixed, through, at, from, note } = correct(raw);
    const kind = kindOf[o.type] ?? 'other';
    const needs: Need[] = [];
    const count = Math.max(1, Math.ceil(o.count || 1));
    const need = (role: Role, ids: string[] | null | undefined, n = 1) => {
      const names = [...new Set((ids ?? []).filter(Boolean).map(item))];
      if (names.length)
        needs.push({
          role,
          names: names.slice(0, 40),
          more: Math.max(0, names.length - 40),
          count: n,
        });
    };
    for (const group of o.requiredKeys ?? []) need('key', group);
    if (o.type === 'shoot') {
      need('weapon', o.usingWeapon);
      need('mod', o.usingWeaponMods?.flat());
    }
    need(
      'gear',
      o.wearing?.flat().map((w) => w.id),
    );
    need(
      'avoid',
      o.notWearing?.map((w) => w.id),
    );
    if (o.type === 'mark')
      need('tool', o.markerItem ? [o.markerItem] : [], count);
    if (o.type === 'plantItem') need('tool', o.items, count);
    if (o.type === 'plantQuestItem')
      need('tool', o.questItem ? [o.questItem] : []);
    if (o.type === 'useItem') need('tool', o.useAny, count);
    if (o.type === 'findItem') need('find', o.items, count);
    if (o.type === 'findQuestItem')
      need('find', o.questItem ? [o.questItem] : [], count);
    if (o.type === 'giveItem')
      need(o.foundInRaid ? 'find' : 'hand', o.items, count);
    if (o.type === 'buildWeapon') need('build', o.item ? [o.item] : []);

    const notes: string[] = [];
    if (o.type === 'shoot' && o.bodyParts?.length && o.bodyParts.length < 7)
      notes.push(
        o.bodyParts.map((b) => tj[b] || b.split('/').at(-1)).join('・'),
      );
    if (o.distance?.value)
      notes.push(
        o.distance.value +
          ' m ' +
          (o.distance.compareMethod.startsWith('<') ? '以内' : '以上'),
      );
    if (o.foundInRaid) notes.push('レイド内入手品のみ');
    if (o.dogTagLevel)
      notes.push('ドッグタグのレベル' + o.dogTagLevel + '以上');
    if (o.minDurability) notes.push('耐久値' + o.minDurability + '以上');
    if (
      o.exitStatus?.includes('ExpBonusSurvived') &&
      !o.exitStatus.includes('ExpBonusRunner')
    )
      notes.push('生還');
    if (note) notes.push(note);

    const text = tj[o.description] || o.description;
    let where = [...new Set((o.maps ?? []).map(mapIdOf))].filter((m) =>
      known.has(m),
    );
    const spots: Spot[] = [];
    for (const a of o.zones ?? []) {
      const p = spot(a.position, a.outline),
        mapId = mapIdOf(a.map);
      // Somebody can be shot anywhere between the two, whatever floor that is.
      const span =
        o.type === 'shoot' && a.top != null && a.bottom != null
          ? ([a.bottom, a.top] as const)
          : undefined;
      if (p && known.has(mapId)) spots.push({ ...p, span, mapId, title: text });
    }
    for (const l of o.possibleLocations ?? [])
      for (const position of l.positions) {
        const p = spot(position),
          mapId = mapIdOf(l.map);
        if (p && known.has(mapId))
          spots.push({
            ...p,
            mapId,
            title: text,
            candidate: l.positions.length > 1,
          });
      }
    // "Use the transit from Woods to Customs", or the same order in Japanese.
    // Some maps have variants, such as The Lab in the dark, and the way may lead
    // to one that the text does not tell. So the name has to fit without it.
    const nameOf = (id?: string) =>
      mapNames.get(id ?? '')?.replace(/\s*[(（].*/, '') ?? '?';
    const leads = (from: string, to?: string) => {
      if (through) return nameOf(to) === nameOf(through);
      if (o.type !== 'extract' || !/transit/i.test(text)) return false;
      const start = text.indexOf(nameOf(from));
      return start >= 0 && text.indexOf(nameOf(to)) > start;
    };
    for (const m of mapList)
      if (where.includes(m.id))
        for (const { to, ...way } of m.transits)
          if (leads(m.id, to)) spots.push({ ...way, title: text });
    if (o.exitName) {
      const title = mj[o.exitName] || o.exitName;
      for (const m of mapList)
        if (!where.length || where.includes(m.id))
          for (const e of m.exits)
            if (e.title === title && e.faction !== 'scav')
              spots.push({ ...e, title: text });
    }
    if (at && !spots.length)
      for (const [x, y, z] of at.points) {
        const p = spot({ x, y, z });
        if (p && known.has(at.map))
          spots.push({
            ...p,
            mapId: at.map,
            title: text,
            candidate: at.points.length > 1,
          });
      }
    const targets = ((o.type === 'shoot' && o.targetNames) || from || []).map(
      (n) => n.toLowerCase(),
    );
    const own = mapIdOf(t.map ?? '');
    if (from && !where.length && known.has(own)) where = [own];
    if (targets.length) {
      const homes = mapList.flatMap((m) =>
        !where.length || where.includes(m.id)
          ? m.bosses
              .filter((b) => targets.includes(b.mob))
              .map((b) => ({ map: m.id, spots: b.spots }))
          : [],
      );
      if (!where.length) where = [...new Set(homes.map((h) => h.map))];
      if (!spots.length) spots.push(...homes.flatMap((h) => h.spots));
      // Guards are where their boss is, and sniper Scavs at their posts.
      const posts = targets.every((n) => /marksman|sniper/.test(n));
      if (!spots.length)
        for (const m of mapList)
          if (where.includes(m.id))
            spots.push(
              ...m.bosses
                .filter((b) => b.guards.some((g) => targets.includes(g)))
                .flatMap((b) => b.spots),
              ...m.hazards
                .filter((h) => posts && h.kind === 'sniper')
                .map(({ x, y, altitude, mapId }) => ({
                  ...{ x, y, altitude, mapId },
                  title: text,
                  candidate: true,
                })),
            );
    }
    if (!where.length && inRaid(kind)) {
      where = [...new Set(spots.map((s) => s.mapId))];
      if (!where.length && known.has(own)) where = [own];
    }
    return {
      id: o.id,
      kind,
      text,
      count,
      optional: o.optional,
      maps: inRaid(kind) ? where : [],
      notes,
      time: timeOf(o),
      ...(isOnce(o.id, text) && { once: true as const }),
      needs,
      spots: spots.filter(
        (s, i) =>
          i ===
          spots.findIndex(
            (o) =>
              o.mapId === s.mapId &&
              o.x === s.x &&
              o.y === s.y &&
              // Two rooms can be right above each other.
              Math.abs((o.altitude ?? 0) - (s.altitude ?? 0)) < 2,
          ),
      ),
      fixed: fixed || undefined,
    };
  };

  const taskList = tasks.map((t): Task => {
    const name = tj[t.name] || t.name,
      owner = nj[t.trader + ' Nickname'] || t.trader;
    const variable = (t.otherRequirements ?? []).find(counts);
    const goals = t.objectives.map((o) => goalOf(t, o));
    // Keys that the task lists as a whole but no single goal mentions.
    const used = new Set(
      goals.flatMap((g) =>
        g.needs.filter((n) => n.role === 'key').flatMap((n) => n.names),
      ),
    );
    const wrong = t.objectives.flatMap((o) => correct(o).wrong);
    for (const group of t.neededKeys ?? []) {
      const names = group.keys
        .filter((k) => !wrong.includes(k))
        .map(item)
        .filter((n) => !used.has(n));
      const goal =
        goals.find(
          (g) =>
            inRaid(g.kind) &&
            (!group.map || g.maps.includes(mapIdOf(group.map))),
        ) ?? goals[0];
      if (names.length && goal)
        goal.needs.push({ role: 'key', names, more: 0, count: 1 });
    }
    const wikiEn = t.wikiLink?.startsWith(
      'https://escapefromtarkov.fandom.com/wiki/',
    )
      ? t.wikiLink
      : undefined;
    return {
      id: t.id,
      name,
      trader: t.trader,
      kappa: t.kappaRequired,
      level: t.minPlayerLevel ?? 0,
      faction: t.factionName ?? 'Any',
      goals,
      before: (t.taskRequirements ?? []).map((r) => ({
        task: r.task,
        status: r.status,
      })),
      rules: (t.traderRequirements ?? []).flatMap((r) =>
        r.requirementType === 'level' || r.requirementType === 'reputation'
          ? [
              {
                trader: r.trader,
                type: r.requirementType,
                op: r.compareMethod,
                value: r.value,
              },
            ]
          : [],
      ),
      tier: variable
        ? {
            level: variables.get(t.trader)!.indexOf(variable.variableId!) + 1,
            count: variable.value ?? 1,
            ...(variable.quests?.length && { pool: variable.quests }),
          }
        : undefined,
      dialogue: (t.otherRequirements ?? []).some((r) => r.type === 'dialogue'),
      prestige: !!t.requiredPrestige,
      failsWith: (t.failConditions ?? []).flatMap((f) =>
        f.type === 'taskStatus' && f.task && f.status?.includes('complete')
          ? [f.task]
          : [],
      ),
      xp: t.experience ?? 0,
      standing: (t.finishRewards?.traderStanding ?? []).map((s) => ({
        trader: s.trader,
        value: s.standing,
      })),
      wiki: wikiPage(owner, name),
      wikiEn,
      pictures:
        wikiEn &&
        name !== noPictures &&
        t.objectives.some((o) => placed.includes(o.type) && o.maps?.length)
          ? wikiEn + '#Guide'
          : undefined,
    };
  });

  return {
    version: 7,
    updated: Date.now(),
    maps: mapList,
    tasks: taskList,
    traders: traders.map((t) => ({
      id: t.id,
      name: nj[t.id + ' Nickname'] || t.id,
      levels: t.levels.map((l) => ({
        level: l.level,
        player: l.requiredPlayerLevel ?? 0,
        rep: l.requiredReputation ?? 0,
      })),
    })),
  };
}
