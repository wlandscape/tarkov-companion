import { ExternalLink, Image as ImageIcon, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useApp } from '../context';
import { shapeOf, type Glyph } from '../map/glyphs';
import { countOf, setCount } from '../logic/progress';
import { stateText, type State } from '../logic/unlock';
import { kinds, type Goal, type Kind, type Task } from '../types';

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null),
    id = useId();
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={el}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dialog-head">
        <h2 id={id}>{title}</h2>
        <button
          type="button"
          className="quiet square"
          aria-label="閉じる"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, ReactNode])[];
  change: (value: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => change(key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

const colors: Record<string, string> = {
  Prapor: '#e3a83b',
  Therapist: '#f58fb8',
  Skier: '#b98cff',
  Peacekeeper: '#7fa6ff',
  Mechanic: '#4fc4da',
  Ragman: '#ec7a68',
  Jaeger: '#b9d86a',
};
export const traderColor = (name = '') => colors[name] ?? '#9cabaf';
export function useTrader(id: string) {
  const name = useApp().traders.get(id)?.name ?? 'トレーダー';
  return { name, color: traderColor(name) };
}

export function TraderTag({ id }: { id: string }) {
  const { name, color } = useTrader(id);
  return (
    <span className="trader" style={{ '--trader': color } as CSSProperties}>
      {name}
    </span>
  );
}

/** The code of a task, the same for everyone. Filled once it is in the raid. */
export function Code({ task }: { task: Task }) {
  const { codes, planned } = useApp();
  const { color } = useTrader(task.trader);
  return (
    <b
      className={'code' + (planned.has(task.id) ? ' on' : '')}
      style={{ '--trader': color } as CSSProperties}
    >
      {codes.get(task.id)}
    </b>
  );
}

/** Says that a task in the raid belongs to a teammate. */
export function GuestTag({ task }: { task: Task }) {
  const { prefs } = useApp();
  return prefs.guests[task.id] && <span className="guest">仲間</span>;
}

/** Small notes after a task name: who can take it, and whether Kappa needs it. */
export function TaskMarks({ task }: { task: Task }) {
  const { kappa } = useApp();
  return (
    <>
      {task.faction !== 'Any' && (
        <span className="task-mark">{task.faction}</span>
      )}
      {kappa.has(task.id) && <span className="task-mark">Kappa</span>}
    </>
  );
}

/** Opens the task's wiki page: the Japanese wiki, or the English one if the
 *  Japanese wiki has no page of its own for the task. */
export function WikiLink({ task }: { task: Task }) {
  const url = task.wiki ?? task.wikiEn;
  if (!url) return null;
  const site = task.wiki ? 'wikiwiki.jp' : '英語版Wiki';
  return (
    <a
      className="wiki"
      href={url}
      target="_blank"
      rel="noreferrer"
      title={site + 'で「' + task.name + '」を開く'}
      aria-label={task.name + 'を' + site + 'で開く'}
    >
      {task.wiki ? 'Wiki' : '英語版Wiki'}
      <ExternalLink />
    </a>
  );
}

/** Opens the wiki's pictures of the places. They are linked, not shown here:
 *  most carry no licence, and the wiki blocks use on other sites. */
export const PictureLink = ({ task }: { task: Task }) =>
  task.pictures && (
    <a
      className="pictures"
      href={task.pictures}
      target="_blank"
      rel="noreferrer"
    >
      <ImageIcon />
      場所の画像を見る（英語版Wiki）
    </a>
  );

export const StateTag = ({ state }: { state: State }) => (
  <span className={'state state-' + state}>{stateText[state]}</span>
);

export const Icon = ({ name }: { name: Glyph }) => (
  <svg className="glyph" viewBox="0 0 16 16" aria-hidden="true">
    <path d={shapeOf(name)} />
  </svg>
);

const brought = {
  key: '鍵',
  weapon: '武器',
  mod: '武器',
  gear: '装備',
} as const;

/** Goal kinds of a task, and the kinds of things it takes to bring. */
export function Kinds({ goals }: { goals: Goal[] }) {
  const counts = new Map<Kind, number>();
  for (const g of goals) counts.set(g.kind, (counts.get(g.kind) ?? 0) + 1);
  const needs = new Set(
    goals.flatMap((g) =>
      g.needs.flatMap((n) =>
        n.role in brought ? [brought[n.role as keyof typeof brought]] : [],
      ),
    ),
  );
  return (
    <span className="kinds">
      {[...counts].map(([kind, n]) => (
        <span key={kind}>
          {kinds[kind]}
          {n > 1 && <b>{n}</b>}
        </span>
      ))}
      {needs.size > 0 && (
        <span className="needs">{[...needs].join('・')}が必要</span>
      )}
    </span>
  );
}

/** One control per goal: a checkbox, a counter, or a field for big numbers. */
export function Counter({
  task,
  goal,
  own = false,
}: {
  task: Task;
  goal: Goal;
  /** Always the own record, even while a teammate's task is in the raid. */
  own?: boolean;
}) {
  const { book, plan, change, prefs, setPrefs } = useApp();
  const done = own ? undefined : prefs.guests[task.id];
  const value = countOf(done ? plan : book, task, goal);
  const set = (n: number) =>
    done
      ? setPrefs((now) => ({
          guests: {
            ...now.guests,
            [task.id]: [
              ...(now.guests[task.id] ?? []).filter((id) => id !== goal.id),
              ...(n ? [goal.id] : []),
            ],
          },
        }))
      : change(setCount(task, goal, n));
  if (goal.count === 1 || done)
    return (
      <input
        type="checkbox"
        className="tick"
        aria-label={'達成：' + goal.text}
        checked={value === goal.count}
        onChange={(e) => set(e.target.checked ? 1 : 0)}
      />
    );
  if (goal.count > 99)
    return (
      <span className="counter wide">
        <input
          key={value}
          type="number"
          inputMode="numeric"
          min={0}
          max={goal.count}
          defaultValue={value}
          aria-label={'達成数：' + goal.text}
          onBlur={(e) => {
            const n = Number(e.target.value);
            if (n !== value) set(n);
          }}
        />
        <span>/ {goal.count.toLocaleString('ja-JP')}</span>
      </span>
    );
  return (
    <span className="counter" role="group" aria-label={goal.text}>
      <button
        type="button"
        aria-label="1つ減らす"
        disabled={!value}
        onClick={() => set(value - 1)}
      >
        −
      </button>
      <output>
        {value}/{goal.count}
      </output>
      <button
        type="button"
        aria-label="1つ増やす"
        disabled={value >= goal.count}
        onClick={() => set(value + 1)}
      >
        ＋
      </button>
    </span>
  );
}

export function Toasts() {
  const { notices, dismiss, change } = useApp();
  return (
    <div className="toasts" role="status">
      {notices.map((n) => (
        <Toast
          key={n.id}
          text={n.text}
          close={() => dismiss(n.id)}
          undo={
            n.undo &&
            (() => {
              change(n.undo!);
              dismiss(n.id);
            })
          }
        />
      ))}
    </div>
  );
}
function Toast({
  text,
  undo,
  close,
}: {
  text: string;
  undo?: () => void;
  close: () => void;
}) {
  const last = useRef(close),
    timer = useRef(0);
  useEffect(() => {
    last.current = close;
  });
  const run = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => last.current(), 10000);
  };
  useEffect(() => {
    run();
    return () => window.clearTimeout(timer.current);
  }, []);
  const hold = () => window.clearTimeout(timer.current);
  return (
    <div
      className="toast"
      onPointerEnter={hold}
      onPointerLeave={run}
      onFocus={hold}
      onBlur={run}
    >
      <span>{text}</span>
      {undo && (
        <button type="button" aria-label={'元に戻す：' + text} onClick={undo}>
          元に戻す
        </button>
      )}
      <button
        type="button"
        className="quiet square"
        aria-label="通知を閉じる"
        onClick={close}
      >
        <X />
      </button>
    </div>
  );
}
