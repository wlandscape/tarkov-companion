/**
 * Corrections to the game data. On 2026-12-31 the keys, items, amounts and maps
 * of all 506 tasks were compared with the English wiki, and the exits with its
 * extraction tables. Each correction stops by itself as soon as the data no
 * longer holds the value that was wrong. See docs/DATA_SOURCES.md.
 */
interface Fix {
  /** Ids of the needed keys: what the data says, and what is right. */
  keys?: [data: string[], right: string[]];
  /** Ids of the maps: what the data says, and what is right. */
  maps?: [data: string[], right: string[]];
  /** The goal is reached through the way that leads to this map. */
  through?: string;
  note?: string;
}

const customs = '56f40101d2720b2a4d8b45d6',
  factory = '55f2d3fd4bdc2d5f408b4567',
  factoryNight = '59fc81d786f774390775787e',
  shoreline = '5704e554d2720bac5b8b456e',
  lighthouse = '5704e4dad2720bb55b8b4567',
  reserve = '5704e5fad2720bc05b8b4567',
  streets = '5714dc692459777137212e12',
  groundZero = '653e6760052c01c1c805532f',
  groundZero21 = '65b8d6f5cdde2479cb2a3125',
  labyrinth = '6733700029c367a3d40b02af',
  endOfLine = '6abfb97d7cf98258c40ebf11';
const knossos = '679b9716597ba2ed120c3d3f',
  overseer = '664d4b0103ef2c61246afb56',
  scienceOffice = '658199aa38c79576a2569e13';

const fixes: Record<string, Fix> = {
  // Golden Swag: the lighter goes into dorm room 303, not the trailer.
  '5979ef7986f77431307dc514': {
    keys: [['5913611c86f77479e0084092'], ['593aa4be86f77457f56379f8']],
  },
  // Chemical - Part 1: the key is handed over. It opens nothing on the way.
  '5979fc2686f77426d702a0f2': { keys: [['5780cfa52459777dfb276eb1'], []] },
  // Vitamins: the container is on Factory only. The key is for Shoreline.
  '5b478f6886f774464201225a': {
    keys: [['5a0dc95c86f77452440fc675'], []],
    maps: [
      [factory, factoryNight, shoreline],
      [factory, factoryNight],
    ],
  },
  // Saving the Mole
  '6575a64d3fc09bdfb38b713d': { keys: [[], [scienceOffice]] },
  '65817fbbb454159976c91917': { keys: [[], [scienceOffice]] },
  // Between Two Fires
  '6658eb28849643547f210708': { keys: [[], [overseer]] },
  '664fd7aba8d870609d099fed': { keys: [[], [overseer]] },
  // Health Care Privacy - Part 6
  '6a6070549ba7daf0a3ca7ae9': { keys: [[], ['5efde6b4f5448336730dbd61']] },
  // Debtor
  '6a5a9710671cbfe928bbfde2': { keys: [[], ['63a39fc0af870e651d58e6ae']] },
  // Hidden Layer
  '67dbdd4d6a2e4b8e002b647d': { keys: [[], [knossos]] },
  // Offensive Reconnaissance: the data marks the middle of The Labyrinth.
  '67dbe0f532ff08bfa13237a8': {
    keys: [[], [knossos]],
    maps: [[labyrinth], [shoreline]],
    through: labyrinth,
  },
  // Following the Bread Crumbs
  '639ae49a5e3c9b787264d675': {
    keys: [[], ['5c1e2a1e86f77431ea0ea84c']],
    note: '出現場所によっては鍵は不要',
  },
  // Against the Conscience - Part 1: the key lies on another map.
  '67e6b531ca71d03c35350b31': { maps: [[], [shoreline]] },
  // Work Smarter
  '675c1cf4a757ddd00404f0a6': {
    maps: [[customs, labyrinth, endOfLine], [customs]],
  },
  // Counteraction
  '61a61c085d06a344766f3a29': {
    maps: [
      [lighthouse, groundZero, groundZero21, shoreline, streets],
      [lighthouse, groundZero, groundZero21, reserve, shoreline, streets],
    ],
  },
};

