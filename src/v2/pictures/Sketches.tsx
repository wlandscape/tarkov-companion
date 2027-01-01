import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context';
import { placesOf } from '../logic/codes';
import { drawingAt, drawings, frameIn, sheetOf } from '../map/drawings';
import { northUp } from '../map/image';
import type { LayerName } from '../data/usePrefs';
import type { MapInfo, Spot, Task } from '../types';
import { Dialog } from '../ui/parts';
import { go } from '../ui/route';

/**
 * A picture of a place that this site draws by itself: a piece of the bundled
 * map with a mark on it. It needs no file and no list, so it is there for
 * everybody, and it holds nothing that somebody else has not allowed to share.
 */
export interface Place {
  key: string;
  map: MapInfo;
  spot: Spot;
  /** Code of the place, as on the map. */
  code: string;
  /** What to do there, or what is there. */
  text: string;
}

/** Each place of a task once, on one map or on all of them. */
export function sketchesOf(task: Task, code: string, maps: MapInfo[]): Place[] {
  const found = new Map<string, Place>();
  for (const map of maps) {
    const letters = placesOf(task, map.id),
      seen = new Set<string>();
    for (const goal of task.goals)
      for (const spot of goal.spots) {
        const letter = letters.get(spot);
        if (letter === undefined || seen.has(letter)) continue;
        seen.add(letter);
        // Some maps exist twice, such as the one by day and by night.
        const key = [
          drawings[map.key]?.file ?? map.key,
          spot.floor,
          Math.round(spot.x),
          Math.round(spot.y),
        ].join('/');
        if (!found.has(key))
          found.set(key, {
            key,
            map,
            spot,
            code: code + letter,
            text: goal.text,
          });
      }
  }
  return [...found.values()];
}

const ratio = 9 / 16;
/** Meters from the left to the right edge. Rooms need a closer look. */
function widthOf({ floor, place, outline }: Spot, near: boolean) {
  const wide = (place || (floor && floor !== '1F') ? 80 : 160) * (near ? 1 : 2);
  if (!outline?.length) return wide;
  const xs = outline.map((p) => p.x),
    ys = outline.map((p) => p.y);
  // The whole area fits, in whichever direction the map is turned.
  const size = Math.hypot(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  );
  return Math.max(wide, Math.ceil((size * 1.15) / ratio));
}

