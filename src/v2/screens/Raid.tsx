import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Pin } from '../../types/raid';
import { useApp } from '../context';
import {
  Departure,
  RaidEnd,
  RaidHead,
  Running,
  useAwake,
} from '../raid/Departure';
import { Guide } from '../raid/Guide';
import { KeyTab } from '../raid/KeyTab';
import { Lesson } from '../raid/Lesson';
import { MapPicker } from '../raid/MapPicker';
import { Needs } from '../raid/Needs';
import { PackTab, usePack } from '../raid/PackTab';
import { PinForm } from '../raid/PinForm';
import { RouteTab } from '../raid/RouteTab';
import { useOver } from '../raid/useOver';
import { Stage } from '../raid/Stage';
import { TaskTab } from '../raid/TaskTab';
import { PersonFilter, Segmented } from '../ui/parts';

const names = {
  live: '進行',
  tasks: 'タスク',
  pack: '持ち物',
  keys: '鍵',
  guide: 'マップ情報',
  route: 'ピン',
} as const;
type Tab = keyof typeof names;

/** What lies above the plan and the map. Messages on the map begin below. */
function Bands({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement,
      size = new ResizeObserver(([e]) =>
        root.style.setProperty(
          '--kit',
          (e!.target as HTMLElement).offsetHeight + 'px',
        ),
      );
    size.observe(box.current!);
    return () => {
      size.disconnect();
      root.style.removeProperty('--kit');
    };
  }, []);
  return (
    <div className="bands" ref={box}>
      {children}
    </div>
  );
}

export function Raid({ hidden }: { hidden: boolean }) {
  const { book, pane, turn, data, map, planned, prefs, spots } = useApp();
  const { view, setView, setPrefs, ownKeys } = useApp();
  const live = book.start !== null;
  const [picked, choose] = useState<Tab>(
      Object.keys(names).find((k): k is Tab => k === view.tab) ??
        (live ? 'live' : 'tasks'),
    ),
    [was, follow] = useState(live),
    [pin, editPin] = useState<Pin | null>(null);
  const { carry, missing } = usePack();
  useAwake(live);
  useOver();
  // The raid opens with its own tab and ends on the list of tasks.
  if (was !== live) {
    follow(live);
    choose(live ? 'live' : 'tasks');
  }
  const tab = !live && picked === 'live' ? 'tasks' : picked;
  // The next visit opens the same tab.
  const keep = useEffectEvent(() => {
    if (view.tab !== tab) setView({ tab });
  });
  useEffect(() => keep(), [tab]);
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
  const isKey = (id: string) => id.startsWith('key/');
  const tabs: [Tab, string | number][] = [
    ['tasks', planned.size || ''],
    ['pack', carry ? carry - missing + '/' + carry : ''],
    [
      'keys',
      new Set(map.locks.map((l) => l.key).filter((k) => ownKeys.has(k))).size ||
        '',
    ],
    ['guide', [...spots].filter((id) => !isKey(id)).length || ''],
    ['route', ''],
  ];
  if (live) tabs.unshift(['live', '']);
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
      <Bands>
        {/* A raid needs the room, and whoever is in one. */}
        {!live && (
          <Lesson
            list={() => {
              setPrefs({ folded: false });
              turn('plan');
              choose('tasks');
              // Above it, there is the search and what to fill in first.
              requestAnimationFrame(() =>
                document
                  .querySelector('#plan-panel .pick')
                  ?.scrollIntoView?.({ block: 'center' }),
              );
            }}
          />
        )}
        <Needs />
      </Bands>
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
        <PersonFilter />
        <div className="tabs" role="tablist" aria-label="レイドの計画">
          {tabs.map(([key, n], i) => (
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
              {names[key]}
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
          <h2 className="hidden-text">{names[tab]}</h2>
          {tab === 'live' && <Running />}
          {tab === 'tasks' && <TaskTab key={map.id} />}
          {tab === 'pack' && <PackTab />}
          {tab === 'keys' && <KeyTab />}
          {tab === 'guide' && <Guide key={map.id} />}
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
