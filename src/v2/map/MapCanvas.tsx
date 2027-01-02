import L from 'leaflet';
import { Crosshair, Expand, Minus, Plus } from 'lucide-react';
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { Point } from '../../types/domain';
import { world } from '../../features/map/world';
import type { MapInfo } from '../types';
import { glyph, type Glyph, type Tile } from './glyphs';
import type { Frame, Turned } from './drawings';
import { boardOf, type Layout, type Panel, type Placed } from './panels';
import { frameOf, type Projection } from './projection';
import { glider, isAt, isMoving, type View } from './glide';
import { wayFor, type Seats, type Side } from './beside';
import {
  layLabels,
  layNames,
  nameAt,
  nearest,
  overlap,
  piled,
  spread,
} from './labels';
import { drawTerrain, type Gap } from './terrain';

export interface Mark extends Placed {
  id: string;
  /** Marks of the same task share a group and light up together. */
  group?: string;
  look:
    | 'task'
    | 'active'
    | 'rest'
    | 'exit'
    | 'transit'
    | 'lever'
    | 'key'
    | 'foe'
    | 'hazard'
    | 'closed'
    | 'loot'
    | 'landmark'
    | 'gate'
    | 'piece'
    | 'pin'
    | 'me'
    | 'friend'
    | 'signal'
    | 'stash'
    | 'stop';
  /** Kind of stash: round for a barrel, square for a crate. */
  shape?: string;
  glyph?: Glyph;
  /** Coloured squares with a symbol each, in one frame of the mark's colour. */
  tiles?: Tile[];
  text?: string;
  title: string;
  /** Shown instead of the title where the mark is named. */
  name?: string;
  /** Second line below the name. */
  note?: string;
  /** Shows the title beside the mark at all times. */
  named?: boolean;
  /** The name is there even where it covers something else. */
  firm?: boolean;
  /** Shown beside the mark instead of the title, wherever there is room. */
  tag?: string;
  color?: string;
  /** Outline that tells this task from the others in the raid. */
  ring?: string;
  selected?: boolean;
  /** Part of the raid. There can be many, so they keep their size. */
  chosen?: boolean;
  dashed?: boolean;
  dim?: boolean;
  /** Others cover it where there is too little room. */
  behind?: boolean;
  /** An exit that is not open from where the raid began. */
  shut?: boolean;
  heading?: number;
  /** Floor of a place that is not at ground level, as it is written down. */
  level?: string;
  /** Floor in the data. Undefined when it is not known. */
  floor?: string;
  /** Writes the floor on the mark. */
  badge?: boolean;
  /** Letters and colors of the people who want to go there. */
  people?: { text: string; color: string }[];
  pick?: () => void;
  /** Its place among the steps to an exit, which are announced in this order. */
  turn?: number;
  /** Places that a message about it names, which must not hide them. */
  along?: Placed[];
  /** The floor is there when the place tells it. */
  move?: (p: Point & { floor?: string }) => void;
}
export interface Line {
  points: Placed[];
  color: string;
  dashed?: boolean;
  /** Leads from one floor to another. */
  faint?: boolean;
}
export interface Area {
  points: Point[];
  panel?: string;
  color: string;
  dashed?: boolean;
  /** How strongly the area is filled, and whether it has an edge. */
  fill?: number;
  bare?: boolean;
}
/** One floor that is drawn beside the others, with what is written on it. */
export interface Sheet {
  panel: Panel;
  /** Address of the drawing, once it is there. */
  url?: string;
  /** Names and numbers, on the plane of the map. Sizes are in metres. */
  rooms: {
    text: string;
    x: number;
    y: number;
    size: number;
    /** Needs a key, or cannot be entered at all. */
    door?: 'locked' | 'shut';
  }[];
}
/** The name of a floor above its drawing. */
export interface Title {
  text: string;
  /** What is there to loot, or what the colours of the numbers mean. */
  note?: string;
  at: Point;
  /** What pressing it does, and how that is called. */
  action?: string;
  press?: () => void;
  look?: 'name' | 'above' | 'floor' | 'close';
}
/** A building with a button beside it that shows all of its floors. */
export interface Place {
  id: string;
  name: string;
  frame: Frame;
  side: 'top' | 'right' | 'bottom' | 'left';
  open: boolean;
  press: () => void;
}
interface Props {
  map: MapInfo;
  projection: Projection;
  image: Blob | string | null;
  /** Place of a bundled drawing. Other pictures cover the whole projection. */
  frame: Frame | null;
  /** Where the picture lies, and how far it is turned to fit. */
  picture: Turned;
  /** Dots are drawn when there is no picture. */
  terrain: boolean;
  /** What the drawing leaves out is filled with the same dots. */
  gaps?: Gap[];
  /** Names written on the map. */
  places: (Placed & { name: string })[];
  /** Floors that are drawn beside the map. */
  layout: Layout | null;
  sheets: Sheet[];
  titles: Title[];
  buildings: Place[];
  /** Finds the panel for a place that is brought into view. */
  seat: (p: Point & { floor?: string }) => Placed;
  start: { cx: number; cy: number; half: number } | null;
  marks: Mark[];
  /** What people have put here by hand. Each of them is announced once. */
  put: ReadonlyMap<string, string>;
  /** When the message about the start came up, and 0 without one. */
  clear: number;
  /** When the steps to an exit came up, and 0 without them. */
  steps: number;
  lines: Line[];
  areas: Area[];
  hot: string;
  /** The mark whose card is open. */
  card: string;
  /** Is told which marks lie on each other where that one is. */
  pile: (ids: string[]) => void;
  /** The two places for the card, if there is room for a mark beside them. */
  seats: () => Seats | null;
  /** Is told on which side the card does not hide its mark. */
  sit: (side: Side | '') => void;
  focus: {
    points: (Point & { floor?: string })[];
    at: number;
    /** A card opens there. */
    card?: string;
  } | null;
  /** Size of the marks in percent. */
  size: number;
  aiming: boolean;
  /** Pressing a mark puts the new thing there instead of opening the mark. A
   *  stop takes its name as well. Any other point goes exactly where it is
   *  put, so the names of the marks are not in its way. */
  placing: 'stop' | 'point' | '';
  brightness: number;
  contrast: number;
  /** The floor and the name are known when the press was on a mark. */
  click: (p: Point & { floor?: string; title?: string }) => void;
  /** Room to keep free beside the map for the open list of layers. */
  side: number;
  /** Goes back to the own position, if there is one on this map. */
  locate?: () => void;
}

/** What a press of + does: the map gets a third larger. */
const larger = Math.log2(4 / 3);
const at = (p: Point): [number, number] => [-p.y, p.x];
const order = {
  me: 900,
  task: 600,
  active: 550,
  rest: -100,
  stash: -200,
  friend: 700,
  stop: 400,
  pin: 300,
  exit: 250,
  transit: 45,
  lever: 40,
  foe: 30,
  key: 20,
  hazard: -50,
  loot: -60,
  landmark: -80,
  gate: 60,
  piece: 65,
};

