# GitHub 公開と更新

- [ソース](https://github.com/wlandscape/tarkov-companion) は公開リポジトリの `main`。ローカルの非公開の開発履歴を公開ブランチにマージしない。
- [アプリ](https://wlandscape.github.io/tarkov-companion/) は `gh-pages` のルートを配信。`.nojekyll` と検査済みの Vite の成果物だけを置く。ソースを更新してもアプリは自動更新しない。GitHub の [ブランチ公開の手順](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) を参照。
- 公開ソースには一般登録の機能がなく、アプリの利用は Supabase Auth と DB の利用承認で制御する。公開用キーと接続 URL はブラウザーに配信される。権限制御の確認を省略しない。メール・パスワードは Supabase Auth に直接送信する。Pages 側へのフォーム送信は CSP で禁止。パスワード認証ではリダイレクトを使わない。メールリンクや OAuth を追加する場合は別途 [リダイレクト設定](https://supabase.com/docs/guides/auth/redirect-urls) と認証フローを再評価する。

## 手動更新

1. 更新の公開許可と対象を確認する。公開版の `main` から作業ブランチを切り、差分とテストを確認する。個人の地図、環境ファイル、端末バックアップ、テスト用 API データ、秘密情報は含めない。
2. 配信担当者だけが手元の `.env.local` に対象の公開設定を用意する。`npm ci`、`npm run lint`、`npm run format:check`、`npm test`、`npm run build` を実行。公開前に `npm run check:access` で一般登録と匿名アクセスの制限を確認する。
3. 生成された `dist` に `index.html`、`assets`、`THIRD_PARTY_LICENSES.md` があり、非公開データや不要な資産がないことを確認。`gh-pages` の別の作業ツリーを使い、配信物を差し替えて `.nojekyll` と共にコミットし、承認された変更だけを通常 Push する。権限拡大・課金・強制 Push はしない。
4. Pages の状態と HTTPS を確認。HTML と参照資産の配信内容、認証、部屋の権限、地図、同期を確認。障害時は配信担当者が直前の正常な配信内容を新しいコミットで戻す。DB の復旧は独立して行い、適用済みの移行を再実行しない。
