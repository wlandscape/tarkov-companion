import { ChevronDown } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useApp } from '../context';
import { setPacked, type PackRow } from '../logic/plan';
import type { Role, Task } from '../types';
import { Code, Who } from '../ui/parts';
import { usePack } from './PackTab';

interface Entry {
  id: string;
  text: string;
  /** Everything there is to say about it, for the pointer. */
  more?: string;
  tasks?: Task[];
  done?: boolean;
  /** Missing when somebody else brings it. */
  turn?: (on: boolean) => void;
}
const groups: [string, Role[]][] = [
  ['鍵', ['key']],
  ['設置・使用', ['tool']],
  ['武器・装備', ['weapon', 'mod', 'gear']],
];

/**
 * What to bring for the raid, along the top of the screen. It shares its ticks
 * with the tab of the same things and folds into one line.
 */
export function Needs() {
  const { change, prefs, setPrefs, mates } = useApp();
  const { rows, packed, own, others, bring, keys, carry, missing } = usePack();
  const box = useRef<HTMLElement>(null);
  const tasksOf = (r: PackRow) => [...new Set(r.from.map((f) => f.task))];
  const tick = (label: string) => ({
    done: packed.has(label),
    turn: (on: boolean) => change(setPacked(label, on)),
  });
  const entry = (r: PackRow): Entry => ({
    id: r.key,
    text: r.title,
    more: [
      r.need.names.slice(0, 12).join(' または '),
      ...tasksOf(r).map((t) => t.name),
    ].join('\n'),
    tasks: tasksOf(r),
  });
  /** What to bring, and the teammate who does so. */
  const lists: [string, Entry[], string?][] = [
    ...groups.map(([title, roles]): [string, Entry[]] => [
      title,
      [
        ...rows
          .filter((r) => roles.includes(r.role) && !r.optional)
          .map((r) => ({ ...entry(r), ...tick(r.label) })),
        ...(roles[0] === 'key'
          ? keys.map((k) => ({ id: k.id, text: k.title, ...tick(k.title) }))
          : []),
      ],
    ]),
    ['脱出', bring.map((b) => ({ id: b, text: b, ...tick(b) }))],
    [
      '自分で追加',
      own.map((c) => ({
        id: c.name,
        text: c.name,
        done: c.done,
        turn: (on) =>
          change((b) => ({
            ...b,
            checklist: b.checklist.map((v) =>
              v.name === c.name ? { ...v, done: on } : v,
            ),
          })),
      })),
    ],
    ...mates.names.concat('').map((name): [string, Entry[], string] => [
      (name || '仲間') + 'が用意',
      others
        .filter(
          (r) =>
            !r.optional &&
            // Two who need the same thing each bring their own.
            r.from.some((f) => mates.needs.get(f.task.id)?.includes(name)),
        )
        .map(entry),
      name,
    ]),
  ];
  const shown = lists.filter(([, list]) => list.length);
  const some = shown.length > 0;
  // Messages on the map begin below the bar.
  useEffect(() => {
    const el = box.current,
      root = document.documentElement;
    if (!el) return;
    const size = new ResizeObserver(() =>
      root.style.setProperty('--kit', el.offsetHeight + 'px'),
    );
    size.observe(el);
    return () => {
      size.disconnect();
      root.style.removeProperty('--kit');
    };
  }, [some]);
  if (!some) return null;
  return (
    <section ref={box} className="kit" aria-label="必要なもの">
      <button
        type="button"
        className="quiet kit-head"
        aria-expanded={prefs.needs}
        onClick={() => setPrefs((now) => ({ needs: !now.needs }))}
      >
        <ChevronDown className="turn" />
        必要なもの
        {carry > 0 && (
          <span>
            {carry - missing}/{carry}
          </span>
        )}
      </button>
      {prefs.needs && (
        <div className="kit-list">
          {shown.map(([title, list, who]) => (
            <ul key={title} aria-label={title}>
              <li className="kit-title" aria-hidden="true">
                {who ? (
                  <>
                    <Who name={who} /> が用意
                  </>
                ) : (
                  title
                )}
              </li>
              {list.map((e) => (
                <li key={e.id} title={e.more}>
                  {e.turn ? (
                    <label className={e.done ? 'met' : undefined}>
                      <input
                        type="checkbox"
                        className="tick"
                        checked={e.done}
                        onChange={(c) => e.turn!(c.target.checked)}
                      />
                      <span>{e.text}</span>
                    </label>
                  ) : (
                    <span>{e.text}</span>
                  )}
                  {e.tasks?.map((t) => (
                    <Code key={t.id} task={t} />
                  ))}
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
    </section>
  );
}
