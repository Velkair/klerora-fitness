// Import d'activités : fichiers Garmin (.FIT), GPX, TCX et export CSV de Garmin Connect.
// Tout est lu sur le téléphone : aucun fichier n'est envoyé à un serveur.
import type { Lap, Session, SessionType } from '../data/types';
import { uid } from './dates';

export interface ImportedActivity extends Omit<Session, 'id' | 'updatedAt' | 'source'> {}

const FIT_EPOCH = Date.UTC(1989, 11, 31, 0, 0, 0) / 1000;

const SPORT: Record<number, SessionType> = { 1: 'course', 2: 'velo', 5: 'natation', 10: 'muscu', 11: 'marche', 17: 'marche', 4: 'muscu' };

/* ---------- FIT (format binaire Garmin) ---------- */
interface FieldDef { num: number; size: number; base: number }
interface Def { global: number; little: boolean; fields: FieldDef[]; devSize: number }

export function parseFit(buf: ArrayBuffer): ImportedActivity[] {
  const dv = new DataView(buf);
  const headerSize = dv.getUint8(0);
  const dataSize = dv.getUint32(4, true);
  const sig = String.fromCharCode(dv.getUint8(8), dv.getUint8(9), dv.getUint8(10), dv.getUint8(11));
  if (sig !== '.FIT') throw new Error('Ce fichier n’est pas un fichier .FIT valide.');
  const end = Math.min(buf.byteLength, headerSize + dataSize);
  let pos = headerSize;
  const defs: Record<number, Def> = {};
  let lastTs = 0;
  const sessions: Record<number, number>[] = [];
  const laps: Record<number, number>[] = [];
  let sport: number | undefined;

  const read = (off: number, size: number, base: number, little: boolean): number | null => {
    const t = base & 0x1f;
    let v: number;
    switch (t) {
      case 0: case 2: case 10: case 13: v = dv.getUint8(off); return v === 0xff && t !== 13 && t !== 10 ? null : v;
      case 1: v = dv.getInt8(off); return v === 0x7f ? null : v;
      case 3: v = dv.getInt16(off, little); return v === 0x7fff ? null : v;
      case 4: case 11: v = dv.getUint16(off, little); return v === 0xffff || (t === 11 && v === 0) ? (t === 11 ? null : null) : v;
      case 5: v = dv.getInt32(off, little); return v === 0x7fffffff ? null : v;
      case 6: case 12: v = dv.getUint32(off, little); return v === 0xffffffff ? null : v;
      case 8: return dv.getFloat32(off, little);
      default: return size === 1 ? dv.getUint8(off) : size === 2 ? dv.getUint16(off, little) : size === 4 ? dv.getUint32(off, little) : null;
    }
  };

  while (pos < end) {
    const h = dv.getUint8(pos++);
    if (h & 0x80) {
      // en-tête à horodatage compressé
      const local = (h >> 5) & 0x03;
      const offset = h & 0x1f;
      lastTs = (lastTs & ~0x1f) + offset + (offset < (lastTs & 0x1f) ? 0x20 : 0);
      const d = defs[local];
      if (!d) break;
      pos += d.fields.reduce((t, f) => t + f.size, 0) + d.devSize;
      continue;
    }
    const local = h & 0x0f;
    if (h & 0x40) {
      // message de définition
      pos++; // réservé
      const little = dv.getUint8(pos++) === 0;
      const global = dv.getUint16(pos, little); pos += 2;
      const n = dv.getUint8(pos++);
      const fields: FieldDef[] = [];
      for (let i = 0; i < n; i++) { fields.push({ num: dv.getUint8(pos), size: dv.getUint8(pos + 1), base: dv.getUint8(pos + 2) }); pos += 3; }
      let devSize = 0;
      if (h & 0x20) { const nd = dv.getUint8(pos++); for (let i = 0; i < nd; i++) { devSize += dv.getUint8(pos + 1); pos += 3; } }
      defs[local] = { global, little, fields, devSize };
      continue;
    }
    const d = defs[local];
    if (!d) throw new Error('Fichier .FIT illisible (définition manquante).');
    const values: Record<number, number> = {};
    for (const f of d.fields) {
      const v = f.size <= 4 ? read(pos, f.size, f.base, d.little) : null;
      if (v !== null) values[f.num] = v;
      pos += f.size;
    }
    pos += d.devSize;
    if (values[253] !== undefined) lastTs = values[253];
    if (d.global === 18) sessions.push(values);
    else if (d.global === 19) laps.push(values);
    else if (d.global === 12 && values[0] !== undefined) sport = values[0];
  }

  const toLap = (l: Record<number, number>): Lap => ({ distanceM: (l[9] ?? 0) / 100, durationSec: (l[8] ?? l[7] ?? 0) / 1000, avgHr: l[15] });
  return sessions.map((s) => {
    const start = s[2] ?? s[253];
    const sp = s[5] ?? sport ?? 0;
    const type = SPORT[sp] ?? 'autre';
    const distanceM = s[9] !== undefined ? s[9] / 100 : undefined;
    return {
      date: new Date((FIT_EPOCH + (start ?? 0)) * 1000).toISOString(),
      type,
      title: type === 'course' ? 'Course importée (Garmin)' : 'Activité importée (Garmin)',
      durationSec: Math.round((s[8] ?? s[7] ?? 0) / 1000),
      distanceM: distanceM && distanceM > 0 ? Math.round(distanceM) : undefined,
      elevationM: s[22],
      avgHr: s[16],
      maxHr: s[17],
      calories: s[11],
      laps: laps.map(toLap).filter((l) => l.distanceM > 0),
    };
  });
}

