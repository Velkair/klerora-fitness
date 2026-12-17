// Dessin SVG de la silhouette et du matériel (utilisé par l'appli et par les tests visuels)
import { GROUND, joints, lerpPose, poseOr, type Pose } from './poses';

type Pt = [number, number];
interface Scene {
  bench?: [number, number, number]; // x, haut, largeur
  wall?: number;
  box?: [number, number, number]; // x, largeur, hauteur
  bar?: [number, number, number]; // x1, x2, y
  chair?: [number, number, number];
  pulley?: [number, number];
}
const SCENES: Record<string, Scene> = {
  wall_sit: { wall: 34 },
  bulgarian: { bench: [10, 70, 30] },
  step_up: { box: [60, 28, 12] },
  hip_thrust: { bench: [8, 75, 32] },
  dips: { bench: [36, 75, 24] },
  bench_press: { bench: [22, 74, 48] },
  db_press: { bench: [22, 74, 48] },
  fly: { bench: [22, 74, 48] },
  pullup: { bar: [40, 84, 9] },
  australian_row: { bar: [20, 44, 39] },
  lat_pulldown: { chair: [44, 70, 26], pulley: [62, 6] },
  stretch_calf: { wall: 104 },
  leg_swing: { wall: 104 },
  ankle_rock: { wall: 100 },
};

export interface FigureColors {
  near: string;
  far: string;
  prop: string;
  ground: string;
  accent: string;
}

