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

/** 'open' only says that nobody judged whether the task can be taken. */
export type State = 'active' | 'ready' | 'open' | 'locked' | 'done';
/** The states a task can have, with and without judging. */
export const statesOf = (judged: boolean): State[] =>
  judged ? ['active', 'ready', 'locked', 'done'] : ['active', 'open', 'done'];
export const stateText: Record<State, string> = {
  active: '受注中',
  ready: '受注可能',
  open: '未受注',
  locked: '未解放',
  done: '完了',
};
// The data does not say how a trader opens. Conditions follow wikiwiki.jp/eft.
export const access: Record<string, { text: string; tasks?: string[] }> = {
  '5c0647fdd443bc2504c2d371': {
    text: '「Introduction」を完了してJaegerを解放する',
    tasks: ['5d2495a886f77425cd51e403'],
  },
  '6617beeaa9cfa777ca915b7c': {
    text: '「Easy Money - Part 1」を完了してRefを解放する',
    // PvP and PvE have separate copies of this task.
    tasks: ['66058cb22cee99303f1ba067', '6834145ebc1f443d7603c8a7'],
  },
  '638f541a29ffd1183d187f57': {
    text: 'Lighthouseの灯台でLightkeeperに会えるようにする',
  },
  '656f0f98d80a697f855d34b1': {
    text: 'ストーリーを進めてBTR運転手のタスクを解放する',
  },
};
export interface Reason {
  text: string;
  task?: string;
  /** Only a small step away, such as three levels or two tasks. */
  near?: boolean;
}
export interface Verdict {
  state: State;
  reasons: Reason[];
  /** One small step is missing, or the missing task can be done now. */
  soon?: boolean;
  /** Older data had no marker for the first loyalty group, so its counts are
   *  estimates. */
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

export const compare = (a: number, op: string, b: number) =>
  op === '>='
    ? a >= b
    : op === '>'
      ? a > b
      : op === '<='
        ? a <= b
        : op === '<'
          ? a < b
          : a === b;

/**
 * Without `judge`, tasks only carry the status the player gave them. Guessing
 * level 1 for someone who entered nothing would hide tasks they can take.
 */
export function assess(
  catalog: Catalog,
  book: Book,
  player: Player,
  judge = true,
) {
  const index = taskIndex(catalog);
  const names = new Map(catalog.traders.map((t) => [t.id, t.name]));
  const effective = inferPlayer(catalog, book, player);
  const finished = new Map<string, number>(),
    met = new Set<string>();
  for (const t of catalog.tasks) {
    // Holding a task proves that its trader is open.
    if (progressOf(book, t.id).status !== 'open') met.add(t.trader);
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
    if (!judge) {
      verdicts.set(t.id, { state: 'open', reasons: [] });
      continue;
    }
    const reasons: Reason[] = [];
    let estimate = false;
    const gate = access[t.trader];
    if (
      gate &&
      !met.has(t.trader) &&
      !gate.tasks?.some((id) => progressOf(book, id).status === 'done')
    )
      reasons.push({
        text: gate.text,
        task: gate.tasks?.find((id) => index.has(id)),
      });
    for (const id of t.failsWith)
      if (progressOf(book, id).status === 'done')
        reasons.push({
          text: '「' + index.get(id)?.name + '」を完了したため受注できません',
          task: id,
        });
    if (t.faction !== 'Any' && player.faction && t.faction !== player.faction)
      reasons.push({ text: t.faction + '限定のタスク' });
    if (t.level > effective.level)
      reasons.push({
        text: 'プレイヤーレベル' + t.level + 'に到達する',
        near: t.level - effective.level <= 3,
      });
    for (const { task, status: wanted } of t.before) {
      const now = progressOf(book, task).status;
      const passed =
        (wanted.includes('complete') && now === 'done') ||
        (wanted.includes('active') && now !== 'open');
      if (passed) continue;
      const name = '「' + (index.get(task)?.name ?? '前提タスク') + '」';
      reasons.push({
        text:
          name +
          (wanted.includes('complete')
            ? 'を完了する'
            : wanted.includes('active')
              ? 'を受注する'
              : 'に失敗する'),
        task,
      });
    }
    for (const r of t.rules) {
      const name = names.get(r.trader) ?? 'トレーダー';
      if (r.type === 'level') {
        if (!compare(loyalty(r.trader), r.op, r.value))
          reasons.push({ text: name + 'のLLを' + r.value + 'に上げる' });
      } else if (!compare(effective.rep[r.trader] ?? 0, r.op, r.value))
        reasons.push({
          text:
            name +
            'の信頼度を' +
            r.value +
            (r.op.startsWith('>') ? '以上' : '以下') +
            'にする',
        });
    }
    if (t.tier) {
      const { level, count, pool } = t.tier,
        name = names.get(t.trader) ?? 'トレーダー';
      const left =
        count -
        (pool
          ? pool.filter((id) => progressOf(book, id).status === 'done').length
          : (finished.get(t.trader + '/' + level) ?? 0));
      if (loyalty(t.trader) < level)
        reasons.push({ text: name + 'のLLを' + level + 'に上げる' });
      else if (left > 0 && loyalty(t.trader) === level) {
        estimate = level === 1 && !pool;
        reasons.push({
          near: left <= 2,
          text:
            name +
            'のLL' +
            level +
            'タスクをあと' +
            left +
            '件完了する' +
            (level < 4 ? '、またはLLを' + (level + 1) + 'に上げる' : ''),
        });
      }
    }
    if (t.prestige) reasons.push({ text: 'プレステージ後に受注できます' });
    if (t.dialogue)
      reasons.push({
        text: 'ゲーム内の会話で解放する（このサイトでは判定できません）',
      });
    verdicts.set(t.id, {
      state: reasons.length ? 'locked' : 'ready',
      reasons,
      estimate: estimate || undefined,
    });
  }
  for (const v of verdicts.values()) {
    const [only, ...more] = v.reasons;
    if (!only || more.length) continue;
    const state = only.task && verdicts.get(only.task)?.state;
    v.soon = only.near || state === 'active' || state === 'ready' || undefined;
  }
  return { player: effective, verdicts };
}
export type Assessment = ReturnType<typeof assess>;
