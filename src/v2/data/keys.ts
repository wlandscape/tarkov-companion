/**
 * How much each key is worth looking for. The game data does not say it, so
 * this was decided on 2027-01-01 by what the English wiki lists behind each
 * door, by prices, and by guides that rank keys. See docs/DATA_SOURCES.md.
 *
 * rare: marked rooms, keycards, and keys that are hardly ever for sale
 * good: not rare, but the room pays off or opens an exit
 * low:  little to find, or only needed for a task
 */
export const worths = {
  rare: 'レアな鍵',
  good: 'うまい鍵',
  low: '優先度が低い鍵',
} as const;
export type Worth = keyof typeof worths;

/**
 * By item id: the class, what is behind the door, and where the door is, as the
 * building with its floor and the name or number of the room.
 */
export const keys: Record<
  string,
  readonly [worth: Worth, inside: string, building?: string, room?: string]
> = {
  // dorm-room-314-marked-key
  '5780cf7f2459777de4559322': [
    'rare',
    'マークドルーム。武器ケース、貴重品、カードキーが出ることがある',
    '社員寮（3階建て）3階',
    '314号室',
  ],
  // rb-bk-marked-key
  '5d80c60f86f77440373c4ece': [
    'rare',
    'マークドルーム。武器ケース、貴重品、カードキーが出ることがある',
    '兵舎（ブラックポーン）1階',
    'RB-BK（マークドルーム）',
  ],
  // rb-vo-marked-key
  '5d80c62a86f7744036212b3f': [
    'rare',
    'マークドルーム。武器ケース、貴重品、カードキーが出ることがある',
    '警備兵舎',
    'RB-VO（マークドルーム）',
  ],
  // rb-pkpm-marked-key
  '5ede7a8229445733cb4c18e2': [
    'rare',
    'マークドルーム。武器ケース、貴重品、カードキーが出ることがある',
    '地下壕の司令部',
    'RB-PKPM（マークドルーム）',
  ],
  // mysterious-room-marked-key
  '64ccc25f95763a1ae376e447': [
    'rare',
    'マークドルーム。武器ケース、貴重品、カードキーが出ることがある',
    'チェカンナヤ通り13番地 1階',
    'マークドルーム',
  ],
  // abandoned-factory-marked-key
  '63a3a93f8a56922e82001f5d': [
    'rare',
    'マークドルーム。武器ケース、貴重品、カードキーが出ることがある',
    '北側の廃工場 3階',
    'マークドルーム',
  ],
  // substation-marked-key
  '62987dfc402c7f69bf010923': [
    'rare',
    'マークドルーム。武器ケースと改造済みの武器が出ることがある',
    '浄水場',
    'マークドルーム（変電所）',
  ],
  // rusted-bloody-key
  '64d4b23dc1b37504b41ac2b6': [
    'rare',
    '貴重品、鍵、医療品が出る。使えるのは1回',
    'クリモフ通り16A番地 4階',
    '部屋',
  ],
  // terragroup-storage-room-keycard
  '66acd6702b17692df20144c0': [
    'rare',
    'カードキー。金庫2つ、武器ロッカー、LEDXが出る棚',
    '地下、Camera Bunker Doorの隣',
    'TerraGroupの保管室',
  ],
  // object-11sr-keycard
  '5e42c81886f7742a01529f57': [
    'rare',
    'カードキー。脱出地点「Saferoom Exfil」への扉',
    '駐車場の区画C',
    'Saferoom Exfilへの扉',
  ],
  // object-21ws-keycard
  '5e42c83786f7742a021fdf3c': [
    'rare',
    'カードキー。武器箱3つ、武器MOD、貴重品',
    'ULTRAの南西、コンテナ置き場',
    '赤いTerraGroupのコンテナ',
  ],
  // station-14-4-kord-arshavin-k-pass-restored
  '68cc09872bdcc15c010c2668': [
    'rare',
    'カードキー。PC5台と金庫',
    '発電所の地下',
    'ARRSステーション14-4 KORD',
  ],
  // terragroup-labs-keycard-black
  '5c1d0f4986f7744bb01837fa': [
    'rare',
    'カードキー。LEDXが出る実験区画、Kruglovの事務室と金庫など4か所',
    '1階と2階',
    'G12（実験区画）、R22（Kruglovの事務室）',
  ],
  // terragroup-labs-keycard-red
  '5c1d0efb86f7744baf2e7b7b': [
    'rare',
    'カードキー。武器庫。弾薬、武器、武器MOD',
    '2階',
    'R23（警備武器庫）',
  ],
  // terragroup-labs-keycard-green
  '5c1d0dc586f7744baf2e7b79': [
    'rare',
    'カードキー。医療ケース3つ、武器箱2つ、注射器',
    '2階',
    'G22（実験区画）',
  ],
  // terragroup-labs-keycard-violet
  '5c1e495a86f7743109743dfb': [
    'rare',
    'カードキー。大型の武器箱2つ、武器MOD、現金',
    '2階',
    'R23（警備室）',
  ],
  // terragroup-labs-keycard-blue
  '5c1d0c5f86f7744bb2683cf0': [
    'rare',
    'カードキー。医療ケース2つ、LEDXとレッドカードの出現場所',
    '1階',
    'G11（隔離区画）',
  ],
  // terragroup-labs-keycard-yellow
  '5c1d0d6d86f7744bb2683e1f': [
    'rare',
    'カードキー。武器庫、PC、レッドカードの出現場所',
    '2階',
    '駐車場の警報装置室',
  ],
  // terragroup-labs-residential-unit-keycard
  '6711039f9e648049e50b3307': [
    'rare',
    'カードキー。貴重品と機密情報。使えるのは2回',
    '1階の隔離ブロック',
    '住居区画7号室',
  ],
  // keycard-with-a-blue-marking
  '5efde6b4f5448336730dbd61': [
    'rare',
    'カードキー。医療品、注射器、検眼鏡。使えるのは1回',
    '2階',
    'G22（実験区画）の手前の部屋',
  ],
  // reprogrammed-keycard-for-aps-apartment-lock-green
  '68c14b734a7e0bada00f8fd4': [
    'rare',
    'カードキー。貴重品と武器ロッカーがある隠し部屋',
    'Cardinalアパート 2階',
    '1号室の隠し部屋',
  ],
  // black-division-keycard
  '6866ad3853330f9b83064cf9': [
    'rare',
    'カードキー。ポンプ場の建物への扉',
    '管理棟',
    'D3の通路への扉',
  ],
  // boreas-engine-room-keycard
  '69bb3e54d6c67f6265004ab9': [
    'rare',
    'カードキー。貴重品、医療品、バッグ',
    'レベル0',
    '更衣室',
  ],
  // compartment-c-1-keycard
  '69bb3f278af9f360ee010a7a': [
    'rare',
    'カードキー。PC2台と電子部品',
    'レベル7',
    'サーバー室',
  ],
  // compartment-c-3-keycard
  '69bb3f7df94327bc0f0230c9': [
    'rare',
    'カードキー。LEDXが複数出る医療室。使えるのは1回',
    'レベル1',
    '研究室',
  ],
  // boreas-crew-quarters-keycard
  '69bb3ec9f609db77390b0e1a': [
    'rare',
    'カードキー。船室8部屋。電子部品、医療品、食料',
    '',
    '船室（8部屋）',
  ],
  // terragroup-labs-arsenal-storage-room-key
  '5c1f79a086f7746ed066fb8f': [
    'rare',
    'レッドカードの部屋の奥。貴重品、武器MOD、医療品',
    '2階',
    'R23（警備武器庫）の奥の保管室',
  ],
  // kiba-arms-outer-door-key
  '5ad5d7d286f77450166e0a89': [
    'rare',
    'Kiba Armsの外側の扉。奥の鉄格子には別の鍵が必要',
    'ULTRA 1階',
    'Kiba Arms（外側の扉）',
  ],
  // chekannaya-15-apartment-key
  '63a39fc0af870e651d58e6ae': [
    'rare',
    '貴重品、電子部品、注射器が多く出る部屋',
    'チェカンナヤ通り15番地 2階',
    '東端の部屋',
  ],
  // grumpys-hideout-key
  '664d3dd590294949fe2d81b7': [
    'rare',
    'ボスに関係する隠れ家。グリーンカードの出現場所',
    '発電所',
    'Grumpyの隠れ家',
  ],
  // shatuns-hideout-key
  '664d3db6db5dea2bad286955': [
    'rare',
    'ボスに関係する隠れ家。イエローカードの出現場所',
    '東の村の民家',
    'Shatunの隠れ家',
  ],
  // vorons-hideout-key
  '664d3ddfdda2e85aca370d75': [
    'rare',
    'ボスに関係する隠れ家。ヴァイオレットカードの出現場所',
    '水力発電所',
    'Voronの隠れ家',
  ],
  // leons-hideout-key
  '664d3de85f2355673b09aed5': [
    'rare',
    'ボスに関係する隠れ家。レッドカードの出現場所',
    '村の民家 2階',
    'Leonの隠れ家',
  ],
  // lighthouse-island-stash-key
  '6a8d581fe74010bf70069d83': [
    'rare',
    'Lightkeeperの保管庫。ケース類、貴重品、注射器。使えるのは1回',
    '灯台の島、警備棟の隣の家 2階',
    'Lightkeeperの保管庫',
  ],
  // povodyrs-key
  '6b0cdddbc894c2293f00fe40': [
    'rare',
    'Povodyrに関係する鍵。中身は未確認。使えるのは1回',
  ],
  // corpse-room-key
  '679bab714e9ca6b3d80586b4': [
    'rare',
    '貴重品とケース類が出る部屋。使えるのは1回',
    '',
    '遺体安置所',
  ],
  // observation-room-key
  '679baace4e9ca6b3d80586b2': [
    'rare',
    '貴重品、電子部品、注射器',
    '',
    '観測室',
  ],
  // torture-room-key
  '679baae891966fe40408f14c': [
    'rare',
    'The Labyrinthの部屋の鍵。中身は未確認',
    '',
    '拷問室',
  ],
  // labyrinth-key
  '679bac1d61f588ae2b062a26': ['rare', 'The Labyrinthの部屋の鍵。中身は未確認'],
  // company-directors-room-key
  '6761a6f90575f25e020816a4': [
    'good',
    '金庫2つ、大型の武器箱2つ、機密情報',
    'ボイラー棟 2階',
    '会社役員室',
  ],
  // dorm-guard-desk-key
  '59136a4486f774447a1ed172': [
    'good',
    '鍵の保管棚。マークドルーム314号室の鍵が出ることがある',
    '社員寮（2階建て）1階',
    '守衛室',
  ],
  // dorm-overseer-key
  '664d4b0103ef2c61246afb56': [
    'good',
    'GPコインなどの貴重品、武器MOD。使えるのは2回',
    '社員寮（3階建て）2階',
    '監督の部屋（209号室と211号室の間）',
  ],
  // dorm-room-105-key
  '591382d986f774465a6413a7': [
    'good',
    '金庫',
    '社員寮（2階建て）1階',
    '105号室',
  ],
  // dorm-room-110-key
  '59136e1e86f774432f15d133': [
    'good',
    '金庫、燃料、フラッシュドライブ',
    '社員寮（2階建て）1階',
    '110号室',
  ],
  // dorm-room-114-key
  '59387a4986f77401cc236e62': [
    'good',
    '金庫、PC、医療ケース',
    '社員寮（2階建て）1階',
    '114号室',
  ],
  // dorm-room-204-key
  '59148c8a86f774197930e983': [
    'good',
    '武器ロッカーと金庫',
    '社員寮（3階建て）2階',
    '204号室',
  ],
  // dorm-room-214-key
  '5780cf942459777df90dcb72': [
    'good',
    '金庫',
    '社員寮（3階建て）2階',
    '214号室',
  ],
  // dorm-room-220-key
  '5780cfa52459777dfb276eb1': [
    'good',
    '現金、ZB-014の鍵',
    '社員寮（3階建て）2階',
    '220号室',
  ],
  // dorm-room-306-key
  '5780cda02459777b272ede61': [
    'good',
    '現金、珍しい武器',
    '社員寮（3階建て）3階',
    '306号室',
  ],
  // gas-station-office-key
  '5780d0652459777df90dcb74': [
    'good',
    '金庫、現金、弾薬',
    '新ガソリンスタンド',
    '廊下の右側、奥の部屋（事務室）',
  ],
  // tarcone-directors-office-key
  '5780d0532459777a5108b9a2': [
    'good',
    '金庫、PC3台、機密情報。安く買える',
    '物流倉庫（Big Red）2階',
    'Tarcone管理事務室',
  ],
  // usec-stash-key
  '5da743f586f7744014504f72': [
    'good',
    '武器箱2つ、燃料タンク、武器MOD',
    '倉庫6 1階',
    'USECの隠し倉庫',
  ],
  // reshalas-bunkhouse-key
  '68e95f4fa4a577e907015787': [
    'good',
    '珍しい武器、貴重品、注射器',
    '',
    'Reshalaの詰所',
  ],
  // zb-1013-key
  '6aa2f6565d82e97ee9076820': [
    'good',
    '脱出地点「ZB-1013」への扉',
    'Scav拠点の地下',
    'ZB-1013への扉',
  ],
  // factory-emergency-exit-key
  '5448ba0b4bdc2d02308b456c': [
    'good',
    'Factoryの脱出地点と3階の部屋など、複数のマップの扉',
  ],
  // terragroup-science-office-key
  '658199aa38c79576a2569e13': [
    'good',
    'PC3台。使えるのは1回',
    'TerraGroup本社 2階',
    '4番の事務室',
  ],
  // underground-parking-utility-room-key
  '658199972dc4e60f6d556a2f': [
    'good',
    '武器箱2つ、工具箱、弾薬箱。安く買える',
    '地下駐車場',
    'ユーティリティルーム',
  ],
  // kiba-arms-inner-grate-door-key
  '5addaffe86f77470b455f900': [
    'good',
    '武器箱3つ、武器MOD、アーマープレート。外側の扉には別の鍵が必要',
    'ULTRA 1階',
    'Kiba Arms（奥の鉄格子）',
  ],
  // necruspharm-pharmacy-key
  '5ad5d64486f774079b080af8': [
    'good',
    '医療品と注射器が多い',
    'ULTRA',
    '薬局NecrusPharm',
  ],
  // ultra-medical-storage-key
  '5e42c71586f7747f245e1343': [
    'good',
    '医療品、注射器、貴重品',
    'ULTRA 2階の薬局（АПТЕКА）',
    '医薬品保管室',
  ],
  // emercom-medical-unit-key
  '5ad5db3786f7743568421cce': [
    'good',
    '医療品、除細動器、LEDXの出現場所',
    'ULTRA 1階の中央北側',
    'EMERCOMの仮設診療所（扉は3つ）',
  ],
  // hillside-house-key
  '61a6444b8c141d68246e2d2f': [
    'good',
    '軍用電子部品、貴重品',
    '',
    '丘陵地の家',
  ],
  // operating-room-key
  '62987da96188c076bc0d8c51': [
    'good',
    '貴重品、電子部品',
    '浄水場 1号棟 1階',
    '手術室',
  ],
  // radar-station-commandant-room-key
  '62987c658081af308d7558c6': [
    'good',
    '貴重品、電子部品、PC、武器箱',
    '灯台の島のレーダー施設 1階',
    '指揮官室',
  ],
  // rogue-usec-barrack-key
  '62a9cb937377a65d7b070cef': [
    'good',
    'ビットコイン、武器箱2つ、手術室の鍵',
    '浄水場 3号棟 1階',
    'Rogue USECの兵舎',
  ],
  // rogue-usec-stash-key
  '61a64492ba05ef10d62adcc1': [
    'good',
    '武器箱3つ、武器MOD',
    '浄水場の西側の小屋',
    'Rogue USECの保管庫',
  ],
  // usec-cottage-first-safe-key
  '61aa5b7db225ac1ead7957c1': [
    'good',
    '金庫の鍵。軍用電子部品、貴重品',
    '青いシャレー 2階',
    '北西の寝室の金庫',
  ],
  // usec-cottage-second-safe-key
  '61aa5ba8018e9821b7368da9': [
    'good',
    '金庫の鍵。軍用電子部品、貴重品',
    '青いシャレー 2階',
    '南西の寝室の金庫',
  ],
  // water-treatment-plant-storage-room-key
  '62987e26a77ec735f90a2995': [
    'good',
    '軍用電子部品、工具類のクレート。安く買える',
    '浄水場 2号棟 1階',
    '保管室',
  ],
  // rb-ak-key
  '5d80c78786f774403a401e3e': [
    'good',
    'PC2台、軍用電子部品、ゲーム機。安く買える',
    '軍学校（ブラックビショップ）2階',
    'RB-AK（西側の階段）',
  ],
  // rb-am-key
  '5d80c88d86f77440556dbf07': [
    'good',
    '工具箱3つ、建材、機密情報',
    '軍学校（ブラックビショップ）1階',
    'RB-AM（西側の階段の下）',
  ],
  // rb-ao-key
  '5d80c66d86f774405611c7d6': [
    'good',
    '武器MOD、武器ラック',
    '北西の兵舎',
    'RB-AO',
  ],
  // rb-gn-key
  '5d8e3ecc86f774414c78d05e': [
    'good',
    '工具箱2つ、軍用バッテリー、空気清浄フィルター',
    '航空管制センター（キング）の地下',
    'RB-GN',
  ],
  // rb-korl-key
  '5d8e0db586f7744450412a42': [
    'good',
    '機密情報が2か所に出る',
    'レーダー基地（ドーム）2階',
    'RB-KORL（廊下の左側、手前の部屋）',
  ],
  // rb-kprl-key
  '5d8e0e0e86f774321140eb56': [
    'good',
    '金庫2つ、武器ロッカー、機密情報2か所',
    'レーダー基地の外の詰所',
    'RB-KPRL',
  ],
  // rb-ksm-key
  '5d947d4e86f774447b415895': [
    'good',
    '医療品が多い',
    '病院（ホワイトビショップ）2階',
    'RB-KSM',
  ],
  // rb-smp-key
  '5d947d3886f774447b415893': [
    'good',
    '医療品と注射器が多い',
    '病院（ホワイトビショップ）2階',
    'RB-SMP',
  ],
  // rb-mp21-key
  '5d80ca9086f774403a401e40': [
    'good',
    '武器MOD、武器ラック、工具箱',
    '修理棟（ブラックナイト）2階',
    'RB-MP21',
  ],
  // rb-mp22-key
  '5d80cab086f77440535be201': [
    'good',
    '工具箱、軍用バッテリー、武器ラック',
    '修理棟（ホワイトナイト）2階',
    'RB-MP22',
  ],
  // rb-ob-key
  '5d80c6c586f77440351beef1': [
    'good',
    '机の上に貴重品と機密情報',
    '兵舎（ブラックポーン）3階の北端',
    'RB-OB',
  ],
  // rb-op-key
  '5d80c8f586f77440373c4ed0': [
    'good',
    '貴重品、機密情報',
    '航空管制センター（キング）の地下',
    'RB-OP',
  ],
  // rb-orb1-key
  '5d80ccac86f77470841ff452': [
    'good',
    '武器MOD、弾薬、機密情報',
    '兵舎（ホワイトポーン）4階の東端',
    'RB-ORB1',
  ],
  // rb-orb2-key
  '5d80ccdd86f77474f7575e02': [
    'good',
    '武器MOD、弾薬、武器箱2つ',
    '兵舎（ホワイトポーン）2階の東端',
    'RB-ORB2',
  ],
  // rb-orb3-key
  '5d80cd1a86f77402aa362f42': [
    'good',
    '武器MOD、弾薬、武器ラック',
    '兵舎（ブラックポーン）2階の北端',
    'RB-ORB3',
  ],
  // rb-pkpts-key
  '68e9654d72488961110dbf69': [
    'good',
    '貴重品、電子部品、機密情報',
    '地下壕の司令部',
    'RB-PKPTS（技術倉庫）',
  ],
  // rb-rlsa-key
  '5ede7b0c6d23e5473e6e8c66': [
    'good',
    '武器MOD、軍用電子部品、機密情報',
    'レーダー基地（ドーム）2階の東端',
    'RB-RLSA',
  ],
  // rb-rs-key
  '5da46e3886f774653b7a83fe': [
    'good',
    '電子部品、工具箱（最大5つ）',
    'レーダー基地（ドーム）2階',
    'RB-RS（廊下の奥の部屋）',
  ],
  // rb-st-key
  '5d9f1fa686f774726974a992': [
    'good',
    '武器箱3つ、弾薬、武器MOD、電子部品',
    '修理棟の倉庫',
    'RB-ST',
  ],
  // cottage-back-door-key
  '5a0eb6ac86f7743124037a28': [
    'good',
    '金庫2つ、武器ロッカー2つ、イエローカードの出現場所',
    '東側のコテージ',
    '裏口',
  ],
  // health-resort-east-wing-office-room-107-key
  '5a0ea64786f7741707720468': [
    'good',
    'LEDXとグラフィックボードの出現場所',
    '保養所 東棟 1階',
    '107号室',
  ],
  // health-resort-east-wing-room-205-key
  '5a144bdb86f7741d374bbde0': [
    'good',
    '205号室と206号室。医療ケース、武器箱、レッドカードの出現場所',
    '保養所 東棟 2階',
    '205号室',
  ],
  // health-resort-east-wing-room-206-key
  '5a0ee4b586f7743698200d22': [
    'good',
    '205号室と206号室。医療ケース、武器箱、レッドカードの出現場所',
    '保養所 東棟 2階',
    '206号室',
  ],
  // health-resort-east-wing-room-222-key
  '5a13f24186f77410e57c5626': [
    'good',
    '222号室と226号室。LEDX、ビットコイン、武器',
    '保養所 東棟 2階',
    '222号室',
  ],
  // health-resort-east-wing-room-226-key
  '5a13f35286f77413ef1436b0': [
    'good',
    '222号室と226号室。LEDX、ビットコイン、武器',
    '保養所 東棟 2階',
    '226号室',
  ],
  // health-resort-east-wing-room-306-key
  '5a145d4786f7744cbb6f4a12': [
    'good',
    '306号室と308号室。LEDX、PC4台',
    '保養所 東棟 3階',
    '306号室',
  ],
  // health-resort-east-wing-room-308-key
  '5a145d7b86f7744cbb6f4a13': [
    'good',
    '306号室と308号室。LEDX、PC4台',
    '保養所 東棟 3階',
    '308号室',
  ],
  // health-resort-east-wing-room-313-key
  '5a0eecf686f7740350630097': [
    'good',
    '313号室と314号室。LEDX、武器箱、医療品',
    '保養所 東棟 3階',
    '313号室',
  ],
  // health-resort-east-wing-room-314-key
  '5a0eed4386f77405112912aa': [
    'good',
    '313号室と314号室。LEDX、武器箱、医療品',
    '保養所 東棟 3階',
    '314号室',
  ],
  // health-resort-east-wing-room-316-key
  '5a145ebb86f77458f1796f05': [
    'good',
    '武器箱2つ、レッドカードの出現場所',
    '保養所 東棟 3階',
    '316号室',
  ],
  // health-resort-east-wing-room-328-key
  '5a0eee1486f77402aa773226': [
    'good',
    'LEDX、グラフィックボード、PC',
    '保養所 東棟 3階',
    '328号室',
  ],
  // health-resort-office-key-with-a-blue-tape
  '5eff09cd30a7dc22fd1ddfed': [
    'good',
    '浴室に複数のLEDXの出現場所、PC',
    '保養所 東棟 1階',
    '110号室',
  ],
  // health-resort-west-wing-office-room-104-key
  '5a0dc45586f7742f6b0b73e3': [
    'good',
    'LEDX、ブルーカードの出現場所',
    '保養所 西棟 1階',
    '104号室',
  ],
  // health-resort-west-wing-room-203-key
  '5a144dfd86f77445cb5a0982': [
    'good',
    '203号室と205号室。LEDX、グラフィックボード、レッドカードの出現場所',
    '保養所 西棟 2階',
    '203号室',
  ],
  // health-resort-west-wing-room-205-key
  '5a0ec6d286f7742c0b518fb5': [
    'good',
    '203号室と205号室。LEDX、グラフィックボード、レッドカードの出現場所',
    '保養所 西棟 2階',
    '205号室',
  ],
  // health-resort-west-wing-room-216-key
  '5a0ee30786f774023b6ee08f': [
    'good',
    '武器箱3つ、電子部品、医療品',
    '保養所 西棟 2階',
    '216号室',
  ],
  // health-resort-west-wing-room-218-key
  '5a13eebd86f7746fd639aa93': [
    'good',
    '218号室、221号室、222号室。レッドカードの出現場所、武器',
    '保養所 西棟 2階',
    '218号室',
  ],
  // health-resort-west-wing-room-221-key
  '5a0ee37f86f774023657a86f': [
    'good',
    '218号室、221号室、222号室。レッドカードの出現場所、武器',
    '保養所 西棟 2階',
    '221号室',
  ],
  // health-resort-west-wing-room-222-key
  '5a1452ee86f7746f33111763': [
    'good',
    '218号室、221号室、222号室。レッドカードの出現場所、武器',
    '保養所 西棟 2階',
    '222号室',
  ],
  // health-resort-west-wing-room-219-key
  '5a13ef0686f7746e5a411744': [
    'good',
    '武器、ブルーカードの出現場所',
    '保養所 西棟 2階',
    '219号室',
  ],
  // health-resort-west-wing-room-220-key
  '5a0ee34586f774023b6ee092': [
    'good',
    '武器箱3つ、貴重品、医療品',
    '保養所 西棟 2階',
    '220号室',
  ],
  // health-resort-west-wing-room-301-key
  '5a13ef7e86f7741290491063': [
    'good',
    '301号室と304号室。LEDX、グラフィックボード、大型の武器箱',
    '保養所 西棟 3階',
    '301号室',
  ],
  // health-resort-west-wing-room-306-key
  '5a13f46386f7741dd7384b04': [
    'good',
    '現金、医療品、ブルーカードの出現場所',
    '保養所 西棟 3階',
    '306号室',
  ],
  // hep-station-storage-room-key
  '5d8e15b686f774445103b190': [
    'good',
    '武器箱4つ、機密情報。安く買える',
    '水力発電所 2階',
    '保管庫',
  ],
  // knossos-llc-facility-key
  '679b9716597ba2ed120c3d3f': [
    'good',
    'The Labyrinthへの入口',
    '保養所 西棟の地下',
    'Knossos LLCの施設',
  ],
  // archive-room-key
  '63a39e49cd6db0635c1975fc': [
    'good',
    '金庫',
    'ズメイスキー通り3A番地 2階',
    '資料室',
  ],
  // car-dealership-closed-section-key
  '63a397d3af870e651d58e65b': [
    'good',
    '武器箱4つ、PC、工具類のクレート。使えるのは1回',
    'カーディーラーLexOs 2階',
    '立入禁止区画の鉄格子',
  ],
  // cargo-container-mesh-door-key
  '63a39fdf1e21260da44a0256': [
    'good',
    '武器箱2つ、武器MOD',
    'カーディーラーLexOsと整備工場の間',
    '輸送コンテナの中の鉄格子',
  ],
  // concordia-security-room-key
  '63a39c7964283b5e9c56b280': [
    'good',
    '金庫、PC2台、武器',
    'コンコルディアの地下駐車場',
    '警備室',
  ],
  // financial-institution-office-key
  '63a39667c9b3aa4b61683e98': [
    'good',
    'PC5台、貴重品',
    '金融機関 2階',
    '執務室',
  ],
  // financial-institution-small-office-key
  '63a71ed21031ac76fe773c7f': ['good', '金庫、PC2台', '金融機関 1階', '事務室'],
  // real-estate-agency-office-room-key
  '6582dc5740562727a654ebb1': [
    'good',
    '貴重品、電子部品',
    '不動産会社 2階',
    '事務室',
  ],
  // relaxation-room-key
  '6582dbf0b8d7830efc45016f': [
    'good',
    '貴重品、バッグ。使えるのは2回',
    'マレヴィチ通り5番地',
    '水たばこ店「Hive」',
  ],
  // store-managers-key
  '63a39c69af870e651d58e6aa': [
    'good',
    '金庫、PC',
    'スーパーSparja 2階',
    '店舗責任者の事務室',
  ],
  // supply-department-directors-office-key
  '63a39ce4cd6db0635c1975fa': [
    'good',
    '金庫。安く買える',
    'Aspect社 2階',
    '供給部門責任者の事務室',
  ],
  // terragroup-meeting-room-key
  '64ccc206793ca11c8f450a38': [
    'good',
    '機密情報が2か所に出る',
    'TerraGroup警備棟 1階',
    '会議室',
  ],
  // terragroup-security-armory-key
  '64ccc24de61ea448b507d34d': [
    'good',
    '大型の武器箱、PC、弾薬',
    'TerraGroup警備棟 1階',
    '武器保管室',
  ],
  // x-ray-room-key
  '64ccc246ff54fb38131acf29': [
    'good',
    '医療品が多い',
    '69番小児診療所 2階',
    '放射線治療室',
  ],
  // beluga-restaurant-director-key
  '64ccc1fe088064307e14a6f7': [
    'good',
    'PC、貴重品、引き出し',
    'レストラン「ベルーガ」3階',
    '支配人の事務室',
  ],
  // cardinal-apartment-key
  '68c165f1903341d88b092b2a': [
    'good',
    'PC、工具箱2つ、武器ロッカー、貴重品',
    'Cardinalアパート 2階',
    '2号室と、その寝室',
  ],
  // tarbank-cash-register-department-key
  '64ccc2111779ad6ba200a139': [
    'good',
    '銀行の金庫とレジ',
    'タルバンク 1階',
    'レジ窓口',
  ],
  // iron-gate-key
  '63a39f6e64283b5e9c56b289': [
    'good',
    '3つの扉。貴重品、注射器、電子部品',
    'チェカンナヤ通り15番地 3階',
    '1番、2番、4番の監房',
  ],
  // pier-door-key
  '6866adbe09b973bf45094339': [
    'good',
    '脱出地点「Zubr Boat」への扉',
    '',
    '埠頭への扉',
  ],
  // admins-key
  '6a33c17933cff6b88c08902e': [
    'good',
    '脱出地点を使えるようにするスイッチがある部屋',
    '1階',
    'システム管理者の事務室',
  ],
  // terragroup-labs-managers-office-room-key
  '5c1e2a1e86f77431ea0ea84c': [
    'good',
    '金庫、PC2台、貴重品、ブルーカードの出現場所',
    '2階',
    'O21（所長室）',
  ],
  // terragroup-labs-weapon-testing-area-key
  '5c1e2d1f86f77431e9280bee': [
    'good',
    '武器箱2つ、武器、武器MOD',
    '1階',
    'O11（武器試験場）',
  ],
  // old-house-room-key
  '6761a6ccd9bbb27ad703c48a': [
    'good',
    '武器箱2つ、軍用バッテリー、貴重品',
    '倉庫（Train Depot）の古い家',
    '部屋',
  ],
  // old-house-toilet-key
  '6939948dc2ceb9acd7082eb2': [
    'good',
    '軍用バッテリーが必ず出る。使えるのは1回',
    '倉庫（Train Depot）の古い家',
    'トイレ',
  ],
  // zb-014-key
  '591afe0186f77431bd616a11': [
    'good',
    '脱出地点「ZB-014」と大型の武器箱',
    '',
    'ZB-014の入口',
  ],
  // dorm-room-103-key
  '5938994586f774523a425196': [
    'low',
    '食料だけ',
    '社員寮（3階建て）1階',
    '103号室',
  ],
  // dorm-room-104-key
  '591383f186f7744a4c5edcf3': [
    'low',
    '工具箱、ジャケット2つ',
    '社員寮（2階建て）1階',
    '104号室',
  ],
  // dorm-room-108-key
  '5914578086f774123569ffa4': [
    'low',
    'PC、引き出し、現金',
    '社員寮（3階建て）1階',
    '108号室',
  ],
  // dorm-room-118-key
  '5672c92d4bdc2d180f8b4567': [
    'low',
    '武器、武器修理キット',
    '社員寮（3階建て）1階',
    '118号室',
  ],
  // dorm-room-203-key
  '5938504186f7740991483f30': [
    'low',
    'バッグ2つだけ',
    '社員寮（3階建て）2階',
    '203号室',
  ],
  // dorm-room-206-key
  '5938603e86f77435642354f4': [
    'low',
    '水だけ',
    '社員寮（2階建て）2階',
    '206号室',
  ],
  // dorm-room-218-key
  '5780cf9e2459777df90dcb73': [
    'low',
    '武器、武器MOD',
    '社員寮（3階建て）2階',
    '218号室',
  ],
  // dorm-room-303-key
  '593aa4be86f77457f56379f8': [
    'low',
    '武器、木箱',
    '社員寮（3階建て）3階',
    '303号室',
  ],
  // dorm-room-308-key
  '5780cf722459777a5108b9a1': [
    'low',
    '現金だけ',
    '社員寮（3階建て）3階',
    '308号室',
  ],
  // dorm-room-315-key
  '5780cf692459777de4559321': [
    'low',
    '現金、武器',
    '社員寮（3階建て）3階',
    '315号室',
  ],
  // folding-car-key-1
  '59136f6f86f774447a1ed173': [
    'low',
    'グレネードの箱だけ',
    '社員寮の前',
    '白い車のトランク',
  ],
  // gas-station-storage-room-key
  '5913877a86f774432f15d444': [
    'low',
    '医療ケース、医療バッグ',
    '新ガソリンスタンド',
    '廊下の右側、手前の部屋（物置）',
  ],
  // machinery-key
  '5937ee6486f77408994ba448': [
    'low',
    'タスク専用。ほかに物は出ない',
    '建設現場',
    '燃料トラックの運転席',
  ],
  // military-checkpoint-key
  '5913915886f774123603c392': [
    'low',
    '弾薬箱、グレネードの箱、武器ロッカー',
    '軍の検問所',
    '監視塔',
  ],
  // portable-bunkhouse-key
  '5938144586f77473c2087145': [
    'low',
    '武器箱、弾薬',
    'バスの車庫と建設現場の間',
    '2段目の詰所',
  ],
  // portable-cabin-key
  '5780d07a2459777de4559324': [
    'low',
    'ジャケット3つ',
    'トレーラーパークの隣',
    '可搬式の詰所',
  ],
  // security-post-key
  '6aa2f73005eae7bedb0ad83e': [
    'low',
    'クレーンのある区画への近道',
    'クレーンのある区画',
    '詰所の内側の扉',
  ],
  // trailer-park-portable-cabin-key
  '5913611c86f77479e0084092': [
    'low',
    '中身はほとんどない',
    'トレーラーパーク',
    '可搬式の詰所',
  ],
  // unknown-key
  '593962ca86f774068014d9af': [
    'low',
    'タスク専用。ほかに物は出ない',
    'クレーンのある区画',
    '小屋',
  ],
  // vaz-car-key
  '5913651986f774432f15d132': [
    'low',
    'Wikiでは、今は使える扉がないとされている',
  ],
  // horse-restaurant-toilet-key
  '658199a0490414548c0fa83b': ['low', '中身は未確認'],
  // unity-credit-bank-cash-register-key
  '6581998038c79576a2569e11': ['low', '現金、引き出し', '銀行', '2番窓口'],
  // oli-administration-office-key
  '5ad5ccd186f774446d5706e9': [
    'low',
    'PC1台',
    'OLI、トイレの向かい',
    '管理事務室',
  ],
  // oli-logistics-department-office-key
  '5ad5cfbd86f7742c825d6104': ['low', 'PC1台', 'OLI', '物流部事務室'],
  // oli-outlet-utility-room-key
  '5ad5d20586f77449be26d877': ['low', '日用品', 'OLI', '備品保管室'],
  // power-substation-utility-cabin-key
  '5ad5d49886f77455f9731921': ['low', '武器箱、散弾銃', '変電所', '作業小屋'],
  // cold-storage-room-key
  '61a6446f4b5f8b70f451b166': ['low', '中身は未確認'],
  // conference-room-key
  '62987cb98081af308d7558c8': [
    'low',
    'PC、引き出し。金庫は開けられない',
    '灯台の島の警備棟 2階',
    '会議室',
  ],
  // convenience-store-storage-room-key
  '61a64428a8c6aa1b795f0ba1': [
    'low',
    '医療ケース、工具箱、食料',
    '大通り沿いのコンビニエンスストア',
    '貯蔵室（青い扉）',
  ],
  // merin-car-trunk-key
  '61aa5b518f5e7a39b41416e2': [
    'low',
    '車のトランク。電子部品や注射器が出ることがある',
    'マップ西側の小さな駐車場',
    'Merinのトランク',
  ],
  // police-truck-cabin-key
  '61aa5aed32a4743c3453d319': [
    'low',
    '機密情報、武器',
    '浄水場の西側の道路',
    '護送車の車室',
  ],
  // rogue-usec-workshop-key
  '61aa81fcb225ac1ead7957c3': [
    'low',
    '工具箱2つ、武器MOD',
    '浄水場の東側の小屋',
    'Rogue USECの作業小屋',
  ],
  // usec-cottage-room-key
  '66265d7be65f224b2e17c6aa': [
    'low',
    '貴重品、現金',
    '青いシャレーのガレージ 2階',
    '部屋',
  ],
  // rb-mp11-key
  '5d80c93086f7744036212b41': [
    'low',
    '工具箱、ジャケット、機密情報',
    '修理棟（ブラックナイト）2階',
    'RB-MP11',
  ],
  // rb-mp12-key
  '5d80c95986f77440351beef3': [
    'low',
    'ジャケット、木箱、機密情報',
    '修理棟（ブラックナイト）1階',
    'RB-MP12',
  ],
  // rb-mp13-key
  '5d80cbd886f77470855c26c2': [
    'low',
    '引き出し、工具、機密情報',
    '修理棟（ホワイトナイト）1階',
    'RB-MP13',
  ],
  // rb-psp1-key
  '5d80cb3886f77440556dbf09': [
    'low',
    '食料と補給クレート',
    '地下倉庫の北西',
    'RB-PSP1（柵で囲まれた区画）',
  ],
  // rb-psp2-key
  '5d95d6fa86f77424484aa5e9': [
    'low',
    '食料と補給クレート',
    '地下倉庫の南西',
    'RB-PSP2（柵で囲まれた区画）',
  ],
  // rb-psv1-key
  '5d80cb5686f77440545d1286': [
    'low',
    '食料と補給クレート',
    '地下倉庫の南東',
    'RB-PSV1（柵で囲まれた区画）',
  ],
  // rb-psv2-key
  '5d95d6be86f77424444eb3a7': [
    'low',
    '補給クレート',
    '地下倉庫の北東',
    'RB-PSV2（柵で囲まれた区画）',
  ],
  // rb-rh-key
  '5da5cdcd86f774529238fb9b': [
    'low',
    '武器ラック、引き出し',
    '航空管制センター（キング）3階',
    'RB-RH',
  ],
  // rb-tb-key
  '5d80c6fc86f774403a401e3c': [
    'low',
    '武器MOD、武器ラック',
    '兵舎（ブラックポーン）の地下',
    'RB-TB',
  ],
  // health-resort-east-wing-room-310-key
  '5a0eec9686f77402ac5c39f2': [
    'low',
    'バッグ2つ、貴重品',
    '保養所 東棟 3階',
    '310号室',
  ],
  // health-resort-west-wing-office-room-112-key
  '5a0dc95c86f77452440fc675': [
    'low',
    '食料。カードキーの出現場所だが、確率は低い',
    '保養所 西棟 1階',
    '112号室',
  ],
  // health-resort-universal-utility-room-key
  '5a0ea79b86f7741d4a35298e': [
    'low',
    '日用品、建材、工具',
    '保養所 西棟 2階と3階',
    '保管室（227号室と327号室の隣）',
  ],
  // smw-car-key
  '5a0eb38b86f774153b320eb0': [
    'low',
    '食料、現金、武器',
    '鍵のかかっていない別荘',
    '青い車のトランク',
  ],
  // aspect-company-office-key
  '64ce572331dd890873175115': [
    'low',
    '建物の入口。使えるのは1回',
    'Aspect社',
    '建物の入口',
  ],
  // backup-hideout-key
  '6398fd8ad3de3849057f5128': [
    'low',
    '木箱、バッグ、工具箱。使えるのは1回',
    '映画館の階段の下',
    '予備の隠れ家',
  ],
  // car-dealership-directors-office-room-key
  '63a399193901f439517cafb6': [
    'low',
    'PC、引き出し。先に立入禁止区画の鍵が必要',
    'カーディーラーLexOs 2階',
    '役員室（立入禁止区画の中）',
  ],
  // concordia-apartment-34-room-key
  '64ccc1d4a0f13c24561edf27': [
    'low',
    '貴重品、電子部品、食料',
    'コンコルディア 3階',
    '34号室の寝室',
  ],
  // concordia-apartment-63-room-key
  '64ccc1f4ff54fb38131acf27': [
    'low',
    '貴重品、電子部品、医療品',
    'コンコルディア 2階',
    '63号室のリビング',
  ],
  // concordia-apartment-64-key
  '63a71e922b25f7513905ca20': [
    'low',
    '貴重品、食料、事務室の鍵',
    'コンコルディア 2階',
    '64号室',
  ],
  // concordia-apartment-64-office-room-key
  '63a71e86b7f4570d3a293169': [
    'low',
    'PC1台。先に64号室の鍵が必要',
    'コンコルディア 2階',
    '64号室の事務室',
  ],
  // concordia-apartment-8-home-cinema-key
  '64ccc1ec1779ad6ba200a137': [
    'low',
    '貴重品、電子部品',
    'コンコルディア 3階',
    '8号室のシアタールーム',
  ],
  // concordia-apartment-8-room-key
  '63a71e781031ac76fe773c7d': [
    'low',
    '貴重品',
    'コンコルディア 3階',
    '8号室の寝室',
  ],
  // construction-site-bunkhouse-key
  '63a39cb1c9b3aa4b61683ee2': [
    'low',
    'ジャケット2つ、医療ケース、バッグ',
    '建設現場の詰所 2階',
    '寝床',
  ],
  // cult-victims-apartment-key
  '68e96180901b9b10270f1eed': [
    'low',
    '食料だけ',
    'クリモフ商業施設の裏の集合住宅 3階',
    '5号室',
  ],
  // elektroniks-key
  '68e95d71a3d110355b03e529': [
    'low',
    'ストーリー用。食料と引き出し',
    'クリモフ通り14A番地 1階',
    '2号室',
  ],
  // mvd-academy-entrance-hall-guard-room-key
  '6582dc4b6ba9e979af6b79f4': [
    'low',
    '弾薬、バッグ、武器',
    'MVDアカデミー',
    '受付（守衛室）',
  ],
  // negotiation-room-key
  '6582dbe43a2e5248357dbe9a': [
    'low',
    'PC、医療バッグ、飲み物',
    'ズメイスキー通り6番地',
    '交渉室',
  ],
  // pe-teachers-office-key
  '64ccc268c41e91416064ebc7': [
    'low',
    '貴重品、食料',
    '30番学校の体育館 1階',
    '体育教師の事務室',
  ],
  // pinewood-hotel-room-215-key
  '63a39f08cd6db0635c197600': [
    'low',
    '鍵付きのスーツケース、食料',
    'Pinewoodホテル 北棟 2階',
    '215号室',
  ],
  // primorsky-46-48-skybridge-key
  '63a39e1d234195315d4020bd': [
    'low',
    'PC、貴重品。使えるのは1回',
    'プリモルスキー通り48番地 4階',
    '10号室（スカイブリッジ側の扉）',
  ],
  // primorsky-48-apartment-key
  '63a71eb5b7f4570d3a29316b': [
    'low',
    '貴重品、電子部品',
    'プリモルスキー通り48番地 2階',
    '6号室のリビング',
  ],
  // rus-post-car-key
  '68e63b56ad8cba49190ea529': [
    'low',
    'ストーリー用。ほかに物は出ない',
    '郵便局の前',
    '青い郵便車の運転席とトランク',
  ],
  // stair-landing-key
  '63a39fd1c9b3aa4b61683efb': [
    'low',
    '物は出ない。階段への近道',
    'チェカンナヤ通り15番地 2階',
    '東側の階段への扉',
  ],
  // terragroup-corporate-apartment-key
  '67ee7680562d5057e60ccc3a': [
    'low',
    'スーツケース。奥の隠し部屋にはカードキーが必要',
    'Cardinalアパート 2階',
    '1号室',
  ],
  // zmeisky-3-apartment-8-key
  '63a39dfe3901f439517cafba': [
    'low',
    'バッグ、ジャケット、貴重品',
    'ズメイスキー通り3番地 2階',
    '8号室',
  ],
  // zmeisky-3-apartment-key
  '68e960db934bf7b02d005dab': [
    'low',
    '貴重品、日用品、食料',
    'ズメイスキー通り3番地 1階',
    '7号室',
  ],
  // zmeisky-5-apartment-20-key
  '63a39df18a56922e82001f25': [
    'low',
    'バッグ、電子部品、食料',
    'ズメイスキー通り5番地 5階',
    '20号室',
  ],
  // key-01
  '679baa2c61f588ae2b062a24': [
    'low',
    'The Labyrinthの仕掛け用。毒の池の水を抜くボタン',
    '',
    '1番の出現部屋',
  ],
  // key-02
  '679baa4f59b8961f370dd683': [
    'low',
    'The Labyrinthの仕掛け用。バルブハンドルがある2階',
    '',
    '2番の出現部屋',
  ],
  // key-03
  '679baa5a59b8961f370dd685': [
    'low',
    'The Labyrinthの仕掛け用。ガスバーナーがある区画',
    '',
    '3番の出現部屋',
  ],
  // key-04
  '679baa9091966fe40408f149': [
    'low',
    'The Labyrinthの仕掛け用。散弾銃の罠を止めるレバー',
    '',
    '4番の出現部屋',
  ],
  // Keys of boxes and tills. The wiki says what they open.
  '5d08d21286f774736e7c94c3': [
    'good',
    'Shturmanの隠し箱（Common fund stash）',
    '製材所の丸太置き場',
  ],
  '5a0eff2986f7741fd654e684': ['low', '金庫', '保養所 西棟3階', '321号室'],
  '5a0f08bc86f77478f33b84c2': ['low', '金庫', '保養所 管理棟', '事務室'],
  '5a0f0f5886f7741c4e32a472': ['low', '金庫', '保養所 管理棟2階', '倉庫'],
  '5a0f068686f7745b0d4ea242': [
    'low',
    '金庫。建物に入るには「コテージの裏口の鍵」も必要',
    'コテージ2階',
  ],
  '5ad7217186f7746744498875': ['low', 'レジ18台', 'OLIの入口側'],
  '5ad7247386f7747487619dc3': ['low', 'レジ30台', 'Goshanの入口側'],
  '5ad7242b86f7740a6a3abd43': ['low', 'レジ20台', 'IDEAの入口側'],
};

/** Where the door of a key is: building, floor and room. */
export const doorOf = (key: string) =>
  (keys[key]?.slice(2) ?? []).filter(Boolean).join(' ');

/** The layer on which a key is shown once the player has it. */
export const keyLayer = (id: string) =>
  (({ rare: 'keyRare', good: 'keyGood', low: 'keyLow' }) as const)[
    keys[id]?.[0] ?? 'low'
  ];
