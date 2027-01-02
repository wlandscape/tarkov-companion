import { useEffect, useEffectEvent, useRef } from 'react';
import { useApp } from '../context';

/** Who plays without the timer never says that a raid is over. So what belongs
 *  to that raid alone goes once nobody can still be in it: the place where it
 *  began, and the pins for one raid. */
export function useOver() {
  const { book, catalog, prefs, setPrefs, act, change } = useApp();
  const { start } = prefs,
    map = catalog.maps.find((m) => m.id === start?.mapId);
  const end =
    start?.at && map && book.start === null
      ? start.at +
        60000 *
          Math.max(
            map.minutes,
            map.nightMinutes ?? 0,
            book.raidMap === map.id ? book.minutes : 0,
          )
      : 0;
  // What was brought back by hand stays.
  const gone = useRef(0);
  const clear = useEffectEvent(() => {
    if (gone.current === end) return;
    gone.current = end;
    const pins = book.pins.filter((p) => p.temporary && p.mapId === map!.id);
    act(
      'レイドの時間が過ぎたため、湧いた地点' +
        (pins.length ? 'と一時的なピン' + pins.length + '個' : '') +
        'を削除しました。',
      () => {
        setPrefs({ start: null });
        if (pins.length)
          change((b) => ({
            ...b,
            pins: b.pins.filter((p) => !pins.some((x) => x.id === p.id)),
          }));
      },
    );
  });
  useEffect(() => {
    if (!end) return;
    const timer = window.setTimeout(clear, Math.max(0, end - Date.now()));
    return () => window.clearTimeout(timer);
  }, [end]);
}
