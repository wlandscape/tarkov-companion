import { useState } from 'react';
import { useApp } from '../context';
import { belongsTo } from '../logic/plan';
import { progressOf, setProgress, type Patch } from '../logic/progress';
import type { Prefs } from '../data/usePrefs';
import { Dialog, Segmented } from '../ui/parts';
import { usePack } from './PackTab';

interface Part {
  id: string;
  name: string;
  count: number;
  unit: string;
  /** Ticked when the dialog opens. */
  first: boolean;
  book?: [clear: Patch, undo: Patch];
  prefs?: [
    clear: (now: Prefs) => Partial<Prefs>,
    undo: (now: Prefs) => Partial<Prefs>,
  ];
}
const isKey = (id: string) => id.startsWith('key/');
const join = (...lists: string[][]) => [...new Set(lists.flat())];

/** What can be cleared, on the open map or on all of them. */
function useParts(all: boolean, from: 'raid' | 'keys'): Part[] {
  const { map, catalog, book, prefs, exitOn } = useApp();
  const pack = usePack();
  const raid = from === 'raid',
    here = (p: { mapId: string }) => all || p.mapId === map!.id;

  const tasks = catalog.tasks
    .filter(
      (t) =>
        progressOf(book, t.id).chosen &&
        (all || belongsTo(t, map!.id, { ...book, start: null })),
    )
    .map((t) => t.id);
  const plans = prefs.team.flatMap((m) =>
    Object.entries(m.plans).filter(([mapId]) => here({ mapId })),
  );
  const theirs = join(...plans.map(([, p]) => p.tasks)).filter(
    (id) => !tasks.includes(id),
  );

  const maps = Object.keys(prefs.spots).filter((mapId) => here({ mapId }));
  const spots = (keys: boolean): Part['prefs'] => {
    const mine = (id: string) => isKey(id) === keys;
    return [
      (now) => ({
        spots: Object.fromEntries(
          Object.entries(now.spots).map(([m, ids]) => [
            m,
            maps.includes(m) ? ids.filter((id) => !mine(id)) : ids,
          ]),
        ),
      }),
      (now) => ({
        spots: {
          ...now.spots,
          ...Object.fromEntries(
            maps.map((m) => [
              m,
              join(now.spots[m] ?? [], prefs.spots[m]!.filter(mine)),
            ]),
          ),
        },
      }),
    ];
  };
  const placed = maps.flatMap((m) => prefs.spots[m]!);

  // On this map, a tick is what the plan shows as ready.
  const ticks = book.checklist
    .filter(
      (c) =>
        c.done &&
        (all ||
          pack.packed.has(c.name) ||
          pack.own.some((o) => o.name === c.name)),
    )
    .map((c) => c.name);

  const doors = new Set(map!.locks.map((l) => l.key)),
    keys = prefs.keys.filter((id) => all || doors.has(id));
  const exits = catalog.maps.filter(
      (m) => (all || m === map) && exitOn(book, m.id),
    ),
    forget = exits.map((m) => m.id);
  const start = prefs.start && here(prefs.start) ? prefs.start : null;
  const routes = book.routes.filter(here),
    pins = book.pins.filter(here);

  return [
    {
      id: 'tasks',
      name: '追加したタスク',
      count: tasks.length + theirs.length,
      unit: '件',
      first: raid,
      book: [
        setProgress(
          Object.fromEntries(tasks.map((id) => [id, { chosen: false }])),
        ),
        setProgress(
          Object.fromEntries(tasks.map((id) => [id, { chosen: true }])),
        ),
      ],
      prefs: [
        (now) => ({
          team: now.team
            .map((m) => ({
              ...m,
              plans: Object.fromEntries(
                Object.entries(m.plans).filter(([mapId]) => !here({ mapId })),
              ),
            }))
            .filter((m) => Object.keys(m.plans).length),
        }),
        () => ({ team: prefs.team }),
      ],
    },
    {
      id: 'places',
      name: '追加した地点',
      count: placed.filter((id) => !isKey(id)).length,
      unit: 'か所',
      first: raid,
      prefs: spots(false),
    },
    {
      id: 'packed',
      name: '持ち物に入れた鍵',
      count: placed.filter(isKey).length,
      unit: '本',
      first: true,
      prefs: spots(true),
    },
    {
      id: 'ticks',
      name: '持ち物のチェック',
      count: ticks.length,
      unit: '件',
      first: raid,
      book: [
        (b) => ({
          ...b,
          checklist: b.checklist
            .filter(
              (c) =>
                !ticks.includes(c.name) ||
                pack.own.some((o) => o.name === c.name),
            )
            .map((c) => (ticks.includes(c.name) ? { ...c, done: false } : c)),
        }),
        (b) => ({
          ...b,
          checklist: [
            ...b.checklist.filter((c) => !ticks.includes(c.name)),
            ...ticks.map((name) => ({ name, done: true })),
          ],
        }),
      ],
    },
    {
      id: 'exit',
      name: '脱出地点と湧いた地点',
      count: exits.length + Number(!!start),
      unit: 'か所',
      first: raid,
      book: [
        (b) => (forget.includes(b.raidMap) ? { ...b, exit: '' } : b),
        (b) =>
          forget.includes(b.raidMap) && b.raidMap === book.raidMap
            ? { ...b, exit: book.exit }
            : b,
      ],
      prefs: [
        (now) => ({
          exits: Object.fromEntries(
            Object.entries(now.exits).filter(([id]) => !forget.includes(id)),
          ),
          ...(start && { start: null }),
        }),
        (now) => ({
          exits: { ...prefs.exits, ...now.exits },
          ...(start && { start }),
        }),
      ],
    },
    {
      id: 'drawn',
      name: 'ルートとピン',
      count: routes.length + pins.length,
      unit: '件',
      first: false,
      book: [
        (b) => ({
          ...b,
          routes: b.routes.filter((r) => !routes.some((x) => x.id === r.id)),
          pins: b.pins.filter((p) => !pins.some((x) => x.id === p.id)),
        }),
        (b) => ({
          ...b,
          routes: [
            ...b.routes,
            ...routes.filter((r) => !b.routes.some((x) => x.id === r.id)),
          ],
          pins: [
            ...b.pins,
            ...pins.filter((p) => !b.pins.some((x) => x.id === p.id)),
          ],
        }),
      ],
    },
    {
      id: 'keys',
      name: '持っている鍵',
      count: keys.length,
      unit: '本',
      // They are a record of the player's things and not part of a plan.
      first: !raid,
      prefs: [
        (now) => ({ keys: now.keys.filter((id) => !keys.includes(id)) }),
        (now) => ({ keys: join(now.keys, keys) }),
      ],
    },
  ];
}

