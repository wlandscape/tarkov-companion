import { useState } from 'react';
import { markerColorOptions, markerColors } from '../../types/domain';
import { floors, icons, type Pin } from '../../types/raid';
import { useApp } from '../context';
import { Dialog, Icon } from '../ui/parts';
import { putPin } from './RouteTab';

const iconNames = { pin: '地点', flag: '目標', alert: '危険', supply: '物資' };

export function PinForm({
  initial,
  close,
}: {
  initial: Pin;
  close: () => void;
}) {
  const { change, book, together } = useApp();
  const [pin, set] = useState(initial);
  const edit = (part: Partial<Pin>) => set({ ...pin, ...part });
  const existing = book.pins.some((p) => p.id === pin.id);
  return (
    <Dialog title={existing ? 'ピンを編集' : '新しいピン'} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (change(putPin({ ...pin, name: pin.name.trim() }))) close();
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
              checked={pin.shared}
              onChange={(e) => edit({ shared: e.target.checked })}
            />
            仲間と共有する
          </label>
        )}
        <div className="dialog-foot">
          {existing && (
            <button
              type="button"
              className="danger"
              onClick={() => {
                change(
                  (b) => ({
                    ...b,
                    pins: b.pins.filter((p) => p.id !== pin.id),
                  }),
                  '「' + initial.name + '」を削除しました。',
                  putPin(initial),
                );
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
