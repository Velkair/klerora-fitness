// Récupère la dernière version des recettes et ingrédients de Klerora - Repas (dépôt public)
// avant chaque publication. En cas d'échec, la copie déjà présente dans src/repas est conservée.
import { writeFile } from 'node:fs/promises';
const BASE = 'https://raw.githubusercontent.com/Velkair/klerora-repas/main/src/data/';
for (const f of ['types.ts', 'ingredients.ts', 'recipes.ts']) {
  try {
    const res = await fetch(BASE + f);
    if (!res.ok) throw new Error(String(res.status));
    const txt = await res.text();
    if (txt.length < 500) throw new Error('fichier trop court');
    await writeFile(new URL(`../src/repas/${f}`, import.meta.url), txt);
    console.log(`Klerora - Repas : ${f} mis à jour`);
  } catch (e) {
    console.warn(`Klerora - Repas : ${f} non mis à jour (${e.message}), copie locale conservée`);
  }
}
