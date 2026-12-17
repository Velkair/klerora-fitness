// Routines chronométrées : échauffement, mobilité, étirements, retour au calme, récupération
export interface RoutineStep {
  exerciseId: string;
  sec: number;
  note?: string;
  bothSides?: boolean; // la durée est répartie sur les deux côtés
}
export interface Routine {
  id: string;
  name: string;
  kind: 'echauffement' | 'mobilite' | 'etirements' | 'retour_au_calme' | 'recuperation';
  when: string;
  steps: RoutineStep[];
}

export const ROUTINES: Routine[] = [
  {
    id: 'echauffement_general',
    name: 'Échauffement général',
    kind: 'echauffement',
    when: 'Avant une séance de renforcement ou de musculation',
    steps: [
      { exerciseId: 'marche_active', sec: 60, note: 'Monte progressivement le rythme' },
      { exerciseId: 'cercles_bras', sec: 40 },
      { exerciseId: 'cercles_hanches', sec: 60, bothSides: true },
      { exerciseId: 'chat_vache', sec: 45 },
      { exerciseId: 'squat', sec: 45, note: 'Squats lents, amplitude progressive' },
      { exerciseId: 'jumping_jacks', sec: 40 },
      { exerciseId: 'meilleur_etirement', sec: 60, bothSides: true },
    ],
  },
  {
    id: 'echauffement_running',
    name: 'Échauffement running',
    kind: 'echauffement',
    when: 'Avant une séance de fractionné, de seuil ou une course',
    steps: [
      { exerciseId: 'course_sur_place', sec: 60, note: 'Ou 10 min de footing très lent si tu es dehors' },
      { exerciseId: 'balances_jambes', sec: 60, bothSides: true },
      { exerciseId: 'cercles_hanches', sec: 40, bothSides: true },
      { exerciseId: 'mobilite_chevilles', sec: 40, bothSides: true },
      { exerciseId: 'montees_genoux', sec: 30 },
      { exerciseId: 'talons_fesses', sec: 30 },
      { exerciseId: 'fentes', sec: 40, note: 'Fentes marchées dynamiques' },
      { exerciseId: 'mollets', sec: 30, note: 'Petits rebonds sur l’avant des pieds' },
    ],
  },
  {
    id: 'mobilite_hanches',
    name: 'Mobilité des hanches',
    kind: 'mobilite',
    when: 'Tous les jours, idéal après une journée assise',
    steps: [
      { exerciseId: 'cercles_hanches', sec: 60, bothSides: true },
      { exerciseId: 'etirement_psoas', sec: 90, bothSides: true },
      { exerciseId: 'meilleur_etirement', sec: 90, bothSides: true },
      { exerciseId: 'pigeon', sec: 90, bothSides: true },
      { exerciseId: 'papillon', sec: 45 },
      { exerciseId: 'pont_fessier', sec: 45, note: 'Lent, pour activer les fessiers' },
    ],
  },
  {
    id: 'mobilite_chevilles',
    name: 'Mobilité des chevilles',
    kind: 'mobilite',
    when: 'Avant la course ou en prévention des blessures du pied',
    steps: [
      { exerciseId: 'mobilite_chevilles', sec: 90, bothSides: true },
      { exerciseId: 'mollets', sec: 45, note: 'Montées lentes, descente en 3 secondes' },
      { exerciseId: 'etirement_mollets', sec: 90, bothSides: true },
      { exerciseId: 'corde_a_sauter', sec: 30, note: 'Petits sauts souples (ou sans corde)' },
    ],
  },
  {
    id: 'mobilite_dos',
    name: 'Mobilité du dos',
    kind: 'mobilite',
    when: 'Le matin ou après une longue journée',
    steps: [
      { exerciseId: 'chat_vache', sec: 60 },
      { exerciseId: 'rotation_thoracique', sec: 80, bothSides: true },
      { exerciseId: 'bird_dog', sec: 60 },
      { exerciseId: 'cobra', sec: 40 },
      { exerciseId: 'posture_enfant', sec: 60 },
      { exerciseId: 'mobilite_nuque', sec: 40 },
    ],
  },
  {
    id: 'etirements',
    name: 'Étirements complets',
    kind: 'etirements',
    when: 'À distance des séances intenses (ou le soir)',
    steps: [
      { exerciseId: 'etirement_quadriceps', sec: 60, bothSides: true },
      { exerciseId: 'etirement_ischios', sec: 60 },
      { exerciseId: 'etirement_psoas', sec: 80, bothSides: true },
      { exerciseId: 'etirement_mollets', sec: 60, bothSides: true },
      { exerciseId: 'pigeon', sec: 80, bothSides: true },
      { exerciseId: 'papillon', sec: 45 },
      { exerciseId: 'posture_enfant', sec: 45 },
    ],
  },
  {
    id: 'retour_au_calme',
    name: 'Retour au calme',
    kind: 'retour_au_calme',
    when: 'Juste après une séance',
    steps: [
      { exerciseId: 'marche_active', sec: 90, note: 'Ralentis progressivement' },
      { exerciseId: 'etirement_quadriceps', sec: 40, bothSides: true },
      { exerciseId: 'etirement_mollets', sec: 40, bothSides: true },
      { exerciseId: 'posture_enfant', sec: 40 },
      { exerciseId: 'respiration', sec: 60 },
    ],
  },
  {
    id: 'recuperation',
    name: 'Récupération après effort',
    kind: 'recuperation',
    when: 'Le lendemain d’une séance difficile ou d’une sortie longue',
    steps: [
      { exerciseId: 'marche_active', sec: 120, note: 'Ou 15 min de marche dehors' },
      { exerciseId: 'chat_vache', sec: 60 },
      { exerciseId: 'meilleur_etirement', sec: 80, bothSides: true },
      { exerciseId: 'pont_fessier', sec: 45 },
      { exerciseId: 'etirement_ischios', sec: 60 },
      { exerciseId: 'papillon', sec: 45 },
      { exerciseId: 'respiration', sec: 90 },
    ],
  },
];

export const routineById = (id: string) => ROUTINES.find((r) => r.id === id);
export const routineDuration = (r: Routine) => r.steps.reduce((s, x) => s + x.sec, 0);
export const ROUTINE_KIND_LABEL: Record<Routine['kind'], string> = {
  echauffement: 'Échauffement',
  mobilite: 'Mobilité',
  etirements: 'Étirements',
  retour_au_calme: 'Retour au calme',
  recuperation: 'Récupération',
};
