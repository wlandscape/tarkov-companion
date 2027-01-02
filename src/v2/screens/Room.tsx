import { Copy, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { markerColorOptions, markerColors } from '../../types/domain';
import { me, useApp } from '../context';
import { cleanName, nameLength } from '../data/useSite';
import { choicesOf, choiceText, thingsOn } from '../raid/things';
import { progressOf } from '../logic/progress';
import { standIn, standOf, underWay, type Crewmate } from '../room/crew';
import { newCode, readCode } from '../room/cipher';
import { mostPins, mostRoutes } from '../room/person';
import { modeName } from '../room/Notes';
import { roomLimit } from '../room/store';
import { Code, Dialog, Who } from '../ui/parts';
import { CrewPlaces, CrewTasks } from './Crew';
import { go } from '../ui/route';
import { clock, useNow } from '../ui/useNow';

const shownItems =
  'レイドに追加したタスクと達成状況、回る地点と鍵、脱出地点、場所の画像のリンク、開いているマップ、レイドの残り時間';

function NameField({ problem }: { problem?: string }) {
  const { name } = useApp();
  return (
    <label className="name-field">
      自分の名前
      <input
        name="name"
        required
        pattern=".*\S.*"
        maxLength={nameLength}
        placeholder="例：momo"
        autoComplete="off"
        defaultValue={name}
      />
      <small>仲間の画面に表示される名前です（{nameLength}文字まで）。</small>
      {problem && <small role="alert">{problem}</small>}
    </label>
  );
}

const tabs = [
  ['', 'メンバー'],
  ['tasks', 'タスクの状況'],
  ['places', '行きたい場所'],
] as const;

/** Live sharing with up to three others, without an account. */
export function Room({ part }: { part: string }) {
  const { live } = useApp();
  const tab = live.code ? (tabs.find(([key]) => key === part)?.[0] ?? '') : '';
  return (
    <section className="room-screen">
      {live.code && (
        <nav className="subnav" aria-label="仲間の表示">
          {tabs.map(([key, name]) => (
            <a
              key={key}
              href={'#/friends' + (key && '/' + key)}
              aria-current={key === tab ? 'page' : undefined}
            >
              {name}
            </a>
          ))}
        </nav>
      )}
      <div className={'page room' + (tab && ' wide')}>
        <h1 className="hidden-text">
          {tab ? tabs.find(([key]) => key === tab)![1] : '仲間'}
        </h1>
        {!live.code ? (
          <Outside />
        ) : tab === 'tasks' ? (
          <CrewTasks />
        ) : tab === 'places' ? (
          <CrewPlaces />
        ) : (
          <Inside />
        )}
      </div>
    </section>
  );
}

/** Asked before the first message goes out. It can be changed at any time. */
const TasksToo = () => (
  <label className="inline">
    <input type="checkbox" name="tasks" />
    <span>
      受注中と終了済みのタスクも共有する
      <small>
        オフの場合、仲間に表示されるタスクは、レイドに追加したものだけです。あとから「仲間」画面で変更できます。
      </small>
    </span>
  </label>
);

const privacy =
  '招待リンクを知っている人は、だれでも参加できます。やり取りする内容は暗号化し、サーバーには保存しません。';

function Outside() {
  const { room, live, setName } = useApp();
  const [wrong, fail] = useState(false),
    [link, paste] = useState('');
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      name = cleanName(String(form.get('name') ?? ''));
    const code = link.trim() ? readCode(link) : newCode();
    fail(!code);
    if (!name || !code) return;
    setName(name);
    room.open(code, form.has('tasks'));
  };
  return (
    <>
      <p>
        ルームに入ると、仲間の計画が自分の地図と一覧に自動で表示されます。最大
        {roomLimit}人で使えます。ログインは不要です。
      </p>
      {live.problem === 'full' && (
        <p role="alert">このルームは満員です（{roomLimit}人まで）。</p>
      )}
      <form onSubmit={submit}>
        <NameField />
        <label>
          招待リンク
          <input
            autoComplete="off"
            placeholder="新しく作る場合は、空欄のままにします"
            value={link}
            onChange={(e) => {
              paste(e.target.value);
              fail(false);
            }}
          />
          {wrong && (
            <small role="alert">
              招待リンクを読み取れません。もう一度コピーして貼り付けてください。
            </small>
          )}
        </label>
        <TasksToo />
        <button className="primary">
          {link.trim() ? '参加する' : 'ルームを作る'}
        </button>
      </form>
      <p className="note">
        仲間に表示される内容：{shownItems}
        。ルーム内で置くピンと現在地は、初めから共有されます。現在地は90秒で消えます。ほかのピンとルートは、参加したあとに共有を選んだものだけです。
      </p>
      <p className="note">{privacy}</p>
    </>
  );
}

