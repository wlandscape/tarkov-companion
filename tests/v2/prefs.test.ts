// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { keyFacts, keyPage } from '../../src/v2/data/keyFacts';
import { keys as known } from '../../src/v2/data/keys';
import { Saved } from '../../src/v2/data/saved';
import { localKey } from '../../src/v2/data/store';
import {
  defaultPrefs,
  layerNames,
  savedPrefs,
} from '../../src/v2/data/usePrefs';

const key = localKey('prefs', 'pve');
/** What the browser tells every tab but the one that has written. */
const told = (k: string | null = key) =>
  window.dispatchEvent(new StorageEvent('storage', { key: k }));
beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it('starts with the layers that help to plan a raid', () => {
  const shown = Object.entries(layerNames)
    // Other tasks have a setting of their own, as a filter brings them up.
    .filter(([l]) => l !== 'rest' && !defaultPrefs.hidden.includes(l))
    .map(([, name]) => name);
  expect(defaultPrefs.rest).toBeUndefined();
  expect(shown).toEqual([
    '追加したタスク',
    'PMCの脱出地点',
    '地下の出入口',
    '漁る場所',
    '隠しスタッシュ',
    // The classes only show the keys that the player has.
    '持っている鍵',
    'タスクに必要な鍵',
    'レアな鍵',
    'うまい鍵',
    '優先度が低い鍵',
    // These only show what the group itself has put on the map.
    'ルート',
    '現在地',
    'ピン',
    '仲間の位置・タスク',
    '目立つ建物・残骸',
    '地名',
  ]);
});
it('shows landmarks and names once to those who have used the site before', () => {
  localStorage[key] = JSON.stringify({
    ...defaultPrefs,
    layered: 3,
    hidden: ['stash', 'landmark', 'place'],
  });
  expect(savedPrefs('pve').get().hidden).toEqual(['stash']);
  // Whoever hides them after that has them hidden.
  localStorage[key] = JSON.stringify({ ...defaultPrefs, hidden: ['place'] });
  expect(savedPrefs('pve').get().hidden).toEqual(['place']);
});
it('takes the settings of the first release along', () => {
  const { layered, keys, view, spots, ...old } = defaultPrefs;
  expect([layered, keys, view.tab, spots]).toEqual([4, [], '', {}]);
  localStorage[key] = JSON.stringify({
    ...old,
    hidden: ['stash', 'lock'],
    rest: true,
    brightness: 120,
  });
  const prefs = savedPrefs('pve').get();
  expect(prefs.hidden).toEqual(['stash', ...defaultPrefs.hidden]);
  expect([prefs.rest, prefs.brightness, prefs.keys]).toEqual([true, 120, []]);
});
it('loses nothing but the broken part when a saved choice is unknown', () => {
  localStorage[key] = JSON.stringify({
    ...defaultPrefs,
    keys: ['a'],
    view: { ...defaultPrefs.view, tab: 7, tasks: { kappa: true } },
  });
  const prefs = savedPrefs('pve').get();
  expect(prefs.keys).toEqual(['a']);
  expect(prefs.view).toMatchObject({
    tab: '',
    tasks: { kappa: true, trader: '' },
  });
  localStorage[key] = JSON.stringify({ ...defaultPrefs, keys: ['a'], view: 1 });
  expect(savedPrefs('pve').get()).toMatchObject({
    keys: ['a'],
    view: defaultPrefs.view,
  });
});
it('keeps all other settings when one of them is out of range', () => {
  const { layered, ...saved } = defaultPrefs;
  expect(layered).toBe(4);
  localStorage[key] = JSON.stringify({
    ...saved,
    mapId: 'customs',
    layered: 3,
    hidden: ['stash'],
    keys: ['a'],
    spots: { customs: ['b'] },
    size: 9999,
    player: { level: 0 },
  });
  expect(savedPrefs('pve').get()).toMatchObject({
    mapId: 'customs',
    hidden: ['stash'],
    keys: ['a'],
    spots: { customs: ['b'] },
    size: 100,
    player: defaultPrefs.player,
  });
});
it('never undoes what was chosen in another tab', () => {
  const a = savedPrefs('pve'),
    b = savedPrefs('pve');
  a.change({ mapId: 'customs', keys: ['one'] });
  // The browser has not told this tab yet.
  b.change((now) => ({ mapId: 'woods', keys: [...now.keys, 'two'] }));
  const heard = vi.fn(),
    stop = a.subscribe(heard);
  told();
  expect(heard).toHaveBeenCalledTimes(1);
  expect(a.get().keys).toEqual(['one', 'two']);
  // Each keeps the map it looks at, and a new one starts with the last.
  expect([a, b, savedPrefs('pve')].map((t) => t.get().mapId)).toEqual([
    'customs',
    'woods',
    'woods',
  ]);
  // Nothing new, and something that belongs to another part of the app.
  told();
  told('other');
  expect(heard).toHaveBeenCalledTimes(1);
  stop();
  b.change({ keys: [] });
  told();
  expect(heard).toHaveBeenCalledTimes(1);
});
it('keeps changes for the visit where the browser stores nothing', () => {
  const saved = new Saved<{ n: number }>('x', (raw) => ({
    n: raw ? Number(raw) : 0,
  }));
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('full');
  });
  saved.change({ n: 1 });
  saved.change(({ n }) => ({ n: n + 1 }));
  expect(saved.get().n).toBe(2);
});
it('has a name and the number of uses for every key', () => {
  expect(Object.keys(keyFacts).sort()).toEqual(Object.keys(known).sort());
  expect(keyPage('5780cf7f2459777de4559322')).toBe(
    'https://escapefromtarkov.fandom.com/wiki/Dorm_room_314_marked_key',
  );
  // The wiki has no page about this one.
  expect(keyPage('679bac1d61f588ae2b062a26')).toBeUndefined();
  expect(keyPage('unknown')).toBeUndefined();
});
it('keeps what the former settings for the chosen places said', () => {
  const { only, muted, ...old } = defaultPrefs;
  expect([only, muted]).toEqual([{}, []]);
  localStorage[key] = JSON.stringify({
    ...old,
    alone: true,
    otherExits: true,
    widened: ['loot'],
  });
  expect(savedPrefs('pve').get().only).toEqual({
    exit: false,
    loot: true,
    stash: true,
    key: true,
    foe: true,
  });
});
