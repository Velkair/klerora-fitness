// Recettes de base de Klerora - Fitness (quantités pour UNE portion).
// Les recettes de Klerora - REPAS viendront s'ajouter à cette liste (voir docs/CONTRAT-KLERORA-REPAS.md).
import type { Ingredient, Macros, MealType, Recipe } from './types';
import { FOOD } from './foods';

type R = [foodId: string, grams: number, label?: string];
interface Def {
  id: string;
  name: string;
  emoji: string;
  meals: MealType[];
  tags: string[];
  prep: number;
  ing: R[];
  steps: string[];
}

const D: Def[] = [
  /* ----- Petits-déjeuners ----- */
  { id: 'porridge_banane', name: 'Porridge banane & beurre de cacahuète', emoji: '🥣', meals: ['petit_dejeuner', 'pre_entrainement'], tags: ['endurance', 'rapide'], prep: 8,
    ing: [['avoine', 60], ['lait', 250], ['banane', 100], ['beurre_cacahuete', 15], ['miel', 5]],
    steps: ['Fais chauffer le lait avec les flocons 4–5 min en remuant.', 'Ajoute la banane en rondelles.', 'Termine avec le beurre de cacahuète et un filet de miel.'] },
  { id: 'skyr_bowl', name: 'Bol skyr, fruits rouges & granola', emoji: '🫐', meals: ['petit_dejeuner', 'collation', 'post_entrainement'], tags: ['proteine', 'rapide'], prep: 3,
    ing: [['skyr', 200], ['fruits_rouges', 100], ['granola', 35], ['miel', 5]],
    steps: ['Verse le skyr dans un bol.', 'Ajoute les fruits rouges et le granola.', 'Un filet de miel pour finir.'] },
  { id: 'omelette_pain', name: 'Omelette, pain complet & tomate', emoji: '🍳', meals: ['petit_dejeuner', 'diner'], tags: ['proteine', 'salé'], prep: 10,
    ing: [['oeuf', 165, '3 œufs'], ['pain_complet', 70, '2 tranches'], ['tomate', 120], ['huile_olive', 3]],
    steps: ['Bats les œufs avec sel et poivre.', 'Cuis l’omelette à feu moyen dans une poêle huilée.', 'Sers avec le pain grillé et la tomate en tranches.'] },
  { id: 'tartines_avocat', name: 'Tartines avocat & œufs brouillés', emoji: '🥑', meals: ['petit_dejeuner'], tags: ['salé'], prep: 10,
    ing: [['pain_complet', 70, '2 tranches'], ['avocat', 60], ['oeuf', 110, '2 œufs'], ['citron', 5]],
    steps: ['Fais griller le pain.', 'Écrase l’avocat avec le citron, sel et poivre.', 'Brouille les œufs à feu doux et dépose-les sur les tartines.'] },
  { id: 'pancakes_avoine', name: 'Pancakes avoine-banane', emoji: '🥞', meals: ['petit_dejeuner'], tags: ['sucré'], prep: 15,
    ing: [['avoine', 50], ['banane', 100], ['oeuf', 110, '2 œufs'], ['fromage_blanc', 100], ['sirop_erable', 10]],
    steps: ['Mixe avoine, banane et œufs.', 'Cuis de petits pancakes 2 min par face dans une poêle antiadhésive.', 'Sers avec le fromage blanc et le sirop d’érable.'] },
  { id: 'overnight_oats', name: 'Overnight oats chia & pomme', emoji: '🍎', meals: ['petit_dejeuner'], tags: ['préparation la veille'], prep: 5,
    ing: [['avoine', 50], ['chia', 10], ['lait', 180], ['yaourt', 100], ['pomme', 120], ['miel', 5]],
    steps: ['La veille, mélange avoine, chia, lait et yaourt dans un bocal.', 'Laisse une nuit au frais.', 'Le matin, ajoute la pomme râpée et le miel.'] },
  { id: 'smoothie_proteine', name: 'Smoothie protéiné banane', emoji: '🥤', meals: ['petit_dejeuner', 'post_entrainement', 'collation'], tags: ['proteine', 'rapide', 'récupération'], prep: 3,
    ing: [['lait', 250], ['whey', 25], ['banane', 120], ['avoine', 20]],
    steps: ['Mets tous les ingrédients dans un blender.', 'Mixe 30 secondes et bois aussitôt.'] },
  { id: 'porridge_vegan', name: 'Porridge soja, fruits rouges & amandes', emoji: '🌱', meals: ['petit_dejeuner'], tags: ['végan'], prep: 8,
    ing: [['avoine', 60], ['boisson_soja', 250], ['fruits_rouges', 100], ['amandes', 15], ['sirop_erable', 8]],
    steps: ['Cuis les flocons dans la boisson soja 5 min.', 'Ajoute les fruits rouges, les amandes concassées et le sirop d’érable.'] },
  /* ----- Repas principaux ----- */
  { id: 'poulet_riz_brocoli', name: 'Poulet, riz & brocoli', emoji: '🍗', meals: ['dejeuner', 'diner'], tags: ['proteine', 'classique', 'batch cooking'], prep: 25,
    ing: [['poulet', 140], ['riz_cuit', 180], ['brocoli', 150], ['huile_olive', 8], ['epices', 2]],
    steps: ['Cuis le riz.', 'Fais dorer le poulet en morceaux avec l’huile et les épices.', 'Cuis le brocoli à la vapeur 6 min et assemble.'] },
  { id: 'saumon_patate', name: 'Saumon, patate douce & haricots verts', emoji: '🐟', meals: ['dejeuner', 'diner'], tags: ['oméga-3'], prep: 30,
    ing: [['saumon', 130], ['patate_douce', 220], ['haricots_verts', 150], ['citron', 10]],
    steps: ['Rôtis la patate douce en cubes 25 min à 200 °C.', 'Cuis le saumon 12 min au four.', 'Sers avec les haricots verts vapeur et le citron.'] },
  { id: 'bowl_quinoa_pois_chiches', name: 'Bowl quinoa, pois chiches & feta', emoji: '🥗', meals: ['dejeuner', 'diner'], tags: ['végétarien'], prep: 20,
    ing: [['quinoa_cuit', 160], ['pois_chiches', 120], ['concombre', 80], ['tomate', 100], ['feta', 40], ['huile_olive', 8], ['citron', 10]],
    steps: ['Cuis le quinoa et laisse tiédir.', 'Coupe concombre et tomates.', 'Assemble avec pois chiches et feta, assaisonne huile + citron.'] },
  { id: 'bolognaise', name: 'Pâtes complètes à la bolognaise', emoji: '🍝', meals: ['dejeuner', 'diner'], tags: ['endurance', 'batch cooking'], prep: 25,
    ing: [['pates_completes', 220], ['boeuf_5', 110], ['sauce_tomate', 150], ['oignon', 40], ['carotte', 50], ['comte', 10]],
    steps: ['Fais revenir oignon et carotte hachés.', 'Ajoute le bœuf puis la sauce tomate, laisse mijoter 15 min.', 'Sers sur les pâtes avec le comté râpé.'] },
  { id: 'chili_sin_carne', name: 'Chili sin carne & riz', emoji: '🌶️', meals: ['dejeuner', 'diner'], tags: ['végan', 'batch cooking'], prep: 30,
    ing: [['haricots_rouges', 180], ['riz_cuit', 150], ['sauce_tomate', 150], ['poivron', 80], ['mais', 50], ['oignon', 40], ['huile_olive', 6], ['epices', 3]],
    steps: ['Fais revenir oignon et poivron dans l’huile.', 'Ajoute haricots, maïs, sauce tomate et épices, mijote 20 min.', 'Sers avec le riz.'] },
  { id: 'curry_lentilles', name: 'Curry de lentilles au lait de coco', emoji: '🍛', meals: ['dejeuner', 'diner'], tags: ['végan'], prep: 30,
    ing: [['lentilles', 200], ['lait_coco', 80], ['epinards', 80], ['riz_cuit', 130], ['oignon', 40], ['epices', 4]],
    steps: ['Fais revenir l’oignon avec les épices à curry.', 'Ajoute lentilles et lait de coco, mijote 10 min.', 'Incorpore les épinards en fin de cuisson et sers avec le riz.'] },
  { id: 'wrap_poulet', name: 'Wrap poulet & crudités', emoji: '🌯', meals: ['dejeuner'], tags: ['à emporter', 'rapide'], prep: 10,
    ing: [['tortilla', 60, '1 galette'], ['poulet', 110], ['salade', 30], ['tomate', 60], ['carotte', 40], ['fromage_blanc', 40], ['epices', 1]],
    steps: ['Mélange le fromage blanc avec les épices.', 'Garnis la galette de poulet, crudités et sauce.', 'Roule bien serré.'] },
  { id: 'nicoise', name: 'Salade de thon façon niçoise', emoji: '🥙', meals: ['dejeuner', 'diner'], tags: ['frais'], prep: 20,
    ing: [['thon', 110], ['pomme_de_terre', 180], ['haricots_verts', 100], ['oeuf', 55, '1 œuf'], ['tomate', 100], ['huile_olive', 10]],
    steps: ['Cuis pommes de terre et haricots verts, et l’œuf 9 min.', 'Assemble avec le thon et les tomates.', 'Assaisonne avec l’huile d’olive.'] },
  { id: 'omelette_legumes', name: 'Omelette aux légumes & salade', emoji: '🥚', meals: ['diner'], tags: ['végétarien', 'léger'], prep: 15,
    ing: [['oeuf', 165, '3 œufs'], ['champignons', 80], ['epinards', 60], ['salade', 60], ['pain_complet', 50], ['huile_olive', 8]],
    steps: ['Fais revenir champignons et épinards.', 'Verse les œufs battus et cuis doucement.', 'Sers avec la salade et le pain.'] },
  { id: 'tofu_saute', name: 'Tofu sauté aux légumes & riz', emoji: '🥢', meals: ['dejeuner', 'diner'], tags: ['végan'], prep: 20,
    ing: [['tofu', 150], ['legumes_poeles', 200], ['riz_cuit', 160], ['sauce_soja', 10], ['huile_olive', 8]],
    steps: ['Fais dorer le tofu en cubes.', 'Ajoute les légumes puis la sauce soja.', 'Sers sur le riz.'] },
  { id: 'cabillaud_semoule', name: 'Cabillaud, semoule & courgettes', emoji: '🐠', meals: ['diner', 'dejeuner'], tags: ['léger'], prep: 20,
    ing: [['cabillaud', 150], ['semoule_cuite', 160], ['courgette', 200], ['huile_olive', 8], ['citron', 10]],
    steps: ['Prépare la semoule.', 'Poêle les courgettes, puis le cabillaud 4 min par face.', 'Arrose de citron.'] },
  { id: 'steak_pdt', name: 'Steak haché 5 %, pommes de terre & salade', emoji: '🥩', meals: ['dejeuner', 'diner'], tags: ['classique'], prep: 25,
    ing: [['boeuf_5', 125], ['pomme_de_terre', 250], ['salade', 80], ['huile_olive', 8]],
    steps: ['Rôtis les pommes de terre au four.', 'Cuis le steak selon ton goût.', 'Sers avec la salade assaisonnée.'] },
  { id: 'dinde_quinoa', name: 'Dinde, quinoa & poivrons', emoji: '🫑', meals: ['dejeuner', 'diner'], tags: ['proteine'], prep: 20,
    ing: [['dinde', 140], ['quinoa_cuit', 170], ['poivron', 150], ['huile_olive', 8], ['epices', 2]],
    steps: ['Cuis le quinoa.', 'Saisis la dinde en lanières avec les poivrons.', 'Assaisonne et assemble.'] },
  { id: 'crevettes_riz', name: 'Riz sauté aux crevettes', emoji: '🍤', meals: ['dejeuner', 'diner'], tags: ['rapide'], prep: 15,
    ing: [['crevettes', 140], ['riz_cuit', 180], ['petits_pois', 60], ['oeuf', 55, '1 œuf'], ['sauce_soja', 10], ['huile_olive', 6]],
    steps: ['Fais sauter les crevettes.', 'Ajoute le riz, les petits pois puis l’œuf battu.', 'Termine avec la sauce soja.'] },
  { id: 'buddha_bowl', name: 'Buddha bowl houmous', emoji: '🥕', meals: ['dejeuner'], tags: ['végan', 'frais'], prep: 15,
    ing: [['quinoa_cuit', 150], ['houmous', 60], ['pois_chiches', 80], ['carotte', 80], ['concombre', 80], ['avocat', 50]],
    steps: ['Dispose quinoa, pois chiches et légumes en sections.', 'Ajoute l’avocat et une belle cuillère de houmous.'] },
  { id: 'pates_pesto_poulet', name: 'Pâtes au pesto & poulet', emoji: '🌿', meals: ['dejeuner', 'diner'], tags: ['endurance'], prep: 15,
    ing: [['pates_cuites', 220], ['poulet', 110], ['pesto', 20], ['tomate', 80]],
    steps: ['Cuis les pâtes.', 'Ajoute le poulet poêlé et le pesto.', 'Sers avec les tomates cerises.'] },
  { id: 'soupe_lentilles', name: 'Soupe de lentilles & carottes', emoji: '🍲', meals: ['diner'], tags: ['végan', 'léger', 'batch cooking'], prep: 30,
    ing: [['lentilles', 200], ['carotte', 120], ['oignon', 40], ['pain_complet', 50], ['huile_olive', 5], ['epices', 2]],
    steps: ['Fais revenir oignon et carottes.', 'Ajoute les lentilles et de l’eau, cuis 20 min.', 'Mixe à moitié et sers avec le pain.'] },
  { id: 'poke_saumon', name: 'Poke bowl saumon & avocat', emoji: '🍣', meals: ['dejeuner', 'diner'], tags: ['oméga-3'], prep: 15,
    ing: [['saumon', 110], ['riz_cuit', 170], ['avocat', 50], ['edamame', 60], ['concombre', 60], ['sauce_soja', 10]],
    steps: ['Dispose le riz dans un bol.', 'Ajoute saumon en cubes, avocat, edamame et concombre.', 'Arrose de sauce soja.'] },
  { id: 'salade_lentilles', name: 'Salade de lentilles, feta & légumes', emoji: '🥬', meals: ['dejeuner'], tags: ['végétarien', 'à emporter'], prep: 10,
    ing: [['lentilles', 200], ['feta', 40], ['tomate', 100], ['poivron', 60], ['huile_olive', 8], ['citron', 10]],
    steps: ['Mélange les lentilles avec les légumes en dés.', 'Ajoute la feta émiettée et assaisonne.'] },
  { id: 'sardines_tartines', name: 'Tartines sardines & salade', emoji: '🐟', meals: ['diner', 'dejeuner'], tags: ['oméga-3', 'rapide'], prep: 5,
    ing: [['sardines', 90], ['pain_complet', 90], ['salade', 80], ['tomate', 100], ['citron', 5]],
    steps: ['Écrase les sardines avec le citron.', 'Tartine sur le pain grillé.', 'Sers avec la salade et les tomates.'] },
  { id: 'gratin_patate_poulet', name: 'Patate douce farcie au poulet', emoji: '🍠', meals: ['diner'], tags: ['réconfort'], prep: 35,
    ing: [['patate_douce', 250], ['poulet', 110], ['creme_legere', 30], ['epinards', 60], ['comte', 15]],
    steps: ['Cuis la patate douce 35 min au four.', 'Ouvre-la, garnis de poulet, épinards et crème.', 'Parsème de comté et gratine 5 min.'] },
  /* ----- Collations / autour de l'entraînement ----- */
  { id: 'fromage_blanc_amandes', name: 'Fromage blanc, amandes & miel', emoji: '🍯', meals: ['collation', 'post_entrainement'], tags: ['proteine'], prep: 2,
    ing: [['fromage_blanc', 200], ['amandes', 15], ['miel', 8]],
    steps: ['Verse le fromage blanc, ajoute les amandes et le miel.'] },
  { id: 'banane_cacahuete', name: 'Banane & beurre de cacahuète', emoji: '🍌', meals: ['collation', 'pre_entrainement'], tags: ['rapide'], prep: 1,
    ing: [['banane', 120], ['beurre_cacahuete', 15]],
    steps: ['Coupe la banane et tartine de beurre de cacahuète.'] },
  { id: 'galettes_jambon', name: 'Galettes de riz & jambon', emoji: '🍘', meals: ['collation'], tags: ['salé', 'rapide'], prep: 2,
    ing: [['galette_riz', 27, '3 galettes'], ['jambon', 80, '2 tranches'], ['tomate', 60]],
    steps: ['Garnis les galettes de jambon et tomate.'] },
  { id: 'yaourt_compote', name: 'Yaourt & compote', emoji: '🍏', meals: ['collation'], tags: ['léger'], prep: 1,
    ing: [['yaourt', 125, '1 pot'], ['compote', 90, '1 gourde'], ['noix', 10]],
    steps: ['Mélange le yaourt et la compote, ajoute les noix.'] },
  { id: 'shake_recup', name: 'Shake de récupération', emoji: '💪', meals: ['post_entrainement', 'collation'], tags: ['récupération', 'proteine'], prep: 2,
    ing: [['lait', 300], ['whey', 25], ['banane', 100]],
    steps: ['Mixe ou secoue le tout dans un shaker.', 'À prendre dans l’heure qui suit l’effort.'] },
  { id: 'dattes_noix', name: 'Dattes & noix', emoji: '🌰', meals: ['pre_entrainement', 'collation'], tags: ['énergie', 'endurance'], prep: 1,
    ing: [['dattes', 40, '5 dattes'], ['noix', 15]],
    steps: ['Idéal 30 à 60 minutes avant une sortie.'] },
  { id: 'tartine_miel', name: 'Tartine pain complet & miel', emoji: '🍞', meals: ['pre_entrainement'], tags: ['énergie'], prep: 2,
    ing: [['pain_complet', 70, '2 tranches'], ['miel', 16], ['banane', 60]],
    steps: ['Toaste le pain, ajoute le miel et quelques rondelles de banane.'] },
  { id: 'skyr_banane', name: 'Skyr & banane', emoji: '🥛', meals: ['post_entrainement', 'collation'], tags: ['récupération', 'proteine'], prep: 1,
    ing: [['skyr', 200], ['banane', 120]],
    steps: ['Coupe la banane dans le skyr.'] },
  { id: 'pomme_amandes', name: 'Pomme & amandes', emoji: '🍎', meals: ['collation'], tags: ['végan', 'rapide'], prep: 1,
    ing: [['pomme', 150, '1 pomme'], ['amandes', 20]],
    steps: ['À croquer, idéal en milieu d’après-midi.'] },
  { id: 'yaourt_soja_fruits', name: 'Yaourt soja, fruits rouges & chia', emoji: '🍓', meals: ['collation', 'petit_dejeuner'], tags: ['végan'], prep: 2,
    ing: [['yaourt_soja', 250, '2 pots'], ['fruits_rouges', 100], ['chia', 10]],
    steps: ['Mélange le yaourt avec les fruits et les graines de chia.'] },
];