/** Shown until the connection is there. The store keeps trying by itself. */
function Waiting() {
  const [late, turn] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => turn(true), 10000);
    return () => clearTimeout(timer);
  }, []);
  return late ? (
    <p role="alert">
      サーバーに接続できません。自動で接続し直しています。接続できない状態が続く場合は、ルームから退出して、「レイド」画面の「仲間に共有する」からリンクを送ってください。
    </p>
  ) : (
    <p role="status">
      接続しています。接続できない間の変更は、つながったときに反映されます。
    </p>
  );
}

function Inside() {
  const { live, room, crew, name, setName, notify, mode, book, shades } =
    useApp();
  const { setColor, setPrefs, setMode, sent, unsent } = useApp();
  const { self } = live,
    { pins, routes } = book;
  const hiddenPins = pins.filter((p) => !sent.ids.has(p.id)),
    hiddenRoutes = routes.filter((r) => !sent.ids.has(r.id));
  /** As many of them as still fit in. */
  const next = hiddenPins
    .slice(0, mostPins - sent.pins.length)
    .map((p) => p.id);
  const link = location.origin + location.pathname + '#/room/' + live.code;
  const others = live.people.filter((p) => !crew.some((c) => c.id === p.id));
  return (
    <>
      {!live.live && <Waiting />}
      {live.problem === 'size' && (
        <p role="alert">
          データが大きすぎるため、ピンとルートを仲間に送れません。共有する数を減らしてください。
        </p>
      )}
      <section>
        <h2>招待</h2>
        <div className="row">
          <input
            readOnly
            className="grow"
            aria-label="招待リンク"
            value={link}
            onFocus={(e) => e.target.select()}
          />
          <button
            type="button"
            className={live.people.length ? undefined : 'primary'}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                notify('招待リンクをコピーしました。');
              } catch {
                notify(
                  'コピーできませんでした。招待リンクを選択してコピーしてください。',
                );
              }
            }}
          >
            <Copy />
            コピーする
          </button>
        </div>
        <p className="note">{privacy}</p>
      </section>
      <section>
        <h2>
          メンバー{' '}
          <small>
            {live.people.filter((p) => p.online).length + 1}/{roomLimit}人
          </small>
        </h2>
        <article className="friend">
          <h3>
            <Who name={me} bare />
            {name}
            <small>自分</small>
            {(live.sharing || live.elsewhere) && (
              <button
                type="button"
                onClick={() => {
                  setPrefs({ beacon: false });
                  room.hide();
                }}
              >
                現在地の共有を停止
              </button>
            )}
          </h3>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              const next = cleanName(
                String(new FormData(e.currentTarget).get('name') ?? ''),
              );
              if (!next) return;
              setName(next);
              notify('名前を「' + next + '」に変更しました。');
            }}
          >
            <input
              name="name"
              aria-label="自分の名前"
              required
              maxLength={nameLength}
              autoComplete="off"
              key={name}
              defaultValue={name}
            />
            <button>名前を変更する</button>
          </form>
          <div className="row">
            <span className="field-name">自分の色</span>
            {markerColorOptions.map((c) => {
              const taken = shades.people.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  className="square"
                  aria-label={markerColors[c].name}
                  title={
                    markerColors[c].name + (taken ? '（仲間が使用中）' : '')
                  }
                  aria-pressed={c === shades.own}
                  disabled={taken}
                  onClick={() => setColor(c)}
                >
                  <span
                    className="swatch"
                    style={{ background: markerColors[c].hex }}
                  />
                </button>
              );
            })}
            <small className="note">
              地図と一覧で、この色が自分の印になります。
            </small>
          </div>
          <Standing name={me} />
          {live.people.some((p) => p.person.name === name) && (
            <p role="alert">
              同じ名前のメンバーがいます。見分けられるように、どちらかの名前を変更してください。
            </p>
          )}
        </article>
        {crew.map((c) => (
          <Member key={c.id} mate={c} />
        ))}
        {others.map((p) => (
          <article className="friend" key={p.id}>
            <h3>
              {p.person.name}
              <small>{p.online ? '接続中' : '離席中'}</small>
            </h3>
            {p.person.mode === mode ? (
              <p className="note">表示できる仲間の人数を超えています。</p>
            ) : (
              <div className="row">
                <p className="note grow">
                  {modeName(p.person.mode)}
                  を表示しています。同じモードにすると、互いのタスクと計画が表示されます。
                </p>
                <button type="button" onClick={() => setMode(p.person.mode)}>
                  {modeName(p.person.mode)}に切り替える
                </button>
              </div>
            )}
          </article>
        ))}
        {!live.people.length && (
          <p className="note">
            ほかのメンバーはいません。招待リンクを送ってください。互いの計画は、全員がこのサイトを開いている間に届きます。仲間が別のルームを作っている場合は、どちらかの招待リンクから入り直してください。
          </p>
        )}
      </section>
      <section>
        <h2>共有する内容</h2>
        <p className="note">常に表示：{shownItems}。</p>
        <label className="inline">
          <input
            type="checkbox"
            checked={live.held}
            onChange={(e) => room.showHeld(e.target.checked)}
          />
          レイドに追加していない受注中のタスクも共有する
        </label>
        <p className="note">
          オンにすると、仲間の「レイド」画面の一覧と「タスクの状況」に、自分が進めているタスクとして表示されます。オフの場合、仲間に表示されるタスクは、レイドに追加したものだけです。
        </p>
        <label className="inline">
          <input
            type="checkbox"
            checked={live.finished}
            onChange={(e) => room.showFinished(e.target.checked)}
          />
          終了済みのタスクも共有する
        </label>
        <p className="note">
          オフの間は、仲間の画面に「非公開」と表示されます。どちらの設定も、退出するとオフに戻ります。
        </p>
        <p className="note">
          ピンとルートは、このルームで選んだものだけを共有します。ほかのルームでは選び直してください。ルーム内で置くピンは、初めから共有されます。個別の切り替えは、ピンの編集画面と「ピン」タブで行います。
        </p>
        <p className="row">
          <span className="grow">
            共有中：ピン{sent.pins.length}/{pins.length}個、ルート
            {sent.routes.length}/{routes.length}件
          </span>
          {next.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const rest = hiddenPins.length - next.length;
                room.show(next, true);
                // To undo it in another room would show them to that one.
                notify(
                  next.length +
                    '個のピンを共有しました。' +
                    (rest
                      ? '上限の' +
                        mostPins +
                        '個に達したため、' +
                        rest +
                        '個は共有していません。'
                      : ''),
                  () => room.show(next, false, self),
                );
              }}
            >
              ピンをすべて共有する
            </button>
          )}
          {sent.ids.size > 0 && (
            <button
              type="button"
              onClick={() => {
                const ids = [...sent.ids];
                room.show(ids, false);
                notify('ピンとルートの共有を止めました。', () =>
                  room.show(ids, true, self),
                );
              }}
            >
              すべて共有しない
            </button>
          )}
        </p>
        {sent.pins.length >= mostPins && hiddenPins.length > 0 && (
          <LeftOut what="ピン" most={mostPins} unit="個" of={hiddenPins} />
        )}
        {sent.routes.length >= mostRoutes && hiddenRoutes.length > 0 && (
          <LeftOut
            what="ルート"
            most={mostRoutes}
            unit="件"
            of={hiddenRoutes}
          />
        )}
        {unsent.length > 0 && (
          <p role="alert">
            一度に共有できる件数を超えているため、次の内容は仲間に表示されません：
            {unsent.join('、')}。自分の記録には残っています。
          </p>
        )}
        <p className="note">
          地図の「現在地」で位置を置くと、90秒間だけ仲間に表示されます。「停止」を押すと共有が止まり、次に置く現在地も共有されません。
        </p>
      </section>
      <section>
        <h2>ルームからの退出</h2>
        <p className="note">
          自分の記録はこのブラウザに残ります。仲間の画面からは、自分の計画が消えます。
        </p>
        <button
          type="button"
          onClick={() => {
            room.leave();
            notify('ルームから退出しました。');
          }}
        >
          退出する
        </button>
      </section>
    </>
  );
}

