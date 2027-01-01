import type { Glyph } from '../map/glyphs';

/** Buildings of Reserve are called after the chess piece painted on them. */
export interface Chessman {
  glyph: Glyph & ('king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn');
  white: boolean;
  name: string;
  /** What the building is. */
  what: string;
  /** World X and Z of its middle. */
  at: readonly [x: number, z: number];
}
const piece = (
  glyph: Chessman['glyph'],
  white: boolean,
  name: string,
  what: string,
  ...at: [number, number]
): Chessman => ({ glyph, white, name, what, at });
/** What is written on the map, where there is little room. */
export const shortOf = ({ name }: Chessman) =>
  name.replace('ホワイト', '白').replace('ブラック', '黒');
const bishop = piece('bishop', true, 'ホワイトビショップ', '病院', -68, -28),
  blackBishop = piece(
    'bishop',
    false,
    'ブラックビショップ',
    '軍学校',
    -140,
    -13,
  ),
  king = piece('king', true, 'キング', '航空管制センター', -48, 12),
  blackPawn = piece('pawn', false, 'ブラックポーン', '兵舎', -164, 56),
  pawn = piece('pawn', true, 'ホワイトポーン', '兵舎', -104, 93),
  queen = piece('queen', true, 'ホワイトクイーン', 'レーダードーム', -9, 178);
export const pieces: Readonly<Record<string, readonly Chessman[]>> = {
  reserve: [
    piece('rook', true, 'ルーク', '機関車の整備庫', 163, -146),
    piece('knight', true, 'ホワイトナイト', '修理棟', 83, -30),
    piece('knight', false, 'ブラックナイト', '修理棟', 11, -9),
    bishop,
    blackBishop,
    king,
    blackPawn,
    pawn,
    queen,
  ],
};

/**
 * Where one can go up from what is below the ground. The number of each stands
 * on the map and on the figure of what is below. All of them go straight up,
 * so both have the same world X and Z.
 *
 * They were read on 2027-01-01 from the maps in the English wiki
 * (GroundZeroByxTycho.png, ReserveUnderground2DMapByRe3mr.png,
 * Re3mrReserveCardinalNorthWikiVer.jpg, StreetsOfTarkov2DMapByJindouz.png,
 * InterchangeMapByre3mr.jpg) and put where our drawings have the same stairs.
 * Those of Interchange were read on both of its floors and differ by less than
 * 15 metres. See docs/DATA_SOURCES.md.
 */
export interface Gate {
  /** The building or the place where one comes out. */
  name: string;
  at: readonly [x: number, z: number];
  /** Where exactly, for the card. */
  note?: string;
  piece?: Chessman;
  /** Nobody gets in there from outside. */
  out?: boolean;
}
const gate = (name: string, x: number, z: number, note?: string): Gate => ({
  name,
  at: [x, z],
  note,
});
const under = (piece: Chessman, x: number, z: number, note: string): Gate => ({
  name: piece.name,
  at: [x, z],
  note,
  piece,
});
const groundZero = [
  gate('北の車道', 98, -62, 'Emercom Checkpointの南東にある坂'),
  gate('Skyside', 115, 15, '建物の中の階段'),
  gate('西の車道', 150, 67, 'SkysideとFusionの間にある坂'),
  gate('Empire', 44, 151, '建物の中の階段'),
  gate('Fusion', 104, 174, '建物の中の階段'),
];
export const gates: Readonly<Record<string, readonly Gate[]>> = {
  'ground-zero': groundZero,
  'ground-zero-21': groundZero,
  'ground-zero-tutorial': groundZero,
  reserve: [
    gate('北の丘の格納庫', 61, -173, '西側の扉'),
    gate('北の丘の格納庫', 21, -162, '東側の扉'),
    gate('守衛所', 116, -86, 'ルークの南東にある小屋'),
    gate('資材倉庫', 33, -67, '倉庫が並ぶ場所の南側'),
    under(bishop, -60, -38, '西側の階段'),
    under(bishop, -73, -34, '東側の階段'),
    under(blackBishop, -128, -28, '西側の階段'),
    under(blackBishop, -171, -14, '東の端の階段'),
    under(king, -54, 28, '南東側の階段'),
    under(blackPawn, -168, 43, '北側の階段'),
    under(blackPawn, -160, 73, '南側の階段'),
    under(pawn, -91, 90, '西側の階段'),
    under(pawn, -121, 98, '東側の階段'),
    under(queen, -26, 181, 'ドームの東にある小屋'),
  ],
  lighthouse: [
    gate('浄水場の南の道', -58, 314, '丘の西側にある入口'),
    { ...gate('南の道路', -177, 430, '出るだけの一方通行'), out: true },
  ],
  'streets-of-tarkov': [
    gate('Cardinal銀行前の歩道', 30, -16, '交差点の北西'),
    gate('Klimovモール前の歩道', -12, -5, '交差点の北東'),
    gate('交差点の南西の歩道', 32, 27),
    gate('Pinewood Hotel前の歩道', -14, 30, '交差点の南東'),
    gate('公園の階段室', 210, 343, 'コンコルディアの北側'),
    gate('コンコルディアの東の建物', 151, 366),
    gate('コンコルディア 北西の階段', 263, 371),
    gate('コンコルディア 南西の階段', 259, 397),
    gate('コンコルディア 南東の階段', 202, 397),
  ],
  interchange: [
    gate('IDEA 北西', 68, -270),
    gate('IDEA 南西', 78, -188),
    gate('モール北側の通路', -6, -180),
    gate('IDEAとGoshanの間', -101, -194),
    gate('モール西口', 88, -58),
    gate('モール中央', -58, -60, 'Scav Campを通る通路の上'),
    gate('Goshan 東口', -196, -62),
    gate('AVOKADOの前', -1, 11),
    gate('モール南側の通路', -9, 61),
    gate('OLI 正面', -43, 74),
    gate('OLI 北西', 67, 83),
  ],
};
/** On these maps, something else tells on the ground where one comes out. */
export const named = ['reserve', 'interchange'];
