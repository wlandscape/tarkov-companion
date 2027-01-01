import { z } from 'zod';
import type { Point, GameMap } from './domain';

export const layers = {
  task: 'タスク地点',
  exit: '脱出地点',
  transit: 'トランジット',
  lock: '鍵・施錠ドア',
  danger: '危険地帯',
  boss: 'ボス候補',
  pin: '手動ピン',
  me: '自分の位置',
  friend: '仲間の位置',
  route: '周回ルート',
};
export type Layer = keyof typeof layers;
export type Mode = 'regular' | 'pve';
export const floors = ['B2', 'B1', '1F', '2F', '3F', '4F', '5F', '屋上'];
export const label = z.string().trim().min(1).max(100);
export const id = z
  .string()
  .regex(/^[\w-]{1,100}$/)
  .refine((x) => !Object.hasOwn(Object.prototype, x) && x !== 'prototype');
const coordinate = z.number().min(0).max(4096);
export const place = z.object({
  x: coordinate,
  y: coordinate,
  mapId: id,
  floor: z.enum(floors),
  altitude: z.number().optional(),
});
export type Place = z.infer<typeof place>;
export const fixSchema = place.extend({
  at: z.number().nonnegative(),
  heading: z.number().min(0).max(360).optional(),
});
export type Fix = z.infer<typeof fixSchema>;
export const colors = z.enum(['amber', 'mint', 'blue', 'rose']);
export const icons = ['pin', 'flag', 'alert', 'supply'] as const;
export const pinSchema = place.extend({
  id,
  name: label,
  color: colors,
  note: z.string().max(300),
  icon: z.enum(icons),
  shared: z.boolean(),
  temporary: z.boolean(),
});
export type Pin = z.infer<typeof pinSchema>;
export const waypoint = place.extend({ name: label, reached: z.boolean() });
export const routeSchema = z
  .object({
    id,
    name: label,
    mapId: id,
    shared: z.boolean(),
    points: z.array(waypoint).max(300),
  })
  .refine((r) => r.points.every((p) => p.mapId === r.mapId));
export type Route = z.infer<typeof routeSchema>;
const progress = z.object({
  status: z.enum(['open', 'active', 'done']),
  chosen: z.boolean(),
  counts: z.record(id, z.int().min(0).max(2147483647)),
});
export type Progress = z.infer<typeof progress>;
export const emptyProgress: Progress = {
  status: 'open',
  chosen: false,
  counts: {},
};
export const manualSchema = place.extend({
  taskId: id,
  source: label,
  certainty: z.enum(['確認済', '候補']),
  at: z.number(),
});
const list = z.array(z.object({ name: label, done: z.boolean() })).max(500);
const unique = (rows: { id: string }[]) =>
  new Set(rows.map((row) => row.id)).size === rows.length;
export const bookSchema = z
  .object({
    pins: z.array(pinSchema).max(1000).refine(unique),
    routes: z.array(routeSchema).max(100).refine(unique),
    progress: z.record(id, progress),
    manual: z.array(manualSchema).max(1000),
    checklist: list,
    exit: z.string().max(200),
    start: z.number().nullable(),
    minutes: z.int().min(1).max(180),
    raidMap: z.string().max(100),
    planShared: z.boolean(),
  })
  .refine((b) =>
    [...b.pins, ...b.manual, ...b.routes.flatMap((r) => r.points)].every(
      (p) =>
        !['yard', 'ridge'].includes(p.mapId) || (p.x <= 1440 && p.y <= 1000),
    ),
  );
export type Book = z.infer<typeof bookSchema>;
export const blank = (): Book => ({
  pins: [],
  routes: [],
  progress: {},
  manual: [],
  checklist: [],
  exit: '',
  start: null,
  minutes: 40,
  raidMap: '',
  planShared: false,
});
export interface Member {
  userId: string;
  name: string;
  color: Pin['color'];
  online: boolean;
  book: Book;
  fix: Fix | null;
}
export interface Objective {
  id: string;
  name: string;
  count: number;
  items: string[];
  optional: boolean;
  foundInRaid?: boolean;
}
export interface Mission {
  id: string;
  name: string;
  trader: string;
  maps: string[];
  kappa: boolean;
  keys: string[];
  goals: Objective[];
  spots: Spot[];
  wiki?: string;
  level?: number;
  xp?: number;
  prereqs?: string[];
}
export interface Spot extends Point {
  mapId: string;
  floor?: string;
  altitude?: number;
  title: string;
  layer: Layer;
  taskId?: string;
  candidate?: boolean;
  outline?: Point[];
}
export interface Catalog {
  maps: GameMap[];
  missions: Mission[];
  spots: Spot[];
  updated: number;
}
export const positionLifetime = 90_000;
export const fresh = (fix: Fix, now: number) =>
  now - fix.at < positionLifetime && fix.at <= now + 5000;
export const visibleOn = (
  p: { mapId: string; floor?: string },
  mapId: string,
  floor: string,
) => p.mapId === mapId && (!p.floor || p.floor === floor);
export type Update = (next: Book) => void;
export const uid = () => crypto.randomUUID();
