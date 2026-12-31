import { useMemo } from 'react';
import { useApp } from '../context';
import type { Task } from '../types';

const fold = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[\s\-・]+/g, '');

/** Looks for words in the name, trader, goals and needed things of a task. */
export function useSearch() {
  const { catalog, traders } = useApp();
  return useMemo(() => {
    const texts = new Map(
      catalog.tasks.map((t) => [
        t.id,
        fold(
          [
            t.name,
            traders.get(t.trader)?.name,
            ...t.goals.flatMap((g) => [
              g.text,
              ...g.needs.flatMap((n) => n.names),
            ]),
          ].join(' '),
        ),
      ]),
    );
    return (words: string) => {
      const terms = words.split(/\s+/).map(fold).filter(Boolean);
      return (t: Task) => terms.every((w) => texts.get(t.id)!.includes(w));
    };
  }, [catalog, traders]);
}
