import { ArrowDownToLine, MapPinned } from 'lucide-react';
import { useApp } from '../context';
import { exitTiles, hues } from '../map/glyphs';
import { Tiles } from '../map/Tiles';
import { sideOf, termsOf, wayNames, type Exit, type Way } from '../types';
import { areaAt, startRule } from '../data/starts';
import { useExit, useShut, useStart } from './choice';
import { useRemove } from './useRemove';
import { useShown } from './useShown';
import { useSteps } from './Steps';

const order = Object.keys(wayNames) as Way[];
/** Exits that are always open come first, then one kind after another. The
 *  ones that may be missing come last. */
const rank = (e: Exit) =>
  (e.faction === 'scav' ? 40 : 0) +
  (e.unsure ? 20 : 0) +
  (e.ways?.length ? 1 + order.indexOf(e.ways[0]!) : 0);
export const sorted = (exits: Exit[]) =>
  [...exits].sort((a, b) => rank(a) - rank(b));

/** The mark of an exit as it looks on the map. */
const ExitMark = ({
  ways,
  scav,
  unsure,
}: {
  ways?: Way[];
  scav?: boolean;
  unsure?: boolean;
}) => (
  <Tiles
    look="exit"
    tiles={exitTiles(ways, scav)}
    color={hues.exitFrame}
    dashed={unsure}
  />
);

/** How to use an exit: the steps in their order, then what else to know. */
export const HowTo = ({ exit }: { exit: Exit }) => (
  <>
    {!!exit.steps?.length && (
      <ol className="steps">
        {exit.steps.map((s) => (
          <li key={s}>{s}。</li>
        ))}
      </ol>
    )}
    {!!exit.needs?.length && <p>{exit.needs.join('。')}。</p>}
  </>
);

/** Marks where the raid began. Exits and routes depend on it. */
export function StartPoint() {
  const { setTool, turn, show } = useApp();
  const start = useStart(),
    remove = useRemove();
  const mark = () => {
    setTool({ kind: 'start' });
    turn('map');
  };
  if (!start)
    return (
      <button type="button" onClick={mark}>
        <ArrowDownToLine />
        湧いた地点を登録する
      </button>
    );
  return (
    <div className="row">
      <button type="button" className="plain grow" onClick={() => show(start)}>
        湧いた地点
        <small>登録済み</small>
      </button>
      <button type="button" onClick={mark}>
        変更する
      </button>
      <button type="button" onClick={remove.start}>
        削除
      </button>
    </div>
  );
}

/** What the marked point says about the exits, and how sure that is. */
function StartNote() {
  const { map } = useApp();
  const start = useStart();
  const rule = startRule(map!.key);
  return (
    <p className="note">
      {rule === 'same'
        ? 'このマップでは、どこに湧いても使える脱出地点は同じです。'
        : rule === 'unknown'
          ? '湧いた地点によって使えない脱出地点があるかどうかは、このマップでは確認できていません。'
          : !start
            ? '湧いた地点によって、使えない脱出地点があります。登録すると、使えない脱出地点を灰色で表示します。'
            : areaAt(map!.key, start)
              ? '灰色の脱出地点は、この湧き地点からは使えません。'
              : 'この湧き地点で使えない脱出地点は、確認できていません。'}
      {rule !== 'same' &&
        'レイドでは、Oキーを2回押すと、使える脱出地点の一覧が表示されます。'}
    </p>
  );
}

const Unsure = () => <span className="unsure-tag">不確定</span>;

/** What the symbols of the exits mean. */
export const ExitLegend = () => (
  <>
    <li>
      <ExitMark />
      条件なしの脱出地点
    </li>
    {order.map((w) => (
      <li key={w}>
        <ExitMark ways={[w]} unsure={w === 'lit'} />
        {wayNames[w]}
      </li>
    ))}
  </>
);

