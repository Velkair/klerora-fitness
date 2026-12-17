// Statistiques, records, régularité, charge d'entraînement et badges
import type { RaceDistance, Session } from '../data/types';
import { RACE_METERS } from '../data/types';
import { addDays, mondayOf, today, daysBetween } from './dates';
import { epley } from './strength';

export interface WeekAgg { week: string; sessions: number; durationSec: number; distanceM: number; volumeKg: number; load: number }

/** Charge d'une séance : durée (min) × effort perçu (méthode Foster) ; effort estimé si non renseigné */
export function sessionLoad(s: Session): number {
  const rpe = s.rpe ?? (s.runType === 'fractionne_court' || s.runType === 'fractionne_long' || s.runType === 'seuil' || s.runType === 'course' ? 7 : s.type === 'mobilite' ? 2 : s.type === 'yoga' ? 3 : s.type === 'pilates' ? 4 : s.type === 'muscu' ? 6 : 4);
  return Math.round((s.durationSec / 60) * rpe);
}
export function volumeKg(s: Session): number {
  return (s.exercises ?? []).reduce((t, e) => t + e.sets.filter((x) => x.done).reduce((a, x) => a + (x.kg ?? 0) * (x.reps ?? 0), 0), 0);
}

export function weekly(sessions: Session[], weeks = 12, end = today()): WeekAgg[] {
  const out: WeekAgg[] = [];
  const last = mondayOf(end);
  for (let i = weeks - 1; i >= 0; i--) {
    const w = addDays(last, -7 * i);
    const we = addDays(w, 7);
    const ss = sessions.filter((s) => s.date.slice(0, 10) >= w && s.date.slice(0, 10) < we);
    out.push({
      week: w,
      sessions: ss.length,
      durationSec: ss.reduce((t, s) => t + s.durationSec, 0),
      distanceM: ss.filter((s) => s.type === 'course').reduce((t, s) => t + (s.distanceM ?? 0), 0),
      volumeKg: ss.reduce((t, s) => t + volumeKg(s), 0),
      load: ss.reduce((t, s) => t + sessionLoad(s), 0),
    });
  }
  return out;
}

export function monthly(sessions: Session[], year: number) {
  return Array.from({ length: 12 }, (_, m) => {
    const ss = sessions.filter((s) => +s.date.slice(0, 4) === year && +s.date.slice(5, 7) === m + 1);
    return { month: m, sessions: ss.length, durationSec: ss.reduce((t, s) => t + s.durationSec, 0), distanceM: ss.filter((s) => s.type === 'course').reduce((t, s) => t + (s.distanceM ?? 0), 0) };
  });
}

export function periodTotals(sessions: Session[], from: string, to: string) {
  const ss = sessions.filter((s) => s.date.slice(0, 10) >= from && s.date.slice(0, 10) < to);
  return {
    sessions: ss.length,
    durationSec: ss.reduce((t, s) => t + s.durationSec, 0),
    distanceM: ss.filter((s) => s.type === 'course').reduce((t, s) => t + (s.distanceM ?? 0), 0),
    volumeKg: ss.reduce((t, s) => t + volumeKg(s), 0),
    runs: ss.filter((s) => s.type === 'course').length,
  };
}

/* ---------- Records ---------- */
export interface RunRecord { distance: RaceDistance | '1k'; timeSec: number; sessionId: string; date: string; estimated: boolean }
export function runRecords(sessions: Session[]): RunRecord[] {
  const out: RunRecord[] = [];
  const targets: [RaceDistance | '1k', number][] = [['1k', 1000], ['5k', RACE_METERS['5k']], ['10k', RACE_METERS['10k']], ['semi', RACE_METERS.semi], ['marathon', RACE_METERS.marathon]];
  for (const [key, m] of targets) {
    let best: RunRecord | null = null;
    for (const s of sessions) {
      if (s.type !== 'course' || !s.distanceM || s.durationSec <= 0) continue;
      // tours (laps) d'1 km pour le record au kilomètre
      if (key === '1k' && s.laps?.length) {
        for (const l of s.laps) if (Math.abs(l.distanceM - 1000) < 30 && (!best || l.durationSec < best.timeSec)) best = { distance: key, timeSec: l.durationSec, sessionId: s.id, date: s.date, estimated: false };
      }
      // course d'une distance au moins égale (à 2 % près) : temps ramené à la distance exacte
      if (s.distanceM >= m * 0.98 && s.distanceM <= m * (key === '1k' ? 50 : 1.15)) {
        const t = (s.durationSec * m) / s.distanceM;
        const exact = s.distanceM <= m * 1.02;
        if (key === '1k' && !exact) continue; // record au km : uniquement sur tours ou course d'1 km
        if (!best || t < best.timeSec) best = { distance: key, timeSec: t, sessionId: s.id, date: s.date, estimated: !exact };
      }
    }
    if (best) out.push(best);
  }
  return out;
}

