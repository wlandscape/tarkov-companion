/**
 * Corrections to the game data. On 2026-12-31 the keys, items, amounts and maps
 * of all 506 tasks were compared with the English wiki, and the exits with its
 * extraction tables. Each correction stops by itself as soon as the data no
 * longer holds the value that was wrong. See docs/DATA_SOURCES.md.
 */
import type { Way } from '../types';

interface Fix {
  /** Ids of the needed keys: what the data says, and what is right. Any key
   *  of an inner list will do. */
  keys?: [data: string[], right: (string | string[])[]];
  /** Ids of the maps: what the data says, and what is right. */
  maps?: [data: string[], right: string[]];
  /** The goal is reached through the way that leads to this map. */
  through?: string;
  /** Where it is, for goals without any place in the data. */
  at?: { map: string; points: [x: number, height: number, z: number][] };
  /** These enemies carry it. Also only used without a place in the data. */
  from?: string[];
  note?: string;
}

export const factory = '55f2d3fd4bdc2d5f408b4567',
  factoryNight = '59fc81d786f774390775787e';
/** The tutorial takes place on Ground Zero, without tasks or exits. */
export const tutorial = '68236e8153654e8c1200798a',
  groundZero = '653e6760052c01c1c805532f';
const customs = '56f40101d2720b2a4d8b45d6',
  lab = '5b0fc42d86f7744a585f9105',
  icebreaker = '69af492a4819ea4ba10a69c5',
  shoreline = '5704e554d2720bac5b8b456e',
  lighthouse = '5704e4dad2720bb55b8b4567',
  reserve = '5704e5fad2720bc05b8b4567',
  streets = '5714dc692459777137212e12',
  groundZero21 = '65b8d6f5cdde2479cb2a3125',
  labyrinth = '6733700029c367a3d40b02af',
  endOfLine = '6abfb97d7cf98258c40ebf11';
const knossos = '679b9716597ba2ed120c3d3f',
  overseer = '664d4b0103ef2c61246afb56',
  scienceOffice = '658199aa38c79576a2569e13';

