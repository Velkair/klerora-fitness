// Illustrations animées des exercices : silhouette articulée vue de profil (ou de face),
// calculée par cinématique directe pour garder des segments de longueur constante.
// Angles en degrés. Membres : angle absolu depuis la verticale vers le bas, + = vers l'avant (droite).
// Tronc : angle depuis la verticale vers le haut, + = penché vers l'avant (droite).

export interface Pose {
  hip: [number, number];
  t1: number; // bas du dos
  t2: number; // haut du dos
  head?: number; // inclinaison supplémentaire de la tête
  nl: [number, number, number?]; // jambe proche : cuisse, tibia, pied
  fl: [number, number, number?]; // jambe éloignée
  na: [number, number]; // bras proche : bras, avant-bras
  fa: [number, number]; // bras éloigné
}
export type Prop = 'halteres' | 'barre' | 'kettlebell' | 'banc' | 'traction' | 'mur' | 'box' | 'tapis' | 'elastique' | 'corde' | 'poulie' | 'chaise';
export interface PoseAnim {
  frames: Pose[];
  props?: Prop[];
  hold?: boolean; // posture statique (respiration légère)
  durationMs?: number;
  front?: boolean; // vue de face
}

export const L = { thigh: 19, shin: 19, foot: 6, t1: 13, t2: 13, neck: 4, head: 5.5, upper: 15, fore: 14 };
export const GROUND = 91;
const rad = (d: number) => (d * Math.PI) / 180;
const down = (a: number, l: number): [number, number] => [Math.sin(rad(a)) * l, Math.cos(rad(a)) * l];
const up = (a: number, l: number): [number, number] => [Math.sin(rad(a)) * l, -Math.cos(rad(a)) * l];
const add = (p: [number, number], d: [number, number]): [number, number] => [p[0] + d[0], p[1] + d[1]];

export interface Joints {
  hip: [number, number]; mid: [number, number]; shoulder: [number, number]; headC: [number, number];
  nKnee: [number, number]; nAnkle: [number, number]; nToe: [number, number];
  fKnee: [number, number]; fAnkle: [number, number]; fToe: [number, number];
  nElbow: [number, number]; nHand: [number, number];
  fElbow: [number, number]; fHand: [number, number];
}

export function joints(p: Pose): Joints {
  const hip = p.hip;
  const mid = add(hip, up(p.t1, L.t1));
  const shoulder = add(mid, up(p.t2, L.t2));
  const headC = add(shoulder, up(p.t2 + (p.head ?? 0), L.neck + L.head));
  const leg = (a: [number, number, number?]) => {
    const knee = add(hip, down(a[0], L.thigh));
    const ankle = add(knee, down(a[1], L.shin));
    const toe = add(ankle, down(a[2] ?? a[1] + 90, L.foot));
    return [knee, ankle, toe] as const;
  };
  const arm = (a: [number, number]) => {
    const elbow = add(shoulder, down(a[0], L.upper));
    const hand = add(elbow, down(a[1], L.fore));
    return [elbow, hand] as const;
  };
  const [nKnee, nAnkle, nToe] = leg(p.nl);
  const [fKnee, fAnkle, fToe] = leg(p.fl);
  const [nElbow, nHand] = arm(p.na);
  const [fElbow, fHand] = arm(p.fa);
  return { hip, mid, shoulder, headC, nKnee, nAnkle, nToe, fKnee, fAnkle, fToe, nElbow, nHand, fElbow, fHand };
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const l = (x: number, y: number) => x + (y - x) * t;
  const l3 = (x: [number, number, number?], y: [number, number, number?]): [number, number, number?] => [
    l(x[0], y[0]),
    l(x[1], y[1]),
    x[2] === undefined && y[2] === undefined ? undefined : l(x[2] ?? x[1] + 90, y[2] ?? y[1] + 90),
  ];
  return {
    hip: [l(a.hip[0], b.hip[0]), l(a.hip[1], b.hip[1])],
    t1: l(a.t1, b.t1),
    t2: l(a.t2, b.t2),
    head: l(a.head ?? 0, b.head ?? 0),
    nl: l3(a.nl, b.nl),
    fl: l3(a.fl, b.fl),
    na: [l(a.na[0], b.na[0]), l(a.na[1], b.na[1])],
    fa: [l(a.fa[0], b.fa[0]), l(a.fa[1], b.fa[1])],
  };
}

// ---------- Construction des postures par cibles (cinématique inverse) ----------
type Pt = [number, number];
type Bend = 'front' | 'back' | 'up' | 'down';
type Limb = [number, number, number?] | { to: Pt; bend: Bend; foot?: number };
interface Spec {
  hip: Pt;
  t?: number;
  t1?: number;
  t2?: number;
  sh?: Pt; // position des épaules (tronc droit calculé)
  head?: number;
  nl: Limb;
  fl?: Limb;
  na: Limb;
  fa?: Limb;
}
const deg = (r: number) => (r * 180) / Math.PI;
const dirAngle = (v: Pt) => deg(Math.atan2(v[0], v[1])); // convention « depuis le bas »
function ik(root: Pt, target: Pt, l1: number, l2: number, bend: Bend): [number, number] {
  const v: Pt = [target[0] - root[0], target[1] - root[1]];
  const d = Math.min(Math.hypot(v[0], v[1]), l1 + l2 - 0.05);
  const base = dirAngle(v);
  const alpha = deg(Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))));
  const cands = [base + alpha, base - alpha].map((a1) => {
    const k: Pt = [root[0] + Math.sin(rad(a1)) * l1, root[1] + Math.cos(rad(a1)) * l1];
    return { a1, k, a2: dirAngle([target[0] - k[0], target[1] - k[1]]) };
  });
  const score = (k: Pt) => (bend === 'front' ? k[0] : bend === 'back' ? -k[0] : bend === 'up' ? -k[1] : k[1]);
  const best = score(cands[0].k) >= score(cands[1].k) ? cands[0] : cands[1];
  return [best.a1, best.a2];
}
function P(sp: Spec): Pose {
  let t1 = sp.t1 ?? sp.t ?? 0, t2 = sp.t2 ?? sp.t ?? t1;
  if (sp.sh) { const a = deg(Math.atan2(sp.sh[0] - sp.hip[0], -(sp.sh[1] - sp.hip[1]))); t1 = a; t2 = a; }
  const pose: Pose = { hip: sp.hip, t1, t2, head: sp.head ?? 0, nl: [0, 0], fl: [0, 0], na: [0, 0], fa: [0, 0] };
  const j0 = joints(pose);
  const leg = (l: Limb): [number, number, number?] => {
    if (Array.isArray(l)) return l;
    const [a, b] = ik(sp.hip, l.to, L.thigh, L.shin, l.bend);
    return [a, b, l.foot];
  };
  const arm = (l: Limb): [number, number] => {
    if (Array.isArray(l)) return [l[0], l[1]];
    return ik(j0.shoulder, l.to, L.upper, L.fore, l.bend);
  };
  const shift = (l: Limb, dx: number): Limb => (Array.isArray(l) ? l : { ...l, to: [l.to[0] + dx, l.to[1]] });
  pose.nl = leg(sp.nl);
  pose.fl = leg(sp.fl ?? shift(sp.nl, -1.5));
  pose.na = arm(sp.na);
  pose.fa = arm(sp.fa ?? shift(sp.na, -1.5));
  return pose;
}

