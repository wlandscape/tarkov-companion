import { useApp } from '../context';
import { factory } from '../data/fixes';
import { brightSide, gameTime, type Side } from '../logic/time';
import { useNow } from '../ui/useNow';

/** Time of day in the game for the open map. Factory has no clock, but one
 *  version for the day and one for the night. */
export function useHours(every = 5000) {
  const { book, map, prefs } = useApp();
  const now = useNow(every);
  const fixed = (book.start === null ? map?.id : book.raidMap) === factory,
    live = book.start !== null && book.raidMap === map?.id;
  const side: Side = prefs.side ?? brightSide(book.start ?? now);
  const at = (real: number) =>
    fixed ? (prefs.night ? 2 * 60 : 14 * 60) : gameTime(real, side);
  const end = (live ? book.start! : now) + book.minutes * 60000;
  return {
    fixed,
    live,
    side,
    now: at(now),
    /** When the raid began, which decides about the enemies. */
    begun: at(live ? book.start! : now),
    both: [gameTime(now, 0), gameTime(now, 1)] as const,
    /** Real minutes of the raid that are still to come. */
    left: Math.max(0, (end - now) / 60000),
  };
}
