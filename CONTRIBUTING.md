# 共同開発の手順

アプリ利用の承認と GitHub の書き込み権限は別です。コード変更の提案には本家への書き込み権限も Supabase のアカウントも不要です。

## 1. 作業場所を選ぶ

- 直接書き込める場合は [README](README.md) の手順で clone します。作業中の変更がある場合はブランチ切り替え前に保存してください。

```sh
git status -sb
git switch main
git pull --ff-only origin main
git switch -c feature/map-controls
```

- 書き込み権限がない場合は GitHub で [Fork](https://github.com/wlandscape/tarkov-companion/fork) します。次の `YOUR_ACCOUNT` を自分の GitHub 名に置き換え、初回だけ clone と upstream の登録を行います。

```sh
git clone https://github.com/YOUR_ACCOUNT/tarkov-companion.git
cd tarkov-companion
git remote add upstream https://github.com/wlandscape/tarkov-companion.git
git fetch upstream
git switch --no-track -c feature/map-controls upstream/main
```

作業ごとに異なるブランチ名を使います。履歴の異なる旧コピーがある場合はそのまま残し、新しい clone に必要な変更だけを移します。旧履歴の統合、強制 Push、一括 Push は避けてください。

## 2. 実装と検証

1. [仕様](docs/SPECIFICATION.md)、[設計](docs/ARCHITECTURE.md)、[開発ルール](AGENTS.md) を読み、`npm ci` で依存を再現します。
2. `npm run dev` で確認し、必要な回帰テストと [進捗](docs/PROGRESS.md) を更新します。位置は手動指定のみです。
3. `npm run verify` を実行し、変更した画面の操作結果と未検証の範囲を記録します。テストは [検証方法](docs/TEST_REPORT.md) を参照してください。
4. `git status -sb`、`git diff`、`git add` で対象ファイルを選択し、`git diff --cached` を確認してコミットします。個人画像、バックアップ、環境ファイル、トークン、ユーザー情報を含めないでください。

## 3. Pull Request と公開

公開が承認された変更だけを `git push -u origin feature/map-controls` で送り、本家の `main` に Pull Request を出します。Fork からの初回実行は管理者の承認を待つ場合があります。管理者は外部の変更、特にワークフロー、スクリプト、依存の差分を確認してから実行を承認します。

レビュアーは `verify` の成功、仕様との一致、非公開データの除外を確認します。本家へのマージで [自動公開](docs/DEPLOYMENT.md) が始まります。共有 DB の変更は別途合意し、既存の配信版との互換性も確認してください。
