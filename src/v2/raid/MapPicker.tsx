import { ChevronDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { rankMaps } from '../logic/plan';
import { named } from '../logic/team';
import { stateText } from '../logic/unlock';

export function MapPicker() {
  const { map, catalog, verdicts, book, state, openMap, judged } = useApp();
  const { team } = useApp();
  const [open, toggle] = useState(false);
  const maps = useMemo(
    () => (open ? rankMaps(catalog, verdicts, book, state.friends) : []),
    [open, catalog, verdicts, book, state.friends],
  );
  if (!map) return null;
  const plans = (id: string) =>
    named(team).filter((m) => m.plans[id]?.tasks.length);
  const useful = maps.filter(
      (m) => m.active + m.ready + m.friends + plans(m.map.id).length > 0,
    ),
    rest = maps.filter((m) => !useful.includes(m));
  const row = ({ map: m, active, ready, friends }: (typeof maps)[number]) => (
    <li key={m.id}>
      <button
        type="button"
        aria-current={m === map || m.id === map.of}
        onClick={() => {
          openMap(m.id);
          toggle(false);
        }}
      >
        <strong>{m.name}</strong>
        <span className="map-counts">
          {active > 0 && <span className="state-active">受注中 {active}</span>}
          {ready > 0 && (
            <span className="state-ready">
              {stateText[judged ? 'ready' : 'open']} {ready}
            </span>
          )}
          {friends > 0 && <span>仲間 {friends}人</span>}
          {plans(m.id).length > 0 && (
            <span>
              {plans(m.id)
                .map((x) => x.name)
                .join('、')}
              の計画
            </span>
          )}
        </span>
        <small>
          {m.minutes}分{m.players && '・' + m.players + '人'}
        </small>
      </button>
    </li>
  );
  const other = catalog.maps.find((m) => m.of === map.id || m.id === map.of);
  return (
    <div className="picker">
      <button
        type="button"
        className="picker-now"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <strong>{map.name}</strong>
        <small>
          {map.minutes}分
          {map.nightMinutes && '（夜は' + map.nightMinutes + '分）'}
          {map.players && '・' + map.players + '人'}
        </small>
        <span className="picker-change">
          マップを選ぶ
          <ChevronDown />
        </span>
      </button>
      {other && (
        <button
          type="button"
          className="link"
          onClick={() => openMap(other.id)}
        >
          {map.of
            ? '通常の' + other.name + 'に戻す'
            : other.name + 'に切り替える'}
        </button>
      )}
      {open && (
        <div className="picker-list">
          <ul>{useful.map(row)}</ul>
          {rest.length > 0 && (
            <>
              <h2>対象のタスクがないマップ</h2>
              <ul>{rest.map(row)}</ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
