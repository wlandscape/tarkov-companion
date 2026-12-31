# 開発環境

[README](../README.md) の手順で起動。Windows では Node.js 24.15 以上を導入し、プロジェクト直下の `start-local.cmd` で起動できる。

## 共有機能を有効にする

公開サイトで遊ぶだけの場合はインストール不要。[操作ガイド](USER_GUIDE.md) を参照。

独立した環境を用意する場合は自分の Supabase プロジェクトに限って [初期構築](DATABASE.md) を行う。`.env.example` を `.env.local` にコピーして URL と publishable key を設定し、開発サーバーを再起動する。管理用キーは使用しない。`npm run check:access` の実行時だけ、誤接続防止の照合先として `SUPABASE_EXPECTED_URL` を別に指定する。

開発サーバーは 127.0.0.1 に限定する。ホスト名やポートが異なると端末保存の領域も変わる。共有ルームへ自動移行しない。
