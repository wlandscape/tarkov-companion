import { calibrate, findSheet } from './atlas';
import {
  layers,
  type Layer,
  type Spot,
  type Fix,
  fresh,
  fixSchema,
} from '../../types/raid';
import type { GameMap, Point } from '../../types/domain';
import { neutral, type usePrefs } from './preferences';
import { shades, symbols, imageKey } from './MapView';
import { paintMap, project } from './world';
import { cache } from '../../repositories/cache';
import { useState } from 'react';
import { Layers, MapPin, SlidersHorizontal, LogOut } from 'lucide-react';

interface Props extends ReturnType<typeof usePrefs> {
  map: GameMap;
  images: Record<string, Blob>;
  fix: Fix | null;
  now: number;
  imageChanged: () => void;
  exits: Spot[];
  align: (exit: Spot | null) => void;
  anchor: Spot | null;
  focus: (p: Point) => void;
  mark: (p: Point) => void;
  position: (f: Fix | null, on: boolean) => Promise<boolean>;
  sharing: boolean;
  sending: boolean;
  room: boolean;
}
export function Controls({
  map,
  images,
  pref,
  change,
  fix,
  now,
  mark,
  position,
  sharing,
  sending,
  room,
  imageChanged,
  exits,
  align,
  anchor,
  focus,
}: Props) {
  const sheet = findSheet(map, images);
  const key = map.id + '/' + pref.floor;
  const correction = pref.adjustments[key] ?? neutral;
  const projection =
    sheet && !pref.customMaps.includes(map.id)
      ? calibrate(sheet, pref.floor, correction)
      : null;
  const references = projection
    ? exits.filter(
        (e) => (!e.floor || e.floor === pref.floor) && projection.covers(e),
      )
    : [];
  function outside(exit: Spot) {
    if (!sheet || !projection) return false;
    const display =
      exit.floor && exit.floor !== pref.floor
        ? calibrate(
            sheet,
            exit.floor,
            pref.adjustments[map.id + '/' + exit.floor],
          )
        : projection;
    return !display.covers(exit);
  }
  function setCorrection(next: typeof correction) {
    align(null);
    change({ adjustments: { ...pref.adjustments, [key]: next } });
  }
  const chooseCustom = (custom: boolean) =>
    change({
      customMaps: [
        ...pref.customMaps.filter((id) => id !== map.id),
        ...(custom ? [map.id] : []),
      ],
    });
  const [hint, msg] = useState('');
  return (
    <div className="stack">
      {!sheet && (
        <small>地図画像は右上の設定からこの端末に読み込めます。</small>
      )}
      {sheet && (
        <>
          <select
            aria-label="地図の背景"
            value={pref.customMaps.includes(map.id) ? 'custom' : 'folder'}
            onChange={(e) => {
              align(null);
              chooseCustom(e.target.value === 'custom');
            }}
          >
            <option value="folder">
              {images[sheet.key] ? '端末の地図' : 'Maps フォルダー'}
            </option>
            <option value="custom">グリッド / 個人画像</option>
          </select>
          <small>
            位置は概算です。
            {sheet.key === 'factory'
              ? 'B1〜3F で図を切替。'
              : sheet.key === 'labs'
                ? 'B1〜2F で図を切替。'
                : '別枠の詳細図は対象外です。'}
          </small>
          {!pref.customMaps.includes(map.id) && (
            <details
              className="calibration"
              onToggle={(e) => {
                if (!e.currentTarget.open && anchor) align(null);
              }}
            >
              <summary>位置の微調整 · {pref.floor}</summary>
              <small>
                脱出地点などを目印に重ね合わせます。補正はこの端末の表示とクリックに反映し、保存済みの座標は維持します。
              </small>
              {references.length > 0 && (
                <div className="stack">
                  <select
                    aria-label="位置合わせの基準点"
                    value={anchor ? references.indexOf(anchor) : ''}
                    onChange={(e) =>
                      align(
                        e.target.value
                          ? (references[Number(e.target.value)] ?? null)
                          : null,
                      )
                    }
                  >
                    <option value="">脱出地点で位置合わせ</option>
                    {references.map((point, i) => (
                      <option key={i} value={i}>
                        {point.title}
                      </option>
                    ))}
                  </select>
                  <small>
                    選んだ地点の印を画像の同じ場所へドラッグすると、左右・上下を補正します。
                  </small>
                </div>
              )}
              {(
                [
                  ['x', '左右', -120, 120, 1, ''],
                  ['y', '上下', -120, 120, 1, ''],
                  ['percent', '倍率', 75, 125, 0.5, '%'],
                  ['degrees', '回転', -15, 15, 0.1, '°'],
                ] as const
              ).map(([field, title, min, max, step, unit]) => (
                <label key={field}>
                  {title}
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={correction[field]}
                    onChange={(e) =>
                      setCorrection({
                        ...correction,
                        [field]: Number(e.target.value),
                      })
                    }
                  />
                  <output>
                    {correction[field]}
                    {unit}
                  </output>
                </label>
              ))}
              <button
                onClick={() => {
                  setCorrection(neutral);
                }}
              >
                この階の補正をリセット
              </button>
            </details>
          )}
          <hr />
        </>
      )}
      <h3>
        <Layers />
        マップレイヤー
      </h3>
      {Object.entries(layers).map(([k, title]) => {
        const l = k as Layer;
        return (
          <label className="layer" key={l}>
            <b style={{ color: shades[l] }}>{symbols[l]}</b>
            {title}
            <input
              type="checkbox"
              checked={!pref.hidden.includes(l)}
              onChange={(e) =>
                change({
                  hidden: e.target.checked
                    ? pref.hidden.filter((a) => a !== l)
                    : [...pref.hidden, l],
                })
              }
            />
          </label>
        );
      })}
      <hr />
      <h3>
        <MapPin />
        手動位置
      </h3>
      <small>
        {fix
          ? (fresh(fix, now) ? '最終指定 ' : '古い位置 ') +
            new Date(fix.at).toLocaleTimeString() +
            ' · ' +
            fix.floor
          : '地図の「現在地」で指定'}
      </small>
      {room && (
        <label>
          <input
            type="checkbox"
            disabled={sending}
            checked={sharing}
            onChange={(e) =>
              void position(
                e.target.checked && fix && !fresh(fix, now) ? null : fix,
                e.target.checked,
              )
            }
          />
          位置を共有（90秒）
        </label>
      )}
      <details>
        <summary>座標を入力</summary>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              x = Number(f.get('x')),
              y = Number(f.get('y'));
            try {
              const p = project({ x, z: y, y: 0 });
              const next = fixSchema.parse({
                ...p,
                altitude: f.get('height') ? Number(f.get('height')) : undefined,
                heading: f.get('direction')
                  ? Number(f.get('direction'))
                  : undefined,
                mapId: map.id,
                floor: pref.floor,
                at: Date.now(),
              });
              if (next.x > map.width || next.y > map.height) throw Error();
              void position(next, sharing);
              mark(next);
              msg('');
            } catch {
              msg('座標が範囲外です。');
            }
          }}
        >
          <div className="row">
            <input name="x" placeholder="X" required type="number" step="any" />
            <input name="y" placeholder="Z" required type="number" step="any" />
          </div>
          <div className="row">
            <input name="height" type="number" step="any" placeholder="高さ" />
            <input
              name="direction"
              type="number"
              placeholder="方角°"
              min="0"
              max="360"
            />
          </div>
          <button disabled={sending}>位置を更新</button>
        </form>
      </details>
      {fix && (
        <button disabled={sending} onClick={() => void position(null, false)}>
          位置を消して共有停止
        </button>
      )}
      <hr />
      <h3>
        <LogOut />
        脱出地点
      </h3>
      {exits.map((e, i) => (
        <button className="text" key={i} onClick={() => focus(e)}>
          {e.floor && e.floor + ' · '}
          {outside(e) ? '画像外 · ' : ''}
          {e.title}
        </button>
      ))}
      {!exits.length && <small>該当なし</small>}
      <hr />
      <h3>
        <SlidersHorizontal />
        表示設定
      </h3>
      <label>
        <input
          type="checkbox"
          checked={pref.labels}
          onChange={(e) => change({ labels: e.target.checked })}
        />
        ラベルを常に表示
      </label>
      {(['brightness', 'contrast', 'scale'] as const).map((key, i) => (
        <label className="slider" key={key}>
          {['明るさ', 'コントラスト', 'マーカー径'][i]}{' '}
          <small>
            {pref[key]}
            {i === 2 ? 'px' : '%'}
          </small>
          <input
            type="range"
            min={i === 2 ? 18 : 40}
            max={i === 2 ? 46 : 180}
            value={pref[key]}
            onChange={(e) => change({ [key]: Number(e.target.value) })}
          />
        </label>
      ))}
      {(!sheet || pref.customMaps.includes(map.id)) && (
        <details>
          <summary>この階の画像を設定</summary>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              try {
                msg('変換中…');
                const blob = await paintMap(f.get('file') as File, {
                  x: Number(f.get('x')),
                  z: Number(f.get('z')),
                  scale: Number(f.get('scale')),
                  degrees: Number(f.get('angle')),
                });
                await cache(imageKey(map, pref.floor), blob);
                chooseCustom(true);
                imageChanged();
                msg('画像を端末に保存しました。');
              } catch {
                msg('変換・保存できませんでした。');
              }
            }}
          >
            <small>
              利用許可のある画像を端末だけに保存します。既存画像は上書きされます。
            </small>
            <input
              required
              name="file"
              type="file"
              accept="image/png,image/webp,image/jpeg"
            />
            {['x', 'z', 'scale', 'angle'].map((key, i) => (
              <label key={key}>
                {['中心 X', '中心 Z', '単位 / px', '時計回り °'][i]}
                <input
                  name={key}
                  type="number"
                  step="any"
                  min={i === 2 ? 0.0001 : undefined}
                  required
                  defaultValue={i === 2 ? 1 : 0}
                />
              </label>
            ))}
            <button>画像を適用</button>
            <button
              type="button"
              onClick={async () => {
                if (confirm('この階の個人画像を消しますか？'))
                  try {
                    await cache(imageKey(map, pref.floor), null);
                    imageChanged();
                    msg('グリッドに戻しました。');
                  } catch {
                    msg('消去失敗');
                  }
              }}
            >
              画像を消去
            </button>
          </form>
        </details>
      )}
      {hint && <small>{hint}</small>}
    </div>
  );
}
