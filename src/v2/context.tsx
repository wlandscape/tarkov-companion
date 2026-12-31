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
import type { Point } from '../types/domain';
import type { Mode, Progress } from '../types/raid';
import { BookStore } from './data/store';
import { useCatalog } from './data/useCatalog';
import { judging, usePrefs, type LayerName } from './data/usePrefs';
import { codesOf, withGuests } from './logic/codes';
import { kappaTasks } from './logic/kappa';
import { belongsTo, rankMaps, touches } from './logic/plan';
import {
  openPrerequisites,
  progressOf,
  revertProgress,
  setProgress,
  taskIndex,
  type Patch,
} from './logic/progress';
import { assess, type State } from './logic/unlock';
import type { MapInfo, Task } from './types';
import { go, screenNow } from './ui/route';
import { useSearch } from './ui/useSearch';

export interface Notice {
  id: number;
  text: string;
  undo?: Patch;
}
/** What the next press on the map does. */
export interface Tool {
  kind: 'pan' | 'pin' | 'me' | 'route' | 'spot' | 'align';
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
/**
 * Places to bring into view, and whether to open the card of the first.
 * Without places, the whole map.
 */
export interface Focus {
  points: (Point & { floor?: string })[];
  at: number;
  card?: LayerName;
}
export interface Session {
  runtime: Runtime;
  account?: Account;
  mode: Mode;
  setMode: (mode: Mode) => void;
  remote: Remote | null;
  /** Moves between the device copy and a room. */
  openRoom: (remote: Remote | null) => void;
}

function useModel(session: Session) {
  const { mode, remote, account } = session;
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
  const state = useSyncExternalStore(store.subscribe, store.get);
  const { book } = state;
  const data = useCatalog(mode);
  const { catalog } = data;
  const { prefs, change: setPrefs } = usePrefs(mode, account?.userId);
  const pictures = useBrowserMaps(account?.userId ?? 'local');

  const index = useMemo(() => taskIndex(catalog), [catalog]);
  const traders = useMemo(
    () => new Map(catalog.traders.map((t) => [t.id, t])),
    [catalog],
  );
  const kappa = useMemo(() => kappaTasks(catalog), [catalog]);
  const codes = useMemo(() => codesOf(catalog), [catalog]);
  /** The records together with the tasks of teammates. Never saved. */
  const plan = useMemo(
    () => withGuests(book, prefs.guests, catalog.tasks),
    [book, prefs.guests, catalog],
  );
  const judged = judging(prefs);
  const { player, verdicts } = useMemo(
    () => assess(catalog, book, prefs.player, judged),
    [catalog, book, prefs.player, judged],
  );
  // Until a map is chosen, start with the one that offers the most tasks.
  const [firstMap, keep] = useState<MapInfo>();
  if (!firstMap && catalog.maps.length)
    keep(rankMaps(catalog, verdicts, book, [])[0]!.map);
  const map: MapInfo | undefined =
    catalog.maps.find((m) => m.id === (prefs.mapId || firstMap?.id)) ??
    catalog.maps[0];

  const [notices, post] = useState<Notice[]>([]);
  const notify = useCallback((text: string, undo?: Patch) => {
    const id = Date.now() + Math.random();
    post((all) => [...all.slice(-1), { id, text, undo }]);
  }, []);
  const dismiss = useCallback(
    (id: number) => post((all) => all.filter((n) => n.id !== id)),
    [],
  );
  const change = useCallback(
    (patch: Patch, text?: string, undo?: Patch) => {
      const ok = store.change(patch);
      if (ok && text) notify(text, undo);
      return ok;
    },
    [store, notify],
  );

  /** Changes a status and completes the earlier tasks it depends on. */
  function setStatus(task: Task, status: Progress['status']) {
    const before = book,
      earlier =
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
    if (prefs.guests[task.id]) guide([task], false);
    change(patch, text, revertProgress(before, [task.id, ...earlier]));
  }
  const choose = (tasks: Task[], chosen: boolean) =>
    change(
      setProgress(Object.fromEntries(tasks.map((t) => [t.id, { chosen }]))),
    );
  /** Follows tasks of teammates in the raid, or stops following them. */
  const guide = (tasks: Task[], on: boolean) =>
    setPrefs((now) => {
      const guests = { ...now.guests };
      for (const t of tasks)
        if (on) guests[t.id] = [];
        else delete guests[t.id];
      return { guests };
    });
  /** Adds tasks to the raid, or takes them out, whosever tasks they are. */
  function put(tasks: Task[], on: boolean) {
    const theirs = tasks.filter((t) => prefs.guests[t.id]),
      own = tasks.filter((t) => !prefs.guests[t.id]);
    if (!on) {
      if (theirs.length) guide(theirs, false);
      if (own.length) choose(own, false);
      return;
    }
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

  const [filter, setFilter] = useState(noFilter);
  const narrow = useCallback(
    (part: Partial<Filter>) => setFilter((now) => ({ ...now, ...part })),
    [],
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
    [focus, aim] = useState<Focus | null>(null),
    [picked, pick] = useState(''),
    [asked, setAsked] = useState<{ task: string; at: number } | null>(null);
  /** Opens a task in the list because its mark was pressed on the map. */
  const ask = useCallback((task: string) => {
    setAsked(task ? { task, at: Date.now() } : null);
    if (task) pick(task);
  }, []);
  const [pane, turn] = useState<'plan' | 'map'>('plan'),
    [tool, setTool] = useState<Tool>({ kind: 'pan' }),
    [routeId, openRoute] = useState('');
  /** Moves the map to some places without leaving the plan on a phone. */
  const look = useCallback((points: Focus['points']) => {
    if (points.length) aim({ points, at: Date.now() });
  }, []);
  /** Shows the whole map again, on all floors. */
  const survey = useCallback(() => aim({ points: [], at: Date.now() }), []);
  /** Brings a place into view from any screen, with its layer and its card. */
  const show = useCallback(
    (point: Focus['points'][number], layer?: LayerName) => {
      turn('map');
      setPrefs((now) => ({ hidden: now.hidden.filter((l) => l !== layer) }));
      aim({ points: [point], at: Date.now(), card: layer });
      if (screenNow() !== 'raid') go('raid');
    },
    [setPrefs],
  );
  const openMap = useCallback(
    (id: string) => {
      aim(null);
      setPrefs({ mapId: id, floor: '' });
    },
    [setPrefs],
  );

  return {
    ...session,
    store,
    state,
    book,
    plan,
    codes,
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
    pictures,
    map,
    notices,
    notify,
    dismiss,
    change,
    setStatus,
    choose,
    guide,
    put,
    chosen,
    planned,
    filter,
    narrow,
    found,
    asked,
    ask,
    hot,
    warm,
    focus,
    look,
    survey,
    show,
    picked,
    pick,
    pane,
    turn,
    tool,
    setTool,
    routeId,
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
