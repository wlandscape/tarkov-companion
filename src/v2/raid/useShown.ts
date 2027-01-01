import { useApp } from '../context';
import {
  layerNames,
  type Kind,
  type LayerName,
  type Prefs,
} from '../data/usePrefs';
import { useExit } from './choice';
import { useChoices, usePresent } from './things';

/** What can be put into the raid one by one. The map shows the chosen ones of a
 *  kind and the others apart from each other. */
export const kinds: Record<
  Kind,
  {
    name: string;
    /** The switch for the chosen ones. */
    mine: string;
    sign: LayerName;
    layers: LayerName[];
  }
> = {
  exit: {
    name: '脱出地点',
    mine: '選んだ脱出地点',
    sign: 'exit',
    layers: ['exit'],
  },
  loot: {
    name: '漁る場所',
    mine: '追加した漁る場所',
    sign: 'loot',
    layers: ['loot'],
  },
  stash: {
    name: 'スタッシュ',
    mine: '追加したスタッシュ',
    sign: 'stash',
    layers: ['stash'],
  },
  key: {
    name: '鍵',
    mine: '持ち物に入れた鍵',
    sign: 'keyTask',
    layers: ['keyTask', 'keyRare', 'keyGood', 'keyLow'],
  },
  foe: {
    name: '敵',
    mine: '追加した敵',
    sign: 'sure',
    layers: ['sure', 'boss'],
  },
};
const kindOf: Partial<Record<LayerName, Kind>> = {
  scav: 'exit',
  keyRest: 'key',
  ...Object.fromEntries(
    Object.entries(kinds).flatMap(([kind, { layers }]) =>
      layers.map((l) => [l, kind]),
    ),
  ),
};
/** All of a kind, only the chosen ones, or nothing. */
export type Amount = 'all' | 'mine' | 'none';

const without = (list: string[], ...drop: string[]) =>
  list.filter((x) => !drop.includes(x));
const join = (...lists: string[][]) => [...new Set(lists.flat())];

/** Which marks the map shows, and how to change that. */
export function useShown() {
  const { prefs, setPrefs, plan, notify } = useApp();
  const choices = useChoices(),
    present = usePresent(),
    exit = useExit();
  const count = (kind: Kind) =>
    kind === 'exit'
      ? Number(!!exit)
      : choices.filter((c) => (c.thing?.look ?? 'stash') === kind).length;
  const visible = (l: LayerName) => !prefs.hidden.includes(l);
  /** An exit is chosen to go there. The rest matters more in the raid. */
  const usual = (kind: Kind) => kind === 'exit' || plan.start !== null;
  /** Keeps only what differs, so that the next raid starts like the others. */
  const only = (now: Prefs, kind: Kind, on: boolean) => {
    const rest = Object.entries(now.only).filter(([k]) => k !== kind);
    return Object.fromEntries(
      on === usual(kind) ? rest : [...rest, [kind, on]],
    );
  };
  /** The others are left out because of the chosen ones. */
  const narrow = (kind: Kind) =>
    count(kind) > 0 && (prefs.only[kind] ?? usual(kind));
  const muted = (kind: Kind) => prefs.muted.includes(kind);
  const here = (kind: Kind) => kinds[kind].layers.filter((l) => present(l));
  const amount = (kind: Kind): Amount =>
    !narrow(kind) && here(kind).some(visible)
      ? 'all'
      : count(kind) && !muted(kind)
        ? 'mine'
        : 'none';
  const change =
    (kind: Kind, to: Amount) =>
    (now: Prefs): Partial<Prefs> => {
      const { layers } = kinds[kind];
      return {
        hidden:
          to === 'all'
            ? without(now.hidden, ...layers)
            : to === 'none'
              ? join(now.hidden, layers)
              : now.hidden,
        muted: [
          ...without(now.muted, kind),
          // What teammates choose later is not to get lost.
          ...(to === 'none' && count(kind) ? [kind] : []),
        ],
        // Without a choice there is nothing to keep apart yet.
        only:
          to === 'none' || !count(kind)
            ? now.only
            : only(now, kind, to === 'mine'),
      };
    };
  return {
    count,
    narrow,
    muted,
    amount,
    /** Whether the open map has anything of it. */
    has: (kind: Kind) => here(kind).length > 0 || count(kind) > 0,
    set: (kind: Kind, to: Amount) => setPrefs(change(kind, to)),
    /** Switches the chosen ones, whatever the others do. */
    mute: (kind: Kind, on: boolean) =>
      setPrefs((now) => ({
        muted: [...without(now.muted, kind), ...(on ? [kind] : [])],
      })),
    /** Whether the others of a layer are on the map. */
    layer: (l: LayerName) => {
      const kind = kindOf[l];
      return visible(l) && !(kind && narrow(kind));
    },
    switchLayer: (l: LayerName, on: boolean) => {
      const kind = kindOf[l];
      // Only what was asked for appears, not all that the chosen ones kept out.
      const rest =
        kind && narrow(kind) && l !== 'keyRest'
          ? [...kinds[kind].layers, ...(kind === 'exit' ? ['scav'] : [])]
          : [];
      setPrefs((now) =>
        on
          ? {
              hidden: without(join(now.hidden, rest), l),
              ...(kind && narrow(kind) && { only: only(now, kind, false) }),
            }
          : { hidden: join(now.hidden, [l]) },
      );
    },
    /** Layers without anything to choose, all at once. */
    switchLayers: (layers: LayerName[], on: boolean) =>
      setPrefs((now) => ({
        hidden: on ? without(now.hidden, ...layers) : join(now.hidden, layers),
      })),
    /** Takes everything like one mark off the map. */
    hide: (l: LayerName) => {
      const { hidden, muted, only, rest } = prefs,
        kind = l === 'scav' ? undefined : kindOf[l];
      setPrefs(
        l === 'rest'
          ? { rest: false }
          : kind
            ? change(kind, 'none')
            : (now) => ({ hidden: join(now.hidden, [l]) }),
      );
      notify(
        '「' +
          (kind ? kinds[kind].name : layerNames[l]) +
          '」を地図に表示しないようにしました。',
        () => setPrefs({ hidden, muted, only, rest }),
      );
    },
  };
}
