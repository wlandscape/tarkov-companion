// Place names were cross-checked against key names, exits and task text that
// share the same coordinates in the API data. Zones without such evidence are
// left out instead of guessed.
export const places: Record<string, Record<string, string>> = {
  customs: {
    ZoneDormitory: '社員寮',
    ZoneGasStation: '新ガソリンスタンド',
    ZoneOldAZS: '旧ガソリンスタンド',
    ZoneScavBase: 'Scav拠点',
    ZoneBlockPost: '軍検問所',
    ZoneTankSquare: 'ボイラー室',
    ZoneCustoms: '物流倉庫',
  },
  woods: {
    ZoneUsecBase: 'USECキャンプ',
    ZoneStoneBunker: '山のバンカー',
    ZoneWoodCutter: '製材所',
    ZoneHouse: 'Scav House',
    ZoneDepo: '倉庫',
    ZoneScavBase2: 'Scav Bunker',
  },
  lighthouse: {
    Zone_Chalet: 'シャレー',
    Zone_TreatmentContainers: '浄水場',
    Zone_Containers: '鉄道駅',
    Zone_Island: '灯台',
    Zone_Blockpost: 'ローグの拠点',
    Zone_Village: '丘陵地の家',
    Zone_OldHouse: 'Jaegerの友人の隠れ家',
  },
  shoreline: {
    ZoneSanatorium1: '保養所 西棟',
    ZoneSanatorium2: '保養所 東棟',
    ZonePowerStation: '水力発電所',
    ZoneGasStation: 'ガソリンスタンド',
    ZonePort: '埠頭',
    ZoneSmuglers: '密輸業者の基地',
    ZoneIsland: '漁師の棲み家',
    ZoneGreenHouses: 'コテージ',
    ZoneRailWays: '海岸の工事現場',
  },
  reserve: {
    ZoneBarrack: '兵舎',
    ZoneRailStrorage: '車両基地',
    ZoneSubStorage: '地下倉庫',
  },
  interchange: {
    ZoneIDEA: 'IDEA',
    ZoneOLI: 'OLI',
    ZoneGoshan: 'Goshan',
    ZoneCenter: 'モール中央',
    ZonePowerStation: '発電所',
  },
  'streets-of-tarkov': {
    ZoneCinema: 'Rodina映画館',
    ZoneCarShowroom: 'カーディーラー',
    ZoneConstruction: '建設現場',
    ZoneConcordia_1: 'コンコルディア',
    ZoneMvd: 'MVDアカデミー',
    ZoneClimova: 'Klimovモール',
    ZoneCard1: 'Cardinalアパート',
    ZoneStilo: 'Beluga',
    ZoneHotel_2: 'Pinewood Hotel',
    ZoneFactory: '廃工場',
    ZoneColumn: 'タルバンク',
  },
};

/** Stops of the BTR. The game has no Japanese names for them. */
export const stops: Record<string, string> = {
  Junction: '分かれ道',
  'Old Sawmill': '旧製材所',
  'Train Depot': '倉庫（Train Depot）',
  'Sunken Village': '水没した村',
  'Rodina Cinema': 'Rodina映画館',
  Tram: '路面電車',
  'Old Scav Checkpoint': '旧Scav検問所',
  'Collapsed Crane': '倒れたクレーン',
  'City Center': '市の中心部',
};

// Maps that share one name in the dictionary.
export const variants: Record<string, string> = {
  'ground-zero': 'Ground Zero（Lv20以下）',
  'ground-zero-21': 'Ground Zero（Lv21以上）',
  'the-lab-dark': 'The Lab(dark)',
};
/** Maps that are opened from another one, since few people need them. */
export const variantOf: Record<string, string> = { 'the-lab-dark': 'the-lab' };
// The dark variant reuses the layout of The Lab but carries another angle.
export const turns: Record<string, number> = { 'the-lab-dark': 270 };

// The Japanese dictionary has no entry for these, or translates them wrongly.
export const mobs: Record<string, string> = {
  bossStormtrooper: 'Stormtrooper',
  followerGluharSnipe: 'Glukhar Guard (Sniper)',
  // One enemy under several ids, some of them cut short in the dictionary.
  blackDivision: 'Black Division',
  pmcBotBlackDiv: 'Black Division',
  bossBullyBlackDiv: 'Black Division',
  followerBullyBlackDiv: 'Black Division',
  vsRF: 'RUAF兵',
  Sentry: 'RUAF兵',
  vsRFSniper: 'RUAFの狙撃手',
  pmcUSEC: 'AIのPMC（USEC）',
  pmcBEAR: 'AIのPMC（BEAR）',
  bossWedgeLab: 'The Wedge',
};

/** Traders whose tasks have their own pages on wikiwiki.jp/eft. */
export const wikiTraders = [
  'Prapor',
  'Therapist',
  'Fence',
  'Skier',
  'Peacekeeper',
  'Mechanic',
  'Ragman',
  'Jaeger',
  'Ref',
  'Lightkeeper',
  'BTR Driver',
];

/** Address of a task on wikiwiki.jp/eft: "Trader/Task name". The wiki leaves
 *  out the "[PVP ZONE]" of the data and writes plain apostrophes. */
export function wikiPage(trader: string, task: string) {
  const owner = trader === 'BTR 運転手' ? 'BTR Driver' : trader;
  if (!wikiTraders.includes(owner)) return undefined;
  const name = task.replace(/ \[PV[PE] ZONE\]$/, '').replace(/’/g, "'");
  return (
    'https://wikiwiki.jp/eft/' +
    encodeURI(owner + '/' + name)
      .replace(/\?/g, '%3F')
      .replace(/#/g, '%23')
  );
}
