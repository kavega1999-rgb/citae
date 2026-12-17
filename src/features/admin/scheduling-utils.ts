import { fromZonedTime, formatInTimeZone } from 'date-fns-tz';

export function zonedInput(value: string, timezone: string) {
  return formatInTimeZone(new Date(value), timezone, "yyyy-MM-dd'T'HH:mm");
}
export function schedulingInstant(value: string, timezone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error('Indica una fecha y hora válidas.');
  const date = fromZonedTime(value, timezone);
  if (Number.isNaN(date.getTime()) || zonedInput(date.toISOString(), timezone) !== value) throw new Error('Esta hora no existe en la zona horaria del negocio.');
  return date.toISOString();
}
export function closureRange(start: string, end: string, wholeDays: boolean, timezone: string) {
  const first = wholeDays ? `${start}T00:00` : start;
  let last = end;
  if (wholeDays) {
    const day = new Date(`${end}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + 1);
    last = `${day.toISOString().slice(0, 10)}T00:00`;
  }
  const start_at = schedulingInstant(first, timezone), end_at = schedulingInstant(last, timezone);
  if (Date.parse(end_at) <= Date.parse(start_at)) throw new Error('El final debe ser posterior al inicio.');
  return { start_at, end_at };
}
type Hours = { weekday: number; opens_at: string; closes_at: string };
export function businessSchedule(professionals: { id: string; is_active: boolean }[], professionalHours: (Hours & { professional_id: string })[], fallback: (Hours & { is_active: boolean })[]) {
  const active = professionals.filter(p => p.is_active);
  const ranges: Hours[] = active.length ? active.flatMap<Hours>(p => {
    const own = professionalHours.filter(h => h.professional_id === p.id);
    return own.length ? own : fallback.filter(h => h.is_active);
  }) : fallback.filter(h => h.is_active);
  return Array.from({ length: 7 }, (_, weekday) => {
    const sorted = ranges.filter(h => h.weekday === weekday).map(h => ({ opens_at: h.opens_at.slice(0, 5), closes_at: h.closes_at.slice(0, 5) })).sort((a,b) => a.opens_at.localeCompare(b.opens_at));
    const merged: { opens_at: string; closes_at: string }[] = [];
    for (const range of sorted) {
      const previous = merged.at(-1);
      if (previous && range.opens_at <= previous.closes_at) previous.closes_at = previous.closes_at > range.closes_at ? previous.closes_at : range.closes_at;
      else merged.push({ ...range });
    }
    return { weekday, ranges: merged };
  });
}
export type WeekRow = { weekday: number; opens_at: string; closes_at: string };
export type Week = { days: { open: boolean; opens_at: string; closes_at: string }[]; pause: { on: boolean; from: string; to: string } };
export const WEEK_DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
/** One-tap weekly schedules; the owner can still adjust any day afterwards. */
export const WEEK_TEMPLATES = [
  { name: 'Lunes a viernes', hint: '8:00 a 18:00', days: [1, 2, 3, 4, 5], opens_at: '08:00', closes_at: '18:00' },
  { name: 'Lunes a sábado', hint: '9:00 a 19:00', days: [1, 2, 3, 4, 5, 6], opens_at: '09:00', closes_at: '19:00' },
  { name: 'Todos los días', hint: '9:00 a 18:00', days: [0, 1, 2, 3, 4, 5, 6], opens_at: '09:00', closes_at: '18:00' },
] as const;
/** How often a turn starts, in minutes: the owner picks it to match how long each attention lasts. */
export const INTERVAL_OPTIONS = [15, 20, 30, 45, 60, 90, 120] as const;
export const DEFAULT_INTERVAL = 30;
/** The quick choices plus the saved value when it is a different one. */
export function intervalChoices(current?: number | null) {
  return [...new Set<number>([...INTERVAL_OPTIONS, ...(current && current > 0 ? [current] : [])])].sort((a, b) => a - b);
}
export function intervalLabel(minutes: number) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return !h ? `${m} minutos` : m ? `${h} h ${m} min` : h === 1 ? '1 hora' : `${h} horas`;
}
const hhmm = (v: string) => v.slice(0, 5);
export function emptyWeek(): Week {
  return { days: Array.from({ length: 7 }, () => ({ open: false, opens_at: '09:00', closes_at: '18:00' })), pause: { on: false, from: '12:00', to: '13:00' } };
}
export function applyTemplate(week: Week, template: { days: readonly number[]; opens_at: string; closes_at: string }): Week {
  return { ...week, days: week.days.map((_, i) => ({ open: template.days.includes(i), opens_at: template.opens_at, closes_at: template.closes_at })) };
}
/** Copies one day's hours to every other open day. */
export function copyToOpenDays(week: Week, from: number): Week {
  const source = week.days[from];
  if (!source) return week;
  return { ...week, days: week.days.map(d => d.open ? { ...d, opens_at: source.opens_at, closes_at: source.closes_at } : d) };
}
/** Saved ranges as an editable week; two ranges in a day are read as a shared break. */
export function hoursToWeek(rows: WeekRow[]): Week {
  const week = emptyWeek();
  for (let weekday = 0; weekday < 7; weekday++) {
    const own = rows.filter(r => r.weekday === weekday).map(r => ({ opens_at: hhmm(r.opens_at), closes_at: hhmm(r.closes_at) })).sort((a, b) => a.opens_at.localeCompare(b.opens_at));
    const first = own[0], last = own.at(-1);
    if (!first || !last) continue;
    week.days[weekday] = { open: true, opens_at: first.opens_at, closes_at: own.reduce((max, r) => r.closes_at > max ? r.closes_at : max, first.closes_at) };
    if (own.length === 2 && !week.pause.on && first.closes_at < last.opens_at) week.pause = { on: true, from: first.closes_at, to: last.opens_at };
  }
  return week;
}
/** The ranges to save: closed days are left out and the break splits each day it falls inside. */
export function weekToHours(week: Week): WeekRow[] {
  const { pause } = week;
  if (pause.on && (!pause.from || !pause.to || pause.to <= pause.from)) throw new Error('El descanso debe terminar después de empezar.');
  return week.days.flatMap((d, weekday): WeekRow[] => {
    if (!d.open) return [];
    if (!d.opens_at || !d.closes_at || d.closes_at <= d.opens_at) throw new Error(`${WEEK_DAYS[weekday]}: el cierre debe ser posterior a la apertura.`);
    if (!pause.on || pause.to <= d.opens_at || pause.from >= d.closes_at) return [{ weekday, opens_at: d.opens_at, closes_at: d.closes_at }];
    const parts: WeekRow[] = [];
    if (pause.from > d.opens_at) parts.push({ weekday, opens_at: d.opens_at, closes_at: pause.from });
    if (pause.to < d.closes_at) parts.push({ weekday, opens_at: pause.to, closes_at: d.closes_at });
    if (!parts.length) throw new Error(`${WEEK_DAYS[weekday]}: el descanso cubre todo el horario. Cierra ese día o ajusta el descanso.`);
    return parts;
  });
}
/** False when the saved week cannot be shown in the editor as it is (different breaks per day, three ranges…). */
export function isEditableAsIs(rows: WeekRow[]) {
  const key = (r: WeekRow) => `${r.weekday}|${hhmm(r.opens_at)}|${hhmm(r.closes_at)}`;
  try { const back = weekToHours(hoursToWeek(rows)).map(key).sort(), saved = [...new Set(rows.map(key))].sort(); return back.length === saved.length && back.every((k, i) => k === saved[i]); } catch { return false; }
}
/** Rows to add and remove so the saved week matches; unchanged rows are kept as they are. */
export function diffWeek<T extends WeekRow & { id: string }>(existing: T[], next: WeekRow[]) {
  const key = (r: WeekRow) => `${r.weekday}|${hhmm(r.opens_at)}|${hhmm(r.closes_at)}`;
  const wanted = new Map(next.map(r => [key(r), r])), have = new Set(existing.map(key));
  return { add: [...wanted.entries()].filter(([k]) => !have.has(k)).map(([, r]) => r), keep: existing.filter(r => wanted.has(key(r))).map(r => r.id), remove: existing.filter(r => !wanted.has(key(r))).map(r => r.id) };
}