/** Takes back many choices at once. Nothing else does that by itself. */
export function ClearDialog({
  from,
  close,
}: {
  from: 'raid' | 'keys';
  close: () => void;
}) {
  const { map, change, setPrefs, notify, live } = useApp();
  const [all, setAll] = useState(false),
    [turned, turn] = useState<Record<string, boolean>>({});
  const parts = useParts(all, from).filter((p) => p.count),
    chosen = parts.filter((p) => turned[p.id] ?? p.first);
  function clear() {
    const books = chosen.flatMap((p) => (p.book ? [p.book] : [])),
      prefs = chosen.flatMap((p) => (p.prefs ? [p.prefs] : []));
    const run = (i: 0 | 1) => {
      if (
        books.length &&
        !change((b) => books.reduce((b, patches) => patches[i](b), b))
      )
        return false;
      for (const p of prefs) setPrefs(p[i]);
      return true;
    };
    if (run(0))
      notify(
        chosen.map((p) => p.name + p.count + p.unit).join('、') +
          'をクリアしました。',
        () => void run(1),
      );
    close();
  }
  return (
    <Dialog title="一括クリア" close={close}>
      <Segmented
        label="クリアする範囲"
        value={all ? 'all' : ''}
        options={[
          ['', map!.name],
          ['all', '全マップ'],
        ]}
        change={(v) => setAll(v === 'all')}
      />
      {parts.length ? (
        <ul className="clear-list">
          {parts.map((p) => (
            <li key={p.id}>
              <label className="inline">
                <input
                  type="checkbox"
                  checked={turned[p.id] ?? p.first}
                  onChange={(e) =>
                    turn({ ...turned, [p.id]: e.target.checked })
                  }
                />
                <span className="grow">{p.name}</span>
                <span className="count">
                  {p.count}
                  {p.unit}
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p>{all ? '' : 'このマップには、'}クリアできるものはありません。</p>
      )}
      <p className="note">
        タスクの受注中・完了の状態と、達成した目標は変わりません。
        {live.code && 'ルームの仲間が追加したものは残ります。'}
      </p>
      <div className="dialog-foot">
        <button type="button" onClick={close}>
          やめる
        </button>
        <button
          type="button"
          className="danger"
          disabled={!chosen.length}
          onClick={clear}
        >
          クリアする
        </button>
      </div>
    </Dialog>
  );
}

export function ClearButton({ from }: { from: 'raid' | 'keys' }) {
  const [open, set] = useState(false);
  return (
    <>
      <button type="button" onClick={() => set(true)}>
        一括クリア
      </button>
      {open && <ClearDialog from={from} close={() => set(false)} />}
    </>
  );
}
