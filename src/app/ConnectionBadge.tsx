import { useEffect, useState } from 'react';
import type { Runtime } from './runtime';
import type { SupabaseConnection } from '../services/supabase/client';

type CheckStatus = 'checking' | 'ready' | 'error';

function Badge({
  label,
  tone,
}: {
  label: string;
  tone: 'good' | 'busy' | 'error';
}) {
  return (
    <span className={`connection connection--${tone}`} role="status">
      <span className="connection-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

function RemoteConnection({ connection }: { connection: SupabaseConnection }) {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<CheckStatus>('checking');

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setStatus('error');
      controller.abort();
    }, 5000);
    void connection.check(controller.signal).then(
      () => {
        window.clearTimeout(timeout);
        if (!controller.signal.aborted) setStatus('ready');
      },
      () => {
        window.clearTimeout(timeout);
        if (!controller.signal.aborted) setStatus('error');
      },
    );
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [attempt, connection]);

  if (status === 'ready')
    return <Badge tone="good" label="Supabase 到達済み" />;
  if (status === 'checking')
    return <Badge tone="busy" label="Supabase 接続確認中" />;
  return (
    <div className="connection-group">
      <Badge tone="error" label="Supabase 接続失敗" />
      <button
        className="small-button"
        type="button"
        onClick={() => {
          setStatus('checking');
          setAttempt((previous) => previous + 1);
        }}
      >
        再試行
      </button>
    </div>
  );
}

export function ConnectionBadge({ runtime }: { runtime: Runtime }) {
  if (runtime.mode === 'local')
    return <Badge tone="good" label="ローカルモード" />;
  if ('error' in runtime)
    return <Badge tone="error" label="Supabase 設定エラー" />;
  return <RemoteConnection connection={runtime.connection} />;
}
