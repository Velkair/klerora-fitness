// Navigation : un onglet = une pile d'écrans ; écrans plein écran (séance, routine, coach) par-dessus
import { createContext, useContext } from 'react';
import type { Program } from '../data/types';

export type Tab = 'accueil' | 'entrainer' | 'running' | 'nutrition' | 'moi';
export type Route =
  | { k: 'program'; id: string }
  | { k: 'programDay'; programId: string; dayId: string }
  | { k: 'newProgram' }
  | { k: 'exercise'; id: string }
  | { k: 'routine'; id: string }
  | { k: 'runWeek'; index: number }
  | { k: 'runSession'; runId: string }
  | { k: 'newPlan'; goal?: string; targetSec?: number; weeks?: number }
  | { k: 'calc' }
  | { k: 'logRun'; planRunId?: string; sessionId?: string }
  | { k: 'import' }
  | { k: 'recipe'; id: string; portions?: number }
  | { k: 'recipes' }
  | { k: 'weight' }
  | { k: 'stats' }
  | { k: 'history' }
  | { k: 'session'; id: string }
  | { k: 'records' }
  | { k: 'badges' }
  | { k: 'profile' }
  | { k: 'integrations' }
  | { k: 'settings' }
  | { k: 'repas' };

export interface Overlay {
  kind: 'workout' | 'routine' | 'coach';
  program?: Program;
  dayId?: string;
  routineId?: string;
}

export interface Nav {
  tab: Tab;
  go: (tab: Tab, route?: Route) => void;
  push: (r: Route) => void;
  back: () => void;
  open: (o: Overlay) => void;
  close: () => void;
}
export const NavCtx = createContext<Nav | null>(null);
export function useNav() {
  const n = useContext(NavCtx);
  if (!n) throw new Error('Nav manquante');
  return n;
}
