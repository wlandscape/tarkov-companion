import {
  Hand,
  Layers,
  LocateFixed,
  Flag,
  PanelLeftClose,
  PanelLeftOpen,
  Route as RouteIcon,
  Type,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { neutral } from '../../features/map/preferences';
import { project } from '../../features/map/world';
import type { Point } from '../../types/domain';
import { fixSchema, fresh, uid, type Pin } from '../../types/raid';
import { useApp, type Tool } from '../context';
import { layerNames, type LayerName } from '../data/usePrefs';
import { looks } from '../map/glyphs';
import { MapCanvas } from '../map/MapCanvas';
import { progressOf } from '../logic/progress';
import { stop } from '../logic/route';
import { Dialog, Icon, PictureLink, WikiLink } from '../ui/parts';
import { go } from '../ui/route';
import { putRoute } from './RouteTab';
import { StashLook } from './StashLook';
import { useStage, type Info } from './useStage';

const tools = [
  ['pan', '移動', Hand],
  ['pin', 'ピン', Flag],
  ['me', '現在地', LocateFixed],
  ['route', '経由地', RouteIcon],
] as const;

export function Stage({ editPin }: { editPin: (pin: Pin) => void }) {
  const app = useApp();
  const { book, prefs, setPrefs, state, store, change, tool, setTool } = app;
  // A phone has no room for the list, so it opens there only when asked for.
  const [wide] = useState(
    () => !!window.matchMedia?.('(min-width: 1200px)').matches,
  );
  const [card, open] = useState(''),
    [listed, toggle] = useState(wide && prefs.layers),
    [listedInRaid, toggleInRaid] = useState(false),
    [spot, supplement] = useState<(Point & { floor: string }) | null>(null),
    [shown, note] = useState(0);
  const { focus, ask } = app;
  const press = useCallback(
    (id: string, task = '') => {
      const on = id !== card;
      open(on ? id : '');
      ask(on ? task : '');
    },
    [card, ask],
  );
  const stage = useStage(card, press);
  const { map, floor, info, sheet } = stage;
  // In a raid the map needs the room, so the list stays closed until asked for.
  const layers = book.start ? listedInRaid : listed;
  // A place can be on a floor that is not shown, so the floor follows it.
  const visible = !focus?.points.every((p) => !stage.onFloor(p.floor));
  const follow = useEffectEvent(() => {
    if (!visible) setPrefs({ floor: focus?.points[0]?.floor ?? '' });
  });
  useEffect(() => {
    if (focus) follow();
  }, [focus]);
  if (focus?.card && visible && focus.at !== shown) {
    note(focus.at);
    const { x, y } = focus.points[0]!,
      kind = { scav: 'exit', route: 'none', me: 'none' }[focus.card as string];
    // Goals at the same place share a mark, which stands at the first of them.
    const away = (m: Point) => Math.hypot(m.x - x, m.y - y);
    const mark = stage.marks
      .filter(
        (m) => away(m) <= 3 && m.id.startsWith((kind ?? focus.card) + '/'),
      )
      .sort((a, b) => away(a) - away(b))[0];
    if (mark) open(mark.id);
  }
  if (!map) return null;
  const aligning = tool.kind === 'align' && sheet;
  const showLayers = (on: boolean) => {
    if (book.start) return toggleInRaid(on);
    toggle(on);
    if (wide) setPrefs({ layers: on });
  };
  const lost =
    !!focus?.points.length &&
    focus.points.every((p) => !stage.projection.covers(p));
  const mine = state.fix?.mapId === map.id ? state.fix : null;

  function addStop(point: Parameters<typeof stop>[0], name: string) {
    const routes = book.routes.filter((r) => r.mapId === map!.id),
      route = routes.find((r) => r.id === app.routeId) ??
        routes[0] ?? {
          id: uid(),
          name: map!.name + ' 1',
          mapId: map!.id,
          points: [],
          shared: false,
        };
    if (
      change(
        putRoute({
          ...route,
          points: [...route.points, stop(point, map!.id, name)],
        }),
      )
    )
      app.openRoute(route.id);
    return route.points.length + 1;
  }
  function click(p: Point & { floor?: string }) {
    const place = { ...p, mapId: map!.id, floor: floor || p.floor || '1F' };
    if (tool.kind === 'pan') open('');
    if (tool.kind === 'pin') {
      setTool({ kind: 'pan' });
      editPin({
        ...place,
        id: uid(),
        name: 'ピン ' + (book.pins.length + 1),
        color: 'amber',
        icon: 'pin',
        note: '',
        shared: false,
        temporary: false,
      });
    }
    if (tool.kind === 'me') {
      setTool({ kind: 'pan' });
      void store.position({ ...place, at: Date.now() }, state.sharing);
    }
    if (tool.kind === 'route') {
      const routes = book.routes.filter((r) => r.mapId === map!.id),
        now = routes.find((r) => r.id === app.routeId) ?? routes[0];
      addStop(place, '経由地 ' + ((now?.points.length ?? 0) + 1));
    }
    if (tool.kind === 'spot') supplement(place);
  }

  return (
    <div className={'stage' + (stage.image ? ' pictured' : '')}>
      <MapCanvas
        key={map.id}
        map={map}
        projection={stage.projection}
        image={stage.image}
        frame={stage.frame}
        terrain={stage.terrain}
        places={
          !prefs.hidden.includes('place') && (!stage.image || !!stage.frame)
        }
        start={sheet?.start ?? null}
        marks={stage.marks}
        lines={stage.lines}
        areas={stage.areas}
        hot={app.hot || (info?.task?.id ?? '')}
        focus={focus}
        size={prefs.size * (book.start ? 1.2 : 1)}
        aiming={tool.kind !== 'pan'}
        placing={['pin', 'me', 'spot'].includes(tool.kind)}
        brightness={prefs.brightness}
        contrast={prefs.contrast}
        click={click}
        side={layers ? 232 : 0}
        locate={mine ? () => app.show(mine, 'me') : undefined}
      />
      {sheet && focus && !aligning && lost && (
        <div className="outside" role="status">
          選択した地点は、この地図画像の範囲外です。
          <button
            type="button"
            onClick={() =>
              setPrefs((now) => ({ customMaps: [...now.customMaps, map.id] }))
            }
          >
            標準の地図で表示する
          </button>
        </div>
      )}
      <div className="tools">
        <button
          type="button"
          className="fold"
          aria-expanded={!prefs.folded}
          onClick={() => setPrefs({ folded: !prefs.folded })}
        >
          {prefs.folded ? <PanelLeftOpen /> : <PanelLeftClose />}
          {prefs.folded ? '計画を表示する' : '計画を隠す'}
        </button>
        <div className="toolset">
          <select
            aria-label="階"
            value={floor}
            onChange={(e) => setPrefs({ floor: e.target.value })}
          >
            {!(sheet && Object.keys(sheet.sheet.sections ?? {}).length > 1) && (
              <option value="">すべての階</option>
            )}
            {stage.floors.map((f) => {
              const n = stage.perFloor.get(f);
              return (
                <option key={f} value={f}>
                  {f}
                  {n ? '（タスク' + n + '件）' : ''}
                  {stage.unseen(f) ? '（画像なし）' : ''}
                </option>
              );
            })}
            {stage.spare.length > 0 && (
              <optgroup label="ほかの階">
                {stage.spare.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </optgroup>
            )}
          </select>
          <button
            type="button"
            aria-expanded={layers}
            onClick={() => showLayers(!layers)}
          >
            <Layers />
            表示
          </button>
        </div>
      </div>
      {layers && !aligning && (
        <Display
          close={() => showLayers(false)}
          picture={!!stage.image}
          sheet={!!sheet}
          rest={stage.rest}
        />
      )}
      {aligning && <Align floor={floor || '1F'} />}
      {!aligning && (
        <div className="dock">
          {info && (
            <Card
              info={info}
              close={() => open('')}
              editPin={editPin}
              addStop={() => {
                const n = addStop(info.spot, info.spot.title);
                app.notify('ルートの' + n + '番目に追加しました。');
              }}
            />
          )}
          {tool.kind !== 'pan' && <Hint tool={tool} floor={floor} />}
          <div className="toolset" role="group" aria-label="地図の操作">
            {tools.map(([kind, name, Icon]) => (
              <button
                key={kind}
                type="button"
                aria-pressed={tool.kind === kind}
                onClick={() => {
                  open('');
                  setTool({ kind });
                }}
              >
                <Icon />
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
      {spot && tool.task && (
        <SpotForm
          point={spot}
          task={tool.task}
          close={() => {
            supplement(null);
            setTool({ kind: 'pan' });
          }}
        />
      )}
    </div>
  );
}
function Card({
  info,
  close,
  editPin,
  addStop,
}: {
  info: Info;
  close: () => void;
  editPin: (pin: Pin) => void;
  addStop: () => void;
}) {
  const { plan, map, change, put } = useApp();
  const { spot, task, exit, pin, stash } = info;
  const chosen = task && progressOf(plan, task.id).chosen;
  return (
    <section className="card" aria-label="選択した地点">
      <div className="card-head">
        <h3>{spot.title}</h3>
        <button
          type="button"
          className="quiet square"
          aria-label="閉じる"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {info.lines.filter(Boolean).map((l) => (
        <p key={l}>{l}</p>
      ))}
      {stash && <StashLook map={map!.key} stash={stash} />}
      {!stash && (spot.floor || spot.altitude !== undefined) && (
        <p className="note">
          {[
            spot.floor && '階：' + spot.floor,
            spot.altitude !== undefined &&
              '高さ：' + spot.altitude.toFixed(1) + ' m',
          ]
            .filter(Boolean)
            .join('　')}
        </p>
      )}
      {task && <PictureLink task={task} />}
      <div className="row">
        {exit && (
          <button
            type="button"
            className="primary"
            onClick={() => {
              change((b) => ({
                ...b,
                exit: exit.title,
                raidMap: map!.id,
                minutes: b.raidMap === map!.id ? b.minutes : map!.minutes,
              }));
              close();
            }}
          >
            この脱出地点を使う
          </button>
        )}
        {task && !chosen && (
          <button
            type="button"
            className="primary"
            onClick={() => put([task], true)}
          >
            レイドに追加する
          </button>
        )}
        {pin && (
          <button type="button" onClick={() => editPin(pin)}>
            ピンを編集する
          </button>
        )}
        <button type="button" onClick={addStop}>
          ルートに追加する
        </button>
        {task && (
          <button type="button" onClick={() => go('tasks/' + task.id)}>
            タスクの詳細を見る
          </button>
        )}
        {task && <WikiLink task={task} />}
      </div>
    </section>
  );
}

function Hint({ tool, floor }: { tool: Tool; floor: string }) {
  const app = useApp();
  const { state, store, remote, map, setTool, show, index } = app;
  const [typing, type] = useState(false),
    [wrong, fail] = useState(false);
  const { fix, sharing, sending } = state;
  const text = {
    pan: '',
    align: '',
    pin: 'ピンを置く場所を選択してください。',
    me: '現在地を選択してください。',
    route: '経由する場所を順番に選択してください。',
    spot:
      '「' +
      (index.get(tool.task ?? '')?.name ?? '') +
      '」の地点を選択してください。',
  }[tool.kind];
  return (
    <div className="hint">
      <div className="row">
        <span className="grow">{text}</span>
        <button type="button" onClick={() => setTool({ kind: 'pan' })}>
          {tool.kind === 'route' ? '終了する' : 'やめる'}
        </button>
      </div>
      {tool.kind === 'me' && (
        <>
          <div className="row">
            <button
              type="button"
              aria-expanded={typing}
              onClick={() => type(!typing)}
            >
              座標を入力する
            </button>
            {fix && (
              <button
                type="button"
                disabled={sending}
                onClick={() => void store.position(null, false)}
              >
                現在地を削除する
              </button>
            )}
          </div>
          {remote && (
            <label className="inline">
              <input
                type="checkbox"
                disabled={sending}
                checked={sharing}
                onChange={(e) =>
                  void store.position(
                    e.target.checked && fix && !fresh(fix, Date.now())
                      ? null
                      : fix,
                    e.target.checked,
                  )
                }
              />
              現在地を仲間と90秒間共有する
            </label>
          )}
          {state.unconfirmed && (
            <p role="alert">
              共有の停止を確認できません。最大90秒間、仲間に位置が表示される可能性があります。
            </p>
          )}
          {typing && (
            <form
              className="fields"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const optional = (name: string) =>
                  f.get(name) ? Number(f.get(name)) : undefined;
                try {
                  const next = fixSchema.parse({
                    ...project({
                      x: Number(f.get('x')),
                      z: Number(f.get('z')),
                      y: 0,
                    }),
                    altitude: optional('height'),
                    heading: optional('heading'),
                    mapId: map!.id,
                    floor: floor || '1F',
                    at: Date.now(),
                  });
                  fail(false);
                  void store.position(next, sharing);
                  show(next, 'me');
                  setTool({ kind: 'pan' });
                } catch {
                  fail(true);
                }
              }}
            >
              <label>
                X
                <input name="x" type="number" step="any" required />
              </label>
              <label>
                Z
                <input name="z" type="number" step="any" required />
              </label>
              <label>
                高さ
                <input name="height" type="number" step="any" />
              </label>
              <label>
                方角（0〜360）
                <input name="heading" type="number" min={0} max={360} />
              </label>
              <button className="primary" disabled={sending}>
                置く
              </button>
              {wrong && (
                <p role="alert">地図の範囲内の座標を入力してください。</p>
              )}
            </form>
          )}
        </>
      )}
    </div>
  );
}

/** The mark of a layer as it looks on the map. */
function Sign({ layer }: { layer: LayerName }) {
  if (layer === 'place')
    return (
      <span className="layer-sign">
        <Type />
      </span>
    );
  if (layer === 'stash')
    return (
      <span className="layer-sign">
        <i className="mark-stash barrel" />
        <i className="mark-stash crate" />
      </span>
    );
  if (['task', 'active', 'rest', 'route'].includes(layer))
    return (
      <span className="layer-sign">
        <b className={'sign-' + layer}>
          {{ task: 'S1', route: '1' }[layer as string]}
        </b>
      </span>
    );
  const [name, color] = looks[layer as keyof typeof looks];
  return (
    <span className="layer-sign" style={{ color }}>
      <Icon name={name} />
    </span>
  );
}

function Display({
  close,
  picture,
  sheet,
  rest,
}: {
  close: () => void;
  picture: boolean;
  sheet: boolean;
  /** Whether the other tasks are shown right now. */
  rest: boolean;
}) {
  const { prefs, setPrefs, map, setTool, remote } = useApp();
  const names = (Object.keys(layerNames) as LayerName[]).filter(
    (l) => l !== 'friend' || remote,
  );
  const custom = prefs.customMaps.includes(map!.id);
  return (
    <section className="popover layers" aria-label="地図の表示">
      <div className="card-head">
        <h3>地図の表示項目</h3>
        <button
          type="button"
          className="quiet square"
          aria-label="閉じる"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <ul>
        {names.map((l) => (
          <li key={l}>
            <label className="layer">
              <Sign layer={l} />
              <span className="grow">{layerNames[l]}</span>
              <input
                type="checkbox"
                role="switch"
                checked={l === 'rest' ? rest : !prefs.hidden.includes(l)}
                onChange={(e) => {
                  const on = e.target.checked;
                  if (l === 'rest') return setPrefs({ rest: on });
                  setPrefs((now) => ({
                    hidden: on
                      ? now.hidden.filter((x) => x !== l)
                      : [...now.hidden, l],
                  }));
                }}
              />
            </label>
          </li>
        ))}
        <li>
          <label className="layer apart">
            <span className="grow">アイコン名を常に表示</span>
            <input
              type="checkbox"
              role="switch"
              checked={prefs.labels}
              onChange={(e) => setPrefs({ labels: e.target.checked })}
            />
          </label>
        </li>
      </ul>
      <details>
        <summary>アイコンと地図画像の調整</summary>
        <label>
          アイコンの大きさ {prefs.size}%
          <input
            type="range"
            min={70}
            max={170}
            step={5}
            value={prefs.size}
            onChange={(e) => setPrefs({ size: Number(e.target.value) })}
          />
        </label>
        {(sheet || custom) && (
          <label className="inline">
            <input
              type="checkbox"
              checked={!custom}
              onChange={(e) => {
                const on = e.target.checked;
                setPrefs((now) => ({
                  customMaps: [
                    ...now.customMaps.filter((id) => id !== map!.id),
                    ...(on ? [] : [map!.id]),
                  ],
                }));
              }}
            />
            読み込んだ地図画像を使う
          </label>
        )}
        {picture ? (
          <>
            {(['brightness', 'contrast'] as const).map((k) => (
              <label key={k}>
                {k === 'brightness' ? '明るさ' : 'コントラスト'} {prefs[k]}%
                <input
                  type="range"
                  min={40}
                  max={180}
                  value={prefs[k]}
                  onChange={(e) => setPrefs({ [k]: Number(e.target.value) })}
                />
              </label>
            ))}
            {sheet && (
              <button type="button" onClick={() => setTool({ kind: 'align' })}>
                画像の位置を調整する
              </button>
            )}
          </>
        ) : (
          <p className="note">
            このマップには使用できる地図画像がないため、公開データにあるコンテナ、扉、出現地点を点で表示しています。
          </p>
        )}
        <button
          type="button"
          className="link"
          onClick={() => go('settings/maps')}
        >
          地図画像を設定する
        </button>
      </details>
    </section>
  );
}

function Align({ floor }: { floor: string }) {
  const { map, prefs, setPrefs, setTool } = useApp();
  const key = map!.id + '/' + floor,
    now = prefs.adjustments[key] ?? neutral;
  const set = (part: Partial<typeof neutral>) =>
    setPrefs((p) => ({
      adjustments: {
        ...p.adjustments,
        [key]: { ...(p.adjustments[key] ?? neutral), ...part },
      },
    }));
  return (
    <section className="popover" aria-label="画像の位置合わせ">
      <h3>画像の位置合わせ（{floor}）</h3>
      <p className="note">
        脱出地点のアイコンを、画像上の同じ場所までドラッグしてください。細かいずれはスライダーで調整できます。保存済みの座標は変わりません。
      </p>
      {(
        [
          ['x', '左右', -120, 120, 1, ''],
          ['y', '上下', -120, 120, 1, ''],
          ['percent', '倍率', 75, 125, 0.5, '%'],
          ['degrees', '回転', -15, 15, 0.1, '°'],
        ] as const
      ).map(([field, name, min, max, step, unit]) => (
        <label key={field}>
          {name} {now[field]}
          {unit}
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={now[field]}
            onChange={(e) => set({ [field]: Number(e.target.value) })}
          />
        </label>
      ))}
      <div className="row">
        <button type="button" onClick={() => set(neutral)}>
          初期値に戻す
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => setTool({ kind: 'pan' })}
        >
          調整を終了する
        </button>
      </div>
    </section>
  );
}

/** Spots the data does not know are added by hand, always with a source. */
function SpotForm({
  point,
  task,
  close,
}: {
  point: Point & { floor: string };
  task: string;
  close: () => void;
}) {
  const { change, map, index } = useApp();
  return (
    <Dialog title="タスクの地点を追加" close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            at = Date.now();
          if (
            change(
              (b) =>
                b.manual.some((m) => m.at === at)
                  ? b
                  : {
                      ...b,
                      manual: [
                        ...b.manual,
                        {
                          ...point,
                          mapId: map!.id,
                          taskId: task,
                          source: String(f.get('source')).trim(),
                          certainty:
                            f.get('certainty') === '候補' ? '候補' : '確認済',
                          at,
                        },
                      ],
                    },
              '「' + index.get(task)?.name + '」の地点を追加しました。',
              (b) => ({ ...b, manual: b.manual.filter((m) => m.at !== at) }),
            )
          )
            close();
        }}
      >
        <label>
          出典
          <input
            name="source"
            autoFocus
            required
            maxLength={100}
            pattern=".*\S.*"
            placeholder="例：自分で確認、wikiwiki"
          />
        </label>
        <fieldset>
          <legend>確認状況</legend>
          <label className="inline">
            <input
              type="radio"
              name="certainty"
              value="確認済"
              defaultChecked
            />
            確認済み
          </label>
          <label className="inline">
            <input type="radio" name="certainty" value="候補" />
            候補（未確認）
          </label>
        </fieldset>
        <div className="dialog-foot">
          <button className="primary">追加する</button>
        </div>
      </form>
    </Dialog>
  );
}
