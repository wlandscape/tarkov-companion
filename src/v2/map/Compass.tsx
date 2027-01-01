import { RotateCw } from 'lucide-react';

const points = ['北', '東', '南', '西'];
const sides = ['上', '右', '下', '左'];

/** Shows where north is. Pressing it turns the map by a quarter. */
export function Compass({ north, turn }: { north: number; turn?: () => void }) {
  const side = sides[Math.round(north / 90) % 4]!;
  const at = (i: number, far: number) => {
    const angle = ((north + i * 90) * Math.PI) / 180;
    return {
      left: 32 + Math.sin(angle) * far + 'px',
      top: 32 - Math.cos(angle) * far + 'px',
    };
  };
  return (
    <button
      type="button"
      className="compass"
      aria-label={'方位：北は画面の' + side + '。地図を90度回す'}
      title={turn && '地図を90度回す'}
      disabled={!turn}
      onClick={turn}
    >
      {points.map((p, i) => (
        <span key={p} style={at(i, 21)}>
          {p}
        </span>
      ))}
      <i style={{ rotate: north + 'deg' }} />
      <RotateCw />
    </button>
  );
}
