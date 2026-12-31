import { z } from 'zod';
import {
  blank,
  bookSchema,
  emptyProgress,
  type Book,
  type Mode,
} from '../types/raid';
import { LOCAL_PLAYER_ID } from './localWorkspaceRepository';
import type { WorkspaceRepository } from './workspaceRepository';
export const bookKey = (mode: Mode, owner?: string) =>
  'tarkov-companion.v2.' + mode + (owner ? '.' + owner : '');
export function readBook(
  mode: Mode,
  legacy: WorkspaceRepository,
  owner?: string,
  migrate = false,
): Book {
  const raw = localStorage.getItem(bookKey(mode, owner));
  if (owner && raw === null) return migrate ? readBook(mode, legacy) : blank();
  if (raw !== null) return bookSchema.parse(JSON.parse(raw));
  const book = blank();
  if (mode === 'regular') {
    const old = legacy.load();
    book.pins = old.markers.map((p) => ({
      ...p,
      floor: '1F',
      icon: 'pin',
      temporary: false,
      shared: false,
      note: '',
    }));
    for (const p of old.taskProgress)
      if (p.playerId === LOCAL_PLAYER_ID)
        book.progress[p.taskId] = {
          ...emptyProgress,
          status: p.completed ? 'done' : 'open',
        };
  }
  return bookSchema.parse(book);
}
export const backupSchema = z.object({
  version: z.literal(2),
  mode: z.enum(['regular', 'pve']),
  kind: z.enum(['all', 'pins', 'routes', 'progress']),
  data: bookSchema,
});
export type Kind = z.infer<typeof backupSchema>['kind'];
export function backup(book: Book, mode: Mode, kind: Kind) {
  const data = kind === 'all' ? book : { ...blank(), [kind]: book[kind] };
  return JSON.stringify({ version: 2, mode, kind, data }, null, 2);
}
export function restore(raw: string, book: Book, mode: Mode) {
  const value = backupSchema.parse(JSON.parse(raw));
  if (value.mode !== mode) throw Error('ゲームモードが違います');
  const { kind, data } = value;
  const next = kind === 'all' ? data : { ...book, [kind]: data[kind] };
  if (kind === 'all' || kind === 'pins')
    next.pins = next.pins.map((p) => ({ ...p, shared: false }));
  if (kind === 'all' || kind === 'routes')
    next.routes = next.routes.map((r) => ({ ...r, shared: false }));
  if (kind === 'all') {
    next.start = null;
    next.planShared = false;
  }
  return next;
}