const ns = 'http://www.w3.org/2000/svg';
/** An empty picture of a part of the plane. */
function cutout({ left, top, right, bottom }: Frame) {
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute(
    'viewBox',
    [left, top, right - left, bottom - top].join(' '),
  );
  svg.setAttribute('preserveAspectRatio', 'none');
  return svg;
}
/** A part of a drawing that may have to be turned. */
function piece(
  url: string,
  { x, y, width, height, angle }: Turned,
  part: Frame,
  failed?: () => void,
) {
  const svg = cutout(part),
    picture = document.createElementNS(ns, 'image');
  picture.setAttribute('href', url);
  picture.setAttribute('width', String(width));
  picture.setAttribute('height', String(height));
  picture.setAttribute('preserveAspectRatio', 'none');
  picture.setAttribute(
    'transform',
    `translate(${x} ${y}) rotate(${angle}) translate(${-width / 2} ${-height / 2})`,
  );
  if (failed) picture.addEventListener('error', failed);
  svg.append(picture);
  return svg;
}
/** The names and numbers of rooms. They keep upright when the map is turned. */
function roomNames({ panel, rooms }: Sheet) {
  const svg = cutout(panel.from);
  // A name at the edge is written to its end.
  svg.style.overflow = 'visible';
  for (const { text, x, y, size, door = '' } of rooms) {
    const name = document.createElementNS(ns, 'text');
    name.setAttribute('class', 'room ' + door);
    name.setAttribute('x', String(x));
    name.setAttribute('y', String(y));
    name.setAttribute('font-size', String(size));
    name.setAttribute('stroke-width', String(size * 0.22));
    name.textContent = text;
    svg.append(name);
  }
  return svg;
}
const boundsOf = ({
  left,
  top,
  right,
  bottom,
}: Frame): L.LatLngBoundsLiteral => [
  [-bottom, left],
  [-top, right],
];
/** Leaflet only reports presses of the mouse. */
const onEnter = (el: HTMLElement, press: () => void) =>
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    press();
  });
/** Something to read or to press that keeps its size when the map is zoomed. */
function tag(
  to: L.LayerGroup,
  p: Point,
  html: HTMLElement,
  className: string,
  press?: () => void,
) {
  const marker = L.marker(at(p), {
    icon: L.divIcon({ html, className, iconSize: [0, 0] }),
    pane: 'tags',
    interactive: !!press,
    keyboard: !!press,
  });
  marker.addTo(to);
  const el = marker.getElement()!;
  if (press) {
    marker.on('click', press);
    onEnter(el, press);
  }
  return el;
}

/** Marks that show the code of a task are kept readable at any scale. */
const coded = (mark: Mark) =>
  ['task', 'active', 'gate', 'piece'].includes(mark.look);

/** A line from the true place to a mark that had to move, below all marks. */
function lead(place: [number, number], to: Point, color = '') {
  const el = document.createElement('span');
  el.className = 'mark-lead';
  if (color) el.style.setProperty('--mark', color);
  el.style.width = Math.hypot(to.x, to.y) + 'px';
  el.style.rotate = Math.atan2(to.y, to.x) + 'rad';
  return L.marker(place, {
    icon: L.divIcon({ html: el, className: '', iconSize: [0, 0] }),
    pane: 'leads',
    interactive: false,
    keyboard: false,
  });
}

/** In milliseconds. */
const lasting = 2600;
/** Rings that close in on a place and then spread from it. They catch the eye
 *  from anywhere on the map, and are gone after a moment. */
function announce(
  to: L.Map,
  place: L.LatLngExpression,
  mark: Mark,
  after: number,
  /** From the edge of the view to a place beyond it, in degrees. */
  way?: number,
) {
  const el = document.createElement('span');
  el.className = 'wave';
  el.dataset.look = mark.look;
  if (mark.color) el.style.setProperty('--mark', mark.color);
  el.style.setProperty('--after', after + 'ms');
  if (way === undefined)
    for (let i = 0; i < (mark.look === 'signal' ? 5 : 4); i++)
      el.append(document.createElement('i'));
  else {
    el.classList.add('beyond');
    el.style.setProperty('--way', way + 'deg');
    const name = document.createElement('b');
    name.textContent = mark.title;
    el.append(document.createElement('i'), name);
  }
  const wave = L.marker(place, {
    icon: L.divIcon({ html: el, className: '', iconSize: [0, 0] }),
    pane: 'waves',
    interactive: false,
    keyboard: false,
  }).addTo(to);
  window.setTimeout(() => wave.remove(), after + lasting);
}

function face(mark: Mark) {
  const el = document.createElement('span');
  el.className =
    'mark mark-' +
    mark.look +
    (mark.shape ? ' ' + mark.shape : '') +
    (mark.selected ? ' selected' : '') +
    (mark.chosen ? ' chosen' : '') +
    (mark.dashed ? ' dashed' : '') +
    (mark.dim ? ' dim' : '') +
    (mark.shut ? ' shut' : '');
  if (mark.color) el.style.setProperty('--mark', mark.color);
  if (mark.ring) el.style.setProperty('--ring', mark.ring);
  if (mark.tiles) {
    el.classList.add('tiles');
    for (const tile of mark.tiles) {
      const cell = document.createElement('i');
      cell.className =
        'tile' + (tile.dark ? ' dark' : '') + (tile.text ? ' written' : '');
      cell.style.setProperty('--tile', tile.color);
      cell.append(tile.text ?? glyph(tile.glyph));
      el.append(cell);
    }
  } else if (mark.glyph) {
    const icon = glyph(mark.glyph);
    if (mark.heading !== undefined)
      icon.style.transform = 'rotate(' + mark.heading + 'deg)';
    el.append(icon);
  } else el.append(mark.text ?? '');
  // The name of an exit is always there and has room for the floor.
  const inName = mark.look === 'exit' && mark.named;
  if (mark.level && mark.badge && !inName) {
    // Beside the code of a task there is room, other marks carry a corner.
    const level = document.createElement(coded(mark) ? 'i' : 'small');
    level.textContent = mark.level;
    el.append(level);
  }
  if (mark.people?.length) {
    const people = document.createElement('small');
    people.className = 'mark-people';
    for (const { text, color } of mark.people) {
      const one = document.createElement('b');
      one.textContent = text;
      one.style.backgroundColor = color;
      people.append(one);
    }
    el.append(people);
  }
  if (mark.named || mark.tag) {
    const name = document.createElement('span');
    name.className = mark.tag ? 'mark-name tag' : 'mark-name';
    name.textContent = mark.tag ?? mark.name ?? mark.title;
    if (mark.level && mark.badge && inName) {
      const level = document.createElement('i');
      level.textContent = mark.level;
      name.append(level);
    }
    if (mark.note) {
      const note = document.createElement('small');
      note.textContent = mark.note;
      if (mark.tiles) note.style.setProperty('color', mark.tiles[0]!.color);
      name.append(note);
    }
    el.append(name);
  }
  return el;
}

/** Seen from afar, the titles of a figure are larger than the room they have.
 *  Its name then goes above the frame, what is added to a title is left out,
 *  and of two that still meet one waits. */
