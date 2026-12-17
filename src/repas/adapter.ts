// Passerelle Klerora - Repas → Klerora - Fitness
// Les recettes de Repas (quantités pour le foyer) deviennent des recettes Fitness « pour une portion »,
// avec la nutrition calculée exactement comme dans Repas (table Ciqual, poids réels).
import type { MealType, Recipe } from '../data/types';
import { BASE_INGREDIENTS } from './ingredients';
import { BASE_RECIPES as REPAS_BASE } from './recipes';
import type { Ingredient as RIngredient, Recipe as RRecipe, MealType as RMeal } from './types';

export type RepasIngredient = RIngredient;
export type RepasRecipe = RRecipe;

const MEAL: Record<RMeal, MealType> = { dejeuner: 'dejeuner', diner: 'diner', petitdej: 'petit_dejeuner', collation: 'collation' };
const MEAT = new Set(['boeuf', 'volaille', 'porc', 'agneau']);
const SEA = new Set(['poisson', 'fruits-de-mer']);

export function grams(ing: RIngredient, qty: number): number {
  if (ing.unit === 'g') return qty;
  if (ing.unit === 'ml') return qty * (ing.density ?? 1);
  return qty * (ing.gPerUnit ?? 100);
}

export function ingredientMap(custom: RIngredient[] = []): Map<string, RIngredient> {
  const m = new Map(BASE_INGREDIENTS.map((i) => [i.id, i]));
  for (const c of custom) m.set(c.id, c);
  return m;
}

export function adaptRecipe(r: RRecipe, ings: Map<string, RIngredient>): Recipe {
  const s = r.servings || 1;
  let kcal = 0, p = 0, c = 0, f = 0, fib = 0;
  const kinds = new Set<string>();
  const allergens = new Set<string>();
  const ingredients = r.ingredients.map((ri) => {
    const ing = ings.get(ri.id);
    if (!ing) return { name: ri.id.replace(/-/g, ' '), qty: ri.qty / s };
    const g = grams(ing, ri.qty) / s;
    kcal += (ing.nutri[0] * g) / 100;
    p += (ing.nutri[1] * g) / 100;
    c += (ing.nutri[2] * g) / 100;
    f += (ing.nutri[3] * g) / 100;
    fib += (ing.nutri[4] * g) / 100;
    if (ing.kind) kinds.add(ing.kind);
    ing.allergens?.forEach((a) => allergens.add(a));
    const pantry = ing.pantry && g < 5;
    return { name: pantry ? `${ing.name} (selon le goût)` : ing.name, grams: Math.round(g) || undefined, qty: ing.unit === 'pc' ? Math.round((ri.qty / s) * 100) / 100 : undefined, unit: ing.unit === 'pc' ? 'pièce(s)' : undefined };
  });
  const veg = ![...kinds].some((k) => MEAT.has(k) || SEA.has(k));
  return {
    id: `repas:${r.id}`,
    externalId: r.id,
    name: r.name,
    source: 'klerora-repas',
    mealTypes: r.meals.map((m) => MEAL[m]).filter(Boolean),
    tags: [r.protein, r.cuisine, ...r.tags, ...[...allergens].map((a) => `allergène ${a}`)],
    prepMin: (r.prep ?? 0) + (r.cook ?? 0),
    ingredients,
    steps: r.steps,
    perServing: { kcal: Math.round(kcal), protein: Math.round(p), carbs: Math.round(c), fat: Math.round(f), fiber: Math.round(fib) },
    diet: {
      vegetarien: veg,
      pescetarien: ![...kinds].some((k) => MEAT.has(k)),
      vegan: veg && !kinds.has('oeuf') && !kinds.has('laitier') && !kinds.has('miel'),
      sansGluten: !allergens.has('gluten'),
      sansLactose: !allergens.has('lait'),
    },
    emoji: r.emoji,
    updatedAt: r.updatedAt ? new Date(r.updatedAt).toISOString() : undefined,
  };
}

/** Recettes de base de Klerora - Repas, livrées avec l'appli (mises à jour à chaque publication) */
export function repasBaseRecipes(): Recipe[] {
  const ings = ingredientMap();
  return REPAS_BASE.map((r) => adaptRecipe(r, ings));
}

/** Recettes du foyer (créées ou modifiées dans Repas) + masquage des recettes cachées */
export function repasHouseholdRecipes(custom: RRecipe[], customIngs: RIngredient[]): { add: Recipe[]; hidden: Set<string> } {
  const ings = ingredientMap(customIngs);
  const hidden = new Set<string>();
  const add: Recipe[] = [];
  for (const r of custom) {
    if (r.hidden) { hidden.add(`repas:${r.id}`); continue; }
    if (r.baseId) hidden.add(`repas:${r.baseId}`);
    add.push(adaptRecipe(r, ings));
  }
  return { add, hidden };
}
