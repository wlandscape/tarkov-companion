# 改善点ごとの調査

[現在の版の改善点](01-current-issues.md) の番号ごとに、解決のしかたを調べた。2026-12-31 時点。ゲームの情報は [Escape from Tarkov Wiki*](https://wikiwiki.jp/eft/) を優先し、データは Tarkov.dev と突き合わせた。

wikiwiki.jp と X は直接開けなかったため、検索結果に出る範囲で読んだ。X の投稿は公開検索で見つかったものだけを参照している。

## タスクの解放条件 (1、2)

2026 年 8 月の更新 1.1.0.0 で、多くのサイドタスクはトレーダーの信頼度 (LL) ごとの組に分かれた。次の組は「今の LL のタスクを数件終える」か「次の LL に上げる」のどちらかで開く ([公式の更新情報](https://www.escapefromtarkov.com/support/knowledge/555)、[Steam](https://store.steampowered.com/news/app/3932890/view/686386819418294180)、[4Gamer](https://www.4gamer.net/games/375/G037564/20260717055/))。

Tarkov.dev のデータでは、この条件が `globalVariable` という番号と数だけで入っている。番号をトレーダーごとに並べると LL1 から LL4 の順になることを、Wiki の記述 4 件と照合して確かめた。

| タスク                         | Wiki の記述         | データの条件 |
| ------------------------------ | ------------------- | ------------ |
| Ragman「A Big Loss」           | LL1 のタスクを 1 つ | 1 番目、1 件 |
| Ragman「Big Sale」             | LL2 のタスクを 2 つ | 2 番目、2 件 |
| Therapist「Pharmacist」        | LL1 のタスクを 2 つ | 1 番目、2 件 |
| Therapist「Shipment Tracking」 | LL1 のタスクを 4 つ | 1 番目、4 件 |

これで「あと Ragman LL2 のタスクを 1 つ」と示せる。LL1 の最初の組にはデータ上の目印がないため、数え方は推定になる。画面にもそう書き、本人が「受注中」にすればそちらを優先する。

選択肢を減らすこと自体の効果は一定しない。50 の実験をまとめた分析では平均の効果はほぼゼロで、選ぶ難しさや好みの明確さで変わる ([Scheibehenne ほか 2010](https://doi.org/10.1086/651235))。タスクを隠すのではなく、着手できる物を上に置き、できない理由を添える。

## 必要な物の見せ方 (3、4)

レイド単位で準備する道具は、流れがよく似ている。マップを選び、数件のタスクを選び、持ち物を 1 枚にまとめ、選んだ地点だけを地図に出す。

| 道具                                        | 参考にした点                                     |
| ------------------------------------------- | ------------------------------------------------ |
| [KAPPER](https://kapper.jp/)                | 目標の種類の札、前提の自動追加、完了後の取り消し |
| Lost Cow of Tarkov                          | 選んだタスクから数量入りの持ち物表を 1 枚作る    |
| Learn to Tarkov                             | 着手できるタスクが多いマップを先に示す           |
| Next Raid                                   | 受注中のタスクをマップ別に集め、目標を順に並べる |
| EFT Quest Helper                            | 鍵、設置品、武器、服装を各タスクの先頭に置く     |
| 利用者の試作「Streets タスク周回マップ II」 | 武器、装備、鍵、道具、拾う物に分け、理由を添える |

KAPPER 以外は検索結果の範囲で確認した。Claude Code で作ったと明記された同種のサイトは見つからなかった。KAPPER v2 は AI を使って作られている。

これらにない点は、日本語、同室の仲間との共有、手動の位置、解放理由の表示。新しい版はここを強みにする。

## 最初の画面 (6、7)

空の画面は、今の状態、使い方の手がかり、次の操作への近道を示すのがよい。読み込み中に「0 件」と見せない ([NN/g](https://www.nngroup.com/articles/empty-state-interface-design/))。必要なデータは圧縮後で約 1.9 MB だったので、初回だけ自動で取り込む。2 回目以降は手動のまま。

最初から少し進んでいると感じると、続きやすくなる ([Nunes と Drèze 2006](https://ideas.repec.org/a/oup/jconrs/v32y2006i4p504-512.html))。洗車場のスタンプカードの実験なので、ゲームに当てはまるとは限らない。現在の版の進捗を引き継ぎ、受注中のタスクの前提をまとめて完了にできるようにする。

## 進み具合と Kappa (5)

目標が近いほど努力が増える ([Kivetz ほか 2006](https://business.columbia.edu/faculty/research/goal-gradient-hypothesis-resurrected-purchase-acceleration-illusionary-goal))。始めは小さな目標、終盤は全体の目標を見せると続きやすい ([Huang ほか 2017](https://www.gsb.stanford.edu/insights/focus-small-steps-first-then-shift-larger-goal))。普段は「次に開くタスク」を見せ、Kappa は必要なときに開く補助の表示にする。

Kappa の条件は Wiki の Fence のページを基準にした。

- 7 人のトレーダーを LL4 にする。Fence の評判を +3.00 にする。
- 指定タスクを終える。Skier「Chemical - Part 4」、Prapor「Big Customer」、Therapist「Out of Curiosity」はどれか 1 つ。
- レイド内で見つけた 44 点を渡す。

Tarkov.dev では Skier の条件が「Chemical - Part 3」になっている。食い違いは画面にも書く。

## 地図 (8 から 13)

- **地形の点描**: API の箱、置き物、出現点の座標を点で打つと、寮や兵舎、街区の形が見えた。Customs、Reserve、Streets で試作して確かめた。他者の画像を使わず、利用時に取得した座標だけで描ける。
- **地図画像**: 当初は、画像の再配布の許可を確認できていないとして点描だけにしていた。依頼を受けて確かめたところ、[tarkov-dev-svg-maps](https://github.com/the-hideout/tarkov-dev-svg-maps) は CC BY-NC-SA 4.0 で、タスク管理や Web の地図での利用を想定していた。非営利と出典の表示を守って使う。点描は、使える画像がないマップと、画像を取得できないときに残す。
- **向き**: `coordinateToCardinalRotation` は手元の校正値と 10 枚すべてで一致した。Reserve の 195.2° も一致する。
- **混雑**: 地点の減らし方には、絞り込み、集約、間引きなどがある ([Ellis と Dix 2007](https://eprints.lancs.ac.uk/id/eprint/12942))。目的地は勝手に消せないので、選んだタスクだけを出す絞り込みを使う。
- **一覧との対応**: タスクに文字を振り、一覧と地図で同じ文字を使う。数字はルートの順番に使う。

## 操作 (14 から 20)

- **確認より取り消し**: 確認画面は、くり返すと読まれなくなる。取り返しのつかない操作だけに使い、他は後から戻せるようにする ([NN/g](https://www.nngroup.com/articles/confirmation-dialog/)、[Raskin](https://alistapart.com/article/neveruseawarning/))。
- **段階的に見せる**: よく使う物を先に出し、残りは分かりやすい名前の先に置く。段は 2 つまで ([NN/g](https://www.nngroup.com/articles/progressive-disclosure/))。
- **アイコンには文字を添える**: 意味が広く通じるアイコンは少ない ([NN/g](https://www.nngroup.com/articles/icon-usability/))。
- **押す対象**: 24 × 24 px 以上、または間隔を空ける。地図の密集した印は例外 ([WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html))。親指での操作は約 9.2 から 9.6 mm が目安 ([Parhi ほか 2006](https://doi.org/10.1145/1152215.1152260))。
- **下から出る面**: 地図の上に重ねるのは有効だが、閉じるボタンと「戻る」への対応が要る。長い内容には向かない ([NN/g](https://www.nngroup.com/articles/bottom-sheet/))。スマートフォンでは「計画」と「地図」を切り替え、それぞれを画面いっぱいに使う。
- **専門的な画面**: 学びながら使え、情報を減らさずに散らかりを抑え、画面間の行き来を助ける ([NN/g](https://www.nngroup.com/articles/complex-application-design/))。

## 見た目の指針

指定の 10 件 (Taste Skill、Impeccable、Hallmark、Emil Skills、UI UX Pro Max、Anthropic frontend-design、No Slop UI、Design Anti Slop、No Slop Design、Uizze) を読み、共通する点を採用した。

- 作業用の画面では、飾りより情報の並びを優先する。カードの入れ子、数字だけの大きなパネル、ぼかしや光彩を使わない。
- 強調色は、主な操作、選択中、状態だけに使う。色だけで意味を伝えない。
- 文字と背景の明暗比は 4.5:1 以上。キーボードの位置を必ず見せる。
- 動きは状態の変化を伝える 100 から 200 ms だけ。動きを減らす設定に従う。
- 読み込み中、空、失敗、多数の各状態を用意する。

## 権利と規約

KAPPER の運営者は 2026 年 12 月に、ゲームの素材や外部ソフトの許可は出していないと開発元から回答を受けたと公表している。新しい版はゲームから取り出した画像やアイコンを使わず、位置は手動だけにする。地図画像は協力者が描いた図で、作者の許諾はあるが、開発元の承認を示すものではない。[データ出典と利用条件](../DATA_SOURCES.md) の判断を引き継ぐ。
