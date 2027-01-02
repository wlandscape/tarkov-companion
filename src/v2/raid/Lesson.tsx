import { Check, X } from 'lucide-react';
import { useApp } from '../context';
import { startRule } from '../data/starts';
import { spotsOn } from '../logic/plan';
import { termsOf } from '../types';
import { Segmented } from '../ui/parts';
import { go } from '../ui/route';
import { useExit, useShut, useStart } from './choice';
import { useSteps } from './Steps';
import { topics, type Topic } from './topics';

interface Step {
  /** Names what it is about, which is then marked on the screen. */
  id: string;
  title: string;
  text: string;
  /** The last one has nothing to do. It says what comes of the others. */
  done?: boolean;
  act?: [string, () => void];
}

function useExitSteps(): Step[] {
  const { map, tool, setTool, turn, show, lead, setPrefs } = useApp();
  const start = useStart(),
    exit = useExit(),
    shut = useShut(),
    shown = useSteps();
  const rule = startRule(map!.key),
    own = map!.exits.filter((e) => e.faction !== 'scav'),
    closed = own.filter(shut),
    left = new Set(own.filter((e) => !shut(e)).map((e) => e.title)).size;
  const known = exit && (termsOf(exit) || exit.needs?.length || exit.steps);
  return [
    {
      id: 'start',
      title: '湧いた地点を置く',
      text:
        tool.kind === 'start'
          ? 'ゲームで湧いた場所を、地図で選んでください。'
          : rule === 'areas'
            ? '使える脱出地点の候補が分かります。'
            : 'いちばん近いタスクが分かります。' +
              (start
                ? ''
                : rule === 'same'
                  ? '脱出地点は変わりません。'
                  : '脱出地点の候補は未確認です。'),
      done: !!start,
      act:
        tool.kind === 'start'
          ? undefined
          : [
              '地図に置く',
              () => {
                setTool({ kind: 'start' });
                turn('map');
              },
            ],
    },
    {
      id: 'exit',
      title: '脱出地点を選ぶ',
      text: exit
        ? '「' + exit.title + '」を選んでいます。'
        : (start && rule === 'areas'
            ? '候補は' +
              left +
              'か所です。' +
              (closed.length ? '灰色の地点は使えません。' : '')
            : '') + '地図のアイコンを選び、「この脱出地点を使う」を押します。',
      done: !!exit,
    },
    {
      id: 'way',
      title: '方法を確認する',
      text: !exit
        ? '選んだ脱出地点の条件と手順を、左下と地図に表示します。'
        : exit.stops
          ? '手順の場所と写真を地図に、条件を左下に表示します。'
          : known
            ? '条件と方法を、左下に表示しています。'
            : '条件はありません。この場所へ行けば脱出できます。',
      act: exit && [
        exit.stops && !shown.length ? '手順を見る' : '地図で見る',
        () => {
          setPrefs({ folded: false });
          if (exit.stops && !shown.length) lead(exit.title, map!);
          else show(exit, 'exit', true);
        },
      ],
    },
  ];
}

function useTaskSteps(list: () => void): Step[] {
  const { map, book, chosen, holds, asked, focus, show, pick } = useApp();
  const own = chosen.filter((t) => holds(t.id)),
    here = own.flatMap((task) =>
      spotsOn(task, map!.id, book)
        .slice(0, 1)
        .map((spot) => ({ task, spot })),
    )[0];
  return [
    {
      id: 'add',
      title: 'タスクを追加する',
      text: own.length
        ? own.length + '件を追加しています。'
        : '左の一覧でボックスを選びます。場所が地図に出ます。',
      done: own.length > 0,
      act: ['一覧を見る', list],
    },
    {
      id: 'place',
      title: '場所を確認する',
      text: '地図のアイコンか一覧の名前を選ぶと、目標と場所が出ます。',
      done: !!asked || focus?.layer === 'task',
      act: here && [
        '地図で見る',
        () => {
          pick(here.task.id);
          show(here.spot, 'task');
        },
      ],
    },
    {
      id: 'kit',
      title: '必要なものを用意する',
      text: '鍵や設置するアイテムが、この下に並びます。',
    },
  ];
}

function useCrewSteps(): Step[] {
  const { live, crew } = useApp();
  const open = () => go('friends');
  return [
    {
      id: 'room',
      title: 'ルームを作る',
      text: '「仲間」の画面で名前を入力します。ログインは不要です。',
      done: !!live.code,
      act: ['仲間の画面を開く', open],
    },
    {
      id: 'invite',
      title: '招待リンクを送る',
      text: 'リンクを開いた仲間が参加します。4人まで使えます。',
      done: crew.length > 0,
      act: live.code ? ['招待リンクを見る', open] : undefined,
    },
    {
      id: 'share',
      title: '計画を共有する',
      text: '追加したタスクや現在地が、全員の地図に出ます。',
    },
  ];
}

/**
 * How to use the site, along the top of the map: a few things to do, which tick
 * themselves off. Nothing is blocked meanwhile, and whoever knows it already
 * can switch it off for good.
 */
export function Lesson({ list }: { list: () => void }) {
  const { lesson, teach, guided, setGuided, room, notify, setSteps } = useApp();
  const steps = {
    exit: useExitSteps(),
    task: useTaskSteps(list),
    crew: useCrewSteps(),
  };
  const names = Object.entries(topics).filter(
    ([key]) => key !== 'crew' || room.possible,
  ) as [Topic, string][];
  if (!lesson) return null;
  const now = steps[lesson],
    at = now.findIndex((s) => !s.done),
    next = names[names.findIndex(([key]) => key === lesson) + 1];
  return (
    <section
      className="lesson"
      aria-label="使い方の案内"
      data-step={now[at]!.id}
    >
      <div className="lesson-topic">
        <b>使い方</b>
        <Segmented
          label="案内の内容"
          value={lesson}
          options={names}
          change={teach}
        />
      </div>
      <ol>
        {now.map((s, i) => (
          <li
            key={s.id}
            className={s.done ? 'met' : undefined}
            aria-current={i === at ? 'step' : undefined}
          >
            <i aria-hidden="true">{s.done ? <Check /> : i + 1}</i>
            <div>
              <b>
                {s.title}
                {s.done && <span className="hidden-text">（完了）</span>}
              </b>
              <p>{s.text}</p>
            </div>
            {i === at && s.act && (
              <button type="button" onClick={s.act[1]}>
                {s.act[0]}
              </button>
            )}
          </li>
        ))}
      </ol>
      <div className="lesson-end">
        {at === now.length - 1 && next && (
          <button
            type="button"
            className="primary"
            onClick={() => {
              teach(next[0]);
              // The steps to the exit would cover what comes next.
              setSteps(null);
            }}
          >
            次：{next[1]}
          </button>
        )}
        <label className="inline">
          <input
            type="checkbox"
            checked={!guided}
            onChange={(e) => setGuided(!e.target.checked)}
          />
          今後は表示しない
        </label>
        <button
          type="button"
          className="quiet square"
          aria-label="案内を閉じる"
          onClick={() => {
            teach('');
            if (!guided)
              notify(
                '次回から案内を表示しません。上の「使い方」から、いつでも開けます。',
              );
          }}
        >
          <X />
        </button>
      </div>
    </section>
  );
}
