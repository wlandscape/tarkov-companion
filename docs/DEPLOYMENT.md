# GitHub Pages の更新と復旧

[公開ソース](https://github.com/wlandscape/tarkov-companion) の `main` を [CI and Pages](../.github/workflows/ci-pages.yml) でビルドし、[サイト](https://wlandscape.github.io/tarkov-companion/) に配信する。旧 `gh-pages` ブランチは移行前の配信記録として残す。手元の `dist` を Push しない。

## 実行条件

| 操作                                             | verify                     | screens        | deploy                             |
| ------------------------------------------------ | -------------------------- | -------------- | ---------------------------------- |
| main 宛ての Pull Request                         | `npm ci`、`npm run verify` | 画面テスト     | 実行しない                         |
| 本家 main への Push・マージ、main からの手動実行 | 同じ検証と公開前検査       | 同じ画面テスト | 両方が成功した実行の dist のみ配信 |
| 別ブランチからの手動実行、Fork での実行          | 通常検証のみ               | 同じ画面テスト | 実行しない                         |

`screens` は、ビルドした両方のバージョンを実行環境の Chrome で開く [画面テスト](../tests/browser)。外部には接続せず、見本のデータだけを使い、変数とトークンは渡さない。失敗すると配信しない。PR のマージも止めるには、[main の保護ルール](https://github.com/wlandscape/tarkov-companion/rules/30988317) の必須チェックに `screens` を追加する。

`npm run build` は V1 を `dist/v1`、現行版 V2 を `dist` 直下に順にビルドする。V1 はこれまでどおり認証を使う。V2 では `V2_ROOMS=on` の場合のみメッセージ中継用の接続を許す。`npm run check:dist` で両方の接続先、公開設定、ライセンスと配信物を検査する。V2 は地図画像 11 枚、IBM Plex Sans JP と Chakra Petch、暗号化した Wiki 画像を含む。外部の画像は指定の 3 ホスト、データは Tarkov.dev、Google スプレッドシート、TarkovTracker に限る。

旧 `/v2/` は招待リンクのフラグメントとクエリを保持してサイト直下に転送する。`dist/sw.js` は V2 と転送用ページをオフライン用に保存し、V1 の画面、認証、通信はキャッシュしない。`dist/v2/sw.js` は旧タブを閉じた後に以前の Worker とその配信キャッシュだけを解除する。更新時は以前のタブを閉じ、オンラインで一度開く。

`dist/assets` の `.bin` は、[仲間だけに表示する Wiki の画像](v2/README.md#wiki-の画像-仲間用) を暗号化したもの (1,556 ファイル、合計 66.9 MB)。パスワードはリポジトリにも配信ファイルにも含めない。配信をやめるときは `src/v2/pictures/wiki` を削除する PR を出す。サイトからは消えるが、Git の履歴には残る。

`dist/assets` の `.webp` は、[「使い方」の画面](v2/README.md#使い方の案内) の画像 (12 枚、合計 1.7 MB)。このサイトの画面を撮影したもので、地図は CC BY-NC-SA 4.0。画面に作者とライセンスを表示する。Wiki とゲームの画像は含まない。`npm run check:dist` は、[一覧](../src/v2/help/pictures/frames.json) にある名前の 12 枚だけを許可する。

検証ジョブのリポジトリ権限は読み取り専用。PR のコードを `pull_request_target` で実行しない。公開前には `npm run check:access` で照合先・一般登録・匿名ログイン・メール認証と匿名アクセス拒否を読み取り確認する。公開設定で再ビルドし、`npm run check:dist` でファイル構成、CSP の接続先、アプリの公開設定を確認する。配信専用ジョブだけに Pages 書き込みと OIDC の権限を渡す。SQL 適用、アカウント変更、利用者提供の地図の配布は行わない。

## 管理者向け設定

1. Settings → Actions → General で公式 Actions を許可する。既定トークンは読み取り専用を維持する。外部 PR は差分を精査してから実行を承認する。
2. Settings → Secrets and variables → Actions → Variables に [SETUP](SETUP.md) の 3 変数を登録する。URL と公開用キーはブラウザーに配信される。秘密鍵、ユーザーのパスワード、PAT は使わない。[DB の所属判定と承認制](SECURITY.md) を維持する。
3. Settings → Environments → github-pages の配信元をブランチ `main` に限定し、Settings → Pages → Source を GitHub Actions にする。[GitHub のカスタムワークフロー](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) も参照。
4. [Actions 履歴](https://github.com/wlandscape/tarkov-companion/actions/workflows/ci-pages.yml) で対象のコミット、verify・screens・deploy を確認する。変数だけを更新した場合は Run workflow から最新の main を選択する。HTTPS で本体、JS、CSS、ライセンス、V2 設定末尾の版、旧リンクの転送、V1 のログイン画面を確認する。
5. [main の保護ルール](https://github.com/wlandscape/tarkov-companion/rules/30988317) で PR と最新の main に対する `verify` の成功を必須にする。承認数は 0、例外なし。Settings → General → Pull Requests の Allow auto-merge を有効にし、[PR ごとに方式を選ぶ](../CONTRIBUTING.md#auto-merge)。手動・自動ともに統合後の配信手順は同じ。

地図画像を追加するときは、出典と利用条件を確認し、[配信検査の地図一覧](../scripts/check-dist.ts) にファイル名の拡張子を除いた名前を昇順で追加する。PR の必須チェックでは配信検査を実行しないため、マージ前に検証用の接続設定で `npm run build` と `npm run check:dist` を順に実行する。

<a id="新バージョンのルーム"></a>

## V2 のルーム

[ルーム](SECURITY.md#新バージョンのルーム) は初期状態では動かない。本家では招待リンクでの手動位置共有に使う。新規環境では公開サイトと共有サーバーの持ち主が次の順に設定する。DB と RLS の変更は不要。

1. 共有サーバーのメッセージの中継を、ログインなしの V2にも使うことに同意する。
2. Supabase の Realtime → Settings で、Allow public access が有効か確認する。無効にしている場合 ([DB の推奨設定](DATABASE.md)) は、有効にしてよいか判断する。有効にしても、V1 の private チャンネルの認可は変わらない。
3. Settings → Secrets and variables → Actions → Variables に `V2_ROOMS` を `on` で登録する。秘密の値ではない。
4. 設定後の PR マージで main の配信を行う。設定だけの変更なら Actions で最新の main を手動実行する。`check:dist` が、許可した接続が中継だけであることを確認する。
5. 保存領域の異なる 2 つのブラウザでサイト直下の「仲間」からルームを作り、招待リンクで参加する。同じモードで、手動で置いた現在地が相手に表示され、停止後は非表示になり、次に置いた現在地も表示されないことを確認し、両方で退出する。

止めるときは `V2_ROOMS` を削除して再実行する。無料プランの目安は、同時接続 200、1 秒あたり 100 件、月 200 万件のメッセージで、V1 の更新通知と合わせて数えられる ([Supabase の制限](https://supabase.com/docs/guides/realtime/limits))。

## 障害時

- 検証失敗時はその成果物を配信しない。接続エラーでは登録設定、接続先、キー、通信状態を確認する。アクセス制御を緩めて通さない。
- デプロイ失敗時は Pages の配信元、環境の対象ブランチ、ジョブの権限を確認する。復旧後は最新の main を手動実行する。
- 公開済みの不具合は正常だったコミットとの差分を確認し、修正または `git revert` を作業ブランチで行い PR 経由で再配信する。過去の実行の再配信や強制 Push は避ける。DB の復旧は独立して計画する。
- パスワード認証ではリダイレクトを使わない。メールリンクや OAuth を追加する場合は別途 [リダイレクト設定](https://supabase.com/docs/guides/auth/redirect-urls) と CSP を再評価する。