const A = 88; // hauteur des chevilles au sol
const HANG: Limb = [4, 8];
const S = (o: Partial<Spec> = {}): Pose => P({ hip: [60, A - 38], t: 0, nl: { to: [60, A], bend: 'front' }, fl: { to: [59, A], bend: 'front' }, na: HANG, fa: [-4, 2], ...o });
// Allongé sur le dos, tête à gauche, épaules à x≈34
const BACK_Y = 86;

// Planche / pompe : mains sous les épaules, chevilles fixes, corps gainé
function plankLike(shY: number, handX: number, ankle: Pt, elbowBend: Bend = 'back'): Pose {
  // corps rectiligne de la cheville à l'épaule (longueur 64)
  const dy = ankle[1] - shY;
  const th = Math.asin(Math.max(-1, Math.min(1, dy / 64)));
  const sh: Pt = [ankle[0] + 64 * Math.cos(th), shY];
  const hip: Pt = [ankle[0] + 38 * Math.cos(th), ankle[1] - 38 * Math.sin(th)];
  return P({ hip, sh, nl: { to: ankle, bend: 'down', foot: 15 }, fl: { to: [ankle[0] - 1, ankle[1]], bend: 'down', foot: 15 }, na: { to: [handX, A + 2], bend: elbowBend }, fa: { to: [handX - 1, A + 2], bend: elbowBend } });
}

