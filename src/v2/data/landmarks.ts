import pictures from './landmark-pictures.json';

/** What something looks like from a distance, which decides its icon. */
export type Sight =
  | 'heli'
  | 'plane'
  | 'armor'
  | 'truck'
  | 'boat'
  | 'train'
  | 'mast'
  | 'chimney'
  | 'crane'
  | 'silo'
  | 'house'
  | 'sign';
/** World X, height and Z, where they are known exactly, and the floor of those
 *  that are inside of a building. All others are in view from every floor. */
type Exact = readonly [x: number, height: number, z: number, floor?: string];
/** World X and Z, read from a map. */
type About = readonly [x: number, z: number];
/** Whether the game data says where it is. */
export const isExact = (p: Exact | About): p is Exact => p.length > 2;
export type Landmark = readonly [
  sight: Sight,
  name: string,
  ...at: readonly (Exact | About)[],
];

/**
 * Things that are easy to recognise and tell a player where they are. Chosen
 * and checked on 2027-01-01. A place with a height is where the game data has
 * an objective of a task that names this very thing ("Locate the crashed
 * helicopter on Lighthouse"). One without is where the drawing of the map shows
 * it, or the newest map in the English wiki after it was lined up with the
 * exits, doors and buildings on ours. See docs/DATA_SOURCES.md. Whatever is
 * named on the map already, such as the places to search, is left out.
 */
