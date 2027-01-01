/**
 * The clock of the game. It runs seven times as fast as the real one, and
 * every player sees the same two times, which are twelve hours apart. Seven
 * times UTC is the first one. Until about the end of 2026 it was three hours
 * ahead of that, which many tools still show. See docs/DATA_SOURCES.md.
 */
const speed = 7;
/** Minutes of a day. */
const day = 1440;
export type Side = 0 | 1;

/** Minutes since midnight in the game at a real time. */
export const gameTime = (real: number, side: Side) =>
  ((real / 60000) * speed + side * 720) % day;
/** How long a span of the game takes in real minutes. */
export const realMinutes = (game: number) => game / speed;

export const timeText = (minutes: number) =>
  Math.floor(minutes / 60) +
  ':' +
  String(Math.floor(minutes % 60)).padStart(2, '0');

/** Of the two times, the one with more daylight ahead. */
export const brightSide = (real: number): Side => {
  const first = gameTime(real, 0);
  return first >= 300 && first < 1020 ? 0 : 1;
};
/** Roughly when it is dark outside. The wiki gives these hours for the enemies
 *  that only come at night. */
export const night: [number, number] = [22 * 60, 7 * 60];
export const isDark = (minutes: number) => within(minutes, night);

/** Reads the hours that the data layer writes, such as "22:00〜7:00". */
export function hoursOf(text: string): [number, number] | undefined {
  if (text === '夜のみ') return night;
  if (text === '昼のみ') return [night[1], night[0]];
  const found = /^(\d+):00〜(\d+):00$/.exec(text);
  return found ? [Number(found[1]) * 60, Number(found[2]) * 60] : undefined;
}
const within = (now: number, [from, until]: [number, number]) =>
  (now - from + day) % day < (until - from + day) % day;
/** Unknown hours never rule anything out. */
export function isOpen(now: number, text: string) {
  const hours = hoursOf(text);
  return !hours || within(now, hours);
}
/** Real minutes until the hours begin, 0 while they last. */
export function opensIn(now: number, text: string) {
  const hours = hoursOf(text);
  return !hours || within(now, hours)
    ? 0
    : realMinutes((hours[0] - now + day) % day);
}
