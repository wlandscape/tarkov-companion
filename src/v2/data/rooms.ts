/**
 * The building, floor and room of goals, by goal id, as the English wiki told
 * them on 2027-01-01. Goals behind a locked door are not listed: the key says
 * where that is (see keys.ts).
 */
export const goalRooms: Record<string, string> = {
  // Shooting Cans
  '657333fee3fbaa77d3b5cd7c': 'タルバンクのビル 3階（建物内の表示は5） 事務室',
  '6573340403f471fb2bb12df1': 'Capital Insightのビル 3階 奥の事務室',
  // Saving the Mole
  '6575a62a62028c6d5cb43cb7':
    'TerraGroup本社 1階 入口ホールの大きな看板の裏にある廊下',
  // Glory to CPSU
  '6a26943d55478d73e6b4fadf':
    'チェカンナヤ通り15番地 2階 東端の部屋（3階の5番の監房から、床の穴を通って降りる）',
  '64f5b876a2a5bb727b61c5ad': '博物館 2階 台所のある部屋',
  '63a7db4a3e491955e65fb88b':
    'チェカンナヤ通り15番地 2階 東端の部屋（3階の5番の監房から、床の穴を通って降りる）',
  // Chumming
  '5b4796c086f7745877352c2c': '社員寮（3階建て）3階 台所（扉のない大きな部屋）',
  // Beyond the Red Meat
  '64f6a9e6dd44b6417729b535':
    'レストラン「ベルーガ」2階のバー、3階のバー、3階の厨房、3階の支配人の事務室のどれか',
  // Chemical - Part 3
  '597a15b386f774799e5cd152': '事務棟 3階 扉を蹴り開けて入る部屋',
  // Every Hunter Knows This
  '66b38e144f2ab7cc530c3fe8': '事務棟 3階 扉を蹴り開けて入る部屋',
  '66b38e144f2ab7cc530c3fea': '社員寮（3階建て）1階と2階の間 内側の階段',
  // Thirsty - Echo
  '6660785fc37356435d193ae4': '保養所 西棟の地下',
  '66607896f2ea02201517c203': '保養所 西棟の地下',
  // Easy Money - Part 1
  '6834145ebc1f443d7603c8ab': 'Scav拠点 1階 居住区画のベッド（5台のどれか）',
  // Create a Distraction - Part 1
  '68341c4babec72d95d0c1263': 'レストラン「Olive」2階',
  // Audit
  '638fd070202cd55bee01ca11': '「ФИНАНС」のビル 2階 右側の最初の事務室',
  // Quality Standard
  '6672e47f25ab92726912c3e5': '1階 O11（作業区画）のオレンジ色のドームの中',
  // Minute of Fame
  '667a958eb30fe2e2938a6387': 'ULTRA 2階 書店「МУЗЕЙ ИСТОРИИ」',
  // Signal - Part 3
  '5ac7a83b86f774665012340b': '保養所 西棟の屋上',
  // Colleagues
  '5edab7d3cc183c769d778bc5': '保養所の前 ヘリコプターの尾部の下',
  '5edab8890880da21347b3826': '埠頭 事務所の前',
  '5edab8e216d985118871ba18': '鍵のかかったコテージ 裏庭',
  // Health Care Privacy - Part 5
  '5a6879be86f774284429b1bb': '事務棟 3階 扉を蹴り開けて入る部屋',
  '5a687a1c86f7745f2152168c': '事務棟 3階 扉を蹴り開けて入る部屋',
  // Health Care Privacy - Part 6
  '66a0f391676953651bd8b796': '脱出地点「Med Tent Gate」の中',
  // Tracker
  '5a2819c886f77460ba564f38': '保養所 東棟 1階 108号室',
  '5a3ba76486f7744d39436da2': '保養所 東棟 1階 108号室',
  '6a5cd1942858d1ede4317068': '保養所 西棟の地下 プールの近く',
  // Cargo X - Part 3
  '5a3ba7db86f7744f0e568c9c': '保養所 西棟の地下 プールの近く',
  // Wet Job - Part 4
  '5a28221e86f7741d5b719624': '保養所 管理棟 最上階 東側の事務室',
  // Missing Cargo
  '61a00eff2d708d41a34f19b4': '南東の丘のシャレー 1階',
  // Is This a Reference?
  '66d9cbb67b491f9d5304f6eb': 'チェカンナヤ通り13番地 1階 マークドルームの近く',
  '66d9cbb67b491f9d5304f6e9':
    '脱出地点「Sewer River」の中 左側の壁ぎわ（奥へ進むと脱出が始まる）',
  '66dacf2a88c7001436a67390': 'チェカンナヤ通り13番地 1階 入って右側の浴室',
  '66d9cbb67b491f9d5304f6ea': '69番小児診療所 2階',
  '66dad1d7811532f53e472c13': 'Nakataniのビル 受付の裏',
  '66dad1d941756590432b0eaa':
    'Fusionのビル 1階の南側 Kyshperskiの事務所、森の壁紙があるガラス張りの部屋',
  '66dad1dbb16caebe0e214d89': 'タルバンクのビル 3階（建物内の表示は5） 会議室',
  '66dad1edbc4fdd0c6eb38c5e': '倉庫6 2階の南側 トイレ',
  '66dad1f00e049ac7abb6d801': '倉庫6 2階の北側',
  '66dad1f22edc2103eb176de8': '社員寮（3階建て）2階 212号室',
  '66db1f8d7539f4b4eb640aff': '事務棟 1階',
  '66db1f8f564045697071d934': '地下 タンクコンテナの横',
  '66db1f928d59a9fe511dfc25': '脱出地点「Gate 0」の隣 更衣室',
  '66db1f94a147d9840ec0dfba': '事務棟 3階 鍵のかかった部屋',
  '66db1f98b8e22a92437fe5c6': 'ゲート2の横',
  '66db1f9b4f7bf01d937eb150': '研究室 2階 2番目の部屋',
  '66db1ff798d52a5a8e4ed1f8': '脱出地点「Gate 3」の中',
  '66debf2e1e254957b82711ff': '西の村の東側、1番の家 扉を蹴り開けて入る部屋',
  '66debf30802386a45d0adb60': '埠頭 事務所のトイレ',
  // Audiophile
  '63a7d8f404d3dc28a52a2104': 'プリモルスキー通り48番地 4階 10号室',
  '639135bbc115f907b14700a7': 'プリモルスキー通り48番地 4階 10号室',
  // Ballet Lover
  '63a7da6f5199ab1f7d4a774a': 'プリモルスキー通り48番地 4階 10号室',
  // House Arrest - Part 2
  '63a7dbefee7b4d0d5507baf8': 'チェカンナヤ通り15番地 1階 東側の階段',
  '63a7dbc31943b749b5021ec3':
    'チェカンナヤ通り15番地 2階 東端の部屋（3階の5番の監房から、床の穴を通って降りる）',
  // Beneath The Streets
  '66b090f5723e7bbe8b518ca8': '1階 コントロールルームの隣',
  '66b0910951c5294b9d213918': '1階 O11（作業区画）',
  '66b10eef0951e90ec383850b': '2階 脱出地点「Hangar Gate」の近く',
  // Hobby Club
  '684070a1a550c194cf2f833a': '軍の検問所 監視塔 2階 椅子の上',
  // Bad Rep Evidence
  '5a3fbdb086f7745a554f0c31': '事務棟 3階 鍵のかかった部屋',
  // Sanitary Standards
  '6a576ccec23300f0309ab511': '研究室 2階 2番目の部屋の窓ぎわ',
  '6a56800fc1311a6bb4cecf9b': '研究室 2階',
  // Pharmacist
  '5a3fb92286f77422b46cdb18': '社員寮（2階建て）1階 114号室',
  // I Need More Power
  '5a3ba62786f7742c9d4f5ee9': '保養所 東棟 2階 220号室（鍵は不要）',
  '5a3ba65f86f7743af1475f11':
    '保養所 西棟 2階 219号室（220号室のバルコニーから見ても達成できる）',
  // Weapons Circulation
  '5a2806f886f774513d3e69f5': '保養所 東棟 3階 321号室',
  // Chemical Experiments
  '6a5c10e883a51e292d11b976': '研究棟 2階 実験区画の机',
  // Supplements
  '6a5ab1920a2a6d86771ee14a': '研究棟 2階 実験区画',
  // Secrets of Polikhim
  '66ab97a5c74ce045d6c32578': '研究棟 2階',
  '66ab97d56cb6e3bfd7c79fbc': '研究室の下 保管室',
  // The Key to Success
  '5ae9c0a686f774703201f143': 'ULTRA 2階 書店「МУЗЕЙ ИСТОРИИ」',
  '5ae9c0e186f7746419683c5e': 'ULTRA 1階 書店',
  // Vitamins
  '5b478f6886f774464201225a': '研究室 2階',
  // One Less Loose End
  '669faeb6a6e02d00c47ad812': '研究室 2階 2つの部屋のどちらか',
  // Nostalgia
  '5d357e8786f7745b5e66a51a': '保養所 西棟 3階 303号室',
  '5d357e0e86f7745b3f307c56': '保養所 西棟 3階 303号室',
  // Tarkov-Style Diplomacy
  '5edabb0b0c502106f869bc03': '埠頭の事務所 2階 たんすの上',
  '5edabbff0880da21347b382b': '東側のコテージ 2階 左側の部屋',
  // Seaside Vacation
  '617bf2a6f8e6c97ec70878b7': '海岸にある西側の家 2階 ベッドの下',
  // House Arrest
  '63a7d767f32fa1316250c3da': 'チェカンナヤ通り15番地 3階 1番の監房',
  '6a5a95f70cfa2d5efcf39d77': 'Pinewoodホテル 北棟 2階 206号室',
  // Debtor
  '63a7cd3aee7b4d0d5507baee': 'Pinewoodホテル 北棟 2階 206号室',
  '6a5a9710671cbfe928bbfde2':
    'チェカンナヤ通り15番地 2階 東端の部屋（3階の5番の監房から、床の穴を通って降りる）',
  // Following the Bread Crumbs
  '63a7cfe104d3dc28a52a20fc': '1階 G12（実験区画）',
  // Spotter
  '63a7d2acee7b4d0d5507baf2': 'コンコルディア 3階 8号室の台所',
  '639c359f0a20a7001f00c7a8': 'コンコルディア 3階 8号室の台所',
  '63a7d315f32fa1316250c3d2': 'プリモルスキー通り48番地 4階 10号室の寝室',
  '639c39807c1532d85b0162a9': 'プリモルスキー通り48番地 4階 10号室の寝室',
  // The Door
  '64ee9df4496db64f9b7a4433': 'クリモフ通り16A番地 4階',
  '64ee9df4496db64f9b7a4435':
    'クリモフ通り16A番地 4階 鍵のかかった扉の前の階段',
  '64eea6059878a0569d6ec98b':
    'クリモフ通り16A番地 4階 扉の先、鎖の付いた扉の横にある暖房器具',
  // Small Business - Part 3
  '666733e0c62a5c652f3c4b45': '沼地の村 教会',
  '666733e3f2c2969cf600991b': '保養所 東棟 3階 321号室',
  // Rough Tarkov
  '66b38de6a97d8cbafd711846': 'タルバンクのビル 1階 3番窓口の前',
  // Order From Outside
  '673f61d9c2bc3dc676297fde': '航空管制センター（キング）1階 保管室',
  // The Price of Independence
  '6745c8ccb4adeab3910332cc': '工業プラントの北棟 3階 事務室',
  '6745cbee909d2013670a4a60': '工業プラントの北棟 3階 事務室',
  '6745c8de22c7ee46e3319c34':
    '軍学校（ブラックビショップ）3階 西側にある壊れた木箱',
  '6745cbee909d2013670a4a63':
    '軍学校（ブラックビショップ）3階 西側にある壊れた木箱',
  // Closer to the People
  '675c04f4db8807b75d0f38eb': 'ボイラー棟 1階 更衣室',
  // Private Club
  '675c37d2da4b531ba8daaadd': '倉庫17 2階の部屋',
  // Invasive Therapy
  '6a7ae5f20bc48d094a928d3d': '上側のシャレー 地下の医務室',
  '6a7ae5f45e291533cfe8bafa': '上側のシャレー 1階 正面入口の横',
  '6a7ae5f66e0065c75adca672': '下側のシャレー 1階 暖炉の向かいの食堂',
  // Stimulating Demand
  '6a7af0a1ab2c638179e73c4c': '黒いシャレー（南側） 地下 緑色の金属の机の下',
  // Background Check
  '5975de1f86f7744ca53b7c82':
    '社員寮（3階建て）2階 205号室の青いジャケット（必ずあります）',
  // Chemical - Part 1
  '5979fc5386f77426d702a0f3':
    '西側の貨車の中、または倉庫7の隣にある黄色いトラックの荷台',
  // Ice Cream Cones
  '5967938c86f77468cf5f9f54': '社員寮（3階建て）2階 220号室の机の上',
  // Reserve Expert
  '6a6d0ec764f81ad96ce823eb': '東側と南側の兵舎（黒・白のポーン）の武器庫',
  // Against the Conscience - Part 1
  '67e6b531ca71d03c35350b31':
    '密輸業者の基地の中（4か所のどれかに必ずあります）',
  '6834233fecd5cf3a440d8567':
    '密輸業者の基地の中（4か所のどれかに必ずあります）',
  // War Never Changes
  '69ce204c8702b378f9091e4d':
    'レベル1の医務室の中央に2個。ほかの医薬品の出現場所やスポーツバッグにも出現',
  // Radio transmitter: not done in a raid.
  '6391e31bfa894f0a866afdec': '隠れ家のインテリジェンスセンター（レベル2）',
  '6391dc3e744e45201147080b': '隠れ家のインテリジェンスセンター（レベル2）',
  '6391d9e7ee79ee703e3012e5': '隠れ家のインテリジェンスセンター（レベル2）',
};

/**
 * The floor as the wiki counts it: "2F" for "社員寮（3階建て）2階 204号室".
 * Undefined when the place is not on one certain floor.
 */
export function storeyOf(place: string) {
  const up = [...place.matchAll(/(\d)階(?!建て)/g)].map((m) => m[1] + 'F'),
    all = new Set(/地下/.test(place) ? [...up, 'B1'] : up);
  return all.size === 1 ? [...all][0] : undefined;
}
