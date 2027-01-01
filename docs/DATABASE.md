# データベースと利用者登録

## 現在の状態

新しい環境では [初期移行](../supabase/migrations/20261230130229_initial.sql) と [管理機能の追加移行](../supabase/migrations/20261231094250_member_administration.sql) を順に適用する。既存環境で適用済みの移行は再実行しない。

## 本人と友人のアカウントを準備する

1. Supabase の Authentication で Email 認証を維持し、Sign In / Providers の Allow new users to sign up を OFF に保つ。匿名ログインも無効にする。Realtime の公開チャンネルを他で使わないなら、設定で private のみ許可することを推奨する。新バージョンのルームを有効にする場合は公開チャンネルを使うため、[公開手順](DEPLOYMENT.md#新バージョンのルーム) を先に確認する。
2. 管理者が Authentication → Users → Add user → Create new user で必要な人だけを追加。メールと本人に安全に渡せるパスワードを設定し、メール確認済みの状態にする。MCP の OAuth とは別である。秘密情報をチャットや Git に記載しない。
3. 管理者はアプリにログインし、ヘッダーの盾「利用者管理」で友人のメールと UUID を Users の表示と照合して「利用承認」を押す。知らない登録者は承認しない。管理者の追加・自己変更はアプリからは不可。
4. 友人はログインし、承認待ちなら「承認状態を再確認」。本人が「ルーム」から既存の部屋を開き、「招待コードをコピー」で取得して個別に渡す。友人は「ルーム」で表示名・色・コードを入力して参加。PvP / PvE とマップを合わせる。
5. 「利用停止」はアプリの承認だけを解除する。所属・保存データは残る。Auth の停止やセッション管理は別作業。退出は両モードの本人データを削除する。新しいプロジェクトでのみ、初代管理者を SQL 管理者が確認済みの本人 ID で登録する。

```sql
begin;
insert into companion.approved_users(user_id)
select id from auth.users where id='確認済みの本人UUID'::uuid and email_confirmed_at is not null
and deleted_at is null and not is_anonymous and (banned_until is null or banned_until<=now())
on conflict do nothing;
insert into companion.app_admins(user_id)
select user_id from companion.approved_users where user_id='確認済みの本人UUID'::uuid
and not exists(select from companion.app_admins);
commit;
```

## 移行の内容

公開スキーマに 4 表、非公開の companion スキーマに approved_users（auth.users の ID と承認時刻）と app_admins（承認済みの管理者 ID）を作成。6 表とも RLS 有効。アプリに許可する直接参照は所属と所属ルームだけ。承認表、raid_books、player_positions には一般ユーザー向けの許可ポリシーを設けず、直接権限も取り消している。承認表の更新は管理者専用。

my_access は本人の権限のみ、list_companion_users と set_member_approval は管理者のみ利用できる。公開 RPC 8 件は SECURITY INVOKER。非公開側の関数が固定 search_path、auth.uid()、承認、所属、本人所有の検査を担当する。companion は Data API の公開スキーマに追加しない。Realtime の private Broadcast の受信は承認済み本人のトピックだけに制限する。

| 表               | キーと役割                                                                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| rooms            | UUID、名前、ランダムな招待 UUID、作成者と作成日時。自分の所属部屋だけ参照可                                                                        |
| room_members     | 部屋と auth.users の複合キー。表示名・色・参加日時・最終接続を保持。直接参照は本人分だけ                                                           |
| raid_books       | 所属とモードで一意。revision、更新日時、最大 2,000,000 バイトの JSONB。進捗・ピン・経由地付きルート・補完・計画・チェックリストを保持              |
| player_positions | 所属ごとに最新のモードと位置 1 件。送信時刻を上限に指定時刻を採用。90 秒を過ぎた位置を次回ルーム取得時に削除。無人の間は期限切れの最終行が残り得る |

`enter_room` は部屋作成、招待参加、再参加で本人のプロフィール更新。`leave_room` は本人の所属を削除し、両モードの Book と位置を連鎖削除、空室を削除。`save_book` は本人の revision が一致する場合のみ保存。`set_position` は本人の位置の置換または解除。`room_snapshot` は本人の最終接続を更新し、所属を確認して仲間の表示可能な情報を返す。50 秒以内の応答をオンラインとする。

友人には共有フラグ付きのピンとルート、進捗、公開した場合のみ計画と選択状態・手動補完を返す。個人行を Data API から直接書き換えることはできない。補助スキーマにアプリ用権限を与えない。トピックは `companion:<本人 UUID>`。更新時点の所属者に空の通知だけを配信する。

参考にした Supabase の [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)、[関数](https://supabase.com/docs/guides/database/functions)、[Broadcast](https://supabase.com/docs/guides/realtime/broadcast)、[Realtime 認可](https://supabase.com/docs/guides/realtime/authorization)。
