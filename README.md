# Klerora - Fitness

**Ton coach sportif personnel sur iPhone.** Programmes sur mesure, plans de course (5 km → marathon), préparation semi-marathon, bibliothèque de 74 exercices illustrés et animés, routines chronométrées, suivi des performances, records, statistiques, nutrition calculée selon l’objectif et l’entraînement — reliée à **Klerora - Repas**.

Une création **Klerora** · gratuite · hébergée sur GitHub Pages.

## Installer sur iPhone
1. Ouvrir https://velkair.github.io/klerora-fitness/ dans **Safari**.
2. **Partager** → **Sur l’écran d’accueil** → **Ajouter**.
3. Sur le Mac : même lien dans Chrome/Safari → Moi → Réglages → saisir le code d’espace pour retrouver ses données.

## Écrans
Accueil (objectif, prochaine séance, semaine, anneaux, récupération, nutrition, records) · Entraîner (programmes, séances express, 74 exercices, routines) · Running (plan, préparation semi, allures, prédictions, calculateur, saisie, import Garmin, export Calendrier) · Nutrition (besoins du jour, repas proposés, journal, recettes, poids, Klerora - Repas) · Moi (statistiques, historique, records, badges, coach IA, profil, intégrations, réglages).

## Fiabilité
- **Allures** : formules VDOT (Daniels & Gilbert) et Riegel, vérifiées par des tests (5 km en 20:00 → VDOT 49,8).
- **Plans** : hausse ≤ 10 % par semaine, allègement toutes les 4 semaines, affûtage, adaptation automatique aux séances manquées, au ressenti et aux performances réelles.
- **Nutrition** : Mifflin-St Jeor + dépense des séances ; déficit plafonné et plancher de sécurité ; repères indicatifs, jamais un avis médical.
- **Coach** : répond à partir des données réelles, ne pose jamais de diagnostic.
- **Garmin** : import .FIT / .GPX / .TCX / .CSV ; la synchro automatique nécessite l’accès Garmin Connect Developer Program (réservé aux entreprises approuvées, demandes en pause en 2026) — voir l’écran Intégrations.

## Technique
- React 18 + TypeScript + Vite, publié en un seul fichier HTML ; service worker hors connexion.
- Données locales (IndexedDB) ; synchronisation facultative via Supabase (`supabase/schema.sql`), même serveur que Klerora - Projets et Klerora - Repas.
- `src/data` (types, exercices, illustrations, routines, aliments, recettes, base locale) · `src/engine` (allures, plans, musculation, nutrition, stats, coach, import, calendrier) · `src/repas` (recettes Repas + passerelle) · `src/sync` · `src/ui`.
- `npm test` : 38 000+ vérifications (allures, plans sur toutes les combinaisons, 1 100+ programmes, nutrition par régime, imports FIT/GPX/TCX/CSV, coach, calendrier).

Aucune donnée personnelle dans ce dépôt.
