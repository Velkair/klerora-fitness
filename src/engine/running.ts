// Générateur de plans de course à pied (5 km → marathon, endurance, vitesse)
// Principes : progression du volume ≤ 10 %/semaine, semaine d'allègement toutes les 4 semaines,
// affûtage avant la course, allures issues de la VDOT (actuelle → visée, progressivement).
import type { Level, PaceRange, Phase, PlannedRun, RaceDistance, RunGoal, RunPlan, RunType, RunWeek, Session } from '../data/types';
import { RACE_LABEL, RACE_METERS } from '../data/types';
import { addDays, mondayOf, today, uid, weekday, daysBetween } from './dates';
import { fmtDuration, fmtPace, predictTime, riegel, trainingPaces, vdot } from './pace';

export interface RunPlanParams {
  goal: RunGoal;
  targetSec?: number;
  raceDate?: string;
  startDate: string;
  sessionsPerWeek: number; // 2 à 6
  currentKm: number;
  currentVdot: number;
  level: Level;
  days: number[]; // jours disponibles (0 = lundi)
  weeks?: number;
}
export interface PlanMod {
  fromWeek: number;
  vdotDelta: number;
  volumeFactor: number;
  lighterQuality?: boolean;
  note: string;
  date: string;
}

const DEFAULT_WEEKS: Record<RunGoal, number> = { '5k': 8, '10k': 10, semi: 12, marathon: 16, endurance: 8, vitesse: 8 };
const PEAK_KM: Record<RunGoal, [number, number, number]> = {
  '5k': [25, 35, 50],
  '10k': [30, 42, 58],
  semi: [35, 48, 65],
  marathon: [50, 65, 85],
  endurance: [30, 45, 60],
  vitesse: [25, 35, 50],
};
const LONG_CAP: Record<RunGoal, number> = { '5k': 12, '10k': 16, semi: 20, marathon: 32, endurance: 20, vitesse: 14 };
const LVL = (l: Level) => (l === 'debutant' ? 0 : l === 'intermediaire' ? 1 : 2);

export const isRace = (g: RunGoal): g is RaceDistance => g === '5k' || g === '10k' || g === 'semi' || g === 'marathon';

/** VDOT estimée sans course de référence, selon le niveau */
export function defaultVdot(level: Level): number {
  return level === 'debutant' ? 32 : level === 'intermediaire' ? 40 : 48;
}

/** Progression réaliste de VDOT sur une durée (points) */
export function realisticGain(weeks: number, level: Level): number {
  const perWeek = level === 'debutant' ? 0.4 : level === 'intermediaire' ? 0.3 : 0.18;
  return Math.min(weeks * perWeek, level === 'avance' ? 3 : 6);
}

export interface Feasibility {
  status: 'facile' | 'realiste' | 'ambitieux' | 'tres_ambitieux';
  gainNeeded: number;
  gainRealistic: number;
  message: string;
}
export function feasibility(currentVdot: number, goalVdot: number, weeks: number, level: Level): Feasibility {
  const need = goalVdot - currentVdot;
  const real = realisticGain(weeks, level);
  let status: Feasibility['status'];
  if (need <= real * 0.4) status = 'facile';
  else if (need <= real) status = 'realiste';
  else if (need <= real * 1.5) status = 'ambitieux';
  else status = 'tres_ambitieux';
  const msg = {
    facile: 'Objectif tout à fait accessible : on peut même viser un peu plus vite.',
    realiste: 'Objectif réaliste avec un entraînement régulier.',
    ambitieux: 'Objectif ambitieux : faisable si tu enchaînes les semaines sans interruption.',
    tres_ambitieux: 'Objectif très ambitieux pour ce délai. Je te conseille plus de semaines de préparation ou un objectif intermédiaire.',
  }[status];
  return { status, gainNeeded: need, gainRealistic: real, message: msg };
}

/** Choisit des jours bien espacés parmi les jours disponibles, sortie longue le week-end si possible */
export function pickDays(available: number[], n: number): number[] {
  const avail = (available.length ? [...new Set(available)] : [1, 3, 6]).sort((a, b) => a - b);
  const pool = avail.length >= n ? avail : [0, 1, 2, 3, 4, 5, 6];
  // Jour de la sortie longue : dimanche > samedi > dernier jour dispo
  const longDay = pool.includes(6) ? 6 : pool.includes(5) ? 5 : pool[pool.length - 1];
  const chosen = [longDay];
  while (chosen.length < n) {
    let best = -1, bestScore = -1;
    for (const d of pool) {
      if (chosen.includes(d)) continue;
      const gap = Math.min(...chosen.map((c) => Math.min(Math.abs(c - d), 7 - Math.abs(c - d))));
      if (gap > bestScore) { bestScore = gap; best = d; }
    }
    if (best < 0) break;
    chosen.push(best);
  }
  return chosen.sort((a, b) => a - b);
}

