import type L from 'leaflet';

/** What one notch of a mouse wheel does: the map gets a fifth larger. */
const notch = Math.log2(1.2);

/** How far a turn of the wheel goes, in levels. Each level doubles the map. */
export function turned({
  deltaY,
  deltaMode,
  ctrlKey,
}: Pick<WheelEvent, 'deltaY' | 'deltaMode' | 'ctrlKey'>) {
  const pixels = deltaY * (deltaMode === 1 ? 33 : deltaMode === 2 ? 300 : 1);
  // Pinching on a touchpad arrives as tiny turns with the Ctrl key.
  const levels = (-pixels / 100) * notch * (ctrlKey ? 5 : 1);
  return Math.max(-notch * 2, Math.min(notch * 2, levels)) || 0;
}

/** Leaflet moves like this while two fingers pinch. It is not in its types. */
interface Inner {
  _stop(): void;
  _animatingZoom?: boolean;
  _panAnim?: { _inProgress?: boolean };
  _onZoomTransitionEnd(): void;
  _moveStart(zoomChanged: boolean, noMoveStart: boolean): void;
  _move(center: L.LatLng, zoom: number): void;
  _moveEnd(zoomChanged: boolean): void;
}

export interface View {
  center: L.LatLng;
  zoom: number;
}
/** Whether the map shows this, give or take a pixel. */
export const isAt = (map: L.Map, { center, zoom }: View) =>
  map.getZoom() === zoom &&
  map.project(map.getCenter(), zoom).distanceTo(map.project(center, zoom)) < 2;
/** Whether it is still on the way to where it was sent. */
export function isMoving(map: L.Map) {
  const { _animatingZoom, _panAnim } = map as unknown as Inner;
  return !!(_animatingZoom || _panAnim?._inProgress);
}

/** Zooms without steps: every turn sets a goal, and the map glides there while
 *  the place under the pointer stays where it is. */
export function glider(map: L.Map) {
  const inner = map as unknown as Inner,
    box = map.getContainer();
  let goal = 0,
    frame = 0,
    last = 0,
    hand: L.Point,
    place: L.LatLng;
  const end = () => {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    inner._moveEnd(true);
  };
  const step = (now: number) => {
    const zoom = map.getZoom(),
      rest = goal - zoom,
      // The same speed on every screen, whatever its rate is.
      part = 1 - Math.exp(-Math.min(now - last, 50) / 55),
      done = Math.abs(rest) < 0.004,
      next = done ? goal : zoom + rest * part;
    last = now;
    const middle = map
      .project(place, next)
      .subtract(hand)
      .add(map.getSize().divideBy(2));
    inner._move(map.unproject(middle, next), next);
    if (done) end();
    else frame = requestAnimationFrame(step);
  };
  const by = (levels: number, point = map.getSize().divideBy(2)) => {
    const from = frame ? goal : map.getZoom();
    const to = Math.min(
      map.getMaxZoom(),
      Math.max(map.getMinZoom(), from + levels),
    );
    if (to === from || !map.getSize().x) return;
    if (!frame) {
      inner._stop();
      if (inner._animatingZoom) inner._onZoomTransitionEnd();
    }
    goal = to;
    hand = point;
    place = map.containerPointToLatLng(point);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      map.setZoomAround(place, goal, { animate: false });
      return;
    }
    if (frame) return;
    inner._moveStart(true, false);
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    by(turned(e), map.mouseEventToContainerPoint(e));
  };
  box.addEventListener('wheel', wheel, { passive: false });
  // Whoever takes hold of the map wants it to stay.
  box.addEventListener('pointerdown', end);
  return {
    by,
    /** Before the map is sent somewhere else. */
    end,
    remove() {
      cancelAnimationFrame(frame);
      frame = 0;
      box.removeEventListener('wheel', wheel);
      box.removeEventListener('pointerdown', end);
    },
  };
}
