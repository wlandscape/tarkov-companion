import { useApp } from '../context';
import { clock, useNow } from '../ui/useNow';

/** What the others in the room have settled for this map, where the own exit
 *  and time are chosen. Nothing is taken over without a press. */
export function CrewPlan() {
  const { crew, map, book, change, setPrefs, survey } = useApp();
  const now = useNow(10000);
  if (!map) return null;
  const here = crew.filter((c) => c.online),
    exits = new Map<string, string[]>();
  const own = book.raidMap === map.id ? book.exit : '';
  for (const c of here) {
    const { exit } = c.person;
    if (exit.mapId === map.id && exit.title && exit.title !== own)
      exits.set(exit.title, [...(exits.get(exit.title) ?? []), c.name]);
  }
  const first = here
    .filter((c) => c.person.raid?.mapId === map.id)
    .sort((a, b) => a.person.raid!.start - b.person.raid!.start)[0];
  const raid = book.start === null ? first?.person.raid : undefined;
  const left = raid ? raid.start + raid.minutes * 60000 - now : 0;
  if (!exits.size && left <= 0) return null;
  return (
    <ul className="crew-plan">
      {[...exits].map(([title, names]) => (
        <li key={title} className="row">
          <span className="grow">
            {names.join('、')}の脱出地点：<b>{title}</b>
          </span>
          <button
            type="button"
            onClick={() =>
              change((b) => ({
                ...b,
                exit: title,
                raidMap: map.id,
                minutes: b.raidMap === map.id ? b.minutes : map.minutes,
              }))
            }
          >
            同じにする
          </button>
        </li>
      ))}
      {left > 0 && (
        <li className="row">
          <span className="grow">
            {first!.name}がレイド中：<b>残り{clock(left)}</b>
          </span>
          <button
            type="button"
            title="残り時間を合わせて、レイドを開始します"
            onClick={() => {
              survey();
              setPrefs({ seen: [] });
              change((b) => ({
                ...b,
                start: raid!.start,
                minutes: raid!.minutes,
                raidMap: map.id,
                exit: b.raidMap === map.id ? b.exit : '',
              }));
            }}
          >
            合わせて開始する
          </button>
        </li>
      )}
    </ul>
  );
}