function Sketch({
  place: { map, spot },
  name,
  near = true,
  labels = false,
}: {
  place: Place;
  name: string;
  near?: boolean;
  labels?: boolean;
}) {
  const drawing = drawingAt(map, spot),
    floor = spot.floor ?? '';
  const [sheet, set] = useState('');
  useEffect(() => {
    if (!drawing) return;
    let active = true;
    sheetOf(drawing, floor)
      .then((url) => {
        if (active) set(url);
      })
      // The mark and the scale still tell something without the drawing.
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [drawing, floor]);
  const projection = northUp(drawing?.made ?? drawing?.turn ?? map.turn),
    frame = drawing && frameIn(drawing, projection);
  const middle = projection.forward(spot),
    width = widthOf(spot, near),
    height = width * ratio,
    left = middle.x - width / 2,
    top = middle.y - height / 2,
    unit = width / 100,
    // Small in the large picture, where it would hide the room.
    ring = labels ? unit / 2 : unit;
  const inside = ({ x, y }: { x: number; y: number }, edge = 0) =>
    x > left + edge &&
    x < left + width - edge &&
    y > top + edge &&
    y < top + height - edge;
  const blocks = (list: number[], half: number) => {
    let path = '';
    for (let i = 0; i < list.length; i += 2) {
      const p = projection.forward({ x: list[i]!, y: list[i + 1]! });
      if (inside(p, -half))
        path += `M${p.x - half} ${p.y - half}h${half * 2}v${half * 2}h${-half * 2}z`;
    }
    return path;
  };
  const meters = [200, 100, 50, 20].find((m) => m <= width / 4) ?? 10;
  return (
    <svg
      role="img"
      aria-label={name}
      className="sketch"
      viewBox={[left, top, width, height].join(' ')}
    >
      {drawing ? (
        sheet && (
          <image
            href={sheet}
            x={frame!.left}
            y={frame!.top}
            width={frame!.right - frame!.left}
            height={frame!.bottom - frame!.top}
            preserveAspectRatio="none"
          />
        )
      ) : (
        <>
          <path fill="#2c3739" d={blocks(map.faint, 5) + blocks(map.dots, 8)} />
          <path fill="#7d8c90" d={blocks(map.dots, 0.6)} />
        </>
      )}
      {labels &&
        map.places.map((p) => {
          const at = projection.forward(p);
          return (
            inside(at, unit * 8) &&
            Math.hypot(at.x - middle.x, at.y - middle.y) > unit * 8 && (
              <text
                key={p.name + p.x}
                x={at.x}
                y={at.y}
                fontSize={unit * 2}
                strokeWidth={unit * 0.6}
              >
                {p.name}
              </text>
            )
          );
        })}
      {spot.outline && (
        <polygon
          points={spot.outline
            .map((p) => projection.forward(p))
            .map((p) => p.x + ',' + p.y)
            .join(' ')}
          strokeWidth={unit * 0.6}
        />
      )}
      <g className="here" fill="none">
        <circle
          cx={middle.x}
          cy={middle.y}
          r={ring * 5}
          strokeWidth={ring * 2.6}
        />
        <circle
          cx={middle.x}
          cy={middle.y}
          r={ring * 5}
          strokeWidth={ring * 1.2}
        />
        <circle
          cx={middle.x}
          cy={middle.y}
          r={ring * 1.3}
          strokeWidth={ring * 0.8}
        />
      </g>
      {labels && (
        <g className="measure">
          <path
            strokeWidth={unit * 0.3}
            d={`M${left + unit * 3} ${top + height - unit * 4.5}v${unit * 1.5}h${meters}v${-unit * 1.5}`}
          />
          <text
            x={left + unit * 3 + meters / 2}
            y={top + height - unit * 4}
            fontSize={unit * 2}
            strokeWidth={unit * 0.6}
          >
            {meters} m
          </text>
        </g>
      )}
    </svg>
  );
}

const floorOf = ({ storey, floor }: Spot) => storey ?? floor;
const placeName = (p: Place, maps: boolean) =>
  [maps && p.map.name, p.spot.place ?? floorOf(p.spot)]
    .filter(Boolean)
    .join('、');

/** Says who made the map under the mark, as its licence asks for. */
function Credit({ places }: { places: Place[] }) {
  return places.some((p) => drawingAt(p.map, p.spot)) ? (
    <small className="shot-source">
      図：
      <a
        href="https://github.com/the-hideout/tarkov-dev-svg-maps"
        target="_blank"
        rel="noreferrer"
      >
        Shebukaほかの地図
      </a>
      を切り抜き、印を追加（
      <a
        href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ja"
        target="_blank"
        rel="noreferrer"
      >
        CC BY-NC-SA 4.0
      </a>
      ）
    </small>
  ) : (
    <small className="shot-source">
      図：Tarkov.devの座標をもとに作成した略図
    </small>
  );
}

const few = 4;
export function Sketches({
  places,
  maps = false,
  look = 'task',
}: {
  places: Place[];
  /** Names the map as well, where there can be several. */
  maps?: boolean;
  /** Layer of the map that the places are on. */
  look?: LayerName;
}) {
  const [open, show] = useState(-1),
    [all, more] = useState(false);
  if (!places.length) return null;
  const at = places[open];
  return (
    <div className="shots">
      <ul aria-label="場所の図">
        {(all ? places : places.slice(0, few)).map((p, i) => {
          const where = placeName(p, maps);
          return (
            <li key={p.key}>
              <button
                type="button"
                className="shot"
                onClick={() => show(i)}
                aria-label={
                  '場所の図を大きく表示する：' +
                  [p.code, where || p.text].filter(Boolean).join(' ')
                }
              >
                <Sketch place={p} name="" />
              </button>
              <span>
                {p.code && <b>{p.code} </b>}
                {where}
              </span>
            </li>
          );
        })}
      </ul>
      {!all && places.length > few && (
        <button type="button" onClick={() => more(true)}>
          残り{places.length - few}か所の図を表示する
        </button>
      )}
      <Credit places={places} />
      {at && (
        <Large
          places={places}
          at={open}
          turn={show}
          look={look}
          close={() => show(-1)}
        />
      )}
    </div>
  );
}

function Large({
  places,
  at,
  turn,
  look,
  close,
}: {
  places: Place[];
  at: number;
  turn: (at: number) => void;
  look: LayerName;
  close: () => void;
}) {
  const { openMap, map, show } = useApp();
  const [near, zoom] = useState(true);
  const place = places[at]!;
  const title = [place.code, placeName(place, true)].filter(Boolean).join(' ');
  return (
    <Dialog title={title} close={close} wide>
      <figure className="viewer">
        <Sketch
          key={place.key}
          place={place}
          name={title + 'の図。上が北'}
          near={near}
          labels
        />
        <figcaption>
          <span>{place.text}</span>
          {place.spot.candidate && (
            <span>候補の1つです。実際の場所は異なる場合があります。</span>
          )}
          <Credit places={[place]} />
        </figcaption>
      </figure>
      <div className="dialog-foot">
        <button type="button" onClick={() => zoom(!near)}>
          {near ? '広い範囲を表示する' : '拡大する'}
        </button>
        {places.length > 1 && (
          <>
            <button
              type="button"
              aria-label="前の場所"
              onClick={() => turn((at || places.length) - 1)}
            >
              <ChevronLeft />
            </button>
            <span className="viewer-count">
              {at + 1}/{places.length}
            </span>
            <button
              type="button"
              aria-label="次の場所"
              onClick={() => turn((at + 1) % places.length)}
            >
              <ChevronRight />
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => {
            if (place.map !== map) openMap(place.map.id);
            show(place.spot, look);
            close();
            go('raid');
          }}
        >
          地図で見る
        </button>
      </div>
    </Dialog>
  );
}
