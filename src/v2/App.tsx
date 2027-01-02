import {
  CircleHelp,
  ClipboardList,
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
import type { MarkerColor } from '../types/domain';
import type { Mode } from '../types/raid';
import { Provider, useApp } from './context';
import { DataAge } from './ui/DataAge';
import { stillShared } from './data/store';
import { useSite } from './data/useSite';
import { RaidTime } from './raid/Departure';
import { GameClock } from './raid/GameClock';
import { ServerTrouble } from './raid/LiveData';
import { Logo } from './ui/Logo';
import { Friends } from './screens/Friends';
import { Enter, Room } from './screens/Room';
import type { Dial } from './room/line';
import { TakeShots } from './pictures/ShotList';
import { TakePass } from './pictures/WikiShots';
import { RoomStore } from './room/store';
import { Join } from './raid/Join';
import { Raid } from './screens/Raid';
import { Settings } from './screens/Settings';
import { Tasks } from './screens/Tasks';
import { Segmented, Toasts } from './ui/parts';
import { NearNotice } from './raid/NearBy';
import { go, useRoute } from './ui/route';
import type { Topic } from './raid/topics';

const screens = [
  ['raid', 'レイド', MapIcon],
  ['tasks', 'タスク', ClipboardList],
  ['friends', '仲間', Users],
  ['settings', '設定', Settings2],
] as const;

export function App({
  runtime,
  dial = null,
}: {
  runtime: Runtime;
  /** Connects the browsers of a room. Null where rooms are not available. */
  dial?: Dial | null;
}) {
  if ('error' in runtime)
    return (
      <main className="access" role="alert">
        {runtime.error}
      </main>
    );
  if (runtime.mode === 'local')
    return <Session runtime={runtime} dial={dial} />;
  return (
    <AccessGate client={runtime.connection.client}>
      {(account) => (
        <Session
          key={account.userId}
          runtime={runtime}
          account={account}
          dial={null}
        />
      )}
    </AccessGate>
  );
}

function Session({
  runtime,
  account,
  dial,
}: {
  runtime: Runtime;
  account?: Account;
  dial: Dial | null;
}) {
  const { mode, name, color, guided, moved, change } = useSite(account?.userId),
    [remote, openRoom] = useState<Remote | null>(null),
    [lesson, teach] = useState<Topic | ''>(guided ? 'exit' : ''),
    [room] = useState(() => new RoomStore(dial));
  useEffect(() => room.start(), [room]);
  const session = {
    runtime,
    account,
    mode,
    setMode: (next: Mode) => change({ mode: next }),
    name,
    setName: (next: string) => change({ name: next }),
    color,
    setColor: (next: MarkerColor) => change({ color: next }),
    guided,
    setGuided: (next: boolean) => change({ guided: next }),
    lesson,
    teach,
    remote,
    openRoom,
    room,
  };
  return (
    <Provider key={mode + (remote?.room.id ?? 'local')} session={session}>
      <Shell moved={moved} />
    </Provider>
  );
}

function Shell({ moved }: { moved: boolean }) {
  const app = useApp();
  const { screen, part, parts } = useRoute();
  const { state, mode, setMode, prefs, remote, account, near, advise } = app;
  const shown = screens.filter(
    ([k]) => k !== 'friends' || account || app.room.possible,
  );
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
  async function switchMode(next: Mode) {
    if (!state.pending && !(await app.store.leave())) app.notify(stillShared);
    else if (app.store.get().pending)
      app.notify('保存が完了してから切り替えてください。');
    else setMode(next);
  }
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
          <Logo />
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
          <RoomState />
          <Segmented
            label="ゲームモード"
            value={mode}
            options={[
              ['pve', 'PvE'],
              ['regular', 'PvP'],
            ]}
            change={(next) => void switchMode(next)}
          />
          <GameClock />
          {(current !== 'raid' || prefs.folded) && <RaidTime />}
          <DataAge />
          {!app.book.start && <LessonButton here={current === 'raid'} />}
          <FullScreen />
        </div>
      </header>
      <ServerTrouble />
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
      {moved && (
        <div className="problem calm">
          <span className="grow">
            最初に開くゲームモードをPvEに変更しました。これまでの記録はPvPに残っています。次回からは、最後に使ったモードで開きます。
          </span>
          <button type="button" onClick={() => void switchMode('regular')}>
            PvPの記録を開く
          </button>
          <button type="button" onClick={() => setMode('pve')}>
            PvEを使う
          </button>
        </div>
      )}
      {state.copied > 0 && <Copied />}
      <main id="main" ref={main} tabIndex={-1}>
        <Raid hidden={current !== 'raid'} />
        {screen === 'join' && <Join parts={parts} />}
        {current === 'tasks' && <Tasks part={part} />}
        {screen === 'room' && <Enter code={part} />}
        {screen === 'pictures' && <TakeShots part={part} />}
        {screen === 'pass' && <TakePass part={part} />}
        {current === 'friends' &&
          (account ? <Friends /> : <Room part={part} />)}
        {current === 'settings' && <Settings part={part} />}
      </main>
      <Toasts />
      {near > 0 && (
        <NearNotice
          key={near}
          hidden={current !== 'raid'}
          close={() => advise(0)}
        />
      )}
    </div>
  );
}

/** Opens the guide from any screen, also for those who switched it off. */
function LessonButton({ here }: { here: boolean }) {
  const { lesson, teach } = useApp();
  const open = !!lesson && here;
  return (
    <button
      type="button"
      className="quiet how-to"
      aria-label="使い方"
      aria-expanded={open}
      title={open ? '使い方の案内を閉じる' : '使い方の案内を表示する'}
      onClick={() => {
        teach(open ? '' : lesson || 'exit');
        if (!here) go('raid');
      }}
    >
      <CircleHelp />
      <span>使い方</span>
    </button>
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
  // Without a room, saving takes no time and needs no word.
  if (!remote) return null;
  const text = state.offline
    ? '接続待ち'
    : state.saving
      ? '保存中'
      : state.pending
        ? '未保存 ' + state.pending + '件'
        : '保存済み';
  return (
    <span className={'save' + (state.offline ? ' bad' : '')} role="status">
      <b>{remote.room.name}</b>
      {text}
    </span>
  );
}

/** The room is in view on every screen, as it shows plans to others. */
function RoomState() {
  const { live, crew } = useApp();
  if (!live.code) return null;
  const n = live.people.filter((p) => p.online).length + 1;
  return (
    <a
      className={'save' + (live.live ? '' : ' bad')}
      href="#/friends"
      title={
        crew.length
          ? '仲間：' + crew.map((c) => c.name).join('、')
          : 'ほかのメンバーはいません'
      }
    >
      <b>ルーム</b>
      {!live.live ? '未接続' : n > 1 ? n + '人が接続中' : '自分だけ'}
    </a>
  );
}

function Copied() {
  const { state } = useApp();
  const [shown, show] = useState(true);
  if (!shown) return null;
  return (
    <div className="problem calm">
      <span className="grow">
        旧版V1の記録から、タスク{state.copied}
        件の状態を取り込みました。旧版V1の記録は変更していません。
      </span>
      <button type="button" onClick={() => show(false)}>
        閉じる
      </button>
    </div>
  );
}
