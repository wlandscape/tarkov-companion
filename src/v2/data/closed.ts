import type { Spot } from '../types';

interface World {
  x: number;
  y: number;
  z: number;
}
type Row = readonly [map: string, title: string, text: string, at?: World];
/** Ways that look open but are not, and doors that need something else than a
 *  key. All of it comes from the pages of the English wiki. */
const rows: Row[] = [
  [
    'customs',
    '3階建て寮2階の廊下（205号室の手前）',
    '瓦礫で塞がっています。205号室へは、瓦礫に飛び乗り、しゃがんで入ります',
    { x: 176, y: 4, z: 154 },
  ],
  [
    'factory',
    'クレーンの操縦室',
    '下からは入れません。屋根の梁を伝って、上から入ります',
    { x: -5, y: 6, z: -32 },
  ],
  [
    'interchange',
    '地下駐車場の下り坂（区画Bと区画Cの間）',
    '塞がっていて、車両用の坂からは下りられません',
  ],
  [
    'interchange',
    "脱出地点「Smugglers' Tunnel」",
    '現在は使えないとWikiに記載があります。この脱出地点へは向かわないでください',
  ],
  [
    'shoreline',
    '海岸沿いのトンネル',
    '崩落していて、反対側へは抜けられません',
    { x: 355, y: -59, z: 306 },
  ],
  [
    'woods',
    'USECキャンプの西側と北西側',
    '地雷原です。北、東、南のいずれかから入ってください',
  ],
  [
    'lighthouse',
    '灯台の島へ渡る橋',
    'クレイモアが並び、Zryachiyにも狙撃されます。渡るには、暗号化済みのDSP無線機が必要です',
  ],
  [
    'streets-of-tarkov',
    'Chekannaya 15の2階東側',
    '階段からは入れません。西側の階段で3階へ上がり、5番の独房の床の穴から下ります。2階の廊下の瓦礫は、伏せると通れます',
    { x: 107, y: 8, z: 228 },
  ],
  [
    'streets-of-tarkov',
    'Primorsky 48の10号室',
    '建物の中からは入れません。Primorsky 46の階段から渡り廊下へ出て、鍵で扉を開けます',
    { x: 50, y: 13, z: 148 },
  ],
  [
    'the-labyrinth',
    '5か所の開始地点の出口',
    'どの開始地点も、蒸気や炎などの罠で先が塞がっています。罠を止めてから進んでください',
  ],
  [
    'icebreaker',
    '区画C-3の研究室',
    'ストーリー「Boreas」が必要なところまで進んでいない人がレイドにいると、扉が開きません',
  ],
  [
    'terminal',
    '埠頭の扉',
    '鍵がないと通れません。扉の先で、船の出発までの3分間の計時が始まります',
    { x: -259, y: -59, z: 341 },
  ],
];
export interface Closed {
  title: string;
  /** Sentences, the last one without a full stop. */
  text: string;
  /** Empty when the wiki gives no place for it. */
  spots: Spot[];
}
export const closedOn = (
  map: string,
  at: (p: World, title: string) => Spot[],
): Closed[] =>
  rows
    .filter((r) => r[0] === map)
    .map(([, title, text, p]) => ({
      title,
      text,
      spots: p ? at(p, title) : [],
    }));
