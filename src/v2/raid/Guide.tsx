import { useState } from 'react';
import { useApp } from '../context';
import { Tiles } from '../map/Tiles';
import { PhotoSet } from '../pictures/WikiShots';
import { Names, Pick, Segmented } from '../ui/parts';
import { go } from '../ui/route';
import { ExitList } from './Exits';
import { Goons } from './LiveData';
import { AddAll, ChoiceTools, StashPicker } from './Spots';
import { FloorBar, useFollow } from './FloorBar';
import {
  choosable,
  comesAt,
  linesOn,
  soldier,
  thingOn,
  useThings,
  type Thing,
} from './things';
import { useFloor } from './useFloor';

const topics = [
  ['exit', '脱出'],
  ['loot', '漁る場所'],
  ['foe', '敵'],
  ['hazard', '危険・通行'],
] as const;

/** Everything worth knowing about the map, one topic at a time. */
export function Guide() {
  const { view, setView } = useApp();
  const things = useThings();
  const topic = topics.find(([k]) => k === view.topic)?.[0] ?? 'exit';
  const of = (look: Thing['look'], test?: (t: Thing) => boolean) =>
    things.filter(
      (t) => t.look === look && thingOn(t, floor) && (!test || test(t)),
    );
  const { floor } = useFloor();
  const pmc = (t: Thing) => t.title.startsWith(soldier);
  return (
    <>
      <div className="topics">
        <Segmented
          label="マップ情報の種類"
          value={topic}
          options={topics}
          change={(topic) => setView({ topic })}
        />
        <p className="note">
          {topic === 'exit' || topic === 'hazard'
            ? '名前を押すと、地図で場所を確認できます。'
            : 'ボックスを選択すると、レイドに追加できます。名前を押すと、地図で場所を確認できます。'}
        </p>
        {(topic === 'loot' || topic === 'foe') && (
          <FloorBar things={things.filter((t) => t.look === topic)} />
        )}
        {topic === 'loot' && <ChoiceTools looks={['loot', 'stash']} />}
        {topic === 'foe' && <ChoiceTools looks={['foe']} />}
      </div>
      {topic === 'exit' && (
        <>
          <ExitList />
          <Things
            title="インタラクト"
            note="脱出などに使うレバーやスイッチです。"
            list={of('lever')}
          />
        </>
      )}
      {topic === 'loot' && (
        <Things
          title="漁る場所"
          note="数は、円の中にあるコンテナと、素材が落ちている可能性のある場所の数です。"
          list={of('loot')}
          none={
            floor
              ? floor + 'には、まとまって漁れる場所の情報がありません。'
              : 'このマップには、まとまって漁れる場所の情報がありません。'
          }
        />
      )}
      {topic === 'loot' && <StashPicker />}
      {topic === 'foe' && (
        <>
          <Things
            title="確定で湧く敵"
            note="毎回のレイドで必ず出現します。"
            list={of('foe', (t) => t.layers[0] === 'sure' && !pmc(t))}
            none={
              (floor || 'このマップ') + 'に、必ず出現するボスや敵はいません。'
            }
          />
          <Things
            title="確率で湧くボスと敵"
            list={of('foe', (t) => t.layers[0] === 'boss' && !pmc(t))}
          />
          <Goons />
          <Things
            title="AIのPMC"
            note="PvEで、ほかのプレイヤーの代わりに出現します。確定のものだけを地図に表示します。"
            list={of('foe', pmc)}
          />
        </>
      )}
      {topic === 'hazard' && (
        <Things
          title="危険地帯"
          list={of('hazard')}
          none="このマップの危険地帯は、データにありません。"
        />
      )}
      {topic === 'hazard' && (
        <Things
          title="通れない場所"
          note="塞がっている場所と、行き方が限られている場所です。"
          list={of('closed')}
          none="Wikiに、通れない場所の記載はありません。"
        />
      )}
    </>
  );
}

function Things({
  title,
  note,
  list,
  none,
}: {
  title: string;
  note?: string;
  list: Thing[];
  /** Said when the list is empty. Without it, the heading goes as well. */
  none?: string;
}) {
  const { show, ownSpots, crewSpots, putSpots } = useApp();
  const { floor } = useFloor(),
    follow = useFollow();
  if (!list.length && !none) return null;
  return (
    <section className="group">
      <h3>{title}</h3>
      {list.length ? (
        <>
          {note && <p className="note">{note}</p>}
          {list[0]!.look === 'loot' && (
            <AddAll ids={list.map((t) => t.id)} name={title} />
          )}
        </>
      ) : (
        <p className="note">{none}</p>
      )}
      <ul>
        {list.map((t) => {
          const floors =
            t.spots[0]?.place || t.levels
              ? []
              : [...new Set(t.spots.map((s) => s.floor ?? '1F'))];
          const text = (
            <>
              {t.title}
              <Names of={crewSpots.get(t.id)} own={ownSpots.has(t.id)} />
              {(t.look === 'foe' || t.look === 'hazard') && (
                <b className="terms">
                  {t.look === 'foe'
                    ? t.absent
                      ? 'この時刻には出現しません'
                      : t.note?.replace('・候補地点', '')
                    : t.spots.length + 'か所'}
                </b>
              )}
              {t.spots[0]?.place && <small>場所：{t.spots[0].place}</small>}
              {t.absent && <small>{comesAt(t.time!)}</small>}
              {linesOn(t, floor)
                .filter(Boolean)
                .map((l) => (
                  <small key={l}>{l}</small>
                ))}
              {floors.some((f) => f !== '1F') && (
                <small>{floors.join('・')}</small>
              )}
            </>
          );
          return (
            <li
              className={'item' + (t.absent ? ' absent' : '')}
              key={t.id}
              data-warm={t.id}
            >
              {choosable(t) && (
                <Pick
                  name={t.title}
                  on={ownSpots.has(t.id)}
                  change={(on) => {
                    putSpots([t.id], on);
                    if (on) follow(t);
                  }}
                />
              )}
              <Tiles
                look={t.look}
                tiles={t.tiles}
                color={t.color}
                dashed={t.dashed}
              />
              <div className="grow">
                {t.spots.length ? (
                  <button
                    type="button"
                    className="plain"
                    onClick={() => show(t.spots, t.layers[0], true)}
                  >
                    {text}
                  </button>
                ) : (
                  <div className="plain">{text}</div>
                )}
                {/* A single mark opens its card, which has the pictures. */}
                {t.spots.length !== 1 && <Look of={t} />}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The pictures of a thing in the list, for those that open no card. */
function Look({ of: { title, photos } }: { of: Thing }) {
  const [open, toggle] = useState(false);
  if (!photos) return null;
  return (
    <>
      <button
        type="button"
        className="link"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {open ? '写真を閉じる' : '写真を見る'}
      </button>
      {open && <PhotoSet of={photos} name={title} />}
    </>
  );
}

/** Links to the tasks that need something. */
export function NeededBy({ tasks }: { tasks: { id: string; name: string }[] }) {
  return (
    <p>
      必要なタスク：
      {tasks.map((t, i) => (
        <span key={t.id}>
          {i > 0 && '、'}
          <button
            type="button"
            className="link"
            onClick={() => go('tasks/' + t.id)}
          >
            {t.name}
          </button>
        </span>
      ))}
    </p>
  );
}
