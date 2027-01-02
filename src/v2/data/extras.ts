import type { Danger, Foe, Goods, Hazard, Lever, Loot, Spot } from '../types';
import hideout from './hideout.json';
import { hauls } from './loot';
import { places } from './places';

interface World {
  x: number;
  y: number;
  z: number;
}
/** Turns a place in the world into a place on the map, or into nothing. */
type At = (position: World, title: string, outline?: World[] | null) => Spot[];

// The data has these names in English only. Key: the part of the name that
// tells the switches of a map apart. Checked against the exits they belong to
// and against the English wiki. Those of one exit are in the order of use.
const levers: [
  map: string,
  part: string,
  name: string,
  does: string,
  /** Name of the exit in the data that cannot be used without it. */
  exit?: string,
  /** Where it is, for when the data does not have it. */
  position?: World,
][] = [
  [
    'customs',
    'DesignStuff_00034',
    '{exit}の電源',
    '電源を入れると、脱出地点「{exit}」を使えるようになります',
    'ex_customs_pmc_zb1013',
  ],
  [
    'lighthouse',
    'OuterSwitcher',
    'Lightkeeperの扉のスイッチ（外側）',
    'Lightkeeperがいる灯台の扉を操作します',
    undefined,
    { x: 445.3, y: 33.4, z: 457.6 },
  ],
  [
    'lighthouse',
    'InnerSwitcher',
    'Lightkeeperの扉のスイッチ（内側）',
    'Lightkeeperがいる灯台の扉を操作します',
    undefined,
    { x: 444.6, y: 33.4, z: 457.6 },
  ],
  [
    'reserve',
    'autoId_00632',
    '{exit}の電源',
    '電源を入れると、脱出地点「{exit}」が4分間開きます。車両基地にレイダーが出現することがあります',
    'EXFIL_Bunker',
  ],
  [
    'reserve',
    'D2_LEVER',
    'D-2の電源',
    '電源を入れると、脱出地点「{exit}」の扉のボタンを使えるようになります。地下壕の司令部にレイダーが出現することがあります',
    'EXFIL_Bunker_D2',
  ],
  [
    'reserve',
    'GatesButton',
    'D-2の扉のボタン',
    'D-2の電源を入れたあとに押すと、脱出地点「{exit}」の扉が開きます',
    'EXFIL_Bunker_D2',
  ],
  [
    'interchange',
    '00055',
    'モールの主電源',
    '電源を入れると、モール全体の照明がつきます。脱出地点「{exit}」にも必要です',
    'ex_interchange_pmc_saferoom',
  ],
  [
    'interchange',
    '00058',
    '警報のスイッチ（Kiba以外）',
    '鳴っている店の警報を止めます',
  ],
  ['interchange', '00059', '警報のスイッチ', '鳴っている店の警報を止めます'],
  [
    'interchange',
    '00064',
    'Burger Spotのトイレの小便器',
    'モールの主電源を入れてから水を流すと、脱出地点「{exit}」に使うカードの読み取り機が出てきます',
    'ex_interchange_pmc_saferoom',
  ],
  [
    'interchange',
    '00060',
    '{exit}のボタン',
    '脱出地点「{exit}」の扉を内側から施錠し、脱出を始めます',
    'ex_interchange_pmc_saferoom',
  ],
  [
    'interchange',
    '00061',
    'Object 14のコンテナのレバー',
    'Object 14のコンテナを開けます',
  ],
  [
    'interchange',
    'Basement_reserve',
    '14-4 KORDのレバー',
    '発電所の地下にあるサーバー室の冷却装置を動かします',
  ],
  [
    'the-lab',
    '00409_power',
    '医療区画エレベーターの電源',
    '電源を入れると、医療区画エレベーターで脱出できるようになります',
    'lab_Elevator_Med',
  ],
  [
    'the-lab',
    '00410_call',
    '医療区画エレベーターの呼び出しボタン',
    '電源を入れたあとに押すと、エレベーターが来ます',
    'lab_Elevator_Med',
  ],
  [
    'the-lab',
    '00412_floor',
    '医療区画エレベーターの脱出ボタン',
    '中で押すと脱出が始まります',
    'lab_Elevator_Med',
  ],
  [
    'the-lab',
    '00404_Power',
    'メインエレベーターの電源',
    '電源を入れると、メインエレベーターで脱出できるようになります',
    'lab_Elevator_Main',
  ],
  [
    'the-lab',
    '00405_call',
    'メインエレベーターの呼び出しボタン',
    '電源を入れたあとに押すと、エレベーターが来ます',
    'lab_Elevator_Main',
  ],
  [
    'the-lab',
    '00408_floor',
    'メインエレベーターの脱出ボタン',
    '中で押すと脱出が始まります',
    'lab_Elevator_Main',
  ],
  [
    'the-lab',
    'autoId_00007',
    '貨物エレベーターの電源',
    '電源を入れると、貨物エレベーターで脱出できるようになります',
    'lab_Elevator_Cargo',
  ],
  [
    'the-lab',
    '00402_call',
    '貨物エレベーターの呼び出しボタン',
    '電源を入れたあとに押すと、エレベーターが来ます',
    'lab_Elevator_Cargo',
  ],
  [
    'the-lab',
    '00403_floor',
    '貨物エレベーターの脱出ボタン',
    '中で押すと脱出が始まります',
    'lab_Elevator_Cargo',
  ],
  [
    'the-lab',
    'autoId_00632',
    '格納庫ゲートのスイッチ',
    '脱出地点の格納庫ゲートを開けます',
    'lab_Hangar_Gate',
  ],
  [
    'the-lab',
    'autoId_00014',
    '駐車場ゲートのスイッチ',
    '脱出地点の駐車場ゲートを開けます',
    'lab_Parking_Gate',
  ],
  [
    'the-lab',
    '00415_Pump',
    '下水管の水位のスイッチ',
    '水を抜くと、脱出地点「{exit}」を使えるようになります。水が引くまで約80秒かかります',
    'lab_Under_Storage_Collector',
  ],
  ['the-lab', '00418_Disable', '警報のスイッチ', '警報を止めます'],
  [
    'the-lab',
    'Use_reserve_electric',
    '隔離区画の電源',
    '隔離区画の電源を入れます',
  ],
  ['the-labyrinth', 'button_12', '炎の罠のスイッチ', '炎が出る罠を止めます'],
  ['the-labyrinth', 'button_13', '毒の池のスイッチ', '毒の池の水を抜きます'],
  ['the-labyrinth', 'traps_01', '散弾銃の罠のスイッチ', '散弾銃の罠を止めます'],
  [
    'the-labyrinth',
    'traps_04',
    '毒の水たまりの罠のスイッチ',
    '毒の水たまりの罠を止めます',
  ],
  ['the-labyrinth', 'valve_01', '蒸気の罠のバルブ', '蒸気が出る罠を止めます'],
  [
    'the-labyrinth',
    'Gaz_cutter',
    '溶接された扉',
    'ガスバーナーで切って開けます',
  ],
  ['the-labyrinth', 'Interactive_button', '警報のスイッチ', '警報を止めます'],
  // The only switch there. The wiki has the drain in the control room.
  [
    'end-of-the-line',
    'DesignStuff_00000',
    '制御室の排水スイッチ',
    '水を抜くと、脱出地点「{exit}」を使えるようになります',
    'eol_water_exit',
  ],
];