/* ---------- GPX / TCX ---------- */
const R = 6371000;
function hav(a: [number, number], b: [number, number]) {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

function xmlDoc(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Fichier illisible.');
  return doc;
}
// Recherche par nom local, quel que soit le préfixe d'espace de noms (gpxtpx:hr, ns3:hr…)
const tags = (el: Element | Document, name: string): Element[] => {
  const ns = Array.from(el.getElementsByTagNameNS('*', name));
  if (ns.length) return ns;
  return Array.from(el.getElementsByTagName('*')).filter((e) => (e.localName || e.tagName).split(':').pop() === name);
};
const num = (el: Element | null | undefined) => (el?.textContent ? parseFloat(el.textContent) : undefined);

export function parseGpx(text: string): ImportedActivity[] {
  const doc = xmlDoc(text);
  const pts = tags(doc, 'trkpt');
  if (pts.length < 2) throw new Error('Aucun tracé trouvé dans ce fichier GPX.');
  let dist = 0, elev = 0, hrSum = 0, hrN = 0, maxHr = 0;
  let prev: [number, number] | null = null;
  let prevEle: number | undefined;
  const times: number[] = [];
  for (const p of pts) {
    const ll: [number, number] = [parseFloat(p.getAttribute('lat') ?? '0'), parseFloat(p.getAttribute('lon') ?? '0')];
    if (prev) dist += hav(prev, ll);
    prev = ll;
    const e = num(tags(p, 'ele')[0]);
    if (e !== undefined && prevEle !== undefined && e > prevEle) elev += e - prevEle;
    if (e !== undefined) prevEle = e;
    const t = tags(p, 'time')[0]?.textContent;
    if (t) times.push(Date.parse(t));
    const hr = num(tags(p, 'hr')[0]);
    if (hr) { hrSum += hr; hrN++; maxHr = Math.max(maxHr, hr); }
  }
  const typeTxt = (tags(doc, 'type')[0]?.textContent ?? '').toLowerCase();
  const type: SessionType = /bik|cycl|vélo|velo/.test(typeTxt) ? 'velo' : /walk|hik|marche|rando/.test(typeTxt) ? 'marche' : 'course';
  const name = tags(doc, 'name')[0]?.textContent?.trim();
  return [{
    date: new Date(times[0] ?? Date.now()).toISOString(),
    type,
    title: name || 'Activité importée (GPX)',
    durationSec: times.length > 1 ? Math.round((times[times.length - 1] - times[0]) / 1000) : 0,
    distanceM: Math.round(dist),
    elevationM: Math.round(elev),
    avgHr: hrN ? Math.round(hrSum / hrN) : undefined,
    maxHr: maxHr || undefined,
  }];
}

export function parseTcx(text: string): ImportedActivity[] {
  const doc = xmlDoc(text);
  return tags(doc, 'Activity').map((a) => {
    const sportAttr = (a.getAttribute('Sport') ?? '').toLowerCase();
    const type: SessionType = sportAttr.includes('run') ? 'course' : sportAttr.includes('bik') ? 'velo' : 'autre';
    const lapsEl = tags(a, 'Lap');
    const laps: Lap[] = lapsEl.map((l) => ({
      distanceM: num(tags(l, 'DistanceMeters')[0]) ?? 0,
      durationSec: num(tags(l, 'TotalTimeSeconds')[0]) ?? 0,
      avgHr: num(tags(l, 'AverageHeartRateBpm')[0] ? tags(tags(l, 'AverageHeartRateBpm')[0], 'Value')[0] : undefined),
    }));
    const hrs = lapsEl.map((l) => num(tags(l, 'MaximumHeartRateBpm')[0] ? tags(tags(l, 'MaximumHeartRateBpm')[0], 'Value')[0] : undefined) ?? 0);
    const totalT = laps.reduce((t, l) => t + l.durationSec, 0);
    const totalD = laps.reduce((t, l) => t + l.distanceM, 0);
    const hrW = laps.reduce((t, l) => t + (l.avgHr ?? 0) * l.durationSec, 0);
    const cal = lapsEl.reduce((t, l) => t + (num(tags(l, 'Calories')[0]) ?? 0), 0);
    return {
      date: new Date(tags(a, 'Id')[0]?.textContent ?? lapsEl[0]?.getAttribute('StartTime') ?? Date.now()).toISOString(),
      type,
      title: type === 'course' ? 'Course importée (TCX)' : 'Activité importée (TCX)',
      durationSec: Math.round(totalT),
      distanceM: Math.round(totalD) || undefined,
      avgHr: hrW && totalT ? Math.round(hrW / totalT) : undefined,
      maxHr: Math.max(0, ...hrs) || undefined,
      calories: cal || undefined,
      laps: laps.filter((l) => l.distanceM > 0),
    };
  });
}

/* ---------- CSV « Activités » exporté depuis Garmin Connect (FR ou EN) ---------- */
function splitCsv(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (c === sep && !q) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}
const frNum = (s: string | undefined) => {
  if (!s || s === '--') return undefined;
  const v = parseFloat(s.replace(/\s/g, '').replace(/,(\d{3})(?!\d)/g, '$1').replace(',', '.'));
  return isNaN(v) ? undefined : v;
};
const hms = (s: string | undefined) => {
  if (!s) return 0;
  const p = s.split(':').map((x) => parseFloat(x.replace(',', '.')));
  return Math.round(p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0] || 0);
};

