/** What the guide above the map goes through step by step. */
export const topics = {
  exit: '脱出地点の決め方',
  task: 'タスクの進め方',
  crew: '仲間との共有',
} as const;
export type Topic = keyof typeof topics;