const bridge = {
  note: 'チーム全員に、使用可能な状態の無線送信機が必要',
};
/** The smugglers' base on Shoreline. The key always lies at one of these. */
const smugglers: Fix['at'] = {
  map: shoreline,
  points: [
    [-655.8, -26.1, -247.9],
    [-623.8, -26.3, -238.6],
    [-635.2, -25.5, -222],
    [-653.3, -24.9, -237.3],
  ],
};
const one = (
  map: string,
  ...points: NonNullable<Fix['at']>['points']
): Fix => ({ at: { map, points } });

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
  '67e6b531ca71d03c35350b31': { maps: [[], [shoreline]], at: smugglers },
  '6834233fecd5cf3a440d8567': { maps: [[], [shoreline]], at: smugglers },
  // To the Light - The Other Side: one marked room on each map, any of them.
  '6a882691ba99684bb7ee794f': {
    keys: [
      [],
      [
        [
          '5d80c60f86f77440373c4ece',
          '5d80c62a86f7744036212b3f',
          '5ede7a8229445733cb4c18e2',
        ],
      ],
    ],
  },
  '6a8826a6bf5264603897739a': {
    keys: [[], [['63a3a93f8a56922e82001f5d', '64ccc25f95763a1ae376e447']]],
  },
  '6a8826b7496918fb7c186c54': { keys: [[], ['5780cf7f2459777de4559322']] },
  // The bridge to the lighthouse is mined for a group without transmitters.
  '63ab727b1287ef0b827d0c95': bridge,
  '63ab7189b4313a7bac606706': bridge,
  // The data has the place of the lighthouse only for the other task.
  '63ab6a89e842787ad2135719': {
    ...bridge,
    ...one(lighthouse, [442.23, 24.11, 460.69]),
  },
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
  // The data has no place for the goals from here on. The wiki tells them, and
  // the coordinates are those of the key, door or container that it names.
  // Back Door: the bunker exit behind the power supply.
  '608a94ae1a66564e74191fc6': one(reserve, [-121.48, -17, 172.25]),
  // Background Check: the jacket in dorm room 205.
  '5975de1f86f7744ca53b7c82': one(customs, [179.38, 3.92, 151.08]),
  // Chemical - Part 1: the key to dorm room 220.
  '5979fc5386f77426d702a0f3': one(
    customs,
    [615.7, 0.7, -95.5],
    [601.7, 5.9, -126.6],
    [576.7, 2.1, -139.8],
    [556.7, 1.9, -108.7],
    [488.2, 5.9, -139.1],
  ),
  // Ice Cream Cones: the key lies in a dorm of Customs, the bunker is on Woods.
  '5967938c86f77468cf5f9f54': {
    maps: [[], [customs]],
    ...one(customs, [193.96, 3.83, 174.82]),
  },
  // Reserve Expert: the gear lies in the armories that have to be checked.
  '6a6d0ec764f81ad96ce823eb': one(
    reserve,
    [-167.38, 3.64, 31.36],
    [-167.38, -2.12, 31.36],
    [-125.54, 3.64, 95.68],
    [-125.52, -2.12, 95.68],
  ),
  // Wiring the Vessel: the switches in the three rooms, as the data has them.
  '69e5593e3f425636f1d762d9': one(icebreaker, [-13.7, 17.2, 6.7]),
  '69e5594c6dd4d9e12fa3de0d': one(icebreaker, [1.1, 8.5, -16.1]),
  '69e559525afcf4e746e98e33': one(icebreaker, [14.1, 17.2, 7.4]),
  // Beneath The Streets: the way starts on Streets.
  '66aba85403e0ee3101042878': { maps: [[], [streets]], through: lab },
  // Things that only one enemy carries.
  '5d667a8e86f774131e206b46': { from: ['bossKilla'] },
  '5d2f464e498f71c8886f7656': { from: ['bossKojaniy'] },
  '6a6a23d5aeb55e4783230255': { from: ['bossGluhar'] },
  '60cfa590f81cc57f471718cc': { from: ['bossTagilla'] },
  '6a03343990ee160507db2294': { from: ['bossWedge'] },
  '69ce21e990144e437802b1e2': { from: ['pmcBotBlackDiv', 'bossBullyBlackDiv'] },
};

const day = '昼のみ',
  night = '夜のみ';
/** Hours that the data does not say, or only by the version of Factory. The
 *  wiki has "Exit Here" and "Factory Chief" without any, so they are missing. */
const hours: Record<string, string> = {
  // Viewer, Proper Comeback: "Can not be completed at night".
  '66d07fa69d373d977f437fe0': day,
  '66d080533a3c33d823a3477d': day,
  // Slaughterhouse, Escort, Sanitary Standards: "on daytime Factory".
  '63a9b3d7813bba58a50c9ee9': day,
  '60ec07bcd7b7cb55e94c1760': day,
  '6a576ccec23300f0309ab511': day,
  // Health Care Privacy - Part 5: "on night-time Factory".
  '5a6879be86f774284429b1bb': night,
  '5a687a1c86f7745f2152168c': night,
};
/** When a goal has to be done. Undefined for the many that have no hours. */
export function timeOf(goal: {
  id: string;
  timeFromHour?: number | null;
  timeUntilHour?: number | null;
  targetNames?: string[] | null;
}) {
  const from = goal.timeFromHour ?? 0,
    until = goal.timeUntilHour ?? 0,
    { targetNames: targets } = goal;
  if (from || until) return from + ':00〜' + until + ':00';
  // Cultists only come at night, says the wiki.
  if (targets?.length && targets.every((n) => /^sectant/i.test(n)))
    return '22:00〜7:00';
  return hours[goal.id];
}

