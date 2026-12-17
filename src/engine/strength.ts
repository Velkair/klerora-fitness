// Générateur de programmes de renforcement / musculation et règles de progression
import { available, EXERCISES, exById } from '../data/exercises';
import type { Duration, Equipment, Exercise, Goal, Level, Location, Profile, Program, ProgramDay, ProgramItem, ProgramStyle, Session } from '../data/types';
import type { Routine } from '../data/routines';
import { GOAL_SHORT } from '../data/types';
import { uid } from './dates';

type Pattern = 'squat' | 'hinge' | 'push_h' | 'push_v' | 'pull_v' | 'pull_h' | 'lunge' | 'glute' | 'core' | 'core2' | 'calves' | 'biceps' | 'triceps' | 'shoulder_iso' | 'chest_iso' | 'cardio' | 'cardio2';

// Du plus exigeant au plus accessible
const PATTERN: Record<Pattern, string[]> = {
  squat: ['squat_barre', 'squat_goblet', 'squat_halteres', 'squat'],
  hinge: ['souleve_de_terre', 'souleve_jambes_tendues', 'swing_kettlebell', 'good_morning', 'pont_fessier'],
  push_h: ['developpe_couche', 'developpe_halteres', 'pompes', 'pompes_genoux'],
  push_v: ['developpe_militaire_barre', 'developpe_militaire', 'pompes_piquees', 'pompes_genoux'],
  pull_v: ['tractions', 'tirage_vertical', 'rowing_inverse', 'rowing_elastique', 'superman'],
  pull_h: ['rowing_barre', 'rowing_haltere', 'rowing_inverse', 'rowing_elastique', 'superman'],
  lunge: ['fente_bulgare', 'fentes_halteres', 'fentes', 'step_up'],
  glute: ['hip_thrust', 'pont_une_jambe', 'pont_fessier'],
  core: ['hollow', 'gainage', 'dead_bug'],
  core2: ['releves_jambes', 'gainage_lateral', 'russian_twist', 'bird_dog', 'crunch'],
  calves: ['mollets'],
  biceps: ['curl_halteres', 'curl_elastique', 'rowing_inverse'],
  triceps: ['extension_triceps', 'dips_banc', 'pompes'],
  shoulder_iso: ['elevations_laterales', 'ecartes_elastique'],
  chest_iso: ['ecarte_halteres', 'pompes'],
  cardio: ['burpees', 'swing_kettlebell', 'jump_squat', 'mountain_climbers', 'jumping_jacks'],
  cardio2: ['corde_a_sauter', 'mountain_climbers', 'montees_genoux', 'jumping_jacks'],
};

const LV = (l: Level) => (l === 'debutant' ? 0 : l === 'intermediaire' ? 1 : 2);

export function pickFor(pattern: Pattern, level: Level, equipment: Equipment[], location: Location, exclude: Set<string>): Exercise | undefined {
  const ids = PATTERN[pattern];
  const ok = ids.map(exById).filter((e): e is Exercise => !!e && !exclude.has(e.id) && available(e, equipment) && e.location.includes(location));
  // le premier exercice qui n'excède pas le niveau ; débutant : on privilégie le plus accessible maîtrisable
  return ok.find((e) => LV(e.level) <= LV(level)) ?? ok[ok.length - 1];
}

