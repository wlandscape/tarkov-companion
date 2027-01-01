import type { Pin } from '../../types/raid';
import { useApp } from '../context';

/** Takes things off the map that the player has put there. */
export function useRemove() {
  const { change, prefs, setPrefs, locate, notify } = useApp();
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
    start: () => {
      const { start } = prefs;
      setPrefs({ start: null });
      notify('湧いた地点を削除しました。', () => setPrefs({ start }));
    },
    fix: () => void locate(null, false),
  };
}