const groundZero: Landmark[] = [
  ['house', 'Skyside', [142, 10]],
  ['house', 'Fusion', [116, 130]],
  ['house', 'Empire', [44, 165]],
  ['house', 'Capital Insight', [118, 280]],
  ['house', 'Nakatani', [6, 326]],
  ['house', '酒屋', [117, 24, 27]],
  ['house', 'カフェ', [107, 29, 148]],
  ['sign', '公園の噴水', [18, 32]],
];
const lab: Landmark[] = [['silo', '危険区域のドーム', [-172, 1, -371]]];
export const landmarks: Readonly<Record<string, readonly Landmark[]>> = {
  customs: [
    ['chimney', '煙突2本（1986）', [560, -94]],
    ['chimney', 'ボイラー棟の煙突2本', [118, -75]],
    ['silo', '大きな貯蔵タンク', [622, -87]],
    ['crane', '道路沿いの建設現場', [227, 8, -20]],
    ['house', '橋の近くのコンビニ', [12, 0, 38]],
    ['armor', '国連の装甲車', [18, 0, 0], [505, 1, -11], [566, 0, -24]],
    [
      'truck',
      'タンクローリー',
      [-335, 2, -163],
      [101, 3, -14],
      [335, 3, -190],
      [430, 3, 16],
    ],
    ['truck', '門の裏のバス', [30, 4, 138]],
    ['sign', '川に架かる橋', [-75, 7]],
  ],
  woods: [
    ['plane', '墜落した飛行機', [-254, -28]],
    ['truck', 'Praporの車列', [196, 12, -596]],
    ['truck', 'USECキャンプの黒いSUV', [290, 24, -439]],
    ['mast', 'USECキャンプの衛星アンテナ', [292, 23, -507]],
    ['mast', 'Scav Bunkerの電波塔', [220, -706]],
    [
      'mast',
      '気象観測装置',
      [-447, 2, 249],
      [-209, 78, -280],
      [-97, 14, -542],
      [247, -9, 291],
      [412, 14, -609],
    ],
    ['boat', '製材所の桟橋', [24, -15, 100]],
    ['house', '水没した村', [-176, 12, -667]],
    ['house', '旧製材所', [-518, 18, -182]],
    ['house', '山の下のバンカー', [-284, 14, -414]],
  ],
  shoreline: [
    ['heli', '保養所のヘリコプター', [-250, -5, -48]],
    ['plane', '墜落した無人機', [81, -32, -167], [-553, -29, -128]],
    ['armor', 'T-90戦車', [-153, -17, -280], [379, -54, 167], [-350, -40, 186]],
    [
      'truck',
      '救急車',
      [313, -59, 314],
      [355, -59, 306],
      [-258, -4, -86],
      [98, -47, 71],
    ],
    ['truck', '国連のトラック', [-234, -3, -164], [-596, -59, 476]],
    ['mast', '気象観測所のアンテナ', [-483, -26, 254]],
    ['mast', '丘の上のアンテナ', [-709, -26, 91]],
    ['mast', '埠頭の塔', [-459, -48, 567]],
    ['boat', '防波堤のボート', [-182, -64, 460]],
    ['sign', '児童公園', [-351, -1, -134]],
    ['house', '廃村（村長の家）', [406, -52, -44]],
  ],
  lighthouse: [
    ['heli', '浄水場のヘリコプター', [-96, 2, -553]],
    ['heli', '墜落したヘリコプター', [-127, 22, 302]],
    ['armor', 'BRDM装甲車', [-65, 3, -692], [13, 3, -503], [8, 7, 174]],
    ['armor', 'Stryker装甲車', [187, 1, -710], [-41, 10, 16], [66, 3, 517]],
    [
      'truck',
      'タンクローリー',
      [-74, 12, -876],
      [-156, 6, -610],
      [30, 6, -422],
    ],
    ['truck', '軍用トラック', [-77, 12, -790]],
    ['truck', '警察のトラック', [83, 6, -558]],
    ['truck', '黄色いブルドーザー', [-195, 6, -431]],
    ['truck', '黄色いバス', [-12, 7, -306]],
    ['train', '鉄道駅の倉庫', [-6, 12, -872]],
    ['sign', '歓迎の看板', [36, 8, -262]],
    ['sign', 'シャレーのテニスコート', [-62, 29, 133]],
    ['sign', '焚き火のある休憩所', [98, 4, -166]],
    ['boat', '桟橋', [149, 2, -155]],
    ['mast', '灯台', [442, 24, 461]],
    ['mast', 'レーダー基地', [353, 17, 548]],
  ],
  reserve: [
    ['heli', '広場のヘリコプター', [-125, 38]],
    [
      'armor',
      'BMP-2歩兵戦闘車',
      [-100, -4, -156],
      [79, -5, -32],
      [103, -5, 64],
      [54, -4, 122],
    ],
    ['armor', 'LAV III装甲車', [52, 0, -182]],
    ['silo', '燃料タンク', [12, -5, 74], [170, -4, -98]],
  ],
  interchange: [
    [
      'truck',
      '黄色いミニバス',
      [110, 22, 289],
      [18, 23, -26, 'B1'],
      [-50, 23, 59, 'B1'],
    ],
    [
      'silo',
      '燃料タンク',
      [41, 23, 308],
      [429, 29, 125],
      [-208, 23, -74],
      [-173, 23, -359],
    ],
    ['sign', '屋内の児童遊び場', [42, 30, -216, '1F']],
  ],
  'streets-of-tarkov': [
    ['armor', '装甲車の車列', [16, 3, 227]],
    ['crane', '倒れたクレーン', [195, 4, 257]],
    ['train', '路面電車', [-234, 3, 236]],
    ['sign', '児童公園', [208, 7, 360]],
    ['house', '警察署', [-210, 5, 135]],
    ['house', 'Cardinalアパートの薬局', [89, 5, -275]],
  ],
  terminal: [
    ['house', 'シーポートターミナル', [275, -245]],
    ['house', '武器庫', [201, -229]],
    ['house', '管理棟', [69, -58.7, -156]],
    ['house', 'ポンプ場', [155, 262]],
    ['silo', '大型の貯蔵タンク', [163, 183]],
    [
      'crane',
      '大型クレーン',
      [-169, 204],
      [-149, 127],
      [-128, 46],
      [-90, -102],
    ],
    ['boat', 'コンテナ船', [280, 84], [-150, -118], [-236, 207]],
    ['boat', 'エアクッション揚陸艦（Zubr）', [-316, 103]],
  ],
  factory: [
    [
      'crane',
      'クレーンの運転席',
      [64, 6, 35, '3F'],
      [-5, 6, -32, '3F'],
      [-24, 6, 60, '3F'],
    ],
  ],
  'the-lab': lab,
  'the-lab-dark': lab,
  'ground-zero': groundZero,
  'ground-zero-21': groundZero,
  'ground-zero-tutorial': groundZero,
};

/** The pictures of the English wiki that show these things: one for all places
 *  of the same look, or one for each place in the same order. */
const shown: Record<string, Record<string, string | string[]>> = pictures;
/** The picture of a landmark at one of its places. */
export function sightPhoto(map: string, name: string, place: number) {
  const same = Object.keys(shown).find((m) => landmarks[m] === landmarks[map]),
    files = same && shown[same]![name];
  return Array.isArray(files) ? files[place] : files;
}
/** Every picture of a landmark. */
export const sightPhotos: ReadonlySet<string> = new Set(
  Object.values(shown).flatMap((m) => Object.values(m).flat()),
);