interface Raw {
  id: string;
  requiredKeys?: string[][] | null;
  maps?: string[] | null;
  zones?: { map: string }[] | null;
  possibleLocations?: { map: string }[] | null;
}
const same = (a: string[], b: string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** Payback: the Japanese text does not say that it has to be one raid. */
const oneRaid = ['6397ae22e301557ae24cbfe7', '63a9ad4cc31b00242d28a99d'];
/** Goals that start over after a raid that went wrong. Only the text says so. */
export const isOnce = (id: string, text: string) =>
  oneRaid.includes(id) ||
  /1 ?回のレイド|一度 ?のレイド|(one|single) raid|without dying/i.test(text);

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
      requiredKeys: byKey ? byKey.map((k) => [k].flat()) : goal.requiredKeys,
      maps: byMap ?? goal.maps,
      zones: goal.zones?.filter(on),
      possibleLocations: goal.possibleLocations?.filter(on),
    } as T,
    fixed: !!(byKey ?? byMap),
    wrong: byKey ? keys.filter((k) => !byKey.flat().includes(k)) : [],
    through: byMap ? fix?.through : undefined,
    at: fix?.maps && !byMap ? undefined : fix?.at,
    from: fix?.from,
    note: byKey || !fix?.keys ? fix?.note : undefined,
  };
}

/** What an exit takes besides walking there: kinds, sentences and a few words
 *  for the map. All of it comes from the extraction tables of the wiki. */
interface Special {
  ways: Way[];
  text: string[];
  brief: string;
  /** What to do there, in this order. */
  steps?: string[];
  /** Where each of the steps is: the title of a switch, or nothing for the
   *  exit itself. */
  stops?: string[];
  /** What to bring. */
  bring?: string[];
  /** There are raids in which it cannot be used at all. */
  unsure?: boolean;
}
const all = (...list: Special[]): Special => ({
  ways: [...new Set(list.flatMap((s) => s.ways))],
  text: list.flatMap((s) => s.text),
  brief: list.flatMap((s) => s.brief || []).join('＋'),
  steps: list.flatMap((s) => s.steps ?? []),
  stops: list.flatMap((s) => s.stops ?? (s.steps ?? []).map(() => '')),
  bring: list.flatMap((s) => s.bring ?? []),
  unsure: list.some((s) => s.unsure) || undefined,
});
const as =
  (way: Way) =>
  (brief: string, ...text: string[]): Special => ({ ways: [way], text, brief });
/** An exit with several steps. */
const guided = (
  way: Way,
  brief: string,
  steps: string[],
  ...text: string[]
): Special => ({ ways: [way], text, brief, steps });
/** An exit that has to be opened somewhere else first. Each step comes with the
 *  title of its switch, unless it is done at the exit. */
const opened = (
  brief: string,
  steps: [step: string, at?: string][],
  ...text: string[]
): Special => ({
  ...guided(
    'power',
    brief,
    steps.map(([step]) => step),
    ...text,
  ),
  stops: steps.map(([, at = '']) => at),
});
/** A hint where the exit is, or what to watch out for. */
const hint = (...text: string[]): Special => ({ ways: [], text, brief: '' });
const bring = (way: Way, brief: string, things: string[], text: string) => ({
  ...as(way)(brief, text),
  bring: things,
});
const other = as('other');
const signal = 'RSP-30、または信号拳銃と26x75mm弾';
const coop = as('coop')(
    'PMCとScavで脱出',
    'PMCとScavが一緒に脱出する必要があります',
  ),
  flare: Special = {
    ...guided(
      'flare',
      '緑フレアを撃つ',
      [
        '脱出地点の範囲に入ります。画面の右下に通知が出ます',
        'その場で、緑のフレアを空へ撃ちます。十分な高さまで上がらないと開きません',
        '成功の通知が出たら、脱出できます',
      ],
      'フレアは、' + signal + 'です',
      'チームの1人が撃てば、全員が脱出できます',
    ),
    bring: ['緑のフレア（' + signal + '）'],
  },
  lit: Special = {
    ...as('lit')(
      '緑フレア点灯時のみ',
      '現地で緑のフレアが点灯しているレイドだけ使えます',
      '点灯していないときは、別の脱出地点へ向かってください',
    ),
    unsure: true,
  },
  climb = bring(
    'item',
    'Red Rebel＋パラコード',
    ['Red Rebel', 'パラコード'],
    'Red Rebelとパラコードが必要です。アーマーを着ていると使えません',
  ),
  gate = bring(
    'item',
    '非常口の鍵',
    ['Factory 非常口の鍵'],
    'Factory 非常口の鍵が必要です',
  ),
  light = other('バックパック不可', 'バックパックを背負っていると使えません'),
  parked = as('car')(
    '',
    '1レイドに1回、4人まで乗れます',
    '料金はScavカルマやイベントで変わります',
  ),
  car: Special = {
    ...parked,
    text: ['車がないレイドもあります', ...parked.text],
    unsure: true,
  },
  beyond = hint('車の先は、国境の狙撃手に撃たれる場所です'),
  raiders =
    'スイッチを操作すると、レイダーがその場所へ向かってくることがあります',
  lift = (name: string, power: string, where: string) =>
    opened(
      '電源',
      [
        [power + 'で、電源を入れます', name + 'の電源'],
        [where + 'で、エレベーターを呼びます', name + 'の呼び出しボタン'],
        ['中へ入り、ボタンを押します', name + 'の脱出ボタン'],
      ],
      raiders,
    );

