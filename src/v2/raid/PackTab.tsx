import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context';
import {
  carried,
  pack,
  packNames,
  setPacked,
  splitChecklist,
} from '../logic/plan';
import { roles, type Role, type Task } from '../types';
import { doorsOf } from '../map/levels';
import { Code } from '../ui/parts';
import { useExit } from './choice';
import { Restocks } from './LiveData';
import { useChoices } from './things';

const sections: { title: string; roles: Role[]; hint?: string }[] = [
  { title: '鍵', roles: ['key'] },
  {
    title: '武器と装備',
    roles: ['weapon', 'mod', 'gear', 'avoid'],
    hint: '装備の組み合わせは、タスクの説明もあわせて確認してください。',
  },
  { title: '設置・使用するアイテム', roles: ['tool'] },
];

export function usePack() {
  const { catalog, planned, map, book, plan, guests, prefs } = useApp();
  const names = useMemo(() => packNames(catalog), [catalog]);
  const exit = useExit(),
    choices = useChoices();
  return useMemo(() => {
    // Teammates carry the things for their own tasks.
    const tasks = (theirs: boolean) =>
      catalog.tasks.filter(
        (t: Task) => planned.has(t.id) && guests.has(t.id) === theirs,
      );
    const rows = map ? pack(tasks(false), map.id, book) : [];
    // A key or item that a task asks for as well is listed there.
    const bring = (exit?.bring ?? []).filter(
      (b) => !rows.some((r) => r.need.names.includes(b)),
    );
    const keys = choices.filter(
      (c) =>
        c.thing?.look === 'key' &&
        !bring.includes(c.title) &&
        !rows.some((r) => r.need.names.includes(c.title)),
    );
    const extra = [...bring, ...keys.map((k) => k.title)];
    const list = splitChecklist(book, rows, names, prefs.typed, extra);
    // What teammates bring for the tasks that only they have.
    const theirs = map
      ? pack(tasks(true), map.id, plan).filter((r) => carried.includes(r.role))
      : [];
    const carry = [
      ...rows
        .filter((r) => carried.includes(r.role) && !r.optional)
        .map((r) => r.label),
      ...extra,
    ];
    return {
      rows,
      bring,
      /** Keys that were put into the raid by hand. */
      keys,
      /** Things to bring, and how many of them are not ready yet. */
      carry: carry.length + list.own.length,
      missing:
        carry.filter((l) => !list.packed.has(l)).length +
        list.own.filter((o) => !o.done).length,
      theirs,
      /** A key that is brought anyway opens the door for everybody. */
      others: theirs.filter(
        (r) => r.role !== 'key' || !rows.some((o) => o.key === r.key),
      ),
      ...list,
    };
  }, [
    catalog,
    planned,
    map,
    book,
    plan,
    guests,
    names,
    prefs.typed,
    exit,
    choices,
  ]);
}

