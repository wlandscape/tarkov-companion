import { markerColorOptions } from '../types/domain';
import type { Marker, TaskProgress } from '../types/domain';
import { emptyWorkspace } from './workspaceRepository';
import type { WorkspaceRepository } from './workspaceRepository';

export const LOCAL_WORKSPACE_KEY = 'tarkov-companion.workspace.v1';
export const LOCAL_PLAYER_ID = 'local-player';

type StorageAccess = Pick<Storage, 'getItem' | 'setItem'>;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMarker(value: unknown): value is Marker {
  if (!isObject(value)) return false;
  // Validate old Phase 0 backups without exposing retired maps in the catalog.
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    value.name.length <= 60 &&
    markerColorOptions.some((color) => color === value.color) &&
    (value.mapId === 'yard' || value.mapId === 'ridge') &&
    typeof value.x === 'number' &&
    Number.isInteger(value.x) &&
    value.x >= 0 &&
    value.x <= 1440 &&
    typeof value.y === 'number' &&
    Number.isInteger(value.y) &&
    value.y >= 0 &&
    value.y <= 1000 &&
    typeof value.createdBy === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

function isTaskProgress(value: unknown): value is TaskProgress {
  return (
    isObject(value) &&
    typeof value.playerId === 'string' &&
    [
      'yard-terminal',
      'yard-supplies',
      'yard-rally',
      'ridge-signal',
      'ridge-cache',
    ].some((id) => id === value.taskId) &&
    typeof value.completed === 'boolean' &&
    typeof value.updatedAt === 'string'
  );
}

export function createLocalWorkspaceRepository(
  getStorage: () => StorageAccess,
): WorkspaceRepository {
  return {
    load() {
      const raw = getStorage().getItem(LOCAL_WORKSPACE_KEY);
      if (raw === null) return emptyWorkspace();

      const saved: unknown = JSON.parse(raw);
      if (
        !isObject(saved) ||
        saved.version !== 1 ||
        !Array.isArray(saved.markers) ||
        !saved.markers.every(isMarker) ||
        !Array.isArray(saved.taskProgress) ||
        !saved.taskProgress.every(isTaskProgress)
      ) {
        throw new Error('Invalid workspace data');
      }
      return { markers: saved.markers, taskProgress: saved.taskProgress };
    },
    save(data) {
      getStorage().setItem(
        LOCAL_WORKSPACE_KEY,
        JSON.stringify({ version: 1, ...data }),
      );
    },
  };
}