interface Built { distanceKm: number; warmup: string; main: string; recovery: string; cooldown: string; pace: PaceRange; title: string }

const r1 = (x: number) => Math.round(x * 2) / 2; // arrondi au demi-km

function racePaceFor(goal: RunGoal, v: number, targetSec?: number): number {
  if (isRace(goal)) {
    const d = RACE_METERS[goal];
    return (targetSec ?? predictTime(v, d)) / (d / 1000);
  }
  return predictTime(v, 10000) / 10;
}

/** Construit une séance « qualité » selon le type et la progression dans la phase (0 → 1) */
function quality(type: RunType, goal: RunGoal, v: number, prog: number, light: boolean, targetSec?: number, maxKm = 99): Built {
  for (let step = 0; step < 8; step++) {
    const b = qualityRaw(type, goal, v, Math.max(0, prog - step * 0.17), light, targetSec);
    if (b.distanceKm <= maxKm || step === 7 || prog - step * 0.17 <= 0) return b;
  }
  return qualityRaw(type, goal, v, 0, true, targetSec);
}

function qualityRaw(type: RunType, goal: RunGoal, v: number, prog: number, light: boolean, targetSec?: number): Built {
  const p = trainingPaces(v);
  const warmKm = 2.5, coolKm = 1.5;
  const warm = `${warmKm} km en endurance (${fmtPace(p.ef.max)}) + 4 lignes droites progressives`;
  const cool = `${coolKm} km très facile puis étirements légers`;
  const pick = <T,>(arr: T[]) => arr[Math.min(arr.length - 1, Math.floor((light ? Math.max(0, prog - 0.4) : prog) * arr.length))];
  if (type === 'seuil') {
    const blocks = pick([[2, 8], [3, 8], [2, 12], [3, 10], [2, 15], [4, 8]] as [number, number][]);
    const workKm = (blocks[0] * blocks[1] * 60) / p.seuil.min;
    return {
      title: `Seuil ${blocks[0]} × ${blocks[1]} min`,
      distanceKm: r1(warmKm + coolKm + workKm + blocks[0] * 0.3),
      warmup: warm,
      main: `${blocks[0]} × ${blocks[1]} min à allure seuil (${fmtPace(p.seuil.min, false)}–${fmtPace(p.seuil.max)}) : effort « confortablement difficile », tu peux dire quelques mots.`,
      recovery: '2 min de trot entre chaque bloc',
      cooldown: cool,
      pace: p.seuil,
    };
  }
  if (type === 'fractionne_long') {
    const [n, m] = pick([[4, 800], [5, 1000], [4, 1200], [6, 1000], [5, 1200], [4, 1600]] as [number, number][]);
    return {
      title: `Fractionné ${n} × ${m >= 1000 ? (m / 1000).toLocaleString('fr-FR') + ' km' : m + ' m'}`,
      distanceKm: r1(warmKm + coolKm + (n * m) / 1000 + (n - 1) * 0.4),
      warmup: warm,
      main: `${n} × ${m} m à allure VMA longue (${fmtPace(p.intervalle.min, false)}–${fmtPace(p.intervalle.max)}), temps cible par répétition : ${fmtDuration((p.intervalle.min * m) / 1000)}.`,
      recovery: `${m >= 1200 ? '3' : '2'} min de trot entre les répétitions (récupération active)`,
      cooldown: cool,
      pace: p.intervalle,
    };
  }
  if (type === 'fractionne_court') {
    if (prog < 0.15 && !light) {
      return {
        title: 'Endurance + accélérations',
        distanceKm: r1(6),
        warmup: `15 min en endurance (${fmtPace(p.ef.max)})`,
        main: `8 × 30 s rapide mais relâché (${fmtPace(p.repetition.max)}) / 1 min 30 trot. Travail de foulée, jamais à fond.`,
        recovery: '1 min 30 de trot',
        cooldown: '10 min très facile',
        pace: p.repetition,
      };
    }
    const [n, m] = pick([[8, 200], [10, 300], [10, 400], [12, 400], [8, 500], [6, 600]] as [number, number][]);
    return {
      title: `Fractionné ${n} × ${m} m`,
      distanceKm: r1(warmKm + coolKm + (n * m * 2) / 1000),
      warmup: warm,
      main: `${n} × ${m} m vite (${fmtPace(p.repetition.min, false)}–${fmtPace(p.repetition.max)}), soit ${fmtDuration((p.repetition.min * m) / 1000)} par répétition. Reste relâché, foulée dynamique.`,
      recovery: `${m} m de trot entre les répétitions`,
      cooldown: cool,
      pace: p.repetition,
    };
  }
  // Allure spécifique
  const rp = racePaceFor(goal, v, targetSec);
  const pace = { min: rp - 3, max: rp + 3 };
  let blocks: [number, number];
  if (goal === 'marathon') blocks = pick([[2, 4], [3, 4], [2, 6], [2, 8], [3, 6]] as [number, number][]);
  else if (goal === 'semi') blocks = pick([[3, 2], [3, 3], [2, 5], [3, 4], [2, 6]] as [number, number][]);
  else if (goal === '10k') blocks = pick([[4, 1], [3, 2], [5, 1.5], [3, 2.5], [2, 3]] as [number, number][]);
  else blocks = pick([[5, 0.6], [5, 0.8], [5, 1], [6, 1], [3, 1.6]] as [number, number][]);
  const work = blocks[0] * blocks[1];
  const label = isRace(goal) ? RACE_LABEL[goal].toLowerCase() : '10 km';
  return {
    title: `Allure ${label} ${blocks[0]} × ${blocks[1].toLocaleString('fr-FR')} km`,
    distanceKm: r1(warmKm + coolKm + work + (blocks[0] - 1) * 0.5),
    warmup: warm,
    main: `${blocks[0]} × ${blocks[1].toLocaleString('fr-FR')} km à ton allure objectif ${label} (${fmtPace(rp)}). Régularité avant tout : chaque kilomètre au même temps.`,
    recovery: goal === '5k' ? '1 min 30 de trot' : '3 min de trot',
    cooldown: cool,
    pace,
  };
}

