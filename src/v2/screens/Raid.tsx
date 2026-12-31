import { useState } from 'react';
import type { Pin } from '../../types/raid';
import { useApp } from '../context';
import { Departure, Running } from '../raid/Departure';
import { MapPicker } from '../raid/MapPicker';
import { PackTab, usePack } from '../raid/PackTab';
import { PinForm } from '../raid/PinForm';
import { RouteTab } from '../raid/RouteTab';
import { Stage } from '../raid/Stage';
import { TaskTab } from '../raid/TaskTab';
import { Segmented } from '../ui/parts';

type Tab = 'tasks' | 'pack' | 'route';

export function Raid({ hidden }: { hidden: boolean }) {
  const { book, pane, turn, data, map, letters, prefs } = useApp();
  const [tab, choose] = useState<Tab>('tasks'),
    [pin, editPin] = useState<Pin | null>(null);
  const { rows, packed } = usePack();
  if (!map)
    return (
      <section className="loading" hidden={hidden}>
        {data.error ? (
          <>
            <p role="alert">{data.error}</p>
            <button
              type="button"
              className="primary"
              onClick={() => void data.refresh()}
            >
              もう一度取得する
            </button>
          </>
        ) : (
          <>
            <p role="status">
              {data.phase === 'load'
                ? 'マップとタスクのデータを取得しています。'
                : '保存したデータを読み込んでいます。'}
            </p>
            <progress max={data.total} value={data.done} />
            {data.phase === 'load' && (
              <p className="note">
                約2MBです。次回からは、このブラウザに保存したデータを使います。
              </p>
            )}
          </>
        )}
      </section>
    );
  const carry = rows.filter((r) => r.role === 'key' || r.role === 'tool');
  const ready = carry.filter((r) => packed.has(r.label)).length;
  return (
    <section
      className={'raid pane-' + pane + (prefs.folded ? ' folded' : '')}
      hidden={hidden}
    >
      <h1 className="hidden-text">レイドの準備と進行</h1>
      <div className="pane-switch">
        <Segmented
          label="計画と地図の切り替え"
          value={pane}
          options={[
            ['plan', book.start ? '進行' : '計画'],
            ['map', '地図：' + map.name],
          ]}
          change={turn}
        />
      </div>
      <div className="plan">
        {book.start ? (
          <Running />
        ) : (
          <>
            <MapPicker />
            <div className="tabs" role="tablist" aria-label="レイドの計画">
              {(
                [
                  ['tasks', 'タスク', letters.size || ''],
                  [
                    'pack',
                    '持ち物',
                    carry.length ? ready + '/' + carry.length : '',
                  ],
                  ['route', 'ルートと地点', ''],
                ] as const
              ).map(([key, name, n]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  id={'tab-' + key}
                  aria-selected={tab === key}
                  aria-controls="plan-panel"
                  tabIndex={tab === key ? 0 : -1}
                  onClick={() => choose(key)}
                  onKeyDown={(e) => {
                    const step =
                      e.key === 'ArrowRight'
                        ? 1
                        : e.key === 'ArrowLeft'
                          ? -1
                          : 0;
                    if (!step) return;
                    const all = ['tasks', 'pack', 'route'] as const,
                      next = all[(all.indexOf(key) + step + 3) % 3]!;
                    choose(next);
                    document.getElementById('tab-' + next)?.focus();
                  }}
                >
                  {name}
                  {n !== '' && <span>{n}</span>}
                </button>
              ))}
            </div>
            <div
              className="scroll"
              id="plan-panel"
              role="tabpanel"
              aria-labelledby={'tab-' + tab}
              key={tab}
            >
              {tab === 'tasks' && <TaskTab key={map.id} />}
              {tab === 'pack' && <PackTab />}
              {tab === 'route' && <RouteTab editPin={editPin} />}
            </div>
            <Departure />
          </>
        )}
      </div>
      <Stage editPin={editPin} />
      {pin && (
        <PinForm key={pin.id} initial={pin} close={() => editPin(null)} />
      )}
    </section>
  );
}
