import type { Pin, Route } from '../../types/raid';
import { useApp } from '../context';
import { putRoute } from '../logic/route';

/** Takes things off the map that the player has put there. */
export function useRemove() {
  const { change, prefs, setPrefs, locate, notify, state, book, room } =
    useApp();
  return {
    pin: (pin: Pin) =>
      change(
        (b) => ({ ...b, pins: b.pins.filter((p) => p.id !== pin.id) }),
        '「' + pin.name + '」を削除しました。',
        (b) => ({
          ...b,
          pins: [...b.pins.filter((p) => p.id !== pin.id), pin],
        }),
      ),
    pins: (pins: Pin[]) =>
      change(
        (b) => ({
          ...b,
          pins: b.pins.filter((p) => !pins.some((x) => x.id === p.id)),
        }),
        'ピンを' + pins.length + '個削除しました。',
        (b) => ({
          ...b,
          pins: [
            ...b.pins,
            ...pins.filter((p) => !b.pins.some((x) => x.id === p.id)),
          ],
        }),
      ),
    start: () => {
      const { start } = prefs;
      setPrefs({ start: null });
      notify('湧いた地点を削除しました。', () => setPrefs({ start }));
    },
    fix: () => {
      const { fix } = state;
      void locate(null, false);
      // It comes back for this screen only, never for the others again.
      notify(
        '現在地を削除しました。',
        fix ? () => void locate(fix, false) : undefined,
      );
    },
    signal: (id: string) => room.unsignal(id),
    stop: (route: Route, at: number) =>
      change(
        putRoute({ ...route, points: route.points.filter((_, i) => i !== at) }),
        '「' + route.points[at]!.name + '」をルートから外しました。',
        putRoute(route),
      ),
    /** A place that was added to a task by hand. */
    manual: (at: number) => {
      const place = book.manual.find((m) => m.at === at);
      if (place)
        change(
          (b) => ({ ...b, manual: b.manual.filter((m) => m.at !== at) }),
          '地点を削除しました。',
          (b) =>
            b.manual.some((m) => m.at === at)
              ? b
              : { ...b, manual: [...b.manual, place] },
        );
    },
  };
}