function easy(km: number, v: number, kind: 'ef' | 'recuperation', strides = false): Built {
  const p = trainingPaces(v);
  const pace = kind === 'ef' ? p.ef : p.recuperation;
  return {
    title: kind === 'ef' ? `Endurance ${r1(km).toLocaleString('fr-FR')} km` : `Récupération ${r1(km).toLocaleString('fr-FR')} km`,
    distanceKm: r1(km),
    warmup: '5 min de marche rapide ou trot très lent',
    main:
      kind === 'ef'
        ? `${r1(km).toLocaleString('fr-FR')} km en aisance respiratoire (${fmtPace(pace.min, false)}–${fmtPace(pace.max)}) : tu dois pouvoir parler en phrases complètes.${strides ? ' Termine par 4 lignes droites de 80 m progressives.' : ''}`
        : `${r1(km).toLocaleString('fr-FR')} km très facile (${fmtPace(pace.min, false)}–${fmtPace(pace.max)}). Aucune pression sur l'allure : c'est une séance de régénération.`,
    recovery: '—',
    cooldown: '5 min de marche + mobilité des hanches',
    pace,
  };
}

function longRun(km: number, goal: RunGoal, v: number, phase: Phase, prog: number, targetSec?: number): Built {
  const p = trainingPaces(v);
  const finish = phase === 'specifique' && (goal === 'semi' || goal === 'marathon') && km >= 12;
  const rp = racePaceFor(goal, v, targetSec);
  const finKm = finish ? Math.min(goal === 'marathon' ? 10 : 5, Math.round(km * (0.15 + prog * 0.15))) : 0;
  return {
    title: `Sortie longue ${r1(km).toLocaleString('fr-FR')} km`,
    distanceKm: r1(km),
    warmup: '10 premières minutes plus lentes que l’endurance',
    main: finish
      ? `${r1(km - finKm).toLocaleString('fr-FR')} km en endurance (${fmtPace(p.ef.max)}) puis ${finKm} km à allure objectif (${fmtPace(rp)}).`
      : `${r1(km).toLocaleString('fr-FR')} km en endurance fondamentale (${fmtPace(p.ef.min, false)}–${fmtPace(p.ef.max)}). Hydrate-toi toutes les 20–25 min au-delà d’1 h.`,
    recovery: '—',
    cooldown: 'Marche 5 min, étirements doux et collation de récupération dans l’heure',
    pace: p.ef,
  };
}