interface Scheme { sets: number; reps: string; rest: number; circuit: boolean }
export function scheme(goal: Goal, level: Level, ex: Exercise, compound = !!ex.compound): Scheme {
  const lv = LV(level);
  const timed = ex.mode === 'temps';
  const t = (s: number) => `${s} s`;
  switch (goal) {
    case 'force':
      if (timed) return { sets: 3, reps: t(30 + lv * 10), rest: 60, circuit: false };
      return compound && ex.loadable ? { sets: 3 + lv, reps: lv ? '4-6' : '6-8', rest: 150, circuit: false } : { sets: 3, reps: '8-10', rest: 90, circuit: false };
    case 'prise_muscle':
      if (timed) return { sets: 3, reps: t(40), rest: 60, circuit: false };
      return { sets: 3 + (lv >= 1 && compound ? 1 : 0), reps: compound ? '8-12' : '10-15', rest: compound ? 90 : 60, circuit: false };
    case 'perte_poids':
    case 'endurance':
      if (timed) return { sets: 3, reps: t(30 + lv * 10), rest: 20, circuit: true };
      return { sets: 3, reps: '15-20', rest: 30, circuit: true };
    case 'vitesse':
    case 'competition':
      if (timed) return { sets: 3, reps: t(30 + lv * 10), rest: 45, circuit: false };
      return { sets: 3, reps: compound ? '6-8' : '10-12', rest: compound ? 90 : 60, circuit: false };
    case 'mobilite':
      return { sets: 2, reps: timed ? t(45) : '10-12', rest: 30, circuit: false };
    default:
      if (timed) return { sets: 3, reps: t(30 + lv * 10), rest: 45, circuit: false };
      return { sets: 3, reps: '10-12', rest: 60, circuit: false };
  }
}

// Modèles de séances (motifs de mouvements par jour)
function dayTemplates(freq: number, goal: Goal, level: Level): { name: string; focus: string; patterns: Pattern[] }[] {
  const fullA = { name: 'Full body A', focus: 'Corps entier', patterns: ['squat', 'push_h', 'pull_h', 'hinge', 'core', 'lunge', 'shoulder_iso', 'calves'] as Pattern[] };
  const fullB = { name: 'Full body B', focus: 'Corps entier', patterns: ['hinge', 'push_v', 'pull_v', 'lunge', 'core2', 'glute', 'biceps', 'triceps'] as Pattern[] };
  const fullC = { name: 'Full body C', focus: 'Corps entier', patterns: ['lunge', 'push_h', 'pull_h', 'glute', 'core', 'squat', 'triceps', 'calves'] as Pattern[] };
  const upper = { name: 'Haut du corps', focus: 'Pectoraux, dos, épaules, bras', patterns: ['push_h', 'pull_h', 'push_v', 'pull_v', 'shoulder_iso', 'biceps', 'triceps', 'core'] as Pattern[] };
  const lower = { name: 'Bas du corps', focus: 'Jambes, fessiers, gainage', patterns: ['squat', 'hinge', 'lunge', 'glute', 'calves', 'core2', 'core'] as Pattern[] };
  const push = { name: 'Poussée', focus: 'Pectoraux, épaules, triceps', patterns: ['push_h', 'push_v', 'chest_iso', 'shoulder_iso', 'triceps', 'core'] as Pattern[] };
  const pull = { name: 'Tirage', focus: 'Dos, biceps, arrière d’épaules', patterns: ['pull_v', 'pull_h', 'hinge', 'biceps', 'core2', 'shoulder_iso'] as Pattern[] };
  const legs = { name: 'Jambes', focus: 'Quadriceps, ischios, fessiers', patterns: ['squat', 'hinge', 'lunge', 'glute', 'calves', 'core'] as Pattern[] };
  const metcon = { name: 'Circuit brûle-graisses', focus: 'Cardio et renforcement', patterns: ['cardio', 'squat', 'push_h', 'lunge', 'cardio2', 'pull_h', 'core', 'glute'] as Pattern[] };
  const runner = { name: 'Renfo coureur', focus: 'Fessiers, mollets, gainage', patterns: ['lunge', 'glute', 'calves', 'hinge', 'core', 'core2', 'squat'] as Pattern[] };

  if (goal === 'competition' || goal === 'vitesse' || goal === 'endurance') {
    const days = [runner, { ...fullA, name: 'Force générale' }, runner, fullB];
    return days.slice(0, Math.max(1, Math.min(4, freq)));
  }
  if (goal === 'perte_poids') return [metcon, fullA, { ...metcon, name: 'Circuit 2', patterns: ['cardio2', 'lunge', 'push_v', 'hinge', 'cardio', 'core2', 'pull_v'] as Pattern[] }, fullB, metcon].slice(0, Math.max(1, Math.min(5, freq)));
  if (freq <= 1) return [fullA];
  if (freq === 2) return [fullA, fullB];
  if (freq === 3) return goal === 'prise_muscle' && LV(level) >= 1 ? [push, pull, legs] : [fullA, fullB, fullC];
  if (freq === 4) return [upper, lower, { ...upper, name: 'Haut du corps B', patterns: ['push_v', 'pull_v', 'push_h', 'pull_h', 'chest_iso', 'biceps', 'triceps', 'core2'] as Pattern[] }, { ...lower, name: 'Bas du corps B', patterns: ['hinge', 'squat', 'glute', 'lunge', 'calves', 'core'] as Pattern[] }];
  return [push, pull, legs, upper, lower, fullA].slice(0, Math.min(6, freq));
}

