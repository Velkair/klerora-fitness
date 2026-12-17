// Besoins nutritionnels et plan de repas adapté à l'objectif et à l'entraînement du jour.
// Repères indicatifs (Mifflin-St Jeor), jamais présentés comme un avis médical.
import type { DayPlan, Goal, Macros, MealType, PlannedMeal, Profile, Recipe, Session, Settings } from '../data/types';
import { ingredientTags } from '../data/recipes';

export const ACTIVITY_FACTOR = { sedentaire: 1.2, leger: 1.35, actif: 1.5, tres_actif: 1.7 } as const;

export function bmr(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'age'>): number {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'h' ? 5 : -161);
}

export interface Targets extends Macros {
  bmr: number;
  maintenance: number;
  exerciseKcal: number;
  waterMl: number;
  goal: Goal;
  note: string;
  adjustment: number; // kcal ajoutées/retirées par rapport à l'entretien
}

/** Dépense estimée d'une séance (course : ≈ 1 kcal/kg/km ; autre : MET) */
export function sessionKcal(type: string, kg: number, durationMin: number, distanceKm?: number): number {
  if ((type === 'course' || type === 'marche') && distanceKm) return Math.round(kg * distanceKm * (type === 'course' ? 1.0 : 0.6));
  const met = type === 'muscu' ? 5 : type === 'mobilite' ? 2.5 : type === 'yoga' ? 3 : type === 'pilates' ? 3.5 : type === 'velo' ? 7 : type === 'natation' ? 7 : 5;
  return Math.round(met * kg * (durationMin / 60));
}

export function dailyTargets(p: Profile, exerciseKcal: number, goalOverride?: Goal): Targets {
  const goal = goalOverride ?? p.goals[0] ?? 'forme';
  const b = bmr(p);
  const maint = b * ACTIVITY_FACTOR[p.activity] + exerciseKcal;
  let kcal = maint;
  let note = 'Apport d’entretien : ton poids reste stable.';
  if (goal === 'perte_poids') {
    const deficit = Math.min(550, maint * 0.18);
    const floor = Math.max(b * 1.05, p.sex === 'h' ? 1500 : 1200);
    kcal = Math.max(floor, maint - deficit);
    note = `Déficit modéré (≈ ${Math.round(maint - kcal)} kcal) pour perdre environ 0,3 à 0,5 kg par semaine sans perdre de muscle.`;
  } else if (goal === 'prise_muscle') {
    kcal = maint + Math.min(350, maint * 0.1);
    note = 'Léger surplus pour construire du muscle en limitant la prise de gras.';
  } else if (goal === 'endurance' || goal === 'competition' || goal === 'vitesse') {
    note = 'Entretien, avec davantage de glucides les jours d’entraînement pour performer et bien récupérer.';
  }
  // Poids de référence : limité à un IMC de 25 pour ne pas surestimer les protéines
  const refKg = Math.min(p.weightKg, 25 * (p.heightCm / 100) ** 2);
  const protPerKg = goal === 'perte_poids' ? 2.0 : goal === 'prise_muscle' || goal === 'force' ? 1.8 : goal === 'endurance' || goal === 'competition' || goal === 'vitesse' ? 1.6 : 1.5;
  const protein = Math.round(refKg * protPerKg);
  const fat = Math.round(Math.max(refKg * 0.9, (kcal * 0.22) / 9));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const waterMl = Math.round((p.weightKg * 35 + (exerciseKcal > 0 ? 500 + exerciseKcal * 0.6 : 0)) / 50) * 50;
  return { kcal: Math.round(kcal), protein, carbs, fat, fiber: p.sex === 'h' ? 30 : 25, bmr: Math.round(b), maintenance: Math.round(maint), exerciseKcal, waterMl, goal, note, adjustment: Math.round(kcal - maint) };
}

