import type { SupabaseConnection } from '../../services/supabase/client';
import { useState, useEffect, type ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Compass, LogIn, ShieldCheck, RefreshCw } from 'lucide-react';
import { z } from 'zod';
import { NewVersion } from '../../app/NewVersion';
import { rpc } from '../../repositories/room';

export type Account = { userId: string; admin: boolean };
type Access = 'checking' | 'pending' | 'admin' | 'member' | 'failed';

export function AccessGate({
  client,
  children,
}: {
  client: SupabaseClient;
  children: (account: Account) => ReactNode;
}) {
  const [id, identify] = useState<string | null>(null);
  const [busy, wait] = useState(false);
  const [message, say] = useState('');
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_, session) =>
      identify(session?.user.id ?? ''),
    );
    return () => data.subscription.unsubscribe();
  }, [client]);
  if (id)
    return (
      <Admission key={id} userId={id} client={client}>
        {children}
      </Admission>
    );
  return (
    <main className="access">
      <section className="stack">
        <div className="brand">
          <Compass />
          TARKOV <em>COMPANION</em>
        </div>
        <h2>旧版 V1 にログイン</h2>
        <p>管理者から案内されたアカウントで作戦マップを開きます。</p>
        {id === null ? (
          <p>認証を確認中…</p>
        ) : (
          <form
            method="post"
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              wait(true);
              say('');
              try {
                const { error } = await client.auth.signInWithPassword({
                  email: String(f.get('email')).trim(),
                  password: String(f.get('password')),
                });
                if (error) throw error;
              } catch {
                say(
                  'ログインできません。メールアドレス、パスワード、接続をご確認ください。',
                );
              } finally {
                wait(false);
              }
            }}
          >
            <label>
              メールアドレス
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
              />
            </label>
            <label>
              パスワード
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            {message && <p role="alert">{message}</p>}
            <button className="primary" disabled={busy}>
              <LogIn />
              {busy ? '確認中…' : 'ログイン'}
            </button>
          </form>
        )}
        <small>招待制 · ページを再読み込みすると再ログインが必要です。</small>
        <p>
          ログインなしで使う場合は
          <NewVersion />
        </p>
        {import.meta.env.PROD && (
          <small>
            認証情報は Supabase に直接送信されます。
            <br />
            <a
              href="./THIRD_PARTY_LICENSES.md"
              target="_blank"
              rel="noreferrer"
            >
              ライセンス
            </a>
          </small>
        )}
      </section>
    </main>
  );
}

function Admission({
  client,
  userId,
  children,
}: {
  client: SupabaseClient;
  userId: string;
  children: (account: Account) => ReactNode;
}) {
  const [access, set] = useState<Access>('checking');
  const [retry, refresh] = useState(0);
  const [error, fail] = useState('');
  useEffect(() => {
    let active = true,
      running = false;
    async function check() {
      if (running) return;
      running = true;
      try {
        const result = z
          .enum(['pending', 'admin', 'member'])
          .parse(await rpc(client, 'my_access', {}));
        if (active) set(result);
      } catch {
        if (active) set('failed');
      } finally {
        running = false;
      }
    }
    void check();
    const timer = setInterval(check, 30000);
    window.addEventListener('focus', check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [client, retry]);
  if (access === 'member' || access === 'admin')
    return children({ userId, admin: access === 'admin' });
  return (
    <main className="access">
      <section className="stack">
        <h3>
          <ShieldCheck />
          利用承認
        </h3>
        {access === 'checking' ? (
          <p>利用権限を確認中…</p>
        ) : (
          <>
            {access === 'pending' ? (
              <>
                <h2>管理者の承認待ちです</h2>
                <p>管理者に登録メールアドレスと次の ID をお伝えください。</p>
                <small>{userId}</small>
              </>
            ) : (
              <p role="alert">
                承認を確認できません。接続を確認して再試行してください。
              </p>
            )}
            <button
              className="primary"
              onClick={() => {
                set('checking');
                refresh((n) => n + 1);
              }}
            >
              承認状態を再確認
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button
          onClick={async () => {
            const { error } = await client.auth.signOut({ scope: 'local' });
            if (error)
              fail('ログアウトできません。ページを再読み込みしてください。');
          }}
        >
          ログアウト
        </button>
      </section>
    </main>
  );
}

const users = z.array(
  z.object({
    id: z.uuid(),
    email: z.string(),
    admin: z.boolean(),
    approved: z.boolean(),
    eligible: z.boolean(),
  }),
);
type User = z.infer<typeof users>[number];
export function Members({ connection }: { connection: SupabaseConnection }) {
  const { client } = connection;
  const [signupDisabled, report] = useState<boolean | undefined>();

  const [rows, list] = useState<User[]>([]);
  const [error, fail] = useState('');
  const [busy, wait] = useState(true);
  const [reload, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    void connection.check(AbortSignal.timeout(8000)).then(
      (disabled) => {
        if (active) report(disabled);
      },
      () => {
        if (active) report(undefined);
      },
    );
    void rpc(client, 'list_companion_users', {})
      .then((data) => {
        if (active) list(users.parse(data));
      })
      .catch(() => {
        if (active) {
          list([]);
          fail('一覧を取得できません。権限と接続をご確認ください。');
        }
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
    };
  }, [client, connection, reload]);
  function reloadUsers() {
    wait(true);
    report(undefined);
    fail('');
    refresh((n) => n + 1);
  }
  async function toggle(user: User) {
    if (
      !confirm(
        user.email +
          ' の利用を' +
          (user.approved
            ? '停止しますか？ ルーム参加情報と保存データは残ります。'
            : '承認しますか？'),
      )
    )
      return;
    wait(true);
    try {
      await rpc(client, 'set_member_approval', {
        p_user: user.id,
        p_approve: !user.approved,
      });
      reloadUsers();
    } catch {
      fail('変更を確認できません。一覧を更新してください。');
      wait(false);
    }
  }
  return (
    <section className="stack">
      <p>
        Supabase の Authentication → Users で追加した友人のメールアドレスと ID
        を照合して承認してください。ルーム参加には別途招待コードが必要です。
      </p>
      {signupDisabled === true ? (
        <small className="online">一般登録は無効です</small>
      ) : signupDisabled === false ? (
        <p className="bad">
          一般登録が有効です。Supabase の Authentication → Sign In / Providers
          で「Allow new users to sign up」を OFF
          にして保存し、一覧を更新してください。
        </p>
      ) : (
        !busy && <small>一般登録の設定を確認できませんでした。</small>
      )}
      <button disabled={busy} onClick={reloadUsers}>
        <RefreshCw />
        {busy ? '処理中…' : '一覧を更新'}
      </button>
      {error && <p role="alert">{error}</p>}
      {rows.map((u) => (
        <article className="memberRow" key={u.id}>
          <div className="grow">
            <strong>{u.email}</strong>
            <small>{u.id}</small>
            <small className={u.approved ? 'online' : ''}>
              {u.admin
                ? '管理者'
                : u.approved
                  ? '承認済み'
                  : u.eligible
                    ? '承認待ち'
                    : 'メール未確認または利用制限中'}
            </small>
          </div>
          {!u.admin && (
            <button
              disabled={busy || (!u.approved && !u.eligible)}
              className={u.approved ? 'danger' : 'primary'}
              onClick={() => void toggle(u)}
            >
              {u.approved ? '利用停止' : '利用承認'}
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