function countFor(duration: Duration, circuit: boolean): number {
  // ≈ 6 à 8 min d'échauffement / retour au calme compris
  if (duration === 15) return circuit ? 5 : 3;
  if (duration === 30) return circuit ? 6 : 4;
  if (duration === 45) return circuit ? 7 : 5;
  return circuit ? 8 : 7;
}

export interface ProgramOptions {
  goal: Goal;
  level: Level;
  duration: Duration;
  location: Location;
  equipment: Equipment[];
  frequency: number;
  weeks?: number;
  name?: string;
}

export function generateProgram(o: ProgramOptions): Program {
  const eq: Equipment[] = o.location === 'salle' ? ['halteres', 'barre', 'kettlebell', 'banc', 'barre_traction', 'machines', 'poulie', 'elastiques', 'corde', 'tapis'] : o.equipment;
  const templates = o.goal === 'mobilite' ? [] : dayTemplates(o.frequency, o.goal, o.level);
  const days: ProgramDay[] = templates.map((t, di) => {
    const used = new Set<string>();
    const items: ProgramItem[] = [];
    const probe = scheme(o.goal, o.level, exById('squat'));
    const n = countFor(o.duration, probe.circuit);
    for (const p of t.patterns) {
      if (items.length >= n) break;
      const ex = pickFor(p, o.level, eq, o.location, used);
      if (!ex) continue;
      used.add(ex.id);
      const sc = scheme(o.goal, o.level, ex);
      const shortSession = o.duration === 15 && !sc.circuit;
      items.push({
        exerciseId: ex.id,
        sets: shortSession ? Math.min(sc.sets, 3) : o.duration === 30 && !sc.circuit ? Math.min(sc.sets, 3) : sc.sets,
        reps: sc.reps + (ex.unilateral && !sc.reps.includes('s') ? ' / côté' : ''),
        restSec: sc.rest,
        note: sc.circuit ? 'En circuit : enchaîne les exercices, repos à la fin du tour' : undefined,
      });
    }
    return {
      id: `j${di + 1}`,
      name: t.name,
      focus: t.focus,
      warmupRoutineId: 'echauffement_general',
      cooldownRoutineId: 'retour_au_calme',
      items,
    };
  });
  if (o.goal === 'mobilite') {
    const mob = (name: string, ids: string[]): ProgramDay => ({
      id: uid(),
      name,
      focus: 'Mobilité et souplesse',
      items: ids.map((id) => (exById(id) && available(exById(id), eq) ? id : 'bird_dog')).filter((id, i, a) => a.indexOf(id) === i).map((id) => ({ exerciseId: id, sets: 2, reps: exById(id)?.mode === 'temps' ? '45 s' : '10', restSec: 15 })),
    });
    days.push(
      mob('Hanches et bas du dos', ['cercles_hanches', 'etirement_psoas', 'meilleur_etirement', 'pigeon', 'chat_vache', 'pont_fessier']),
      mob('Haut du corps et colonne', ['cercles_bras', 'rotation_thoracique', 'ecartes_elastique', 'cobra', 'posture_enfant', 'mobilite_nuque']),
      mob('Jambes et chevilles', ['mobilite_chevilles', 'balances_jambes', 'etirement_ischios', 'etirement_quadriceps', 'etirement_mollets', 'papillon']),
    );
    days.splice(Math.max(1, o.frequency));
  }
  const style: ProgramStyle | undefined = o.goal === 'mobilite' ? 'mobilite' : undefined;
  const tips: string[] = [
    'Échauffe-toi toujours 5 à 8 minutes avant la première série.',
    'La technique passe avant la charge : arrête la série si la forme se dégrade.',
    o.goal === 'force' ? 'Garde 1 à 2 répétitions en réserve sur les séries lourdes.' : 'Termine chaque série en gardant 1 à 3 répétitions en réserve.',
    'Laisse au moins 48 h avant de retravailler intensément le même groupe musculaire.',
  ];
  if (o.goal === 'perte_poids') tips.push('L’alimentation fait l’essentiel du résultat : suis tes repas dans l’onglet Nutrition.');
  if (o.goal === 'prise_muscle') tips.push('Vise 1,6 à 2 g de protéines par kilo de poids de corps chaque jour.');
  const progression = progressionRules(o.goal);
  return {
    id: uid(),
    name: o.name ?? `${o.goal === 'competition' ? 'Renfo coureur' : GOAL_SHORT[o.goal]} · ${days.length}×/semaine · ${o.duration} min`,
    style,
    goal: o.goal,
    level: o.level,
    durationMin: o.duration,
    location: o.location,
    equipment: eq,
    frequency: days.length,
    weeks: o.weeks ?? 8,
    days,
    tips,
    progression,
    createdAt: new Date().toISOString(),
    active: true,
  };
}