function line(a: Pt, b: Pt, color: string, w: number) {
  return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
}
function poly(pts: Pt[], color: string, w: number) {
  return `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export function poseAt(key: string, phase: number): Pose {
  const anim = poseOr(key);
  const f = anim.frames;
  if (f.length === 1) {
    // respiration légère en posture tenue
    const p = f[0];
    const b = Math.sin(phase * Math.PI * 2) * 0.6;
    return { ...p, hip: [p.hip[0], p.hip[1] + b * 0.3], t2: p.t2 + b };
  }
  // aller-retour entre les images clés, avec pause aux extrémités
  const n = f.length;
  const cyc = n === 2 ? 2 : n; // 2 images : A→B→A ; plus : boucle
  const pos = (phase % 1) * cyc;
  const i = Math.floor(pos);
  let t = pos - i;
  t = Math.min(1, Math.max(0, (t - 0.12) / 0.76)); // petite pause
  const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  if (n === 2) return i === 0 ? lerpPose(f[0], f[1], ease) : lerpPose(f[1], f[0], ease);
  return lerpPose(f[i % n], f[(i + 1) % n], ease);
}

export function figureSvg(key: string, phase: number, c: FigureColors, opts: { width?: number; height?: number } = {}): string {
  const anim = poseOr(key);
  const p = poseAt(key, phase);
  const j = joints(p);
  const sc = SCENES[key] ?? {};
  const props = anim.props ?? [];
  const out: string[] = [];
  // Sol
  out.push(line([4, GROUND + 1.5], [116, GROUND + 1.5], c.ground, 1.2));
  if (props.includes('tapis')) out.push(`<rect x="18" y="${GROUND - 0.6}" width="86" height="2.2" rx="1.1" fill="${c.accent}" opacity="0.35"/>`);
  if (sc.wall !== undefined) out.push(`<rect x="${sc.wall}" y="8" width="4" height="${GROUND - 6}" rx="1" fill="${c.prop}" opacity="0.5"/>`);
  if (sc.bench) {
    const [x, y, w] = sc.bench;
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="4" rx="2" fill="${c.prop}"/>`);
    out.push(line([x + 4, y + 4], [x + 4, GROUND], c.prop, 2.4));
    out.push(line([x + w - 4, y + 4], [x + w - 4, GROUND], c.prop, 2.4));
  }
  if (sc.box) {
    const [x, w, h] = sc.box;
    out.push(`<rect x="${x}" y="${GROUND + 1 - h}" width="${w}" height="${h}" rx="2" fill="${c.prop}" opacity="0.8"/>`);
  }
  if (sc.chair) {
    const [x, y, w] = sc.chair;
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="3.5" rx="1.5" fill="${c.prop}"/>`);
    out.push(line([x + w / 2, y + 3], [x + w / 2, GROUND], c.prop, 2.4));
  }
  if (sc.bar) out.push(line([sc.bar[0], sc.bar[2]], [sc.bar[1], sc.bar[2]], c.prop, 2.6));
  if (sc.pulley) {
    const hand: Pt = [(j.nHand[0] + j.fHand[0]) / 2, (j.nHand[1] + j.fHand[1]) / 2];
    out.push(line([sc.pulley[0], sc.pulley[1]], hand, c.prop, 1));
    out.push(line([hand[0] - 9, hand[1]], [hand[0] + 9, hand[1]], c.prop, 2.4));
  }
  if (props.includes('elastique')) {
    if (anim.front) out.push(poly([j.fHand, [(j.fHand[0] + j.nHand[0]) / 2, (j.fHand[1] + j.nHand[1]) / 2 + 2], j.nHand], c.accent, 1.6));
    else out.push(poly([j.nToe, j.nHand], c.accent, 1.4));
  }
  if (props.includes('corde')) {
    const a = j.nHand, b = j.fHand;
    const low = phase % 1 < 0.5;
    const yy = low ? GROUND + 3 : j.headC[1] - 14;
    out.push(`<path d="M${a[0].toFixed(1)},${a[1].toFixed(1)} C${(j.hip[0] + 22).toFixed(1)},${yy} ${(j.hip[0] - 18).toFixed(1)},${yy} ${b[0].toFixed(1)},${b[1].toFixed(1)}" fill="none" stroke="${c.accent}" stroke-width="1.3"/>`);
  }

  const W = 5.2;
  // Membres éloignés (en arrière-plan)
  if (!anim.front) {
    out.push(poly([j.hip, j.fKnee, j.fAnkle, j.fToe], c.far, W));
    out.push(poly([j.shoulder, j.fElbow, j.fHand], c.far, W - 0.6));
  }
  // Tronc et tête
  out.push(poly([j.hip, j.mid, j.shoulder], c.near, W + 1.4));
  out.push(line(j.shoulder, [j.shoulder[0] + (j.headC[0] - j.shoulder[0]) * 0.35, j.shoulder[1] + (j.headC[1] - j.shoulder[1]) * 0.35], c.near, W - 1));
  out.push(`<circle cx="${j.headC[0].toFixed(1)}" cy="${j.headC[1].toFixed(1)}" r="5.6" fill="${c.near}"/>`);
  if (anim.front) {
    out.push(poly([j.hip, j.fKnee, j.fAnkle, j.fToe], c.near, W));
    out.push(poly([j.shoulder, j.fElbow, j.fHand], c.near, W - 0.6));
  }
  // Membres proches
  out.push(poly([j.hip, j.nKnee, j.nAnkle, j.nToe], c.near, W));
  out.push(poly([j.shoulder, j.nElbow, j.nHand], c.near, W - 0.6));

  // Matériel tenu en main
  const hands: Pt[] = [j.nHand, j.fHand];
  if (props.includes('halteres')) {
    for (const h of anim.front ? hands : [j.fHand, j.nHand]) {
      out.push(`<rect x="${(h[0] - 5).toFixed(1)}" y="${(h[1] - 1).toFixed(1)}" width="10" height="2" rx="1" fill="${c.prop}"/>`);
      out.push(`<rect x="${(h[0] - 6.5).toFixed(1)}" y="${(h[1] - 3).toFixed(1)}" width="3" height="6" rx="1" fill="${c.prop}"/>`);
      out.push(`<rect x="${(h[0] + 3.5).toFixed(1)}" y="${(h[1] - 3).toFixed(1)}" width="3" height="6" rx="1" fill="${c.prop}"/>`);
    }
  }
  if (props.includes('barre')) {
    const h: Pt = key === 'squat_barre' ? [j.shoulder[0] - 2, j.shoulder[1] + 1] : j.nHand;
    out.push(`<circle cx="${h[0].toFixed(1)}" cy="${h[1].toFixed(1)}" r="8" fill="none" stroke="${c.prop}" stroke-width="3"/>`);
    out.push(`<circle cx="${h[0].toFixed(1)}" cy="${h[1].toFixed(1)}" r="1.6" fill="${c.prop}"/>`);
  }
  if (props.includes('kettlebell')) {
    const h: Pt = key === 'farmer_walk' ? j.nHand : [(j.nHand[0] + j.fHand[0]) / 2, (j.nHand[1] + j.fHand[1]) / 2];
    const below = key === 'goblet' ? -1 : 1;
    out.push(`<circle cx="${h[0].toFixed(1)}" cy="${(h[1] + 5 * below).toFixed(1)}" r="4.6" fill="${c.prop}"/>`);
    out.push(`<circle cx="${h[0].toFixed(1)}" cy="${(h[1] + 1.2 * below).toFixed(1)}" r="2.2" fill="none" stroke="${c.prop}" stroke-width="1.3"/>`);
  }
  const w = opts.width ?? 120, hgt = opts.height ?? 100;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -12 120 112" width="${w}" height="${hgt}" role="img">${out.join('')}</svg>`;
}
