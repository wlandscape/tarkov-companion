import { layerNames, type Kind, type LayerName } from '../data/usePrefs';
import { Sign } from './Sign';
import { usePresent } from './things';
import { kinds, useShown, type Amount } from './useShown';

/** What is switched most often while playing. The list has every layer. */
const groups: (Kind | LayerName[])[] = [
  'exit',
  'loot',
  'stash',
  'key',
  ['lever'],
  'foe',
  ['hazard', 'closed'],
];
const names: Partial<Record<LayerName, string>> = {
  exit: '脱出',
  lever: 'レバー',
  hazard: '危険',
};

/** Switches above the map, for when the list of layers is closed. Where
 *  something was chosen, every press goes on from the chosen ones to all of
 *  them, to none, and back. Before none, keys stop at the ones in possession. */
export function Quick() {
  const shown = useShown(),
    present = usePresent();
  return (
    <div className="quick" role="group" aria-label="地図の表示の切り替え">
      {groups.map((group) => {
        const kind = typeof group === 'string' ? group : undefined,
          layers = typeof group === 'string' ? kinds[group].layers : group,
          sign = kind ? kinds[kind].sign : layers[0]!,
          name = names[sign] ?? (kind ? kinds[kind].name : layerNames[sign]);
        const here = layers.filter((l) => present(l)),
          chosen = kind ? shown.count(kind) : 0;
        const now: Amount = kind
          ? shown.amount(kind)
          : here.some(shown.layer)
            ? 'all'
            : 'none';
        const owned = kind === 'key' && now === 'all' && shown.owned;
        const next: Amount | 'owned' =
          now === 'mine' && here.length
            ? 'all'
            : kind === 'key' && now === 'all' && shown.owns && shown.strangers
              ? 'owned'
              : now !== 'none'
                ? 'none'
                : chosen
                  ? 'mine'
                  : 'all';
        const ready = here.length > 0 || chosen > 0;
        return (
          <button
            key={sign}
            type="button"
            aria-pressed={now !== 'none'}
            className={now}
            disabled={!ready}
            title={
              ready
                ? {
                    all: name + 'をすべて表示する',
                    mine: '選んだものだけを表示する',
                    owned: '持っている鍵のみを表示する',
                    none: name + 'を隠す',
                  }[next]
                : kind === 'key'
                  ? '必要な鍵や持っている鍵は、このマップにありません'
                  : 'このマップにはありません'
            }
            onClick={() => {
              if (next === 'owned') shown.setOwned(true);
              else if (kind) shown.set(kind, next);
              else shown.switchLayers(layers, next === 'all');
            }}
          >
            <Sign layer={sign} />
            {name}
            {owned && shown.owns > 0 && (
              <small>
                <span className="hidden-text">持っている鍵のみを表示中：</span>
                所持
              </small>
            )}
            {now === 'mine' && (
              <small>
                <span className="hidden-text">選んだものだけを表示中：</span>
                {chosen}
              </small>
            )}
          </button>
        );
      })}
    </div>
  );
}