export function parseCsv(text: string): ImportedActivity[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) throw new Error('Fichier CSV vide.');
  const sep = (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const head = splitCsv(lines[0], sep).map((h) => h.toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h === n || h.startsWith(n)));
  const cType = col("type d'activité", 'type d’activité', 'activity type', 'type');
  const cDate = col('date');
  const cTitle = col('titre', 'title');
  const cDist = col('distance');
  const cCal = col('calories');
  const cTime = col('durée', 'temps', 'time', 'duration');
  const cHr = col('fréquence cardiaque moyenne', 'fc moyenne', 'avg hr', 'average heart rate');
  const cMax = col('fréquence cardiaque maximale', 'fc max', 'max hr', 'maximum heart rate');
  const cAsc = col('ascension totale', 'total ascent');
  if (cDate < 0 || cTime < 0) throw new Error('Colonnes « Date » et « Durée » introuvables : exporte la liste « Activités » depuis Garmin Connect.');
  return lines.slice(1).map((l) => {
    const c = splitCsv(l, sep);
    const t = (c[cType] ?? '').toLowerCase();
    const type: SessionType = /course|run|trail|tapis/.test(t) ? 'course' : /vélo|velo|cycl|bik/.test(t) ? 'velo' : /marche|walk|rando|hik/.test(t) ? 'marche' : /muscu|strength|renfo|cardio/.test(t) ? 'muscu' : /nata|swim/.test(t) ? 'natation' : /yoga/.test(t) ? 'yoga' : /pilates/.test(t) ? 'pilates' : /mobil|étire|stretch/.test(t) ? 'mobilite' : 'autre';
    const distRaw = frNum(c[cDist]);
    const distanceM = distRaw === undefined ? undefined : type === 'natation' && distRaw > 50 ? distRaw : distRaw * 1000;
    const d = c[cDate] ?? '';
    const iso = /^\d{4}-\d{2}-\d{2}/.test(d) ? new Date(d.replace(' ', 'T')).toISOString() : new Date(d).toISOString();
    return {
      date: iso,
      type,
      title: c[cTitle] || 'Activité Garmin',
      durationSec: hms(c[cTime]),
      distanceM: distanceM ? Math.round(distanceM) : undefined,
      calories: frNum(c[cCal]),
      avgHr: frNum(c[cHr]),
      maxHr: frNum(c[cMax]),
      elevationM: frNum(c[cAsc]),
    };
  }).filter((a) => a.durationSec > 0 && !isNaN(Date.parse(a.date)));
}

export async function importFile(file: File): Promise<ImportedActivity[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.fit')) return parseFit(await file.arrayBuffer());
  const text = await file.text();
  if (name.endsWith('.gpx')) return parseGpx(text);
  if (name.endsWith('.tcx')) return parseTcx(text);
  if (name.endsWith('.csv')) return parseCsv(text);
  throw new Error('Format non reconnu : utilise un fichier .FIT, .GPX, .TCX ou .CSV.');
}

/** Transforme en séances et écarte les doublons (même début à 2 min près, même type) */
export function toSessions(acts: ImportedActivity[], existing: Session[], fileName: string): { added: Session[]; duplicates: number } {
  const added: Session[] = [];
  let duplicates = 0;
  for (const a of acts) {
    const t = Date.parse(a.date);
    const dup = [...existing, ...added].some((s) => s.type === a.type && Math.abs(Date.parse(s.date) - t) < 120000);
    if (dup) { duplicates++; continue; }
    added.push({ ...a, id: uid(), source: 'import', sourceFile: fileName, updatedAt: new Date().toISOString() });
  }
  return { added, duplicates };
}
