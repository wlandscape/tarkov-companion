import { z } from 'zod';
import { floors, layers, type Layer } from '../../types/raid';
import { useState } from 'react';
const adjustment = z.object({
  x: z.number().min(-120).max(120),
  y: z.number().min(-120).max(120),
  percent: z.number().min(75).max(125),
  degrees: z.number().min(-15).max(15),
});
export type Adjustment = z.infer<typeof adjustment>;
export const neutral: Adjustment = { x: 0, y: 0, percent: 100, degrees: 0 };
const prefs = z.object({
  mapId: z.string(),
  adjustments: z.record(z.string(), adjustment).default({}),
  customMaps: z.array(z.string()).default([]),
  floor: z.enum(floors),
  hidden: z.array(z.enum(Object.keys(layers) as Layer[])),
  brightness: z.number().min(40).max(180),
  contrast: z.number().min(40).max(180),
  scale: z.number().min(18).max(46),
  labels: z.boolean(),
});
type Prefs = z.infer<typeof prefs>;
export function usePrefs(key: string) {
  const [pref, set] = useState<Prefs>(() => {
    try {
      return prefs.parse(JSON.parse(localStorage.getItem(key) ?? ''));
    } catch {
      return {
        mapId: '',
        adjustments: {},
        customMaps: [],
        floor: '1F',
        hidden: ['boss', 'lock', 'danger'],
        brightness: 100,
        contrast: 100,
        scale: 28,
        labels: false,
      };
    }
  });
  function change(p: Partial<Prefs>) {
    const next = { ...pref, ...p };
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* device settings remain in memory */
    }
  }
  return { pref, change };
}
