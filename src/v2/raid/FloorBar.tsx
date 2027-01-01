import { floors as levels } from '../../types/raid';
import { useApp } from '../context';
import { Segmented } from '../ui/parts';
import { thingOn, type Thing } from './things';
import { useFloor } from './useFloor';

/** Floors on which some of the things are. */
const floorsOfThings = (things: Thing[], mapId: string) => {
  const used = new Set(
    things.flatMap((t) =>
      t.levels
        ? Object.keys(t.levels)
        : t.spots.flatMap((s) => (s.mapId === mapId && s.floor) || []),
    ),
  );
  return levels.filter((f) => used.has(f));
};

/** The floor above a list. It is the one of the map, so both change together. */
export function FloorBar({ things }: { things: Thing[] }) {
  const { map } = useApp();
  const { floor, separate, choose } = useFloor();
  const used = floorsOfThings(things, map!.id);
  const all = levels.filter((f) => used.includes(f) || f === floor);
  if (used.length < 2) return null;
  return (
    <div className="floor-bar">
      <span className="field-name">階（地図と連動）</span>
      <Segmented
        label="一覧と地図の階"
        value={floor}
        options={[
          ...(separate ? [] : [['', 'すべて'] as const]),
          ...all.map((f) => [f, f] as const),
        ]}
        change={choose}
      />
    </div>
  );
}

/** Brings the floor of something that was just chosen into view. */
export function useFollow() {
  const { map } = useApp();
  const { floor, choose } = useFloor();
  return (t: Thing) => {
    if (thingOn(t, floor, map!.id)) return;
    const [to] = floorsOfThings([t], map!.id);
    if (to) choose(to);
  };
}
