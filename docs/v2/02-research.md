# 改善点ごとの調査

[現行バージョンの改善点](01-current-issues.md) の番号ごとに、解決方法を調べた。2026-12-31 時点。ゲームの情報は [Escape from Tarkov Wiki*](https://wikiwiki.jp/eft/) を優先し、Tarkov.dev のデータと照合した。

wikiwiki.jp と X は直接開けなかったため、検索結果に表示される範囲で確認した。X の投稿は公開検索で見つかったものだけを参照している。

## タスクの解放条件 (1、2)

2026 年 8 月の更新 1.1.0.0 で、多くのサイドタスクはトレーダーの LL ごとのグループに分かれた。次のグループは「現在の LL のタスクを数件完了する」か「次の LL に上げる」のどちらかで解放される ([公式の更新情報](https://www.escapefromtarkov.com/support/knowledge/555)、[Steam](https://store.steampowered.com/news/app/3932890/view/686386819418294180)、[4Gamer](https://www.4gamer.net/games/375/G037564/20260717055/))。

Tarkov.dev のデータでは、この条件が `globalVariable` という番号と数だけで入っている。番号をトレーダーごとに並べると LL1 から LL4 の順になることを、Wiki の記述 4 件と照合して確認した。

| タスク                         | Wiki の記述         | データの条件 |
| ------------------------------ | ------------------- | ------------ |
| Ragman「A Big Loss」           | LL1 のタスクを 1 つ | 1 番目、1 件 |
| Ragman「Big Sale」             | LL2 のタスクを 2 つ | 2 番目、2 件 |
| Therapist「Pharmacist」        | LL1 のタスクを 2 つ | 1 番目、2 件 |
| Therapist「Shipment Tracking」 | LL1 のタスクを 4 つ | 1 番目、4 件 |

この対応により「Ragman の LL2 タスクをあと 1 件」と表示できる。LL1 の最初のグループを示すデータはないため、件数は推定になる。推定であることを画面に示し、利用者が「受注中」にした場合はその記録を優先する。

選択肢を減らす効果は一定ではない。50 の実験をまとめた分析では平均の効果はほぼゼロで、選ぶ難しさや好みの明確さによって変わる ([Scheibehenne ほか 2010](https://doi.org/10.1086/651235))。タスクを非表示にするのではなく、受注可能なタスクを上に表示し、未解放のタスクには理由を示す。

## 必要なアイテムの表示方法 (3、4)

レイド単位で準備するツールは、操作の流れがよく似ている。マップを選び、数件のタスクを選び、持ち物を 1 つの一覧にまとめ、選んだ地点だけを地図に表示する。

| ツール                                      | 参考にした点                                                       |
| ------------------------------------------- | ------------------------------------------------------------------ |
| [KAPPER](https://kapper.jp/)                | 目標の種類の表示、前提タスクの自動追加、完了後の取り消し           |
| Lost Cow of Tarkov                          | 選んだタスクから数量入りの持ち物表を作成する                       |
| Learn to Tarkov                             | 受注可能なタスクが多いマップを先に表示する                         |
| Next Raid                                   | 受注中のタスクをマップ別に集め、目標を順に並べる                   |
| EFT Quest Helper                            | 鍵、設置品、武器、服装を各タスクの先頭に表示する                   |
| 利用者の試作「Streets タスク周回マップ II」 | 武器、装備、鍵、設置用アイテム、入手するアイテムに分け、理由を示す |

KAPPER 以外は検索結果の範囲で確認した。Claude Code で作ったと明記された同種のサイトは見つからなかった。KAPPER v2 は AI を使って作られている。

日本語表示、同じルームの仲間との共有、手動での位置指定、未解放の理由の表示は、これらのツールにない。新バージョンではこの点を強みにする。

## 最初の画面 (6、7)

内容がない画面では、現在の状態、使い方のヒント、次の操作への導線を示すとよい。読み込み中に「0 件」と表示しない ([NN/g](https://www.nngroup.com/articles/empty-state-interface-design/))。必要なデータは圧縮後で約 1.9 MB だったので、初回だけ自動で取得する。2 回目以降は手動で更新する。

最初から少し進んでいると感じると、続きやすくなる ([Nunes と Drèze 2006](https://ideas.repec.org/a/oup/jconrs/v32y2006i4p504-512.html))。洗車場のスタンプカードの実験なので、ゲームに当てはまるとは限らない。現行バージョンの進捗を引き継ぎ、受注中のタスクの前提タスクをまとめて完了にできるようにする。

## 進捗と Kappa (5)

目標が近いほど努力が増える ([Kivetz ほか 2006](https://business.columbia.edu/faculty/research/goal-gradient-hypothesis-resurrected-purchase-acceleration-illusionary-goal))。始めは小さな目標、終盤は全体の目標を示すと続きやすい ([Huang ほか 2017](https://www.gsb.stanford.edu/insights/focus-small-steps-first-then-shift-larger-goal))。通常は次に解放されるタスクを示し、Kappa は必要なときに開く補助的な表示にする。

Kappa の条件は Wiki の Fence のページを基準にした。

- 7 人のトレーダーを LL4 にする。Fence の信頼度を +3.00 にする。
- 指定されたタスクを完了する。Skier「Chemical - Part 4」、Prapor「Big Customer」、Therapist「Out of Curiosity」のうち 1 つでよい。
- レイド内で見つけた 44 点を納品する。

Tarkov.dev では Skier の条件が「Chemical - Part 3」になっている。この違いは画面にも表示する。

## 地図 (8 から 13)

- **点による地形の表示**: API にあるコンテナ、置き物、出現地点の座標を点で表示すると、寮や兵舎、街区の形が分かる。Customs、Reserve、Streets で試作して確認した。他者の画像を使わず、利用時に取得した座標だけで表示できる。
- **地図画像**: 当初は、画像の再配布の許可を確認できていないとして点だけで表示していた。依頼を受けて確認したところ、[tarkov-dev-svg-maps](https://github.com/the-hideout/tarkov-dev-svg-maps) は CC BY-NC-SA 4.0 で、タスク管理や Web の地図での利用を想定していた。非営利と出典の表示という条件を守って使用する。点による表示は、使用できる画像がないマップと、画像を取得できない場合に使う。
- **向き**: `coordinateToCardinalRotation` は手元の校正値と 10 枚すべてで一致した。Reserve の 195.2° も一致する。
- **混雑**: 地点の減らし方には、絞り込み、集約、間引きなどがある ([Ellis と Dix 2007](https://eprints.lancs.ac.uk/id/eprint/12942))。目的地を自動で省略すると困るため、選んだタスクだけを表示する絞り込みを使う。
- **一覧との対応**: タスクに文字を割り当て、一覧と地図で同じ文字を使う。数字はルートの順番に使う。

## 操作 (14 から 20)

- **確認より取り消し**: 確認画面は、繰り返し表示すると読まれなくなる。元に戻せない操作だけに使い、ほかの操作は後から取り消せるようにする ([NN/g](https://www.nngroup.com/articles/confirmation-dialog/)、[Raskin](https://alistapart.com/article/neveruseawarning/))。
- **段階的な表示**: よく使う項目を先に表示し、残りは分かりやすい名前の項目にまとめる。階層は 2 つまでにする ([NN/g](https://www.nngroup.com/articles/progressive-disclosure/))。
- **アイコンと文字の併記**: 文字がなくても意味が伝わるアイコンは少ない ([NN/g](https://www.nngroup.com/articles/icon-usability/))。
- **ボタンの大きさ**: 24 × 24 px 以上にするか、間隔を空ける。地図上の密集したアイコンは例外 ([WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html))。親指での操作は約 9.2 から 9.6 mm が目安 ([Parhi ほか 2006](https://doi.org/10.1145/1152215.1152260))。
- **ボトムシート**: 地図の上に重ねる表示は有効だが、閉じるボタンと「戻る」への対応が必要になる。長い内容には向かない ([NN/g](https://www.nngroup.com/articles/bottom-sheet/))。スマートフォンでは「計画」と「地図」を切り替え、それぞれを画面いっぱいに使う。
- **情報量の多い画面**: 使いながら覚えられるようにし、情報を減らさずに整理し、画面間を移動しやすくする ([NN/g](https://www.nngroup.com/articles/complex-application-design/))。

## デザインの指針

指定の 10 件 (Taste Skill、Impeccable、Hallmark、Emil Skills、UI UX Pro Max、Anthropic frontend-design、No Slop UI、Design Anti Slop、No Slop Design、Uizze) を読み、共通する指針を採用した。

- 作業用の画面では、装飾より情報の配置を優先する。入れ子のカード、数字だけの大きなパネル、ぼかしや光彩を使わない。
- 強調色は、主な操作、選択中、状態だけに使う。色だけで意味を伝えない。
- 文字と背景のコントラスト比は 4.5:1 以上にする。キーボードのフォーカスを必ず表示する。
- アニメーションは、状態の変化を伝える 100 から 200 ms のものに限る。動きを減らす設定に対応する。
- 読み込み中、データなし、エラー、件数が多い場合の各状態に対応する。

## 複数の要素を同時に使うとき (2027-01-01)

操作を組み合わせて見つけた問題 ([一覧](04-operation-test.md#複数の要素を同時に使ったとき-2027-01-01)) ごとに、既存の方法を比べた。

| 問題                             | 比べた方法                                                                                                                                                                                                                                                                                                                                                                                               | 採用した方法と理由                                                                                                                                                   |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 先の操作だけを取り消したい       | 操作の記録をやり直す方法と、逆の操作を今の状態に加える方法 ([Berlage 1994](https://stumbo.github.io/InterlispDraft.github.io/history/bibliography/n9jhn4pm)、[Myers ほか 2015](https://core.ac.uk/download/357621637.pdf)、[Baseline 2025](https://arxiv.org/pdf/2512.09762))。同じ対象を続けて変えたときの問題は [Cass と Fernandes 2007](https://rd.springer.com/chapter/10.1007/978-3-540-70816-2_14) | 後者。操作の前後の差だけを今の状態から除く。操作の種類ごとの取り消し処理が不要になり、後の操作も残る。同じ項目をその後に変えていた場合は、新しいほうを残して知らせる |
| 重なったアイコンを選びたい       | まとめて 1 つの数字にする ([markercluster](https://www.github.com/GeoCENS/Leaflet.markercluster))、押すと放射状に広げる ([Overlapping Marker Spiderfier](https://github.com/MITREDan/OverlappingMarkerSpiderfier-Leaflet))、位置をずらす ([Zoomless Maps](https://arxiv.org/abs/2008.13556))、近くの名前を一覧にする ([Excentric labeling](https://bibtex.github.io/CHI-1999-FeketeP.html))              | 一覧。まとめると種類が分からず、広げる方法とずらす方法は実際の場所から離れる。一覧なら地図の位置を変えず、名前も読める                                               |
| 小さなアイコンを押しやすくしたい | アイコンごとに見えない余白を付ける方法と、いちばん近いものを選ぶ方法 ([Bubble cursor](https://www.dgp.toronto.edu/papers/tgrossman_CHI2005.pdf))                                                                                                                                                                                                                                                         | 後者。余白どうしが重ならず、密集した場所でも見えているものが開く                                                                                                     |
| 詳細が、選んだ場所を隠す         | 隠れた部分を別の場所に描く ([Shift](https://projects.csail.mit.edu/hci-reading/papers/chi2007-vogel.pdf))、地図の中心を空いている側へずらす ([Mapbox の例](https://docs.mapbox.com/mapbox-gl-js/example/offset-vanishing-point-with-padding/))                                                                                                                                                           | 詳細を反対側に置き、足りない分だけ地図をずらす。毎回中心に移すと、周りとの位置関係を見失うため                                                                       |
| 読み上げの名前                   | [WCAG 2.5.3](https://www.w3.org/WAI/WCAG21/Understanding/label-in-name)、[G208](https://w3.org/WAI/WCAG21/Techniques/general/G208)                                                                                                                                                                                                                                                                       | 画面の文字を名前の先頭に置き、補足を後ろに加える                                                                                                                     |

## 参考資料の読み直し (2027-01-01)

依頼者が示した資料をすべて読み直し、現在の画面と照らし合わせた。

| 資料                                                                                     | 読めた範囲                             | 画面への反映                                                                                       |
| ---------------------------------------------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Impeccable、Emil Skills、Uizze、UI UX Pro Max                                            | 全文と点検の手順                       | 長い名前、0 件、多数の件数、狭い画面で崩れないかを確認。キーボードの位置、取り消し、状態の色を修正 |
| No Slop UI、Design Anti Slop、No Slop Design、Hallmark、Taste Skill、frontend-design     | 全文。付属の検査は手元で実行           | 枠線の重なり、意味のない色、説明の繰り返しを削除。残る指摘は、宣伝用のページ向けで当てはまらない   |
| [AnIT012/nihongo](https://github.com/AnIT012/nihongo)                                    | 全文と検査の規則                       | 画面と文書の表記を統一                                                                             |
| [Apple のガイドライン](https://developer.apple.com/jp/design/human-interface-guidelines) | 関係する章                             | 文字の大きさ、余白、ボタンの強調、色だけに頼らない表示                                             |
| [KAPPER](https://kapper.jp/)                                                             | 公開ページ                             | 目標の種類の表示、取り消し。Kappa は補助の画面にする                                               |
| 依頼者の試作 3 点 (Streets、Woods、Shoreline)                                            | 全文                                   | 逆順のルート、達成数、持ち物、部屋の名前は対応済み。画像と 3D の地図は利用条件が不明のため使わない |
| [wikiwiki.jp](https://wikiwiki.jp/eft/)                                                  | 自動での取得を拒否するため、直接は不可 | 検索結果に出る範囲だけを確認。画面からはリンクで開ける                                             |
| X の投稿と e5_399 のページ                                                               | 作業環境から接続できない               | 検索結果に出る範囲だけを確認                                                                       |

## 権利と規約

KAPPER の運営者は 2026 年 12 月に、ゲームの素材や外部ソフトの許可は出していないと開発元から回答を受けたと公表している。新バージョンではゲームから抽出した画像やアイコンを使わず、位置は手動での指定に限る。地図画像はコミュニティの協力者が描いた図で、作者の許諾はあるが、開発元の承認を示すものではない。[データ出典と利用条件](../DATA_SOURCES.md) の判断に従う。
