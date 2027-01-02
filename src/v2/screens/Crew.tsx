import { Check, Search } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { me, useApp } from '../context';
import { apart, belongsTo } from '../logic/plan';
import { progressOf } from '../logic/progress';
import { exitOf } from '../raid/choice';
import { choicesOf, thingsOn } from '../raid/things';
import { standIn, standOf, standText, underWay } from '../room/crew';
import type { MapInfo, Spot, Task } from '../types';
import { Code, Segmented, TraderTag, Who } from '../ui/parts';
import { AskHeld } from '../room/Notes';
import { go } from '../ui/route';
import { useSearch } from '../ui/useSearch';

/** The player and the others in the room, in the same order everywhere. */
function useEverybody() {
  const { crew, book } = useApp();
  return useMemo(
    () => [
      {
        name: me,
        online: true,
        stand: (id: string) => standIn(progressOf(book, id)),
      },
      ...crew.map((c) => ({
        name: c.name,
        online: c.online,
        stand: (id: string) => standOf(c, id),
      })),
    ],
    [crew, book],
  );
}
type Everybody = ReturnType<typeof useEverybody>;

const Heads = ({ of }: { of: Everybody }) => (
  <>
    {of.map((p) => (
      <th scope="col" key={p.name}>
        <Who name={p.name} />
        {!p.online && <small>離席中</small>}
      </th>
    ))}
  </>
);

type View = 'now' | 'differ' | 'all';
const views: [View, string][] = [
  ['now', '進行中'],
  ['differ', '終えた人と残っている人がいる'],
  ['all', 'すべて'],
];

