// Agenda d'entraînement : sorties du plan running + séances du programme de renforcement
import type { PlannedRun, Profile, Program, ProgramDay, ProgramStyle, Session } from '../data/types';
import { RUN_TYPE_LABEL } from '../data/types';
import type { FullPlan } from './running';
import { addDays, mondayOf, weekday, daysBetween } from './dates';

export interface Planned {
  date: string;
  kind: 'run' | 'muscu';
  title: string;
  sub: string;
  durationMin: number;
  distanceKm?: number;
  run?: PlannedRun;
  programId?: string;
  day?: ProgramDay;
  doneSessionId?: string;
  style?: ProgramStyle;
}

/** Séances prévues sur une semaine (lundi donné) */
export function weekSchedule(monday: string, profile: Profile, plan: FullPlan | undefined, program: Program | undefined, sessions: Session[]): Planned[] {
  const out: Planned[] = [];
  const week = plan?.weeks.find((w) => w.start === monday);
  const runDays = new Set<number>();
  for (const r of week?.runs ?? []) {
    runDays.add(r.day);
    out.push({ date: r.date, kind: 'run', title: r.title, sub: `${RUN_TYPE_LABEL[r.type]} · ${r.distanceKm.toLocaleString('fr-FR')} km`, durationMin: r.durationMin, distanceKm: r.distanceKm, run: r, doneSessionId: r.doneSessionId });
  }
  if (program && program.days.length) {
    // Nombre de séances de renfo : séances totales − sorties, au moins 1 si un programme est actif
    const nStrength = Math.max(program.custom ? 0 : 1, Math.min(program.days.length + 1, profile.sessionsPerWeek - runDays.size));
    const days = [...profile.trainingDays].sort((a, b) => a - b);
    const free = days.filter((d) => !runDays.has(d));
    // à défaut de jour libre, on double un jour de course facile (renfo court après la sortie)
    const easyRunDays = (week?.runs ?? []).filter((r) => r.type === 'ef' || r.type === 'recuperation').map((r) => r.day);
    const slots = [...free, ...easyRunDays].slice(0, nStrength);
    // rotation des jours du programme d'une semaine à l'autre
    const weekIdx = Math.floor(daysBetween(mondayOf(program.createdAt.slice(0, 10)), monday) / 7);
    slots.sort((a, b) => a - b).forEach((d, i) => {
      const n = program.days.length;
      const pd = program.days[(((weekIdx * slots.length + i) % n) + n) % n];
      const date = addDays(monday, d);
      const done = sessions.find((s) => s.programId === program.id && s.date.slice(0, 10) === date);
      const style = pd.style ?? program.style;
      const guided = !!style && style !== 'renfo';
      out.push({ date, kind: 'muscu', title: pd.name, sub: guided ? `Séance guidée · ${program.durationMin} min` : `${pd.items.length} exercices · ${program.durationMin} min`, durationMin: program.durationMin, programId: program.id, day: pd, doneSessionId: done?.id, style });
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'run' ? -1 : 1));
}

export function nextPlanned(from: string, profile: Profile, plan: FullPlan | undefined, program: Program | undefined, sessions: Session[]): Planned | undefined {
  for (let w = 0; w < 3; w++) {
    const monday = addDays(mondayOf(from), w * 7);
    const items = weekSchedule(monday, profile, plan, program, sessions).filter((p) => p.date >= from && !p.doneSessionId && !p.run?.skipped);
    if (items.length) return items[0];
  }
  return undefined;
}

export const isToday = (d: string, today: string) => d === today;
export { weekday };
