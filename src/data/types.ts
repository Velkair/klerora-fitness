// Modèle de données de Klerora - Fitness.
// Chaque famille de données est séparée : profil, exercices, programmes, séances (performances), plans running, nutrition.

export type Sex = 'h' | 'f';
export type Level = 'debutant' | 'intermediaire' | 'avance';
export type Goal =
  | 'forme'
  | 'perte_poids'
  | 'prise_muscle'
  | 'endurance'
  | 'vitesse'
  | 'force'
  | 'mobilite'
  | 'competition'
  | 'bien_etre';
export type Discipline = 'course' | 'renforcement' | 'musculation' | 'endurance' | 'mobilite' | 'etirements' | 'ppg' | 'yoga' | 'pilates' | 'velo' | 'natation' | 'marche';
export type Location = 'domicile' | 'salle' | 'exterieur';
export type Equipment =
  | 'aucun'
  | 'halteres'
  | 'barre'
  | 'kettlebell'
  | 'elastiques'
  | 'banc'
  | 'barre_traction'
  | 'machines'
  | 'poulie'
  | 'tapis'
  | 'corde';
export type ActivityLevel = 'sedentaire' | 'leger' | 'actif' | 'tres_actif';
export type DietPref = 'omnivore' | 'vegetarien' | 'vegan' | 'pescetarien';
export type Duration = 15 | 30 | 45 | 60;
export type RaceDistance = '5k' | '10k' | 'semi' | 'marathon';

export interface RaceResult {
  distance: RaceDistance;
  timeSec: number;
  date?: string; // AAAA-MM-JJ
}

export interface Profile {
  name: string;
  sex: Sex;
  age: number;
  ageSetOn: string; // date de saisie, pour faire vieillir l'âge automatiquement
  heightCm: number;
  weightKg: number;
  level: Level;
  goals: Goal[]; // le premier est l'objectif principal
  disciplines: Discipline[];
  sessionsPerWeek: number;
  trainingDays: number[]; // 0 = lundi … 6 = dimanche
  sessionDuration: Duration;
  location: Location;
  equipment: Equipment[];
  constraints: string; // texte libre saisi par l'utilisateur, jamais interprété comme un diagnostic
  activity: ActivityLevel;
  diet: DietPref;
  excludedFoods: string[];
  mealsPerDay: 3 | 4 | 5;
  runKmPerWeek: number;
  runSessionsPerWeek: number;
  referenceRace?: RaceResult;
  maxHr?: number;
  restHr?: number;
  targetWeightKg?: number;
  createdAt: string;
}

/* ---------- Bibliothèque d'exercices ---------- */
export type Muscle =
  | 'pectoraux'
  | 'dos'
  | 'epaules'
  | 'biceps'
  | 'triceps'
  | 'avant_bras'
  | 'abdominaux'
  | 'obliques'
  | 'lombaires'
  | 'quadriceps'
  | 'ischios'
  | 'fessiers'
  | 'mollets'
  | 'adducteurs'
  | 'cardio'
  | 'hanches'
  | 'chevilles'
  | 'colonne';

export type ExerciseCategory = 'pectoraux' | 'dos' | 'epaules' | 'bras' | 'abdominaux' | 'jambes' | 'fessiers' | 'cardio' | 'mobilite' | 'yoga' | 'pilates';

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  muscles: Muscle[]; // principaux puis secondaires
  equipment: Equipment[]; // matériel nécessaire ([] ou ['aucun'] = poids du corps)
  level: Level;
  pose: string; // clé d'animation (voir poses.ts)
  description: string;
  start: string;
  execution: string[];
  mistakes: string[];
  safety: string[];
  mode: 'reps' | 'temps'; // répétitions ou maintien chronométré
  unilateral?: boolean;
  loadable?: boolean; // charge additionnelle mesurable (kg)
  goals: Goal[];
  location: Location[];
  compound?: boolean;
  met: number; // équivalent métabolique, pour estimer la dépense
}

/* ---------- Programmes ---------- */
export interface ProgramItem {
  exerciseId: string;
  sets: number;
  reps: string; // « 8-12 », « 30 s », « 15 »
  restSec: number;
  note?: string;
}
export interface ProgramDay {
  id: string;
  name: string;
  style?: ProgramStyle;
  focus: string;
  warmupRoutineId?: string;
  cooldownRoutineId?: string;
  items: ProgramItem[];
}
export type ProgramStyle = 'renfo' | 'yoga' | 'pilates' | 'mobilite';
export interface Program {
  id: string;
  name: string;
  style?: ProgramStyle; // yoga, pilates et mobilité se jouent en séance guidée chronométrée
  goal: Goal;
  level: Level;
  durationMin: Duration;
  location: Location;
  equipment: Equipment[];
  frequency: number;
  weeks: number;
  days: ProgramDay[];
  tips: string[];
  progression: string[];
  createdAt: string;
  active: boolean;
  custom?: boolean;
}

