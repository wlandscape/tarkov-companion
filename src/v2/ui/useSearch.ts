import { useMemo } from 'react';
import { codeIn } from '../logic/codes';
import type { Catalog, Task, Trader } from '../types';

/** Makes texts match whatever width, case or kana they are typed in. */
export const fold = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[\s\-・]+/g, '');

/**
 * Looks for words in the name, trader, goals and needed things of a task.
 * A code, as heard from a teammate, finds exactly that task.
 */
export function useSearch(
  catalog: Catalog,
  traders: Map<string, Trader>,
  codes: Map<string, string>,
) {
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
      const code = codeIn(words);
      if (code && [...codes.values()].includes(code))
        return (t: Task) => codes.get(t.id) === code;
      const terms = words.split(/\s+/).map(fold).filter(Boolean);
      return (t: Task) => terms.every((w) => texts.get(t.id)!.includes(w));
    };
  }, [catalog, traders, codes]);
}