/** What is not shared because the room takes no more, by name. */
function LeftOut({
  what,
  most,
  unit,
  of,
}: {
  what: string;
  most: number;
  unit: string;
  of: { id: string; name: string; mapId: string }[];
}) {
  const { catalog } = useApp();
  const few = of.slice(0, 10);
  return (
    <p role="status">
      共有できる{what}は{most}
      {unit}までです。次の{of.length}
      {unit}は仲間に表示されません：
      {few
        .map(({ name, mapId }) => {
          const map = catalog.maps.find((m) => m.id === mapId);
          return name + (map ? '（' + map.name + '）' : '');
        })
        .join('、')}
      {of.length > few.length && 'ほか' + (of.length - few.length) + unit}
      。共有するには、ほかの共有を外してください。
    </p>
  );
}

/** How many tasks somebody has done, and the way to the whole list. */
function Standing({ name }: { name: string }) {
  const { crew, book, catalog } = useApp();
  const mate = crew.find((c) => c.name === name);
  const count = (fits: (id: string) => boolean) =>
    catalog.tasks.filter((t) => fits(t.id)).length;
  const done = mate
      ? mate.finished?.size
      : count((id) => progressOf(book, id).status === 'done'),
    active = count((id) =>
      underWay(mate ? standOf(mate, id) : standIn(progressOf(book, id))),
    );
  return (
    <p>
      終了済みのタスク：<b>{done === undefined ? '非公開' : done + '件'}</b>
      、進行中：<b>{active}件</b>
    </p>
  );
}

