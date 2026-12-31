import { z } from 'zod';
import { project, size } from '../../features/map/world';
import { id, type Catalog, type Mode, type Spot } from '../../types/raid';

// Cross-checked against the floor panels of the local editions. Leave unknown exits unassigned.
const factoryFloors = new Map([
  ['Gate m', '1F'],
  ['Gate 0', '1F'],
  ['Gate 3', '1F'],
  ['Gate_o', '1F'],
  ['Cellars', 'B1'],
  ['Camera Bunker Door', 'B1'],
  ['Office Window', '3F'],
]);
const labFloors = new Map([
  ['lab_Hangar_Gate', '1F'],
  ['lab_Parking_Gate', '1F'],
  ['lab_Elevator_Cargo', '1F'],
  ['lab_Elevator_Med', 'B1'],
  ['lab_Vent', 'B1'],
  ['lab_Elevator_Main', 'B1'],
  ['lab_Under_Storage_Collector', 'B1'],
]);
function exitFloor(map: string, name: string) {
  if (map === 'factory' || map === 'night-factory')
    return factoryFloors.get(name);
  if (map === 'the-lab') return labFloors.get(name);
}
const str = z.string(),
  strings = z.array(str).default([]);
const point = z.object({ x: z.number(), y: z.number(), z: z.number() });
const area = z.object({ position: point, outline: z.array(point).optional() });
const locations = z.object({ map: str, positions: z.array(point) });
const objective = z.object({
  id,
  description: str,
  count: z.number().nullish(),
  optional: z.boolean(),
  foundInRaid: z.boolean().nullish(),
  items: strings,
  questItem: str.optional(),
  markerItem: str.optional(),
  item: str.optional(),
  maps: strings,
  requiredKeys: z.array(strings).default([]),
  zones: z.array(area.extend({ map: str })).default([]),
  possibleLocations: z.array(locations).default([]),
});
const mission = z.object({
  id,
  name: str,
  trader: str,
  map: str.nullable(),
  wikiLink: str.optional(),
  kappaRequired: z.boolean(),
  minPlayerLevel: z.number().nullish(),
  experience: z.number().nullish(),
  taskRequirements: z
    .array(z.object({ task: str, status: strings }))
    .default([]),
  neededKeys: z.array(z.object({ map: str, keys: strings })).default([]),
  objectives: z.array(objective),
});
const gameMap = z.object({
  id,
  name: str,
  normalizedName: str,
  extracts: z.array(
    area.extend({ name: str, faction: str.default('陣営不明') }),
  ),
  transits: z.array(area.extend({ map: str, description: str })),
  locks: z.array(area.extend({ key: str })),
  hazards: z.array(area.extend({ name: str, hazardType: str })),
  bosses: z.array(
    z.object({
      mob: str,
      spawnLocations: z.array(z.object({ positions: z.array(point) })),
    }),
  ),
});
const dict = z.record(str, str);
export const resources = [
  'maps',
  'tasks',
  'maps_ja',
  'tasks_ja',
  'traders_ja',
  'items_ja',
] as const;
type Responses = Record<string, unknown>;
export function normalize(raw: Responses): Catalog {
  const maps = Object.values(
    z.object({ maps: z.record(str, gameMap) }).parse(raw.maps).maps,
  );
  const tasks = Object.values(
    z.object({ tasks: z.record(str, mission) }).parse(raw.tasks).tasks,
  );
  if (!maps.length || !tasks.length) throw Error('empty');
  const mj = dict.parse(raw.maps_ja),
    tj = dict.parse(raw.tasks_ja),
    tr = dict.parse(raw.traders_ja),
    ij = dict.parse(raw.items_ja);
  const item = (key: string) => ij[key + ' Name'] || tj[key + ' Name'] || key;
  const titles = new Map(
    maps.map((m) => [m.id, mj[m.name] || m.normalizedName]),
  );
  const spots: Spot[] = [];
  const add = (
    into: Spot[],
    mapId: string,
    layer: Spot['layer'],
    title: string,
    a: z.infer<typeof area>,
    candidate = false,
    taskId?: string,
    floor?: string,
  ) => {
    if (!titles.has(mapId)) return;
    const valid = (p: z.infer<typeof point>) =>
      Math.abs(p.x) <= size / 2 && Math.abs(p.z) <= size / 2;
    if (valid(a.position))
      into.push({
        ...project(a.position),
        mapId,
        title,
        layer,
        candidate,
        taskId,
        floor,
        outline: a.outline?.every(valid) ? a.outline.map(project) : undefined,
      });
  };
  for (const m of maps) {
    for (const e of m.extracts)
      add(
        spots,
        m.id,
        'exit',
        (mj[e.name] || e.name) + ' · ' + e.faction,
        e,
        false,
        undefined,
        exitFloor(m.normalizedName, e.name),
      );
    for (const t of m.transits)
      add(
        spots,
        m.id,
        'transit',
        mj[t.description] || titles.get(t.map) || t.description,
        t,
      );
    for (const l of m.locks) add(spots, m.id, 'lock', item(l.key), l);
    for (const h of m.hazards)
      add(spots, m.id, 'danger', mj[h.name] || h.hazardType, h);
    for (const b of m.bosses)
      for (const l of b.spawnLocations)
        for (const position of l.positions)
          add(spots, m.id, 'boss', mj[b.mob] || b.mob, { position }, true);
  }
  const names = new Map(tasks.map((t) => [t.id, tj[t.name] || t.name]));
  const status: Record<string, string> = {
    complete: '完了',
    active: '受注中',
    failed: '失敗',
  };
  const missions = tasks.map((t) => {
    const spots: Spot[] = [],
      name = tj[t.name] || t.name,
      ids = new Set<string>(t.map ? [t.map] : []);
    const keys = new Set<string>();
    for (const group of t.neededKeys) {
      ids.add(group.map);
      group.keys.forEach((k) => keys.add(item(k)));
    }
    const goals = t.objectives.map((o) => {
      o.maps.forEach((m) => ids.add(m));
      for (const group of o.requiredKeys) keys.add(group.map(item).join(' / '));
      const title = tj[o.description] || o.description;
      for (const a of o.zones) {
        ids.add(a.map);
        add(spots, a.map, 'task', name + ' · ' + title, a, false, t.id);
      }
      for (const l of o.possibleLocations) {
        ids.add(l.map);
        for (const position of l.positions)
          add(
            spots,
            l.map,
            'task',
            name + ' · ' + title,
            { position },
            true,
            t.id,
          );
      }
      const items = [o.item, o.markerItem, o.questItem].flatMap((k) =>
        k ? [item(k)] : [],
      );
      if (o.items.length) items.push(o.items.map(item).join(' / '));
      return {
        id: o.id,
        name: title,
        count: Math.max(1, Math.ceil(o.count || 1)),
        optional: o.optional,
        foundInRaid: o.foundInRaid === true,
        items,
      };
    });
    const wiki = t.wikiLink?.startsWith(
      'https://escapefromtarkov.fandom.com/wiki/',
    )
      ? t.wikiLink
      : undefined;
    return {
      id: t.id,
      name,
      trader: tr[t.trader + ' Nickname'] || t.trader,
      kappa: t.kappaRequired,
      level: t.minPlayerLevel ?? undefined,
      xp: t.experience ?? undefined,
      prereqs: t.taskRequirements.map(
        (req) =>
          (names.get(req.task) ?? req.task) +
          ' · ' +
          req.status.map((k) => status[k] ?? k).join(' / '),
      ),
      keys: [...keys],
      wiki,
      goals,
      maps: [...ids],
      spots,
    };
  });
  return {
    updated: Date.now(),
    maps: maps.map((m) => ({
      id: m.id,
      name: titles.get(m.id)! + ' · ' + m.normalizedName,
      width: size,
      height: size,
      image: '',
    })),
    spots,
    missions,
  };
}
export async function download(mode: Mode) {
  const signal = AbortSignal.timeout(60000);
  const data = await Promise.all(
    resources.map(async (key) => {
      const res = await fetch('https://json.tarkov.dev/' + mode + '/' + key, {
        signal,
        credentials: 'omit',
        redirect: 'error',
      });
      if (!res.ok) throw Error('API');
      return [key, (await res.json()).data];
    }),
  );
  return normalize(Object.fromEntries(data));
}
