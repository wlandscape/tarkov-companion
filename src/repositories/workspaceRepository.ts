import type { WorkspaceData } from '../types/domain';

export interface WorkspaceRepository {
  load(): WorkspaceData;
  save(data: WorkspaceData): void;
}

export function emptyWorkspace(): WorkspaceData {
  return { markers: [], taskProgress: [] };
}
