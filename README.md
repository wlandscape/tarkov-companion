# Tarkov Companion

友人と Escape from Tarkov を遊ぶための非公式 Web アプリです。レイド前の経路や持ち物を整理し、同じルームでタスク進捗、共有ピン、手動で指定した現在地を確認できます。

**[アプリを開く](https://wlandscape.github.io/tarkov-companion/)** · [操作ガイド](docs/USER_GUIDE.md) · [セットアップ](docs/SETUP.md)

公開サイト(現行バージョン)の利用は招待制です。管理者が発行・承認したアカウントと、参加するルームの招待コードが必要です。ゲームのアカウント情報は使用しません。

## 使い方

1. ログインし「ルーム」で部屋を選ぶか、表示名と招待コードを入力して参加します。
2. PvP / PvE を選び「データ更新」で Tarkov.dev のマップ・タスク情報を取得します。
3. 現行バージョンでは画像を配布していません。グリッドを使うか、設定の「端末の地図」で利用権のある対応画像を読み込みます。
4. 「ピン」「現在地」「経由地」で作戦を共有します。位置共有は初期 OFF で、手動指定から 90 秒で仲間の画面から消えます。

## 新バージョン (試作)

現行バージョンとは別の画面を `src/v2` で開発しています。[公開版 V2](https://wlandscape.github.io/tarkov-companion/v2/) では「仲間」で最大 4 人のルームを作り、招待リンクを個別に送ります。「レイド」で現在地を手動指定すると、指定時刻から 90 秒間、仲間の地図に表示されます。「停止」を押すと、次に指定する現在地も共有されません。現行版のルームとは別です。開発環境では [/v2/](http://127.0.0.1:5173/v2/) で開きます。試験中はログインなしで利用でき、記録は各自のブラウザだけに保存されます。使い方と確認済みの範囲は [新バージョンの説明](docs/v2/README.md) を参照してください。

## 開発を始める

[公開リポジトリの main](https://github.com/wlandscape/tarkov-companion/tree/main) を全員の基準にします。Node.js **26.15.1**（`.nvmrc`）と同梱の npm **11.21.3**（`package.json` の `packageManager`）、Git を使用します。

```sh
git clone https://github.com/wlandscape/tarkov-companion.git
cd tarkov-companion
npm ci
npm run dev
```

[開発画面](http://127.0.0.1:5173/) を開きます。Windows では `start-local.cmd` のダブルクリックでも起動できます。初回は地図画像、アカウント、環境ファイル不要です。地図はグリッドで始まり、ピンや進捗は端末内に保存されます。共有を試す場合は [開発環境と接続設定](docs/SETUP.md) を参照してください。

**AI エージェントは [AGENTS.md](AGENTS.md) と [進捗](docs/PROGRESS.md) から開始してください。** 開発には TypeScript、React、Vite、Leaflet、Supabase Auth・Realtime、Tarkov.dev JSON API を使います。

| 変更したい内容                 | 最初に読む場所                                                                                      |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| ログイン、承認、接続モード     | [起動処理](src/app/runtime.ts)、[認証](src/features/auth/Access.tsx)、[仕様](docs/SPECIFICATION.md) |
| 地図・ピン・タスク・レイド計画 | [機能別 UI](src/features)、[座標](docs/MAP_COORDINATES.md)、[スタイル](src/styles/main.css)         |
| 保存・同期・権限               | [更新処理](src/app/useWorkspace.ts)、[保存処理](src/repositories)、[DB](docs/DATABASE.md)           |
| 新バージョン (`/v2/`)          | [説明と構成](docs/v2/README.md)、[画面と処理](src/v2)、[テスト](tests/v2)                           |
| 外部データ、画像               | [カタログ](src/services/tarkov/catalog.ts)、[出典と利用条件](docs/DATA_SOURCES.md)                  |
| 回帰テスト、配信               | [テスト](tests)、[Actions](.github/workflows/ci-pages.yml)、[公開手順](docs/DEPLOYMENT.md)          |

## 共同開発

**[人と AI の共通ワークフロー](docs/WORKFLOW.md)** に、作業開始から PR のレビュー、手動・自動マージの判断、公開確認、次の担当者への引き継ぎまでをまとめています。

1. 最新の `main` から作業ブランチを作ります。書き込み権限がない場合は Fork して作業します。詳しくは [共同開発手順](CONTRIBUTING.md) を参照してください。
2. `npm run verify` で ESLint、Prettier、Vitest、型チェック、ビルドを実行します。接続設定なしでも検証できます。設定のない本番ビルドは起動時に操作を制限します。
3. `main` 宛ての Pull Request で自動テストが走ります。**本家の main 更新時は検証成功後に GitHub Pages へ自動公開されます。** Supabase のマイグレーションやアカウント操作は自動化しません。

[Actions の実行履歴](https://github.com/wlandscape/tarkov-companion/actions/workflows/ci-pages.yml) · [配信物のライセンス](https://wlandscape.github.io/tarkov-companion/THIRD_PARTY_LICENSES.md)

## 開発資料

- [仕様](docs/SPECIFICATION.md) · [設計](docs/ARCHITECTURE.md) · [判断記録](docs/DECISIONS.md) · [ロードマップ](docs/ROADMAP.md)
- [座標](docs/MAP_COORDINATES.md) · [出典と利用条件](docs/DATA_SOURCES.md)
- [DB とアカウント](docs/DATABASE.md) · [セキュリティ](docs/SECURITY.md) · [公開手順](docs/DEPLOYMENT.md)
- [進捗](docs/PROGRESS.md) · [検証](docs/TEST_REPORT.md) · [共同開発](AGENTS.md)
