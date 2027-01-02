/** What the guide explains, one after another. */
export const topics = {
  exit: '脱出地点',
  task: 'タスク',
  crew: '仲間',
} as const;
export type Topic = keyof typeof topics;
