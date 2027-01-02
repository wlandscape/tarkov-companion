import { useEffect, useRef } from 'react';
import type { Catalog } from '../types';
import type { Crewmate } from './crew';
import { signalNames, type Signal } from './person';

/** Tells in a few words what the others in the room have changed. */
export function useNews(
  crew: Crewmate[],
  joined: number,
  mapId: string,
  catalog: Catalog,
  notify: (text: string, undo?: undefined, look?: () => void) => void,
  answer: (to: Signal) => void,
) {
  const last = useRef<Crewmate[]>([]),
    added = useRef(new Map<string, Set<string>>()),
    soon = useRef(0);
  useEffect(() => () => window.clearTimeout(soon.current), []);
  useEffect(() => {
    const before = last.current;
    last.current = crew;
    const title = (id: string) =>
      catalog.maps.find((m) => m.id === id)?.name ?? '別のマップ';
    for (const c of crew) {
      const was = before.find((b) => b.id === c.id),
        { person } = c;
      if (!was) {
        if (c.online && c.since > joined)
          notify(c.name + 'がルームに参加しました。');
        continue;
      }
      // Whoever comes back may have changed a lot. That is not news.
      if (!was.online || !c.online) continue;
      const old = was.person;
      const more = Object.keys(person.tasks).filter((id) => !(id in old.tasks));
      if (more.length) {
        added.current.set(
          c.id,
          new Set([...(added.current.get(c.id) ?? []), ...more]),
        );
        // Several are mostly added one after the other.
        window.clearTimeout(soon.current);
        soon.current = window.setTimeout(() => {
          for (const c of last.current) {
            const tasks = catalog.tasks.filter(
              (t) =>
                added.current.get(c.id)?.has(t.id) && t.id in c.person.tasks,
            );
            if (tasks.length)
              notify(
                c.name +
                  'が' +
                  (tasks.length > 1
                    ? 'タスク' + tasks.length + '件'
                    : '「' + tasks[0]!.name + '」') +
                  'をレイドに追加しました。',
              );
          }
          added.current.clear();
        }, 1500);
      }
      for (const s of person.signals)
        if (!old.signals.some((o) => o.id === s.id))
          notify(
            c.name +
              '：' +
              signalNames[s.kind] +
              '（' +
              (s.mapId === mapId ? '' : title(s.mapId) + ' ') +
              s.floor +
              '）',
            undefined,
            () => answer(s),
          );
      const held = person.held.filter((id) => !(id in old.tasks)).length;
      if (held && !old.held.length)
        notify(c.name + 'が受注中のタスク' + held + '件を共有しました。');
      if (person.raid && !old.raid)
        notify(
          c.name + 'が' + title(person.raid.mapId) + 'のレイドを開始しました。',
        );
      else if (
        person.exit.mapId === mapId &&
        person.exit.title &&
        (person.exit.title !== old.exit.title || old.exit.mapId !== mapId) &&
        // Opening another map brings back the exit chosen there before.
        person.mapId === old.mapId
      )
        notify(
          c.name + 'が脱出地点に「' + person.exit.title + '」を選びました。',
        );
    }
  }, [crew, joined, mapId, catalog, notify, answer]);
}