export function progressionRules(goal: Goal): string[] {
  if (goal === 'perte_poids' || goal === 'endurance')
    return ['Semaines 1-2 : apprends les mouvements, 3 tours du circuit.', 'Semaines 3-5 : ajoute 5 s de travail ou 2 répétitions par exercice.', 'Semaines 6-8 : 4 tours, repos réduit de 10 s.', 'Une semaine plus légère toutes les 4 à 6 semaines.'];
  if (goal === 'mobilite') return ['Allonge chaque maintien de 5 s par semaine.', 'Cherche plus d’amplitude sans douleur.', 'Pratique idéalement chaque jour, même 10 minutes.'];
  return [
    'Double progression : quand toutes les séries atteignent le haut de la fourchette de répétitions, augmente la charge (+2,5 kg haut du corps, +5 kg bas du corps) ou passe à une variante plus difficile.',
    'Sans matériel : ajoute 2 répétitions, ralentis la descente (3 s) ou passe à la variante suivante.',
    'Toutes les 4 à 6 semaines, fais une semaine plus légère (−30 % de volume).',
    'Note tes charges à chaque séance : l’appli te propose automatiquement la suivante.',
  ];
}

/** Séance ponctuelle centrée sur une zone (utilisée par le coach) */
export function quickWorkout(focus: 'jambes' | 'haut' | 'abdos' | 'full' | 'cardio' | 'mobilite' | 'dos' | 'pectoraux' | 'bras' | 'fessiers' | 'epaules' | 'yoga' | 'pilates', duration: Duration, profile: Pick<Profile, 'level' | 'equipment' | 'location' | 'goals'>): Program {
  if (focus === 'yoga' || focus === 'pilates' || focus === 'mobilite') {
    const p = generateSoftProgram([focus], duration, profile.level, 1);
    return { ...p, name: p.days[0].name, active: false, custom: true };
  }
  const map: Record<string, Pattern[]> = {
    jambes: ['squat', 'lunge', 'hinge', 'glute', 'calves', 'core', 'squat'],
    fessiers: ['glute', 'hinge', 'lunge', 'squat', 'core2'],
    haut: ['push_h', 'pull_h', 'push_v', 'pull_v', 'shoulder_iso', 'biceps', 'triceps'],
    pectoraux: ['push_h', 'chest_iso', 'push_v', 'triceps', 'core'],
    dos: ['pull_v', 'pull_h', 'hinge', 'biceps', 'core2'],
    epaules: ['push_v', 'shoulder_iso', 'pull_h', 'core'],
    bras: ['biceps', 'triceps', 'push_h', 'pull_h'],
    abdos: ['core', 'core2', 'cardio2', 'glute'],
    full: ['squat', 'push_h', 'pull_h', 'hinge', 'core', 'lunge'],
    cardio: ['cardio', 'squat', 'cardio2', 'push_h', 'lunge', 'core'],
    mobilite: [],
  };
  const goal: Goal = focus === 'cardio' ? 'perte_poids' : profile.goals[0] === 'force' || profile.goals[0] === 'prise_muscle' ? profile.goals[0] : 'forme';
  const used = new Set<string>();
  const items: ProgramItem[] = [];
  const isCircuit = goal === 'perte_poids';
  const n = countFor(duration, isCircuit);
  const eq: Equipment[] = profile.location === 'salle' ? ['halteres', 'barre', 'kettlebell', 'banc', 'barre_traction', 'machines', 'poulie', 'elastiques'] : profile.equipment;
  for (const p of map[focus] ?? map.full) {
    if (items.length >= n) break;
    // on autorise un 2e exercice du même motif (ex : 2 squats différents)
    const ex = pickFor(p, profile.level, eq, profile.location, used);
    if (!ex) continue;
    used.add(ex.id);
    const sc = scheme(goal, profile.level, ex);
    items.push({ exerciseId: ex.id, sets: sc.sets, reps: sc.reps + (ex.unilateral && !sc.reps.includes('s') ? ' / côté' : ''), restSec: sc.rest });
  }
  const label: Record<string, string> = { jambes: 'Jambes', fessiers: 'Fessiers', haut: 'Haut du corps', pectoraux: 'Pectoraux', dos: 'Dos', epaules: 'Épaules', bras: 'Bras', abdos: 'Abdos et gainage', full: 'Corps entier', cardio: 'Cardio', mobilite: 'Mobilité' };
  return {
    id: uid(),
    name: `${label[focus]} · ${duration} min`,
    goal,
    level: profile.level,
    durationMin: duration,
    location: profile.location,
    equipment: eq,
    frequency: 1,
    weeks: 1,
    days: [{ id: 'j1', name: `${label[focus]} ${duration} min`, focus: label[focus], warmupRoutineId: 'echauffement_general', cooldownRoutineId: 'retour_au_calme', items }],
    tips: ['Échauffe-toi 5 minutes avant de commencer.'],
    progression: progressionRules(goal),
    createdAt: new Date().toISOString(),
    active: false,
    custom: true,
  };
}

