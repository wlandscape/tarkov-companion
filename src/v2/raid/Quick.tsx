import { useApp } from '../context';
import type { LayerName } from '../data/usePrefs';
import { useExit } from './choice';
import { Sign } from './Sign';
import { useAlone, useChoices, usePresent } from './things';

/** What is switched most often while playing. One button may stand for several
 *  layers; the list has them one by one. */
const groups: {
  name: string;
  sign: LayerName;
  layers: LayerName[];
  /** The kind of thing that can be put into the raid. */
  look?: string;
}[] = [
  { name: '脱出', sign: 'exit', layers: ['exit'] },
  { name: '漁る場所', sign: 'loot', layers: ['loot'], look: 'loot' },
  { name: 'スタッシュ', sign: 'stash', layers: ['stash'], look: 'stash' },
  {
    name: '鍵',
    sign: 'keyTask',
    layers: ['keyTask', 'keyRare', 'keyGood', 'keyLow'],
    look: 'key',
  },
  { name: 'レバー', sign: 'lever', layers: ['lever'] },
  { name: '敵', sign: 'sure', layers: ['sure', 'boss'], look: 'foe' },
  { name: '危険', sign: 'hazard', layers: ['hazard', 'closed'] },
];

/** Switches above the map, for when the list of layers is closed. Every press
 *  changes what the map shows: all of a kind, or just what was chosen. */
export function Quick() {
  const { prefs, setPrefs } = useApp();
  const alone = useAlone(),
    choices = useChoices(),
    present = usePresent(),
    exit = useExit();
  return (
    <div className="quick" role="group" aria-label="地図の表示の切り替え">
      {groups.map(({ name, sign, layers, look }) => {
        const here = layers.filter(present),
          on = here.some((l) => !prefs.hidden.includes(l));
        const chosen =
          sign === 'exit'
            ? Number(!!exit)
            : choices.filter((c) => (c.thing?.look ?? 'stash') === look).length;
        // The others of its kind are left out because of the chosen ones.
        const narrow =
          chosen > 0 &&
          (sign === 'exit'
            ? !prefs.otherExits
            : alone && !prefs.widened.includes(look!));
        const all = on && !narrow;
        const press = () =>
          setPrefs((now) => {
            const others = now.widened.filter((k) => k !== look);
            if (!all)
              return {
                hidden: now.hidden.filter((l) => !layers.some((x) => x === l)),
                ...(narrow &&
                  (sign === 'exit'
                    ? { otherExits: true }
                    : { widened: [...others, look!] })),
              };
            // Back to the chosen ones.
            if (chosen && sign === 'exit') return { otherExits: false };
            if (chosen && alone) return { widened: others };
            return { hidden: [...new Set([...now.hidden, ...layers])] };
          });
        return (
          <button
            key={sign}
            type="button"
            aria-pressed={all}
            disabled={!here.length}
            title={
              !here.length
                ? name === '鍵'
                  ? '必要な鍵や持っている鍵は、このマップにありません'
                  : 'このマップにはありません'
                : all
                  ? chosen
                    ? '選んだものだけを表示する'
                    : name + 'を隠す'
                  : name + 'をすべて表示する'
            }
            onClick={press}
          >
            <Sign layer={sign} />
            {name}
            {!all && chosen > 0 && (
              <small>
                <span className="hidden-text">選んだものを表示中：</span>
                {chosen}
              </small>
            )}
          </button>
        );
      })}
    </div>
  );
}
