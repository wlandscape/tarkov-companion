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

interface Size {
  x: number;
  y: number;
  width: number;
  height: number;
}
const boxAt = ({ x, y, width, height }: Size, dx = 0, dy = 0): Box => ({
  left: x + dx - width / 2,
  right: x + dx + width / 2,
  top: y + dy - height / 2,
  bottom: y + dy + height / 2,
});

/**
 * Moves marks apart where they would cover each other or a fixed mark. All
 * that fit stay at their true place, so only the others move, and as little as
 * possible. A mark without any room becomes a dot (null).
 */
export function spread(
  marks: Size[],
  fixed: Size[] = [],
): ({ x: number; y: number } | null)[] {
  const taken = fixed.map((m) => boxAt(m));
  const put = (box: Box) =>
    !taken.some((t) => overlap(t, box)) && taken.push(box);
  const stay = marks.map((m) => put(boxAt(m)));
  return marks.map((m, i) => {
    if (stay[i]) return { x: 0, y: 0 };
    const up = m.height + 2,
      side = m.width + 2;
    for (const [dx, dy] of [
      [0, -up],
      [0, up],
      [side, 0],
      [-side, 0],
      [side, -up],
      [-side, -up],
      [side, up],
      [-side, up],
      [0, -2 * up],
      [0, 2 * up],
      [side, -2 * up],
      [-side, -2 * up],
      [side, 2 * up],
      [-side, 2 * up],
    ] as const)
      if (put(boxAt(m, dx, dy))) return { x: dx, y: dy };
    return null;
  });
}

/**
 * Puts each name on the free side of its mark. The first ones have priority.
 * A name that would leave the map at the right edge goes to the left instead.
 */
export function layNames(
  names: { x: number; y: number; half: number; width: number }[],
  marks: { x: number; y: number; half: number; tall?: number }[],
  edgeX = Infinity,
): ('right' | 'left' | null)[] {
  const taken: Box[] = marks.map(({ x, y, half, tall = half }) => ({
    left: x - half + 1,
    right: x + half - 1,
    top: y - tall + 1,
    bottom: y + tall - 1,
  }));
  return names.map(({ x, y, half, width }) => {
    const cut = x < edgeX && x + half + 3 + width > edgeX;
    for (const side of cut
      ? (['left', 'right'] as const)
      : (['right', 'left'] as const)) {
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
