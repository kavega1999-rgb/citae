import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { ArrowLeft, ExternalLink, Lock, LockOpen, MessageCircle, NotebookPen, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Wordmark } from '@/components/citae-shell';
import { SignOutButton } from '@/components/sign-out-button';
import { supabase } from '@/integrations/supabase/client';
import { whatsappPhone } from '@/features/admin/whatsapp-confirmation';
import { PAID_DAYS, PLATFORM_FILTERS, TRIAL_DAYS, accessLabel, accessState, daysLeft, matchesFilter, ownerMessage, type PlatformFilter } from './access';
import { AccountActions } from './account-actions';
import { loadPlatform, setSupportWhatsapp, updateBusinessAccess } from './platform.functions';

const errorText = (e: unknown) => e instanceof Error ? e.message : 'No se pudo completar la operación.';
const day = (v: string | null) => v ? new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(v)) : '—';
const paidLabel = (d: number) => d === 365 ? '1 año' : d % 30 === 0 ? `${d / 30} ${d === 30 ? 'mes' : 'meses'}` : `${d} días`;

/** The platform owner's control panel: every account and business, with their trial, payment and block state. */
export function PlatformAdmin() {
  const qc = useQueryClient();
  const session = useQuery({ queryKey: ['admin-session'], queryFn: async () => { const { data, error } = await supabase.auth.getUser(); return error ? null : data.user; }, retry: false });
  const load = useServerFn(loadPlatform), update = useServerFn(updateBusinessAccess), saveSupport = useServerFn(setSupportWhatsapp);
  const platform = useQuery({ queryKey: ['platform', session.data?.id], queryFn: () => load(), enabled: !!session.data, retry: false });
  const [filter, setFilter] = useState<PlatformFilter>('all'), [search, setSearch] = useState(''), [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try { await action(); toast.success(done); await Promise.all([qc.invalidateQueries({ queryKey: ['platform'] }), qc.invalidateQueries({ queryKey: ['my-access'] })]); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  }
  const shell = (body: React.ReactNode) => <div className="min-h-screen bg-background font-sans">
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm"><div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3"><Link to="/" aria-label="Agendo, inicio"><Wordmark small /></Link><div className="flex shrink-0 items-center gap-1"><Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft />Mi negocio</Link></Button>{session.data && <SignOutButton variant="ghost" iconOnly />}</div></div></header>
    <main className="mx-auto max-w-5xl px-5 pb-16 pt-6">{body}</main>
  </div>;
  if (session.isLoading) return shell(<p role="status">Comprobando acceso…</p>);
  if (!session.data) return shell(<section className="py-8"><h1 className="font-display text-2xl">Panel de control</h1><p className="mt-2 text-sm text-muted-foreground">Inicia sesión con tu cuenta para continuar.</p><Button asChild className="mt-5"><Link to="/">Iniciar sesión</Link></Button></section>);
  if (platform.isLoading) return shell(<p role="status">Cargando el panel de control…</p>);
  if (platform.isError || !platform.data) return shell(<section role="alert" className="py-8"><h1 className="font-display text-2xl">Página no disponible</h1><p className="mt-2 text-sm text-muted-foreground">{errorText(platform.error)}</p><Button asChild variant="outline" className="mt-5"><Link to="/">Volver a mi negocio</Link></Button></section>);

  const { businesses, accounts, support_whatsapp } = platform.data, now = new Date();
  const count = (f: PlatformFilter) => businesses.filter(b => matchesFilter(b, f, now)).length;
  const needle = search.trim().toLowerCase();
  const shown = businesses.filter(b => matchesFilter(b, filter, now) && (!needle || [b.name, b.slug, b.owner_email, b.owner_name, b.contact_whatsapp].some(v => v?.toLowerCase().includes(needle))));
  const stats: [string, number][] = [['Negocios', businesses.length], ['En prueba', count('trial')], ['Pagados', count('paid')], ['Por vencer', count('soon')], ['Vencidos o bloqueados', count('expired') + count('blocked')], ['Cuentas', accounts.length], ['Citas (30 días)', businesses.reduce((s, b) => s + Number(b.appointments_month), 0)]];
  return shell(<>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><h1 className="font-display text-2xl leading-tight sm:text-3xl">Panel de control</h1><p className="mt-1 text-sm text-muted-foreground">Cuentas, negocios y acceso a Agendo.</p></div><Button variant="ghost" size="icon" aria-label="Actualizar" title="Actualizar" onClick={() => platform.refetch()}><RefreshCw /></Button></div>
    <section aria-label="Resumen" className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{stats.map(([label, value]) => <article key={label} className="min-w-0 rounded-xl border border-border bg-card p-4"><p className="truncate text-xs uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 font-display text-2xl">{value}</p></article>)}</section>

    <form className="mt-6 rounded-xl border border-border bg-card p-4" onSubmit={e => { e.preventDefault(); const value = String(new FormData(e.currentTarget).get('whatsapp') ?? ''); void run(() => saveSupport({ data: { whatsapp: value } }), 'WhatsApp de soporte guardado'); }}>
      <label className="block text-sm font-medium" htmlFor="support-whatsapp">WhatsApp de soporte</label>
      <p className="mt-1 text-xs text-muted-foreground">Los dueños te escriben a este número desde su panel.</p>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2"><Input id="support-whatsapp" name="whatsapp" type="tel" inputMode="tel" required minLength={7} maxLength={30} pattern="[+0-9 ().\-]+" key={support_whatsapp ?? ''} defaultValue={support_whatsapp ?? ''} /><Button type="submit" variant="outline" disabled={busy}>Guardar</Button></div>
    </form>

    <h2 className="mt-8 font-display text-xl">Negocios</h2>
    <div role="group" aria-label="Filtrar negocios" className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">{PLATFORM_FILTERS.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-medium ${filter === id ? 'border-primary bg-accent text-primary' : 'border-border bg-card text-muted-foreground'}`}>{label}<span className="text-xs">{count(id)}</span></button>)}</div>
    <Input className="mt-3" type="search" aria-label="Buscar negocio" placeholder="Buscar por negocio, correo o teléfono" value={search} onChange={e => setSearch(e.target.value)} />
    {!shown.length && <p className="py-8 text-sm text-muted-foreground">Ningún negocio coincide con esta selección.</p>}
    <ul className="mt-4 space-y-3">{shown.map(b => {
      const state = accessState(b, now), left = daysLeft(b.expires_at, now), phone = b.contact_whatsapp ? whatsappPhone(b.contact_whatsapp) : null;
      const act = (data: Parameters<typeof update>[0]['data'], done: string) => run(() => update({ data }), done);
      return <li key={b.business_id} className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><h3 className="truncate font-display text-lg">{b.name}</h3><p className="truncate text-sm text-muted-foreground">{b.owner_email ?? 'Sin dueño'}{b.owner_name ? ` · ${b.owner_name}` : ''}</p></div><span className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium ${state === 'active' ? 'border-border bg-accent text-primary' : 'border-destructive text-destructive'}`}>{accessLabel(b, now)}</span></div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div className="min-w-0"><dt className="text-xs text-muted-foreground">Vence</dt><dd className="mt-0.5 font-medium">{b.expires_at ? `${day(b.expires_at)}${state === 'active' && left !== null ? ` · ${left} día${left === 1 ? '' : 's'}` : ''}` : 'Sin vencimiento'}</dd></div>
          <div className="min-w-0"><dt className="text-xs text-muted-foreground">Creado</dt><dd className="mt-0.5 font-medium">{day(b.created_at)}</dd></div>
          <div className="min-w-0"><dt className="text-xs text-muted-foreground">Citas</dt><dd className="mt-0.5 font-medium">{Number(b.appointments_total)} · {Number(b.appointments_month)} en 30 días</dd></div>
          <div className="min-w-0"><dt className="text-xs text-muted-foreground">Tipo</dt><dd className="mt-0.5 truncate font-medium">{b.agenda_mode === 'solo' ? 'Independiente' : 'Con equipo'} · {b.activity}</dd></div>
        </dl>
        {b.notes && <p className="mt-3 rounded-md bg-muted p-3 text-sm">{b.notes}</p>}
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <div role="group" aria-label={`Dar prueba a ${b.name}`}><p className="text-xs font-medium text-muted-foreground">Dar prueba desde hoy</p><div className="mt-2 grid grid-cols-3 gap-2">{TRIAL_DAYS.map(d => <Button key={d} variant="outline" disabled={busy} onClick={() => act({ business_id: b.business_id, action: 'trial', days: d }, `Prueba de ${d} días para ${b.name}`)}>{d} días</Button>)}</div></div>
          <div role="group" aria-label={`Registrar pago de ${b.name}`}><p className="text-xs font-medium text-muted-foreground">Pagó: sumar tiempo de uso</p><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">{PAID_DAYS.map(d => <Button key={d} disabled={busy} onClick={() => act({ business_id: b.business_id, action: 'paid', days: d }, `Pago registrado: ${paidLabel(d)} para ${b.name}`)}>{paidLabel(d)}</Button>)}</div></div>
          <div className="action-row">
            {b.blocked ? <Button variant="outline" disabled={busy} onClick={() => act({ business_id: b.business_id, action: 'unblock' }, `${b.name} reactivado`)}><LockOpen />Reactivar</Button> : <Button variant="outline" disabled={busy} onClick={() => { if (window.confirm(`¿Bloquear ${b.name}? Su dueño no podrá usar el panel y sus clientes no podrán reservar.`)) void act({ business_id: b.business_id, action: 'block' }, `${b.name} bloqueado`); }}><Lock />Bloquear</Button>}
            <Button variant="outline" disabled={busy} onClick={() => { if (window.confirm(`¿Dejar ${b.name} sin fecha de vencimiento?`)) void act({ business_id: b.business_id, action: 'unlimited' }, `${b.name} sin vencimiento`); }}>Sin vencimiento</Button>
            <Button variant="outline" disabled={busy} onClick={() => { const notes = window.prompt('Nota de control (solo la ves tú)', b.notes ?? ''); if (notes !== null) void act({ business_id: b.business_id, action: 'notes', notes }, 'Nota guardada'); }}><NotebookPen />Nota</Button>
            {phone && <Button asChild variant="outline"><a href={`https://wa.me/${phone}?text=${encodeURIComponent(ownerMessage(b, now))}`} target="_blank" rel="noopener noreferrer"><MessageCircle />Escribir al dueño</a></Button>}
            <Button asChild variant="ghost"><Link to="/agenda/$slug" params={{ slug: b.slug }}><ExternalLink />Ver agenda</Link></Button>
          </div>
        </div>
      </li>;
    })}</ul>

    <details className="mt-8 rounded-xl border border-border bg-card p-4"><summary className="cursor-pointer font-medium">Cuentas registradas · {accounts.length}</summary>
      <ul className="mt-3 divide-y divide-border text-sm">{accounts.map(a => <li key={a.user_id} className="grid gap-2 py-3"><span className="min-w-0"><span className="block truncate font-medium">{a.full_name ?? 'Sin nombre'}</span><span className="block truncate text-muted-foreground">{a.email}{a.phone ? <> · <a className="text-primary underline-offset-2 hover:underline" href={`https://wa.me/${whatsappPhone(a.phone) ?? ''}`} target="_blank" rel="noopener noreferrer">{a.phone}</a></> : null}</span></span><span className="text-muted-foreground">{Number(a.businesses)} negocio{Number(a.businesses) === 1 ? '' : 's'} · alta {day(a.created_at)} · último ingreso {day(a.last_sign_in_at)}</span>{a.user_id === session.data?.id ? <span className="text-xs text-muted-foreground">Tu cuenta</span> : <AccountActions userId={a.user_id} email={a.email} businesses={Number(a.businesses)} />}</li>)}</ul>
    </details>
    <p className="mt-10 text-[10px] text-muted-foreground">Hecho por KV</p>
  </>);
}