/* ---------- Séances réalisées (performances) ---------- */
export interface LoggedSet {
  reps?: number;
  kg?: number;
  sec?: number;
  done: boolean;
}
export interface LoggedExercise {
  exerciseId: string;
  sets: LoggedSet[];
}
export type SessionType = 'muscu' | 'course' | 'mobilite' | 'yoga' | 'pilates' | 'velo' | 'marche' | 'natation' | 'autre';
export interface Lap {
  distanceM: number;
  durationSec: number;
  avgHr?: number;
}
export interface Session {
  id: string;
  date: string; // ISO date-heure de début
  type: SessionType;
  title: string;
  durationSec: number;
  distanceM?: number;
  elevationM?: number;
  avgHr?: number;
  maxHr?: number;
  calories?: number;
  feeling?: number; // 1 (très dur) … 5 (excellent)
  rpe?: number; // effort perçu 1 … 10
  notes?: string;
  source: 'app' | 'import' | 'manuel';
  sourceFile?: string;
  exercises?: LoggedExercise[];
  laps?: Lap[];
  programId?: string;
  programDayId?: string;
  planSessionId?: string;
  runType?: RunType;
  isTest?: boolean; // course de référence / test chronométré
  updatedAt: string;
}

/* ---------- Running ---------- */
export type RunType = 'ef' | 'fractionne_court' | 'fractionne_long' | 'seuil' | 'sortie_longue' | 'recuperation' | 'allure_specifique' | 'renfo_specifique' | 'course';
export interface PaceRange {
  min: number; // s/km (le plus rapide)
  max: number; // s/km (le plus lent)
}
export interface PlannedRun {
  id: string;
  day: number; // 0 = lundi
  date: string; // AAAA-MM-JJ
  type: RunType;
  title: string;
  distanceKm: number;
  durationMin: number;
  pace: PaceRange;
  warmup: string;
  main: string;
  recovery: string;
  cooldown: string;
  doneSessionId?: string;
  skipped?: boolean;
}
export type Phase = 'base' | 'developpement' | 'specifique' | 'allegement' | 'affutage' | 'course';
export interface RunWeek {
  index: number;
  start: string; // lundi AAAA-MM-JJ
  phase: Phase;
  km: number;
  runs: PlannedRun[];
}
export type RunGoal = RaceDistance | 'endurance' | 'vitesse';
export interface RunPlan {
  id: string;
  goal: RunGoal;
  name: string;
  targetSec?: number; // temps visé sur la distance
  raceDate?: string;
  startDate: string;
  startVdot: number;
  goalVdot: number;
  sessionsPerWeek: number;
  weeks: RunWeek[];
  createdAt: string;
  adjustments: { date: string; text: string }[];
  active: boolean;
}

/* ---------- Nutrition ---------- */
export type MealType = 'petit_dejeuner' | 'dejeuner' | 'collation' | 'diner' | 'pre_entrainement' | 'post_entrainement';
export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
}
export interface Ingredient {
  foodId?: string; // référence à la table d'aliments (calcul exact des macros)
  name: string;
  grams?: number; // quantité pour UNE portion
  qty?: number;
  unit?: string;
}
export interface Recipe {
  id: string;
  name: string;
  source: 'klerora-fitness' | 'klerora-repas' | 'perso';
  externalId?: string; // identifiant dans Klerora - REPAS
  mealTypes: MealType[];
  tags: string[];
  prepMin: number;
  ingredients: Ingredient[];
  steps: string[];
  perServing: Macros; // calculé à partir des ingrédients, ou fourni par REPAS
  diet: { vegetarien: boolean; vegan: boolean; sansGluten: boolean; sansLactose: boolean; pescetarien: boolean };
  emoji?: string;
  favorite?: boolean;
  updatedAt?: string;
}
export interface FoodLogEntry {
  id: string;
  date: string; // AAAA-MM-JJ
  mealType: MealType;
  recipeId?: string;
  label: string;
  portions: number;
  macros: Macros; // total pour les portions
  createdAt: string;
}
export interface PlannedMeal {
  mealType: MealType;
  recipeId: string;
  portions: number;
  locked?: boolean;
}
export interface DayPlan {
  id?: string;
  date: string;
  meals: PlannedMeal[];
}
export interface WeightEntry {
  id: string;
  date: string;
  kg: number;
}

/* ---------- Coach ---------- */
export interface ChatMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  date: string;
  actions?: CoachAction[];
}
export type CoachAction =
  | { kind: 'open'; label: string; target: string }
  | { kind: 'saveWorkout'; label: string; program: Program }
  | { kind: 'createRunPlan'; label: string; goal: RunGoal; targetSec?: number; weeks: number };

