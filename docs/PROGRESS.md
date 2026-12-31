# 開発状況

## 現在の基準

公開リポジトリの main を共同開発と配信の基準とする。[README](../README.md) と [共同開発](../CONTRIBUTING.md) を確認する。招待制ルーム、利用承認、マップ、タスク、ピン、経路、持ち物、手動位置共有を実装済み。個人の地図画像は端末内で管理する。スクリーンショット測位は保留。

## 共同開発の引き継ぎ

- [共通ワークフロー](WORKFLOW.md) に依頼範囲、受信 PR の確認、マージ条件、配信結果の照合を集約。README、AGENTS、CONTRIBUTING と PR テンプレートから参照できる。
- GitHub の設定では最新 main に対する `verify` が必須。次の担当者は未統合 PR の最新 SHA と main との差を確認する。レビュー依頼とマージ・公開の依頼を区別する。
- 文書とテンプレートの変更後、Windows / Node.js 26.15.1 で `npm run verify` が成功。76 件成功。PR 検証・統合・公開の状態は [Actions](https://github.com/wlandscape/tarkov-companion/actions/workflows/ci-pages.yml) の該当実行で確認する。

## 開発環境と自動公開

- Node.js 26.15.1、npm 11.21.3、lockfile、`npm run verify` で検証環境を統一。PR は検証、本家 main の統合後は公開前検査と Pages 配信を行う。設定と復旧は [公開手順](DEPLOYMENT.md) を参照。
- Windows で `npm ci`、`npm run verify` 成功。手元の素材を含む 76 件が成功。`npm run check:access` と `npm run check:dist` で一般登録・匿名ログインの無効化、匿名取得の拒否、配信構成と公開設定を確認。
- CI の実行結果は [Actions](https://github.com/wlandscape/tarkov-companion/actions/workflows/ci-pages.yml) で対象コミットごとに確認する。個人の画像と API 保存データがない clone では関連 4 件がスキップされる。
- 次は実際の友人との別端末での再接続・退出・位置共有の確認、地図校正と使い勝手の改善。[検証記録](TEST_REPORT.md) の実機項目は CI 対象外。

## PR の自動マージ

- 本家の Allow auto-merge を有効化し、GitHub API で有効なことを確認。既存の main 保護と配信条件を維持する。自動マージは PR ごとに選択する。
- [AI 向け判断基準](../AGENTS.md)、[予約と解除](../CONTRIBUTING.md#auto-merge)、PR テンプレートを更新。次回もテスト結果、マージ、配信の各段階を区別して確認する。
- Windows、Node.js 26.15.1 で `npm run verify` 成功。76 件全件成功。予約後の結果は [Actions](https://github.com/wlandscape/tarkov-companion/actions/workflows/ci-pages.yml) で対象 PR と main の実行を確認する。

## 新しい版 (2026-12-31)

現在の版と並ぶ [新しい版](v2/README.md) を実装し、[PR #3](https://github.com/wlandscape/tarkov-companion/pull/3) で提案した。統合と公開は PR で確認する。依頼者の指定で、試験中はログインと仲間との共有を外している。

- 実装: レイドの計画から記録までの画面、タスクの検索と解放条件、持ち物の自動一覧、ルートの案、設定、Kappa の補助表示、10 種類の地図画像。
- 検証: Linux、Node.js 26.15.1 で `npm run verify` が成功。4 件は素材がないためスキップ。画面、失敗時、ログインなしの本番ビルド、現在の版のログイン画面は Chromium で確認した。2 人の同室と現在の版との同時利用は、ログインを外す前に模擬サーバーで確認した。一覧は [確認したこと](v2/README.md#確認したこと-2026-12-31)。
- [PR #3 のレビュー](https://github.com/wlandscape/tarkov-companion/pull/3) で指摘された 4 件を修正した。一部復元で別タブの進捗が戻る問題、消去が競合後に再送される問題、部分復元の競合、モード切り替え後に位置が残る問題。回帰テストに加え、2 タブの操作と実際の SQL を動かす模擬ルームで確認した。
- 未検証: 実機のスマートフォン、Chromium 以外のブラウザー、画面読み上げソフト。実機がないため。本物の Supabase は試験中は使わず、ログインを戻す前に確認する。
- 次: 公開後に使い勝手を確かめ、ログインと共有を戻すか決める。The Lab、The Labyrinth、Icebreaker は、条件と座標の合う画像が見つかれば足す。

### 現在の版のよい点を戻す変更 (2026-12-31)

依頼者の指摘を受けた変更。作業ブランチ `claude/v2-design-1798746724` にあり、`main` への統合と公開はしていない。

- 実装: 現在の版の配色、残り時間と全画面のボタン、たためる計画欄、表示の切り替え一覧。レイド画面での検索と絞り込み、未解放と完了のタスク、ほかのタスクの点、Scav の脱出、新しいルート、印の名前と大きさ、データの更新。階ごとの印。判定は、レベルなどを入れた人だけに行う。
- 検証: Linux、Node.js 26.15.1 で `npm run verify` が成功。131 件が成功し、4 件は素材がないためスキップ。現在の版の配信ファイルは変更前と全ファイルのハッシュが一致。PC の画面は Chromium で確認した。
- 未検証: Chromium 以外のブラウザー、画面読み上げソフト。手元にないため。スマートフォンは依頼者の指定で当面の対象外。
- 次: 利用者の許可を得て PR を作り、公開を判断する。デザイン以外の改善は [Issue #5](https://github.com/wlandscape/tarkov-companion/issues/5) で持ち主の返事を待つ。
