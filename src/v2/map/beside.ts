export type Side = 'left' | 'right';
/** From where to where a card at either side reaches, on the screen. What is
 *  free beside it goes up to `end`, or begins at `start`. */
export interface Seats {
  left: [from: number, to: number];
  right: [from: number, to: number];
  start: number;
  end: number;
}
/**
 * On which side a card does not hide the mark at `x`, and how far the map has
 * to move to the right if it would on both. The card stays where it is as long
 * as that is no further.
 */
export function wayFor(
  x: number,
  { left, right, start, end }: Seats,
  now: Side,
) {
  const gap = 22,
    by = {
      left: Math.max(0, left[1] + gap - x),
      right: Math.min(0, right[0] - gap - x),
    };
  const fits = {
    left: !by.left || x + by.left <= end,
    right: !by.right || x + by.right >= start,
  };
  const other = now === 'left' ? 'right' : 'left';
  const side =
    fits[other] && (!fits[now] || Math.abs(by[other]) < Math.abs(by[now]))
      ? other
      : now;
  return { side, by: fits[side] ? by[side] : 0 };
}
