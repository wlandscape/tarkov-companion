// Place names were cross-checked against key names, exits and task text that
// share the same coordinates in the API data. Zones without such evidence are
// left out instead of guessed.
export const places: Record<string, Record<string, string>> = {
  customs: {
    ZoneDormitory: '社員寮',
    ZoneGasStation: '新ガソリンスタンド',
    ZoneOldAZS: '旧ガソリンスタンド',
    ZoneScavBase: 'Scav 拠点',
    ZoneBlockPost: '軍検問所',
    ZoneTankSquare: 'ボイラー室',
    ZoneCustoms: '物流倉庫',
  },
  woods: {
    ZoneUsecBase: 'USEC キャンプ',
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
    Zone_OldHouse: 'Jaeger の友人の隠れ家',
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
    ZoneCinema: 'Rodina 映画館',
    ZoneCarShowroom: 'カーディーラー',
    ZoneConstruction: '建設現場',
    ZoneConcordia_1: 'コンコルディア',
    ZoneMvd: 'MVD アカデミー',
    ZoneClimova: 'Klimov モール',
    ZoneCard1: 'Cardinal アパート',
    ZoneStilo: 'Beluga',
    ZoneHotel_2: 'Pinewood Hotel',
    ZoneFactory: '廃工場',
    ZoneColumn: 'タルバンク',
  },
};

// Maps that share one name in the dictionary.
export const variants: Record<string, string> = {
  factory: 'Factory(昼)',
  'night-factory': 'Factory(夜)',
  'ground-zero': 'Ground Zero(Lv 20 まで)',
  'ground-zero-21': 'Ground Zero(Lv 21 から)',
  'ground-zero-tutorial': 'Ground Zero(導入)',
  'the-lab-dark': 'The Lab(dark)',
};
// The dark variant reuses the layout of The Lab but carries another angle.
export const turns: Record<string, number> = { 'the-lab-dark': 270 };

// The Japanese dictionary has no entry for these, or translates them wrongly.
export const mobs: Record<string, string> = {
  bossStormtrooper: 'Stormtrooper',
  followerGluharSnipe: 'Glukhar Guard (Sniper)',
};

/** Traders whose tasks have their own page on wikiwiki.jp/eft. */
export const wikiTraders = [
  'Prapor',
  'Therapist',
  'Fence',
  'Skier',
  'Peacekeeper',
  'Mechanic',
  'Ragman',
  'Jaeger',
  'Lightkeeper',
  'BTR Driver',
];