function raceDay(goal: RaceDistance, v: number, targetSec?: number): Built {
  const d = RACE_METERS[goal];
  const t = targetSec ?? predictTime(v, d);
  const pace = t / (d / 1000);
  return {
    title: `Course : ${RACE_LABEL[goal]}`,
    distanceKm: Math.round((d / 1000) * 10) / 10,
    warmup: goal === 'marathon' || goal === 'semi' ? '10 min de trot léger + 3 accélérations progressives' : '15 min de trot + 4 accélérations',
    main: `Objectif ${fmtDuration(t)} soit ${fmtPace(pace)}. Pars légèrement plus prudemment sur les 2 premiers kilomètres, puis cale-toi sur l'allure. Termine fort si tu en as encore sous le pied.`,
    recovery: '—',
    cooldown: 'Marche, hydratation, repas riche en glucides et protéines',
    pace: { min: pace - 3, max: pace + 3 },
  };
}

function phaseOf(i: number, n: number, race: boolean, goal: RunGoal): Phase {
  const taper = race ? (goal === 'marathon' ? 3 : goal === 'semi' ? 2 : 1) : 0;
  if (race && i === n - 1) return 'course';
  if (race && i >= n - taper) return 'affutage';
  if ((i + 1) % 4 === 0 && i < n - taper - 1) return 'allegement';
  const usable = n - taper;
  if (i < Math.max(1, Math.round(usable * 0.3))) return 'base';
  if (i < Math.round(usable * 0.7)) return 'developpement';
  return 'specifique';
}

