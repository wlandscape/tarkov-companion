import type { Pin, Route } from '../../types/raid';
import { useApp } from '../context';
import { putRoute } from '../logic/route';

/** Takes things off the map that the player has put there. */
export function useRemove() {
  const { change, act, prefs, setPrefs, locate, notify, state, room } =
    useApp();
  return {
    pin: (pin: Pin) =>
      act('「' + pin.name + '」を削除しました。', () =>
        change((b) => ({ ...b, pins: b.pins.filter((p) => p.id !== pin.id) })),
      ),
    pins: (pins: Pin[]) =>
      act('ピンを' + pins.length + '個削除しました。', () =>
        change((b) => ({
          ...b,
          pins: b.pins.filter((p) => !pins.some((x) => x.id === p.id)),
        })),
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
      act('「' + route.points[at]!.name + '」をルートから外しました。', () =>
        change(
          putRoute({
            ...route,
            points: route.points.filter((_, i) => i !== at),
          }),
        ),
      ),
    /** A place that was added to a task by hand. */
    manual: (at: number) =>
      act('地点を削除しました。', () =>
        change((b) => ({ ...b, manual: b.manual.filter((m) => m.at !== at) })),
      ),
  };
}