/** The switches that are of use. The data has dozens of others, which are parts
 *  of a door or an event and do not say what they do. */
export function leversOf(
  key: string,
  rows: { name: string; position: World }[],
  nameOf: (exit: string) => string,
  at: At,
): Lever[] {
  // The Lab has the same rooms in the dark.
  const all = levers.filter(([map]) => map === key.replace(/-dark$/, ''));
  const own = (name: string) => all.find(([, part]) => name.includes(part));
  return all.flatMap((lever) => {
    const [, , name, does, exit, position] = lever,
      found = rows.filter((row) => own(row.name) === lever);
    const opens = exit && nameOf(exit),
      fill = (text: string) => text.replace('{exit}', opens ?? '');
    return [...found, ...(!found.length && position ? [{ position }] : [])]
      .flatMap((row) => at(row.position, fill(name)))
      .map((p) => ({ ...p, does: fill(does), opens }));
  });
}

const sizeOf = (outline: World[] = []) => {
  const side = (v: number[]) => Math.max(...v) - Math.min(...v);
  return outline.length
    ? Math.max(side(outline.map((p) => p.x)), side(outline.map((p) => p.z)))
    : 0;
};
/** Areas of one kind that lie this close together share one mark. */
const reach: Record<Danger, number> = {
  mine: 130,
  claymore: 70,
  border: 170,
  mortar: 0,
  trap: 12,
  sniper: 0,
};

