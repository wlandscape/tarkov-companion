import { useApp } from '../context';
import {
  layerNames,
  type Kind,
  type LayerName,
  type Prefs,
} from '../data/usePrefs';
import { useExit } from './choice';
import { keyOn, sideOf, useChoices, usePresent, useThings } from './things';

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
    layers: ['keyOwn', 'keyTask', 'keyRare', 'keyGood', 'keyLow'],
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
const classes: LayerName[] = ['keyRare', 'keyGood', 'keyLow'];
/** All of a kind, only the chosen ones, or nothing. */
export type Amount = 'all' | 'mine' | 'none';

const without = (list: string[], ...drop: string[]) =>
  list.filter((x) => !drop.includes(x));
const join = (...lists: string[][]) => [...new Set(lists.flat())];

/** Which marks the map shows, and how to change that. */
export function useShown() {
  const { prefs, setPrefs, plan, notify, forget } = useApp();
  const choices = useChoices(),
    present = usePresent(),
    things = useThings(),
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
  const doors = things.filter((t) => t.look === 'key' && t.spots.length);
  /** What the switch of a key layer is about. */
  const keysIn = (l: LayerName) =>
    doors.filter((t) =>
      classes.includes(l) ? !t.urgent && t.layers.includes(l) : sideOf(t) === l,
    );
  /** Whether a layer that is switched on puts anything on the map. */
  const live = (l: LayerName) =>
    visible(l) &&
    (kindOf[l] !== 'key' || keysIn(l).some((t) => keyOn(t, visible)));
  const amount = (kind: Kind): Amount =>
    !narrow(kind) && here(kind).some(live)
      ? 'all'
      : count(kind) && !muted(kind)
        ? 'mine'
        : 'none';
  const strange = (c: (typeof choices)[number]) =>
    c.thing?.look === 'key' && !c.thing.own;
  /** Of the keys, the map shows the ones that the player has, and no others.
   *  This is no setting of its own, so it always agrees with the switches. */
  const owned =
    visible('keyOwn') &&
    !visible('keyTask') &&
    !visible('keyRest') &&
    classes.every(visible) &&
    !narrow('key') &&
    (muted('key') || !choices.some(strange));
  const change =
    (kind: Kind, to: Amount) =>
    (now: Prefs): Partial<Prefs> => {
      const { layers } = kinds[kind];
      return {
        hidden:
          to === 'all'
            ? without(
                now.hidden,
                ...layers,
                ...(kind === 'key' ? ['keyOwn'] : []),
              )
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
  /** What was looked up before goes as well, or nothing would seem to happen. */
  const drop = (l: LayerName | undefined) => {
    const kind = l && kindOf[l];
    if (l)
      forget(
        kind
          ? (Object.keys(kindOf) as LayerName[]).filter(
              (o) => kindOf[o] === kind,
            )
          : [l],
      );
  };
  /** The chosen keys keep the others out, but not the ones that are needed. */
  const apart = (l: LayerName) =>
    narrow('key') && keysIn(l).some((t) => !t.urgent);
  /** What else has to change for a key layer to appear. */
  const keyParts = (l: LayerName) => {
    const mine = keysIn(l);
    if (classes.includes(l)) {
      const ready = mine.some((t) => visible(sideOf(t)));
      return {
        off: apart(l) || !ready ? without(classes, l) : [],
        on: ready ? [] : [mine.some((t) => t.own) ? 'keyOwn' : 'keyRest'],
      };
    }
    return {
      off: apart(l) && l === 'keyOwn' ? ['keyRest'] : [],
      on: mine.some((t) => t.urgent || t.layers.some(visible))
        ? []
        : mine.flatMap((t) => t.layers),
    };
  };
  return {
    count,
    narrow,
    muted,
    amount,
    /** Whether the open map has anything of it. */
    has: (kind: Kind) => here(kind).length > 0 || count(kind) > 0,
    owned,
    /** How many of the keys that the player has open something here. */
    owns: doors.filter((t) => t.own).length,
    /** Needed keys that are missing. */
    lacks: keysIn('keyTask').length,
    /** Whether keys are on the map that the player does not have. */
    strangers:
      !owned &&
      doors.some(
        (t) => !t.own && (keyOn(t, visible) || (t.chosen && !muted('key'))),
      ),
    onlyOwned: () => {
      drop('keyOwn');
      setPrefs((now) => ({
        hidden: without(
          join(now.hidden, ['keyTask', 'keyRest']),
          'keyOwn',
          ...classes,
        ),
        // Chosen keys that are missing stay away, also in the raid.
        muted: join(now.muted, ['key']),
        only: { ...now.only, key: false },
      }));
    },
    set: (kind: Kind, to: Amount) => {
      if (to !== 'all') drop(kinds[kind].sign);
      setPrefs(change(kind, to));
    },
    /** Switches the chosen ones, whatever the others do. */
    mute: (kind: Kind, on: boolean) => {
      if (on) drop(kinds[kind].sign);
      setPrefs((now) => ({
        muted: [...without(now.muted, kind), ...(on ? [kind] : [])],
      }));
    },
    /** Whether the others of a layer are on the map. */
    layer: (l: LayerName) => {
      const kind = kindOf[l];
      return live(l) && !(kind === 'key' ? apart(l) : kind && narrow(kind));
    },
    switchLayer: (l: LayerName, on: boolean) => {
      const kind = kindOf[l];
      // Only what was asked for appears, not all that the chosen ones kept out.
      const { off, on: more } =
        kind === 'key'
          ? keyParts(l)
          : {
              off:
                kind && narrow(kind)
                  ? [
                      ...kinds[kind].layers,
                      ...(kind === 'exit' ? ['scav'] : []),
                    ]
                  : [],
              on: [],
            };
      if (!on) drop(l);
      setPrefs((now) =>
        on
          ? {
              hidden: without(join(now.hidden, off), l, ...more),
              ...(kind &&
                (kind === 'key' ? apart(l) : narrow(kind)) && {
                  only: only(now, kind, false),
                }),
            }
          : { hidden: join(now.hidden, [l]) },
      );
    },
    /** Layers without anything to choose, all at once. */
    switchLayers: (layers: LayerName[], on: boolean) => {
      if (!on) layers.forEach(drop);
      setPrefs((now) => ({
        hidden: on ? without(now.hidden, ...layers) : join(now.hidden, layers),
      }));
    },
    /** Takes everything like one mark off the map. */
    hide: (l: LayerName) => {
      const { hidden, muted, only, rest } = prefs,
        kind = l === 'scav' ? undefined : kindOf[l];
      drop(l);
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
