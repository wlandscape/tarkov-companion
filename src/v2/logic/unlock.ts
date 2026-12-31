import type { Book } from '../../types/raid';
import type { Catalog, Task } from '../types';
import { progressOf, taskIndex } from './progress';

export interface Player {
  level: number;
  faction: '' | 'BEAR' | 'USEC';
  ll: Record<string, number>;
  /** Reputation per trader id. Fence reputation is scav karma. */
  rep: Record<string, number>;
}
export const newPlayer: Player = { level: 1, faction: '', ll: {}, rep: {} };

export type State = 'active' | 'ready' | 'locked' | 'done';
export const stateText: Record<State, string> = {
  active: '受注中',
  ready: '着手できる',
  locked: '未解放',
  done: '完了',
};
export interface Reason {
  text: string;
  task?: string;
}
export interface Verdict {
  state: State;
  reasons: Reason[];
  /** The first loyalty group has no marker in the data, so counts are estimates. */
  estimate?: boolean;
}

/** The loyalty tier a task belongs to, or undefined for chains and stories. */
export function tierOf(t: Task): number | undefined {
  if (t.tier) return t.tier.level;
  const own = t.rules.find((r) => r.type === 'level' && r.trader === t.trader);
  if (own) return own.value;
  return !t.before.length &&
    !t.rules.length &&
    !t.dialogue &&
    !t.prestige &&
    t.level <= 1
    ? 1
    : undefined;
}

/** Held or finished tasks prove a minimum level and loyalty. */
export function inferPlayer(
  catalog: Catalog,
  book: Book,
  player: Player,
): Player {
  const ll = { ...player.ll };
  let level = player.level;
  for (const t of catalog.tasks) {
    if (progressOf(book, t.id).status === 'open') continue;
    level = Math.max(level, t.level);
    for (const r of t.rules)
      if (r.type === 'level' && r.op.startsWith('>'))
        ll[r.trader] = Math.max(ll[r.trader] ?? 1, r.value);
    if (t.tier) ll[t.trader] = Math.max(ll[t.trader] ?? 1, t.tier.level);
  }
  return { ...player, level, ll };
}

const compare = (a: number, op: string, b: number) =>
  op === '>='
    ? a >= b
    : op === '>'
      ? a > b
      : op === '<='
        ? a <= b
        : op === '<'
          ? a < b
          : a === b;

export function assess(catalog: Catalog, book: Book, player: Player) {
  const index = taskIndex(catalog);
  const names = new Map(catalog.traders.map((t) => [t.id, t.name]));
  const effective = inferPlayer(catalog, book, player);
  const finished = new Map<string, number>();
  for (const t of catalog.tasks) {
    const tier = tierOf(t);
    if (tier && progressOf(book, t.id).status === 'done') {
      const key = t.trader + '/' + tier;
      finished.set(key, (finished.get(key) ?? 0) + 1);
    }
  }
  const loyalty = (trader: string) => effective.ll[trader] ?? 1;
  const verdicts = new Map<string, Verdict>();
  for (const t of catalog.tasks) {
    const { status } = progressOf(book, t.id);
    if (status !== 'open') {
      verdicts.set(t.id, { state: status, reasons: [] });
      continue;
    }
    const reasons: Reason[] = [];
    let estimate = false;
    for (const id of t.failsWith)
      if (progressOf(book, id).status === 'done')
        reasons.push({
          text: '「' + index.get(id)?.name + '」を完了したため受けられない',
          task: id,
        });
    if (t.faction !== 'Any' && player.faction && t.faction !== player.faction)
      reasons.push({ text: t.faction + ' だけのタスク' });
    if (t.level > effective.level)
      reasons.push({ text: 'レベル ' + t.level + ' にする' });
    for (const { task, status: wanted } of t.before) {
      const now = progressOf(book, task).status;
      const met =
        (wanted.includes('complete') && now === 'done') ||
        (wanted.includes('active') && now !== 'open');
      if (met) continue;
      const name = '「' + (index.get(task)?.name ?? '前提タスク') + '」';
      reasons.push({
        text:
          name +
          (wanted.includes('complete')
            ? 'を終える'
            : wanted.includes('active')
              ? 'を受ける'
              : 'の失敗が条件'),
        task,
      });
    }
    for (const r of t.rules) {
      const name = names.get(r.trader) ?? 'トレーダー';
      if (r.type === 'level') {
        if (!compare(loyalty(r.trader), r.op, r.value))
          reasons.push({ text: name + ' を LL' + r.value + ' にする' });
      } else if (!compare(effective.rep[r.trader] ?? 0, r.op, r.value))
        reasons.push({
          text:
            name +
            ' の評判を ' +
            r.value +
            (r.op.startsWith('>') ? ' 以上' : ' 以下') +
            'にする',
        });
    }
    if (t.tier) {
      const { level, count } = t.tier,
        name = names.get(t.trader) ?? 'トレーダー';
      const left = count - (finished.get(t.trader + '/' + level) ?? 0);
      if (loyalty(t.trader) < level)
        reasons.push({ text: name + ' を LL' + level + ' にする' });
      else if (left > 0 && loyalty(t.trader) === level) {
        estimate = level === 1;
        reasons.push({
          text:
            name +
            ' の LL' +
            level +
            ' タスクをあと ' +
            left +
            ' 件' +
            (level < 4 ? '、または LL' + (level + 1) : ''),
        });
      }
    }
    if (t.prestige) reasons.push({ text: 'プレステージ後に受けられる' });
    if (t.dialogue)
      reasons.push({ text: 'ゲーム内の会話で開く(自動では判定できない)' });
    verdicts.set(t.id, {
      state: reasons.length ? 'locked' : 'ready',
      reasons,
      estimate: estimate || undefined,
    });
  }
  return { player: effective, verdicts };
}
export type Assessment = ReturnType<typeof assess>;