/* ---------- Charges et records ---------- */
export const epley = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));

export function parseRange(reps: string): { min: number; max: number; timed: boolean } {
  const timed = /s\b|sec/.test(reps);
  const m = reps.match(/(\d+)\s*-\s*(\d+)/);
  if (m) return { min: +m[1], max: +m[2], timed };
  const n = parseInt(reps, 10) || 10;
  return { min: n, max: n, timed };
}

/** Dernière performance d'un exercice et suggestion pour la prochaine séance */
export function lastPerformance(exerciseId: string, sessions: Session[]) {
  const s = [...sessions].sort((a, b) => b.date.localeCompare(a.date)).find((x) => x.exercises?.some((e) => e.exerciseId === exerciseId && e.sets.some((st) => st.done)));
  if (!s) return null;
  const ex = s.exercises!.find((e) => e.exerciseId === exerciseId)!;
  return { date: s.date, sets: ex.sets.filter((x) => x.done) };
}

export function suggestNext(exerciseId: string, reps: string, sessions: Session[]): { kg?: number; reps?: number; sec?: number; text: string } | null {
  const last = lastPerformance(exerciseId, sessions);
  const ex = exById(exerciseId);
  if (!last || !ex) return null;
  const r = parseRange(reps);
  if (r.timed || ex.mode === 'temps') {
    const best = Math.max(...last.sets.map((s) => s.sec ?? 0));
    if (!best) return null;
    const hitAll = last.sets.every((s) => (s.sec ?? 0) >= r.max);
    return { sec: hitAll ? best + 5 : best, text: hitAll ? `+5 s par rapport à la dernière fois (${best} s)` : `Dernière fois : ${best} s` };
  }
  const kg = Math.max(...last.sets.map((s) => s.kg ?? 0));
  const allTop = last.sets.length > 0 && last.sets.every((s) => (s.reps ?? 0) >= r.max);
  if (ex.loadable && kg > 0) {
    const lower = ['jambes', 'fessiers'].includes(ex.category) || ex.id === 'souleve_de_terre';
    const inc = lower ? 5 : 2.5;
    if (allTop) return { kg: kg + inc, reps: r.min, text: `Toutes les séries réussies : passe à ${(kg + inc).toLocaleString('fr-FR')} kg` };
    return { kg, text: `Garde ${kg.toLocaleString('fr-FR')} kg et vise une répétition de plus` };
  }
  const bestReps = Math.max(...last.sets.map((s) => s.reps ?? 0));
  if (allTop) return { reps: bestReps + 2, text: `Objectif : ${bestReps + 2} répétitions ou variante plus difficile` };
  return { reps: bestReps, text: `Dernière fois : ${bestReps} répétitions au mieux` };
}