function tidyTitles(container: HTMLElement) {
  const box = (e: Element) => e.firstElementChild!.getBoundingClientRect();
  const all = [...container.querySelectorAll<HTMLElement>('.sheet-title')];
  for (const e of all) e.classList.remove('lifted', 'short', 'covered');
  const isHead = (e: Element) => e.matches('.name, .close'),
    // The button that closes the figure is never the one that waits.
    heads = all.filter(isHead).reverse(),
    rest = all.filter((e) => !isHead(e));
  if (heads.some((h) => rest.some((e) => overlap(box(h), box(e)))))
    for (const h of heads) h.classList.add('lifted');
  const edge = container.querySelector('.figure')?.getBoundingClientRect(),
    kept: DOMRect[] = [];
  for (const e of [...heads, ...rest]) {
    const meets = () => kept.some((k) => overlap(k, box(e)));
    if (meets() || (edge && box(e).right > edge.right))
      e.classList.add('short');
    if (meets()) e.classList.add('covered');
    else kept.push(box(e));
  }
}
const label = (mark: Mark) =>
  mark.title + (mark.level ? '（' + mark.level + '）' : '');
const signature = ({ pick, move, along, ...rest }: Mark) =>
  JSON.stringify([rest, !!pick, !!move, along?.length]);

export function MapCanvas({
  map,
  projection,
  image,
  frame,
  picture,
  terrain,
  gaps,
  places,
  layout,
  sheets,
  titles,
  buildings,
  seat,
  start,
  marks,
  put,
  clear,
  steps,
  lines,
  areas,
  hot,
  card,
  pile,
  seats,
  sit,
  focus,
  size,
  aiming,
  placing,
  brightness,
  contrast,
  click,
  side,
  locate,
}: Props) {
  const box = useRef<HTMLDivElement>(null),
    leaflet = useRef<L.Map | null>(null),
    drawn = useRef(new Map<string, { sign: string; marker: L.Marker }>()),
    latest = useRef(new Map<string, Mark>()),
    pending = useRef<Point[] | null>(null),
    base = useRef(0),
    fitted = useRef(false),
    /** Where the map was before it made way for a card, and where it is going. */
    aside = useRef<L.LatLng | null>(null),
    flight = useRef<View | null>(null),
    /** The side of the card, and the last place that was looked up. */
    sat = useRef<Side>('right'),
    visited = useRef(0),
    /** The button on the map that had the keyboard. */
    returned = useRef(''),
    /** What was in view before the floors of a building were opened. */
    glide = useRef<ReturnType<typeof glider>>(null),
    before = useRef<(View & { fitted: boolean }) | null>(null);
  const [cursor, point] = useState(''),
    [scale, measure] = useState({ width: 0, meters: 100 }),
    [broken, fail] = useState<Blob | string | null>(null);

  const board = useMemo(
    () => boardOf(projection, layout),
    [projection, layout],
  );
  /** The floors that lie beside the map. */
  const figure = layout && !layout.ground ? layout : null;

  // Only the positions matter here, so other changes keep the labels still.
  const spots = marks.map((m) =>
    [Math.round(m.x), Math.round(m.y), m.panel ?? ''].join(),
  );
  const spotKey = spots.join(' ');
  const obstacles = useMemo(
    () =>
      spotKey.split(' ').flatMap((s) => {
        const [x, y, panel] = s.split(',');
        return x && y ? [{ x: Number(x), y: Number(y), panel }] : [];
      }),
    [spotKey],
  );

  // The drawing of a tilted file tells where the map is, as its corners are
  // empty.
  const tilted = !!frame && picture.angle % 90 !== 0;
  /** Leaves room for the tools around the map and the names beside marks. */
  const margins = () => {
    const width = leaflet.current!.getSize().x,
      narrow = width < 600,
      // Nothing of the map must be under the tools, which take two lines when
      // there is little room.
      top = width < 950 ? 112 : 84;
    // The steps to an exit lie above the tools at the bottom.
    const below = box.current!.parentElement!.querySelector('.stops'),
      more = below ? below.getBoundingClientRect().height + 24 : 0;
    return {
      paddingTopLeft: (narrow ? [20, 60] : [more ? 96 : 66, top]) as [
        number,
        number,
      ],
      paddingBottomRight: (narrow
        ? [20, 96 + more]
        : [Math.max(more ? 96 : 40, side + (more ? 60 : 20)), 84 + more]) as [
        number,
        number,
      ],
    };
  };
  const bounds = () => {
    if (start)
      return L.latLngBounds(
        [-start.cy - start.half, start.cx - start.half],
        [-start.cy + start.half, start.cx + start.half],
      );
    if (image && !frame)
      return L.latLngBounds([-projection.height, 0], [0, projection.width]);
    if (layout?.ground) return L.latLngBounds(boundsOf(layout.whole));
    if (tilted && !layout) return L.latLngBounds(boundsOf(frame!));
    // Loose items and spawns can lie far outside, so buildings decide.
    const pairs = map.dots.length > 80 ? map.dots : map.faint,
      points: Point[] = [];
    for (let i = 0; i < pairs.length; i += 2)
      points.push({ x: pairs[i]!, y: pairs[i + 1]! });
    const area = frameOf(points.map((p) => projection.forward(p)));
    const ways = [
      ...map.exits.filter((e) => e.faction !== 'scav'),
      ...map.transits,
    ].map((p) => at(projection.forward(p)));
    if (!area && ways.length < 2)
      return L.latLngBounds([-projection.height, 0], [0, projection.width]);
    const all = L.latLngBounds(ways);
    if (figure) all.extend(L.latLngBounds(boundsOf(figure.whole)));
    // The name above the map belongs to it as well.
    if (figure?.steady && frame) all.extend(L.latLngBounds(boundsOf(frame)));
    return area
      ? all.extend([-area.bottom, area.left]).extend([-area.top, area.right])
      : all;
  };
  /** Whether the map may move by itself. */
  const calm = () =>
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  /** Goes there, and remembers where that is until the map has arrived. */
  const fly = (center: L.LatLng, zoom: number, animate = calm()) => {
    const m = leaflet.current!,
      busy = !!flight.current;
    flight.current = null;
    m.setView(center, zoom, { animate, duration: 0.2 });
    // A short way is over at once, unless an earlier one is still to end.
    if (busy || !isAt(m, { center, zoom })) flight.current = { center, zoom };
  };
  /** Where the map has to be to show all of this. Leaflet keeps it to itself. */
  const aim = (bounds: L.LatLngBounds, maxZoom: number) =>
    (
      leaflet.current as unknown as {
        _getBoundsCenterZoom(bounds: L.LatLngBounds, o: object): View;
      }
    )._getBoundsCenterZoom(bounds, { maxZoom, ...margins() });
  const fit = (animate = true) => {
    const m = leaflet.current;
    if (!m || !m.getSize().x) return false;
    glide.current?.end();
    aside.current = null;
    const { center, zoom } = aim(bounds(), 2.5);
    fly(center, zoom, animate && calm());
    base.current = zoom;
    fitted.current = true;
    return true;
  };
  const fitFirst = useEffectEvent(() => fit(false));
  const go = useEffectEvent((points: Point[]) => {
    const m = leaflet.current!;
    if (!points.length) return void fit();
    const spots = points.filter((p) => projection.covers(p));
    // Another screen is still open: go there once the map appears.
    pending.current = m.getSize().x ? null : points;
    if (!spots.length || pending.current) return;
    fitted.current = false;
    aside.current = null;
    glide.current?.end();
    const near = Math.min(2.5, base.current + 1.25);
    const [first, ...more] = spots.map((p) => at(board.forward(seat(p))));
    const room = focus?.card && !more.length ? seats() : null;
    if (room) {
      // In the middle of what the card leaves free.
      const zoom = Math.max(m.getZoom(), near),
        middle = box.current!.getBoundingClientRect(),
        by = (room.left[1] + room.end) / 2 - (middle.left + middle.right) / 2,
        center = m.unproject(m.project(first!, zoom).subtract([by, 0]), zoom);
      fly(center, zoom);
    } else if (more.length) {
      const all = aim(
        L.latLngBounds([first!, ...more]),
        Math.max(m.getZoom(), near),
      );
      fly(all.center, all.zoom);
    } else fly(L.latLng(first!), Math.max(m.getZoom(), near));
  });
  /** Where the map is, or is going to be in a moment. */
  const view = (): View =>
    flight.current ?? {
      center: leaflet.current!.getCenter(),
      zoom: leaflet.current!.getZoom(),
    };
  /** Puts the card beside its mark, and moves the map if that is not enough.
   *  Once the card is closed, the map is where it was. If it is to go somewhere
   *  else, it goes there at once in the right way. */
  const makeWay = useEffectEvent((next?: View) => {
    const m = leaflet.current;
    // React runs effects twice in development, once before there is a map.
    if (!m) return;
    const mark = marks.find((mark) => mark.id === card),
      room = card ? seats() : null;
    // The way to a place that is looked up leaves room for the card.
    if (focus?.card && focus.at !== visited.current) {
      sat.current = 'left';
      return sit(room ? 'left' : '');
    }
    if (!mark || !room) {
      if (card) sit('');
      const back =
        next ?? (aside.current && { ...view(), center: aside.current });
      aside.current = null;
      if (back) fly(back.center, back.zoom);
      return;
    }
    const { center, zoom } = next ?? view(),
      home = next ? center : (aside.current ?? center),
      frame = box.current!.getBoundingClientRect(),
      // Some marks are moved away from each other.
      body = drawn.current
        .get(card)
        ?.marker.getElement()
        ?.querySelector<HTMLElement>('.mark');
    const x =
      (frame.left + frame.right) / 2 +
      m.project(at(board.forward(mark)), zoom).x -
      m.project(home, zoom).x +
      (parseFloat(body?.style.left ?? '') || 0);
    const { side, by } = wayFor(x, room, sat.current);
    sat.current = side;
    sit(side);
    const to = m.unproject(m.project(home, zoom).subtract([by, 0]), zoom);
    if (
      next ||
      Math.abs(m.project(to, zoom).x - m.project(center, zoom).x) >= 1
    ) {
      glide.current?.end();
      fly(to, zoom);
    }
    aside.current = by ? home : null;
  });
  const zoomBy = (step: number) => {
    fitted.current = false;
    aside.current = null;
    flight.current = null;
    glide.current?.by(step);
  };
  /** Where a mark is on the screen, without its name. */
  const boxOf = (id: string) =>
    drawn.current
      .get(id)!
      .marker.getElement()!
      .querySelector('.mark')!
      .getBoundingClientRect();
  const press = useEffectEvent((id: string) => {
    const mark = latest.current.get(id);
    if (!placing) mark?.pick?.();
    else if (mark && (placing === 'point' || mark.look !== 'stop'))
      click({
        x: mark.x,
        y: mark.y,
        floor: mark.floor,
        title: mark.name ?? mark.title,
      });
  });
  const place = useEffectEvent((e: L.LeafletMouseEvent) => {
    const p = board.inverse({ x: e.latlng.lng, y: -e.latlng.lat }),
      { clientX: x, clientY: y } = e.originalEvent;
    const near =
      !placing &&
      nearest(
        [...drawn.current.keys()].map((id) => [id, boxOf(id)]),
        { x, y },
      );
    if (near) press(near);
    else if (p) click(p);
  });
  const track = useEffectEvent((e: L.LeafletMouseEvent) => {
    const p = board.inverse({ x: e.latlng.lng, y: -e.latlng.lat });
    point(
      p ? 'X ' + Math.round(world(p).x) + '  Z ' + Math.round(world(p).z) : '',
    );
  });
  // The scale bar only makes sense while one unit equals one meter.
  const rule = useEffectEvent((m: L.Map) => {
    if (image && !frame) return measure({ width: 0, meters: 0 });
    const pixels = 2 ** m.getZoom();
    const meters =
      [10, 20, 50, 100, 200, 500].find((n) => n * pixels >= 60) ?? 500;
    measure({ width: meters * pixels, meters });
  });

  const land = (mark: Mark, after = 0) => {
    const el = drawn.current.get(mark.id)?.marker.getElement();
    if (!el) return;
    announce(leaflet.current!, at(board.forward(mark)), mark, after);
    el.style.setProperty('--after', after + 'ms');
    el.classList.add('landed');
    window.setTimeout(() => el.classList.remove('landed'), after + lasting);
  };
  /** Lets it land, or points to it if it is beyond the edge of the view. */
  const tellOf = useEffectEvent((id: string, after: number) => {
    const m = leaflet.current!,
      { x: width, y: height } = m.getSize(),
      // On floors side by side it can be there twice.
      all = marks.filter((mark) => mark.id.split('@')[0] === id),
      spot = (mark: Mark) => m.latLngToContainerPoint(at(board.forward(mark))),
      seen = all.filter((mark) => {
        const { x, y } = spot(mark);
        return !width || (x > 0 && x < width - side && y > 0 && y < height);
      });
    for (const mark of seen) land(mark, after);
    if (seen.length || !all[0]) return;
    const { x, y } = spot(all[0]),
      // Clear of the tools around the map, and with room for the name.
      { paddingTopLeft: a, paddingBottomRight: b } = margins(),
      within = (n: number, low: number, high: number) =>
        Math.max(low, Math.min(n, high)),
      px = within(x, a[0] + 72, width - b[0] - 72),
      py = within(y, a[1] + 24, height - b[1] - 48);
    announce(
      m,
      m.containerPointToLatLng([px, py]),
      all[0],
      after,
      (Math.atan2(y - py, x - px) * 180) / Math.PI,
    );
  });
  /** What was put here while nobody could see the map. It is told as soon as
   *  somebody does, for example on the way back from the game. */
  const unseen = useRef(new Set<string>());
  const tellNews = useEffectEvent((ids: string[] = []) => {
    const late = unseen.current;
    for (const id of ids) late.add(id);
    if (!late.size || document.hidden || box.current!.closest('[hidden]'))
      return;
    for (const id of late) tellOf(id, ids.length ? 0 : 300);
    late.clear();
  });
  useEffect(() => {
    const m = L.map(box.current!, {
      crs: L.CRS.Simple,
      minZoom: -4,
      maxZoom: 5,
      // Any size will do. What the wheel does is up to the glider.
      zoomSnap: 0,
      zoomDelta: larger,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: false,
      doubleClickZoom: false,
    }).setView([-projection.height / 2, projection.width / 2], -1);
    leaflet.current = m;
    const own = (glide.current = glider(m));
    m.createPane('leads').style.zIndex = '590'; // Marks are at 600.
    m.createPane('waves').style.zIndex = '610';
    m.createPane('tags').style.zIndex = '580';
    m.createPane('ground').style.zIndex = '350'; // Drawings are at 400.
    before.current = null;
    let done = fitFirst();
    m.on('click', place);
    const moved = () => {
      fitted.current = false;
      aside.current = null;
      flight.current = null;
    };
    m.on('dragstart', moved);
    // Leaflet ignores where it is sent while it still zooms, and comes to rest
    // at the earlier place. So the last one is made up for here.
    m.on('moveend', () => {
      const to = flight.current;
      if (!to || isMoving(m)) return;
      flight.current = null;
      if (!isAt(m, to)) m.setView(to.center, to.zoom, { animate: false });
    });
    box.current!.addEventListener('wheel', moved, { passive: true });
    box.current!.addEventListener('touchmove', moved, { passive: true });
    // The keys that move the map, not those that open or close something.
    box.current!.addEventListener('keydown', ({ key }) => {
      if (/^(Arrow|[-+=])/.test(key)) moved();
    });
    m.on('mousemove', track);
    m.on('mouseout', () => point(''));
    m.on('zoomend', () => rule(m));
    rule(m);
    const resize = new ResizeObserver(() => {
      m.invalidateSize({ animate: false });
      // A map that was mounted while hidden is framed when it first appears.
      // Until it is moved by hand, it also follows the size of its space.
      if (!done || fitted.current) done = fitFirst();
      const late = pending.current;
      if (late) go(late);
      // The list of what is needed can grow while a card is open.
      if (late || fitted.current || aside.current) makeWay();
      tellNews();
    });
    resize.observe(box.current!);
    const markers = drawn.current;
    return () => {
      resize.disconnect();
      markers.clear();
      own.remove();
      // Leaflet would finish a running zoom on the map that is gone.
      Object.assign(m, { _animatingZoom: false });
      m.remove();
      leaflet.current = null;
    };
  }, [map, projection]);

  useEffect(() => {
    const m = leaflet.current!;
    if (!image) return;
    const url = typeof image === 'string' ? image : URL.createObjectURL(image);
    const whole = frame ?? {
      left: 0,
      top: 0,
      right: projection.width,
      bottom: projection.height,
    };
    const corners = boundsOf(whole),
      options = { className: frame ? 'drawing' : '' };
    // Two maps can share one picture. The address of the one that is taken away
    // ends here, which is no fault of the picture.
    let gone = false;
    const failed = () => {
      if (!gone) fail(image);
    };
    const overlay = picture.angle
      ? L.svgOverlay(piece(url, picture, whole, failed), corners, options)
      : L.imageOverlay(url, corners, options).on('error', failed);
    overlay.addTo(m);
    return () => {
      gone = true;
      overlay.remove();
      if (typeof image !== 'string') URL.revokeObjectURL(url);
    };
  }, [image, frame, picture, projection, map]);

  useEffect(() => {
    if (!frame || !sheets.length) return;
    const m = leaflet.current!,
      group = L.layerGroup().addTo(m);
    if (figure) {
      L.rectangle(boundsOf(figure.whole), {
        pane: 'ground',
        className: 'figure',
        interactive: false,
      }).addTo(group);
      // The building, and a line from it to its floors.
      const near = (low: number, high: number, other: number) =>
        Math.min(Math.max(other, low), high);
      const style = { className: 'figure-of', interactive: false };
      for (const { from, to } of figure.ties ?? []) {
        const end = {
          x: near(to.left, to.right, (from.left + from.right) / 2),
          y: near(to.top, to.bottom, (from.top + from.bottom) / 2),
        };
        L.rectangle(boundsOf(from), style).addTo(group);
        L.polyline(
          [
            at({
              x: near(from.left, from.right, end.x),
              y: near(from.top, from.bottom, end.y),
            }),
            at(end),
          ],
          style,
        ).addTo(group);
      }
    }
    for (const sheet of sheets) {
      const { url, panel, rooms } = sheet,
        to = boundsOf(panel.to);
      if (url)
        L.svgOverlay(piece(url, picture, panel.from), to, {
          className: 'drawing',
        }).addTo(group);
      // Whichever drawing arrives last, the names stay above it.
      if (rooms.length)
        L.svgOverlay(roomNames(sheet), to, { zIndex: 2 }).addTo(group);
    }
    return () => {
      group.remove();
    };
  }, [sheets, figure, frame, picture, projection, map]);
  useEffect(() => {
    const group = L.layerGroup().addTo(leaflet.current!);
    let close: HTMLElement | undefined;
    for (const { text, note, at: p, action, press, look = '' } of titles) {
      const el = document.createElement('span');
      el.textContent = text;
      if (note) {
        const more = document.createElement('small');
        more.textContent = note;
        el.append(more);
      }
      const box = tag(group, p, el, 'sheet-title ' + look, press);
      if (action) {
        box.setAttribute('aria-label', action);
        box.title = action;
      }
      if (look === 'close') close = box;
    }
    if (close && returned.current === 'close') {
      returned.current = '';
      close.focus({ preventScroll: true });
    }
    return () => {
      if (close && close === document.activeElement) returned.current = 'close';
      group.remove();
    };
  }, [titles, projection, map]);
  useEffect(() => {
    const m = leaflet.current!,
      group = L.layerGroup().addTo(m);
    const shown = buildings.map(({ id, name, frame, side, open, press }) => {
      const { left, top, right, bottom } = frame;
      const el = document.createElement('span');
      el.textContent = open ? '詳細図を閉じる' : '詳細図を表示';
      const p = {
        x:
          side === 'left'
            ? left
            : side === 'right'
              ? right
              : (left + right) / 2,
        y:
          side === 'top'
            ? top
            : side === 'bottom'
              ? bottom
              : (top + bottom) / 2,
      };
      const box = tag(
        group,
        p,
        el,
        'building ' + side + (open ? ' open' : ''),
        press,
      );
      box.setAttribute('aria-label', name + 'の' + el.textContent);
      box.setAttribute('aria-expanded', String(open));
      box.title = name;
      return { id, box, size: Math.max(right - left, bottom - top), open };
    });
    // Each press makes new buttons, and the keyboard stays where it was. From
    // the button that closes the floors it goes to the one that opens them.
    shown
      .find(({ id }) => id === returned.current)
      ?.box.focus({ preventScroll: true });
    returned.current = '';
    // Beside a building that is only a speck, the button would be in the way.
    const sift = () => {
      const pixels = 2 ** m.getZoom();
      for (const { box, size, open } of shown)
        box.hidden = !open && size * pixels < 18;
    };
    sift();
    m.on('zoomend', sift);
    return () => {
      m.off('zoomend', sift);
      returned.current =
        shown.find(({ box, open }) =>
          returned.current ? open : box === document.activeElement,
        )?.id ?? '';
      group.remove();
    };
  }, [buildings, projection, map]);

  useEffect(() => {
    if (!terrain) return;
    const pairs = [...map.dots, ...map.faint],
      points: Point[] = [];
    for (let i = 0; i < pairs.length; i += 2)
      points.push(projection.forward({ x: pairs[i]!, y: pairs[i + 1]! }));
    return drawTerrain(leaflet.current!, map, projection, frameOf(points));
  }, [terrain, map, projection]);
  useEffect(() => {
    if (gaps) return drawTerrain(leaflet.current!, map, projection, null, gaps);
  }, [gaps, map, projection]);

  useEffect(() => {
    if (!places.length) return;
    const m = leaflet.current!,
      group = L.layerGroup().addTo(m);
    const labels = places
      .filter((p) => board.covers(p))
      .map((p) => {
        const el = document.createElement('span');
        el.textContent = p.name;
        const position = at(board.forward(p));
        L.marker(position, {
          icon: L.divIcon({ html: el, className: 'place', iconSize: [0, 0] }),
          interactive: false,
          keyboard: false,
          zIndexOffset: -500,
        }).addTo(group);
        // Rounded up: Japanese letters are as wide as the font size.
        return {
          el,
          position,
          width: p.name.length * (/^\w+$/.test(p.name) ? 8 : 13),
        };
      });
    const arrange = () => {
      const pixel = (p: [number, number]) => m.latLngToContainerPoint(p);
      const shifts = layLabels(
        labels.map((l) => ({ ...pixel(l.position), width: l.width })),
        obstacles.map((p) => pixel(at(board.forward(p)))),
      );
      labels.forEach(({ el }, i) => {
        const shift = shifts[i];
        el.hidden = shift === null;
        el.style.marginTop = (shift ?? 0) + 'px';
      });
    };
    arrange();
    m.on('zoomend', arrange);
    return () => {
      m.off('zoomend', arrange);
      group.remove();
    };
  }, [places, map, projection, board, obstacles]);

  useEffect(() => {
    const group = L.layerGroup().addTo(leaflet.current!);
    for (const { points, panel, color, dashed, fill = 0.12, bare } of areas)
      if (points.every((p) => projection.covers(p)))
        L.polygon(
          points.map((p) => at(board.forward({ ...p, panel }))),
          {
            color,
            weight: 1.5,
            stroke: !bare,
            dashArray: dashed ? '3 6' : undefined,
            fillOpacity: fill,
            interactive: false,
          },
        ).addTo(group);
    for (const { points, color, dashed, faint } of lines) {
      const shown = points.filter((p) => projection.covers(p));
      if (shown.length > 1)
        L.polyline(
          shown.map((p) => at(board.forward(p))),
          {
            color,
            weight: faint ? 1.5 : 2.5,
            opacity: faint ? 0.5 : 1,
            dashArray: faint ? '2 8' : dashed ? '4 7' : undefined,
            interactive: false,
          },
        ).addTo(group);
    }
    return () => {
      group.remove();
    };
  }, [areas, lines, projection, board, map]);

  // A marker is kept while the floors around it change, so it asks each time.
  const drop = useEffectEvent((p: Point) => board.inverse(p));
  const home = useEffectEvent((p: Placed) => board.forward(p));
  // Marks are updated one by one so that keyboard focus stays where it was.
  useEffect(() => {
    const m = leaflet.current!,
      old = drawn.current;
    latest.current = new Map(marks.map((mark) => [mark.id, mark]));
    for (const [id, { marker }] of old)
      if (!latest.current.has(id)) {
        marker.remove();
        old.delete(id);
      }
    for (const mark of marks) {
      const sign = signature(mark);
      let known = old.get(mark.id);
      if (!projection.covers(mark)) {
        known?.marker.remove();
        old.delete(mark.id);
        continue;
      }
      if (known?.sign === sign) continue;
      const held =
        !!known && known.marker.getElement() === document.activeElement;
      // Leaflet still wants to open a tooltip on focus after it was taken off,
      // and fails. So a mark that gets its name on the map is drawn anew.
      if (mark.named && known?.marker.getTooltip()) {
        known.marker.remove();
        known = undefined;
      }
      const icon = L.divIcon({
        html: face(mark),
        className: 'mark-box',
        iconSize: [0, 0],
      });
      const marker =
        known?.marker ??
        L.marker(at(board.forward(mark)), {
          icon,
          draggable: !!mark.move,
        })
          .on('click', () => press(mark.id))
          .on('dragend', () => {
            const now = latest.current.get(mark.id),
              to = marker.getLatLng(),
              p = drop({ x: to.lng, y: -to.lat });
            if (now) marker.setLatLng(at(home(now)));
            if (p) now?.move?.(p);
          })
          .addTo(m);
      marker.setIcon(icon).setLatLng(at(board.forward(mark)));
      marker.setZIndexOffset(
        mark.selected
          ? 1500
          : (order[mark.look as keyof typeof order] ?? 0) +
              (mark.chosen ? 200 : 0) -
              (mark.dim || mark.behind ? 700 : 0),
      );
      if (!mark.named) {
        const tip = document.createElement('span');
        tip.textContent = label(mark);
        if (marker.getTooltip()) marker.setTooltipContent(tip);
        else marker.bindTooltip(tip, { direction: 'top', offset: [0, -14] });
      }
      const el = marker.getElement();
      if (el) {
        el.setAttribute('aria-label', label(mark));
        el.dataset.group = mark.group ?? '';
        if (!known) onEnter(el, () => press(mark.id));
        if (held) el.focus();
      }
      old.set(mark.id, { sign, marker });
    }
    // Dozens of stashes take one stop of the Tab key. Arrow keys go through.
    const stashes = marks.flatMap((mark) =>
      mark.look === 'stash'
        ? (old.get(mark.id)?.marker.getElement() ?? [])
        : [],
    );
    stashes.forEach((el, i) => {
      el.tabIndex = i ? -1 : 0;
      el.onkeydown = (e) => {
        const step = {
          ArrowRight: 1,
          ArrowDown: 1,
          ArrowLeft: -1,
          ArrowUp: -1,
        }[e.key];
        if (!step) return;
        e.preventDefault();
        e.stopPropagation(); // Otherwise the map moves.
        stashes.at((i + step) % stashes.length)?.focus();
      };
    });
  }, [marks, projection, board, map]);

  // What is put on the map by hand, here or by a friend, is easy to miss.
  const heard = useRef<ReadonlyMap<string, string>>(null);
  useEffect(() => {
    const back = () => tellNews();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);
  // One step to an exit after another, and then the exit that they open.
  const tellSteps = useEffectEvent(() => {
    const turns = [...new Set(marks.map((mark) => mark.turn ?? 0))]
      .filter(Boolean)
      .sort((a, b) => a - b);
    for (const mark of marks)
      if (mark.turn) land(mark, 250 + turns.indexOf(mark.turn) * 500);
  });
  useEffect(() => {
    if (steps) tellSteps();
  }, [steps]);
  const tellAt = useEffectEvent(({ x, y }: Point) => {
    for (const mark of marks)
      if (mark.x === x && mark.y === y && put.has(mark.id.split('@')[0]!))
        land(mark);
  });
  useEffect(() => {
    const before = heard.current;
    heard.current = put;
    const added = [...put].flatMap(([id, where]) =>
      // On a map that was just opened, only signals are news.
      (before ? before.get(id) !== where : id.startsWith('signal/')) ? id : [],
    );
    // Many at once come back together, for example with a friend.
    if (added.length < 4) tellNews(added);
  }, [put]);

  // Without the plan beside the map, the message lies on the map. Whatever it
  // is about moves out from below.
  const uncover = useEffectEvent(() => {
    const m = leaflet.current!,
      mark = marks.find((mark) => mark.along),
      over = document.querySelector('.advice')?.getBoundingClientRect(),
      frame = box.current!.getBoundingClientRect();
    if (!mark || !over || over.right <= frame.left) return;
    const margin = 28,
      right = over.right - frame.left + margin,
      bottom = over.bottom - frame.top + margin;
    const hidden = [mark, ...mark.along!]
      .map((p) => m.latLngToContainerPoint(at(board.forward(p))))
      .filter(
        ({ x, y }) =>
          x < right &&
          x > over.left - frame.left - margin &&
          y < bottom &&
          y > over.top - frame.top - margin,
      );
    if (!hidden.length) return;
    const aside = right - Math.min(...hidden.map((p) => p.x)),
      down = bottom - Math.min(...hidden.map((p) => p.y));
    const { center, zoom } = view();
    fitted.current = false;
    fly(
      m.unproject(
        m.project(center, zoom).subtract(aside < down ? [aside, 0] : [0, down]),
        zoom,
      ),
      zoom,
    );
  });
  useEffect(() => {
    if (clear) uncover();
  }, [clear]);

  // Names go to the free side of their mark, or wait until the pointer is on it.
  useEffect(() => {
    const m = leaflet.current!,
      leads = L.layerGroup().addTo(m);
    const arrange = () => {
      // Leaflet can fire moveend during teardown of a pan to a teammate.
      const container = box.current;
      if (!container) return;
      const scale = size / 100;
      leads.clearLayers();
      const all = marks.map((mark) => {
        const { x, y } = m.latLngToContainerPoint(at(board.forward(mark)));
        // Where a mark goes does not depend on whether it is open. Otherwise
        // it would jump away when it is pressed.
        const seat =
          mark.look === 'signal'
            ? 9
            : (order[mark.look as keyof typeof order] ?? 0) / 100 +
              (mark.chosen ? 3 : 0);
        const box = drawn.current.get(mark.id)?.marker.getElement(),
          el = box?.querySelector<HTMLElement>('.mark-name');
        return {
          mark,
          box,
          el,
          x,
          y,
          half:
            (mark.look === 'rest'
              ? 6
              : mark.look === 'stash'
                ? 5
                : mark.tiles
                  ? mark.tiles.length * 10.5 + 4
                  : 13) * scale,
          tall: undefined as number | undefined,
          width: el?.offsetWidth ?? 0,
          height: el?.offsetHeight || undefined,
          firm: mark.look === 'exit' || mark.look === 'signal' || mark.firm,
          soft: mark.look === 'rest' || mark.look === 'stash',
          seat,
          rank: mark.selected ? 9 : seat,
        };
      });
      const frame = container.getBoundingClientRect();
      const inFrame = (b: DOMRect) => ({
        left: b.left - frame.left,
        right: b.right - frame.left,
        top: b.top - frame.top,
        bottom: b.bottom - frame.top,
      });
      tidyTitles(container);
      // The buttons beside buildings stay free for pressing.
      const buttons = [
        ...container.querySelectorAll(
          '.building:not([hidden]) > span, .sheet-title > span',
        ),
      ].map((e) => {
        const b = e.getBoundingClientRect();
        return {
          x: b.left - frame.left + b.width / 2,
          y: b.top - frame.top + b.height / 2,
          width: b.width,
          height: b.height,
        };
      });
      const fixed = all
        .filter(
          ({ mark }) =>
            mark.look === 'exit' ||
            mark.look === 'transit' ||
            mark.chosen ||
            !!mark.along,
        )
        .map(({ x, y, half }) => ({ x, y, width: 2 * half, height: 2 * half }))
        .concat(buttons);
      const codes = all
        .filter((a) => coded(a.mark) && a.box)
        .sort((a, b) => b.seat - a.seat)
        .map((a) => {
          const body = a.box!.querySelector<HTMLElement>('.mark')!;
          body.classList.remove('crowded');
          return {
            a,
            body,
            x: a.x,
            // The initials of the people hang below the mark.
            y: a.y + (a.mark.people?.length ? 7 * scale : 0),
            width: (body.offsetWidth || 24) * scale,
            height: (a.mark.people?.length ? 40 : 26) * scale,
          };
        });
      spread(codes, fixed).forEach((free, i) => {
        const { a, body, width, height } = codes[i]!;
        // The open one lies above all others, so it needs no room.
        const to = free ?? (a.mark.selected ? { x: 0, y: 0 } : null);
        body.classList.toggle('crowded', !to && !a.mark.tiles);
        body.style.left = (to?.x ?? 0) + 'px';
        body.style.top = (to?.y ?? 0) + 'px';
        if (to && (to.x || to.y))
          lead(
            at(board.forward(a.mark)),
            to,
            a.mark.ring ?? a.mark.color,
          ).addTo(leads);
        a.x += to?.x ?? 0;
        a.y += to?.y ?? 0;
        a.half = to ? width / 2 : 6 * scale;
        a.tall = to ? height / 2 : undefined;
      });
      // The number of a stop sits at the corner of the mark it belongs to.
      const places = all.filter((a) => a.mark.chosen || a.mark.look === 'exit');
      for (const a of all) {
        if (a.mark.look !== 'stop') continue;
        const on = places.find((p) => Math.hypot(p.x - a.x, p.y - a.y) < 6),
          body = a.box?.querySelector<HTMLElement>('.mark');
        if (!body) continue;
        // The corner that is furthest from everything else.
        const corner =
          on &&
          [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ]
            .map(([dx, dy]) => {
              const x = dx! * (on.half + 3),
                y = dy! * 14 * scale;
              const near = all
                .filter((o) => o !== a && o !== on && !o.soft)
                .map((o) => Math.hypot(o.x - a.x - x, o.y - a.y - y));
              return { x, y, room: Math.min(24 * scale, ...near) };
            })
            .reduce((best, c) => (c.room > best.room ? c : best));
        body.style.left = (corner?.x ?? 0) + 'px';
        body.style.top = (corner?.y ?? 0) + 'px';
      }
      const named = all.filter((a) => a.el).sort((a, b) => b.rank - a.rank);
      const { x: width, y: height } = m.getSize();
      const covers = [
        ...(container
          .closest('.stage')
          ?.querySelectorAll(
            '.zoom, .fit, .toolset, .compass, .card, .hint, .building > span, .sheet-title > span',
          ) ?? []),
      ].map((e) => inFrame(e.getBoundingClientRect()));
      const view = { left: 0, top: 0, right: width - side, bottom: height };
      // Names on the map keep away from the floors beside it.
      const aside = container.querySelector('.figure')?.getBoundingClientRect(),
        figures = aside ? [inFrame(aside)] : [];
      const beside: ReturnType<typeof nameAt>[] = [];
      const seats = [true, false].flatMap((there) => {
        const group = named.filter((a) => !!a.mark.panel === there);
        return layNames(
          group,
          all,
          view,
          there ? covers : [...covers, ...figures, ...beside],
        ).map((to, i) => {
          // Names on the map keep away from those on the floors beside it.
          if (to) beside.push(nameAt(group[i]!, to.side, to.far));
          return { to, el: group[i]!.el! };
        });
      });
      seats.forEach(({ to, el }) => {
        el.dataset.side = to?.side ?? 'none';
        el.style.setProperty('--far', (to?.far ?? 0) + 'px');
      });
      // Names of places give way to everything else that is written there, and
      // are not repeated below the same name of a mark.
      const said = seats.flatMap(({ to, el }) => (to ? el : []));
      const over = [
        ...said,
        ...container.querySelectorAll(
          '.building:not([hidden]) > span, text.room',
        ),
      ].map((e) => e.getBoundingClientRect());
      for (const place of container.querySelectorAll('.place > span')) {
        const at = place.getBoundingClientRect(),
          name = place.textContent;
        place.classList.toggle(
          'covered',
          over.some((o) => overlap(o, at)) ||
            said.some((e) => e.textContent.startsWith(name)),
        );
      }
    };
    arrange();
    // This comes after a zoom, too, and names depend on the edge of the view.
    m.on('moveend', arrange);
    // The web font arrives in parts and changes the width of the names.
    const fonts = document.fonts as FontFaceSet | undefined;
    fonts?.addEventListener('loadingdone', arrange);
    return () => {
      m.off('moveend', arrange);
      fonts?.removeEventListener('loadingdone', arrange);
      leads.remove();
    };
  }, [marks, projection, board, map, size, side, buildings, titles]);

  useLayoutEffect(() => makeWay(), [card, side]);
  // Whatever lies below another mark cannot be pressed, so the card lists it.
  const heap = useRef({ zoom: 0, ids: [] as string[] });
  const tell = useEffectEvent((ids: string[]) => pile(ids));
  const under = useEffectEvent((ids: string[]) => {
    const name = drawn.current
      .get(card)!
      .marker.getElement()!
      .querySelector('.mark-name');
    return piled(ids, card, boxOf, [
      boxOf(card),
      ...(name ? [name.getBoundingClientRect()] : []),
    ]);
  });
  useEffect(() => {
    const m = leaflet.current!;
    const look = () => {
      const { zoom, ids } = heap.current;
      const there = marks.filter((mark) => drawn.current.has(mark.id));
      // The list stays the same while the player goes through it.
      const kept = there
        .map((mark) => mark.id)
        .filter((id) => ids.includes(id));
      const same = zoom === m.getZoom() && kept.includes(card);
      const next = same
        ? kept
        : there.some((mark) => mark.id === card)
          ? under(there.map((mark) => mark.id))
          : [];
      heap.current = { zoom: m.getZoom(), ids: next };
      tell(next);
    };
    look();
    m.on('moveend', look);
    return () => {
      m.off('moveend', look);
    };
  }, [marks, card, board, map, size]);

  useEffect(() => {
    for (const { marker } of drawn.current.values()) {
      const el = marker.getElement();
      el?.classList.toggle('hot', !!hot && el.dataset.group === hot);
    }
  }, [hot, marks, projection, map]);

  useEffect(() => {
    if (!fitted.current) return;
    fitFirst();
    makeWay();
  }, [side]);

  // The floors of a building come into view together with the building. Once
  // they are closed, the map is where it was.
  const opened = figure && !figure.steady ? sheets[0]?.panel.id : undefined;
  const turnTo = useEffectEvent(() => {
    const m = leaflet.current!;
    if (!m.getSize().x) return;
    glide.current?.end();
    if (figure && opened) {
      const now = view();
      before.current ??= {
        center: aside.current ?? now.center,
        zoom: now.zoom,
        fitted: fitted.current,
      };
      fitted.current = false;
      // The building is in view as well, unless that makes its floors small.
      const own = L.latLngBounds(boundsOf(figure.whole)),
        both = L.latLngBounds(boundsOf(figure.whole)).extend(
          L.latLngBounds(boundsOf(figure.ties![0]!.from)),
        ),
        { paddingTopLeft: a, paddingBottomRight: b } = margins(),
        room = L.point(a).add(b),
        loss =
          m.getBoundsZoom(own, false, room) -
          m.getBoundsZoom(both, false, room);
      makeWay(aim(loss > 0.2 ? own : both, 4));
    } else if (before.current) {
      const was = before.current;
      before.current = null;
      fitted.current = was.fitted;
      makeWay(was.fitted ? aim(bounds(), 2.5) : was);
    }
  });
  useEffect(() => turnTo(), [opened, projection, map]);
  // The whole map is another one once its floors are side by side.
  const side_by_side = !!(layout?.ground || layout?.steady);
  useEffect(() => {
    fitFirst();
    makeWay();
  }, [side_by_side]);

  useEffect(() => {
    if (!focus) return;
    go(focus.points);
    visited.current = focus.at;
    // Who looks for it in a list sees at once where it is.
    if (focus.points.length === 1) tellAt(focus.points[0]!);
  }, [focus, projection, map]);

  return (
    <>
      <div
        ref={box}
        // Leaflet adds its own classes here. One that changes would drop them.
        className="canvas"
        data-aiming={aiming || undefined}
        data-placing={placing || undefined}
        role="application"
        aria-label={map.name + 'の地図'}
        style={
          {
            '--size': size / 100,
            '--picture':
              'brightness(' + brightness + '%) contrast(' + contrast + '%)',
          } as CSSProperties
        }
      />
      <div className="zoom" role="group" aria-label="拡大と縮小">
        <button
          type="button"
          aria-label="拡大"
          title="拡大"
          onClick={() => zoomBy(larger)}
        >
          <Plus />
        </button>
        <button
          type="button"
          aria-label="縮小"
          title="縮小"
          onClick={() => zoomBy(-larger)}
        >
          <Minus />
        </button>
        {locate && (
          <button
            type="button"
            aria-label="現在地へ戻る"
            title="現在地へ戻る"
            onClick={locate}
          >
            <Crosshair />
          </button>
        )}
      </div>
      {/* With the floors of a building open, they are in view as well. */}
      <button
        type="button"
        className="fit"
        title={sheets.length ? '地図と図の全体を表示' : '地図の全体を表示'}
        onClick={() => fit()}
      >
        <Expand />
        全体を表示
      </button>
      <div className="legend">
        {image && broken === image && (
          <strong role="alert">地図画像を表示できません</strong>
        )}
        {scale.width > 0 && (
          <span className="scale" style={{ width: scale.width }}>
            {scale.meters} m
          </span>
        )}
        {cursor && <span className="cursor">{cursor}</span>}
        <span className="credit">
          {image && frame && (
            <>
              <a
                href="https://github.com/the-hideout/tarkov-dev-svg-maps"
                target="_blank"
                rel="noreferrer"
              >
                地図：Shebukaほか
              </a>
              <a
                href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ja"
                target="_blank"
                rel="noreferrer"
              >
                CC BY-NC-SA 4.0
              </a>
            </>
          )}
          <a href="https://tarkov.dev/" target="_blank" rel="noreferrer">
            座標：Tarkov.dev
          </a>
        </span>
      </div>
    </>
  );
}