export interface LiftRecord { exerciseId: string; kg: number; reps: number; e1rm: number; date: string }
export function liftRecords(sessions: Session[]): LiftRecord[] {
  const best: Record<string, LiftRecord> = {};
  for (const s of sessions) for (const e of s.exercises ?? []) for (const st of e.sets) {
    if (!st.done || !st.kg || !st.reps) continue;
    const e1 = epley(st.kg, st.reps);
    if (!best[e.exerciseId] || e1 > best[e.exerciseId].e1rm) best[e.exerciseId] = { exerciseId: e.exerciseId, kg: st.kg, reps: st.reps, e1rm: Math.round(e1 * 10) / 10, date: s.date };
  }
  return Object.values(best).sort((a, b) => b.e1rm - a.e1rm);
}
export function bodyweightRecords(sessions: Session[]) {
  const best: Record<string, { exerciseId: string; reps?: number; sec?: number; date: string }> = {};
  for (const s of sessions) for (const e of s.exercises ?? []) for (const st of e.sets) {
    if (!st.done || st.kg) continue;
    const b = best[e.exerciseId];
    if (st.sec && (!b || (b.sec ?? 0) < st.sec)) best[e.exerciseId] = { exerciseId: e.exerciseId, sec: st.sec, date: s.date };
    else if (st.reps && !st.sec && (!b || (b.reps ?? 0) < st.reps)) best[e.exerciseId] = { exerciseId: e.exerciseId, reps: st.reps, date: s.date };
  }
  return Object.values(best);
}
export function longestRun(sessions: Session[]) {
  return sessions.filter((s) => s.type === 'course' && s.distanceM).sort((a, b) => (b.distanceM ?? 0) - (a.distanceM ?? 0))[0];
}

/* ---------- Régularité (jamais culpabilisante) ---------- */
export function weekStreak(sessions: Session[], now = today()): number {
  let n = 0;
  let w = mondayOf(now);
  const has = (wk: string) => sessions.some((s) => s.date.slice(0, 10) >= wk && s.date.slice(0, 10) < addDays(wk, 7));
  if (!has(w)) w = addDays(w, -7); // la semaine en cours n'est pas encore finie : on ne la compte pas contre toi
  while (has(w)) { n++; w = addDays(w, -7); }
  return n;
}

/* ---------- Charge et récupération ---------- */
export interface Recovery { acute: number; chronic: number; ratio: number; status: 'frais' | 'optimal' | 'charge' | 'surcharge'; message: string; daysSinceHard: number | null }
export function recovery(sessions: Session[], now = today()): Recovery {
  const load = (from: string, to: string) => sessions.filter((s) => s.date.slice(0, 10) > from && s.date.slice(0, 10) <= to).reduce((t, s) => t + sessionLoad(s), 0);
  const acute = load(addDays(now, -7), now);
  const chronic = load(addDays(now, -28), now) / 4;
  const ratio = chronic > 0 ? acute / chronic : acute > 0 ? 1.5 : 0;
  const hard = sessions.filter((s) => (s.rpe ?? 0) >= 7 || ['fractionne_court', 'fractionne_long', 'seuil', 'course'].includes(s.runType ?? '') || (s.distanceM ?? 0) >= 15000).sort((a, b) => b.date.localeCompare(a.date))[0];
  const daysSinceHard = hard ? daysBetween(hard.date.slice(0, 10), now) : null;
  let status: Recovery['status'];
  let message: string;
  if (chronic < 30 && acute < 60) { status = 'frais'; message = 'Tu es reposé : c’est le bon moment pour une séance de qualité.'; }
  else if (ratio < 0.8) { status = 'frais'; message = 'Charge plus légère que d’habitude : tu peux reprendre le rythme normal.'; }
  else if (ratio <= 1.3) { status = 'optimal'; message = 'Charge équilibrée : continue ainsi, tu progresses dans la zone idéale.'; }
  else if (ratio <= 1.5) { status = 'charge'; message = 'Semaine chargée : soigne ton sommeil et privilégie une séance facile demain.'; }
  else { status = 'surcharge'; message = 'Hausse de charge rapide : prévois une journée de récupération active avant la prochaine séance intense.'; }
  if (daysSinceHard === 0 && status !== 'surcharge') message = 'Séance intense aujourd’hui : place à la récupération (hydratation, repas complet, sommeil).';
  return { acute, chronic: Math.round(chronic), ratio: Math.round(ratio * 100) / 100, status, message, daysSinceHard };
}

/* ---------- Badges (facultatifs) ---------- */
export interface Badge { id: string; label: string; desc: string; icon: string; earned: boolean; progress: number }
export function badges(sessions: Session[]): Badge[] {
  const runs = sessions.filter((s) => s.type === 'course');
  const km = runs.reduce((t, s) => t + (s.distanceM ?? 0), 0) / 1000;
  const streak = weekStreak(sessions);
  const muscu = sessions.filter((s) => s.type === 'muscu').length;
  const longest = (longestRun(sessions)?.distanceM ?? 0) / 1000;
  const mk = (id: string, label: string, desc: string, icon: string, value: number, goal: number): Badge => ({ id, label, desc, icon, earned: value >= goal, progress: Math.min(1, value / goal) });
  return [
    mk('premiere', 'Premier pas', 'Réaliser ta première séance', 'spark', sessions.length, 1),
    mk('dix', 'Lancé', '10 séances réalisées', 'flame', sessions.length, 10),
    mk('cinquante', 'Pilier', '50 séances réalisées', 'crown', sessions.length, 50),
    mk('km50', '50 km', 'Courir 50 km au total', 'route', km, 50),
    mk('km250', '250 km', 'Courir 250 km au total', 'route', km, 250),
    mk('km1000', '1 000 km', 'Courir 1 000 km au total', 'globe', km, 1000),
    mk('dixk', 'Dix bornes', 'Une sortie de 10 km ou plus', 'medal', longest, 10),
    mk('semi', 'Semi-finisher', 'Une sortie de 21,1 km ou plus', 'trophy', longest, 21.09),
    mk('regulier4', 'Régulier', '4 semaines d’affilée avec au moins une séance', 'calendar', streak, 4),
    mk('regulier12', 'Inarrêtable', '12 semaines d’affilée', 'calendar', streak, 12),
    mk('force10', 'Force tranquille', '10 séances de renforcement', 'dumbbell', muscu, 10),
  ];
}