/**
 * Conditions of exits that the data leaves out or only hints at, by the name
 * that the game uses inside.
 */
export const exitNeeds: Record<string, Special> = {
  Cellars: gate,
  'Gate m': gate,
  Gate_o: hint('2階の更衣室からも行けます'),
  ex_customs_coop_boiler: all(
    coop,
    hint('煙突が2本あるボイラー棟の地下にあります'),
  ),
  ex_customs_pmc_auto: car,
  ex_customs_pmc_flare: flare,
  ex_customs_pmc_gasstation: all(lit, hint('地下にあります')),
  ex_customs_pmc_trailerpark: hint('木の間にあります'),
  ex_customs_scav_trailerpark: hint('木の間にあります'),
  ex_customs_pmc_zb1013: all(
    opened('レバー', [
      ['クレーンのある区画の倉庫4で、レバーを操作します', 'ZB-1013の電源'],
      ['Scav拠点の地下へ移動し、ZB-1013の鍵で扉を開けます'],
    ]),
    { ...as('item')('鍵'), bring: ['ZB-1013 の鍵'] },
  ),
  'South V-Ex': all(car, beyond),
  'Factory Gate': all(coop, hint('橋の右側にあります')),
  wood_sniper_exit: flare,
  'RUAF Gate': lit,
  'ZB-014': all(
    lit,
    bring('item', '鍵', ['ZB-014 の鍵'], 'ZB-014の鍵が必要です'),
  ),
  'ZB-016': lit,
  'un-sec': hint('ゲートの先は、国境の狙撃手に撃たれる場所です'),
  'UN Roadblock': hint('コンテナの先は、国境の狙撃手に撃たれる場所です'),
  Alpinist_light: climb,
  ' V-Ex_light': all(car, beyond),
  tunnel_shared: all(
    coop,
    hint('脱出できるのは、トンネルに入って左側にある部屋の中です'),
  ),
  RedRebel_alp: climb,
  'Pier Boat': lit,
  'Shorl_V-Ex': all(parked, beyond),
  Smugglers_Trail_coop: coop,
  Alpinist: climb,
  EXFIL_Bunker: opened(
    'レバー',
    [
      [
        '兵舎（ホワイトポーン）の西にある小屋で、レバーを操作します。サイレンが鳴ります',
        'Bunker Hermetic Doorの電源',
      ],
      ['4分以内に「Bunker Hermetic Door」へ移動し、中へ入って脱出します'],
    ],
    'レバーを操作すると、列車の操車場にレイダーが出現することがあります',
  ),
  EXFIL_Bunker_D2: opened(
    '電源＋ボタン',
    [
      ['地下壕へ入り、司令部のレバーで電源を入れます', 'D-2の電源'],
      [
        '「D-2」まで移動し、スライド扉の横の壁にあるボタンを押します',
        'D-2の扉のボタン',
      ],
      ['扉が開いたら、中へ入って脱出します'],
    ],
    'レバーを操作すると、地下壕の司令部にレイダーが出現することがあります',
  ),
  EXFIL_ScavCooperation: coop,
  EXFIL_vent: light,
  ex_interchange_pmc_sniper: flare,
  ex_interchange_pmc_auto: all(car, beyond),
  ex_interchange_pmc_saferoom: all(
    opened('電源', [
      ['発電所で電源を入れます', 'モールの主電源'],
      [
        '「Burger Spot」のトイレで、小便器の水を流します',
        'Burger Spotのトイレの小便器',
      ],
      ['現れたカードリーダーに、オブジェクト #11SR のキーカードを通します'],
      ['中へ入り、扉の横のボタンで扉を閉めます', 'Saferoom Exfilのボタン'],
    ]),
    { ...as('item')('キーカード'), bring: ['オブジェクト #11SR のキーカード'] },
  ),
  ex_interchange_coop_basement: coop,
  E1: hint('レストラン「ベルーガ」3階のバーの裏にあります'),
  E8_yard: lit,
  E9_sniper: flare,
  Exit_E10_coop: all(coop, hint('Pinewoodホテルの北東の階段にあります')),
  E7_car: all(car, beyond),
  scav_e8: hint('クリモフ商業施設の東側の階段、1階にあります'),
  scav_e5: hint('博物館の建物の中庭にあります'),
  Nakatani_stairs_free_exit: hint('Nakataniのビルの地下にあります'),
  Sniper_exit: all(
    flare,
    hint('黄色いバスに寄りかかったScavの死体から、緑のフレアを1本入手できます'),
  ),
  Sandbox_VExit: all(parked, beyond),
  Scav_coop_exit: coop,
  lab_Elevator_Cargo: lift(
    '貨物エレベーター',
    '地下のG1の部屋',
    '2階のG21の向かい',
  ),
  lab_Elevator_Main: lift(
    'メインエレベーター',
    '地下のR4の向かい',
    '地下のR6とR8の間の廊下',
  ),
  lab_Elevator_Med: lift(
    '医療区画エレベーター',
    '地下のG6の部屋',
    '地下のG3とG4の間',
  ),
  lab_Hangar_Gate: opened(
    'スイッチ',
    [
      ['格納庫2階のB24で、ゲートを開けます', '格納庫ゲートのスイッチ'],
      ['B11のゲートから脱出します'],
    ],
    raiders,
  ),
  lab_Parking_Gate: opened(
    'スイッチ',
    [
      ['2階のY21（R22の隣）で、ゲートを開けます', '駐車場ゲートのスイッチ'],
      ['Y11のゲートから脱出します'],
    ],
    raiders,
  ),
  lab_Under_Storage_Collector: opened(
    'スイッチ',
    [
      [
        '地下のB1へ入り、左側のスイッチで水を抜きます（約80秒）',
        '下水管の水位のスイッチ',
      ],
      ['水が引いたら、部屋の右側から脱出します'],
    ],
    raiders,
  ),
  lab_Vent: all(light, hint('地下のG1とG8の間の廊下、G7の隣にあります')),
  labir_exit: other('開始15分後から', 'レイド開始から15分後に開きます'),
  'Zubr Boat': {
    ...guided(
      'item',
      '埠頭の鍵',
      [
        '埠頭のドアの鍵で、埠頭への扉を開けます',
        '埠頭に着くと、脱出までの3分が始まります。船に乗って待ちます',
      ],
      '地図のアイコンは、埠頭への扉の位置です。船はその先にあります',
      '座席は、レイドの開始人数が3人までなら3席、4人なら3〜4席、5人なら4〜5席です',
      '「Secure container Alpha-1 with TerraGroup evidence」を持ち込んだ人は、身に着けている必要があります',
    ),
    bring: ['埠頭のドアの鍵'],
  },
  Heli: {
    ...flare,
    steps: [
      ...flare.steps!.slice(0, 2),
      '少し待つと、ヘリコプターが到着します',
    ],
    text: flare.text.slice(0, 1),
  },
  eol_water_exit: all(
    opened('排水', [
      ['駅の制御室で、水を抜きます', '制御室の排水スイッチ'],
      ['トラックの物流区画の隅にある小さなトンネルへ入り、階段を下ります'],
    ]),
    light,
  ),
};
/**
 * Exits that the wiki lists and the data does not have. The boat of Terminal
 * stands for the door to its pier, as that is where the data knows a place.
 */
