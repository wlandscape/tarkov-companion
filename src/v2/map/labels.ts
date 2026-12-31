interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const overlap = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * Finds a free place for each label: centered, below, or above its point.
 * Labels that fit nowhere are hidden until the map is zoomed in.
 */
export function layLabels(
  labels: { x: number; y: number; width: number }[],
  obstacles: { x: number; y: number }[],
): (number | null)[] {
  const taken: Box[] = obstacles.map(({ x, y }) => ({
    left: x - 12,
    right: x + 12,
    top: y - 12,
    bottom: y + 12,
  }));
  return labels.map(({ x, y, width }) => {
    for (const shift of [0, 22, -22, 38, -38]) {
      const box = {
        left: x - width / 2 - 3,
        right: x + width / 2 + 3,
        top: y + shift - 9,
        bottom: y + shift + 9,
      };
      if (taken.some((t) => overlap(t, box))) continue;
      taken.push(box);
      return shift;
    }
    return null;
  });
}
