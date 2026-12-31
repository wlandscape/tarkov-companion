import { useState } from 'react';
import type { Pin } from '../../types/raid';
import { useApp } from '../context';
import {
  Departure,
  RaidEnd,
  RaidHead,
  Running,
  useAwake,
} from '../raid/Departure';
import { MapPicker } from '../raid/MapPicker';
import { PackTab, usePack } from '../raid/PackTab';
import { PinForm } from '../raid/PinForm';
import { RouteTab } from '../raid/RouteTab';
import { Stage } from '../raid/Stage';
import { TaskTab } from '../raid/TaskTab';
import { Segmented } from '../ui/parts';

type Tab = 'live' | 'tasks' | 'pack' | 'route';

export function Raid({ hidden }: { hidden: boolean }) {
  const { book, pane, turn, data, map, planned, prefs } = useApp();
  const live = book.start !== null;
  const [picked, choose] = useState<Tab>('tasks'),
    [was, follow] = useState(live),
    [pin, editPin] = useState<Pin | null>(null);
  const { rows, packed } = usePack();
  useAwake(live);
  // The raid opens with its own tab and ends on the list of tasks.
  if (was !== live) {
    follow(live);
    choose(live ? 'live' : 'tasks');
  }
  const tab = !live && picked === 'live' ? 'tasks' : picked;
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
  const tabs: [Tab, string, string | number][] = [
    ['tasks', 'タスク', planned.size || ''],
    ['pack', '持ち物', carry.length ? ready + '/' + carry.length : ''],
    ['route', live ? 'ルート' : 'ルートと地点', ''],
  ];
  if (live) tabs.unshift(['live', '進行', '']);
  return (
    <section
      className={
        'raid pane-' +
        pane +
        (prefs.folded ? ' folded' : '') +
        (live ? ' live' : '')
      }
      hidden={hidden}
    >
      <h1 className="hidden-text">レイドの準備と進行</h1>
      <div className="pane-switch">
        <Segmented
          label="計画と地図の切り替え"
          value={pane}
          options={[
            ['plan', live ? '進行' : '計画'],
            ['map', '地図：' + map.name],
          ]}
          change={turn}
        />
      </div>
      <div className="plan">
        {live ? <RaidHead /> : <MapPicker />}
        <div className="tabs" role="tablist" aria-label="レイドの計画">
          {tabs.map(([key, name, n], i) => (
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
                  e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                if (!step) return;
                const next = tabs[(i + step + tabs.length) % tabs.length]![0];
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
          {tab === 'live' && <Running />}
          {tab === 'tasks' && <TaskTab key={map.id} />}
          {tab === 'pack' && <PackTab />}
          {tab === 'route' && <RouteTab editPin={editPin} />}
        </div>
        {live ? <RaidEnd /> : <Departure />}
      </div>
      <Stage editPin={editPin} />
      {pin && (
        <PinForm key={pin.id} initial={pin} close={() => editPin(null)} />
      )}
    </section>
  );
}