export interface Slot { mealType: MealType; share: number }
export function slotsFor(mealsPerDay: number, training: 'aucun' | 'matin' | 'soir'): Slot[] {
  let s: Slot[];
  if (mealsPerDay <= 3) s = [{ mealType: 'petit_dejeuner', share: 0.28 }, { mealType: 'dejeuner', share: 0.4 }, { mealType: 'diner', share: 0.32 }];
  else if (mealsPerDay === 4) s = [{ mealType: 'petit_dejeuner', share: 0.25 }, { mealType: 'dejeuner', share: 0.35 }, { mealType: 'collation', share: 0.12 }, { mealType: 'diner', share: 0.28 }];
  else s = [{ mealType: 'petit_dejeuner', share: 0.22 }, { mealType: 'collation', share: 0.1 }, { mealType: 'dejeuner', share: 0.3 }, { mealType: 'collation', share: 0.1 }, { mealType: 'diner', share: 0.28 }];
  if (training !== 'aucun') {
    const idx = s.findIndex((x) => x.mealType === 'collation');
    if (idx >= 0) s[idx] = { ...s[idx], mealType: training === 'soir' ? 'pre_entrainement' : 'post_entrainement' };
    else s = s.map((x) => ({ ...x, share: x.share * 0.9 })).concat([{ mealType: training === 'soir' ? 'pre_entrainement' : 'post_entrainement', share: 0.1 }]);
  }
  return s;
}

