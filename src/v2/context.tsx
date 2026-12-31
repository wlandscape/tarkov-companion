import {
  createContext,
  useCallback,
  useContext,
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
import { kappaTasks } from './logic/kappa';
import { belongsTo, letter, rankMaps, touches } from './logic/plan';
import {
  openPrerequisites,
  progressOf,
  revertProgress,
  setProgress,
  taskIndex,
  type Patch,
} from './logic/progress';
import { assess } from './logic/unlock';
import type { MapInfo, Task } from './types';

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
          : '「' + task.name + '」を未着手に戻しました。';
    if (earlier.length) text += '前提の ' + earlier.length + ' 件も完了です。';
    if (status === 'done') {
      const next = assess(catalog, patch(book), prefs.player, judged).verdicts;
      const opened = [...next].filter(
        ([id, v]) =>
          v.state === 'ready' && verdicts.get(id)?.state === 'locked',
      ).length;
      if (opened) text += '新しく ' + opened + ' 件に着手できます。';
    }
    change(patch, text, revertProgress(before, [task.id, ...earlier]));
  }
  const choose = (tasks: Task[], chosen: boolean) =>
    change(
      setProgress(Object.fromEntries(tasks.map((t) => [t.id, { chosen }]))),
    );

  const chosen = useMemo(
    () => catalog.tasks.filter((t) => progressOf(book, t.id).chosen),
    [catalog, book],
  );
  /** Chosen tasks that matter on the open map, each with its letter. */
  const letters = useMemo(() => {
    const here = map
      ? chosen.filter(
          (t) =>
            belongsTo(t, map.id, book) ||
            // A finished task keeps its letter until the raid is recorded.
            (book.start !== null &&
              book.raidMap === map.id &&
              touches(t, map.id, book)),
        )
      : [];
    return new Map(here.map((t, i) => [t.id, letter(i)]));
  }, [chosen, map, book]);

  const [hot, warm] = useState(''),
    [focus, aim] = useState<{ points: Point[]; at: number } | null>(null),
    [picked, pick] = useState('');
  const [pane, turn] = useState<'plan' | 'map'>('plan'),
    [tool, setTool] = useState<Tool>({ kind: 'pan' }),
    [routeId, openRoute] = useState('');
  /** Moves the map to some places without leaving the plan on a phone. */
  const look = useCallback((points: Point[]) => {
    if (points.length) aim({ points, at: Date.now() });
  }, []);
  /** Brings a place into view, together with its floor and its layer. */
  const show = useCallback(
    (point: Point & { floor?: string }, layer?: LayerName) => {
      turn('map');
      setPrefs((now) => ({
        hidden: now.hidden.filter((l) => l !== layer),
        floor: now.floor && point.floor ? point.floor : now.floor,
      }));
      look([point]);
    },
    [setPrefs, look],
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
    chosen,
    letters,
    hot,
    warm,
    focus,
    look,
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
