# データ出典と利用条件

## スクリーンショットと規約

### 利用許可の確認が必要な範囲

[Battlestate Games のライセンス契約](https://www.escapefromtarkov.com/legals/license_agreement)（表示上の更新日 2026-10-30）第 4.3.4 項の「data retrieval」は、ゲームやランチャーが表示・保存する情報を外部ソフトで収集する行為を制限している。特定の外部 UI の利用許可は同社の裁量に委ねられる。同項の「fraud」でもゲーム進行を容易にする未許可のソフトに言及しており、違反時にはアクセス停止の可能性がある。

通常の撮影機能が保存したファイル名から位置や向きを読み、レイド中に表示・共有する用途について、明示的な許可は確認できなかった。ファイル名だけをローカルで処理しても上記の制限に該当する懸念がある。実装・利用の前に、フォルダー監視、名前の解析、地図への表示、仲間への共有それぞれの可否を [公式サポート](https://www.escapefromtarkov.com/support) に確認し、回答と適用条件を記録する。確認が取れるまでは自動取得を保留し、位置は手動で指定する。

[Steam の製品情報](https://store.steampowered.com/app/3932890/Escape_from_Tarkov/) に BattlEye の使用が記載されている。[BattlEye の FAQ](https://www.battleye.com/support/faq/) は第三者ソフトに対する一般的な説明で、当該用途に対する個別の承認や安全性の保証は確認できない。

### 公開されているファイル名の観察例

以下は第三者の報告に基づく。ゲーム本体や実ファイルにはアクセスしていない。ゲーム側が互換性を保証する仕様書や、形式とゲームバージョンの対応表は確認できなかった。

- [Tarkov GPS](https://tarkovgps.com/) はゲーム内の撮影キーと、標準的な保存先 `Documents\Escape From Tarkov\Screenshots` を案内している。保存先やキー割り当てには環境差があり得る。
- [devkey の解説](https://blog.devkey.jp/posts/escape-from-tarkov-screenshot-location/) と [Go での解析例](https://dev.to/snowbizzon/parsing-escape-from-tarkov-screenshot-filenames-into-a-live-minimap-in-go-bpb) には、日時、位置 3 成分、回転 4 成分、末尾の数値と括弧付き番号を含む例がある。[Tarkov Map Pro の例](https://tarkovmappro.com/blog/how-screenshot-position-works/) では末尾の数値がない。末尾の意味や版ごとの違いは未検証。
- 形式を説明するために作成した架空の例は `2026-10-01[12-34]_10.00, 2.00, -4.00_0.00000, 0.00000, 0.00000, 1.00000_9.50 (0).png`。
- 位置はカメラの X・Y・Z、回転は四元数の x・y・z・w と解釈されている。水平面は X・Z で、Y は高さを示す。マップ ID、階層、画像上のピクセル座標、地図上の北はこの例から確定できない。地図の選択と個別の座標校正が必要で、カメラの向きとキャラクターの体の向きも一致するとは限らない。

許可が得られた場合も、[ブラウザーのフォルダー選択 API](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker) には対応ブラウザー、安全なコンテキスト、利用者の操作が必要になる。権限拒否や非対応時には手動操作を維持する。画像本体、ファイル名、ローカルパスは共有対象に含めない。

## 地図とタスクの調査メモ

- [Tarkov GPS](https://tarkovgps.com/) の階層選択、仲間との共有、ピン配置と、[Tarkov Task Map](https://tarkovtaskmap.github.io/) の左右パネル、脱出地点、タスク絞り込み、バックアップを確認。デザインやコードの転用は行っていない。[Claude Artifact](https://claude.ai/artifact/NfySpkecrmiuFYM93H8A9Q) は取得できず、内容未確認。
- [Tarkov.dev](https://tarkov.dev/api/) は EFT 関連ツールへの API 利用を無料で案内している。旧 GraphQL は終了の応答。現行の [JSON API 一覧](https://json.tarkov.dev/endpoints) に従い regular と pve の tasks / maps を取得。調査時の通常 PvP は 506 件、PvE は 523 件のタスク。日本語の訳は tasks_ja、items_ja、traders_ja、maps_ja の辞書を使用できる。データの複製配布許可は別途確認が必要。調査用応答は .local-tools/research 内にあり、Git 追跡対象外。
- [コミュニティ地図](https://github.com/the-hideout/tarkov-dev-svg-maps) は 2026-12-31 に条件を確認し、新しい版だけで採用した。現在の版には実地図の画像を同梱していない。[確認した内容](#新しい版で配る地図画像) を参照。

## 実装に取り込んだ範囲

- JSON API は 2 モード別に 6 応答を使用する。タスク名、目標数、鍵や関連アイテム、対象域と出現候補、脱出・移動先・鍵・危険地点・ボス候補を表示する。地図・タスク辞書に和訳がない場合は原語や ID を残す。API から各自の進捗、現在地、正確な階層、通行可能経路は取得しない。手動入力した地点には本人の出典、確度、登録時刻を付ける。取得日時は元データの調査日時を保証しない。
- 練習画像と例題は撤去済み。実地図画像・他サイトのコード・API データ一式は配布に含めない。個人が手元で追加する画像は各自の利用条件に従う。
- 使用パッケージのライセンスは package-lock.json と各パッケージの LICENSE が基準。Leaflet は BSD-2-Clause、Lucide React は ISC（由来するアイコンを含め LICENSE を参照）、React・Zod・Supabase JS は MIT。テスト用 PGlite は Apache-2.0、Vitest・Testing Library・jsdom は MIT。配布時は推移依存も含めて表示要件を再確認する。

## 利用者提供の地図

2026-12-30 に指定されたプロジェクト直下の Maps の 10 枚をローカルで参照した。ファイル内の出典・作者表示を保持し、元画像には変更を加えていない。提供物の外部再配布許諾は未確認。Git、公開用 dist、Supabase には画像を含めない。別 PC では各利用者が許諾を確認した画像を用意すること。対応する版と精度の制約は [座標の説明](MAP_COORDINATES.md) に記載。

## 2026-12-31 画像の再配布に関する確認

| 画像                                                     | 表示された作者・条件                                                                                                   | 判断                               |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Factory、Interchange                                     | RE3MR。Interchange は Wiki と協力。[作者 FAQ](https://reemr.se/about/) はサイトやアプリで CC BY-NC-SA 4.0 の遵守を要求 | 版と第三者素材の条件を配布前に照合 |
| Ground Zero                                              | XTYCHO、画像内に CC BY-NC-SA 4.0 表記                                                                                  | 版と出典 URL を配布前に照合        |
| Customs、Labs                                            | MONKIMONKIMONK。Customs は GBCHAOSMASTER による変更の表記                                                              | 利用許諾未確認                     |
| Woods、Lighthouse、Reserve、Shoreline、Streets of Tarkov | Jindouz の制作または更新の表記                                                                                         | 原作者・改変者を含む利用許諾未確認 |

[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ja) の表示、非営利、変更明示、改変物の継承条件を確認する。全 10 枚を引き続き配布対象外とする。アプリのログイン制限だけでは公開サーバー上の静的画像を保護できない。

上の判断は利用者提供の 10 枚が対象で、次の画像とは別のもの。

## 新しい版で配る地図画像

[tarkov-dev-svg-maps](https://github.com/the-hideout/tarkov-dev-svg-maps) の SVG 10 枚を、内容を変えずに `src/v2/map/drawings` に置いた。条件は 2026-12-31 に同リポジトリの LICENSE と README で確認した。

| 条件                                     | 対応                                                                               |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| CC BY-NC-SA 4.0 の表示                   | 地図の右下に作者、配布元、ライセンスへのリンクを常に出す。設定にも加工の内容を書く |
| 非営利                                   | 広告、有料機能、寄付の見返りを付けない。付ける場合は先に画像を外す                 |
| 継承                                     | ファイルは変えていない。描き変えて配る場合は同じライセンスにする                   |
| チート、レーダー、ESP などでの利用の禁止 | ゲームに接続せず、位置は手動だけにする。自動測位を入れると許諾を失うおそれがある   |

座標の対応値は tarkov-dev の `src/data/maps.json` (MIT、Copyright (c) 2019 Oskar Risberg) を参照した。作者の許諾であり、Battlestate Games の承認を示すものではない。

階の高さも同じ `maps.json` の値を `src/v2/map/levels.ts` に写した。MIT の表示は `src/v2/map/tarkov-dev-LICENSE.txt` に置き、配信する `v2/THIRD_PARTY_LICENSES.md` にも加える。値は 2026-12-31 に、Tarkov.dev の部屋番号付きの扉 (Shoreline の保養所、Customs の寮) と照合した。Shoreline は丘が上の階と判定されるため保養所だけに限り、Interchange の階の名前は地図画像に合わせた。
