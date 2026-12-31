import { createLocalWorkspaceRepository } from '../repositories/localWorkspaceRepository';
import type { WorkspaceRepository } from '../repositories/workspaceRepository';
import type { SupabaseConnection } from '../services/supabase/client';
import type { ModeSettings } from '../services/supabase/settings';

export type Runtime =
  | { mode: 'local'; repository: WorkspaceRepository }
  | { mode: 'supabase'; connection: SupabaseConnection }
  | { mode: 'supabase'; error: string };

export async function createRuntime(mode: ModeSettings): Promise<Runtime> {
  if (mode.mode === 'local') {
    return {
      mode: 'local',
      repository: createLocalWorkspaceRepository(() => window.localStorage),
    };
  }

  if ('error' in mode) return mode;

  try {
    const { createSupabaseConnection } =
      await import('../services/supabase/client');
    return {
      mode: 'supabase',
      connection: createSupabaseConnection(mode.settings),
    };
  } catch {
    return {
      mode: 'supabase',
      error: 'Supabase クライアントを初期化できませんでした。',
    };
  }
}