/** Estimation de la dépense (kcal) : MET × poids × heures */
export function estimateKcal(met: number, kg: number, sec: number) {
  return Math.round(met * kg * (sec / 3600));
}

export const exercisesFor = (goal: Goal) => EXERCISES.filter((e) => e.goals.includes(goal));


/* ---------- Yoga, Pilates, mobilité : séances guidées chronométrées ---------- */
type Soft = 'yoga' | 'pilates' | 'mobilite';
const FLOW: Record<Soft, { open: string[]; main: string[][]; close: string[] }> = {
  yoga: {
    open: ['respiration', 'chat_vache', 'yoga_montagne'],
    main: [
      ['yoga_chien_tete_en_bas', 'yoga_guerrier_1', 'yoga_guerrier_2', 'yoga_triangle', 'yoga_arbre', 'yoga_chaise'],
      ['cobra', 'yoga_bateau', 'pigeon', 'papillon', 'etirement_ischios', 'rotation_thoracique', 'pilates_pont', 'posture_enfant'],
    ],
    close: ['yoga_savasana'],
  },
  pilates: {
    open: ['respiration', 'pilates_pont'],
    main: [
      ['pilates_hundred', 'pilates_single_leg_stretch', 'pilates_roll_up', 'pilates_criss_cross', 'dead_bug', 'yoga_bateau', 'pilates_teaser'],
      ['pilates_cercles_jambe', 'pilates_elevations_laterales', 'pilates_coquillage', 'pilates_swimming', 'bird_dog', 'pilates_spine_stretch', 'pilates_scie', 'gainage_lateral'],
    ],
    close: ['posture_enfant'],
  },
  mobilite: {
    open: ['marche_active', 'cercles_bras'],
    main: [
      ['cercles_hanches', 'etirement_psoas', 'meilleur_etirement', 'mobilite_chevilles', 'balances_jambes'],
      ['chat_vache', 'rotation_thoracique', 'pigeon', 'etirement_ischios', 'papillon', 'cobra', 'etirement_mollets'],
    ],
    close: ['respiration'],
  },
};
const SOFT_LABEL: Record<Soft, string> = { yoga: 'Yoga', pilates: 'Pilates', mobilite: 'Mobilité' };