/** Génère les semaines d'un plan (déterministe à partir des paramètres et des ajustements) */
export function buildWeeks(params: RunPlanParams, mods: PlanMod[] = []): RunWeek[] {
  const race = isRace(params.goal) && !!params.raceDate;
  const startMonday = mondayOf(params.startDate);
  let n = params.weeks ?? DEFAULT_WEEKS[params.goal];
  if (params.raceDate) n = Math.max(4, Math.min(24, Math.floor(daysBetween(startMonday, params.raceDate) / 7) + 1));
  const goalVdot = params.targetSec && isRace(params.goal) ? vdot(RACE_METERS[params.goal], params.targetSec) : params.currentVdot + realisticGain(n, params.level) * 0.8;
  const lvl = LVL(params.level);
  const spw = Math.max(2, Math.min(6, params.sessionsPerWeek));
  const startKm = Math.max(params.currentKm || [12, 20, 30][lvl], spw * 4);
  const peakTarget = Math.max(startKm, PEAK_KM[params.goal][lvl] * (spw / 4) ** 0.5);
  const days = pickDays(params.days, spw);
  const longDay = days.includes(6) ? 6 : days.includes(5) ? 5 : days[days.length - 1];

  const weeks: RunWeek[] = [];
  let build = startKm; // volume de construction (hors allègements)
  let lastBuildTotal: number | undefined;
  for (let i = 0; i < n; i++) {
    const phase = phaseOf(i, n, race, params.goal);
    const mod = mods.filter((m) => m.fromWeek <= i);
    const vdelta = mod.reduce((s, m) => s + m.vdotDelta, 0);
    const vf = mod.reduce((s, m) => s * m.volumeFactor, 1);
    const lighter = mods.some((m) => m.fromWeek === i && m.lighterQuality);
    // Progression : +8 % (≤ 10 %) jusqu'au pic, plafonné
    if (i > 0 && phase !== 'allegement' && phase !== 'affutage' && phase !== 'course') build = Math.min(peakTarget, build * 1.08);
    let km = build;
    if (phase === 'allegement') km = build * 0.75;
    if (phase === 'affutage') km = build * (i === n - 2 ? 0.7 : 0.8);
    if (phase === 'course') km = build * 0.5;
    km *= vf;
    // VDOT d'entraînement : progression linéaire vers l'objectif jusqu'à la phase spécifique
    const progress = Math.min(1, i / Math.max(1, Math.round(n * 0.7)));
    const vEff = params.currentVdot + (goalVdot - params.currentVdot) * Math.min(1, progress) * 0.85 + vdelta;
    const prog = n > 1 ? i / (n - 1) : 1;

    const monday = addDays(startMonday, i * 7);
    const slots: { day: number; kind: 'q1' | 'q2' | 'ef' | 'rec' | 'long' | 'race' }[] = [];
    const others = days.filter((d) => d !== longDay);
    const kinds: ('q1' | 'q2' | 'ef' | 'rec')[] =
      spw === 2 ? ['q1'] : spw === 3 ? ['q1', 'ef'] : spw === 4 ? ['q1', 'ef', 'q2'] : spw === 5 ? ['q1', 'ef', 'q2', 'rec'] : ['q1', 'ef', 'q2', 'rec', 'ef'];
    others.forEach((d, k) => slots.push({ day: d, kind: kinds[k] ?? 'ef' }));
    slots.push({ day: longDay, kind: 'long' });

    // En semaine de course, la course remplace la sortie longue au jour J
    let raceDow = -1;
    if (phase === 'course' && params.raceDate) {
      raceDow = weekday(params.raceDate);
      const idx = slots.findIndex((s) => s.kind === 'long');
      slots.splice(idx, 1);
      const conflict = slots.findIndex((s) => s.day === raceDow);
      if (conflict >= 0) slots.splice(conflict, 1);
      // pas de séance la veille de la course
      const eve = slots.findIndex((s) => s.day === raceDow - 1);
      if (eve >= 0) slots.splice(eve, 1);
      slots.push({ day: raceDow, kind: 'race' });
      slots.sort((a, b) => a.day - b.day);
    }

    const runs: PlannedRun[] = [];
    const qType = (which: 'q1' | 'q2'): RunType => {
      const g = params.goal;
      if (phase === 'base') return which === 'q1' ? 'fractionne_court' : 'seuil';
      if (phase === 'allegement') return which === 'q1' ? 'seuil' : 'fractionne_court';
      if (phase === 'affutage' || phase === 'course') return isRace(g) ? 'allure_specifique' : 'seuil';
      if (phase === 'specifique') {
        if (which === 'q1') return isRace(g) ? 'allure_specifique' : g === 'vitesse' ? 'fractionne_court' : 'seuil';
        return g === '5k' || g === 'vitesse' ? 'fractionne_court' : g === '10k' ? 'fractionne_long' : 'seuil';
      }
      // développement : alterne selon la semaine
      if (g === '5k' || g === 'vitesse') return which === 'q1' ? (i % 2 ? 'fractionne_court' : 'fractionne_long') : 'seuil';
      if (g === '10k') return which === 'q1' ? (i % 2 ? 'fractionne_long' : 'seuil') : 'fractionne_court';
      return which === 'q1' ? (i % 2 ? 'seuil' : 'fractionne_long') : 'allure_specifique';
    };

    // 1) séances à contenu fixe
    const built: { slot: (typeof slots)[number]; b: Built; type: RunType }[] = [];
    let used = 0;
    const q2Active = phase !== 'base' && phase !== 'allegement' && !lighter && phase !== 'course';
    // Budget : sortie longue ≈ 1/3, séances faciles ≥ 5 km, le reste pour la qualité
    const nQ = slots.filter((s) => s.kind === 'q1' || (s.kind === 'q2' && q2Active)).length;
    const nEasy = slots.filter((s) => s.kind === 'ef' || s.kind === 'rec' || (s.kind === 'q2' && !q2Active)).length;
    const longPlanned = Math.min(LONG_CAP[params.goal], km * 0.33);
    const qBudget = Math.max(6, (km - longPlanned - nEasy * 5) / Math.max(1, nQ));
    for (const s of slots) {
      if (s.kind === 'q1' || (s.kind === 'q2' && q2Active)) {
        const light = phase === 'allegement' || phase === 'affutage' || phase === 'course' || lighter;
        const t = qType(s.kind as 'q1' | 'q2');
        const b = quality(t, params.goal, vEff, phase === 'base' ? prog * 0.6 : prog, light, params.targetSec, qBudget);
        if (phase === 'course') {
          b.title = 'Rappel d’allure (léger)';
          b.main = `3 × 1 km à allure objectif (${fmtPace(racePaceFor(params.goal, vEff, params.targetSec))}), récupération 2 min. Juste pour garder les sensations, sans fatigue.`;
          b.distanceKm = 6;
        }
        built.push({ slot: s, b, type: t });
        used += b.distanceKm;
      } else if (s.kind === 'race' && isRace(params.goal)) {
        const b = raceDay(params.goal, vEff, params.targetSec);
        built.push({ slot: s, b, type: 'course' });
        used += b.distanceKm;
      }
    }
    // 2) sortie longue
    const longSlot = slots.find((s) => s.kind === 'long');
    if (longSlot) {
      const cap = LONG_CAP[params.goal] + (lvl === 2 && params.goal === 'semi' ? 2 : 0);
      const share = phase === 'allegement' || phase === 'affutage' ? 0.3 : 0.33;
      const lk = Math.max(5, Math.min(cap, km * share, phase === 'affutage' ? cap * 0.65 : cap, km - used - nEasy * 4));
      const b = longRun(lk, params.goal, vEff, phase, prog, params.targetSec);
      built.push({ slot: longSlot, b, type: 'sortie_longue' });
      used += b.distanceKm;
    }
    // 3) séances faciles pour compléter le volume
    const fill = slots.filter((s) => !built.some((x) => x.slot === s));
    const remaining = Math.max(fill.length * 3, km - used);
    fill.forEach((s, k) => {
      const kind = s.kind === 'rec' ? 'recuperation' : 'ef';
      const share = kind === 'recuperation' ? 0.7 : 1;
      const totalShare = fill.reduce((a, f) => a + (f.kind === 'rec' ? 0.7 : 1), 0);
      const kmEach = Math.max(kind === 'ef' ? 4 : 3, Math.min(kind === 'ef' ? 14 : 8, (remaining * share) / totalShare));
      const b = easy(kmEach, vEff, kind, kind === 'ef' && k === 0 && phase !== 'course');
      built.push({ slot: s, b, type: kind === 'ef' ? 'ef' : 'recuperation' });
    });

    built.sort((a, b) => a.slot.day - b.slot.day);
    // Garde-fou : jamais plus de +10 % par rapport à la dernière semaine de construction
    const capKm = (lastBuildTotal ?? startKm) * 1.1;
    const total = () => built.reduce((t, x) => t + x.b.distanceKm, 0);
    if (phase !== 'course') {
      for (let guard = 0; guard < 60 && total() > capKm + 0.25; guard++) {
        const flex = built
          .filter((x) => (x.type === 'ef' && x.b.distanceKm > 4) || (x.type === 'recuperation' && x.b.distanceKm > 3) || (x.type === 'sortie_longue' && x.b.distanceKm > 6))
          .sort((a, b) => b.b.distanceKm - a.b.distanceKm)[0];
        if (!flex) break;
        const nk = flex.b.distanceKm - 0.5;
        flex.b = flex.type === 'sortie_longue' ? longRun(nk, params.goal, vEff, phase, prog, params.targetSec) : easy(nk, vEff, flex.type === 'ef' ? 'ef' : 'recuperation', flex.b.main.includes('lignes droites'));
      }
      // Si le volume reste trop élevé, la 2e séance intense devient une endurance
      if (total() > capKm + 1) {
        const qs = built.filter((x) => x.slot.kind === 'q2');
        for (const q of qs) {
          if (total() <= capKm + 1) break;
          q.b = easy(Math.max(4, q.b.distanceKm - (total() - capKm)), vEff, 'ef');
          q.type = 'ef';
        }
      }
    }
    if (phase === 'base' || phase === 'developpement' || phase === 'specifique') lastBuildTotal = total();
    for (const { slot, b, type } of built) {
      const avgPace = (b.pace.min + b.pace.max) / 2;
      const isQ = type !== 'ef' && type !== 'recuperation' && type !== 'sortie_longue';
      runs.push({
        id: `w${i}-d${slot.day}`,
        day: slot.day,
        date: addDays(monday, slot.day),
        type,
        title: b.title,
        distanceKm: b.distanceKm,
        durationMin: Math.round((b.distanceKm * (isQ ? trainingPaces(vEff).ef.min * 0.92 : avgPace)) / 60),
        pace: { min: Math.round(b.pace.min), max: Math.round(b.pace.max) },
        warmup: b.warmup,
        main: b.main,
        recovery: b.recovery,
        cooldown: b.cooldown,
      });
    }
    weeks.push({ index: i, start: monday, phase, km: Math.round(runs.reduce((s, r) => s + r.distanceKm, 0) * 10) / 10, runs });
  }
  return weeks;
}