export const extraExits: Record<
  string,
  { name: string; position: { x: number; y: number; z: number } }[]
> = {
  terminal: [
    { name: 'Zubr Boat', position: { x: -258.76, y: -59.25, z: 340.88 } },
  ],
};

/** Exits in the data that the extraction tables of the wiki do not list. */
const unlisted = [
  'customs/Old Road Gate',
  'customs/RUAF Roadblock_scav',
  'customs/Sniper Roadblock',
  'customs/Factory Shacks',
  'customs/Warehouse 4',
  'customs/Beyond Fuel Tank',
  'shoreline/Svetliy Dead End',
  'shoreline/Ruined House Fence',
  'interchange/ex_interchange_scav_powerstation',
  'interchange/ex_interchange_scav_emercom',
  'streets-of-tarkov/scav_e6',
  'ground-zero/East Gate',
  'woods/un-sec_vent',
  'lighthouse/Shorl_free_vent',
  'shoreline/Rock Passage',
  'shoreline/CCP Temporary',
  'interchange/ex_interchange_pmc_north_vent',
  'streets-of-tarkov/E6',
  'ground-zero/Exit_E10_coop',
  'ground-zero/ex_groundzero_pmc_underground_vent',
];
const doubtful: Special = {
  ...hint(
    'Wikiの脱出地点の一覧に載っていません。使えるかどうかは未確認のため、ほかの脱出地点を選んでください',
  ),
  brief: 'Wikiに記載なし',
  unsure: true,
};
/** Time left in the raid when the train arrives. */
const trains: Record<string, string> = {
  lighthouse: '20〜15分',
  reserve: '16〜12分',
};
const money: Record<string, string> = {
  '5449016a4bdc2d6f028b456f': '₽',
  '5696686a4bdc2da3298b456a': '$',
  '569668774bdc2da2298b4568': '€',
};

