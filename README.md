# Tarkov Companion

友人と Escape from Tarkov を遊ぶための非公式 Web アプリです。レイド前の経路や持ち物を整理し、同じルームでタスク進捗、共有ピン、手動で指定した現在地を確認できます。

**[アプリを開く](https://wlandscape.github.io/tarkov-companion/)** · [操作ガイド](docs/USER_GUIDE.md) · [セットアップ](docs/SETUP.md)

公開サイトの利用は招待制です。管理者が発行・承認したアカウントと、参加するルームの招待コードが必要です。ゲームのアカウント情報は使用しません。

## 使い方

1. ログインし「ルーム」で部屋を選ぶか、表示名と招待コードを入力して参加します。
2. PvP / PvE を選び「データ更新」で Tarkov.dev のマップ・タスク情報を取得します。
3. 画像は配布していません。グリッドを使うか、設定の「端末の地図」で利用権のある対応画像を読み込みます。
4. 「ピン」「現在地」「経由地」で作戦を共有します。位置共有は初期 OFF で、手動指定から 90 秒で仲間の画面から消えます。

## ローカル開発

Node.js 24.15 以上、npm 10 以上。環境変数を設定しない開発時は端末専用モードで利用できます。

```sh
git clone https://github.com/wlandscape/tarkov-companion.git
cd tarkov-companion
npm ci
npm run dev
```

[開発画面](http://127.0.0.1:5173/) を開きます。Windows では `start-local.cmd` も利用できます。

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

React / TypeScript / Vite / Leaflet / Supabase Auth・Realtime / Tarkov.dev JSON API を使用しています。静的ビルドには Supabase の公開設定が必要です。依存ライブラリのライセンスは [配信物の一覧](https://wlandscape.github.io/tarkov-companion/THIRD_PARTY_LICENSES.md) を参照してください。

## 開発資料

- [仕様](docs/SPECIFICATION.md) · [設計](docs/ARCHITECTURE.md) · [判断記録](docs/DECISIONS.md) · [ロードマップ](docs/ROADMAP.md)
- [座標](docs/MAP_COORDINATES.md) · [出典と利用条件](docs/DATA_SOURCES.md)
- [DB とアカウント](docs/DATABASE.md) · [セキュリティ](docs/SECURITY.md) · [公開手順](docs/DEPLOYMENT.md)
- [進捗](docs/PROGRESS.md) · [検証](docs/TEST_REPORT.md) · [共同開発](AGENTS.md)
