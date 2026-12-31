import {
  ClipboardList,
  Compass,
  Map as MapIcon,
  Maximize,
  Minimize,
  Settings2,
  Users,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Runtime } from '../app/runtime';
import { AccessGate, type Account } from '../features/auth/Access';
import type { Remote } from '../repositories/room';
import type { Mode } from '../types/raid';
import { Provider, useApp } from './context';
import { DataAge } from './ui/DataAge';
import { stillShared } from './data/store';
import { RaidTime } from './raid/Departure';
import { Friends } from './screens/Friends';
import { Join } from './raid/Join';
import { Raid } from './screens/Raid';
import { Settings } from './screens/Settings';
import { Tasks } from './screens/Tasks';
import { Segmented, Toasts } from './ui/parts';
import { useRoute } from './ui/route';

const screens = [
  ['raid', 'レイド', MapIcon],
  ['tasks', 'タスク', ClipboardList],
  ['friends', '仲間', Users],
  ['settings', '設定', Settings2],
] as const;

export function App({ runtime }: { runtime: Runtime }) {
  if ('error' in runtime)
    return (
      <main className="access" role="alert">
        {runtime.error}
      </main>
    );
  if (runtime.mode === 'local') return <Session runtime={runtime} />;
  return (
    <AccessGate client={runtime.connection.client}>
      {(account) => (
        <Session key={account.userId} runtime={runtime} account={account} />
      )}
    </AccessGate>
  );
}

function Session({
  runtime,
  account,
}: {
  runtime: Runtime;
  account?: Account;
}) {
  const [mode, setMode] = useState<Mode>('regular'),
    [remote, openRoom] = useState<Remote | null>(null);
  return (
    <Provider
      key={mode + (remote?.room.id ?? 'local')}
      session={{ runtime, account, mode, setMode, remote, openRoom }}
    >
      <Shell />
    </Provider>
  );
}

function Shell() {
  const app = useApp();
  const { screen, part, parts } = useRoute();
  const { state, mode, setMode, prefs, remote, account } = app;
  // Rooms need an account, so without login there is no screen for friends.
  const shown = screens.filter(([k]) => k !== 'friends' || account);
  const current = shown.some(([k]) => k === screen) ? screen : 'raid';
  const main = useRef<HTMLElement>(null),
    first = useRef(true);
  useEffect(() => {
    document.title =
      screens.find(([k]) => k === current)![1] + ' | Tarkov Companion';
    // Move the reading position along with the screen, but not on first load.
    if (first.current) first.current = false;
    else main.current?.focus({ preventScroll: true });
  }, [current]);
  const back = !remote && account && prefs.room;
  return (
    <div className="shell">
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
        }}
      >
        本文へ移動
      </a>
      <header className="top">
        <span className="wordmark">
          <Compass />
          <span className="wordmark-name">
            TARKOV <em>COMPANION</em>
          </span>
        </span>
        <nav aria-label="画面">
          {shown.map(([key, name, Icon]) => (
            <a
              key={key}
              href={'#/' + key}
              aria-current={current === key ? 'page' : undefined}
            >
              <Icon />
              {name}
            </a>
          ))}
        </nav>
        <div className="status">
          <SaveState />
          <Segmented
            label="ゲームモード"
            value={mode}
            options={[
              ['regular', 'PvP'],
              ['pve', 'PvE'],
            ]}
            change={async (next) => {
              if (!state.pending && !(await app.store.leave()))
                app.notify(stillShared);
              else if (app.store.get().pending)
                app.notify('保存が完了してから切り替えてください。');
              else setMode(next);
            }}
          />
          <RaidTime />
          <DataAge />
          <FullScreen />
        </div>
      </header>
      {state.problem && (
        <div className="problem" role="alert">
          <span className="grow">{state.problem}</span>
          {state.pending > 0 && (
            <>
              <button type="button" onClick={app.store.retry}>
                もう一度保存する
              </button>
              <button type="button" onClick={app.store.discard}>
                変更を破棄する
              </button>
            </>
          )}
          {state.pending === 0 && (
            <button type="button" onClick={app.store.dismiss}>
              閉じる
            </button>
          )}
        </div>
      )}
      {back && (
        <div className="problem calm">
          <span className="grow">
            このブラウザの記録を表示しています。前回使っていたルームは「
            {back.name}
            」です。
          </span>
          <a className="button" href="#/friends">
            ルームを開く
          </a>
          <button type="button" onClick={() => app.setPrefs({ room: null })}>
            閉じる
          </button>
        </div>
      )}
      {state.copied > 0 && <Copied />}
      <main id="main" ref={main} tabIndex={-1}>
        <Raid hidden={current !== 'raid'} />
        {screen === 'join' && <Join parts={parts} />}
        {current === 'tasks' && <Tasks part={part} />}
        {current === 'friends' && <Friends />}
        {current === 'settings' && <Settings part={part} />}
      </main>
      <Toasts />
    </div>
  );
}

function FullScreen() {
  const { notify } = useApp();
  const [on, set] = useState(false);
  useEffect(() => {
    const follow = () => set(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', follow);
    return () => document.removeEventListener('fullscreenchange', follow);
  }, []);
  // iPhones allow this for videos only.
  if (!document.fullscreenEnabled) return null;
  const name = on ? '全画面表示を終了する' : '全画面で表示する';
  return (
    <button
      type="button"
      className="quiet square"
      aria-label={name}
      title={name}
      onClick={() =>
        void (
          on
            ? document.exitFullscreen()
            : document.documentElement.requestFullscreen()
        ).catch(() => notify('全画面で表示できませんでした。'))
      }
    >
      {on ? <Minimize /> : <Maximize />}
    </button>
  );
}

function SaveState() {
  const { state, remote } = useApp();
  const text = !remote
    ? 'ブラウザに保存'
    : state.offline
      ? '接続待ち'
      : state.saving
        ? '保存中'
        : state.pending
          ? '未保存 ' + state.pending + '件'
          : '保存済み';
  return (
    <span className={'save' + (state.offline ? ' bad' : '')} role="status">
      {remote && <b>{remote.room.name}</b>}
      {text}
    </span>
  );
}

function Copied() {
  const { state } = useApp();
  const [shown, show] = useState(true);
  if (!shown) return null;
  return (
    <div className="problem calm">
      <span className="grow">
        現行バージョンの記録から、タスク{state.copied}
        件の状態を取り込みました。現行バージョンの記録は変更していません。
      </span>
      <button type="button" onClick={() => show(false)}>
        閉じる
      </button>
    </div>
  );
}