/** Everything that using an exit takes: its kinds, its price and sentences. */
export function exitTerms(
  exit: {
    name: string;
    transferItem?: { item: string; count: number } | null;
    switches?: unknown[] | null;
  },
  map: string,
  nameOf: (item: string) => string,
) {
  const due = exit.transferItem,
    known = exitNeeds[exit.name],
    train = exit.name === 'EXFIL_Train' && trains[map];
  const price =
    due && money[due.item]
      ? due.count.toLocaleString('ja-JP') + money[due.item]
      : undefined;
  const { ways, text, brief, steps, stops, bring, unsure } = all(
    ...(due
      ? [
          price
            ? {
                ...as(known?.ways.includes('car') ? 'car' : 'paid')(
                  price + '/人',
                  '1人につき' +
                    price +
                    '（' +
                    nameOf(due.item) +
                    '）が必要です',
                ),
                bring: [price + '（1人分）'],
              }
            : {
                ...as('item')(
                  nameOf(due.item),
                  nameOf(due.item) + ' ×' + due.count + 'が必要です',
                ),
                bring: [nameOf(due.item)],
              },
        ]
      : []),
    ...(known ? [known] : []),
    ...(!known && exit.switches?.length
      ? [as('power')('スイッチ', 'スイッチの操作が必要です')]
      : []),
    ...(train
      ? [
          guided(
            'other',
            '残り' + train + 'に到着',
            [
              '残り' + train + 'に、列車が到着します（汽笛が2回）',
              '列車に乗って待ちます。停車は7分間です（発車の1分前に汽笛が1回）',
              '扉が閉まると脱出できます（汽笛が2回）',
            ],
            ...(map === 'reserve'
              ? ['到着の前後に、操車場へレイダーが出現することがあります']
              : []),
          ),
        ]
      : []),
    ...(unlisted.includes(map.replace(/-21$/, '') + '/' + exit.name)
      ? [doubtful]
      : []),
  );
  return {
    ways,
    needs: text,
    price,
    brief,
    unsure,
    ...(steps?.length && { steps }),
    ...(stops?.some(Boolean) && { stops }),
    ...(bring?.length && { bring }),
  };
}
