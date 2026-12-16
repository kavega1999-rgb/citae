import { useState, type ReactNode } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { CalendarDays, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { openMyBooking } from './my-bookings.functions';
import { splitBookings, type MyBooking } from './my-bookings';
import { canClientCancel, cancellationRuleText, formatBookingDate, statusLabel, type CancellationRule } from './booking-utils';
import type { CreatedBooking } from './booking-steps';

const cop = (n: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

export function MyBookings({ businessId, bookings, loading, failed, timezone, rule, onOpen, onBook, recovery }: { businessId: string | undefined; bookings: MyBooking[]; loading: boolean; failed: boolean; timezone: string; rule: CancellationRule | null; onOpen: (v: CreatedBooking) => void; onBook: () => void; recovery?: ReactNode }) {
  const open = useServerFn(openMyBooking), [busy, setBusy] = useState(''), [error, setError] = useState('');
  const { upcoming, past } = splitBookings(bookings);
  const show = async (id: string) => {
    if (!businessId) return;
    setBusy(id); setError('');
    try { onOpen(await open({ data: { businessId, appointmentId: id } })); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos abrir esta cita.'); }
    finally { setBusy(''); }
  };
  const card = (b: MyBooking, live: boolean) => {
    const cancellable = live && canClientCancel(b.status, b.startAt, rule);
    const hint = !live ? '' : b.status === 'pending_payment' ? 'Falta pagar el anticipo y enviar el comprobante.' : b.status === 'pending_verification' ? 'El negocio está revisando tu pago.' : cancellable ? cancellationRuleText(rule) : '';
    const label = !live ? 'Ver detalle' : b.status === 'pending_payment' ? (cancellable ? 'Pagar anticipo o cancelar' : 'Pagar anticipo') : cancellable ? 'Ver o cancelar cita' : 'Ver cita';
    return <li key={b.id} className="rounded-xl border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0"><p className="font-display text-base">{formatBookingDate(b.startAt, timezone)}</p>{b.professionalName && <p className="truncate text-sm text-muted-foreground">Con {b.professionalName}</p>}</div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${b.status === 'confirmed' && live ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>{statusLabel[b.status] ?? b.status}</span>
      </div>
      {b.services.length > 0 && <p className="mt-3 text-sm">{b.services.join(' · ')}</p>}
      <p className="mt-1 text-sm text-muted-foreground">Total {cop(b.total)}</p>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
      <Button variant={live ? 'default' : 'outline'} className="mt-4 h-11 w-full shadow-none" disabled={busy === b.id} onClick={() => show(b.id)}>{busy === b.id ? 'Abriendo…' : label}<ChevronRight /></Button>
    </li>;
  };
  return <section className="mx-auto max-w-xl">
    <h2 className="font-display text-xl">Mis citas</h2>
    <p className="mt-2 text-sm text-muted-foreground">Las citas que reservaste desde este dispositivo.</p>
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    {loading ? <div className="mt-6 space-y-3" role="status" aria-label="Cargando tus citas">{[0, 1].map(i => <Skeleton key={i} className="h-36 w-full rounded-xl" />)}</div>
    : failed ? <p role="alert" className="mt-6 rounded-xl border border-border bg-card p-4 text-sm">No pudimos cargar tus citas. Revisa tu conexión e inténtalo de nuevo.</p>
    : !bookings.length ? <div className="mt-6 flex flex-col items-center rounded-xl border border-border bg-card px-6 py-10 text-center"><CalendarDays size={30} strokeWidth={1} className="mb-4 text-primary" /><p className="font-medium">Aún no tienes citas aquí</p><p className="mt-2 max-w-xs text-sm text-muted-foreground">Cuando reserves desde este dispositivo, tu cita aparecerá en esta lista.</p><Button className="mt-5 h-11 w-full shadow-none sm:w-auto" onClick={onBook}>Reservar una cita</Button></div>
    : <>
      {upcoming.length > 0 && <><h3 className="mt-6 text-sm font-medium text-muted-foreground">Próximas</h3><ul className="mt-3 space-y-3">{upcoming.map(b => card(b, true))}</ul></>}
      {past.length > 0 && <><h3 className="mt-6 text-sm font-medium text-muted-foreground">Anteriores</h3><ul className="mt-3 space-y-3">{past.map(b => card(b, false))}</ul></>}
    </>}
    {recovery}
  </section>;
}
