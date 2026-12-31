import { useState } from 'react';
import {
  floors,
  icons,
  type Pin,
  type Book,
  type Update,
  type Member,
} from '../../types/raid';
import { markerColors, markerColorOptions } from '../../types/domain';
export const pinSymbols = { pin: '●', flag: '⚑', alert: '!', supply: '✚' };
export function EditPin({
  initial,
  save,
  remove,
  room,
}: {
  initial: Pin;
  save: (p: Pin) => void;
  remove?: () => void;
  room: boolean;
}) {
  const [pin, set] = useState(initial);
  const edit = (p: Partial<Pin>) => set({ ...pin, ...p });
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (pin.name.trim()) save(pin);
      }}
    >
      <label>
        ピン名
        <input
          autoFocus
          required
          value={pin.name}
          maxLength={100}
          onFocus={(e) => e.target.select()}
          onChange={(e) => edit({ name: e.target.value })}
        />
      </label>
      <textarea
        placeholder="メモ"
        maxLength={300}
        value={pin.note}
        onChange={(e) => edit({ note: e.target.value })}
      />
      <div className="row">
        <select
          aria-label="階層"
          value={pin.floor}
          onChange={(e) => edit({ floor: e.target.value })}
        >
          {floors.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        {icons.map((i, n) => (
          <button
            type="button"
            key={i}
            aria-pressed={pin.icon === i}
            title={['地点', '旗', '警告', '物資'][n]}
            onClick={() => edit({ icon: i })}
          >
            {pinSymbols[i]}
          </button>
        ))}
      </div>
      <div className="row">
        {markerColorOptions.map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={pin.color === k}
            style={{ color: markerColors[k].hex }}
            onClick={() => edit({ color: k })}
          >
            ● {markerColors[k].name}
          </button>
        ))}
      </div>
      {room && (
        <label>
          <input
            type="checkbox"
            checked={pin.shared}
            onChange={(e) => edit({ shared: e.target.checked })}
          />
          ルームに共有
        </label>
      )}
      <label>
        <input
          type="checkbox"
          checked={pin.temporary}
          onChange={(e) => edit({ temporary: e.target.checked })}
        />
        レイド終了時に削除
      </label>
      <div className="row">
        <button className="primary grow" disabled={!pin.name.trim()}>
          ピンを保存
        </button>
        {remove && (
          <button
            type="button"
            className="danger"
            onClick={() => {
              if (confirm('このピンを削除しますか？')) remove();
            }}
          >
            削除
          </button>
        )}
      </div>
    </form>
  );
}
export function MarkerPanel({
  members,
  mapId,
  pick,
  add,
}: {
  members: Member[];
  mapId: string;
  pick: (p: Pin, own: boolean) => void;
  add: () => void;
}) {
  return (
    <div className="stack">
      <button className="primary" onClick={add}>
        地図にピンを追加
      </button>
      <p>自分のピンはドラッグで移動できます。</p>
      {members.flatMap((m, i) =>
        m.book.pins
          .filter((p) => p.mapId === mapId)
          .map((p) => (
            <article key={m.userId + p.id}>
              <button className="title" onClick={() => pick(p, i === 0)}>
                <strong style={{ color: markerColors[p.color].hex }}>
                  {pinSymbols[p.icon]} {p.name}
                </strong>
                <small>
                  {p.floor} · {i ? '表示' : '編集'}
                </small>
              </button>
              <small>
                {m.name} · {p.shared ? '共有' : '個人'}
                {p.temporary ? ' · 一時' : ''}
              </small>
              {p.note && <p>{p.note}</p>}
            </article>
          )),
      )}
    </div>
  );
}
export function replacePin(book: Book, update: Update, pin: Pin) {
  update({ ...book, pins: [...book.pins.filter((p) => p.id !== pin.id), pin] });
}
