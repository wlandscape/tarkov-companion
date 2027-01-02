import {
  createContext,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Runtime } from '../app/runtime';
import type { Account } from '../features/auth/Access';
import { useBrowserMaps } from '../features/map/useBrowserMaps';
import type { Remote } from '../repositories/room';
import {
  markerColors,
  markerColorOptions,
  type MarkerColor,
  type Point,
} from '../types/domain';
import type { Fix, Mode, Progress } from '../types/raid';
import { keyLayer } from './data/keys';
import { BookStore } from './data/store';
import { useCatalog } from './data/useCatalog';
import { judging, usePrefs, type LayerName, type View } from './data/usePrefs';
import { codesOf, colorsOf } from './logic/codes';
import { kappaTasks } from './logic/kappa';
import { belongsTo, rankMaps, touches } from './logic/plan';
import {
  goalDone,
  openPrerequisites,
  progressOf,
  setProgress,
  taskIndex,
  type Patch,
} from './logic/progress';
import {
  byName,
  initialsOf,
  mateLimit,
  named,
  needsOn,
  withGuests,
  without,
  type Guests,
} from './logic/team';
import { revert, same, takeBack } from './logic/undo';
import { exitOf, placesOf, stopsOf } from './logic/stops';
import { assess, statesOf, type State } from './logic/unlock';
import { colorsFor, crewOf, placesOfCrew, seenByCrew } from './room/crew';
import { useShots } from './pictures/useShots';
import { useVault } from './pictures/useVault';
import {
  mostKeys,
  mostPictures,
  mostPins,
  mostRoutes,
  type Person,
  type Signal,
} from './room/person';
import type { Topic } from './raid/topics';
import type { RoomStore } from './room/store';
import { useNews } from './room/useNews';
import type { Book } from '../types/raid';
import type { MapInfo, Task } from './types';
import { go, screenNow } from './ui/route';
import { useSearch } from './ui/useSearch';

export interface Notice {
  id: number;
  text: string;
  undo?: () => void;
  /** Brings what it is about into view. */
  look?: () => void;
}
/** What the next press on the map does. */
export interface Tool {
  kind: 'pan' | 'start' | 'pin' | 'me' | 'signal' | 'route' | 'spot' | 'align';
  /** What a signal says. */
  signal?: Signal['kind'];
  /** Task that receives a spot added by hand. */
  task?: string;
}
/** What the raid's task list and the map are narrowed to. */
export interface Filter {
  words: string;
  trader: string;
  state: State | '';
  kappa: boolean;
}
export const noFilter: Filter = {
  words: '',
  trader: '',
  state: '',
  kappa: false,
};
const keyLayers: LayerName[] = [
  'keyOwn',
  'keyTask',
  'keyRest',
  'keyRare',
  'keyGood',
  'keyLow',
];
const choosableLayers: LayerName[] = [
  ...keyLayers,
  'loot',
  'stash',
  'sure',
  'boss',
];
/**
 * Places to bring into view, and whether to open the card of the first.
 * Without places, the whole map.
 */
export interface Focus {
  points: (Point & { floor?: string })[];
  at: number;
  /** What kind of place it is, and whether its card opens. */
  layer?: LayerName;
  card?: LayerName;
}
/** The steps to an exit that are shown on the map, and since when. */
export interface ExitSteps {
  mapId: string;
  exit: string;
  at: number;
}
export interface Session {
  runtime: Runtime;
  account?: Account;
  mode: Mode;
  setMode: (mode: Mode) => void;
  /** How the team calls this player. Empty until it is entered. */
  name: string;
  setName: (name: string) => void;
  /** The color the player would like to have in a room. */
  color?: MarkerColor;
  setColor: (color: MarkerColor) => void;
  /** Whether visits start with how to use the site, and the part of it that is
   *  open now. */
  guided: boolean;
  setGuided: (on: boolean) => void;
  lesson: Topic | '';
  teach: (topic: Topic | '') => void;
  remote: Remote | null;
  /** Moves between the device copy and a room. */
  openRoom: (remote: Remote | null) => void;
  /** The room without an account, which shows plans to up to three others. */
  room: RoomStore;
}

