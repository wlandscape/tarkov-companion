# Tarkov Companion の共同開発ルール

**最初に [共通ワークフロー](docs/WORKFLOW.md) を読む。** 作業開始、PR 作成、受信 PR のレビュー、マージ判断、公開確認、引き継ぎの順で該当箇所に従う。レビュー依頼だけでは投稿・承認・マージ・他人のブランチ更新を行わない。

## リポジトリの基準

- 正本は `wlandscape/tarkov-companion` の `main`。Fork では本家を `upstream` として区別する。旧履歴や `gh-pages` をマージしない。環境・作業手順は [SETUP](docs/SETUP.md) と [CONTRIBUTING](CONTRIBUTING.md) を参照。
- 新規 clone で `npm ci` → `npm run dev`。秘密情報、個人画像、外部サービスのログインなしで開発を始められる。ローカルに `.env.local` がある場合は共有先に接続し得るので実データを試験用に変更しない。
- 提出前に `npm run verify` を実行する。失敗とスキップを区別する。CI の `verify` は本家 `main` 更新時に公開検査も行い、成功すると `deploy` が本番を更新する。**main の更新は公開操作**として扱う。PR の説明は [テンプレート](.github/pull_request_template.md) に従う。
- [設計](docs/ARCHITECTURE.md) と README の変更箇所一覧から対象機能を特定する。依頼と無関係な整形や依存更新を避ける。CI の権限、外部接続、配信対象を変えた場合は [公開手順](docs/DEPLOYMENT.md) も更新する。

## 作業を始める前に

1. `README.md` と `docs/PROGRESS.md` で現状と検証手順を確認する。
2. `docs/SPECIFICATION.md`、`docs/ROADMAP.md`、`docs/ARCHITECTURE.md` で対象 Phase と仕様を確認する。
3. 設計変更や環境作業では `docs/DECISIONS.md`、`docs/SETUP.md` も確認する。
4. `git status --short --branch` で既存の作業を確認し、利用者や他の開発者の変更を保全する。

## 現行版と旧版

- 標準の開発対象は V2（サイト直下、[画面](src/v2)・[仕様](docs/v2/README.md)）。旧版 V1 は `/v1/`、従来の `/v2/` は転送専用。旧リンクの招待情報とブラウザの保存キーを保つ。V1 のログイン・DB 権限を V2 に引き継がせない。
- 設定末尾のアプリ版は `package.json` の version を使う。リリース時は package-lock.json も合わせる。ゲームデータの版やバックアップ形式とは別に管理する。

## Issue の完了処理

- 人も AI も [共通手順の Issue 完了処理](docs/WORKFLOW.md#issue-completion) に従う。PR には関連番号を `Refs #番号` で列挙し、マージ時の自動クローズを使わない。
- 公開確認の担当者は、main への統合・CI・配信成功と完了条件を個別に確認し、解決した Issue を **Closed（Completed）** にする。自動マージを選んだ場合も同じ。未解決・未確認は Open のまま、残件と担当を引き継ぐ。

## コーディング規約と配置

- TypeScript の strict 設定を維持する。データの境界では入力を検証する。React の画面型を Leaflet や Supabase の型に依存させず、変換は境界で行う。
- `src/app` はアプリ全体の組み立て、`src/features` は機能別 UI、`src/repositories` は保存、`src/services` は外部接続、`src/types` はドメイン型を置く。
- ローカル地図は追跡対象外の `Maps`、テストは `tests`、SQL は `supabase/migrations` に置く。未使用のフォルダーや依存の追加を避ける。
- npm と `package-lock.json` を使う。変更後は型チェック、ESLint、Prettier チェック、テスト、ビルドを実行する。ブラウザでの確認が必要な変更は操作手順も記録する。

## データと公開

- `.env*` の実値や秘密鍵をコミット、ログ出力、チャットへの貼り付けで共有しない。`.env.example` は変数名だけを追跡する。
- ブラウザには Supabase の公開用キーのみ渡す。管理者キーや `service_role` をフロントエンドに含めない。RLS の所属判定と進捗の本人制限を維持する。
- ゲームプロセス・メモリ・ゲーム通信にアクセスしない。資産を取り込む前に利用条件を確認する。
- 利用者の明示的な許可を得てから、リモート登録、Push、外部公開、デプロイ、アカウント作成、課金を実施する。ローカル作業の許可は公開の許可と別に扱う。

## Git と作業後の記録

- 既定ブランチは `main`。変更単位のブランチを作り、合意した手順で統合する。グローバル Git 設定を変更しない。
- コミット前に差分と追跡ファイルを確認する。依存を変更した場合は lockfile を含める。既存コミットの書き換えや強制 Push は個別の許可を得る。
- 終了前に `docs/PROGRESS.md` に実装状況、実行した検証の結果、未検証の項目と理由、次回作業を更新する。仕様や方針に変更があれば対応する文書も更新する。

## PR ごとの自動マージ

[共通ワークフローの判断表](docs/WORKFLOW.md) を適用する。標準は手動。公開許可済みの軽微な変更だけ [自動マージ](CONTRIBUTING.md#auto-merge) を選べる。PR と必須チェックを省略しない。予約・統合・公開の各段階と実行結果を分けて報告する。

## 本開発の引き継ぎ

- [利用ガイド](docs/USER_GUIDE.md)、[検証残件](docs/TEST_REPORT.md)、[座標](docs/MAP_COORDINATES.md)、[出典と規約](docs/DATA_SOURCES.md) を読む。位置共有は手動限定。フォルダー監視・画像解析・自動測位を再導入しない。
- 共有の変更前は [DB](docs/DATABASE.md) と [セキュリティ](docs/SECURITY.md) を読む。MCP の権限を尊重し、対象プロジェクトの一致と認可を確認する。外部への書き込みは影響範囲と SQL を示したうえで承認された範囲に限定する。適用後の移行は書き換えず追加移行を作る。
- 共有範囲の追加は SQL の射影と PGlite の非公開試験を同時に変更する。保存形式を変える場合は既存 JSON と v1 からの移行試験を用意する。通信エラー時に別の保存先へ自動で切り替えない。
- 日本語 UI と文書を維持し、各 Phase の進捗に実行環境・コマンド・結果・未検証項目・次の作業を追記する。実サービスと模擬試験を区別する。公開は [手順](docs/DEPLOYMENT.md) に従い別途許可を得る。
