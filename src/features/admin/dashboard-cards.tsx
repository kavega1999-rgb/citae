import { CalendarDays, Wallet, ClipboardCheck, ArrowRight } from 'lucide-react';
import { Link } from '@tanstack/react-router';

export function DashboardCards({ appointments, deposits, pending, today }: { appointments: number; deposits: number; pending: number; today: boolean }) {
  const money = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(deposits);
  return <section aria-label="Tu negocio de un vistazo" className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
    <article className="min-w-0 rounded-2xl border border-primary/20 bg-accent p-4 sm:p-5">
      <CalendarDays aria-hidden="true" className="mb-3 size-5 text-primary" />
      <p className="text-sm font-medium">{today ? 'Citas de hoy' : 'Citas del día'}</p>
      <p className="mt-2 font-display text-3xl font-semibold tabular-nums">{appointments}</p>
      <p className="mt-1 text-xs text-muted-foreground">Sin canceladas ni vencidas</p>
    </article>
    <article className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <Wallet aria-hidden="true" className="mb-3 size-5 text-primary" />
      <p className="text-sm font-medium">Anticipos aprobados</p>
      <p className="mt-2 break-words font-display text-xl font-semibold tabular-nums sm:text-2xl">{money}</p>
      <p className="mt-1 text-xs text-muted-foreground">De las citas de este día</p>
    </article>
    <Link to="/pagos" className={`col-span-2 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-4 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring lg:col-span-1 sm:p-5 ${pending > 0 ? 'border-warning/50 bg-warning/10' : 'border-border bg-card'}`}>
      <div className="min-w-0"><div className="mb-2 flex items-center gap-2"><ClipboardCheck aria-hidden="true" className="size-5 text-primary" /><p className="text-sm font-medium">Por revisar</p></div>
      <p className="font-display text-2xl font-semibold">{pending > 0 ? `${pending} comprobante${pending === 1 ? '' : 's'}` : 'Todo al día'}</p>
      <p className="mt-1 text-xs text-muted-foreground">{pending > 0 ? 'Toca aquí para verificar los anticipos' : 'No tienes comprobantes pendientes'}</p></div>
      <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-primary" />
    </Link>
  </section>;
}