export function planName(goal: RunGoal, targetSec?: number): string {
  if (isRace(goal)) return `${RACE_LABEL[goal]}${targetSec ? ' en ' + fmtDuration(targetSec) : ''}`;
  return goal === 'endurance' ? 'Endurance générale' : 'Amélioration de la vitesse';
}

export function createPlan(params: RunPlanParams): RunPlan & { params: RunPlanParams; mods: PlanMod[] } {
  const weeks = buildWeeks(params);
  const goalVdot = params.targetSec && isRace(params.goal) ? vdot(RACE_METERS[params.goal], params.targetSec) : params.currentVdot + realisticGain(weeks.length, params.level) * 0.8;
  return {
    id: uid(),
    goal: params.goal,
    name: planName(params.goal, params.targetSec),
    targetSec: params.targetSec,
    raceDate: params.raceDate,
    startDate: weeks[0]?.start ?? params.startDate,
    startVdot: params.currentVdot,
    goalVdot,
    sessionsPerWeek: params.sessionsPerWeek,
    weeks,
    createdAt: new Date().toISOString(),
    adjustments: [],
    active: true,
    params,
    mods: [],
  };
}

/* ---------- Adaptation aux performances réelles ---------- */
export type FullPlan = RunPlan & { params: RunPlanParams; mods: PlanMod[]; edits?: Record<string, Partial<PlannedRun>> };

