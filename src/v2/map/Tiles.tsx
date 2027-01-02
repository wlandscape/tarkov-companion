import type { CSSProperties } from 'react';
import { Icon } from '../ui/parts';
import type { Tile } from './glyphs';

/** A mark with coloured squares in a list, as it looks on the map. */
export function Tiles({
  look,
  tiles,
  color,
  dashed,
}: {
  look:
    | 'exit'
    | 'transit'
    | 'lever'
    | 'key'
    | 'foe'
    | 'hazard'
    | 'closed'
    | 'loot'
    | 'landmark'
    | 'gate';
  tiles: Tile[];
  color: string;
  dashed?: boolean;
}) {
  return (
    <span
      className={'still tiles mark-' + look + (dashed ? ' dashed' : '')}
      style={{ '--mark': color } as CSSProperties}
    >
      {tiles.map((t, i) => (
        <i
          key={i}
          className={
            'tile' + (t.dark ? ' dark' : '') + (t.text ? ' written' : '')
          }
          style={{ '--tile': t.color } as CSSProperties}
        >
          {t.text ?? <Icon name={t.glyph} />}
        </i>
      ))}
    </span>
  );
}
