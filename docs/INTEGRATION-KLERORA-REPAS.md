# Klerora - Fitness × Klerora - Repas

## Ce qui est partagé

| Sens | Donnée | Comment |
|---|---|---|
| Repas → Fitness | 108+ recettes de base (ingrédients Ciqual, étapes) | Copiées dans `src/repas/` et **mises à jour à chaque publication** (`scripts/sync-repas.mjs` télécharge `types.ts`, `ingredients.ts`, `recipes.ts` depuis le dépôt `Velkair/klerora-repas`). |
| Repas → Fitness | Recettes créées/modifiées/masquées par le foyer, ingrédients perso, favoris, « je n’ai pas aimé » | Lecture en direct de `repas_items` (Supabase) après « Relier » avec le code FOYER. |
| Repas → Fitness | Planning déjeuner / dîner | Les repas planifiés deviennent les repas du jour dans Fitness, **portion recalculée** selon l’objectif et l’entraînement du jour. |
| Fitness → Repas | Jours d’entraînement des 14 prochains jours | Lignes `workouts` (`fit-AAAA-MM-JJ`, type « Course à pied » / « Musculation », minutes, sortie longue). Réglable dans Nutrition → Klerora - Repas. |

## Conversion des recettes
- Repas stocke les quantités pour le foyer (`servings`, unités g / ml / pièce) ; Fitness convertit en **une portion** avec la même formule de poids (`grams()`), donc la même nutrition qu’affichée dans Repas.
- Identifiant Fitness : `repas:<id Repas>` ; le moteur de repas privilégie les recettes Repas et la viande blanche (préférence du foyer).

## Ajouter un nouveau champ côté Repas
Rien à faire dans Fitness tant que `Recipe` / `Ingredient` gardent leurs champs actuels. Si leur forme change, adapter `src/repas/adapter.ts`.