/** Réapplique les modifications faites à la main sur des séances du plan */
export function applyEdits(weeks: RunWeek[], edits?: Record<string, Partial<PlannedRun>>): RunWeek[] {
  if (!edits || !Object.keys(edits).length) return weeks;
  return weeks.map((w) => {
    const runs = w.runs.map((r) => (edits[r.id] ? { ...r, ...edits[r.id], id: r.id, day: edits[r.id].date ? weekday(edits[r.id].date!) : r.day } : r)).sort((a, b) => a.date.localeCompare(b.date));
    return { ...w, runs, km: Math.round(runs.reduce((t, r) => t + r.distanceKm, 0) * 10) / 10 };
  });
}

/** Change les paramètres d'un plan en cours (temps visé, date, sorties…) en gardant les semaines passées */
export function replan(plan: FullPlan, patch: Partial<RunPlanParams>, sessions: Session[], now = today()): FullPlan {
  const params = { ...plan.params, ...patch };
  const rebuilt = applyEdits(buildWeeks(params, plan.mods), plan.edits);
  const cur = plan.weeks.findIndex((w) => now >= w.start && now < addDays(w.start, 7));
  const keep = cur > 0 ? plan.weeks.slice(0, cur) : [];
  const weeks = [...keep, ...rebuilt.slice(keep.length)];
  const goalVdot = params.targetSec && isRace(params.goal) ? vdot(RACE_METERS[params.goal], params.targetSec) : plan.goalVdot;
  return linkSessions({ ...plan, params, weeks, goal: params.goal, name: planName(params.goal, params.targetSec), targetSec: params.targetSec, raceDate: params.raceDate, sessionsPerWeek: params.sessionsPerWeek, goalVdot, adjustments: [...plan.adjustments, { date: now, text: 'Objectifs modifiés : plan recalculé à partir de cette semaine.' }] }, sessions);
}

/** Associe les sorties réalisées aux séances prévues (même jour, ou ±1 jour pour le même type) */
export function linkSessions(plan: FullPlan, sessions: Session[]): FullPlan {
  const runs = sessions.filter((s) => s.type === 'course');
  const usedIds = new Set<string>();
  const weeks = plan.weeks.map((w) => ({
    ...w,
    runs: w.runs.map((r) => {
      if (r.doneSessionId && runs.some((s) => s.id === r.doneSessionId)) { usedIds.add(r.doneSessionId); return r; }
      return { ...r, doneSessionId: undefined };
    }),
  }));
  for (const w of weeks) {
    for (const r of w.runs) {
      if (r.doneSessionId) continue;
      const explicit = runs.find((s) => s.planSessionId === r.id && !usedIds.has(s.id));
      const cand = explicit ?? runs.find((s) => !usedIds.has(s.id) && !s.planSessionId && Math.abs(daysBetween(r.date, s.date.slice(0, 10))) <= 1);
      if (cand) { r.doneSessionId = cand.id; usedIds.add(cand.id); }
    }
  }
  return { ...plan, weeks };
}

/** Meilleure performance récente → VDOT estimée (courses ≥ 3 km des 6 dernières semaines) */
export function recentVdot(sessions: Session[], fromDate = addDays(today(), -42)): { vdot: number; session: Session } | null {
  let best: { vdot: number; session: Session } | null = null;
  for (const s of sessions) {
    if (s.type !== 'course' || !s.distanceM || s.distanceM < 3000 || s.date.slice(0, 10) < fromDate) continue;
    // Seules les courses de référence ou les sorties très soutenues reflètent le niveau réel
    const hard = s.isTest || s.runType === 'course' || (s.rpe ?? 0) >= 8;
    if (!hard) continue;
    const v = vdot(s.distanceM, s.durationSec);
    if (v > 20 && v < 85 && (!best || v > best.vdot)) best = { vdot: v, session: s };
  }
  return best;
}