/* ---------- Réglages ---------- */
export interface Settings {
  theme: 'auto' | 'clair' | 'sombre';
  badges: boolean;
  sound: boolean;
  vibration: boolean;
  weekStartsMonday: true;
  coachApiKey: string; // optionnel : clé Claude personnelle pour un coach conversationnel avancé
  syncCode: string; // code personnel de sauvegarde en ligne (Supabase)
  lastSync?: string;
  repasUrl: string; // adresse d'export JSON de Klerora - REPAS (quand le projet sera prêt)
  lastRepasSync?: string;
  onboarded: boolean;
  favorites: string[];
  workoutTime: string; // heure habituelle d'entraînement (rappels Calendrier)
  nutritionMode: 'auto' | 'manuel';
  manualTargets: { kcal: number; protein: number; carbs: number; fat: number; addTraining: boolean };
  weeklyTargets: { sessions?: number; km?: number; minutes?: number };
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'auto',
  badges: true,
  sound: true,
  vibration: true,
  weekStartsMonday: true,
  coachApiKey: '',
  syncCode: '',
  repasUrl: '',
  onboarded: false,
  favorites: [],
  workoutTime: '18:30',
  nutritionMode: 'auto',
  manualTargets: { kcal: 2400, protein: 140, carbs: 280, fat: 75, addTraining: true },
  weeklyTargets: {},
};

export const GOAL_LABEL: Record<Goal, string> = {
  forme: 'Maintien de la forme',
  perte_poids: 'Perte de poids',
  prise_muscle: 'Prise de muscle',
  endurance: "Développement de l'endurance",
  vitesse: 'Amélioration de la vitesse',
  force: 'Développement de la force',
  mobilite: 'Mobilité',
  competition: "Préparation d'une compétition",
  bien_etre: 'Bien-être, souplesse et détente',
};
export const GOAL_SHORT: Record<Goal, string> = {
  forme: 'Forme',
  perte_poids: 'Perte de poids',
  prise_muscle: 'Prise de muscle',
  endurance: 'Endurance',
  vitesse: 'Vitesse',
  force: 'Force',
  mobilite: 'Mobilité',
  competition: 'Compétition',
  bien_etre: 'Bien-être',
};
export const LEVEL_LABEL: Record<Level, string> = { debutant: 'Débutant', intermediaire: 'Intermédiaire', avance: 'Avancé' };
export const LOCATION_LABEL: Record<Location, string> = { domicile: 'Domicile', salle: 'Salle de sport', exterieur: 'Extérieur' };
export const DISCIPLINE_LABEL: Record<Discipline, string> = {
  course: 'Course à pied',
  renforcement: 'Renforcement musculaire',
  musculation: 'Musculation',
  endurance: 'Endurance',
  mobilite: 'Mobilité',
  etirements: 'Étirements',
  ppg: 'Préparation physique générale',
  yoga: 'Yoga',
  pilates: 'Pilates',
  velo: 'Vélo',
  natation: 'Natation',
  marche: 'Marche / randonnée',
};
export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  aucun: 'Sans matériel',
  halteres: 'Haltères',
  barre: 'Barre + disques',
  kettlebell: 'Kettlebell',
  elastiques: 'Élastiques',
  banc: 'Banc',
  barre_traction: 'Barre de traction',
  machines: 'Machines guidées',
  poulie: 'Poulie',
  tapis: 'Tapis de sol',
  corde: 'Corde à sauter',
};
export const ACTIVITY_LABEL: Record<ActivityLevel, string> = {
  sedentaire: 'Sédentaire (bureau, peu de marche)',
  leger: 'Légèrement actif (marche quotidienne)',
  actif: 'Actif (métier debout, terrain)',
  tres_actif: 'Très actif (métier physique)',
};
export const DIET_LABEL: Record<DietPref, string> = { omnivore: 'Omnivore', vegetarien: 'Végétarien', pescetarien: 'Pescétarien', vegan: 'Végan' };
export const MEAL_LABEL: Record<MealType, string> = {
  petit_dejeuner: 'Petit-déjeuner',
  dejeuner: 'Déjeuner',
  collation: 'Collation',
  diner: 'Dîner',
  pre_entrainement: 'Avant l’entraînement',
  post_entrainement: 'Après l’entraînement',
};
export const RUN_TYPE_LABEL: Record<RunType, string> = {
  ef: 'Endurance fondamentale',
  fractionne_court: 'Fractionné court',
  fractionne_long: 'Fractionné long',
  seuil: 'Seuil',
  sortie_longue: 'Sortie longue',
  recuperation: 'Récupération',
  allure_specifique: 'Allure spécifique',
  renfo_specifique: 'Renforcement spécifique',
  course: 'Jour de course',
};
export const RACE_LABEL: Record<RaceDistance, string> = { '5k': '5 km', '10k': '10 km', semi: 'Semi-marathon', marathon: 'Marathon' };
export const RACE_METERS: Record<RaceDistance, number> = { '5k': 5000, '10k': 10000, semi: 21097.5, marathon: 42195 };
export const SESSION_TYPE_LABEL: Record<SessionType, string> = {
  muscu: 'Renforcement',
  course: 'Course',
  mobilite: 'Mobilité',
  yoga: 'Yoga',
  pilates: 'Pilates',
  velo: 'Vélo',
  marche: 'Marche',
  natation: 'Natation',
  autre: 'Autre',
};
