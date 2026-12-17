// Outils de dates (semaine du lundi au dimanche, format français)
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function toDay(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d.length === 10 ? d + 'T12:00:00' : d) : d;
  const y = x.getFullYear();
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const day = String(x.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export const today = () => toDay(new Date());
export function parseDay(s: string): Date {
  return new Date(s.slice(0, 10) + 'T12:00:00');
}
export function addDays(s: string, n: number): string {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return toDay(d);
}
/** 0 = lundi … 6 = dimanche */
export function weekday(s: string): number {
  return (parseDay(s).getDay() + 6) % 7;
}
export function mondayOf(s: string): string {
  return addDays(s, -weekday(s));
}
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000);
}
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MONTHS_S = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const DAYS_S = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
export const DAYS_1 = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
export function fmtDate(s: string, opts: { weekday?: boolean; year?: boolean; short?: boolean } = {}): string {
  const d = parseDay(s);
  const parts: string[] = [];
  if (opts.weekday) parts.push(DAYS[weekday(s)]);
  parts.push(String(d.getDate()));
  parts.push(opts.short ? MONTHS_S[d.getMonth()] : MONTHS[d.getMonth()]);
  if (opts.year) parts.push(String(d.getFullYear()));
  return parts.join(' ');
}
export function monthName(m: number, short = false) {
  return short ? MONTHS_S[m] : MONTHS[m];
}
export function relDay(s: string): string {
  const n = daysBetween(today(), s.slice(0, 10));
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return 'Demain';
  if (n === -1) return 'Hier';
  if (n > 1 && n < 7) return DAYS[weekday(s)].replace(/^./, (c) => c.toUpperCase());
  return fmtDate(s, { short: true });
}
export function fmtTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}h${String(d.getMinutes()).padStart(2, '0')}`;
}
export function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Bonne nuit';
  if (h < 12) return 'Bonjour';
  if (h < 18) return 'Bon après-midi';
  return 'Bonsoir';
}
