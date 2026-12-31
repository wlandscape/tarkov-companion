# 検証方法

- `npm run typecheck`、`npm run lint`、`npm run format:check`、`npm test`、`npm run build` を実行する。
- Vitest は jsdom の UI 操作と PGlite の移行・アクセス制御を含む。手元の地図と API の保存済み実応答を必要とする試験は、対象データがない場合にスキップする。これらのファイルは配布しない。
- 管理者の許可を得た検証環境でのみ [SQL 試験](../supabase/tests/rooms.sql) を使う。一時データはロールバックされる。
- 実画面は Chrome と Edge、別端末で確認する。承認待ち・入室・同期・共有解除・位置の期限・別モード・再接続・退出・ログアウト、地図画像の再読込、JSON の復元を確認する。退出試験はテスト専用ルームを使う。
