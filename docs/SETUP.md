# ローカル開発環境

## 新しい PC で始める

1. [Git](https://git-scm.com/downloads) と [Node.js 26.15.1](https://nodejs.org/dist/v26.15.1/) を導入し、ターミナルを開き直す。CI は `.nvmrc` と同梱 npm 11.21.3 を使う。`package.json` の engines は動作下限、共同開発の基準は `.nvmrc` と packageManager。
2. Windows の PowerShell では以下を実行する。既存の clone がある場合はそのフォルダーでバージョンを確認し、[更新手順](../CONTRIBUTING.md) に進む。

```powershell
git --version
node --version
npm.cmd --version
git clone https://github.com/wlandscape/tarkov-companion.git
Set-Location tarkov-companion
npm.cmd ci
npm.cmd run dev
```

3. [開発画面](http://127.0.0.1:5173/) を開く。ポートが使用中なら端末に出た URL を確認する。終了は Ctrl+C。macOS / Linux では `npm.cmd` を `npm` に、`Set-Location` を `cd` に読み替える。
4. 現行版 V2 はログイン不要。初回はゲームデータを取得する。ピンを置き、再読み込み後の保存を確認する。開発用ルームは Vite の中継を使う。旧版は [V1](http://127.0.0.1:5173/v1/) で開く。V1 でのみ、設定なしの開発時は端末専用モードとなる。

Windows でコマンドが見つからない場合は Node.js の導入と PATH を確認する。標準のインストール先なら `start-local.cmd` のダブルクリックも使える。PowerShell の実行ポリシーで npm.ps1 が拒否された場合は `npm.cmd` を使う。依存や lockfile の更新後は再度 `npm ci` を実行する。

## 接続先を分ける

以下のモード表は V1 用。V2 は公開時も認証・DB 接続を使わず、ルーム用の接続は [配信手順](DEPLOYMENT.md#新バージョンのルーム) で設定する。

| 状況                                   | 結果                                                                        |
| -------------------------------------- | --------------------------------------------------------------------------- |
| 開発サーバーで接続用の 2 変数が両方空  | 端末専用。認証なし                                                          |
| URL と公開用キーの両方を設定           | Supabase Auth、利用承認、招待制ルーム。接続失敗時は端末に自動切り替えしない |
| 片方だけ、形式不正、本番ビルドの未設定 | 操作不可。値とビルド環境を確認                                              |

既存の `.env.local` があると開発時も接続される。本番データに触れずに試す場合は新規 clone を使う。端末データはブラウザーとオリジン単位で分かれる。ポートやホストを変更すると別領域になり、自動移行されない。

共有機能を検証する場合だけ、許可された専用環境で [DB 構築](DATABASE.md) と Auth 設定（一般登録と匿名ログイン OFF、メール認証 ON）を行う。`.env.example` を新しい `.env.local` にコピーし、下記を設定して再起動する。既存ファイルを上書きしない。

- `VITE_SUPABASE_URL` は接続するプロジェクトの HTTPS URL。
- `VITE_SUPABASE_PUBLISHABLE_KEY` は同プロジェクトの `sb_publishable_` で始まる公開用キー。管理用キーは使わない。
- `SUPABASE_EXPECTED_URL` は検査用。プロジェクト管理画面で別途確認した正しい URL を末尾のスラッシュなしで指定。ブラウザーに渡さない。

`npm run verify` は外部 DB の設定がなくても使える。画面を変えた場合は、`npm run build` の後に `npm run test:browser` でブラウザーの画面テストも実行する。インストール済みの Chrome を使い、ない場合は環境変数 `BROWSER_PATH` に Chromium 系ブラウザーの実行ファイルを指定する。`npm run check:access` は指定先を読み取り検査する。`npm run build` の後の `npm run check:dist` は公開用設定が必要。詳しくは [検証方法](TEST_REPORT.md) と [公開手順](DEPLOYMENT.md) を参照。
