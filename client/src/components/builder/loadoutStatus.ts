import type { BuildCheck } from '@/types/builder';

export type LoadoutStatus = {
  tone: 'idle' | 'error' | 'warning' | 'ready';
  label: string;
  neededDone: number;
  neededTotal: number;
  progress: string; // how the essentials are going, worded so it doesn't sound like a limit
};

// The one-line state of the setup, shared by the loadout bar and the mobile bar
export function loadoutStatus(check: BuildCheck): LoadoutStatus {
  const needed = check.slots.filter((s) => s.required);
  const neededDone = needed.filter((s) => check.picks.some((p) => p.slot === s.key)).length;
  const errors = check.issues.filter((i) => i.severity === 'error').length;
  const warnings = check.issues.length - errors;

  const toGo = needed.length - neededDone;
  const progress =
    toGo === 0 ? 'Essentials done, extras are optional' : `${toGo} essential ${toGo === 1 ? 'part' : 'parts'} to go`;
  const base = { neededDone, neededTotal: needed.length, progress };
  if (errors > 0) return { ...base, tone: 'error', label: errors === 1 ? '1 clash' : `${errors} clashes` };
  if (check.canAdd && warnings > 0) return { ...base, tone: 'warning', label: warnings === 1 ? 'Fits, 1 note' : `Fits, ${warnings} notes` };
  if (check.canAdd) return { ...base, tone: 'ready', label: 'All parts fit' };
  return { ...base, tone: 'idle', label: check.picks.length === 0 ? 'Nothing picked yet' : 'Parts still needed' };
}

export const TONE_DOT: Record<LoadoutStatus['tone'], string> = {
  idle: 'bg-muted/40',
  error: 'bg-error',
  warning: 'bg-warning',
  ready: 'bg-success',
};
