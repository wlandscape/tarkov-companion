import { useState } from 'react';
import { markerColorOptions, markerColors } from '../../types/domain';
import { floors, icons, type Pin } from '../../types/raid';
import { useApp } from '../context';
import { mostPins } from '../room/person';
import { Dialog, Icon } from '../ui/parts';
import { putPin } from './RouteTab';
import { useRemove } from './useRemove';

const iconNames = { pin: '地点', flag: '目標', alert: '危険', supply: '物資' };

export function PinForm({
  initial,
  close,
}: {
  initial: Pin;
  close: () => void;
}) {
  const { change, book, together, reveal, live, room, isShared, sent } =
    useApp();
  const remove = useRemove();
  const existing = book.pins.some((p) => p.id === initial.id);
  const [pin, set] = useState(initial);
  // Another tab can go into another room while this is open. What was chosen
  // for one room says nothing about the next.
  const [opened] = useState(live.self),
    [choice, choose] = useState(
      existing ? null : { room: live.self, on: initial.shared },
    );
  const already = isShared(initial),
    chosen = choice?.room === live.self,
    full = !!live.code && !already && sent.pins.length >= mostPins,
    shared = !full && (chosen ? choice.on : already);
  const edit = (part: Partial<Pin>) => set({ ...pin, ...part });
  return (
    <Dialog title={existing ? 'ピンを編集' : '新しいピン'} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const next = {
            ...pin,
            name: pin.name.trim(),
            // A room keeps its own list, so that the next one gets nothing.
            shared: !live.code && shared,
          };
          if (!change(putPin(next))) return;
          if (live.code && shared !== already)
            room.show([pin.id], shared, live.self);
          reveal('pin');
          close();
        }}
      >
        <label>
          名前
          <input
            required
            autoFocus
            maxLength={100}
            value={pin.name}
            onFocus={(e) => e.target.select()}
            onChange={(e) => edit({ name: e.target.value })}
          />
        </label>
        <label>
          メモ
          <textarea
            maxLength={300}
            rows={3}
            value={pin.note}
            onChange={(e) => edit({ note: e.target.value })}
          />
        </label>
        <div>
          <span className="field-name">アイコン</span>
          <div className="segmented" role="group" aria-label="アイコン">
            {icons.map((i) => (
              <button
                type="button"
                key={i}
                aria-pressed={pin.icon === i}
                onClick={() => edit({ icon: i })}
              >
                <Icon name={i} />
                {iconNames[i]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="field-name">色</span>
          <div className="segmented" role="group" aria-label="色">
            {markerColorOptions.map((c) => (
              <button
                type="button"
                key={c}
                aria-pressed={pin.color === c}
                onClick={() => edit({ color: c })}
              >
                <span
                  className="swatch"
                  style={{ background: markerColors[c].hex }}
                />
                {markerColors[c].name}
              </button>
            ))}
          </div>
        </div>
        <label>
          階
          <select
            value={pin.floor}
            onChange={(e) => edit({ floor: e.target.value })}
          >
            {floors.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label className="inline">
          <input
            type="checkbox"
            checked={pin.temporary}
            onChange={(e) => edit({ temporary: e.target.checked })}
          />
          レイド終了時に削除する
        </label>
        {together && (
          <label className="inline">
            <input
              type="checkbox"
              checked={shared}
              disabled={full}
              onChange={(e) =>
                choose({ room: live.self, on: e.target.checked })
              }
            />
            <span>
              仲間と共有する
              {full ? (
                <small>
                  共有中のピンが上限の{mostPins}
                  個に達しています。ほかのピンの共有を外すと、選べます。
                </small>
              ) : (
                live.self !== opened &&
                !chosen &&
                !shared && (
                  <small role="alert">
                    編集中にルームが変わりました。共有する場合は、もう一度選んでください。
                  </small>
                )
              )}
            </span>
          </label>
        )}
        <div className="dialog-foot">
          {existing && (
            <button
              type="button"
              className="danger"
              onClick={() => {
                remove.pin(initial);
                close();
              }}
            >
              ピンを削除する
            </button>
          )}
          <button className="primary" disabled={!pin.name.trim()}>
            保存
          </button>
        </div>
      </form>
    </Dialog>
  );
}