export function macrosOf(ing: Ingredient[]): Macros {
  const m = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const i of ing) {
    const f = i.foodId ? FOOD[i.foodId] : undefined;
    if (!f || !i.grams) continue;
    const k = i.grams / 100;
    m.kcal += f.kcal * k;
    m.protein += f.p * k;
    m.carbs += f.c * k;
    m.fat += f.f * k;
    m.fiber += (f.fib ?? 0) * k;
  }
  return { kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat), fiber: Math.round(m.fiber) };
}

function dietOf(ing: Ingredient[]): Recipe['diet'] {
  const tags = new Set(ing.flatMap((i) => (i.foodId ? FOOD[i.foodId]?.tags ?? [] : [])));
  const meat = tags.has('viande'), fish = tags.has('poisson');
  return {
    vegetarien: !meat && !fish,
    pescetarien: !meat,
    vegan: !meat && !fish && !tags.has('laitier') && !tags.has('oeuf') && !tags.has('miel'),
    sansGluten: !tags.has('gluten'),
    sansLactose: !tags.has('laitier'),
  };
}

export const BASE_RECIPES: Recipe[] = D.map((d) => {
  const ingredients: Ingredient[] = d.ing.map(([foodId, grams, label]) => ({ foodId, grams, name: label ? `${FOOD[foodId]?.name ?? foodId} (${label})` : FOOD[foodId]?.name ?? foodId }));
  return {
    id: d.id,
    name: d.name,
    source: 'klerora-fitness',
    mealTypes: d.meals,
    tags: d.tags,
    prepMin: d.prep,
    ingredients,
    steps: d.steps,
    perServing: macrosOf(ingredients),
    diet: dietOf(ingredients),
    emoji: d.emoji,
  };
});

export function ingredientTags(r: Recipe): Set<string> {
  return new Set(r.ingredients.flatMap((i) => (i.foodId ? FOOD[i.foodId]?.tags ?? [] : [])));
}
