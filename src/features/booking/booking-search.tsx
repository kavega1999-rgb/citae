import { useState, type ReactNode } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { searchBookings } from './my-bookings.functions';
import { phoneDigits, splitBookings, type MyBooking } from './my-bookings';
import { formatBookingDate, statusLabel } from './booking-utils';

const cop = (n: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);

/** Read-only: a client on another phone checks their appointments by WhatsApp number. Changes stay on the device that booked. */
export function BookingSearch({ businessId, timezone, contact }: { businessId: string | undefined; timezone: string; contact?: ReactNode }) {
  const search = useServerFn(searchBookings);
  const [phone, setPhone] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [found, setFound] = useState<MyBooking[] | null>(null);
  const valid = phoneDigits(phone).length >= 10;
  const submit = async () => {
    if (!businessId || !valid) return;
    setBusy(true); setError(''); setFound(null);
    try {
      const result = await search({ data: { businessId, phone } });
      if (result.locked) setError('Hiciste muchas búsquedas seguidas. Espera unos minutos e inténtalo de nuevo.');
      else setFound(result.bookings);
    } catch { setError('No pudimos buscar tus citas. Revisa el número e inténtalo de nuevo.'); }
    finally { setBusy(false); }
  };
  const { upcoming, past } = splitBookings(found ?? []);
  const card = (b: MyBooking, live: boolean) => <li key={b.id} className="rounded-xl border border-border bg-card p-4">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
      <div className="min-w-0"><p className="font-display text-base">{formatBookingDate(b.startAt, timezone)}</p>{b.professionalName && <p className="truncate text-sm text-muted-foreground">Con {b.professionalName}</p>}</div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${b.status === 'confirmed' && live ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>{statusLabel[b.status] ?? b.status}</span>
    </div>
    {b.services.length > 0 && <p className="mt-3 text-sm">{b.services.join(' · ')}</p>}
    <p className="mt-1 text-sm text-muted-foreground">Total {cop(b.total)}</p>
  </li>;
  return <section className="mx-auto max-w-xl">
    <h2 className="font-display text-xl">Buscar mis citas</h2>
    <p className="mt-2 text-sm text-muted-foreground">Escribe el número de WhatsApp con el que reservaste para ver tus citas desde cualquier celular.</p>
    <form className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" onSubmit={e => { e.preventDefault(); void submit(); }}>
      <label className="block text-sm font-medium">Número de WhatsApp<Input className="mt-2" type="tel" inputMode="tel" autoComplete="tel" placeholder="300 000 0000" value={phone} onChange={e => setPhone(e.target.value)} /></label>
      <Button type="submit" className="h-11 w-full shadow-none sm:w-auto" disabled={busy || !valid || !businessId}><Search />{busy ? 'Buscando…' : 'Buscar'}</Button>
    </form>
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    {found && (found.length === 0
      ? <p role="status" className="mt-6 rounded-xl border border-border bg-card p-4 text-sm">No encontramos citas con ese número en este negocio. Revisa que sea el mismo con el que reservaste.</p>
      : <div role="status">
        {upcoming.length > 0 && <><h3 className="mt-6 text-sm font-medium text-muted-foreground">Próximas</h3><ul className="mt-3 space-y-3">{upcoming.map(b => card(b, true))}</ul></>}
        {past.length > 0 && <><h3 className="mt-6 text-sm font-medium text-muted-foreground">Anteriores</h3><ul className="mt-3 space-y-3">{past.map(b => card(b, false))}</ul></>}
        <p className="mt-5 rounded-xl bg-accent px-4 py-3 text-sm">Aquí solo puedes consultar. Para cancelar o pagar el anticipo, abre este enlace en el celular donde reservaste o escríbele al negocio.</p>
        {contact}
      </div>)}
  </section>;
}
