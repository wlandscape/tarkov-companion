import { Type } from 'lucide-react';
import type { LayerName } from '../data/usePrefs';
import { looks } from '../map/glyphs';
import { Tiles } from '../map/Tiles';
import { Icon } from '../ui/parts';
import { layerTiles } from './things';

/** The mark of a layer as it looks on the map. */
export function Sign({ layer }: { layer: LayerName }) {
  if (layer === 'place')
    return (
      <span className="layer-sign">
        <Type />
      </span>
    );
  if (layer === 'stash')
    return (
      <span className="layer-sign">
        <i className="mark-stash barrel" />
        <i className="mark-stash crate" />
      </span>
    );
  if (['task', 'active', 'rest', 'route'].includes(layer))
    return (
      <span className="layer-sign">
        <b className={'sign-' + layer}>
          {{ task: 'S1', route: '1' }[layer as string]}
        </b>
      </span>
    );
  // They have no mark of their own. The rows below show the classes.
  if (layer === 'keyOwn' || layer === 'keyRest')
    return <span className="layer-sign" />;
  const tiles = layerTiles[layer];
  if (tiles)
    return (
      <span className="layer-sign">
        <Tiles {...tiles} />
      </span>
    );
  const [name, color] = looks[layer as keyof typeof looks];
  return (
    <span className="layer-sign" style={{ color }}>
      <Icon name={name} />
    </span>
  );
}
