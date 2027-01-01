import { Check, ExternalLink, Search } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { useApp } from '../context';
import { keyFacts, keyPage } from '../data/keyFacts';
import { Tiles } from '../map/Tiles';
import type { Photos } from '../data/photos';
import { PhotoSet } from '../pictures/WikiShots';
import { Sketches } from '../pictures/Sketches';
import type { MapInfo, Spot } from '../types';
import { Names } from '../ui/parts';
import { fold } from '../ui/useSearch';
import { ClearButton } from './Clear';
import { ChoiceTools } from './Spots';
import { usePrices } from '../data/live';
import { FloorBar, useFollow } from './FloorBar';
import { keyNeeds, keysOf, thingOn, type Thing } from './things';
import { useFloor } from './useFloor';
import { useShown } from './useShown';

const kinds = [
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
const orders = [
  ['', '種類順'],
  ['place', 'マップ・部屋順'],
  ['name', '名前順'],
  ['price', 'フリマの価格が高い順'],
] as const;
/** What players call the maps, next to their names in the game. */
const spoken: Record<string, string> = {
  customs: 'カスタムズ カスタム 税関',
  factory: 'ファクトリー 工場',
  woods: 'ウッズ 森',
  shoreline: 'ショアライン 海岸線',
  interchange: 'インターチェンジ インチェ',
  reserve: 'リザーブ',
  lighthouse: 'ライトハウス 灯台',
  'streets-of-tarkov': 'ストリート SoT',
  'ground-zero': 'グラウンドゼロ グラゼロ',
  'the-lab': 'ラボ Labs',
  'the-labyrinth': 'ラビリンス 迷宮',
  terminal: 'ターミナル',
  icebreaker: 'アイスブレーカー 砕氷船',
};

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
                ...maps.flatMap((m) => [m.name, spoken[m.key]]),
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
  const { map, catalog, view, setView, ownKeys, mode } = useApp();
  const shown = useShown();
  const ring = useKeyring();
  const [query, type] = useState('');
  const words = useDeferredValue(query).trim();
  const { kind, order, own } = view.keys,
    all = view.keys.map === 'all';
  /** The chosen map. Without one, the list follows the open map. */
  const at = catalog.maps.find((m) => m.id === view.keys.map) ?? map!;
  const narrow = (part: Partial<typeof view.keys>) =>
    setView({ keys: { ...view.keys, ...part } });
  const places = useMemo(
    () => catalog.maps.filter((m) => ring.some((e) => e.maps.includes(m))),
    [catalog, ring],
  );
  const found = useMemo(() => {
    const terms = words.split(/\s+/).map(fold).filter(Boolean);
    return ring.filter(
      (e) =>
        (!kind ||
          (kind === 'keyTask'
            ? !!e.thing.tasks?.length
            : e.thing.layers.some((l) => l === kind))) &&
        (!own || ownKeys.has(e.id)) &&
        terms.every((w) => e.text.includes(w)),
    );
  }, [ring, words, kind, own, ownKeys]);
  const { floor } = useFloor();
  const mapKeys = ring.filter((e) => e.maps.includes(map!));
  // A search looks on every floor, and other maps have floors of their own.
  const onMap = at === map && !all && !words;
  const inMap = found.filter((e) => e.maps.includes(at)),
    here = onMap
      ? inMap.filter((e) => thingOn(e.thing, floor, map!.id))
      : inMap,
    list = all ? found : here,
    // A search also finds the keys of other maps, and the maps by their names.
    away = all ? [] : found.filter((e) => !e.maps.includes(at));
  const narrowed = !!words || !!kind || own;
  const { value: prices, failed } = usePrices(mode);
  const cost = (e: Entry) => prices?.get(e.id) ?? 0;
  const groups: [id: string, title: string, note: string, list: Entry[]][] =
    order === 'price'
      ? [
          [
            'price',
            all ? 'すべての鍵' : at.name + 'の鍵',
            failed
              ? '価格を取得できませんでした。'
              : '直近24時間の平均です。フリマに出品できない鍵は、価格がないため最後に並びます。',
            [...list].sort((a, b) => cost(b) - cost(a)),
          ],
        ]
      : order === 'name'
        ? [
            [
              'name',
              all ? 'すべての鍵' : at.name + 'の鍵',
              '',
              [...list].sort((a, b) =>
                a.thing.title.localeCompare(b.thing.title, 'ja', {
                  numeric: true,
                }),
              ),
            ],
          ]
        : order === 'place'
          ? (all ? places : [at]).map((m) => [
              m.id,
              m.name + 'の鍵',
              '',
              list.filter((e) => e.maps.includes(m)),
            ])
          : kinds.map(([k, title, note]) => [
              k,
              title,
              note,
              list.filter((e) => e.thing.layers.includes(k)),
            ]);
  return (
    <>
      <div className="finder">
        <label className="search">
          <Search />
          <span className="hidden-text">鍵を検索</span>
          <input
            type="search"
            placeholder="鍵の名前・マップ・部屋・中身"
            value={query}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <div className="fields pairs">
          <select
            aria-label="鍵を使うマップ"
            value={all ? 'all' : at === map ? '' : at.id}
            onChange={(e) => narrow({ map: e.target.value })}
          >
            <option value="">{map!.name}</option>
            <option value="all">全マップ</option>
            {places
              .filter((m) => m !== map)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
          <select
            aria-label="鍵の種類で絞り込む"
            value={kind}
            onChange={(e) => narrow({ kind: e.target.value })}
          >
            <option value="">すべての種類</option>
            {kinds.map(([k, name]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
            <option value="keyTask">タスクに使う鍵</option>
          </select>
          <select
            aria-label="鍵の並び順"
            value={order}
            onChange={(e) => narrow({ order: e.target.value })}
          >
            {orders.map(([k, name]) => (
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
            持っている鍵のみ
          </label>
        </div>
        <p className="note">
          「持っている」を押すと、その鍵の扉が地図に表示されます。このレイドで使う鍵は、持ち物に入れてください。
        </p>
        {onMap && <FloorBar things={mapKeys.map((e) => e.thing)} />}
        <ChoiceTools looks={['key']} />
        {ownKeys.size > 0 && (
          <>
            <div className="row">
              <span className="grow">
                持っている鍵：全マップで{ownKeys.size}本
              </span>
              <ClearButton from="keys" />
            </div>
            {shown.owns > 0 && (
              <label className="inline">
                <input
                  type="checkbox"
                  checked={shown.layer('keyOwn')}
                  onChange={(e) =>
                    shown.switchLayer('keyOwn', e.target.checked)
                  }
                />
                持っている鍵を地図に表示する
              </label>
            )}
          </>
        )}
      </div>
      {narrowed && (
        <div className="group found">
          <h3 role="status">
            {words && away.length > 0
              ? list.length + '件、ほかのマップに' + away.length + '件'
              : (all ? '全マップ' : at.name) + 'に' + list.length + '件'}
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
      {groups.map(([id, title, note, list]) => (
        <Group
          key={id + view.keys.map + map!.id}
          title={title}
          note={note}
          list={list}
          at={order === 'place' ? catalog.maps.find((m) => m.id === id)! : at}
          wide={all && order !== 'place'}
          prices={prices}
        />
      ))}
      {!list.length && !narrowed && (
        <p className="note lead">
          {inMap.length ? floor : at.name}に、鍵のかかった扉はありません。
        </p>
      )}
      {words ? (
        <Group
          key={words + at.id}
          title="ほかのマップの鍵"
          list={away}
          at={at}
          wide
          prices={prices}
        />
      ) : (
        away.length > 0 &&
        (narrowed || !inMap.length) && (
          <div className="group">
            <button type="button" onClick={() => narrow({ map: 'all' })}>
              ほかのマップの{away.length}件も表示する
            </button>
          </div>
        )
      )}
    </>
  );
}

function Group({
  title,
  note,
  list,
  at,
  wide,
  prices,
}: {
  title: string;
  note?: string;
  list: Entry[];
  /** The map in question, for keys that open doors on several. */
  at: MapInfo;
  /** Keys of other maps are listed as well. */
  wide?: boolean;
  prices?: Map<string, number>;
}) {
  const [limit, more] = useState(30);
  if (!list.length) return null;
  return (
    <section className="group">
      <h3>
        {title}
        <span className="count">{list.length}</span>
      </h3>
      {note && <p className="note">{note}</p>}
      <ul>
        {list.slice(0, limit).map((e) => (
          <Row
            key={e.id}
            entry={e}
            at={e.maps.includes(at) ? at : e.maps[0]!}
            wide={wide}
            price={prices?.get(e.id)}
          />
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

function Row({
  entry,
  at,
  wide,
  price,
}: {
  entry: Entry;
  at: MapInfo;
  wide?: boolean;
  /** Roubles on the flea market. */
  price?: number;
}) {
  const {
    map,
    prefs,
    show,
    openMap,
    warm,
    putSpots,
    notify,
    crewSpots,
    ownSpots,
  } = useApp();
  const { id, thing, maps } = entry,
    packed = !!prefs.spots[at.id]?.includes(thing.id),
    follow = useFollow();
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
              'keyRest',
              true,
            );
          }}
        >
          <span className="grow">
            {thing.title}
            <Names of={crewSpots.get(thing.id)} own={ownSpots.has(thing.id)} />
            <span className="where">
              {[
                wide && maps.map((m) => m.name).join('、'),
                thing.spots.find((s) => s.mapId === at.id)?.place,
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
        {price && (
          <small>フリマの平均価格：{price.toLocaleString('ja-JP')}₽</small>
        )}
        {!!thing.tasks?.length && (
          <small>使うタスク：{thing.tasks.map((t) => t.name).join('、')}</small>
        )}
        <DoorSketch
          title={thing.title}
          at={at}
          spots={thing.spots}
          photos={thing.photos}
        />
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
                if (!packed && at === map) follow(thing);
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

/** The doors of a key. Drawn on request, as the list is long. */
function DoorSketch({
  title,
  at,
  spots,
  photos,
}: {
  title: string;
  at: MapInfo;
  spots: Spot[];
  photos?: Photos;
}) {
  const [open, toggle] = useState(false);
  const doors = spots.filter((s) => s.mapId === at.id);
  if (!doors.length) return null;
  return (
    <>
      <button
        type="button"
        className="link"
        aria-expanded={open}
        aria-label={title + (photos ? 'の扉の写真と図' : 'の扉の図')}
        onClick={() => toggle(!open)}
      >
        {open
          ? '扉の写真と図を閉じる'
          : photos
            ? '扉の写真と図を表示する'
            : '扉の図を表示する'}
      </button>
      {open && photos && <PhotoSet of={photos} name={title} />}
      {open && (
        <Sketches
          look="keyRest"
          places={doors.map((spot, i) => ({
            key: String(i),
            map: at,
            spot,
            code: '',
            text: title,
          }))}
        />
      )}
    </>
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