export function PackTab() {
  const { change, book, chosen, setPrefs, mates, catalog } = useApp();
  const { rows, packed, own, theirs, others, bring, keys } = usePack();
  const exit = useExit();
  const doors = useMemo(() => doorsOf(catalog), [catalog]);
  /** Teammates who need the same thing. */
  const alsoFor = (row: (typeof rows)[number]) => [
    ...new Set(
      [...row.from, ...(theirs.find((r) => r.key === row.key)?.from ?? [])]
        .flatMap((f) => mates.needs.get(f.task.id) ?? [])
        .map((n) => n || '仲間'),
    ),
  ];
  const [text, type] = useState('');
  const why = (from: (typeof rows)[number]['from']) => (
    <span className="why">
      {[...new Map(from.map((f) => [f.task.id, f.task])).values()].map((t) => (
        <span key={t.id}>
          <Code task={t} />
          {t.name}
        </span>
      ))}
    </span>
  );
  const names = ({ need, role }: (typeof rows)[number]) =>
    need.names.length > 5 ? (
      <details>
        <summary>
          {need.names[0]}
          <span className="any">
            ほか{need.names.length + need.more - 1}種のいずれか
          </span>
        </summary>
        {need.names.slice(1).join('、')}
        {need.more > 0 && 'ほか' + need.more + '種'}
      </details>
    ) : (
      need.names.join(role === 'avoid' || role === 'gear' ? '、' : ' または ')
    );
  /** Building and room that a key opens. */
  const places = ({ need, role }: (typeof rows)[number]) => {
    if (role !== 'key') return null;
    const known = need.names.filter((n) => doors.has(n));
    return known.map((n) => (
      <span className="where" key={n}>
        {known.length > 1 && n + '：'}
        {doors.get(n)}
      </span>
    ));
  };
  const found = rows.filter((r) => r.role === 'find'),
    after = rows.filter((r) => r.role === 'hand' || r.role === 'build'),
    count = (n: number) => (n > 1 ? ' ×' + n.toLocaleString('ja-JP') : '');
  return (
    <div className="pack">
      {!chosen.length && !keys.length && (
        <p className="note lead">
          タスクや鍵をレイドに追加すると、必要な持ち物がここに表示されます。
        </p>
      )}
      {chosen.length > 0 && !rows.length && (
        <p className="note lead">
          追加したタスクに、持ち込みが必要なアイテムはありません。
        </p>
      )}
      {sections.map((s) => {
        const list = rows.filter((r) => s.roles.includes(r.role));
        if (!list.length) return null;
        return (
          <section className="group" key={s.title}>
            <h3>{s.title}</h3>
            {s.hint && <p className="note">{s.hint}</p>}
            <ul>
              {list.map((r) => (
                <li className="item" key={r.key}>
                  {carried.includes(r.role) ? (
                    <input
                      type="checkbox"
                      className="tick"
                      aria-label={r.title + 'を準備済みにする'}
                      checked={packed.has(r.label)}
                      onChange={(e) =>
                        change(setPacked(r.label, e.target.checked))
                      }
                    />
                  ) : (
                    <span className="tick-space" />
                  )}
                  <div className="grow">
                    <div>
                      {r.role !== 'key' && r.role !== 'tool' && (
                        <span className="role">{roles[r.role]}</span>
                      )}
                      {r.optional && <span className="role">任意</span>}
                      {names(r)}
                      {count(r.count)}
                    </div>
                    {places(r)}
                    {why(r.from)}
                    {r.role === 'key' && alsoFor(r).length > 0 && (
                      <span className="with">
                        {alsoFor(r).join('、')}のタスクにも必要
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {keys.length > 0 && (
        <section className="group">
          <h3>追加した鍵</h3>
          <ul>
            {keys.map((k) => (
              <li className="item" key={k.id}>
                <input
                  type="checkbox"
                  className="tick"
                  aria-label={k.title + 'を準備済みにする'}
                  checked={packed.has(k.title)}
                  onChange={(e) => change(setPacked(k.title, e.target.checked))}
                />
                <div className="grow">
                  {k.title}
                  {k.note && <span className="where">{k.note}</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {bring.length > 0 && (
        <section className="group">
          <h3>脱出に必要なもの</h3>
          <p className="note">「{exit!.title}」で使います。</p>
          <ul>
            {bring.map((b) => (
              <li className="item" key={b}>
                <input
                  type="checkbox"
                  className="tick"
                  aria-label={b + 'を準備済みにする'}
                  checked={packed.has(b)}
                  onChange={(e) => change(setPacked(b, e.target.checked))}
                />
                <span className="grow">{b}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {others.length > 0 && (
        <section className="group">
          <h3>仲間のタスクに必要なもの</h3>
          <p className="note">
            用意するのは仲間です。鍵は、1人が持っていれば全員で使えます。
          </p>
          <ul>
            {others.map((r) => (
              <li className="item" key={r.key}>
                <span className="tick-space" />
                <div className="grow">
                  <div>
                    <span className="role">{alsoFor(r).join('、')}</span>
                    {r.optional && <span className="role">任意</span>}
                    {names(r)}
                    {count(r.count)}
                  </div>
                  {why(r.from)}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="group">
        <h3>自分で追加したアイテム</h3>
        <ul>
          {own.map((c) => (
            <li className="item" key={c.name}>
              <input
                type="checkbox"
                className="tick"
                aria-label={c.name + 'を準備済みにする'}
                checked={c.done}
                onChange={(e) => {
                  const done = e.target.checked;
                  change((b) => ({
                    ...b,
                    checklist: b.checklist.map((v) =>
                      v.name === c.name ? { ...v, done } : v,
                    ),
                  }));
                }}
              />
              <span className="grow">{c.name}</span>
              <button
                type="button"
                className="quiet square"
                aria-label={c.name + 'を削除する'}
                onClick={() => {
                  const before = book.checklist;
                  change(
                    (b) => ({
                      ...b,
                      checklist: b.checklist.filter((v) => v.name !== c.name),
                    }),
                    '「' + c.name + '」を削除しました。',
                    (b) => ({ ...b, checklist: before }),
                  );
                }}
              >
                <Trash2 />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="add"
          onSubmit={(e) => {
            e.preventDefault();
            const name = text.trim();
            if (
              name &&
              change((b) =>
                b.checklist.some((v) => v.name === name)
                  ? b
                  : {
                      ...b,
                      checklist: [...b.checklist, { name, done: false }],
                    },
              )
            ) {
              setPrefs((now) => ({
                typed: [...now.typed.filter((n) => n !== name), name].slice(
                  -500,
                ),
              }));
              type('');
            }
          }}
        >
          <input
            aria-label="追加するアイテムの名前"
            placeholder="例：鎮痛剤 2個"
            maxLength={100}
            value={text}
            onChange={(e) => type(e.target.value)}
          />
          <button disabled={!text.trim()}>追加する</button>
        </form>
      </section>
      <Restocks />
      {found.length > 0 && (
        <section className="group">
          <h3>レイド内で入手するアイテム</h3>
          <ul>
            {found.map((r) => (
              <li className="item" key={r.key}>
                <span className="tick-space" />
                <div className="grow">
                  <div>
                    {r.optional && <span className="role">任意</span>}
                    {names(r)}
                    {count(r.count)}
                  </div>
                  {why(r.from)}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {after.length > 0 && (
        <section className="group">
          <h3>レイド後にトレーダーへ納品するアイテム</h3>
          <ul>
            {after.map((r) => (
              <li className="item" key={r.key}>
                <span className="tick-space" />
                <div className="grow">
                  <div>
                    {r.role === 'build' && (
                      <span className="role">{roles.build}</span>
                    )}
                    {names(r)}
                    {count(r.count)}
                  </div>
                  {why(r.from)}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