/** Une séance guidée qui remplit la durée demandée (maintiens de 45 s à 2 min selon le niveau) */
export function softDay(style: Soft, duration: Duration, level: Level, variant = 0, id = 'j1'): ProgramDay {
  const lv = LV(level);
  const hold = style === 'pilates' ? 50 + lv * 10 : 45 + lv * 15;
  const budget = duration * 60;
  const f = FLOW[style];
  const ok = (eid: string) => { const e = exById(eid); return !!e && LV(e.level) <= lv; };
  const rot = <T,>(a: T[], k: number) => a.map((_, i) => a[(i + k) % a.length]);
  const items: ProgramItem[] = [];
  let used = 0;
  const push = (eid: string, sec: number) => {
    const e = exById(eid)!;
    const total = e.unilateral ? sec * 2 : sec;
    items.push({ exerciseId: eid, sets: 1, reps: `${total} s`, restSec: 0, note: e.unilateral ? 'Les deux côtés' : undefined });
    used += total + 8;
  };
  for (const eid of f.open.slice(0, duration >= 30 ? 2 : 1)) push(eid, duration >= 30 ? 60 : 45);
  const closeSec = style === 'yoga' ? Math.min(240, Math.max(90, budget * 0.08)) : 60;
  const pools = f.main.map((pool, k) => rot(pool.filter(ok), variant * (k + 2)));
  let round = 0;
  while (used + closeSec < budget - 20 && round < 6) {
    let added = false;
    for (const pool of pools) for (const eid of pool) {
      if (used + closeSec >= budget - 20) break;
      if (items.filter((x) => x.exerciseId === eid).length > round) continue;
      push(eid, Math.round(hold * (round ? 0.8 : 1)));
      added = true;
    }
    if (!added) break;
    round++;
  }
  push(f.close[0], Math.round(closeSec));
  const focus = style === 'yoga' ? (variant % 2 ? 'Souplesse et détente' : 'Énergie et équilibre') : style === 'pilates' ? (variant % 2 ? 'Fessiers, dos et posture' : 'Sangle abdominale et contrôle') : 'Hanches, dos et chevilles';
  return { id, name: `${SOFT_LABEL[style]} ${duration} min${variant ? ' · ' + String.fromCharCode(65 + (variant % 3)) : ''}`, focus, style, items };
}

/** Programme yoga / Pilates / mobilité (ou alternance) */
export function generateSoftProgram(styles: Soft[], duration: Duration, level: Level, frequency: number, goal: Goal = 'bien_etre'): Program {
  const st = styles.length ? styles : ['yoga' as Soft];
  const days: ProgramDay[] = Array.from({ length: Math.max(1, Math.min(6, frequency)) }, (_, i) => softDay(st[i % st.length], duration, level, Math.floor(i / st.length) + (i % 2), `j${i + 1}`));
  const name = st.length > 1 ? st.map((x) => SOFT_LABEL[x]).join(' & ') : SOFT_LABEL[st[0]];
  return {
    id: uid(),
    name: `${name} · ${days.length}×/semaine · ${duration} min`,
    style: st[0],
    goal,
    level,
    durationMin: duration,
    location: 'domicile',
    equipment: ['tapis'],
    frequency: days.length,
    weeks: 8,
    days,
    tips: [
      'Respire lentement par le nez : la respiration guide chaque mouvement.',
      'Cherche une sensation d’étirement agréable, jamais une douleur.',
      st.includes('pilates') ? 'En Pilates, la qualité prime : peu de répétitions, parfaitement contrôlées.' : 'En yoga, tiens chaque posture sans forcer et relâche en expirant.',
      'Un tapis et éventuellement un coussin ou un bloc suffisent.',
    ],
    progression: [
      'Semaines 1-2 : découvre les postures, version la plus simple.',
      'Semaines 3-5 : allonge chaque maintien de 10 s, approfondis doucement.',
      'Semaines 6-8 : passe aux variantes de niveau supérieur ou à des séances plus longues.',
    ],
    createdAt: new Date().toISOString(),
    active: true,
  };
}

/** Convertit une journée de programme guidée en routine chronométrée */
export function dayToRoutine(program: Program, day: ProgramDay): Routine {
  const style = (day.style ?? program.style ?? 'mobilite') as ProgramStyle;
  return {
    id: `prog:${program.id}:${day.id}`,
    name: day.name,
    kind: style === 'yoga' ? 'yoga' : style === 'pilates' ? 'pilates' : 'mobilite',
    when: day.focus,
    steps: day.items.map((it) => {
      const r = parseRange(it.reps);
      const ex = exById(it.exerciseId);
      const sec = r.timed ? r.max * it.sets : Math.max(30, r.max * 5 * it.sets);
      return { exerciseId: it.exerciseId, sec, bothSides: ex?.unilateral, note: r.timed ? it.note : `${it.sets > 1 ? it.sets + ' × ' : ''}${it.reps} répétitions${it.note ? ' · ' + it.note : ''}` };
    }),
  };
}
export const isGuided = (program: Program, day?: ProgramDay) => !!(day?.style ?? program.style) && (day?.style ?? program.style) !== 'renfo';