/** What one of the others is about to do, and how to go along. */
function Member({ mate }: { mate: Crewmate }) {
  const { catalog, map, openMap, room, book, setExit, exitOn, index, show } =
    useApp();
  const now = useNow(15000);
  const {
    person,
    online,
    member: { fix },
  } = mate;
  const at = catalog.maps.find((m) => m.id === person.mapId),
    raid = person.raid,
    left = raid && raid.start + raid.minutes * 60000 - now;
  const spots = at ? (person.spots[at.id] ?? []) : [];
  const places = at
    ? choiceText(
        choicesOf(at, thingsOn(at, new Map(), new Set()), new Set(spots)),
      )
    : '';
  const exit = at && person.exit.mapId === at.id ? person.exit.title : '',
    own = at ? exitOn(book, at.id) : '';
  const on = (id: string) => mate.mate.plans[id]?.tasks ?? [];
  const tasks = at ? on(at.id) : [],
    /** Otherwise nobody would look for them there. */
    more = catalog.maps.filter(
      (m) => m !== at && !m.of && m.id !== at?.of && on(m.id).length,
    );
  return (
    <article className="friend">
      <h3>
        <Who name={mate.name} bare />
        {mate.name}
        <small>{online ? '接続中' : '離席中'}</small>
        {!online && (
          <button
            type="button"
            className="quiet square"
            aria-label={mate.name + 'を一覧から外す'}
            title="一覧から外す"
            onClick={() => room.drop(mate.id)}
          >
            <X />
          </button>
        )}
      </h3>
      <Standing name={mate.name} />
      {fix && catalog.maps.some((m) => m.id === fix.mapId) && (
        <button
          type="button"
          onClick={() => {
            openMap(fix.mapId);
            show(fix, 'friend');
          }}
        >
          {mate.name}の現在地を見る
        </button>
      )}
      {at && (
        <p>
          <b>{at.name}</b>
          {left !== null &&
            raid!.mapId === at.id &&
            (left > 0
              ? '（レイド中、残り' + clock(left) + '）'
              : '（レイド中）')}
        </p>
      )}
      <p>
        脱出地点：<b>{exit || '未定'}</b>
      </p>
      {places && <p>行きたい場所：{places}</p>}
      {tasks.length > 0 ? (
        <ul className="links">
          {tasks.map((id) => {
            const task = index.get(id)!;
            return (
              <li key={id}>
                <a href={'#/tasks/' + id}>
                  <Code task={task} />
                  <span className="grow">{task.name}</span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="note">このマップのタスクは追加していません。</p>
      )}
      {more.length > 0 && (
        <div className="row">
          <span className="field-name">ほかのマップのタスク</span>
          {more.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                openMap(m.id);
                go('raid');
              }}
            >
              {m.name} {on(m.id).length}件
            </button>
          ))}
        </div>
      )}
      {at && (at !== map || (exit && exit !== own)) && (
        <div className="row">
          {at !== map && (
            <button
              type="button"
              onClick={() => {
                openMap(at.id);
                go('raid');
              }}
            >
              {at.name}を開く
            </button>
          )}
          {at === map && exit && exit !== own && (
            <button type="button" onClick={() => setExit(exit, at)}>
              同じ脱出地点にする
            </button>
          )}
        </div>
      )}
    </article>
  );
}

