import { useState } from 'react';
import { CalendarClock, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { DEFAULT_INTERVAL, intervalChoices, intervalLabel, WEEK_DAYS, WEEK_TEMPLATES, applyTemplate, copyToOpenDays, emptyWeek, hoursToWeek, isEditableAsIs, weekToHours, type Week, type WeekRow } from './scheduling-utils';

const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Whole-week schedule in one screen: templates, per-day switches, copy to other days and a shared break. */
export function WeekEditor({ label = 'Configurar semana', title, rows, interval, emptyError, onSave }: { label?: string; title: string; rows: WeekRow[]; interval?: number | null | undefined; emptyError?: string; onSave: (rows: WeekRow[], interval: number) => Promise<boolean> }) {
  const simplified = !isEditableAsIs(rows);
  const [open, setOpen] = useState(false), [week, setWeek] = useState<Week>(emptyWeek), [busy, setBusy] = useState(false), [error, setError] = useState(''), [every, setEvery] = useState(interval ?? DEFAULT_INTERVAL);
  const setDay = (index: number, patch: Partial<Week['days'][number]>) => setWeek(w => ({ ...w, days: w.days.map((d, i) => i === index ? { ...d, ...patch } : d) }));
  return <>
    <Button type="button" variant="outline" onClick={() => { setWeek(hoursToWeek(rows)); setEvery(interval ?? DEFAULT_INTERVAL); setError(''); setOpen(true); }}><CalendarClock />{label}</Button>
    <Dialog open={open} onOpenChange={o => { if (!busy) setOpen(o); }}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogTitle>{title}</DialogTitle><DialogDescription>Elige una plantilla o ajusta cada día. Al guardar se reemplaza el horario semanal actual.</DialogDescription>
      <form className="space-y-5" onSubmit={async e => {
        e.preventDefault(); setError('');
        let next: WeekRow[];
        try { next = weekToHours(week); } catch (err) { setError(err instanceof Error ? err.message : 'Revisa el horario.'); return; }
        if (!next.length && emptyError) { setError(emptyError); return; }
        if (simplified && !window.confirm('Tu horario actual tiene rangos distintos por día. Al guardar se reemplazará por lo que ves aquí. ¿Continuar?')) return;
        setBusy(true);
        try { if (await onSave(next, every)) setOpen(false); } finally { setBusy(false); }
      }}>
        <div><p className="text-sm font-medium">Plantillas</p><div className="mt-2 grid gap-2 sm:grid-cols-3">{WEEK_TEMPLATES.map(t => <Button key={t.name} type="button" variant="outline" className="h-auto flex-col items-start gap-0 whitespace-normal py-2 text-left" onClick={() => setWeek(w => applyTemplate(w, t))}><span>{t.name}</span><span className="text-xs font-normal text-muted-foreground">{t.hint}</span></Button>)}</div></div>
        <ul className="divide-y divide-border rounded-xl border border-border">{ORDER.map(i => { const day = week.days[i], name = WEEK_DAYS[i] ?? ''; if (!day) return null; return <li key={i} className="p-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><label className="flex min-h-11 items-center gap-3 text-sm font-medium"><Switch checked={day.open} onCheckedChange={v => setDay(i, { open: v })} aria-label={`Abrir ${name}`} />{name}{!day.open && <span className="font-normal text-muted-foreground">Cerrado</span>}</label>
            {day.open && <Button type="button" variant="ghost" size="sm" aria-label={`Copiar el horario del ${name} a los demás días abiertos`} onClick={() => setWeek(w => copyToOpenDays(w, i))}><Copy />Copiar a todos</Button>}</div>
          {day.open && <div className="mt-2 grid grid-cols-2 gap-2"><Input type="time" required aria-label={`${name}: apertura`} value={day.opens_at} onChange={e => setDay(i, { opens_at: e.target.value })} /><Input type="time" required aria-label={`${name}: cierre`} value={day.closes_at} onChange={e => setDay(i, { closes_at: e.target.value })} /></div>}
        </li>; })}</ul>
        <div className="rounded-xl border border-border p-3"><label className="flex min-h-11 items-center gap-3 text-sm font-medium"><Switch checked={week.pause.on} onCheckedChange={v => setWeek(w => ({ ...w, pause: { ...w.pause, on: v } }))} aria-label="Descanso diario" />Descanso diario (almuerzo)</label>
          {week.pause.on && <div className="mt-2 grid grid-cols-2 gap-2"><Input type="time" required aria-label="Inicio del descanso" value={week.pause.from} onChange={e => setWeek(w => ({ ...w, pause: { ...w.pause, from: e.target.value } }))} /><Input type="time" required aria-label="Fin del descanso" value={week.pause.to} onChange={e => setWeek(w => ({ ...w, pause: { ...w.pause, to: e.target.value } }))} /></div>}</div>
        <label className="block rounded-xl border border-border p-3 text-sm font-medium">Turnos cada
          <select aria-label="Intervalo entre turnos" value={every} onChange={e => setEvery(Number(e.target.value))} className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 font-normal">{intervalChoices(interval).map(m => <option key={m} value={m}>{intervalLabel(m)}</option>)}</select>
          <span className="mt-1.5 block text-xs font-normal text-muted-foreground">Cada cuánto empieza un turno, según lo que dura cada atención. Con 30 minutos tus clientes ven 9:00, 9:30, 10:00…</span>
        </label>
        {simplified && <p role="status" className="rounded-xl border border-warning p-3 text-sm">Tu horario actual tiene rangos distintos por día y aquí se muestra simplificado. Revisa cada día antes de guardar.</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Guardando…' : 'Guardar horario'}</Button>
      </form>
    </DialogContent></Dialog>
  </>;
}
