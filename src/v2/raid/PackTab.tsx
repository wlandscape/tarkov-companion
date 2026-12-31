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
import { Code } from '../ui/parts';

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
  const { catalog, planned, map, book, prefs } = useApp();
  const names = useMemo(() => packNames(catalog), [catalog]);
  return useMemo(() => {
    // Teammates carry the things for their own tasks.
    const tasks = catalog.tasks.filter(
      (t: Task) => planned.has(t.id) && !prefs.guests[t.id],
    );
    const rows = map ? pack(tasks, map.id, book) : [];
    return { rows, ...splitChecklist(book, rows, names, prefs.typed) };
  }, [catalog, planned, map, book, names, prefs.typed, prefs.guests]);
}

export function PackTab() {
  const { change, book, chosen, setPrefs } = useApp();
  const { rows, packed, own } = usePack();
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
  const found = rows.filter((r) => r.role === 'find'),
    after = rows.filter((r) => r.role === 'hand' || r.role === 'build'),
    count = (n: number) => (n > 1 ? ' ×' + n.toLocaleString('ja-JP') : '');
  return (
    <div className="pack">
      {!chosen.length && (
        <p className="note lead">
          タスクをレイドに追加すると、必要な鍵や設置用アイテムがここに表示されます。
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
                    {why(r.from)}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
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
