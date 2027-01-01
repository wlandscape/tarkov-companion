import { useState } from 'react';
import { useApp } from '../context';
import { useGoons, useRestocks, useTrouble } from '../data/live';
import { useNow } from '../ui/useNow';

const ago = (minutes: number) =>
  minutes < 60
    ? Math.max(1, Math.round(minutes)) + '分前'
    : minutes < 2880
      ? Math.round(minutes / 60) + '時間前'
      : Math.round(minutes / 1440) + '日前';

/** Maps on which Knight and his two followers were met lately. */
export function Goons() {
  const { mode, catalog, map, openMap } = useApp();
  const { value, failed } = useGoons(mode);
  const now = useNow(60000);
  // The newest report of each map says enough.
  const met = [...new Map([...(value ?? [])].reverse().map((r) => [r.map, r]))]
    .map(([, r]) => r)
    .sort((a, b) => b.timestamp - a.timestamp)
    .flatMap((r) => {
      const at = catalog.maps.find((m) => m.id === r.map);
      return at ? [{ at, minutes: (now - r.timestamp) / 60000 }] : [];
    });
  return (
    <section className="group">
      <h3>Knight・Big Pipe・Birdeyeの目撃情報</h3>
      <p className="note">
        {failed
          ? '目撃情報を取得できませんでした。'
          : !value
            ? '目撃情報を取得しています。'
            : met.length
              ? 'tarkov.devに寄せられた報告です。3人は時間がたつと別のマップへ移ります。'
              : '最近の目撃情報はありません。'}
      </p>
      {met.length > 0 && (
        <ul className="reports">
          {met.map(({ at, minutes }) => (
            <li key={at.id}>
              {at === map ? (
                <b>{at.name}（このマップ）</b>
              ) : (
                <button
                  type="button"
                  className="link"
                  onClick={() => openMap(at.id)}
                >
                  {at.name}
                </button>
              )}
              <span>{ago(minutes)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** When the traders get new goods, for buying what is missing. */
export function Restocks() {
  const { mode, catalog } = useApp();
  const [open, toggle] = useState(false);
  const { value, failed } = useRestocks(mode, open);
  const now = useNow(30000);
  const rows = catalog.traders
    .flatMap((t) => {
      const at = value?.get(t.id);
      return at ? [{ ...t, at, left: Math.ceil((at - now) / 60000) }] : [];
    })
    .sort((a, b) => a.at - b.at);
  return (
    <details
      className="group restocks"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>トレーダーの次の入荷</summary>
      {rows.length ? (
        <ul className="reports">
          {rows.map((t) => (
            <li key={t.id}>
              <b>{t.name}</b>
              <span>
                {new Date(t.at).toLocaleTimeString('ja-JP', {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
                {t.left > 0
                  ? '（あと' +
                    (t.left >= 60 ? Math.floor(t.left / 60) + '時間' : '') +
                    (t.left % 60) +
                    '分）'
                  : '（入荷済み）'}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="note">
          {failed
            ? '入荷時刻を取得できませんでした。'
            : value
              ? '入荷時刻の情報はありません。'
              : '入荷時刻を取得しています。'}
        </p>
      )}
    </details>
  );
}

/** Says when the game itself has a problem, before anybody searches for it. */
export function ServerTrouble() {
  const { value } = useTrouble();
  if (!value?.length) return null;
  return (
    <div className="problem calm" role="status">
      <span className="grow">
        タルコフのサーバーで障害またはメンテナンスが発生しています（
        {value.join('、')}）。
      </span>
      <a
        href="https://status.escapefromtarkov.com/"
        target="_blank"
        rel="noreferrer"
      >
        公式の稼働状況を見る
      </a>
    </div>
  );
}