/** The exit can still change in the raid, once the starting point is known. */
export function ExitChoice() {
  const { map, setExit } = useApp();
  const exit = useExit(),
    shut = useShut();
  if (!map) return null;
  const own = new Map<string, Exit>(),
    scav = new Map<string, Exit>();
  for (const e of sorted(map.exits)) {
    const list = e.faction === 'scav' ? scav : own;
    if (!own.has(e.title) && !list.has(e.title)) list.set(e.title, e);
  }
  const options = (list: Exit[]) =>
    list.map((e) => (
      <option key={e.title} value={e.title}>
        {e.title}
        {termsOf(e) && '（' + termsOf(e) + '）'}
      </option>
    ));
  const closed = [...own.values()].filter(shut),
    all = [...own.values()].filter((e) => !shut(e)),
    free = all.filter((e) => !e.ways?.length),
    special = all.filter((e) => e.ways?.length && !e.unsure),
    unsure = all.filter((e) => e.unsure);
  return (
    <label className="grow">
      脱出地点
      <select
        value={exit?.title ?? ''}
        onChange={(e) => setExit(e.target.value, map)}
      >
        <option value="">未定</option>
        {free.length > 0 && (
          <optgroup label="条件なし（いつでも使える）">
            {options(free)}
          </optgroup>
        )}
        {special.length > 0 && (
          <optgroup label="条件あり">{options(special)}</optgroup>
        )}
        {unsure.length > 0 && (
          <optgroup label="不確定（使えないレイドがある）">
            {options(unsure)}
          </optgroup>
        )}
        {scav.size > 0 && (
          <optgroup label="Scav">{options([...scav.values()])}</optgroup>
        )}
        {closed.length > 0 && (
          <optgroup label="この湧き地点では使えない">
            {options(closed)}
          </optgroup>
        )}
      </select>
    </label>
  );
}

/** What the chosen exit takes, below the choice. */
export function ExitNeeds() {
  const exit = useExit(),
    shut = useShut(),
    shown = useShown(),
    { map, lead } = useApp(),
    steps = useSteps();
  if (!exit) return null;
  return (
    <>
      {shut(exit) && (
        <p className="warning" role="status">
          「{exit.title}
          」は、この湧き地点からは使えません。ほかの脱出地点を選んでください。
        </p>
      )}
      <label className="inline">
        <input
          type="checkbox"
          checked={shown.narrow('exit')}
          onChange={(e) => shown.set('exit', e.target.checked ? 'mine' : 'all')}
        />
        選んだ脱出地点だけを地図に表示する
      </label>
      {!!(exit.needs?.length || exit.steps?.length) && (
        <div className="exit-needs">
          <ExitMark
            ways={exit.ways}
            scav={exit.faction === 'scav'}
            unsure={exit.unsure}
          />
          <div>
            {(exit.unsure || termsOf(exit)) && (
              <b>
                {exit.unsure && <Unsure />}
                {termsOf(exit)}
              </b>
            )}
            <HowTo exit={exit} />
            {exit.stops && !steps.length && (
              <button type="button" onClick={() => lead(exit.title, map!)}>
                <MapPinned />
                手順の場所と写真を見る
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function ExitList() {
  const { map, show } = useApp();
  const shut = useShut();
  const list = sorted(map!.exits);
  return (
    <section className="group">
      <h3>脱出地点</h3>
      {list.length > 0 && (
        <>
          <StartNote />
          {startRule(map!.key) === 'areas' && <StartPoint />}
        </>
      )}
      <ul>
        {[...list.filter((e) => !shut(e)), ...list.filter(shut)].map((e, i) => {
          const scav = e.faction === 'scav';
          return (
            <li className={'item' + (shut(e) ? ' shut' : '')} key={i}>
              <ExitMark ways={e.ways} scav={scav} unsure={e.unsure} />
              <button
                type="button"
                className="plain grow"
                onClick={() => show(e, scav ? 'scav' : 'exit', true)}
              >
                {e.title}
                {shut(e) && <b className="terms">この湧き地点では使えない</b>}
                {(e.unsure || termsOf(e)) && (
                  <b className="terms">
                    {e.unsure && <Unsure />}
                    {termsOf(e)}
                  </b>
                )}
                <small>
                  {[sideOf(e), e.floor, e.english && '英語版では' + e.english]
                    .filter(Boolean)
                    .join('、')}
                </small>
                {e.steps?.map((s, n) => (
                  <small key={s}>
                    {n + 1}. {s}。
                  </small>
                ))}
                {!!e.needs?.length && <small>{e.needs.join('。')}。</small>}
              </button>
            </li>
          );
        })}
      </ul>
      {!map!.exits.length && (
        <p className="note">このマップの脱出地点はデータにありません。</p>
      )}
    </section>
  );
}