export function hazardsOf(
  rows: { hazardType: string; position: World; outline?: World[] | null }[],
  shells: { position: World; outline?: World[] | null }[],
  spawns: { position: World; zoneName?: string | null; categories: string[] }[],
  at: At,
): Hazard[] {
  const all: { kind: Danger; position: World; outline?: World[] | null }[] = [
    ...rows.map((h) => ({
      ...h,
      kind:
        h.hazardType === 'sniper'
          ? ('border' as const)
          : h.hazardType !== 'minefield'
            ? ('trap' as const)
            : // A mine field is wide. Single mines facing a path are claymores.
              sizeOf(h.outline ?? []) <= 13
              ? ('claymore' as const)
              : ('mine' as const),
    })),
    ...shells.map((a) => ({ ...a, kind: 'mortar' as const })),
    // Zones with "season" in their name are only in use during an event.
    ...spawns
      .filter(
        (s) =>
          s.categories.includes('sniper') &&
          /snip|highrocks/i.test(s.zoneName ?? '') &&
          !/season/i.test(s.zoneName ?? ''),
      )
      .map((s) => ({ position: s.position, kind: 'sniper' as const })),
  ];
  const marks = new Map<(typeof all)[number], number>();
  const left = new Set(all);
  while (left.size) {
    // The one with the most others around it speaks for all of them.
    let best = { of: [...left][0]!, near: [] as typeof all };
    for (const a of left) {
      const near = [...left].filter(
        (b) =>
          b.kind === a.kind &&
          Math.hypot(
            b.position.x - a.position.x,
            b.position.z - a.position.z,
          ) <= reach[a.kind],
      );
      if (near.length > best.near.length) best = { of: a, near };
    }
    marks.set(best.of, best.near.length);
    for (const a of best.near) left.delete(a);
  }
  return all.flatMap((a) =>
    at(a.position, '', a.outline).map((p) => ({
      ...p,
      kind: a.kind,
      n: marks.get(a),
    })),
  );
}

interface Spawn {
  mob: string;
  spawnChance?: number | null;
  spawnTime?: number | null;
  spawnTrigger?: string | null;
  spawnLocations: { name?: string | null; positions: World[] }[];
  escorts?:
    | {
        mob: string;
        amount?: { count: number; chance: number }[] | null;
      }[]
    | null;
}
const middle = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
/** The spawn position closest to the middle of its zone. */
export function heart(positions: World[]) {
  const cx = middle(positions.map((p) => p.x)),
    cz = middle(positions.map((p) => p.z)),
    away = (p: World) => Math.hypot(p.x - cx, p.z - cz);
  return positions.reduce((a, p) => (away(p) < away(a) ? p : a));
}
/** Maps for which the wiki gives the hours of cultists. */
const nightly = [
  'customs',
  'woods',
  'shoreline',
  'ground-zero',
  'ground-zero-21',
];
const percent = (chance: number) => Math.round(chance * 100) + '%';
const guard = /guard|護衛|follower/i;

/**
 * Enemies by name and place. Spawns of the same enemies at the same place are
 * told apart only by their chance, so they become lines of one entry.
 */