/** Stands for the own tasks where a name of a teammate could be. */
export const me = '\0';

function useModel(session: Session) {
  const { mode, remote, account, name, color, room } = session;
  const [store] = useState(
    () =>
      new BookStore({
        mode,
        remote,
        owner: account?.userId,
        migrate: account?.admin,
      }),
  );
  useEffect(() => store.start(), [store]);
  const local = useSyncExternalStore(store.subscribe, store.get);
  const { book } = local;
  const data = useCatalog(mode);
  const { catalog } = data;
  const live = useSyncExternalStore(room.subscribe, room.get);
  /** The colors of the people in the room, and the own one. */
  const shades = useMemo(() => {
    const { people, turn } = live,
      wanted = people.map((p) => p.person.color);
    const all = colorsFor([
      ...wanted.slice(0, turn),
      color,
      ...wanted.slice(turn),
    ]);
    return { own: all[turn]!, people: all.filter((_, i) => i !== turn) };
  }, [live, color]);
  /** The other players in the room, in the order of their names. */
  const crew = useMemo(
    () =>
      live.code && catalog.tasks.length
        ? crewOf(live.people, shades.people, mode, name, catalog).sort((a, b) =>
            byName(a.name, b.name),
          )
        : [],
    [live.code, live.people, shades, mode, name, catalog],
  );
  const state = useMemo(
    () =>
      live.code
        ? {
            ...local,
            friends: crew.map((c) => c.member),
            color: shades.own,
            sharing: live.sharing,
          }
        : local,
    [local, crew, live.code, shades, live.sharing],
  );
  /** Positions are only ever set by hand, and only sent while shared. Each of
   *  them ends by itself, so this is asked for each new one. */
  const locate = (fix: Fix | null, on: boolean) => {
    room.share(on ? fix : null);
    return store.position(fix, on);
  };
  const {
    prefs,
    change: setPrefs,
    latest: latestPrefs,
  } = usePrefs(mode, account?.userId);
  /** What was chosen when the guide was opened. It is no step that the player
   *  has just done, so each such step is shown until it is passed by hand. */
  const [before, setBefore] = useState(() => ({
    prefs,
    book,
    passed: [] as string[],
  }));
  const { view } = prefs;
  const setView = useCallback(
    (part: Partial<View>) =>
      setPrefs((now) => ({ view: { ...now.view, ...part } })),
    [setPrefs],
  );
  const pictures = useBrowserMaps(account?.userId ?? 'local');
  const shots = useShots(crew),
    vault = useVault();

  const index = useMemo(() => taskIndex(catalog), [catalog]);
  const traders = useMemo(
    () => new Map(catalog.traders.map((t) => [t.id, t])),
    [catalog],
  );
  const kappa = useMemo(() => kappaTasks(catalog), [catalog]);
  const codes = useMemo(() => codesOf(catalog), [catalog]);
  const judged = judging(prefs);
  const { player, verdicts } = useMemo(
    () => assess(catalog, book, prefs.player, judged),
    [catalog, book, prefs.player, judged],
  );
  // Until a map is chosen, start with the one that offers the most tasks.
  const opened = catalog.maps.find((m) => m.id === prefs.mapId);
  const map: MapInfo | undefined =
    opened ??
    (catalog.maps.length
      ? rankMaps(catalog, verdicts, book, [])[0]!.map
      : undefined);
  // Progress changes that order, but the next visit opens the same map.
  const first = opened ? '' : (map?.id ?? '');
  useEffect(() => {
    if (first) setPrefs({ mapId: first });
  }, [first, setPrefs]);

  const mapId = map?.id ?? '';
  useEffect(() => {
    if (live.sharing && local.fix?.mapId !== mapId) room.share(null);
  }, [room, live.sharing, local.fix, mapId]);
  /** Places, keys and enemies that were put into the raid here, by id. */
  const ownSpots = useMemo(
    () => new Set(prefs.spots[mapId] ?? []),
    [prefs.spots, mapId],
  );
  /** Who else in the room wants to go where, and has been there. */
  const crewSpots = useMemo(() => placesOfCrew(crew, mapId), [crew, mapId]),
    crewSeen = useMemo(() => seenByCrew(crew, mapId), [crew, mapId]);
  const spots = useMemo(
    () => new Set([...ownSpots, ...crewSpots.keys()]),
    [ownSpots, crewSpots],
  );
  const seen = useMemo(
    () => new Set([...prefs.seen, ...crewSeen.keys()]),
    [prefs.seen, crewSeen],
  );
  const [focus, aim] = useState<Focus | null>(null);
  /** What was looked up in a list stays on the map, until its kind is
   *  switched off or it is taken back. */
  const forget = useCallback(
    (layers: readonly LayerName[]) =>
      aim((now) => (now?.layer && layers.includes(now.layer) ? null : now)),
    [],
  );
  const putSpots = useCallback(
    (ids: string[], on: boolean, at = mapId) => {
      if (!on) forget(choosableLayers);
      setPrefs((now) => {
        const rest = (now.spots[at] ?? []).filter((id) => !ids.includes(id));
        return {
          spots: { ...now.spots, [at]: on ? [...rest, ...ids] : rest },
          // What was just chosen is meant to be seen.
          ...(on && {
            muted: now.muted.filter((k) => !ids.some((id) => id.startsWith(k))),
          }),
        };
      });
    },
    [setPrefs, mapId, forget],
  );
  /** Keys that the player has, by item id. */
  const ownKeys = useMemo(() => new Set(prefs.keys), [prefs.keys]);
  const putKeys = useCallback(
    (ids: string[], on: boolean) => {
      if (!on) forget(keyLayers);
      setPrefs((now) => {
        const rest = now.keys.filter((id) => !ids.includes(id));
        if (!on) return { keys: rest };
        // A key that was just entered is meant to be seen.
        const seen: string[] = ['keyOwn', ...ids.map(keyLayer)];
        return {
          keys: [...rest, ...ids],
          hidden: now.hidden.filter((l) => !seen.includes(l)),
        };
      });
    },
    [setPrefs, forget],
  );
  /** Teammates from the room, and from links that were opened. */
  const team = useMemo(() => {
    const links = prefs.team.filter(
      (m) => !crew.some((c) => c.name === m.name),
    );
    return [
      ...links.filter((m) => !m.name),
      ...named(links).slice(0, mateLimit - crew.length),
      ...crew.map((c) => c.mate),
    ];
  }, [prefs.team, crew]);
  const mates = useMemo(() => {
    const { needs, names } = needsOn(team, mapId);
    // Somebody can also come along just for a place, or for an exit.
    const more = crew.filter(
      ({ person: { spots, exit } }) =>
        spots[mapId]?.length || (exit.title && exit.mapId === mapId),
    );
    return {
      needs,
      names: [...new Set([...names, ...more.map((c) => c.name)])].sort(byName),
    };
  }, [team, mapId, crew]);
  /** Tasks in the raid that only teammates need. */
  const guests = useMemo<Guests>(
    () =>
      new Map(
        [...mates.needs.keys()]
          .filter((id) => !progressOf(book, id).chosen)
          .map((id) => {
            // Done as soon as everybody who needs it has done it.
            const [first, ...others] = mates.needs
              .get(id)!
              .map(
                (n) => crew.find((c) => c.name === n)?.person.tasks[id] ?? [],
              );
            const done = first!.filter((g) =>
              others.every((o) => o.includes(g)),
            );
            return [id, [...new Set([...(prefs.guests[id] ?? []), ...done])]];
          }),
      ),
    [mates, crew, book, prefs.guests],
  );
  /** Whether a task is in the raid by a choice made in this browser. */
  const links = useMemo(() => needsOn(prefs.team, mapId), [prefs.team, mapId]);
  const holds = (id: string) =>
    progressOf(book, id).chosen || links.needs.has(id);
  /** The records together with the tasks of teammates. Never saved. */
  const plan = useMemo(
    () => withGuests(book, guests, catalog.tasks),
    [book, guests, catalog],
  );
  const initials = useMemo(
    () =>
      initialsOf(
        [...team.map((m) => m.name), ...crew.map((c) => c.name), name].filter(
          Boolean,
        ),
      ),
    [team, crew, name],
  );
  /** The color of everybody, by name. It goes with the letter. */
  const tints = useMemo(() => {
    const own = live.code ? shades.own : (color ?? 'amber');
    const all = new Map<string, MarkerColor>([
      [name, own],
      ...crew.map((c) => [c.name, c.color] as const),
    ]);
    // People from links take what is left.
    for (const n of [...initials.keys()].sort(byName))
      if (!all.has(n)) {
        const used = [...all.values()];
        all.set(
          n,
          markerColorOptions.find((o) => !used.includes(o)) ?? 'amber',
        );
      }
    return new Map([...all].map(([n, c]) => [n, markerColors[c].hex]));
  }, [live.code, shades, color, name, crew, initials]);
  const { person } = view,
    showPerson = (person: string) => setView({ person });
  /** Whose tasks are shown: everybody's, the own ones, or a teammate's. */
  const viewed =
    mates.names.length && (person === me || mates.names.includes(person))
      ? person
      : '';
  const shownFor = useCallback(
    (id: string) =>
      !viewed ||
      (viewed === me
        ? progressOf(book, id).chosen
        : !!mates.needs.get(id)?.includes(viewed)),
    [viewed, book, mates],
  );

  /** The places of the raid that belong to whoever is shown. */
  const shownSpots = useMemo(
    () =>
      !viewed
        ? spots
        : viewed === me
          ? ownSpots
          : new Set(
              [...crewSpots].flatMap(([id, names]) =>
                names.includes(viewed) ? [id] : [],
              ),
            ),
    [viewed, spots, ownSpots, crewSpots],
  );

  const [notices, post] = useState<Notice[]>([]);
  const notify = useCallback(
    (text: string, undo?: Notice['undo'], look?: Notice['look']) => {
      const id = Date.now() + Math.random();
      post((all) => [...all.slice(-1), { id, text, undo, look }]);
    },
    [],
  );
  /** Since when tasks close to the start are recommended, or 0. */
  const [near, advise] = useState(0);
  const [steps, setSteps] = useState<ExitSteps | null>(null);
  const dismiss = useCallback(
    (id: number) => post((all) => all.filter((n) => n.id !== id)),
    [],
  );
  const change = useCallback(
    (patch: Patch) => {
      const { raidMap, exit } = store.get().book;
      const ok = store.change(patch);
      // The records have room for one map only.
      if (ok && raidMap && raidMap !== store.get().book.raidMap)
        setPrefs((now) => ({ exits: { ...now.exits, [raidMap]: exit } }));
      return ok;
    },
    [store, setPrefs],
  );
  /** Runs something that changes the records, the settings or both, and offers
   *  to take exactly that back. Whatever was done since then stays, so it does
   *  not matter in which order things are undone. Says whether it did
   *  anything. */
  const act = useCallback(
    (text: string, run: () => void) => {
      const book = store.current(),
        { fix } = store.get(),
        prefs = latestPrefs();
      run();
      const { book: then } = store.get(),
        set = latestPrefs();
      const wrote = !same(book, then),
        turned = !same(prefs, set);
      if (!wrote && !turned) return false;
      notify(text, () => {
        const now = store.current();
        if (book.start !== null && then.start === null && now.start !== null)
          return notify(
            '次のレイドを開始しているため、前のレイドには戻せません。',
          );
        const back = revert(book, then),
          before = latestPrefs();
        if (same(back(now), now) && same(takeBack(prefs, set, before), before))
          return notify(
            'その後の操作で変更されているため、戻すものはありません。',
          );
        if (wrote && !store.change(back)) return;
        // The position goes with its raid. It comes back for this screen only.
        if (fix && !store.get().fix && book.start !== null && !then.start)
          void store.position(fix, false);
        if (turned) setPrefs((now) => takeBack(prefs, set, now));
      });
      return true;
    },
    [store, latestPrefs, notify, setPrefs],
  );
  /** The exit chosen for a map, which stays when another map gets one. */
  const exitOn = (b: Book, mapId: string, { exits } = prefs) =>
    (b.raidMap === mapId ? b.exit : exits[mapId]) ?? '';
  /** Layers that were switched off come back for what is put there by hand. */
  const reveal = useCallback(
    (layer: LayerName) =>
      setPrefs((now) =>
        now.hidden.includes(layer)
          ? { hidden: now.hidden.filter((l) => l !== layer) }
          : {},
      ),
    [setPrefs],
  );

  /** Changes a status and completes the earlier tasks it depends on. */
  function setStatus(task: Task, status: Progress['status']) {
    const earlier =
      status === 'open' ? [] : openPrerequisites(index, book, task.id);
    const patch = setProgress({
      ...Object.fromEntries(
        earlier.map((id) => [id, { status: 'done', chosen: false } as const]),
      ),
      [task.id]:
        status === 'done' && !book.start
          ? { status, chosen: false }
          : { status },
    });
    let text =
      status === 'done'
        ? '「' + task.name + '」を完了にしました。'
        : status === 'active'
          ? '「' + task.name + '」を受注中にしました。'
          : '「' + task.name + '」を未受注に戻しました。';
    if (earlier.length)
      text += '前提タスク' + earlier.length + '件も完了にしました。';
    if (status === 'done') {
      const next = assess(catalog, patch(book), prefs.player, judged).verdicts;
      const opened = [...next].filter(
        ([id, v]) =>
          v.state === 'ready' && verdicts.get(id)?.state === 'locked',
      ).length;
      if (opened) text += '新たに' + opened + '件が受注可能になりました。';
    }
    act(text, () => change(patch));
  }
  const choose = (tasks: Task[], chosen: boolean) =>
    change(
      setProgress(Object.fromEntries(tasks.map((t) => [t.id, { chosen }]))),
    );
  /** Follows tasks of teammates in the raid, or stops following them. */
  const guide = (tasks: Task[], on: boolean) =>
    setPrefs((now) => {
      const ids = tasks.map((t) => t.id);
      const guests = Object.fromEntries(
        Object.entries(now.guests).filter(([id]) => !ids.includes(id)),
      );
      if (!on) return { guests, team: without(now.team, mapId, ids) };
      const held = now.team.find((m) => !m.name),
        plan = held?.plans[mapId]?.tasks ?? [];
      return {
        guests,
        team: [
          ...now.team.filter((m) => m.name),
          {
            name: '',
            plans: {
              ...held?.plans,
              [mapId]: { tasks: [...new Set([...plan, ...ids])], at: 0 },
            },
          },
        ],
      };
    });
  /** Adds tasks to the raid, or takes them out, whosever tasks they are. */
  function put(tasks: Task[], on: boolean) {
    if (!on) {
      const own = tasks.filter((t) => !guests.has(t.id));
      // Otherwise a task that a teammate needs as well would stay in.
      if (tasks.some((t) => mates.needs.has(t.id))) guide(tasks, false);
      if (own.length) choose(own, false);
      return;
    }
    reveal('task');
    // A task that somebody in the room needs can be an own one as well.
    const own = tasks.filter((t) => !links.needs.has(t.id));
    // Somebody who has finished a task can only be helping a teammate.
    const finished = own.filter(
      (t) => progressOf(book, t.id).status === 'done',
    );
    const rest = own.filter((t) => !finished.includes(t));
    if (rest.length) choose(rest, true);
    if (finished.length) {
      guide(finished, true);
      notify(
        finished.map((t) => '「' + t.name + '」').join('') +
          'は完了済みのため、仲間のタスクとして追加しました。自分の記録は変わりません。',
      );
    }
  }

  const chosen = useMemo(
    () => catalog.tasks.filter((t) => progressOf(plan, t.id).chosen),
    [catalog, plan],
  );
  /** Chosen tasks that matter on the open map. */
  const planned = useMemo(
    () =>
      new Set(
        chosen
          .filter(
            (t) =>
              map &&
              (belongsTo(t, map.id, plan) ||
                // A finished task stays in the list until the raid is recorded.
                (plan.start !== null &&
                  plan.raidMap === map.id &&
                  touches(t, map.id, plan))),
          )
          .map((t) => t.id),
      ),
    [chosen, map, plan],
  );

  const colors = useMemo(() => colorsOf(planned, codes), [planned, codes]);

  // The words are only meant for the moment, the choices are kept.
  const [typed, type] = useState('');
  const filter = useMemo<Filter>(
    () => ({
      words: typed,
      trader: view.trader,
      // Judging can have been switched since the state was chosen.
      state: statesOf(judged).find((s) => s === view.state) ?? '',
      kappa: view.kappa,
    }),
    [typed, view.trader, view.state, view.kappa, judged],
  );
  const narrow = useCallback(
    ({ words, ...part }: Partial<Filter>) => {
      if (words !== undefined) type(words);
      if (Object.keys(part).length) setView(part);
    },
    [setView],
  );
  const words = useDeferredValue(filter.words).trim();
  const search = useSearch(catalog, traders, codes);
  const { trader, state: only, kappa: needed } = filter;
  /** Tasks that fit the filter, or null while nothing is filtered. */
  const found = useMemo(() => {
    if (!words && !trader && !only && !needed) return null;
    const matches = search(words);
    return catalog.tasks.filter(
      (t) =>
        (!trader || t.trader === trader) &&
        (!only || verdicts.get(t.id)?.state === only) &&
        (!needed || kappa.has(t.id)) &&
        matches(t),
    );
  }, [catalog, verdicts, kappa, search, words, trader, only, needed]);

  const [hot, warm] = useState(''),
    [picked, pick] = useState(''),
    [asked, setAsked] = useState<{ task: string; at: number } | null>(null);
  // What the pointer is on in a list stands out on the map. One listener for
  // the page: a row that goes away under the pointer never says it was left.
  useEffect(() => {
    const over = (e: Event) =>
      warm(
        (e.target instanceof Element &&
          e.target.closest<HTMLElement>('[data-warm]')?.dataset.warm) ||
          '',
      );
    const page = document.documentElement;
    const out = () => warm('');
    page.addEventListener('pointerover', over);
    page.addEventListener('pointerleave', out);
    return () => {
      page.removeEventListener('pointerover', over);
      page.removeEventListener('pointerleave', out);
    };
  }, []);
  /** Opens a task in the list because its mark was pressed on the map. */
  const ask = useCallback((task: string) => {
    setAsked(task ? { task, at: Date.now() } : null);
    if (task) pick(task);
  }, []);
  const [pane, turn] = useState<'plan' | 'map'>('plan'),
    [tool, setTool] = useState<Tool>({ kind: 'pan' });
  const openRoute = useCallback(
    (route: string) => setView({ route }),
    [setView],
  );
  /** Moves the map to some places without leaving the plan on a phone. */
  const look = useCallback((points: Focus['points']) => {
    if (points.length) aim({ points, at: Date.now() });
  }, []);
  /** Lays the steps to an exit over the map, with their pictures, and brings all
   *  of their places into view. Goes away for an exit that has none. */
  const lead = (title: string, at: MapInfo) => {
    const exit = exitOf(at, title),
      stops = stopsOf(at, exit);
    setSteps(
      stops.length ? { mapId: at.id, exit: title, at: Date.now() } : null,
    );
    if (!stops.length || at.id !== mapId) return;
    const places = placesOf(stops, exit!);
    setPrefs((now) =>
      now.floor && places.some((p) => (p.floor ?? now.floor) !== now.floor)
        ? { floor: '' }
        : {},
    );
    turn('map');
    look(places);
  };
  const setExit = (exit: string, at: MapInfo) => {
    if (exit)
      setPrefs((now) => ({ muted: now.muted.filter((k) => k !== 'exit') }));
    lead(exit, at);
    return change((b) => ({
      ...b,
      exit,
      raidMap: at.id,
      minutes: b.raidMap === at.id ? b.minutes : at.minutes,
    }));
  };
  /** Shows the whole map again, on all floors. */
  const survey = useCallback(() => aim({ points: [], at: Date.now() }), []);
  /** Brings a place into view from any screen, with its card. The rest of its
   *  layer appears as well, unless only this place was asked for. */
  const show = useCallback(
    (
      place: Focus['points'][number] | Focus['points'],
      layer?: LayerName,
      only = false,
    ) => {
      const points = Array.isArray(place) ? place : [place];
      turn('map');
      if (!only)
        setPrefs((now) => ({ hidden: now.hidden.filter((l) => l !== layer) }));
      aim({
        points,
        at: Date.now(),
        layer,
        card: points.length === 1 ? layer : undefined,
      });
      if (screenNow() !== 'raid') go('raid');
    },
    [setPrefs],
  );
  const openMap = useCallback(
    (id: string) => {
      aim(null);
      setPrefs(({ view }) => ({
        mapId: id,
        floor: '',
        // The list of keys goes along, unless it is the one of all maps.
        view:
          view.keys.map === 'all'
            ? view
            : { ...view, keys: { ...view.keys, map: '' } },
      }));
    },
    [setPrefs],
  );

  /** The own pins and routes that the others can see, which is not more than
   *  a room takes. */
  const sent = useMemo(() => {
    const pick = <T extends { id: string }>(all: T[], most: number) => {
      const chosen = all.filter((x) => live.shown.includes(x.id));
      return [chosen.slice(0, most), chosen.slice(most)] as const;
    };
    const [pins, morePins] = pick(book.pins, mostPins),
      [routes, moreRoutes] = pick(book.routes, mostRoutes);
    return {
      pins,
      routes,
      ids: new Set([...pins, ...routes].map((x) => x.id)),
      over: [...morePins, ...moreRoutes].map((x) => x.id),
    };
  }, [book.pins, book.routes, live.shown]);
  // Otherwise one of them would be sent unasked once another one is gone.
  useEffect(() => {
    if (sent.over.length) room.show(sent.over, false);
  }, [room, sent]);
  const ownExit = exitOn(book, mapId);
  /** What the others get to see, and what of it is too much to send. */
  const [shared, unsent] = useMemo(() => {
    const unsent: string[] = [];
    /** What was added last is of the most use to the others. */
    const last = (all: string[], what: string) => {
      const more = all.length - mostKeys;
      if (more > 0) unsent.push(what + more + '件');
      return more > 0 ? all.slice(-mostKeys) : all;
    };
    const person: Omit<Person, 'fix' | 'signals'> = {
      name,
      mode,
      mapId,
      raid:
        book.start === null
          ? null
          : { mapId: book.raidMap, start: book.start, minutes: book.minutes },
      // The one for the open map, once the raid is not running yet.
      exit:
        book.start === null && ownExit
          ? { mapId, title: ownExit }
          : { mapId: book.raidMap, title: book.exit },
      tasks: Object.fromEntries(
        catalog.tasks
          .filter((t) => progressOf(book, t.id).chosen)
          .map((t) => [
            t.id,
            t.goals.filter((g) => goalDone(book, t, g)).map((g) => g.id),
          ]),
      ),
      // Nothing tells the others about these unless the player wants that.
      held: live.held
        ? last(
            catalog.tasks
              .filter((t) => {
                const p = progressOf(book, t.id);
                return p.status === 'active' && !p.chosen;
              })
              .map((t) => t.id),
            '受注中のタスク',
          )
        : [],
      done: live.finished
        ? catalog.tasks
            .filter((t) => progressOf(book, t.id).status === 'done')
            .map((t) => t.id)
        : null,
      color,
      spots: Object.fromEntries(
        Object.entries(prefs.spots).map(([id, all]) => [
          id,
          last(
            all,
            (catalog.maps.find((m) => m.id === id)?.name ?? '') + 'で回る地点',
          ),
        ]),
      ),
      seen: last(prefs.seen, 'チェックを付けた地点'),
      pins: sent.pins,
      routes: sent.routes,
      pictures: [...shots.own, ...shots.list].slice(0, mostPictures),
    };
    return [person, unsent] as const;
  }, [
    name,
    mode,
    mapId,
    ownExit,
    book,
    catalog,
    prefs,
    shots.own,
    shots.list,
    live.held,
    live.finished,
    sent,
    color,
  ]);
  useEffect(() => {
    if (live.code && name && catalog.tasks.length) room.tell(shared);
  }, [room, live.code, name, catalog, shared]);
  /** A friend calls from somewhere, maybe from another map. */
  const answer = useCallback(
    (to: Signal) => {
      if (to.mapId !== mapId) openMap(to.mapId);
      show(to);
    },
    [mapId, openMap, show],
  );
  useNews(crew, room.joined, mapId, catalog, notify, answer);
  /** Whether the others can see a pin or route. A room knows only its own. */
  const isShared = (x: { id: string; shared: boolean }) =>
    live.code ? sent.ids.has(x.id) : !!remote && x.shared;

  return {
    ...session,
    teach: (topic: Topic | '') => {
      setBefore({ prefs, book, passed: [] });
      session.teach(topic);
    },
    before,
    pass: (step: string) =>
      setBefore((b) => ({ ...b, passed: [...b.passed, step] })),
    live,
    crew,
    crewSpots,
    crewSeen,
    ownSpots,
    seen,
    team,
    holds,
    locate,
    /** Whether pins, routes and positions can be shown to anybody. */
    together: !!remote || !!live.code,
    isShared,
    sent,
    unsent,
    store,
    state,
    book,
    plan,
    codes,
    /** Outline of each task in the raid. */
    colors,
    mates,
    guests,
    initials,
    tints,
    shades,
    viewed,
    showPerson,
    shownFor,
    data,
    catalog,
    index,
    traders,
    kappa,
    player,
    verdicts,
    judged,
    prefs,
    setPrefs,
    view,
    setView,
    ownKeys,
    putKeys,
    /** Pictures of maps that were loaded into this browser. */
    pictures,
    /** Pictures of places, by their links. */
    shots,
    /** Pictures of the wiki, for those with the password. */
    vault,
    map,
    notices,
    near,
    advise,
    steps,
    setSteps,
    lead,
    notify,
    dismiss,
    change,
    act,
    exitOn,
    setExit,
    reveal,
    setStatus,
    choose,
    guide,
    put,
    chosen,
    planned,
    spots,
    shownSpots,
    putSpots,
    filter,
    narrow,
    found,
    asked,
    ask,
    hot,
    focus,
    forget,
    look,
    survey,
    show,
    picked,
    pick,
    pane,
    turn,
    tool,
    setTool,
    routeId: view.route,
    openRoute,
    openMap,
  };
}
type Model = ReturnType<typeof useModel>;
const Context = createContext<Model | null>(null);

export function Provider({
  session,
  children,
}: {
  session: Session;
  children: ReactNode;
}) {
  return <Context value={useModel(session)}>{children}</Context>;
}
export function useApp() {
  const model = useContext(Context);
  if (!model) throw Error('Provider is missing');
  return model;
}
