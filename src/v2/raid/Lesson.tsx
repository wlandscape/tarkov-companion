import { Check, X } from 'lucide-react';
import { useApp } from '../context';
import { startRule } from '../data/starts';
import { spotsOn } from '../logic/plan';
import { progressOf } from '../logic/progress';
import { termsOf } from '../types';
import { go } from '../ui/route';
import { useExit, useShut, useStart } from './choice';
import { useSteps } from './Steps';
import { topics } from './topics';

interface Step {
  /** Names what it is about, which is then marked on the screen. */
  id: string;
  title: string;
  text: string;
  /** The last one has nothing to do. It says what comes of the others. */
  done?: boolean;
  /** Whether that was so before the guide was opened. */
  kept?: boolean;
  act?: [string, () => void];
}

function useExitSteps(): Step[] {
  const { map, tool, setTool, turn, show, lead, setPrefs } = useApp(),
    { before, exitOn } = useApp();
  const start = useStart(),
    exit = useExit(),
    shut = useShut(),
    shown = useSteps();
  const rule = startRule(map!.key),
    own = map!.exits.filter((e) => e.faction !== 'scav'),
    closed = own.filter(shut),
    left = new Set(own.filter((e) => !shut(e)).map((e) => e.title)).size;
  const old = before.prefs.start,
    marked = !!start && start.at === old?.at && start.mapId === old?.mapId;
  const known = exit && (termsOf(exit) || exit.needs?.length || exit.steps);
  return [
    {
      id: 'start',
      title: '湧いた地点を置く',
      text:
        tool.kind === 'start'
          ? 'ゲームで湧いた場所を、地図で選んでください。'
          : marked
            ? '前に置いた地点が残っています。レイドごとに、置き直してください。'
            : rule === 'areas'
              ? '使える脱出地点の候補が分かります。レイドの前は、好きな場所に置いて試せます。'
              : 'いちばん近いタスクが分かります。' +
                (start
                  ? ''
                  : rule === 'same'
                    ? '脱出地点は変わりません。'
                    : '脱出地点の候補は未確認です。'),
      done: !!start,
      kept: marked,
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
        ? '「' +
          exit.title +
          '」を選んでいます。左下の「脱出地点」で変えられます。'
        : (start && rule === 'areas'
            ? '候補は' +
              left +
              'か所です。' +
              (closed.length ? '灰色の地点は使えません。' : '')
            : '') + '地図のアイコンを選び、「この脱出地点を使う」を押します。',
      done: !!exit,
      kept: !!exit && exitOn(before.book, map!.id, before.prefs) === exit.title,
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
  const { map, book, chosen, holds, asked, focus, show, pick, before } =
    useApp();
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
      kept: own.every((t) => progressOf(before.book, t.id).chosen),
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
 * The first things to do, in one line above the map. Only the current one is
 * explained, and each ticks itself off. Nothing is blocked meanwhile. What goes
 * beyond that is told in pictures, on a page of its own.
 */
export function Lesson({ list }: { list: () => void }) {
  const { lesson, teach, guided, setGuided, notify, before, pass } = useApp();
  const steps = {
    exit: useExitSteps(),
    task: useTaskSteps(list),
    crew: useCrewSteps(),
  };
  if (!lesson) return null;
  const all = steps[lesson],
    open = (s: Step) => !s.done || (!!s.kept && !before.passed.includes(s.id)),
    at = all.findIndex(open),
    now = all[at]!,
    last = at === all.length - 1;
  return (
    <section className="lesson" aria-label="使い方の案内" data-step={now.id}>
      <h2>{topics[lesson]}</h2>
      <ol>
        {all.map((s, i) => (
          <li
            key={s.id}
            className={open(s) ? undefined : 'met'}
            aria-current={i === at ? 'step' : undefined}
          >
            <i aria-hidden="true">{open(s) ? i + 1 : <Check />}</i>
            {s.title}
            {!open(s) && <span className="hidden-text">（完了）</span>}
          </li>
        ))}
      </ol>
      <p role="status">{now.text}</p>
      {now.done ? (
        <button type="button" onClick={() => pass(now.id)}>
          次へ
        </button>
      ) : (
        now.act && (
          <button type="button" onClick={now.act[1]}>
            {now.act[0]}
          </button>
        )
      )}
      <a
        className={last ? 'button' : undefined}
        href={'#/help' + (last ? '' : '/' + lesson)}
      >
        {last ? 'ほかの使い方を見る' : '画像で見る'}
      </a>
      <div className="lesson-end">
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
                '次回から案内を表示しません。使い方は、画面上部の「使い方」でいつでも確認できます。',
              );
          }}
        >
          <X />
        </button>
      </div>
    </section>
  );
}