interface Raw {
  id: string;
  requiredKeys?: string[][] | null;
  maps?: string[] | null;
  zones?: { map: string }[] | null;
  possibleLocations?: { map: string }[] | null;
}
const same = (a: string[], b: string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** The goal with its corrections, and which keys turned out to be wrong. */
export function correct<T extends Raw>(goal: T) {
  const fix = fixes[goal.id],
    keys = (goal.requiredKeys ?? []).flat(),
    maps = goal.maps ?? [];
  const byKey = fix?.keys && same(keys, fix.keys[0]) ? fix.keys[1] : undefined,
    byMap = fix?.maps && same(maps, fix.maps[0]) ? fix.maps[1] : undefined;
  const on = (place: { map: string }) => !byMap || byMap.includes(place.map);
  return {
    goal: {
      ...goal,
      requiredKeys: byKey ? byKey.map((k) => [k]) : goal.requiredKeys,
      maps: byMap ?? goal.maps,
      zones: goal.zones?.filter(on),
      possibleLocations: goal.possibleLocations?.filter(on),
    } as T,
    fixed: !!(byKey ?? byMap),
    wrong: byKey ? keys.filter((k) => !byKey.includes(k)) : [],
    through: byMap ? fix?.through : undefined,
    note: byKey ? fix?.note : undefined,
  };
}

/** Marks the exits that a PMC and a Scav leave through together. */
export const coop = 'PMCとScavが一緒に脱出する必要があります';
const flare =
    '現地で緑の信号弾を打ち上げます（RSP-30、または信号拳銃と26x75mm弾）',
  climb = 'Red Rebelとパラコードが必要です。アーマーを着ていると使えません',
  lit = '現地に緑の発炎筒が灯っているときだけ使えます',
  light = 'バックパックを背負っていると使えません',
  car =
    '料金は1人分で、イベント中は変わることがあります。1レイドに1回、4人まで乗れます',
  maybe = '車がないレイドもあります';
const gate = 'Factory 非常口の鍵が必要です';

/**
 * Conditions of exits that the data leaves out or only hints at, by the name
 * that the game uses inside.
 */
export const exitNeeds: Record<string, string[]> = {
  Cellars: [gate],
  'Gate m': [gate],
  ex_customs_coop_boiler: [coop],
  ex_customs_pmc_auto: [car, maybe],
  ex_customs_pmc_flare: [flare],
  ex_customs_pmc_gasstation: [lit],
  ex_customs_pmc_zb1013: [
    '倉庫4のレバーを操作します。扉を開けるにはZB-1013の鍵が必要です',
  ],
  'South V-Ex': [car, maybe],
  'Factory Gate': [coop],
  wood_sniper_exit: [flare],
  'RUAF Gate': [lit],
  'ZB-014': [lit, 'ZB-014の鍵が必要です'],
  'ZB-016': [lit],
  Alpinist_light: [climb],
  ' V-Ex_light': [car, maybe],
  tunnel_shared: [coop],
  RedRebel_alp: [climb],
  'Pier Boat': [lit],
  'Shorl_V-Ex': [car],
  Smugglers_Trail_coop: [coop],
  Alpinist: [climb],
  EXFIL_Bunker: [
    'ホワイトポーン兵舎の西にある小屋でレバーを操作すると、4分間開きます',
  ],
  EXFIL_Bunker_D2: [
    '地下のレバーで電源を入れてから、扉の横にあるボタンを押します',
  ],
  EXFIL_ScavCooperation: [coop],
  EXFIL_vent: [light],
  ex_interchange_pmc_sniper: [flare],
  ex_interchange_pmc_auto: [car, maybe],
  ex_interchange_pmc_saferoom: [
    '発電所で電源を入れ、Burger Spotのトイレを流してから、オブジェクト #11SR のキーカードを使います',
  ],
  ex_interchange_coop_basement: [coop],
  E8_yard: [lit],
  E9_sniper: [flare],
  Exit_E10_coop: [coop],
  E7_car: [car, maybe],
  Sniper_exit: [flare],
  Sandbox_VExit: [car],
  Scav_coop_exit: [coop],
  lab_Elevator_Cargo: ['地下のG1の部屋で電源を入れます'],
  lab_Elevator_Main: ['地下のR4の向かいで電源を入れます'],
  lab_Elevator_Med: ['地下のG6の部屋で電源を入れます'],
  lab_Hangar_Gate: ['格納庫2階のB24でゲートを開けます'],
  lab_Parking_Gate: ['2階のY21でゲートを開けます'],
  lab_Under_Storage_Collector: [
    '地下のB1にあるスイッチで水を抜きます（約80秒）',
  ],
  lab_Vent: [light],
  labir_exit: ['レイド開始から15分後に開きます'],
  Heli: [flare],
};
/** Trains leave at another time on each map. */
export const trains: Record<string, string> = {
  lighthouse: '列車は残り20〜15分に到着し、7分後に出発します',
  reserve: '列車は残り16〜12分に到着し、7分後に出発します',
};
