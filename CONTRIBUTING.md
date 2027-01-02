# 共同開発の手順

アプリ利用の承認と GitHub の書き込み権限は別です。コード変更の提案には本家への書き込み権限も Supabase のアカウントも不要です。

作業前に [共通ワークフロー](docs/WORKFLOW.md) の依頼範囲と判断表を確認してください。受け取った PR のレビューや main が先に進んだ場合の手順も記載しています。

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
3. `npm run verify` を実行し、画面を変えた場合は `npm run test:browser` も実行して、変更した画面の操作結果と未検証の範囲を記録します。テストは [検証方法](docs/TEST_REPORT.md) を参照してください。
4. `git status -sb`、`git diff`、`git add` で対象ファイルを選択し、`git diff --cached` を確認してコミットします。個人画像、バックアップ、環境ファイル、トークン、ユーザー情報を含めないでください。

## 3. Pull Request と公開

公開が承認された変更だけを `git push -u origin feature/map-controls` で送り、本家の `main` に Pull Request を出します。Fork からの初回実行は管理者の承認を待つ場合があります。管理者は外部の変更、特にワークフロー、スクリプト、依存の差分を確認してから実行を承認します。

レビュアーは `verify` の成功、仕様との一致、非公開データの除外を確認します。本家へのマージで [自動公開](docs/DEPLOYMENT.md) が始まります。共有 DB の変更は別途合意し、既存の配信版との互換性も確認してください。

<a id="auto-merge"></a>

## 4. マージ方法を選ぶ

本家の `main` では最新の main を取り込んだ状態で `verify` が成功する必要があります。レビュー承認は任意です。通常は手動でマージします。影響の小さい修正や小機能で、確認と公開の合意が済んでいれば、PR ごとに自動マージを予約できます。認証・DB・配信設定などの変更は [判断基準](docs/WORKFLOW.md) に従い手動で確認します。この区分はチームの運用ルールです。

1. 書き込み権限のある人が、テスト待ちの PR で **Enable auto-merge** を選択します。通常は Squash and merge を使います。
2. コミット内容を確認して **Confirm auto-merge** を押します。必須条件が揃うとマージされ、main の検証と配信が始まります。既にマージ可能な PR には予約ボタンが表示されないため、通常のマージ操作を使います。
3. 取り消す場合はマージ前に **Disable auto-merge** を選びます。条件を満たした時点で自動実行されるため、追加作業がある場合は予約を先に解除します。

GitHub CLI の例です。`123` は対象の PR 番号に置き換えてください。`REVIEWED_SHA` はレビューした PR の最新コミットの完全な SHA に置き換えてください。条件が既に揃っていると即時にマージされる場合があります。

```sh
gh pr merge 123 --repo wlandscape/tarkov-companion --auto --squash --match-head-commit REVIEWED_SHA
```

予約を取り消す場合に限り、次を実行します。

```sh
gh pr merge 123 --repo wlandscape/tarkov-companion --disable-auto
```

[GitHub の自動マージの説明](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request)

## Issue を閉じるタイミング

PR に `Refs #番号` と完了条件を記載し、マージ時の自動クローズは使いません。公開確認の担当者が [共通手順](docs/WORKFLOW.md#issue-completion) に沿って main の CI と配信、動作を確認し、解決したものを個別に Closed（Completed）にします。