export function allowed(r: Recipe, p: Pick<Profile, 'diet' | 'excludedFoods'>): boolean {
  if (p.diet === 'vegan' && !r.diet.vegan) return false;
  if (p.diet === 'vegetarien' && !r.diet.vegetarien) return false;
  if (p.diet === 'pescetarien' && !r.diet.pescetarien) return false;
  const tags = ingredientTags(r);
  const names = r.ingredients.map((i) => i.name.toLowerCase()).join(' ');
  for (const ex of p.excludedFoods) {
    const e = ex.toLowerCase().trim();
    if (!e) continue;
    if (tags.has(e as never) || names.includes(e) || r.name.toLowerCase().includes(e) || r.tags.some((t) => t.toLowerCase().includes(e))) return false;
    if ((e === 'lactose' || e === 'lait') && !r.diet.sansLactose) return false;
    if (e === 'gluten' && !r.diet.sansGluten) return false;
  }
  return true;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Choisit les recettes et calcule les portions pour approcher les cibles du jour */
export function buildDayPlan(date: string, p: Profile, targets: Targets, recipes: Recipe[], training: 'aucun' | 'matin' | 'soir', locked: PlannedMeal[] = []): DayPlan {
  const slots = slotsFor(p.mealsPerDay, training);
  const ok = recipes.filter((r) => allowed(r, p));
  const used = new Set<string>(locked.map((l) => l.recipeId));
  const meals: PlannedMeal[] = [];
  const protRatio = targets.protein / targets.kcal; // g de protéines par kcal visés
  slots.forEach((slot, i) => {
    const occ = slots.slice(0, i).filter((x) => x.mealType === slot.mealType).length;
    const lockedMeal = locked.filter((l) => l.mealType === slot.mealType)[occ];
    if (lockedMeal) { meals.push({ ...lockedMeal, locked: true }); return; }
    const kcal = targets.kcal * slot.share;
    const cands = ok.filter((r) => r.mealTypes.includes(slot.mealType) && !used.has(r.id));
    const pool = cands.length ? cands : ok.filter((r) => r.mealTypes.includes(slot.mealType));
    if (!pool.length) return;
    const scored = pool
      .map((r) => {
        const portions = Math.min(2.5, Math.max(0.5, Math.round((kcal / Math.max(50, r.perServing.kcal)) * 4) / 4));
        // Écart aux cibles du créneau sur les trois macronutriments (les lipides comptent davantage)
        const m = r.perServing;
        const kc = Math.max(1, m.kcal);
        const dp = Math.abs((m.protein * 4) / kc - (targets.protein * 4) / targets.kcal);
        const dc = Math.abs((m.carbs * 4) / kc - (targets.carbs * 4) / targets.kcal);
        const df = Math.abs((m.fat * 9) / kc - (targets.fat * 9) / targets.kcal);
        let score = -(dp * 22 + dc * 14 + df * 22) - Math.abs(portions - 1) * 1.5;
        void protRatio;
        if (r.favorite) score += 3;
        if (r.source === 'klerora-repas') score += 1; // privilégie les recettes du foyer
        if (p.diet === 'omnivore' && (r.tags.includes('volaille') || (ingredientTags(r).has('viande') && /poulet|dinde/i.test(r.name)))) score += 0.8; // goût : un peu de viande blanche
        if ((training !== 'aucun' || targets.goal === 'endurance' || targets.goal === 'competition') && r.tags.includes('endurance')) score += 1;
        score += ((hash(date + r.id + i) % 1000) / 1000) * 3; // variété d'un jour à l'autre
        return { r, portions, score };
      })
      .sort((a, b) => b.score - a.score);
    const pick = scored[0];
    used.add(pick.r.id);
    meals.push({ mealType: slot.mealType, recipeId: pick.r.id, portions: pick.portions });
  });
  return { id: date, date, meals };
}

export function sumMacros(items: Macros[]): Macros {
  const m = items.reduce((a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat, fiber: (a.fiber ?? 0) + (b.fiber ?? 0) }), { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  return { kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat), fiber: Math.round(m.fiber ?? 0) };
}
export const scale = (m: Macros, k: number): Macros => ({ kcal: Math.round(m.kcal * k), protein: Math.round(m.protein * k), carbs: Math.round(m.carbs * k), fat: Math.round(m.fat * k), fiber: Math.round((m.fiber ?? 0) * k) });

export function planMacros(plan: DayPlan, byId: Record<string, Recipe>): Macros {
  return sumMacros(plan.meals.map((m) => (byId[m.recipeId] ? scale(byId[m.recipeId].perServing, m.portions) : { kcal: 0, protein: 0, carbs: 0, fat: 0 })));
}

/** Entraînement prévu ou réalisé du jour → dépense et moment */
export function trainingOfDay(date: string, sessions: Session[], planned: { type: string; durationMin: number; distanceKm?: number }[], kg: number) {
  const done = sessions.filter((s) => s.date.slice(0, 10) === date);
  let kcal = 0;
  let when: 'aucun' | 'matin' | 'soir' = 'aucun';
  for (const s of done) {
    kcal += s.calories ?? sessionKcal(s.type, kg, s.durationSec / 60, s.distanceM ? s.distanceM / 1000 : undefined);
    when = new Date(s.date).getHours() < 13 ? 'matin' : 'soir';
  }
  // séances prévues restantes (les appelants ne passent que celles qui ne sont pas encore faites)
  for (const p of planned) { kcal += sessionKcal(p.type, kg, p.durationMin, p.distanceKm); if (when === 'aucun') when = 'soir'; }
  return { kcal, when };
}

/** Indice de masse corporelle (repère, sans interprétation médicale) */
export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;

/** Cibles du jour : calcul automatique, ou valeurs saisies à la main dans « Mes objectifs » */
export function targetsFor(p: Profile, settings: Pick<Settings, 'nutritionMode' | 'manualTargets'>, exerciseKcal: number): Targets {
  const auto = dailyTargets(p, exerciseKcal);
  if (settings.nutritionMode !== 'manuel') return auto;
  const m = settings.manualTargets;
  const extra = m.addTraining ? exerciseKcal : 0;
  return { ...auto, kcal: Math.round(m.kcal + extra), protein: m.protein, carbs: Math.round(m.carbs + extra / 4), fat: m.fat, adjustment: Math.round(m.kcal + extra - auto.maintenance), note: `Objectifs personnalisés${m.addTraining ? ', dépense des séances ajoutée automatiquement' : ''}.` };
}