/** Who has finished which task, one column for each player. */
export function CrewTasks() {
  const { catalog, traders, codes, view: kept, setView, live, room } = useApp();
  const people = useEverybody();
  const [query, type] = useState(''),
    [limit, more] = useState(60);
  const words = useDeferredValue(query).trim();
  const { trader, map } = kept.crew,
    view = views.find(([v]) => v === kept.crew.view)?.[0] ?? 'now';
  const narrow = (part: Partial<typeof kept.crew>) => {
    setView({ crew: { ...kept.crew, ...part } });
    more(60);
  };
  const search = useSearch(catalog, traders, codes);
  const pool = useMemo(() => {
    const matches = search(words);
    return catalog.tasks.filter(
      (t) =>
        (!trader || t.trader === trader) &&
        (!map || t.goals.some((g) => g.maps.includes(map))) &&
        matches(t),
    );
  }, [catalog, search, words, trader, map]);
  const fits: Record<View, (t: Task) => boolean> = {
    now: (t) => people.some((p) => underWay(p.stand(t.id))),
    differ: (t) => {
      const all = people.map((p) => p.stand(t.id));
      return (
        all.includes('done') && all.some((s) => s === 'open' || underWay(s))
      );
    },
    all: () => true,
  };
  // A search looks through every task, so it never hides an existing one.
  const list = pool.filter(fits[words ? 'all' : view]);
  if (people.length < 2)
    return (
      <p className="empty">
        同じゲームモードの仲間が参加すると、タスクの状況を並べて比べられます。
      </p>
    );
  return (
    <>
      <AskHeld />
      {!live.finished && (
        <p className="row">
          <span className="grow">
            自分の終了済みタスクは、仲間の画面に「非公開」と表示されています。
          </span>
          <button type="button" onClick={() => room.showFinished(true)}>
            共有する
          </button>
        </p>
      )}
      <div className="crew-filters">
        <label className="search">
          <Search />
          <span className="hidden-text">タスクを検索</span>
          <input
            type="search"
            placeholder="タスク名・番号（S12）・アイテム"
            value={query}
            onChange={(e) => {
              type(e.target.value);
              more(60);
            }}
          />
        </label>
        <div className="fields">
          <select
            aria-label="トレーダーで絞り込む"
            value={trader}
            onChange={(e) => narrow({ trader: e.target.value })}
          >
            <option value="">トレーダー</option>
            {catalog.traders
              .filter((t) => catalog.tasks.some((x) => x.trader === t.id))
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
          <select
            aria-label="マップで絞り込む"
            value={map}
            onChange={(e) => narrow({ map: e.target.value })}
          >
            <option value="">マップ</option>
            {apart(catalog.maps).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <Segmented
          label="表示するタスク"
          value={words ? 'all' : view}
          options={views.map(
            ([v, name]) =>
              [v, name + ' ' + pool.filter(fits[v]).length] as const,
          )}
          change={(v) => narrow({ view: v })}
        />
      </div>
      <table className="crew">
        <thead>
          <tr>
            <th scope="col">タスク</th>
            <Heads of={people} />
          </tr>
        </thead>
        <tbody>
          {list.slice(0, limit).map((t) => (
            <tr key={t.id}>
              <th scope="row">
                <a href={'#/tasks/' + t.id}>
                  <Code task={t} />
                  {t.name}
                </a>{' '}
                <TraderTag id={t.trader} />
              </th>
              {people.map((p) => {
                const stand = p.stand(t.id);
                return (
                  <td key={p.name} className={'stand-' + stand}>
                    {stand === 'done' && <Check />}
                    {standText[stand]}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {!list.length && <p className="empty">条件に合うタスクはありません。</p>}
      {list.length > limit && (
        <button type="button" onClick={() => more(limit + 100)}>
          残り{list.length - limit}件を表示する
        </button>
      )}
    </>
  );
}

interface Wish {
  id: string;
  title: string;
  kind: string;
  task?: Task;
  spots: Spot[];
  by: string[];
}

/** Only looks at a map if somebody chose something there. */
const placesOn = (map: MapInfo, ids: string[]) =>
  ids.length
    ? choicesOf(map, thingsOn(map, new Map(), new Set()), new Set(ids))
    : [];

/** Who wants to go where, map by map. */
export function CrewPlaces() {
  const app = useApp();
  const { catalog, crew, book, prefs, map: open, exitOn, openMap, show } = app;
  const people = useEverybody();
  const maps = useMemo(() => {
    const wishesOn = (map: MapInfo): Wish[] => {
      const wishes = new Map<string, Wish>();
      const add = (wish: Omit<Wish, 'by'>, by: string) => {
        const known = wishes.get(wish.id);
        if (known) known.by.push(by);
        else wishes.set(wish.id, { ...wish, by: [by] });
      };
      for (const { name, tasks, places, exit } of [
        {
          name: me,
          tasks: catalog.tasks.filter(
            (t) => progressOf(book, t.id).chosen && belongsTo(t, map.id, book),
          ),
          places: prefs.spots[map.id] ?? [],
          exit: exitOn(book, map.id),
        },
        ...crew.map((c) => ({
          name: c.name,
          tasks: catalog.tasks.filter((t) =>
            c.mate.plans[map.id]?.tasks.includes(t.id),
          ),
          places: c.person.spots[map.id] ?? [],
          exit: c.person.exit.mapId === map.id ? c.person.exit.title : '',
        })),
      ]) {
        for (const task of tasks)
          add(
            {
              id: task.id,
              title: task.name,
              kind: 'タスク',
              task,
              spots: task.goals
                .flatMap((g) => g.spots)
                .filter((s) => s.mapId === map.id),
            },
            name,
          );
        for (const c of placesOn(map, places))
          add(
            {
              id: c.id,
              title: c.title,
              kind: kindOf[c.thing?.look ?? 'stash'] ?? '場所',
              spots: c.spots,
            },
            name,
          );
        const way = exit && exitOf(map, exit);
        if (way)
          add(
            {
              id: 'exit/' + way.title,
              title: way.title,
              kind: '脱出地点',
              spots: [way],
            },
            name,
          );
      }
      // What several want to do together comes first.
      return [...wishes.values()].sort((a, b) => b.by.length - a.by.length);
    };
    return [...catalog.maps]
      .sort((a, b) => Number(b === open) - Number(a === open))
      .map((map) => ({ map, wishes: wishesOn(map) }))
      .filter(({ map, wishes }) =>
        // The tasks of a variant are listed with its main map.
        wishes.some((w) => !map.of || map === open || !w.task),
      );
  }, [catalog, crew, book, prefs.spots, exitOn, open]);
  if (!maps.length)
    return (
      <p className="empty">
        誰も行きたい場所を選んでいません。レイドの画面で、タスク、漁る場所、鍵、脱出地点を追加すると、ここに並びます。
      </p>
    );
  const tables = maps.map(({ map, wishes }) => (
    <section key={map.id}>
      <h2>
        {map.name}
        {map === open && <small> 開いているマップ</small>}
      </h2>
      <table className="crew">
        <thead>
          <tr>
            <th scope="col">場所</th>
            <Heads of={people} />
          </tr>
        </thead>
        <tbody>
          {wishes.map((w) => (
            <tr key={w.id}>
              <th scope="row">
                <button
                  type="button"
                  className="plain"
                  onClick={() => {
                    if (map !== open) openMap(map.id);
                    if (w.spots.length) show(w.spots, undefined, true);
                    else go('raid');
                  }}
                >
                  {w.task && <Code task={w.task} />}
                  {w.title}
                  <small>{w.kind}</small>
                </button>
              </th>
              {people.map((p) => (
                <td key={p.name}>
                  {w.by.includes(p.name) && <Who name={p.name} bare />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  ));
  return (
    <>
      <p className="note">名前を押すと、地図で場所を確認できます。</p>
      {tables}
    </>
  );
}
const kindOf: Record<string, string> = {
  loot: '漁る場所',
  key: '鍵',
  foe: '敵',
  stash: '隠しスタッシュ',
};
