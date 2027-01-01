import { Check, ExternalLink, Search } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { useApp } from '../context';
import { keyFacts, keyPage } from '../data/keyFacts';
import { Tiles } from '../map/Tiles';
import type { MapInfo } from '../types';
import { Names } from '../ui/parts';
import { fold } from '../ui/useSearch';
import { ChoiceTools } from './Spots';
import { keyNeeds, keysOf, type Thing } from './things';

const groups = [
  ['keyTask', 'タスクに必要な鍵', '終わっていないタスクに使う鍵です。'],
  [
    'keyRare',
    'レアな鍵',
    'マークドルームの鍵やカードキーなど、手に入りにくい鍵です。',
  ],
  ['keyGood', 'うまい鍵', 'レアではありませんが、扉の先の中身がよい鍵です。'],
  [
    'keyLow',
    '優先度が低い鍵',
    '扉の先の中身が少なく、無理に集めなくてよい鍵です。',
  ],
] as const;

interface Entry {
  /** Item id. */
  id: string;
  thing: Thing;
  maps: MapInfo[];
  /** All that a search looks through. */
  text: string;
}
/** Every key of the game once, with all of its doors. */
function useKeyring() {
  const { catalog, plan, planned, prefs, ownKeys } = useApp();
  const { faction } = prefs.player;
  return useMemo(
    () =>
      keysOf(
        catalog.maps.flatMap((m) => m.locks),
        keyNeeds(catalog, plan, faction),
        planned,
        ownKeys,
      )
        .map((thing): Entry => {
          const id = thing.id.slice(4),
            maps = catalog.maps.filter((m) =>
              thing.spots.some((s) => s.mapId === m.id),
            );
          return {
            id,
            thing,
            maps,
            text: fold(
              [
                thing.title,
                thing.short,
                keyFacts[id]?.[0],
                ...thing.spots.map((s) => s.place),
                ...thing.lines,
                ...(thing.tasks ?? []).map((t) => t.name),
                ...maps.map((m) => m.name),
              ].join(' '),
            ),
          };
        })
        // Rooms of one building stand together.
        .sort(
          (a, b) =>
            catalog.maps.indexOf(a.maps[0]!) -
              catalog.maps.indexOf(b.maps[0]!) ||
            (a.thing.spots[0]!.place ?? '').localeCompare(
              b.thing.spots[0]!.place ?? '',
              'ja',
              { numeric: true },
            ),
        ),
    [catalog, plan, faction, planned, ownKeys],
  );
}

