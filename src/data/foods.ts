// Table d'aliments (valeurs moyennes pour 100 g, ordre de grandeur des tables Ciqual/USDA)
// Les macros des recettes sont CALCULÉES à partir de cette table : un seul endroit à corriger.
export interface Food {
  id: string;
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  fib?: number;
  tags?: ('viande' | 'poisson' | 'laitier' | 'oeuf' | 'gluten' | 'miel' | 'fruits_a_coque' | 'arachide' | 'soja')[];
  unit?: { name: string; g: number }; // unité pratique (1 œuf ≈ 55 g)
}

export const FOODS: Food[] = [
  // Céréales et féculents
  { id: 'avoine', name: 'Flocons d’avoine', kcal: 370, p: 13, c: 58, f: 7, fib: 10, tags: ['gluten'] },
  { id: 'granola', name: 'Granola', kcal: 450, p: 9, c: 64, f: 16, fib: 6, tags: ['gluten', 'fruits_a_coque'] },
  { id: 'pain_complet', name: 'Pain complet', kcal: 240, p: 9, c: 41, f: 3, fib: 7, tags: ['gluten'], unit: { name: 'tranche', g: 35 } },
  { id: 'tortilla', name: 'Tortilla de blé', kcal: 300, p: 8, c: 50, f: 7, fib: 3, tags: ['gluten'], unit: { name: 'galette', g: 60 } },
  { id: 'galette_riz', name: 'Galettes de riz', kcal: 385, p: 8, c: 80, f: 3, fib: 3, unit: { name: 'galette', g: 9 } },
  { id: 'riz_cuit', name: 'Riz basmati cuit', kcal: 145, p: 3, c: 31, f: 0.4, fib: 0.6 },
  { id: 'pates_cuites', name: 'Pâtes cuites', kcal: 155, p: 5.5, c: 31, f: 0.9, fib: 1.8, tags: ['gluten'] },
  { id: 'pates_completes', name: 'Pâtes complètes cuites', kcal: 150, p: 5.5, c: 28, f: 1, fib: 4, tags: ['gluten'] },
  { id: 'quinoa_cuit', name: 'Quinoa cuit', kcal: 120, p: 4.4, c: 21, f: 1.9, fib: 2.8 },
  { id: 'semoule_cuite', name: 'Semoule cuite', kcal: 112, p: 3.8, c: 23, f: 0.2, fib: 1.4, tags: ['gluten'] },
  { id: 'patate_douce', name: 'Patate douce cuite', kcal: 86, p: 1.6, c: 17.5, f: 0.1, fib: 3 },
  { id: 'pomme_de_terre', name: 'Pomme de terre cuite', kcal: 80, p: 2, c: 17, f: 0.1, fib: 1.8 },
  // Légumineuses
  { id: 'lentilles', name: 'Lentilles cuites', kcal: 115, p: 9, c: 16.5, f: 0.5, fib: 8 },
  { id: 'pois_chiches', name: 'Pois chiches cuits', kcal: 140, p: 8, c: 18, f: 2.5, fib: 7.5 },
  { id: 'haricots_rouges', name: 'Haricots rouges cuits', kcal: 115, p: 8.5, c: 15, f: 0.5, fib: 7 },
  { id: 'edamame', name: 'Edamame', kcal: 120, p: 11, c: 9, f: 5, fib: 5, tags: ['soja'] },
  { id: 'tofu', name: 'Tofu ferme', kcal: 145, p: 15, c: 2, f: 9, fib: 1, tags: ['soja'] },
  { id: 'houmous', name: 'Houmous', kcal: 300, p: 8, c: 12, f: 24, fib: 6 },
  // Viandes, poissons, œufs
  { id: 'poulet', name: 'Blanc de poulet cuit', kcal: 150, p: 30, c: 0, f: 3, tags: ['viande'] },
  { id: 'dinde', name: 'Escalope de dinde cuite', kcal: 135, p: 29, c: 0, f: 2, tags: ['viande'] },
  { id: 'boeuf_5', name: 'Bœuf haché 5 % cuit', kcal: 170, p: 27, c: 0, f: 7, tags: ['viande'] },
  { id: 'jambon', name: 'Jambon blanc', kcal: 115, p: 21, c: 1, f: 3, tags: ['viande'], unit: { name: 'tranche', g: 40 } },
  { id: 'saumon', name: 'Saumon cuit', kcal: 200, p: 23, c: 0, f: 12, tags: ['poisson'] },
  { id: 'thon', name: 'Thon au naturel égoutté', kcal: 116, p: 26, c: 0, f: 1, tags: ['poisson'] },
  { id: 'cabillaud', name: 'Cabillaud cuit', kcal: 105, p: 23, c: 0, f: 1, tags: ['poisson'] },
  { id: 'crevettes', name: 'Crevettes cuites', kcal: 100, p: 23, c: 0, f: 1, tags: ['poisson'] },
  { id: 'sardines', name: 'Sardines à l’huile égouttées', kcal: 210, p: 24, c: 0, f: 13, tags: ['poisson'] },
  { id: 'oeuf', name: 'Œuf', kcal: 140, p: 12.5, c: 0.5, f: 9.8, tags: ['oeuf'], unit: { name: 'œuf', g: 55 } },
  { id: 'blanc_oeuf', name: 'Blanc d’œuf', kcal: 50, p: 11, c: 0.7, f: 0.2, tags: ['oeuf'] },
  // Produits laitiers et alternatives
  { id: 'lait', name: 'Lait demi-écrémé', kcal: 46, p: 3.3, c: 4.8, f: 1.6, tags: ['laitier'] },
  { id: 'boisson_soja', name: 'Boisson au soja', kcal: 39, p: 3.3, c: 2.5, f: 1.8, tags: ['soja'] },
  { id: 'skyr', name: 'Skyr nature', kcal: 63, p: 11, c: 4, f: 0.2, tags: ['laitier'] },
  { id: 'fromage_blanc', name: 'Fromage blanc 0 %', kcal: 47, p: 7.5, c: 4, f: 0.2, tags: ['laitier'] },
  { id: 'yaourt', name: 'Yaourt nature', kcal: 60, p: 4.2, c: 5, f: 2.5, tags: ['laitier'], unit: { name: 'pot', g: 125 } },
  { id: 'yaourt_soja', name: 'Yaourt au soja nature', kcal: 50, p: 4, c: 2.5, f: 2.3, tags: ['soja'], unit: { name: 'pot', g: 125 } },
  { id: 'comte', name: 'Comté', kcal: 410, p: 28, c: 0, f: 33, tags: ['laitier'] },
  { id: 'feta', name: 'Feta', kcal: 265, p: 14, c: 1, f: 22, tags: ['laitier'] },
  { id: 'mozzarella', name: 'Mozzarella', kcal: 250, p: 18, c: 1, f: 19, tags: ['laitier'] },
  { id: 'creme_legere', name: 'Crème légère 15 %', kcal: 170, p: 3, c: 4, f: 15, tags: ['laitier'] },
  { id: 'whey', name: 'Protéine en poudre (whey)', kcal: 380, p: 78, c: 7, f: 5, tags: ['laitier'] },
  { id: 'lait_coco', name: 'Lait de coco léger', kcal: 110, p: 1, c: 2, f: 11 },
  // Fruits
  { id: 'banane', name: 'Banane', kcal: 90, p: 1.1, c: 20, f: 0.3, fib: 2.6, unit: { name: 'banane', g: 120 } },
  { id: 'pomme', name: 'Pomme', kcal: 53, p: 0.3, c: 12, f: 0.2, fib: 2.4, unit: { name: 'pomme', g: 150 } },
  { id: 'fruits_rouges', name: 'Fruits rouges', kcal: 45, p: 1, c: 8, f: 0.4, fib: 4 },
  { id: 'orange', name: 'Orange', kcal: 47, p: 0.9, c: 10, f: 0.2, fib: 2.2, unit: { name: 'orange', g: 150 } },
  { id: 'dattes', name: 'Dattes', kcal: 280, p: 2.5, c: 66, f: 0.4, fib: 7, unit: { name: 'datte', g: 8 } },
  { id: 'compote', name: 'Compote sans sucre ajouté', kcal: 60, p: 0.3, c: 13, f: 0.1, fib: 1.5, unit: { name: 'gourde', g: 90 } },
  { id: 'citron', name: 'Citron', kcal: 30, p: 0.7, c: 3, f: 0.3 },
  // Légumes
  { id: 'brocoli', name: 'Brocoli cuit', kcal: 30, p: 2.8, c: 2.5, f: 0.4, fib: 3 },
  { id: 'haricots_verts', name: 'Haricots verts cuits', kcal: 28, p: 1.8, c: 4, f: 0.2, fib: 3.4 },
  { id: 'courgette', name: 'Courgette cuite', kcal: 18, p: 1.2, c: 2, f: 0.3, fib: 1.2 },
  { id: 'epinards', name: 'Épinards', kcal: 25, p: 3, c: 1, f: 0.5, fib: 2.5 },
  { id: 'tomate', name: 'Tomate', kcal: 19, p: 0.8, c: 3, f: 0.3, fib: 1.2 },
  { id: 'carotte', name: 'Carotte', kcal: 36, p: 0.7, c: 7, f: 0.2, fib: 2.7 },
  { id: 'poivron', name: 'Poivron', kcal: 26, p: 0.9, c: 5, f: 0.2, fib: 1.9 },
  { id: 'concombre', name: 'Concombre', kcal: 13, p: 0.6, c: 2.2, f: 0.1, fib: 0.6 },
  { id: 'salade', name: 'Salade verte', kcal: 15, p: 1.3, c: 1.5, f: 0.2, fib: 1.3 },
  { id: 'avocat', name: 'Avocat', kcal: 160, p: 2, c: 2, f: 15, fib: 6.7 },
  { id: 'oignon', name: 'Oignon', kcal: 36, p: 1.2, c: 7, f: 0.2, fib: 1.7 },
  { id: 'champignons', name: 'Champignons', kcal: 22, p: 3, c: 1, f: 0.3, fib: 1.5 },
  { id: 'mais', name: 'Maïs doux', kcal: 100, p: 3, c: 19, f: 1.5, fib: 2.5 },
  { id: 'petits_pois', name: 'Petits pois', kcal: 80, p: 5, c: 12, f: 0.5, fib: 5 },
  { id: 'legumes_poeles', name: 'Légumes poêlés (mélange)', kcal: 40, p: 1.8, c: 5, f: 1.2, fib: 2.5 },
  { id: 'sauce_tomate', name: 'Sauce tomate', kcal: 50, p: 1.5, c: 7, f: 1.5, fib: 1.5 },
  // Matières grasses, oléagineux, divers
  { id: 'huile_olive', name: 'Huile d’olive', kcal: 900, p: 0, c: 0, f: 100, unit: { name: 'c. à soupe', g: 10 } },
  { id: 'beurre_cacahuete', name: 'Beurre de cacahuète', kcal: 600, p: 25, c: 15, f: 50, fib: 6, tags: ['arachide'], unit: { name: 'c. à soupe', g: 15 } },
  { id: 'amandes', name: 'Amandes', kcal: 600, p: 21, c: 7, f: 52, fib: 12, tags: ['fruits_a_coque'] },
  { id: 'noix', name: 'Noix', kcal: 690, p: 15, c: 7, f: 65, fib: 6.7, tags: ['fruits_a_coque'] },
  { id: 'chia', name: 'Graines de chia', kcal: 490, p: 17, c: 8, f: 31, fib: 34 },
  { id: 'miel', name: 'Miel', kcal: 310, p: 0.4, c: 82, f: 0, tags: ['miel'], unit: { name: 'c. à café', g: 8 } },
  { id: 'sirop_erable', name: 'Sirop d’érable', kcal: 260, p: 0, c: 67, f: 0 },
  { id: 'chocolat_noir', name: 'Chocolat noir 70 %', kcal: 580, p: 8, c: 35, f: 42, fib: 11 },
  { id: 'pesto', name: 'Pesto', kcal: 450, p: 5, c: 5, f: 45, tags: ['laitier', 'fruits_a_coque'] },
  { id: 'sauce_soja', name: 'Sauce soja', kcal: 60, p: 8, c: 5, f: 0, tags: ['soja', 'gluten'] },
  { id: 'epices', name: 'Épices et herbes', kcal: 250, p: 10, c: 40, f: 5 },
];
export const FOOD: Record<string, Food> = Object.fromEntries(FOODS.map((f) => [f.id, f]));
