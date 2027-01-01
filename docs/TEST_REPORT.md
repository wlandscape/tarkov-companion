# 検証方法

- 一括実行は `npm run verify`。型チェックは build に含む。個別には `npm run typecheck`、`npm run lint`、`npm run format:check`、`npm test`、`npm run build` を実行する。
- Vitest は jsdom の UI 操作と PGlite の移行・アクセス制御を含む。手元の地図と API の保存済み実応答を必要とする試験は、対象データがない場合にスキップする。これらのファイルは配布しない。
- `tests/v2` は [新バージョン](v2/README.md) の計算、保存、画面を確かめる。`npm test` に含まれる。
- 管理者の許可を得た検証環境でのみ [SQL 試験](../supabase/tests/rooms.sql) を使う。一時データはロールバックされる。
- 実画面は Chrome と Edge、別端末で確認する。承認待ち・入室・同期・共有解除・位置の期限・別モード・再接続・退出・ログアウト、地図画像の再読込、JSON の復元を確認する。退出試験はテスト専用ルームを使う。

## CI と手元の違い

- PR はクリーンな Ubuntu 上で実行する。`tests/atlas.test.ts` の画像依存 2 件と `tests/catalog.test.ts` の保存応答依存 2 件は各素材がないときにスキップする。成功件数には含めない。
- main は [公開前検査](DEPLOYMENT.md) も実行する。匿名ユーザーを対象にした読み取り確認であり、認証済みユーザー間の実機試験は別途行う。
