interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export const overlap = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** What lies on something or under it, and the thing itself. Its name covers
 *  others as well, so it can have more than one box. */
export function piled(
  ids: string[],
  id: string,
  boxOf: (id: string) => Box,
  boxes = [boxOf(id)],
): string[] {
  const size = (b: Box) => (b.right - b.left) * (b.bottom - b.top);
  return ids.filter((other) => {
    if (other === id) return true;
    const b = boxOf(other);
    return boxes.some((a) => {
      const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left),
        tall = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      return (
        wide > 0 && tall > 0 && wide * tall >= 0.3 * Math.min(size(a), size(b))
      );
    });
  });
}
/**
 * The thing next to a point, as small ones are hard to hit. Each of them has
 * the room up to the middle between it and its neighbours.
 */
export function nearest(
  boxes: [id: string, box: Box][],
  { x, y }: { x: number; y: number },
  reach = 8,
): string | undefined {
  let found: string | undefined,
    least = reach;
  for (const [id, { left, right, top, bottom }] of boxes) {
    // Something hidden has no size.
    if (right <= left) continue;
    const far = Math.hypot(
      Math.max(left - x, 0, x - right),
      Math.max(top - y, 0, y - bottom),
    );
    if (far <= least) [found, least] = [id, far];
  }
  return found;
}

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

export type Side =
  | 'right'
  | 'left'
  | 'down'
  | 'up'
  | 'down-right'
  | 'down-left'
  | 'up-right'
  | 'up-left';
interface Name {
  x: number;
  y: number;
  half: number;
  width: number;
  height?: number;
  firm?: boolean;
}
const around: Side[] = [
  'down',
  'up',
  'down-right',
  'down-left',
  'up-right',
  'up-left',
];
export function nameAt(
  { x, y, half, width, height = 18 }: Name,
  side: Side,
  far = 0,
) {
  const beside = half + 3 + width / 2,
    below = 15 + far + height / 2,
    // The name starts at the edge of its mark and runs away from it.
    along = width / 2 - half;
  const dx = side.endsWith('right') ? 1 : side.endsWith('left') ? -1 : 0,
    dy = side.startsWith('down') ? 1 : side.startsWith('up') ? -1 : 0;
  return boxAt({ x, y, width, height }, dx * (dy ? along : beside), dy * below);
}

const shared = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** Where a name goes: the side, and how many pixels further away. */
export interface Seat {
  side: Side;
  far: number;
}

/**
 * Puts each name on the free side of its mark. The first ones have priority,
 * and a name keeps away from the edges of the view if it can. Firm names are
 * always shown. They take the side where they cover the least: other names
 * count most, then marks, then small (soft) marks. As the best side depends on
 * the others, they get to choose again until nobody gains by moving.
 */
export function layNames(
  names: Name[],
  marks: {
    x: number;
    y: number;
    half: number;
    tall?: number;
    soft?: boolean;
  }[],
  view: Box = {
    left: -Infinity,
    top: -Infinity,
    right: Infinity,
    bottom: Infinity,
  },
  /** Controls on top of the map. */
  covers: Box[] = [],
): (Seat | null)[] {
  const taken: (Box & { soft?: boolean })[] = [
    ...covers,
    ...marks.map(({ x, y, half, tall = half, soft }) => ({
      left: x - half + 1,
      right: x + half - 1,
      top: y - tall + 1,
      bottom: y + tall - 1,
      soft,
    })),
  ];
  const inView = ({ x, y }: Name) =>
    x >= view.left && x <= view.right && y >= view.top && y <= view.bottom;
  const cut = (name: Name, b: Box) =>
    inView(name) &&
    (b.left < view.left ||
      b.right > view.right ||
      b.top < view.top ||
      b.bottom > view.bottom);

  const firm = names.flatMap((name, i) => (name.firm ? [{ name, i }] : []));
  const options = firm.map(({ name }) =>
    [
      ...(['right', 'left', ...around] as Side[]).map((side) => ({
        side,
        far: 0,
      })),
      // In a crowd, a name a little further away is better than a hidden one.
      ...[20, 40, 60].flatMap((far) => around.map((side) => ({ side, far }))),
    ].map(({ side, far }, n) => {
      const box = nameAt(name, side, far);
      // Half a name is no name, so the edge weighs more the more it cuts off.
      const whole = (box.right - box.left) * (box.bottom - box.top);
      let cost =
        n * 12 +
        far * 8 +
        (cut(name, box) ? 9000 + 60 * (whole - shared(view, box)) : 0);
      for (const t of taken) cost += shared(t, box) * (t.soft ? 1 : 12);
      return { side, far, box, cost };
    }),
  );
  const at = firm.map(() => null as (typeof options)[number][number] | null);
  for (let turn = 0; turn < 4; turn++) {
    let moved = false;
    options.forEach((list, k) => {
      let best = list[0]!,
        least = Infinity;
      for (const o of list) {
        let cost = o.cost;
        at.forEach((other, j) => {
          if (other && j !== k) cost += shared(other.box, o.box) * 20;
        });
        if (cost < least) [best, least] = [o, cost];
      }
      moved ||= at[k] !== best;
      at[k] = best;
    });
    if (!moved) break;
  }
  const seats = names.map(() => null as Seat | null);
  firm.forEach(({ i }, k) => {
    const { side, far } = at[k]!;
    seats[i] = { side, far };
    taken.push(at[k]!.box);
  });

  names.forEach((name, i) => {
    if (name.firm) return;
    const free = (['right', 'left'] as Side[])
      .map((side) => ({ side, box: nameAt(name, side) }))
      .filter((o) => !taken.some((t) => overlap(t, o.box)));
    const best = free.find((o) => !cut(name, o.box));
    if (!best) return;
    taken.push(best.box);
    seats[i] = { side: best.side, far: 0 };
  });
  return seats;
}
