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
  kind: 'echauffement' | 'mobilite' | 'etirements' | 'retour_au_calme' | 'recuperation' | 'yoga' | 'pilates';
  reps?: Record<number, string>; // étapes en répétitions (Pilates) : texte affiché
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
  {
    id: 'yoga_salutation_soleil',
    name: 'Salutation au soleil',
    kind: 'yoga',
    when: 'Pour réveiller tout le corps, le matin ou avant une séance (3 tours)',
    steps: [
      { exerciseId: 'yoga_montagne', sec: 30, note: 'Inspire, bras vers le ciel' },
      { exerciseId: 'etirement_ischios', sec: 30, note: 'Expire, plie-toi vers l’avant (debout ou assis)' },
      { exerciseId: 'gainage', sec: 30, note: 'Planche, épaules au-dessus des poignets' },
      { exerciseId: 'cobra', sec: 30, note: 'Inspire, ouvre la poitrine' },
      { exerciseId: 'yoga_chien_tete_en_bas', sec: 45, note: '5 respirations' },
      { exerciseId: 'yoga_guerrier_1', sec: 60, bothSides: true },
      { exerciseId: 'yoga_chien_tete_en_bas', sec: 30 },
      { exerciseId: 'yoga_montagne', sec: 30, note: 'Remonte en déroulant le dos' },
    ],
  },
  {
    id: 'yoga_matin',
    name: 'Yoga du matin (15 min)',
    kind: 'yoga',
    when: 'Au réveil : mobilité, énergie et respiration',
    steps: [
      { exerciseId: 'respiration', sec: 60, note: 'Assis ou allongé, respiration lente' },
      { exerciseId: 'chat_vache', sec: 60 },
      { exerciseId: 'yoga_chien_tete_en_bas', sec: 60 },
      { exerciseId: 'yoga_guerrier_1', sec: 90, bothSides: true },
      { exerciseId: 'yoga_guerrier_2', sec: 90, bothSides: true },
      { exerciseId: 'yoga_triangle', sec: 90, bothSides: true },
      { exerciseId: 'yoga_arbre', sec: 80, bothSides: true },
      { exerciseId: 'yoga_chaise', sec: 45 },
      { exerciseId: 'pilates_pont', sec: 60 },
      { exerciseId: 'posture_enfant', sec: 60 },
      { exerciseId: 'yoga_savasana', sec: 120 },
    ],
  },
  {
    id: 'yoga_soir',
    name: 'Yoga détente du soir',
    kind: 'yoga',
    when: 'Avant de dormir : relâchement et respiration',
    steps: [
      { exerciseId: 'respiration', sec: 90 },
      { exerciseId: 'chat_vache', sec: 60 },
      { exerciseId: 'posture_enfant', sec: 90 },
      { exerciseId: 'pigeon', sec: 120, bothSides: true },
      { exerciseId: 'papillon', sec: 90 },
      { exerciseId: 'etirement_ischios', sec: 90 },
      { exerciseId: 'pilates_pont', sec: 60, note: 'Très lent, en déroulant' },
      { exerciseId: 'yoga_savasana', sec: 180 },
    ],
  },
  {
    id: 'yoga_coureur',
    name: 'Yoga pour coureurs',
    kind: 'yoga',
    when: 'Après une sortie ou le lendemain : hanches, ischios, mollets',
    steps: [
      { exerciseId: 'yoga_chien_tete_en_bas', sec: 60, note: 'Pédale doucement avec les talons' },
      { exerciseId: 'etirement_psoas', sec: 90, bothSides: true },
      { exerciseId: 'meilleur_etirement', sec: 80, bothSides: true },
      { exerciseId: 'yoga_triangle', sec: 80, bothSides: true },
      { exerciseId: 'pigeon', sec: 120, bothSides: true },
      { exerciseId: 'etirement_ischios', sec: 60 },
      { exerciseId: 'yoga_savasana', sec: 90 },
    ],
  },
  {
    id: 'pilates_debutant',
    name: 'Pilates débutant (15 min)',
    kind: 'pilates',
    when: 'Découvrir les bases : respiration, centre et contrôle',
    steps: [
      { exerciseId: 'respiration', sec: 60, note: 'Respiration latérale, nombril rentré' },
      { exerciseId: 'pilates_pont', sec: 60, note: '8 répétitions lentes' },
      { exerciseId: 'pilates_hundred', sec: 60, note: 'Jambes en table' },
      { exerciseId: 'pilates_single_leg_stretch', sec: 60, note: '10 par jambe' },
      { exerciseId: 'pilates_cercles_jambe', sec: 80, bothSides: true, note: '5 cercles dans chaque sens' },
      { exerciseId: 'pilates_elevations_laterales', sec: 80, bothSides: true, note: '10 par côté' },
      { exerciseId: 'pilates_coquillage', sec: 80, bothSides: true, note: '12 par côté' },
      { exerciseId: 'pilates_spine_stretch', sec: 60, note: '6 enroulés' },
      { exerciseId: 'posture_enfant', sec: 60 },
    ],
  },
  {
    id: 'pilates_abdos',
    name: 'Pilates sangle abdominale',
    kind: 'pilates',
    when: 'Renforcer le centre en profondeur',
    steps: [
      { exerciseId: 'pilates_hundred', sec: 90, note: '100 battements' },
      { exerciseId: 'pilates_roll_up', sec: 60, note: '6 enroulés' },
      { exerciseId: 'pilates_single_leg_stretch', sec: 60 },
      { exerciseId: 'pilates_criss_cross', sec: 60 },
      { exerciseId: 'dead_bug', sec: 60 },
      { exerciseId: 'yoga_bateau', sec: 45 },
      { exerciseId: 'gainage_lateral', sec: 60, bothSides: true },
      { exerciseId: 'pilates_teaser', sec: 45, note: 'Version genoux pliés si besoin' },
      { exerciseId: 'posture_enfant', sec: 60 },
    ],
  },
  {
    id: 'pilates_dos',
    name: 'Pilates dos et posture',
    kind: 'pilates',
    when: 'Pour un dos fort et souple, idéal après une journée assise',
    steps: [
      { exerciseId: 'chat_vache', sec: 60 },
      { exerciseId: 'pilates_pont', sec: 60 },
      { exerciseId: 'pilates_swimming', sec: 40 },
      { exerciseId: 'bird_dog', sec: 60 },
      { exerciseId: 'pilates_scie', sec: 60 },
      { exerciseId: 'pilates_spine_stretch', sec: 60 },
      { exerciseId: 'rotation_thoracique', sec: 60, bothSides: true },
      { exerciseId: 'cobra', sec: 40 },
      { exerciseId: 'posture_enfant', sec: 60 },
    ],
  },
];

export const routineById = (id: string) => ROUTINES.find((r) => r.id === id);
export const sessionTypeOfRoutine = (r: Routine) => (r.kind === 'yoga' ? 'yoga' : r.kind === 'pilates' ? 'pilates' : 'mobilite') as 'yoga' | 'pilates' | 'mobilite';
export const routineDuration = (r: Routine) => r.steps.reduce((s, x) => s + x.sec, 0);
export const ROUTINE_KIND_LABEL: Record<Routine['kind'], string> = {
  echauffement: 'Échauffement',
  mobilite: 'Mobilité',
  etirements: 'Étirements',
  retour_au_calme: 'Retour au calme',
  recuperation: 'Récupération',
  yoga: 'Yoga',
  pilates: 'Pilates',
};
