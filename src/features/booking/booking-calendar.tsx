import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { monthDays, shiftMonth, weekdayOf } from './booking-utils';

export type DayStatus = 'open' | 'few' | 'none' | 'loading';
const WEEK = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const monthLabel = (month: string) => new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(`${month}-01T12:00:00Z`));
const dayLabel = (date: string) => new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${date}T12:00:00Z`));

/** Month grid; a dot under a day shows whether it still has free times. */
export function BookingCalendar({ month, today, selected, status, disabled, maxMonth, onMonth, onSelect }: { month: string; today: string; selected: string; status: Record<string, DayStatus | undefined>; disabled?: boolean; maxMonth: string; onMonth: (m: string) => void; onSelect: (d: string) => void }) {
  const days = monthDays(month), lead = weekdayOf(days[0] ?? `${month}-01`);
  return <div role="group" aria-label="Fecha" className="rounded-xl border border-border bg-card p-3 sm:p-4">
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
      <Button type="button" variant="ghost" size="icon" aria-label="Mes anterior" disabled={month <= today.slice(0, 7)} onClick={() => onMonth(shiftMonth(month, -1))}><ChevronLeft /></Button>
      <p aria-live="polite" className="text-center font-display text-base first-letter:uppercase">{monthLabel(month)}</p>
      <Button type="button" variant="ghost" size="icon" aria-label="Mes siguiente" disabled={month >= maxMonth} onClick={() => onMonth(shiftMonth(month, 1))}><ChevronRight /></Button>
    </div>
    <div className="mt-3 grid grid-cols-7 text-center text-xs text-muted-foreground" aria-hidden>{WEEK.map(d => <span key={d} className="py-1">{d}</span>)}</div>
    <div className="mt-1 grid grid-cols-7 gap-1">
      {Array.from({ length: lead }, (_, i) => <span key={`lead-${i}`} />)}
      {days.map(date => {
        const state = status[date], past = date < today, active = selected === date, off = !!disabled || past || state === 'none';
        return <button key={date} type="button" disabled={off} aria-pressed={active} aria-label={`${dayLabel(date)}${state === 'none' ? ', sin horarios' : state === 'few' ? ', pocos horarios' : ''}`} onClick={() => onSelect(date)}
          className={`flex h-12 flex-col sm:h-14 items-center justify-center gap-1 rounded-lg border text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-transparent hover:border-primary'} ${off ? 'pointer-events-none text-muted-foreground/50' : ''}`}>
          <span>{Number(date.slice(8))}</span>
          <span aria-hidden className={`size-1.5 rounded-full ${off ? 'bg-transparent' : active ? 'bg-primary-foreground' : state === 'open' ? 'bg-success' : state === 'few' ? 'bg-warning' : state === 'loading' ? 'animate-pulse bg-border' : 'bg-transparent'}`} />
        </button>;
      })}
    </div>
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><span aria-hidden className="size-1.5 rounded-full bg-success" />Con horarios</span><span className="flex items-center gap-1.5"><span aria-hidden className="size-1.5 rounded-full bg-warning" />Pocos horarios</span></p>
  </div>;
}