export interface AdaptResult { plan: FullPlan; messages: string[] }

/** Adapte le plan : fatigue / séances manquées → allègement ; performance réelle → allures recalculées. */
export function adaptPlan(plan: FullPlan, sessions: Session[], now = today()): AdaptResult {
  let p = linkSessions(plan, sessions);
  const messages: string[] = [];
  const curWeek = p.weeks.findIndex((w) => now >= w.start && now < addDays(w.start, 7));
  if (curWeek < 0) return { plan: p, messages };
  const nextWeek = curWeek + 1;
  if (nextWeek >= p.weeks.length) return { plan: p, messages };
  if (p.mods.some((m) => m.fromWeek === nextWeek)) return { plan: p, messages }; // déjà ajusté

  // Bilan des 14 derniers jours
  const from = addDays(now, -14);
  const due = p.weeks.flatMap((w) => w.runs).filter((r) => r.date >= from && r.date < now && r.type !== 'course');
  const done = due.filter((r) => r.doneSessionId);
  const doneSessions = done.map((r) => sessions.find((s) => s.id === r.doneSessionId)!).filter(Boolean);
  const feelings = doneSessions.map((s) => s.feeling).filter((f): f is number => !!f);
  const avgFeel = feelings.length ? feelings.reduce((a, b) => a + b, 0) / feelings.length : 3;
  const completion = due.length ? done.length / due.length : 1;

  let volumeFactor = 1;
  let lighter = false;
  const notes: string[] = [];
  if (due.length >= 3 && completion < 0.6) {
    volumeFactor = 0.9;
    lighter = true;
    notes.push(`plusieurs séances non réalisées ces 2 dernières semaines (${done.length}/${due.length}) : la semaine prochaine est allégée de 10 % pour reprendre en douceur`);
  } else if (feelings.length >= 2 && avgFeel <= 2.2) {
    volumeFactor = 0.9;
    lighter = true;
    notes.push('ressenti difficile sur tes dernières sorties : volume −10 % et une seule séance intense la semaine prochaine');
  }

  // Niveau réel
  let vdotDelta = 0;
  const planned = p.startVdot + (p.goalVdot - p.startVdot) * Math.min(1, curWeek / Math.max(1, Math.round(p.weeks.length * 0.7))) * 0.85 + p.mods.reduce((s, m) => s + m.vdotDelta, 0);
  const rv = recentVdot(sessions, addDays(now, -21));
  if (rv) {
    const diff = rv.vdot - planned;
    if (diff > 0.8) { vdotDelta = Math.min(1, diff / 2); notes.push(`ta performance du ${rv.session.date.slice(8, 10)}/${rv.session.date.slice(5, 7)} montre un niveau supérieur : allures accélérées légèrement`); }
    else if (diff < -1.5 && !lighter) { vdotDelta = Math.max(-1, diff / 2); notes.push('ta dernière performance de référence est en dessous du prévu : allures ralenties pour rester dans la bonne zone'); }
  }

  if (volumeFactor !== 1 || vdotDelta !== 0 || lighter) {
    const text = notes.join(' ; ');
    const mod: PlanMod = { fromWeek: nextWeek, vdotDelta, volumeFactor, lighterQuality: lighter, note: text, date: now };
    const mods = [...p.mods, mod];
    // Le volume réduit ne s'applique qu'à une semaine : on remet le facteur à 1 la semaine suivante
    if (volumeFactor !== 1 && nextWeek + 1 < p.weeks.length) mods.push({ fromWeek: nextWeek + 1, vdotDelta: 0, volumeFactor: 1 / volumeFactor, note: '', date: now });
    const rebuilt = applyEdits(buildWeeks(p.params, mods), p.edits);
    const weeks = rebuilt.map((w, i) => (i <= curWeek ? p.weeks[i] : w));
    p = linkSessions({ ...p, weeks, mods, adjustments: [...p.adjustments, { date: now, text: text.charAt(0).toUpperCase() + text.slice(1) + '.' }] }, sessions);
    messages.push(text);
  }
  return { plan: p, messages };
}

/** Prévision du temps de course à partir d'une performance (Riegel + VDOT) */
export function predictions(v: number): { distance: RaceDistance; sec: number }[] {
  return (['5k', '10k', 'semi', 'marathon'] as RaceDistance[]).map((d) => ({ distance: d, sec: predictTime(v, RACE_METERS[d]) }));
}
export { riegel };