export function foesOf(
  key: string,
  rows: Spawn[],
  nameOf: (mob: string) => string,
  at: At,
): Foe[] {
  const groups = new Map<string, { name: string; row: Spawn; rows: Spawn[] }>();
  for (const row of rows) {
    // Santa Claus is no enemy, and some entries are switched off.
    if (!row.spawnChance || row.mob === 'gifter') continue;
    const where = row.spawnLocations.filter((l) => l.positions.length);
    if (!where.length && (row.spawnTime ?? 0) > 9000) continue;
    const name = nameOf(row.mob),
      id =
        name +
        '/' +
        where
          .map((l) => l.name)
          .sort()
          .join('/');
    const group = groups.get(id) ?? { name, row, rows: [] };
    group.rows.push(row);
    groups.set(id, group);
  }
  /** Nobody knows from the data what starts these. */
  const waits = (r: Spawn) => (r.spawnTime ?? 0) > 9000 || !!r.spawnTrigger;
  const sureOf = (r: Spawn) => (r.spawnChance ?? 0) >= 1 && !waits(r);
  const names = places[key] ?? {};
  return [...groups.values()].map(({ name, row, rows }) => {
    const where = row.spawnLocations.filter((l) => l.positions.length),
      sure = rows.some(sureOf);
    const spots = where.flatMap((l) =>
      at(heart(l.positions), name).map((p) => ({
        ...p,
        candidate: where.length > 1,
      })),
    );
    const sentence = (r: Spawn) => {
      let low = 1,
        high = 1;
      const guards = new Map<string, [number, number]>(),
        friends: string[] = [];
      for (const e of r.escorts ?? []) {
        const counts = (e.amount ?? [])
          .filter((a) => a.chance > 0)
          .map((a) => a.count);
        const min = Math.min(...counts, Infinity),
          max = Math.max(...counts, 0);
        if (!max) continue;
        const other = nameOf(e.mob);
        if (other === name) {
          low += min;
          high += max;
        } else if (max === 1 && !guard.test(other)) {
          friends.push(other);
        } else {
          const who = guard.test(other) ? '護衛' : other,
            [a, b] = guards.get(who) ?? [0, 0];
          guards.set(who, [a + min, b + max]);
        }
      }
      const range = (a: number, b: number) =>
        (a === b ? a : a + '〜' + b) + '人';
      const time = r.spawnTime ?? 0;
      return [
        high > 1 || (!guards.size && !friends.length) ? range(low, high) : '',
        ...[...guards].map(([who, n]) => who + range(...n)),
        friends.length ? friends.join('、') + 'も一緒' : '',
        r.spawnTrigger
          ? 'スイッチや警報の操作で出現'
          : time > 9000
            ? 'レイド中の出来事で出現'
            : time > 60
              ? '開始から約' + Math.round(time / 60) + '分後'
              : '',
      ]
        .filter(Boolean)
        .join('、');
    };
    // The same sentence with another chance is another group of them.
    const seen = new Map<string, number>();
    for (const r of [...rows].sort(
      (a, b) =>
        Number(sureOf(b)) - Number(sureOf(a)) ||
        (b.spawnChance ?? 0) - (a.spawnChance ?? 0),
    )) {
      const text =
        (sureOf(r) ? '確定' : '確率' + percent(r.spawnChance!)) +
        '：' +
        sentence(r);
      seen.set(text, (seen.get(text) ?? 0) + 1);
    }
    const rowsText = [...seen].map(
      ([text, n]) => text + (n > 1 ? '（' + n + '組）' : ''),
    );
    const known = where.flatMap((l) => names[l.name ?? ''] ?? []),
      all = new Set(known).size === where.length;
    return {
      name,
      sure,
      // Cultists come from 22 to 7 o'clock, says the wiki.
      ...(/^sectant/i.test(row.mob) &&
        nightly.includes(key) && { time: '22:00〜7:00' }),
      chance: Math.max(...rows.map((r) => (waits(r) ? 0 : r.spawnChance!))),
      spots,
      lines: [
        // A single chance is written beside the name already.
        ...(rowsText.length > 1
          ? rowsText
          : [rowsText[0]!.replace(/^.*?：/, '')].filter((t) => t !== '1人')),
        !where.length
          ? '出現する場所は、データにありません。'
          : where.length > 1
            ? '出現する場所：' +
              (known.length
                ? [...new Set(known)].join('、') + (all ? '' : 'など')
                : '') +
              (known.length ? '（' : '') +
              where.length +
              'か所のうち1か所' +
              (known.length ? '）' : '')
            : known.length
              ? '出現する場所：' + known[0]
              : '',
      ].filter(Boolean),
    };
  });
}

const goodsOf: Record<string, Goods> = {
  safe: 'safe',
  'bank-safe': 'safe',
  'pc-block': 'pc',
  'weapon-box': 'weapon',
  toolbox: 'tool',
  medcase: 'medical',
  medbag: 'medical',
  'medical-supply-crate': 'supply',
  'technical-supply-crate': 'supply',
  'ration-supply-crate': 'supply',
};
const wanted = new Set<string>(hideout);

export function lootOf(
  key: string,
  containers: { position: World; kind?: string }[],
  loose: { position: World; items: string[] }[],
  at: At,
): Loot[] {
  // At some spots nearly anything can lie. Those say nothing about a place.
  const parts = loose.filter(
    ({ items }) =>
      items.filter((i) => wanted.has(i)).length >=
      Math.max(1, items.length * 0.3),
  );
  return (hauls[key] ?? []).flatMap(([name, x, z, radius, by, note]) => {
    const inside = ({ position: p }: { position: World }) =>
      Math.hypot(p.x - x, p.z - z) <= radius;
    const has: Loot['has'] = {},
      found: NonNullable<Loot['parts']> = [];
    const keep = (kind: Goods, p: World) =>
      found.push(...at(p, '').map((spot) => ({ kind, spot })));
    for (const c of containers) {
      const goods = goodsOf[c.kind ?? ''];
      if (!goods || !inside(c)) continue;
      has[goods] = (has[goods] ?? 0) + 1;
      keep(goods, c.position);
    }
    const loose = parts.filter(inside);
    if (loose.length) has.hideout = loose.length;
    for (const p of loose) keep('hideout', p.position);
    const round = Array.from({ length: 32 }, (_, i) => ({
      x: x + radius * Math.cos((i * Math.PI) / 16),
      y: 0,
      z: z + radius * Math.sin((i * Math.PI) / 16),
    }));
    return at({ x, y: 0, z }, name, round).map((p) => ({
      ...p,
      // The place has an extent and maybe several floors, so it has no height.
      altitude: undefined,
      has,
      parts: found,
      by,
      note,
    }));
  });
}
