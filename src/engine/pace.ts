// Calculs d'allure, de vitesse et de prédiction de temps.
// Unités internes : secondes, mètres. Allure = secondes par kilomètre.

/** « 1:50:23 », « 50:23 », « 4'58 », « 4:58 », « 1h50 », « 1h50m23 » → secondes */
export function parseDuration(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, '').replace(/[’'′]/g, ':').replace(/["″]/g, '');
  if (!s) return null;
  const h = s.match(/^(\d+)h(\d{1,2})?(?:m(?:in)?)?(\d{1,2})?s?$/);
  if (h) return +h[1] * 3600 + (+(h[2] ?? 0)) * 60 + +(h[3] ?? 0);
  const m = s.match(/^(\d+)(?:min|mn|m)(\d{1,2})?s?$/);
  if (m) return +m[1] * 60 + +(m[2] ?? 0);
  if (/^\d+(\.\d+)?s$/.test(s)) return Math.round(parseFloat(s));
  const parts = s.split(':');
  if (parts.some((p) => p === '' || !/^\d+(\.\d+)?$/.test(p))) {
    return null;
  }
  const n = parts.map(Number);
  if (n.length === 1) return Math.round(n[0] * 60); // nombre seul = minutes
  if (n.length === 2) {
    if (n[1] >= 60) return null;
    return Math.round(n[0] * 60 + n[1]);
  }
  if (n.length === 3) {
    if (n[1] >= 60 || n[2] >= 60) return null;
    return Math.round(n[0] * 3600 + n[1] * 60 + n[2]);
  }
  return null;
}

/** secondes → « 1 h 50 min 23 s » (long) ou « 1:50:23 » */
export function fmtDuration(sec: number, style: 'clock' | 'long' | 'short' = 'clock'): string {
  if (!isFinite(sec)) return '—';
  const t = Math.round(sec);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  if (style === 'long') {
    if (h) return `${h} h ${String(m).padStart(2, '0')} min ${String(s).padStart(2, '0')} s`;
    if (m) return `${m} min ${String(s).padStart(2, '0')} s`;
    return `${s} s`;
  }
  if (style === 'short') {
    if (h) return `${h} h ${String(m).padStart(2, '0')}`;
    if (m) return s ? `${m} min ${String(s).padStart(2, '0')}` : `${m} min`;
    return `${s} s`;
  }
  if (h) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** s/km → « 4:58 /km » */
export function fmtPace(secPerKm: number, unit = true): string {
  if (!isFinite(secPerKm) || secPerKm <= 0) return '—';
  const t = Math.round(secPerKm);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}${unit ? ' /km' : ''}`;
}
export function fmtPaceRange(min: number, max: number): string {
  if (Math.abs(max - min) < 3) return fmtPace(min);
  return `${fmtPace(min, false)} – ${fmtPace(max)}`;
}
export function fmtKm(m: number, dec = 2): string {
  const km = m / 1000;
  return `${km.toLocaleString('fr-FR', { minimumFractionDigits: km >= 100 ? 0 : Math.min(dec, km % 1 === 0 ? 0 : dec), maximumFractionDigits: dec })} km`;
}

export const paceFromTime = (distanceM: number, timeSec: number) => (timeSec / distanceM) * 1000;
export const timeFromPace = (distanceM: number, secPerKm: number) => (secPerKm * distanceM) / 1000;
export const distanceFromPace = (timeSec: number, secPerKm: number) => (timeSec / secPerKm) * 1000;
export const speedFromPace = (secPerKm: number) => 3600 / secPerKm; // km/h
export const paceFromSpeed = (kmh: number) => 3600 / kmh; // s/km

/** Formule de Riegel : T2 = T1 × (D2/D1)^1.06 */
export function riegel(d1: number, t1: number, d2: number, exp = 1.06): number {
  return t1 * Math.pow(d2 / d1, exp);
}

/* ---------- VDOT (Jack Daniels & Jimmy Gilbert) ---------- */
const vo2 = (v: number) => -4.6 + 0.182258 * v + 0.000104 * v * v; // v en m/min
const pctMax = (tMin: number) => 0.8 + 0.1894393 * Math.exp(-0.012778 * tMin) + 0.2989558 * Math.exp(-0.1932605 * tMin);

export function vdot(distanceM: number, timeSec: number): number {
  const t = timeSec / 60;
  return vo2(distanceM / t) / pctMax(t);
}
/** Vitesse (m/min) correspondant à une fraction de la VDOT */
function velocityAt(fraction: number, v: number): number {
  const target = fraction * v;
  const a = 0.000104, b = 0.182258, c = -4.6 - target;
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}
const paceAt = (fraction: number, v: number) => 60000 / velocityAt(fraction, v); // s/km

/** Temps de course prédit pour une VDOT donnée (résolution par dichotomie) */
export function predictTime(v: number, distanceM: number): number {
  let lo = distanceM / 1000 * 120, hi = distanceM / 1000 * 1200; // entre 2:00 et 20:00 /km
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (vdot(distanceM, mid) > v) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export interface TrainingPaces {
  vdot: number;
  recuperation: { min: number; max: number };
  ef: { min: number; max: number };
  marathon: { min: number; max: number };
  semi: { min: number; max: number };
  seuil: { min: number; max: number };
  intervalle: { min: number; max: number };
  repetition: { min: number; max: number };
}

/** Allures d'entraînement à partir de la VDOT (s/km, min = le plus rapide) */
export function trainingPaces(v: number): TrainingPaces {
  const mp = predictTime(v, 42195) / 42.195;
  const hp = predictTime(v, 21097.5) / 21.0975;
  const t = paceAt(0.88, v);
  const i = paceAt(0.98, v);
  const r = i - 15; // ≈ 6 s plus vite au 400 m que l'allure intervalle
  return {
    vdot: v,
    recuperation: { min: paceAt(0.62, v), max: paceAt(0.57, v) },
    ef: { min: paceAt(0.74, v), max: paceAt(0.64, v) },
    marathon: { min: mp - 3, max: mp + 3 },
    semi: { min: hp - 3, max: hp + 3 },
    seuil: { min: t - 4, max: t + 4 },
    intervalle: { min: i - 3, max: i + 3 },
    repetition: { min: r - 3, max: r + 3 },
  };
}

/** Temps de passage tous les `stepM` mètres à allure constante (ou négative split) */
export function splits(distanceM: number, totalSec: number, stepM = 1000, negativeSplitPct = 0): { distM: number; timeSec: number; paceSec: number }[] {
  const out: { distM: number; timeSec: number; paceSec: number }[] = [];
  const avg = totalSec / distanceM; // s/m
  // allure qui varie linéairement : +x% au départ, −x% à l'arrivée, même temps total
  const k = negativeSplitPct / 100;
  const paceAtPos = (pos: number) => avg * (1 + k - (2 * k * pos) / distanceM);
  const timeTo = (d: number) => avg * (1 + k) * d - (avg * k * d * d) / distanceM; // intégrale
  let prev = 0;
  for (let d = stepM; d < distanceM + 0.01; d += stepM) {
    const t = timeTo(Math.min(d, distanceM));
    out.push({ distM: d, timeSec: t, paceSec: ((t - prev) / stepM) * 1000 });
    prev = t;
  }
  if (out.length === 0 || out[out.length - 1].distM < distanceM - 0.01) {
    const t = timeTo(distanceM);
    const last = out.length ? out[out.length - 1] : { distM: 0, timeSec: 0 };
    out.push({ distM: distanceM, timeSec: t, paceSec: ((t - last.timeSec) / (distanceM - last.distM)) * 1000 });
  }
  void paceAtPos;
  return out;
}

/** Durée à une allure en une chaîne courte « 25 min » */
export function minutesFor(distanceKm: number, paceSec: number) {
  return Math.round((distanceKm * paceSec) / 60);
}