/** All keys: what they are, which ones the player has, and which to bring. */
export function KeyTab() {
  const { map, view, setView, ownKeys } = useApp();
  const ring = useKeyring();
  const [query, type] = useState('');
  const words = useDeferredValue(query).trim();
  const { all, kind, own } = view.keys;
  const narrow = (part: Partial<typeof view.keys>) =>
    setView({ keys: { ...view.keys, ...part } });
  const found = useMemo(() => {
    const terms = words.split(/\s+/).map(fold).filter(Boolean);
    return ring.filter(
      (e) =>
        // A rare key can be needed for a task as well.
        (!kind || e.thing.layers.some((l) => l === kind)) &&
        (!own || ownKeys.has(e.id)) &&
        terms.every((w) => e.text.includes(w)),
    );
  }, [ring, words, kind, own, ownKeys]);
  const here = found.filter((e) => e.maps.includes(map!)),
    list = all ? found : here,
    away = found.length - here.length;
  const narrowed = !!words || !!kind || own;
  return (
    <>
      <div className="finder">
        <label className="search">
          <Search />
          <span className="hidden-text">鍵を検索</span>
          <input
            type="search"
            placeholder="鍵の名前・部屋・中身・タスク"
            value={query}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <div className="fields">
          <select
            aria-label="マップで絞り込む"
            value={all ? 'all' : ''}
            onChange={(e) => narrow({ all: e.target.value === 'all' })}
          >
            <option value="">このマップ</option>
            <option value="all">全マップ</option>
          </select>
          <select
            aria-label="鍵の種類で絞り込む"
            value={kind}
            onChange={(e) => narrow({ kind: e.target.value })}
          >
            <option value="">種類</option>
            {groups.map(([k, name]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
          </select>
          <label className="inline">
            <input
              type="checkbox"
              checked={own}
              onChange={(e) => narrow({ own: e.target.checked })}
            />
            持っている
          </label>
        </div>
        <p className="note">
          持っている鍵は、いつも地図に表示されます。このレイドで使う鍵は、持ち物に入れてください。
        </p>
        <ChoiceTools looks={['key']} />
      </div>
      {narrowed && (
        <div className="group found">
          <h3 role="status">
            {all ? '全マップ' : 'このマップ'}に{list.length}件
          </h3>
          <button
            type="button"
            className="link"
            onClick={() => {
              type('');
              narrow({ kind: '', own: false });
            }}
          >
            絞り込みを解除する
          </button>
        </div>
      )}
      {groups
        .filter(([k]) => !kind || k === kind)
        .map(([k, title, note]) => (
          <Group
            key={k + all + map!.id}
            title={title}
            note={note}
            list={list.filter((e) => kind || e.thing.layers[0] === k)}
            wide={all}
          />
        ))}
      {!list.length && !narrowed && (
        <p className="note lead">このマップに、鍵のかかった扉はありません。</p>
      )}
      {!all && away > 0 && (narrowed || !list.length) && (
        <div className="group">
          <button type="button" onClick={() => narrow({ all: true })}>
            ほかのマップの{away}件も表示する
          </button>
        </div>
      )}
    </>
  );
}

function Group({
  title,
  note,
  list,
  wide,
}: {
  title: string;
  note: string;
  list: Entry[];
  /** Keys of other maps are listed as well. */
  wide: boolean;
}) {
  const [limit, more] = useState(30);
  if (!list.length) return null;
  return (
    <section className="group">
      <h3>
        {title}
        <span className="count">{list.length}</span>
      </h3>
      <p className="note">{note}</p>
      <ul>
        {list.slice(0, limit).map((e) => (
          <Row key={e.id} entry={e} wide={wide} />
        ))}
      </ul>
      {list.length > limit && (
        <button
          type="button"
          className="more"
          onClick={() => more(limit + 100)}
        >
          残り{list.length - limit}件を表示する
        </button>
      )}
    </section>
  );
}

function Row({ entry, wide }: { entry: Entry; wide: boolean }) {
  const { map, prefs, show, openMap, warm, putSpots, notify, crewSpots } =
    useApp();
  const { id, thing, maps } = entry,
    /** The open map, unless the key is for another one. */
    at = maps.includes(map!) ? map! : maps[0]!,
    packed = !!prefs.spots[at.id]?.includes(thing.id);
  const [, ...facts] = thing.lines,
    about = facts.pop();
  return (
    <li
      className="item"
      onPointerEnter={() => warm(thing.id)}
      onPointerLeave={() => warm('')}
    >
      <Tiles look="key" tiles={thing.tiles} color={thing.color} />
      <div className="grow">
        <button
          type="button"
          className="plain"
          onClick={() => {
            if (at !== map) openMap(at.id);
            show(
              thing.spots.filter((s) => s.mapId === at.id),
              'keyOwn',
              true,
            );
          }}
        >
          <span className="grow">
            {thing.title}
            <Names of={crewSpots.get(thing.id)} />
            <span className="where">
              {[
                wide && maps.map((m) => m.name).join('、'),
                thing.spots[0]!.place,
              ]
                .filter(Boolean)
                .join('　')}
            </span>
          </span>
        </button>
        {facts.map((l) => (
          <small key={l}>{l}</small>
        ))}
        <small className="about">
          {about}
          <KeyLink id={id} name={thing.title} />
        </small>
        {!!thing.tasks?.length && (
          <small>
            必要なタスク：{thing.tasks.map((t) => t.name).join('、')}
          </small>
        )}
        <div className="row">
          <OwnKey id={id} name={thing.title} />
          {thing.urgent && at === map && !packed ? (
            <span className="note">タスクに必要なため、持ち物に追加済み</span>
          ) : (
            <button
              type="button"
              aria-label={
                thing.title + (packed ? 'を持ち物から外す' : 'を持ち物に入れる')
              }
              onClick={() => {
                putSpots([thing.id], !packed, at.id);
                if (at !== map)
                  notify(
                    '「' +
                      thing.title +
                      '」を、' +
                      at.name +
                      (packed
                        ? 'の持ち物から外しました。'
                        : 'の持ち物に入れました。'),
                    () => putSpots([thing.id], packed, at.id),
                  );
              }}
            >
              {packed ? '持ち物から外す' : '持ち物に入れる'}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/** Says that the player has a key, which puts its doors on the map. */
export function OwnKey({ id, name }: { id: string; name: string }) {
  const { ownKeys, putKeys } = useApp();
  const own = ownKeys.has(id);
  return (
    <button
      type="button"
      className="own"
      aria-pressed={own}
      aria-label={name + 'を持っている'}
      onClick={() => putKeys([id], !own)}
    >
      {own && <Check />}
      持っている
    </button>
  );
}

export function KeyLink({ id, name }: { id: string; name: string }) {
  const url = keyPage(id);
  return (
    url && (
      <a
        className="wiki"
        href={url}
        target="_blank"
        rel="noreferrer"
        title={'英語版Wikiで「' + name + '」を開く'}
        aria-label={name + 'を英語版Wikiで開く'}
      >
        英語版Wiki
        <ExternalLink />
      </a>
    )
  );
}
