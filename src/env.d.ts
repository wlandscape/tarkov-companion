import type {
  ModeSettings,
  SupabaseSettings,
} from './services/supabase/settings';

declare global {
  const __ATLAS_KEYS__: string[];
  const __COMPANION_MODE__: ModeSettings;
  /** Missing in development, where the development server connects rooms. */
  const __V2_ROOMS__: SupabaseSettings | null | undefined;
}
