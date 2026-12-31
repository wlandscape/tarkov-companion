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

/** Puts each name on the free side of its mark. The first ones have priority. */
export function layNames(
  names: { x: number; y: number; half: number; width: number }[],
  marks: { x: number; y: number; half: number }[],
): ('right' | 'left' | null)[] {
  const taken: Box[] = marks.map(({ x, y, half }) => ({
    left: x - half + 1,
    right: x + half - 1,
    top: y - half + 1,
    bottom: y + half - 1,
  }));
  return names.map(({ x, y, half, width }) => {
    for (const side of ['right', 'left'] as const) {
      const edge = side === 'right' ? x + half + 3 : x - half - 3 - width;
      const box = {
        left: edge,
        right: edge + width,
        top: y - 9,
        bottom: y + 9,
      };
      if (taken.some((t) => overlap(t, box))) continue;
      taken.push(box);
      return side;
    }
    return null;
  });
}
