// Export Calendrier (.ics) : les séances prévues arrivent dans Calendrier iPhone avec une alerte.
// C'est la façon fiable et gratuite d'avoir des notifications, même appli fermée.
export interface IcsEvent { uid: string; date: string; time?: string; durationMin: number; title: string; description: string; alarmMin?: number }

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = (line: string) => {
  const out: string[] = [];
  let l = line;
  while (l.length > 73) { out.push(l.slice(0, 73)); l = ' ' + l.slice(73); }
  out.push(l);
  return out.join('\r\n');
};
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function buildIcs(events: IcsEvent[], calName = 'Klerora - Fitness'): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Klerora//Fitness//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${esc(calName)}`, 'X-WR-TIMEZONE:Europe/Paris'];
  const now = stamp(new Date());
  for (const e of events) {
    const [y, m, d] = e.date.split('-');
    const [hh, mm] = (e.time ?? '18:00').split(':');
    const start = `${y}${m}${d}T${hh}${mm}00`;
    const endDate = new Date(+y, +m - 1, +d, +hh, +mm + e.durationMin);
    const end = `${endDate.getFullYear()}${String(endDate.getMonth() + 1).padStart(2, '0')}${String(endDate.getDate()).padStart(2, '0')}T${String(endDate.getHours()).padStart(2, '0')}${String(endDate.getMinutes()).padStart(2, '0')}00`;
    lines.push('BEGIN:VEVENT', `UID:${e.uid}@fitness.klerora.com`, `DTSTAMP:${now}`, `DTSTART;TZID=Europe/Paris:${start}`, `DTEND;TZID=Europe/Paris:${end}`, fold(`SUMMARY:${esc(e.title)}`), fold(`DESCRIPTION:${esc(e.description)}`));
    if (e.alarmMin !== undefined) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${e.alarmMin}M`, 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function downloadIcs(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
