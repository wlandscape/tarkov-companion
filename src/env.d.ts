import type { ModeSettings } from './services/supabase/settings';

declare global {
  const __ATLAS_KEYS__: string[];
  const __COMPANION_MODE__: ModeSettings;
}