export const POSES: Record<string, PoseAnim> = {
  squat: {
    frames: [
      S({ na: [90, 90], fa: [88, 88] }),
      P({ hip: [46, 70], t1: 36, t2: 40, nl: { to: [61, A], bend: 'front' }, fl: { to: [60, A], bend: 'front' }, na: [90, 90], fa: [88, 88] }),
    ],
  },
  squat_haltere: {
    props: ['halteres'],
    frames: [S({ na: [0, 0], fa: [-2, 0] }), P({ hip: [46, 70], t1: 34, t2: 36, nl: { to: [61, A], bend: 'front' }, na: [8, 0], fa: [6, 0] })],
  },
  squat_barre: {
    props: ['barre'],
    frames: [
      S({ na: [-60, 140], fa: [-62, 140] }),
      P({ hip: [46, 70], t1: 38, t2: 42, nl: { to: [61, A], bend: 'front' }, na: [-20, 170], fa: [-22, 170] }),
    ],
  },
  goblet: {
    props: ['kettlebell'],
    frames: [
      S({ na: { to: [66, 30], bend: 'down' }, fa: { to: [65, 30], bend: 'down' } }),
      P({ hip: [47, 71], t1: 26, t2: 28, nl: { to: [61, A], bend: 'front' }, na: [20, 160], fa: [18, 160] }),
    ],
  },
  jump_squat: {
    frames: [
      P({ hip: [47, 70], t1: 36, t2: 40, nl: { to: [61, A], bend: 'front' }, na: [-40, -30], fa: [-42, -32] }),
      S({ hip: [61, 44], nl: [2, 2, 130], fl: [0, 2, 130], na: [150, 160], fa: [146, 156] }),
    ],
  },
  wall_sit: {
    props: ['mur'],
    hold: true,
    frames: [P({ hip: [41, 69], t: 0, nl: { to: [60, A], bend: 'up' }, fl: { to: [59, A], bend: 'up' }, na: [5, 0], fa: [3, 0] })],
  },
  lunge: {
    frames: [
      S({ hip: [56, 50], nl: { to: [64, A], bend: 'front' }, fl: { to: [48, A], bend: 'front', foot: 160 }, na: [0, 0], fa: [-2, 0] }),
      P({ hip: [55, 68], t: 2, nl: { to: [72, A], bend: 'front' }, fl: { to: [30, 86], bend: 'down', foot: -60 }, na: [0, 0], fa: [-2, 0] }),
    ],
  },
  lunge_haltere: {
    props: ['halteres'],
    frames: [
      S({ hip: [56, 50], nl: { to: [64, A], bend: 'front' }, fl: { to: [48, A], bend: 'front', foot: 160 }, na: [0, 0], fa: [-2, 0] }),
      P({ hip: [55, 68], t: 2, nl: { to: [72, A], bend: 'front' }, fl: { to: [30, 86], bend: 'down', foot: -60 }, na: [0, 0], fa: [-2, 0] }),
    ],
  },
  bulgarian: {
    props: ['banc'],
    frames: [
      P({ hip: [56, 52], t: 6, nl: { to: [66, A], bend: 'front' }, fl: { to: [30, 66], bend: 'down', foot: -40 }, na: [2, 0], fa: [0, 0] }),
      P({ hip: [52, 66], t: 14, nl: { to: [66, A], bend: 'front' }, fl: { to: [30, 66], bend: 'down', foot: -40 }, na: [10, 0], fa: [8, 0] }),
    ],
  },
  step_up: {
    props: ['box'],
    frames: [
      P({ hip: [52, 50], t: 8, nl: { to: [70, 78], bend: 'front' }, fl: { to: [52, A], bend: 'front' }, na: [-20, -10], fa: [20, 10] }),
      P({ hip: [68, 40], t: 2, nl: { to: [70, 78], bend: 'front' }, fl: { to: [60, 62], bend: 'front', foot: 100 }, na: [20, 10], fa: [-20, -10] }),
    ],
  },
  calf_raise: {
    frames: [S({ na: [0, 0], fa: [-2, 0] }), S({ hip: [60, A - 43], nl: { to: [60, A - 5], bend: 'front', foot: 145 }, fl: { to: [59, A - 5], bend: 'front', foot: 145 }, na: [0, 0], fa: [-2, 0] })],
  },
  deadlift: {
    props: ['barre'],
    frames: [
      P({ hip: [44, 66], t1: 66, t2: 70, head: -20, nl: { to: [58, A], bend: 'front' }, na: { to: [62, 82], bend: 'down' }, fa: { to: [61, 82], bend: 'down' } }),
      S({ hip: [58, 50], nl: { to: [58, A], bend: 'front' }, na: { to: [60, 56], bend: 'down' }, fa: { to: [59, 56], bend: 'down' } }),
    ],
  },
  rdl: {
    props: ['halteres'],
    frames: [
      S({ hip: [58, 50], nl: { to: [60, A], bend: 'front' }, na: { to: [60, 56], bend: 'down' }, fa: { to: [59, 56], bend: 'down' } }),
      P({ hip: [48, 52], t1: 74, t2: 78, head: -20, nl: { to: [60, A], bend: 'front' }, na: [0, 0], fa: [-2, 0] }),
    ],
  },
  good_morning: {
    frames: [
      S({ hip: [58, 50], nl: { to: [60, A], bend: 'front' }, na: [-140, 60], fa: [-142, 60] }),
      P({ hip: [48, 52], t1: 76, t2: 80, head: -20, nl: { to: [60, A], bend: 'front' }, na: [-64, 140], fa: [-66, 140] }),
    ],
  },
  swing: {
    props: ['kettlebell'],
    frames: [
      P({ hip: [46, 58], t1: 62, t2: 66, head: -25, nl: { to: [60, A], bend: 'front' }, na: [-20, -22], fa: [-22, -24] }),
      S({ hip: [58, 50], nl: { to: [60, A], bend: 'front' }, na: [90, 92], fa: [88, 90] }),
    ],
  },
  hip_thrust: {
    props: ['banc'],
    frames: [
      P({ hip: [60, 85], sh: [36, 71], head: 25, nl: { to: [84, A], bend: 'up' }, fl: { to: [83, A], bend: 'up' }, na: [-100, -80], fa: [-102, -80] }),
      P({ hip: [62, 71], sh: [36, 71], nl: { to: [82, A], bend: 'up' }, fl: { to: [81, A], bend: 'up' }, na: [-100, -80], fa: [-102, -80] }),
    ],
  },
  glute_bridge: {
    props: ['tapis'],
    frames: [
      P({ hip: [60, BACK_Y], t: -90, nl: { to: [80, A], bend: 'up' }, fl: { to: [79, A], bend: 'up' }, na: [-80, -80], fa: [-82, -82] }),
      P({ hip: [60, 72], sh: [36, BACK_Y], head: 28, nl: { to: [80, A], bend: 'up' }, fl: { to: [79, A], bend: 'up' }, na: [-80, -80], fa: [-82, -82] }),
    ],
  },
  single_leg_bridge: {
    props: ['tapis'],
    frames: [
      P({ hip: [60, BACK_Y], t: -90, nl: { to: [80, A], bend: 'up' }, fl: [140, 140, 230], na: [-80, -80], fa: [-82, -82] }),
      P({ hip: [60, 72], sh: [36, BACK_Y], head: 28, nl: { to: [80, A], bend: 'up' }, fl: [118, 118, 208], na: [-80, -80], fa: [-82, -82] }),
    ],
  },
  pushup: { frames: [plankLike(60, 83, [22, 86]), plankLike(78, 83, [22, 86])] },
  pushup_knee: {
    frames: [
      P({ hip: [50, 70], sh: [75, 60], nl: [-37, -100, -170], fl: [-38, -100, -170], na: { to: [76, A + 2], bend: 'back' }, fa: { to: [75, A + 2], bend: 'back' } }),
      P({ hip: [44, 77], sh: [70, 76], nl: [-62, -100, -170], fl: [-63, -100, -170], na: { to: [72, A + 2], bend: 'back' }, fa: { to: [71, A + 2], bend: 'back' } }),
    ],
  },
  dips: {
    props: ['banc'],
    frames: [
      P({ hip: [61, 69], t: 0, nl: { to: [96, A], bend: 'up' }, fl: { to: [95, A], bend: 'up' }, na: { to: [56, 73], bend: 'back' }, fa: { to: [55, 73], bend: 'back' } }),
      P({ hip: [61, 81], t: 6, nl: { to: [96, A], bend: 'up' }, fl: { to: [95, A], bend: 'up' }, na: { to: [56, 73], bend: 'back' }, fa: { to: [55, 73], bend: 'back' } }),
    ],
  },
  plank: {
    props: ['tapis'],
    hold: true,
    frames: [
      P({ hip: [52, 77], sh: [76, 73], nl: { to: [17, 85], bend: 'down', foot: 15 }, fl: { to: [16, 85], bend: 'down', foot: 15 }, na: [0, 90], fa: [-2, 90] }),
    ],
  },
  side_plank: {
    props: ['tapis'],
    hold: true,
    front: true,
    frames: [P({ hip: [52, 75], sh: [76, 67], nl: { to: [17, 86], bend: 'down', foot: 10 }, fl: { to: [17, 86], bend: 'down', foot: 10 }, na: [0, 90], fa: [170, 175] })],
  },
  mountain_climber: {
    frames: [
      (() => { const p = plankLike(60, 83, [22, 86]); return { ...p, fl: ik(p.hip, [50, 76], L.thigh, L.shin, 'down').concat([30]) as [number, number, number] }; })(),
      (() => { const p = plankLike(60, 83, [22, 86]); return { ...p, nl: ik(p.hip, [50, 76], L.thigh, L.shin, 'down').concat([30]) as [number, number, number] }; })(),
    ],
    durationMs: 900,
  },
  burpee: {
    frames: [
      S({ na: [0, 0], fa: [-2, 0] }),
      P({ hip: [50, 72], t1: 64, t2: 70, nl: { to: [62, A], bend: 'up' }, fl: { to: [61, A], bend: 'up' }, na: { to: [78, A + 2], bend: 'back' }, fa: { to: [77, A + 2], bend: 'back' } }),
      plankLike(60, 78, [17, 86]),
      P({ hip: [50, 72], t1: 64, t2: 70, nl: { to: [62, A], bend: 'up' }, fl: { to: [61, A], bend: 'up' }, na: { to: [78, A + 2], bend: 'back' }, fa: { to: [77, A + 2], bend: 'back' } }),
      S({ hip: [60, 46], nl: [2, 2, 130], fl: [0, 2, 130], na: [160, 168], fa: [156, 164] }),
    ],
    durationMs: 3400,
  },
  crunch: {
    props: ['tapis'],
    frames: [
      P({ hip: [62, BACK_Y], t: -90, nl: { to: [84, A], bend: 'up' }, fl: { to: [83, A], bend: 'up' }, na: [-150, 70], fa: [-152, 70] }),
      P({ hip: [62, BACK_Y], t1: -78, t2: -50, head: 10, nl: { to: [84, A], bend: 'up' }, fl: { to: [83, A], bend: 'up' }, na: [-110, 110], fa: [-112, 110] }),
    ],
  },
  leg_raise: {
    props: ['tapis'],
    frames: [
      P({ hip: [60, BACK_Y], t: -90, nl: [88, 88, 178], fl: [87, 87, 177], na: [-84, -84], fa: [-86, -86] }),
      P({ hip: [60, BACK_Y], t: -90, nl: [178, 178, 268], fl: [176, 176, 266], na: [-84, -84], fa: [-86, -86] }),
    ],
  },
  dead_bug: {
    props: ['tapis'],
    frames: [
      P({ hip: [60, BACK_Y], t: -90, nl: [172, 85, 175], fl: [170, 85, 175], na: [178, 178], fa: [176, 176] }),
      P({ hip: [60, BACK_Y], t: -90, nl: [172, 85, 175], fl: [100, 100, 190], na: [178, 178], fa: [-100, -100] }),
    ],
  },
  bird_dog: {
    props: ['tapis'],
    frames: [
      P({ hip: [44, 63], t: 90, nl: { to: [32, A], bend: 'down', foot: -90 }, fl: { to: [31, A], bend: 'down', foot: -90 }, na: [0, 0], fa: [-2, 0] }),
      P({ hip: [44, 63], t: 90, nl: { to: [32, A], bend: 'down', foot: -90 }, fl: [-88, -88, 0], na: [0, 0], fa: [178, 178] }),
    ],
  },
  superman: {
    props: ['tapis'],
    frames: [
      P({ hip: [50, BACK_Y], t: 90, nl: [-90, -90, 0], fl: [-91, -91, 0], na: [90, 90], fa: [91, 91] }),
      P({ hip: [50, BACK_Y], t1: 84, t2: 72, head: -6, nl: [-97, -97, -7], fl: [-98, -98, -8], na: [104, 104], fa: [105, 105] }),
    ],
  },
  russian_twist: {
    props: ['tapis'],
    frames: [
      P({ hip: [54, BACK_Y], t1: -42, t2: -38, nl: { to: [84, 80], bend: 'up', foot: 100 }, fl: { to: [83, 80], bend: 'up', foot: 100 }, na: [80, 160], fa: [60, 150] }),
      P({ hip: [54, BACK_Y], t1: -42, t2: -38, nl: { to: [84, 80], bend: 'up', foot: 100 }, fl: { to: [83, 80], bend: 'up', foot: 100 }, na: [130, 60], fa: [110, 50] }),
    ],
  },
  hollow: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [60, BACK_Y], t1: -80, t2: -72, head: 6, nl: [104, 104, 194], fl: [103, 103, 193], na: [-120, -120], fa: [-122, -122] })],
  },
  row: {
    props: ['halteres'],
    frames: [
      P({ hip: [48, 54], t1: 64, t2: 68, head: -20, nl: { to: [60, A], bend: 'front' }, na: [0, 0], fa: [-2, 0] }),
      P({ hip: [48, 54], t1: 64, t2: 68, head: -20, nl: { to: [60, A], bend: 'front' }, na: [-80, 10], fa: [-82, 10] }),
    ],
  },
  row_barre: {
    props: ['barre'],
    frames: [
      P({ hip: [48, 54], t1: 60, t2: 64, head: -20, nl: { to: [60, A], bend: 'front' }, na: [0, 0], fa: [-2, 0] }),
      P({ hip: [48, 54], t1: 60, t2: 64, head: -20, nl: { to: [60, A], bend: 'front' }, na: [-78, 14], fa: [-80, 14] }),
    ],
  },
  row_elastique: {
    props: ['elastique', 'tapis'],
    frames: [
      P({ hip: [44, BACK_Y - 1], t: -6, nl: [92, 92, 175], fl: [91, 91, 174], na: [92, 92], fa: [90, 90] }),
      P({ hip: [44, BACK_Y - 1], t: -10, nl: [92, 92, 175], fl: [91, 91, 174], na: [-50, 90], fa: [-52, 90] }),
    ],
  },
  pullup: {
    props: ['traction'],
    frames: [
      P({ hip: [60, 64], t: 0, nl: [8, -110, -30], fl: [6, -110, -30], na: { to: [62, 9], bend: 'front' }, fa: { to: [61, 9], bend: 'front' } }),
      P({ hip: [60, 44], t: 6, nl: [14, -110, -30], fl: [12, -110, -30], na: { to: [62, 9], bend: 'back' }, fa: { to: [61, 9], bend: 'back' } }),
    ],
  },
  australian_row: {
    props: ['traction'],
    frames: [
      P({ hip: [56, 74], sh: [33, 64], head: 10, nl: { to: [94, A], bend: 'up', foot: 160 }, fl: { to: [93, A], bend: 'up', foot: 160 }, na: { to: [33, 39], bend: 'down' }, fa: { to: [32, 39], bend: 'down' } }),
      P({ hip: [56, 66], sh: [33, 46], head: 10, nl: { to: [94, A], bend: 'up', foot: 160 }, fl: { to: [93, A], bend: 'up', foot: 160 }, na: { to: [33, 39], bend: 'back' }, fa: { to: [32, 39], bend: 'back' } }),
    ],
  },
  lat_pulldown: {
    props: ['poulie', 'chaise'],
    frames: [
      P({ hip: [56, 66], t: -8, nl: { to: [76, A], bend: 'up' }, fl: { to: [75, A], bend: 'up' }, na: [172, 178], fa: [170, 176] }),
      P({ hip: [56, 66], t: -14, nl: { to: [76, A], bend: 'up' }, fl: { to: [75, A], bend: 'up' }, na: [-30, 168], fa: [-32, 168] }),
    ],
  },
  bench_press: {
    props: ['banc', 'barre'],
    frames: [
      P({ hip: [62, 70], t: -90, nl: { to: [84, A], bend: 'up' }, fl: { to: [83, A], bend: 'up' }, na: [180, 180], fa: [178, 178] }),
      P({ hip: [62, 70], t: -90, nl: { to: [84, A], bend: 'up' }, fl: { to: [83, A], bend: 'up' }, na: { to: [44, 62], bend: 'down' }, fa: { to: [43, 62], bend: 'down' } }),
    ],
  },
  db_press: {
    props: ['banc', 'halteres'],
    frames: [
      P({ hip: [62, 70], t: -90, nl: { to: [84, A], bend: 'up' }, fl: { to: [83, A], bend: 'up' }, na: [180, 180], fa: [178, 178] }),
      P({ hip: [62, 70], t: -90, nl: { to: [84, A], bend: 'up' }, fl: { to: [83, A], bend: 'up' }, na: { to: [42, 60], bend: 'down' }, fa: { to: [41, 60], bend: 'down' } }),
    ],
  },
  fly: {
    props: ['banc', 'halteres'],
    frames: [
      P({ hip: [62, 70], t: -90, nl: { to: [84, A], bend: 'up' }, fl: { to: [83, A], bend: 'up' }, na: [180, 180], fa: [178, 178] }),
      P({ hip: [62, 70], t: -90, nl: { to: [84, A], bend: 'up' }, fl: { to: [83, A], bend: 'up' }, na: [100, 120], fa: [98, 118] }),
    ],
  },
  ohp: {
    props: ['halteres'],
    frames: [S({ na: [-50, 165], fa: [-52, 165] }), S({ na: [180, 180], fa: [178, 178] })],
  },
  ohp_barre: {
    props: ['barre'],
    frames: [S({ na: [-30, 170], fa: [-32, 170] }), S({ na: [178, 180], fa: [176, 178] })],
  },
  pike_pushup: {
    frames: [
      P({ hip: [52, 46], sh: [70, 64], head: 10, nl: { to: [34, A], bend: 'front', foot: 80 }, fl: { to: [33, A], bend: 'front', foot: 80 }, na: { to: [74, A + 2], bend: 'back' }, fa: { to: [73, A + 2], bend: 'back' } }),
      P({ hip: [52, 48], sh: [64, 72], head: 20, nl: { to: [34, A], bend: 'front', foot: 80 }, fl: { to: [33, A], bend: 'front', foot: 80 }, na: { to: [74, A + 2], bend: 'back' }, fa: { to: [73, A + 2], bend: 'back' } }),
    ],
  },
  lateral_raise: {
    props: ['halteres'],
    front: true,
    frames: [S({ nl: { to: [64, A], bend: 'front', foot: 100 }, fl: { to: [56, A], bend: 'front', foot: -100 }, na: [12, 8], fa: [-12, -8] }), S({ nl: { to: [64, A], bend: 'front', foot: 100 }, fl: { to: [56, A], bend: 'front', foot: -100 }, na: [88, 92], fa: [-88, -92] })],
  },
  front_raise: {
    props: ['halteres'],
    frames: [S({ na: [0, 0], fa: [-2, 0] }), S({ na: [90, 90], fa: [-2, 0] })],
  },
  pull_apart: {
    props: ['elastique'],
    front: true,
    frames: [S({ nl: { to: [64, A], bend: 'front', foot: 100 }, fl: { to: [56, A], bend: 'front', foot: -100 }, na: [80, 30], fa: [-80, -30] }), S({ nl: { to: [64, A], bend: 'front', foot: 100 }, fl: { to: [56, A], bend: 'front', foot: -100 }, na: [92, 92], fa: [-92, -92] })],
  },
  curl: {
    props: ['halteres'],
    frames: [S({ na: [0, 0], fa: [-2, 0] }), S({ na: [4, 150], fa: [2, 150] })],
  },
  triceps_ext: {
    props: ['halteres'],
    frames: [S({ na: [176, 10], fa: [174, 10] }), S({ na: [176, 178], fa: [174, 176] })],
  },
  jumping_jack: {
    front: true,
    frames: [
      S({ nl: { to: [63, A], bend: 'front', foot: 100 }, fl: { to: [57, A], bend: 'front', foot: -100 }, na: [10, 6], fa: [-10, -6] }),
      S({ hip: [60, 49], nl: { to: [72, A], bend: 'front', foot: 100 }, fl: { to: [48, A], bend: 'front', foot: -100 }, na: [150, 165], fa: [-150, -165] }),
    ],
    durationMs: 900,
  },
  high_knees: {
    frames: [
      S({ hip: [60, 49], nl: [88, 0, 90], fl: { to: [59, A - 1], bend: 'front' }, na: [-40, 60], fa: [40, 120] }),
      S({ hip: [60, 49], fl: [88, 0, 90], nl: { to: [61, A - 1], bend: 'front' }, na: [40, 120], fa: [-40, 60] }),
    ],
    durationMs: 700,
  },
  butt_kicks: {
    frames: [
      S({ hip: [60, 49], t: 6, nl: [-8, -160, -70], fl: { to: [59, A - 1], bend: 'front' }, na: [-40, 60], fa: [40, 120] }),
      S({ hip: [60, 49], t: 6, fl: [-8, -160, -70], nl: { to: [61, A - 1], bend: 'front' }, na: [40, 120], fa: [-40, 60] }),
    ],
    durationMs: 700,
  },
  run: {
    frames: [
      P({ hip: [60, 51], t: 10, nl: { to: [70, A], bend: 'front' }, fl: [-30, -95, 0], na: [-45, 50], fa: [45, 130] }),
      P({ hip: [60, 51], t: 10, fl: { to: [70, A], bend: 'front' }, nl: [-30, -95, 0], na: [45, 130], fa: [-45, 50] }),
    ],
    durationMs: 800,
  },
  jump_rope: {
    props: ['corde'],
    frames: [
      S({ na: [14, 70], fa: [-6, 70] }),
      S({ hip: [60, A - 43], nl: [0, 0, 130], fl: [-1, 0, 130], na: [18, 80], fa: [-2, 80] }),
    ],
    durationMs: 600,
  },
  farmer_walk: {
    props: ['kettlebell'],
    frames: [
      S({ nl: { to: [68, A], bend: 'front' }, fl: { to: [50, A], bend: 'front', foot: 140 }, na: [0, 0], fa: [0, 0] }),
      S({ fl: { to: [68, A], bend: 'front' }, nl: { to: [50, A], bend: 'front', foot: 140 }, na: [0, 0], fa: [0, 0] }),
    ],
    durationMs: 1200,
  },
  // ---------- Mobilité et étirements ----------
  stretch_quad: {
    hold: true,
    frames: [S({ fl: { to: [59, A], bend: 'front' }, nl: [-6, -168, -100], fa: [80, 85], na: { to: [55, 53], bend: 'back' } })],
  },
  stretch_hamstring: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [40, BACK_Y], t1: 52, t2: 62, head: 8, nl: [90, 90, 180], fl: [89, 89, 179], na: [84, 88], fa: [82, 86] })],
  },
  stretch_hipflexor: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [52, 68], t: -6, nl: { to: [72, A], bend: 'front' }, fl: { to: [26, 86], bend: 'down', foot: -90 }, na: [178, 178], fa: [176, 176] })],
  },
  stretch_calf: {
    props: ['mur'],
    hold: true,
    frames: [P({ hip: [64, 54], t: 30, nl: { to: [78, A], bend: 'front' }, fl: { to: [44, A], bend: 'front' }, na: { to: [104, 30], bend: 'down' }, fa: { to: [104, 31], bend: 'down' } })],
  },
  child_pose: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [40, 72], t1: 112, t2: 118, head: 6, nl: { to: [26, 87], bend: 'up', foot: -90 }, fl: { to: [25, 87], bend: 'up', foot: -90 }, na: [100, 92], fa: [98, 90] })],
  },
  cat_cow: {
    props: ['tapis'],
    frames: [
      P({ hip: [44, 62], t1: 70, t2: 110, head: -24, nl: { to: [32, A], bend: 'down', foot: -90 }, fl: { to: [31, A], bend: 'down', foot: -90 }, na: { to: [70, A + 2], bend: 'front' }, fa: { to: [69, A + 2], bend: 'front' } }),
      P({ hip: [44, 62], t1: 106, t2: 74, head: 30, nl: { to: [32, A], bend: 'down', foot: -90 }, fl: { to: [31, A], bend: 'down', foot: -90 }, na: { to: [70, A + 2], bend: 'front' }, fa: { to: [69, A + 2], bend: 'front' } }),
    ],
    durationMs: 3600,
  },
  thoracic_rotation: {
    props: ['tapis'],
    frames: [
      P({ hip: [44, 63], t: 90, nl: { to: [32, A], bend: 'down', foot: -90 }, fl: { to: [31, A], bend: 'down', foot: -90 }, na: [0, 0], fa: [-2, 0] }),
      P({ hip: [44, 63], t1: 90, t2: 84, head: -15, nl: { to: [32, A], bend: 'down', foot: -90 }, fl: { to: [31, A], bend: 'down', foot: -90 }, na: [0, 0], fa: [-176, -176] }),
    ],
    durationMs: 3000,
  },
  cobra: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [48, BACK_Y], t1: 76, t2: 40, head: -10, nl: [-90, -90, 0], fl: [-91, -91, 0], na: { to: [72, A + 2], bend: 'back' }, fa: { to: [71, A + 2], bend: 'back' } })],
  },
  hip_circle: {
    frames: [
      S({ fl: { to: [58, A], bend: 'front' }, nl: [80, -10, 80], na: [80, 80], fa: [70, 80] }),
      S({ fl: { to: [58, A], bend: 'front' }, nl: [70, 30, 120], na: [80, 80], fa: [70, 80] }),
      S({ fl: { to: [58, A], bend: 'front' }, nl: [30, -20, 70], na: [80, 80], fa: [70, 80] }),
    ],
    durationMs: 2400,
  },
  leg_swing: {
    props: ['mur'],
    frames: [
      S({ hip: [62, 50], nl: [-40, -40], fl: { to: [62, A], bend: 'front' }, na: { to: [104, 40], bend: 'down' }, fa: { to: [104, 41], bend: 'down' } }),
      S({ hip: [62, 50], nl: [60, 60], fl: { to: [62, A], bend: 'front' }, na: { to: [104, 40], bend: 'down' }, fa: { to: [104, 41], bend: 'down' } }),
    ],
    durationMs: 1400,
  },
  ankle_rock: {
    props: ['mur'],
    frames: [
      P({ hip: [52, 68], t: 8, nl: { to: [76, A], bend: 'front' }, fl: { to: [30, 86], bend: 'down', foot: -90 }, na: { to: [100, 50], bend: 'down' }, fa: { to: [100, 51], bend: 'down' } }),
      P({ hip: [58, 68], t: 12, nl: { to: [76, A], bend: 'up' }, fl: { to: [34, 86], bend: 'down', foot: -90 }, na: { to: [100, 50], bend: 'down' }, fa: { to: [100, 51], bend: 'down' } }),
    ],
    durationMs: 2000,
  },
  worlds_greatest: {
    props: ['tapis'],
    frames: [
      P({ hip: [52, 70], t1: 64, t2: 66, nl: { to: [74, A], bend: 'front' }, fl: { to: [16, 86], bend: 'down', foot: 15 }, na: { to: [76, A + 2], bend: 'front' }, fa: { to: [75, A + 2], bend: 'front' } }),
      P({ hip: [52, 70], t1: 64, t2: 52, head: -20, nl: { to: [74, A], bend: 'front' }, fl: { to: [16, 86], bend: 'down', foot: 15 }, na: [-176, -176], fa: { to: [75, A + 2], bend: 'front' } }),
    ],
    durationMs: 3200,
  },
  pigeon: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [56, 80], t: 14, nl: [84, -90, 0], fl: [-82, -90, 0], na: { to: [72, A + 2], bend: 'front' }, fa: { to: [71, A + 2], bend: 'front' } })],
  },
  butterfly: {
    props: ['tapis'],
    hold: true,
    front: true,
    frames: [P({ hip: [60, 84], t1: 4, t2: 2, nl: [70, -60, 40], fl: [-70, 60, -40], na: { to: [62, 86], bend: 'front' }, fa: { to: [58, 86], bend: 'back' } })],
  },
  breathing: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [62, BACK_Y], t: -90, nl: { to: [84, A], bend: 'up' }, fl: { to: [83, A], bend: 'up' }, na: [96, 140], fa: [95, 138] })],
  },
  walk: {
    frames: [
      S({ nl: { to: [68, A], bend: 'front' }, fl: { to: [50, A], bend: 'front', foot: 140 }, na: [-15, 0], fa: [15, 10] }),
      S({ fl: { to: [68, A], bend: 'front' }, nl: { to: [50, A], bend: 'front', foot: 140 }, na: [15, 10], fa: [-15, 0] }),
    ],
    durationMs: 1200,
  },
  arm_circles: {
    front: true,
    frames: [
      S({ nl: { to: [64, A], bend: 'front', foot: 100 }, fl: { to: [56, A], bend: 'front', foot: -100 }, na: [90, 90], fa: [-90, -90] }),
      S({ nl: { to: [64, A], bend: 'front', foot: 100 }, fl: { to: [56, A], bend: 'front', foot: -100 }, na: [120, 120], fa: [-120, -120] }),
    ],
    durationMs: 1000,
  },
  neck: {
    hold: true,
    frames: [S({ head: 22, na: [0, 0], fa: [-2, 0] })],
  },
  // ---------- Yoga ----------
  mountain: {
    hold: true,
    front: true,
    frames: [S({ nl: { to: [62, A], bend: 'front', foot: 100 }, fl: { to: [58, A], bend: 'front', foot: -100 }, na: [160, 176], fa: [-160, -176], head: 0 })],
  },
  downdog: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [52, 42], sh: [72, 64], head: 12, nl: { to: [30, A], bend: 'front', foot: 78 }, fl: { to: [29, A], bend: 'front', foot: 78 }, na: { to: [88, A + 2], bend: 'down' }, fa: { to: [87, A + 2], bend: 'down' } })],
  },
  warrior1: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [58, 63], t: 0, nl: { to: [78, A], bend: 'front' }, fl: { to: [30, A], bend: 'down', foot: 70 }, na: [178, 178], fa: [176, 176] })],
  },
  warrior2: {
    props: ['tapis'],
    hold: true,
    front: true,
    frames: [P({ hip: [58, 63], t: 0, nl: { to: [86, A], bend: 'up', foot: 100 }, fl: { to: [30, A], bend: 'front', foot: -100 }, na: [90, 90], fa: [-90, -90] })],
  },
  triangle: {
    props: ['tapis'],
    hold: true,
    front: true,
    frames: [P({ hip: [58, 54], t: 62, nl: { to: [84, A], bend: 'front', foot: 100 }, fl: { to: [32, A], bend: 'front', foot: -100 }, na: { to: [80, 78], bend: 'down' }, fa: [180, 180] })],
  },
  tree: {
    hold: true,
    front: true,
    frames: [S({ fl: { to: [59, A], bend: 'front', foot: -100 }, nl: [60, -51, -120], na: { to: [61, -3], bend: 'front' }, fa: { to: [59, -3], bend: 'back' } })],
  },
  chair_pose: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [50, 64], t1: 28, t2: 30, nl: { to: [62, A], bend: 'front' }, fl: { to: [61, A], bend: 'front' }, na: [160, 162], fa: [158, 160] })],
  },
  boat: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [56, 85], t1: -32, t2: -28, nl: [128, 128, 215], fl: [127, 127, 214], na: [92, 92], fa: [90, 90] })],
  },
  savasana: {
    props: ['tapis'],
    hold: true,
    frames: [P({ hip: [62, BACK_Y], t: -90, nl: [88, 89, 175], fl: [87, 88, 174], na: [-96, -94], fa: [-97, -95] })],
  },
  // ---------- Pilates ----------
  hundred: {
    props: ['tapis'],
    frames: [
      P({ hip: [62, BACK_Y], t1: -80, t2: -58, head: 12, nl: [132, 132, 222], fl: [131, 131, 221], na: [76, 82], fa: [75, 81] }),
      P({ hip: [62, BACK_Y], t1: -80, t2: -58, head: 12, nl: [132, 132, 222], fl: [131, 131, 221], na: [66, 70], fa: [65, 69] }),
    ],
    durationMs: 700,
  },
  roll_up: {
    props: ['tapis'],
    frames: [
      P({ hip: [52, BACK_Y], t: -90, nl: [90, 90, 180], fl: [89, 89, 179], na: [-90, -90], fa: [-91, -91] }),
      P({ hip: [52, BACK_Y], t1: 40, t2: 62, head: 10, nl: [90, 90, 180], fl: [89, 89, 179], na: [86, 88], fa: [85, 87] }),
    ],
    durationMs: 4200,
  },
  single_leg_stretch: {
    props: ['tapis'],
    frames: [
      P({ hip: [62, BACK_Y], t1: -80, t2: -55, head: 12, nl: [205, 110, 200], fl: [112, 112, 200], na: { to: [62, 66], bend: 'up' }, fa: { to: [61, 67], bend: 'up' } }),
      P({ hip: [62, BACK_Y], t1: -80, t2: -55, head: 12, fl: [205, 110, 200], nl: [112, 112, 200], na: { to: [62, 66], bend: 'up' }, fa: { to: [61, 67], bend: 'up' } }),
    ],
    durationMs: 1600,
  },
  leg_circle: {
    props: ['tapis'],
    frames: [
      P({ hip: [62, BACK_Y], t: -90, nl: [178, 178, 268], fl: [90, 90, 180], na: [-80, -80], fa: [-82, -82] }),
      P({ hip: [62, BACK_Y], t: -90, nl: [150, 150, 240], fl: [90, 90, 180], na: [-80, -80], fa: [-82, -82] }),
      P({ hip: [62, BACK_Y], t: -90, nl: [200, 200, 290], fl: [90, 90, 180], na: [-80, -80], fa: [-82, -82] }),
    ],
    durationMs: 3000,
  },
  swimming: {
    props: ['tapis'],
    frames: [
      P({ hip: [50, BACK_Y], t1: 86, t2: 80, head: -6, nl: [-98, -98, -8], fl: [-88, -88, 2], na: [100, 100], fa: [112, 112] }),
      P({ hip: [50, BACK_Y], t1: 86, t2: 80, head: -6, nl: [-88, -88, 2], fl: [-98, -98, -8], na: [112, 112], fa: [100, 100] }),
    ],
    durationMs: 900,
  },
  side_leg_lift: {
    props: ['tapis'],
    front: true,
    frames: [
      P({ hip: [58, 84], t: -90, head: 30, nl: [90, 90, 180], fl: [91, 91, 181], na: [-92, 175], fa: [70, 100] }),
      P({ hip: [58, 84], t: -90, head: 30, nl: [122, 122, 212], fl: [91, 91, 181], na: [-92, 175], fa: [70, 100] }),
    ],
    durationMs: 1800,
  },
  clam: {
    props: ['tapis'],
    front: true,
    frames: [
      P({ hip: [56, 84], t: -90, head: 30, nl: [110, 60, 150], fl: [111, 61, 151], na: [-92, 175], fa: [70, 100] }),
      P({ hip: [56, 84], t: -90, head: 30, nl: [134, 64, 154], fl: [111, 61, 151], na: [-92, 175], fa: [70, 100] }),
    ],
    durationMs: 1800,
  },
  saw: {
    props: ['tapis'],
    frames: [
      P({ hip: [44, BACK_Y], t: 2, nl: [90, 90, 180], fl: [89, 89, 179], na: [90, 90], fa: [-90, -90] }),
      P({ hip: [44, BACK_Y], t1: 40, t2: 58, head: 10, nl: [90, 90, 180], fl: [89, 89, 179], na: [74, 80], fa: [-130, -130] }),
    ],
    durationMs: 3000,
  },
  teaser: {
    props: ['tapis'],
    frames: [
      P({ hip: [58, BACK_Y], t: -90, nl: [92, 92, 180], fl: [91, 91, 179], na: [-90, -90], fa: [-91, -91] }),
      P({ hip: [58, 85], t1: -30, t2: -26, nl: [128, 128, 215], fl: [127, 127, 214], na: [130, 130], fa: [128, 128] }),
    ],
    durationMs: 3600,
  },
  criss_cross: {
    props: ['tapis'],
    frames: [
      P({ hip: [62, BACK_Y], t1: -78, t2: -50, head: 12, nl: [205, 110, 200], fl: [112, 112, 200], na: [-150, 70], fa: [-150, 70] }),
      P({ hip: [62, BACK_Y], t1: -78, t2: -50, head: 12, fl: [205, 110, 200], nl: [112, 112, 200], na: [-150, 70], fa: [-150, 70] }),
    ],
    durationMs: 1800,
  },
  spine_stretch: {
    props: ['tapis'],
    frames: [
      P({ hip: [44, BACK_Y], t: 2, nl: [90, 90, 180], fl: [89, 89, 179], na: [90, 90], fa: [88, 88] }),
      P({ hip: [44, BACK_Y], t1: 30, t2: 62, head: 18, nl: [90, 90, 180], fl: [89, 89, 179], na: [86, 88], fa: [84, 86] }),
    ],
    durationMs: 3600,
  },
};

export const poseOr = (key: string): PoseAnim => POSES[key] ?? POSES.squat;
