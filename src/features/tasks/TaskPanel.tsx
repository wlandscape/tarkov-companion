import { useState } from 'react';
import { ChevronRight, MapPin, Search } from 'lucide-react';
import {
  emptyProgress,
  type Mission,
  type Spot,
  type Progress,
  type Book,
  type Update,
  type Catalog,
} from '../../types/raid';
export function locations(t: Mission, b: Book): Spot[] {
  return [
    ...t.spots,
    ...b.manual
      .filter((p) => p.taskId === t.id)
      .map((p) => ({
        ...p,
        title: t.name + ' · ' + p.source,
        layer: 'task' as const,
        candidate: p.certainty === '候補',
      })),
  ];
}
export const statusText = { open: '未完了', active: '受注中', done: '完了' };
interface Props {
  catalog: Catalog;
  mapId: string;
  book: Book;
  update: Update;
  selected: string;
  select: (t: string) => void;
  focus: (s: Spot) => void;
  append: (s: Spot) => void;
  manual: (id: string) => void;
}
export function TaskPanel({
  catalog,
  mapId,
  book,
  update,
  selected,
  select,
  focus,
  append,
  manual,
}: Props) {
  const [search, query] = useState(''),
    [trader, filter] = useState(''),
    [status, limit] = useState(''),
    [kappa, requireK] = useState(false),
    [all, every] = useState(false);
  const tasks = catalog.missions;
  const term = search.trim().normalize('NFKC').toLowerCase();
  const filtered = tasks.filter(
    (t) =>
      (all ||
        t.maps.includes(mapId) ||
        book.manual.some((p) => p.taskId === t.id && p.mapId === mapId)) &&
      (!kappa || t.kappa) &&
      (!trader || trader === t.trader) &&
      (!status || (book.progress[t.id]?.status ?? 'open') === status) &&
      (!term ||
        [
          t.name,
          t.trader,
          ...t.keys,
          ...t.goals.flatMap((g) => [g.name, ...g.items]),
        ].some((v) => v.normalize('NFKC').toLowerCase().includes(term))),
  );
  const task = tasks.find((t) => t.id === selected);
  function card(t: Mission) {
    const p = book.progress[t.id] ?? emptyProgress;
    const patch = (values: Partial<Progress>) =>
      update({
        ...book,
        progress: { ...book.progress, [t.id]: { ...p, ...values } },
      });
    const spots = locations(t, book);
    const open = t.id === selected;
    return (
      <article key={t.id} className={open ? 'chosen' : ''}>
        <button
          className="title"
          aria-expanded={open}
          onClick={() => {
            select(open ? '' : t.id);
            const s = spots.find((s) => s.mapId === mapId);
            if (!open && s) focus(s);
          }}
        >
          <div>
            <small>
              {t.trader}
              {t.level !== undefined ? ' · Lv.' + t.level : ''}{' '}
              {t.kappa ? ' · KAPPA' : ''}
              {p.chosen ? ' · 計画中' : ''}
            </small>
            <strong>{t.name}</strong>
          </div>
          <span className={'tag ' + p.status}>{statusText[p.status]}</span>
          <ChevronRight />
        </button>
        {open && (
          <div className="stack">
            <div className="row">
              <select
                aria-label="タスク状態"
                value={p.status}
                onChange={(e) =>
                  patch({ status: e.target.value as Progress['status'] })
                }
              >
                {Object.entries(statusText).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <label>
                <input
                  type="checkbox"
                  checked={p.chosen}
                  onChange={(e) => patch({ chosen: e.target.checked })}
                />
                レイドに追加
              </label>
            </div>
            {t.xp !== undefined && (
              <h4>報酬 · {t.xp.toLocaleString('ja-JP')} XP</h4>
            )}
            {!!t.prereqs?.length && (
              <details>
                <summary>前提タスク · {t.prereqs.length}</summary>
                {t.prereqs.map((r, i) => (
                  <p key={i}>{r}</p>
                ))}
              </details>
            )}
            {t.keys.length > 0 && <p>鍵 · {t.keys.join('、')}</p>}
            {t.goals.map((g) => {
              const n = p.counts[g.id] ?? 0,
                change = (v: number) =>
                  patch({
                    counts: {
                      ...p.counts,
                      [g.id]: Math.min(g.count, Math.max(0, Math.floor(v))),
                    },
                  });
              return (
                <div key={g.id} className="goal">
                  <label>
                    <input
                      type="checkbox"
                      checked={n >= g.count}
                      onChange={(e) => change(e.target.checked ? g.count : 0)}
                    />
                    {g.optional ? '任意 · ' : ''}
                    {g.name}
                    {g.foundInRaid ? ' · レイド内取得' : ''}
                  </label>
                  {g.count > 1 && (
                    <div className="row">
                      <button onClick={() => change(n - 1)}>−</button>
                      <input
                        key={n}
                        type="number"
                        min="0"
                        max={g.count}
                        aria-label="進捗"
                        defaultValue={n}
                        onBlur={(e) => {
                          if (
                            e.target.value !== '' &&
                            Number(e.target.value) !== n
                          )
                            change(Number(e.target.value));
                        }}
                      />{' '}
                      / {g.count}
                      <button onClick={() => change(n + 1)}>＋</button>
                    </div>
                  )}
                  {g.items.length > 0 && <small>{g.items.join('、')}</small>}
                </div>
              );
            })}
            <h4>地点 · {spots.length}</h4>
            <small>
              {'Tarkov.dev · ' + new Date(catalog.updated).toLocaleString()}
              階層不明の地点は表示中の階で経由地に追加
            </small>
            {spots.map((s, i) => (
              <div className="row" key={i}>
                <button className="text grow" onClick={() => focus(s)}>
                  <MapPin />
                  {catalog.maps.find((m) => m.id === s.mapId)?.name} ·{' '}
                  {s.candidate ? '候補' : (s.floor ?? '対象域')} {i + 1}
                  {s.altitude !== undefined ? ' H' + s.altitude.toFixed(1) : ''}
                </button>
                {s.mapId === mapId && (
                  <button onClick={() => append(s)}>経由＋</button>
                )}
              </div>
            ))}
            {book.manual.map(
              (s, i) =>
                s.taskId === t.id && (
                  <small key={i}>
                    {s.source} · {s.certainty} ·{' '}
                    {new Date(s.at).toLocaleString()}{' '}
                    <button
                      onClick={() => {
                        if (confirm('補完地点を消しますか？'))
                          update({
                            ...book,
                            manual: book.manual.filter((a) => a !== s),
                          });
                      }}
                    >
                      削除
                    </button>
                  </small>
                ),
            )}
            <button onClick={() => manual(t.id)}>地図で地点を補完</button>
            {t.wiki && (
              <a href={t.wiki} target="_blank" rel="noreferrer">
                外部 Wiki ↗
              </a>
            )}
          </div>
        )}
      </article>
    );
  }
  return (
    <div className="stack">
      <label className="search">
        <Search />
        <input
          placeholder="タスク・目標・鍵・アイテムを検索"
          value={search}
          onChange={(e) => {
            query(e.target.value);
            select('');
          }}
        />
      </label>
      <div className="row">
        <select
          aria-label="トレーダー"
          value={trader}
          onChange={(e) => {
            filter(e.target.value);
            select('');
          }}
        >
          <option value="">全トレーダー</option>
          {[...new Set(tasks.map((t) => t.trader))].sort().map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="絞り込み"
          value={status}
          onChange={(e) => {
            limit(e.target.value);
            select('');
          }}
        >
          <option value="">全ステータス</option>
          {Object.entries(statusText).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="row">
        <label>
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => {
              every(e.target.checked);
              select('');
            }}
          />
          全マップ
        </label>
        <label>
          <input
            type="checkbox"
            checked={kappa}
            onChange={(e) => {
              requireK(e.target.checked);
              select('');
            }}
          />
          Kappa
        </label>
        <small>{filtered.length} 件</small>
      </div>
      {task && card(task)}
      {filtered.filter((t) => t !== task).map(card)}
      {!catalog.updated ? (
        <p>
          右下の「データ更新」で、このモードのタスクと脱出地点を取得できます。
        </p>
      ) : (
        !filtered.length && <p>条件に合うタスクがありません。</p>
      )}
    </div>
  );
}
