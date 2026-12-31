import { useState, useEffect, useRef } from 'react';
import {
  blank,
  bookSchema,
  type Mode,
  type Fix,
  type Update,
} from '../types/raid';
import { bookKey, readBook } from '../repositories/book';
import { createLocalWorkspaceRepository } from '../repositories/localWorkspaceRepository';
import { snapshot, rpc, subscribe, type Remote } from '../repositories/room';
type State = Awaited<ReturnType<typeof snapshot>>;
const legacy = createLocalWorkspaceRepository(() => window.localStorage);
function local(mode: Mode, owner?: string, migrate?: boolean): State | null {
  try {
    return {
      book: readBook(mode, legacy, owner, migrate),
      friends: [],
      name: '自分',
      color: 'mint',
      revision: 0,
    };
  } catch {
    return null;
  }
}
export function useWorkspace(
  mode: Mode,
  remote: Remote | null,
  owner?: string,
  migrate?: boolean,
) {
  const [state, set] = useState<State | null>(() =>
    remote ? null : local(mode, owner, migrate),
  );
  const [live, status] = useState(false),
    [busy, saving] = useState(false),
    [error, warn] = useState(''),
    [offline, disconnect] = useState(false);
  const lock = useRef(false),
    version = useRef(0),
    retry = useRef(() => {});
  const [fix, locate] = useState<Fix | null>(null),
    [sharing, share] = useState(false);
  const transmitting = useRef(false),
    needsClear = useRef(false);
  const [sending, send] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  useEffect(() => {
    if (!remote) {
      const reload = (e: StorageEvent) => {
        if (e.key === bookKey(mode, owner)) set(local(mode, owner, migrate));
      };
      window.addEventListener('storage', reload);
      return () => window.removeEventListener('storage', reload);
    }
    let active = true,
      reading = false,
      pending = false;
    const refresh = async () => {
      if (!active) return;
      if (reading) {
        pending = true;
        return;
      }
      if (lock.current) return;
      reading = true;
      const v = version.current;
      try {
        const next = await snapshot(remote, mode);
        if (active && v === version.current) {
          set(next);
          disconnect(false);
        }
      } catch {
        if (active) disconnect(true);
      } finally {
        reading = false;
        if (pending) {
          pending = false;
          void refresh();
        }
      }
    };
    retry.current = refresh;
    void refresh();
    const stop = subscribe(remote, refresh, (ok) => {
      if (active) status(ok);
    });
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('online', refresh);
    return () => {
      active = false;
      stop();
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
    };
  }, [remote, mode, owner, migrate]);
  const update: Update = (next) => {
    if (!state || offline || lock.current) {
      warn('保存待ちです。接続後にもう一度操作してください。');
      return;
    }
    const result = bookSchema.safeParse(next);
    if (!result.success) {
      warn('名前・座標・件数の上限を確認してください。保存できませんでした。');
      return;
    }
    warn('');
    if (!remote) {
      try {
        localStorage.setItem(bookKey(mode, owner), JSON.stringify(result.data));
        set({ ...state, book: result.data });
      } catch {
        warn(
          '端末に保存できません。空き容量とブラウザー設定を確認してください。',
        );
      }
      return;
    }
    lock.current = true;
    version.current++;
    saving(true);
    void rpc(remote.client, 'save_book', {
      p_room: remote.room.id,
      p_mode: mode,
      p_body: result.data,
      p_revision: state.revision,
    })
      .then((revision) => {
        set({ ...state, book: result.data, revision });
      })
      .catch(() => {
        disconnect(true);
        warn('競合または通信エラー。再取得後に変更を確認してください。');
      })
      .finally(() => {
        lock.current = false;
        saving(false);
        retry.current();
      });
  };
  async function position(next: Fix | null, on: boolean) {
    if (transmitting.current) return false;
    if (next) locate(next);
    if (!on) share(false);
    if (remote && (sharing || on || needsClear.current)) {
      needsClear.current = true;
      transmitting.current = true;
      send(true);
      try {
        await rpc(remote.client, 'set_position', {
          p_room: remote.room.id,
          p_mode: mode,
          p_fix: on ? next : null,
        });
        needsClear.current = on && !!next;
        setUnconfirmed(false);
      } catch {
        // The server may have received the request even when no reply arrived.
        share(false);
        setUnconfirmed(true);
        if (!on) locate(next);
        return false;
      } finally {
        transmitting.current = false;
        send(false);
      }
    }
    locate(next);
    share(on);
    return true;
  }
  return {
    book: state?.book ?? blank(),
    state,
    update,
    fix,
    sharing,
    position,
    sending,
    unconfirmed,
    busy,
    error,
    warn,
    retry: () => retry.current(),
    offline,
    status: !remote
      ? 'ローカル'
      : offline
        ? '切断・再試行中'
        : !state
          ? '読込中'
          : busy
            ? '保存中'
            : live
              ? '同期中'
              : '15秒ごとに同期',
  };
}