/** Opened by an invitation link. Nothing is sent before the press. */
export function Enter({ code: text }: { code: string }) {
  const { room, live, setName } = useApp();
  const close = () => go('raid', true);
  const code = readCode(text);
  const inside = code && code === live.code;
  if (!code || !room.possible || inside)
    return (
      <Dialog title="ルームへの参加" close={close}>
        <p>
          {inside
            ? 'このルームには参加済みです。'
            : code
              ? 'このサイトでは、ルームを利用できません。'
              : '招待リンクを読み取れません。もう一度送ってもらってください。'}
        </p>
        <div className="dialog-foot">
          <button type="button" className="primary" onClick={close}>
            閉じる
          </button>
        </div>
      </Dialog>
    );
  return (
    <Dialog title="ルームへの参加" close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget),
            name = cleanName(String(form.get('name') ?? ''));
          if (!name) return;
          setName(name);
          room.open(code, form.has('tasks'));
          close();
        }}
      >
        <p>参加すると、次の内容がルームの全員に表示されます。{shownItems}。</p>
        <p>
          参加中に置くピンと現在地は、初めから共有されます。現在地は90秒で消えます。これまでに置いたピンとルートは、参加したあとに共有を選んだ場合だけ表示されます。
        </p>
        <p className="note">{privacy}</p>
        {live.code && <p role="alert">今のルームからは退出します。</p>}
        <NameField />
        <TasksToo />
        <div className="dialog-foot">
          <button type="button" onClick={close}>
            参加しない
          </button>
          <button className="primary">参加する</button>
        </div>
      </form>
    </Dialog>
  );
}
