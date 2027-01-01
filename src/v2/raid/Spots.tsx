import { useApp } from '../context';
import { Tiles } from '../map/Tiles';
import type { Stash } from '../types';
import type { Kind } from '../data/usePrefs';
import { Names, Pick } from '../ui/parts';
import { stashId, useChoices, type Choice, type Thing } from './things';
import { kinds, useShown } from './useShown';

const Sign = ({ thing }: { thing: Thing }) => (
  <Tiles
    look={thing.look}
    tiles={thing.tiles}
    color={thing.color}
    dashed={thing.dashed}
  />
);

function Name({ choice }: { choice: Choice }) {
  const { show, crewSpots, ownSpots } = useApp();
  return (
    <button
      type="button"
      className="plain grow"
      onClick={() => show(choice.spots, choice.thing!.layers[0], true)}
    >
      {choice.title}
      <Names of={crewSpots.get(choice.id)} own={ownSpots.has(choice.id)} />
      {choice.note && <small>{choice.note}</small>}
    </button>
  );
}

/** Stashes by their number on the map. Dozens of rows would be too long. */
function Numbers({
  list,
  on,
  press,
  does,
}: {
  list: Stash[];
  on: (id: string) => boolean;
  press: (id: string, on: boolean) => void;
  /** What pressing a number does, for people who hear the page. */
  does: string;
}) {
  const { warm } = useApp();
  return (
    <div className="numbers">
      {list.map((s) => {
        const id = stashId(s);
        return (
          <button
            key={id}
            type="button"
            role="checkbox"
            className={s.kind}
            aria-checked={on(id)}
            aria-label={'隠しスタッシュ' + s.n + '（' + s.title + '）' + does}
            onPointerEnter={() => warm(id)}
            onPointerLeave={() => warm('')}
            onClick={() => press(id, !on(id))}
          >
            {s.n}
          </button>
        );
      })}
    </div>
  );
}
const stashesOf = (choices: Choice[]) => choices.flatMap((c) => c.stash ?? []);

/** Places, keys and enemies of the raid, below its tasks. */
export function ChosenSpots() {
  const { putSpots, ownSpots, shownSpots, warm } = useApp();
  const choices = useChoices().filter((c) => shownSpots.has(c.id)),
    things = choices.filter((c) => c.thing),
    stashes = stashesOf(choices);
  if (!choices.length) return null;
  return (
    <section className="group">
      <h3>レイドに追加した地点</h3>
      <ul>
        {things.map((c) => (
          <li
            className="item"
            key={c.id}
            onPointerEnter={() => warm(c.id)}
            onPointerLeave={() => warm('')}
          >
            <Pick
              name={c.title}
              on={ownSpots.has(c.id)}
              change={(on) => {
                if (!on) warm('');
                putSpots([c.id], on);
              }}
            />
            <Sign thing={c.thing!} />
            <Name choice={c} />
          </li>
        ))}
      </ul>
      {stashes.length > 0 && (
        <>
          <h4>隠しスタッシュ</h4>
          <Numbers
            list={stashes}
            on={(id) => ownSpots.has(id)}
            press={(id, on) => {
              if (!on) warm('');
              putSpots([id], on);
            }}
            does="をレイドに追加する"
          />
        </>
      )}
    </section>
  );
}

/** The same in a raid, to tick off. */
export function LiveSpots() {
  const { seen: done, crewSeen, shownSpots, setPrefs } = useApp();
  const choices = useChoices().filter((c) => shownSpots.has(c.id)),
    stashes = stashesOf(choices);
  if (!choices.length) return null;
  const seen = (c: Choice) => done.has(c.id);
  const tick = (id: string, on: boolean) =>
    setPrefs((now) => ({
      seen: [...now.seen.filter((x) => x !== id), ...(on ? [id] : [])],
    }));
  return (
    <section className="group">
      <h3>回る地点</h3>
      <ul>
        {choices
          .filter((c) => c.thing)
          .sort((a, b) => Number(seen(a)) - Number(seen(b)))
          .map((c) => (
            <li className={'item' + (seen(c) ? ' met' : '')} key={c.id}>
              <input
                type="checkbox"
                className="tick"
                aria-label={c.title + 'を確認済みにする'}
                checked={seen(c)}
                // Only the one who ticked it can take that back.
                disabled={crewSeen.has(c.id)}
                onChange={(e) => tick(c.id, e.target.checked)}
              />
              <Sign thing={c.thing!} />
              <Name choice={c} />
            </li>
          ))}
      </ul>
      {stashes.length > 0 && (
        <>
          <h4>隠しスタッシュ</h4>
          <Numbers
            list={stashes}
            on={(id) => done.has(id)}
            press={tick}
            does="を確認済みにする"
          />
        </>
      )}
    </section>
  );
}

/** What to do with the choice in one of the lists, once there is one. */
export function ChoiceTools({ looks }: { looks: (Thing['look'] | 'stash')[] }) {
  const { putSpots, ownSpots, notify } = useApp();
  const shown = useShown();
  const mine = useChoices().filter(
    (c) => ownSpots.has(c.id) && looks.includes(c.thing?.look ?? 'stash'),
  );
  if (!mine.length) return null;
  const here = looks
    .filter((l) => l in kinds)
    .map((l) => l as Kind)
    .filter((kind) => shown.count(kind));
  const ids = mine.map((c) => c.id),
    keys = looks.includes('key');
  return (
    <div className="choice-tools">
      <span className="grow">
        {keys
          ? '持ち物に入れた鍵：' + mine.length + '本'
          : mine.length + '件を追加済み'}
      </span>
      <button
        type="button"
        onClick={() => {
          putSpots(ids, false);
          notify(
            ids.length +
              (keys
                ? '本の鍵を持ち物から外しました。'
                : '件をレイドから外しました。'),
            () => putSpots(ids, true),
          );
        }}
      >
        すべて外す
      </button>
      <label className="inline">
        <input
          type="checkbox"
          checked={here.every((kind) => shown.amount(kind) !== 'all')}
          onChange={(e) => {
            for (const kind of here)
              shown.set(kind, e.target.checked ? 'mine' : 'all');
          }}
        />
        {keys
          ? '持ち物に入れた鍵だけを地図に表示する'
          : '追加したものだけを地図に表示する'}
      </label>
    </div>
  );
}

/** Puts a whole list into the raid. What is in already stays. */
export function AddAll({ ids, name }: { ids: string[]; name: string }) {
  const { ownSpots, putSpots, notify } = useApp();
  const rest = ids.filter((id) => !ownSpots.has(id));
  if (ids.length < 2 || !rest.length) return null;
  return (
    <button
      type="button"
      onClick={() => {
        putSpots(rest, true);
        notify(name + rest.length + 'か所をレイドに追加しました。', () =>
          putSpots(rest, false),
        );
      }}
    >
      すべて追加する
    </button>
  );
}

/** Every stash of the map, to choose from. */
export function StashPicker() {
  const { map, ownSpots, putSpots } = useApp();
  if (!map!.stashes?.length) return null;
  return (
    <section className="group">
      <h3>隠しスタッシュ</h3>
      <p className="note">
        番号は地図と同じです。丸は樽、四角は木箱を表します。
      </p>
      <AddAll ids={map!.stashes.map(stashId)} name="隠しスタッシュ" />
      <Numbers
        list={map!.stashes}
        on={(id) => ownSpots.has(id)}
        press={(id, on) => putSpots([id], on)}
        does="をレイドに追加する"
      />
    </section>
  );
}
