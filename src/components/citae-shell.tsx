import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, CalendarDays, Home, LifeBuoy, ShieldCheck, Store, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminContent } from "@/features/admin/admin-content";
import { usePendingProofs } from "@/features/admin/pending-proofs";
import { useSignedIn, useSupport } from "@/features/platform/access-ui";
import { SignOutButton } from "@/components/sign-out-button";

export type AdminView = "Resumen" | "Reservas" | "Calendario" | "Clientes" | "Servicios" | "Pagos" | "Configuración";

// Four sections, as in a phone tab bar; related panels share a section and switch with tabs inside it.
const sections = [
  { label: "Inicio", to: "/", icon: Home, hint: "Una mirada a la actividad de tu negocio.", tabs: [{ label: "Resumen", to: "/", view: "Resumen" }] },
  { label: "Agenda", to: "/reservas", icon: CalendarDays, hint: "Tus reservas, el calendario y los pagos.", tabs: [{ label: "Reservas", to: "/reservas", view: "Reservas" }, { label: "Calendario", to: "/calendario", view: "Calendario" }, { label: "Pagos", to: "/pagos", view: "Pagos" }] },
  { label: "Clientes", to: "/clientes", icon: Users, hint: "Las personas que han reservado contigo.", tabs: [{ label: "Clientes", to: "/clientes", view: "Clientes" }] },
  { label: "Negocio", to: "/configuracion", icon: Store, hint: "Tus datos, servicios, profesionales y horarios.", tabs: [{ label: "Ajustes", to: "/configuracion", view: "Configuración" }, { label: "Servicios", to: "/servicios", view: "Servicios" }] },
] as const;

export function sectionOf(view: AdminView) {
  return sections.find((s) => s.tabs.some((t) => t.view === view)) ?? sections[0];
}

export function pageHead(title: string, description: string) {
  return { meta: [{ title: `${title} · Agendo` }, { name: "description", content: description }, { property: "og:title", content: `${title} · Agendo` }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] };
}

export function Wordmark({ small = false }: { small?: boolean }) { return <span className={`font-display brand-wordmark inline-block leading-none ${small ? "text-lg text-foreground" : "text-[30px]"}`}>Agendo<span className="text-gold">.</span></span>; }

export type BusinessTab = 'datos' | 'identidad' | 'profesionales' | 'horarios' | 'servicios';
const businessTopics = [{ label: 'Datos', key: 'datos' }, { label: 'Identidad', key: 'identidad' }, { label: 'Profesionales', key: 'profesionales' }, { label: 'Horarios', key: 'horarios' }] as const;

export function AdminPage({ view = "Resumen", businessTab, guided = false }: { view?: AdminView; businessTab?: string | undefined; guided?: boolean }) {
  const current = sectionOf(view);
  const pending = usePendingProofs();
  // Support chat and the platform owner's panel appear once the signed-in owner's panel has loaded.
  const support = useSupport(), signedIn = useSignedIn();
  const pendingText = pending === 1 ? '1 comprobante por revisar' : `${pending} comprobantes por revisar`;
  const topic = guided && businessTab === 'servicios' ? 'servicios' : businessTopics.find(t => t.key === businessTab)?.key ?? 'datos';
  const topics = useRef<HTMLElement>(null);
  // On phones the topics scroll sideways; keep the open one in view.
  useEffect(() => { topics.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }, [view, topic]);
  return <div className="min-h-screen bg-background font-sans">
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-sidebar px-5 py-7 lg:flex">
      <Link to="/" aria-label="Agendo, inicio"><Wordmark /></Link>
      <p className="mt-2 text-[11px] text-muted-foreground">Tu tiempo, mejor organizado.</p>
      <nav aria-label="Secciones" className="mt-8 space-y-1">{sections.map(({ label, to, icon: Icon }) => { const active = label === current.label; return <Button key={to} asChild variant="ghost" className={`h-12 w-full justify-start px-3 font-medium ${active ? "bg-accent text-primary" : "text-muted-foreground"}`}><Link to={to} aria-current={active ? "page" : undefined}><Icon strokeWidth={1.5} /><span>{label}</span>{label === "Agenda" && pending > 0 ? <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground"><span aria-hidden="true">{pending}</span><span className="sr-only">{pendingText}</span></span> : active && <span className="ml-auto size-1.5 rounded-full bg-primary" />}</Link></Button>; })}</nav>
      <div className="mt-auto space-y-2 pt-12">{support.admin && <Button asChild variant="outline" className="h-11 w-full justify-start bg-card font-normal shadow-none"><Link to="/superadmin"><ShieldCheck />Panel de control</Link></Button>}{support.link && <Button asChild variant="outline" className="h-11 w-full justify-start bg-card font-normal shadow-none"><a href={support.link} target="_blank" rel="noopener noreferrer"><LifeBuoy />Soporte por WhatsApp</a></Button>}<Button asChild variant="outline" className="h-11 w-full justify-between bg-card font-normal shadow-none"><Link to="/configuracion">Mi enlace de reservas<ArrowUpRight /></Link></Button>{signedIn && <SignOutButton className="h-11 w-full justify-start bg-card font-normal shadow-none" />}<div className="mt-6 flex items-center gap-2 text-[11px] text-muted-foreground"><span className="size-1.5 rounded-full bg-gold" />Agendo · Espacio de trabajo</div></div>
    </aside>
    <div className="lg:pl-64">
      <header className="sticky top-0 z-30 grid h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border bg-card/95 px-5 backdrop-blur-sm lg:hidden"><Link to="/" aria-label="Agendo, inicio"><Wordmark small /></Link><div className="flex shrink-0 items-center gap-1">{support.admin && <Button asChild variant="ghost" size="sm"><Link to="/superadmin" aria-label="Panel de control"><ShieldCheck /><span className="sr-only sm:not-sr-only">Control</span></Link></Button>}{support.link && <Button asChild variant="outline" size="sm" className="shadow-none"><a href={support.link} target="_blank" rel="noopener noreferrer" aria-label="Soporte de Agendo por WhatsApp"><LifeBuoy />Soporte</a></Button>}{signedIn && <SignOutButton variant="ghost" iconOnly />}</div></header>
      <main className="mx-auto max-w-[1280px] px-5 pb-28 pt-5 md:px-10 lg:pb-10 lg:pt-9">
        <div className="mb-4 min-w-0 sm:mb-6"><h1 className="font-display text-2xl leading-tight sm:text-3xl">{current.label}</h1><p className="mt-1 text-sm text-muted-foreground">{current.hint}</p></div>
        {guided ? null : current.label === 'Negocio' ? <nav ref={topics} aria-label="Paneles de Negocio" className="no-scrollbar -mx-5 mb-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">{businessTopics.map(t => <Link key={t.key} to="/configuracion" search={{ tema: t.key }} aria-current={view === 'Configuración' && topic === t.key ? 'page' : undefined} className={`flex min-h-11 shrink-0 items-center justify-center rounded-xl border px-4 text-sm font-medium ${view === 'Configuración' && topic === t.key ? 'border-primary bg-accent text-primary' : 'border-border bg-card text-muted-foreground hover:text-foreground'}`}>{t.label}</Link>)}<Link to="/servicios" aria-current={view === 'Servicios' ? 'page' : undefined} className={`flex min-h-11 shrink-0 items-center justify-center rounded-xl border px-4 text-sm font-medium ${view === 'Servicios' ? 'border-primary bg-accent text-primary' : 'border-border bg-card text-muted-foreground hover:text-foreground'}`}>Servicios</Link></nav> : current.tabs.length > 1 && <nav aria-label={`Paneles de ${current.label}`} className="mb-5 grid rounded-xl border border-border bg-muted p-1" style={{ gridTemplateColumns: `repeat(${current.tabs.length}, minmax(0, 1fr))` }}>{current.tabs.map((t) => { const active = t.view === view; return <Link key={t.to} to={t.to} aria-current={active ? "page" : undefined} className={`flex min-h-10 items-center justify-center truncate rounded-lg px-2 text-sm font-medium transition-colors ${active ? "bg-card text-primary" : "text-muted-foreground hover:text-foreground"}`}><span className="truncate">{t.label}</span>{t.view === "Pagos" && pending > 0 && <span className="ml-1.5 shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold leading-none text-primary-foreground"><span aria-hidden="true">{pending}</span><span className="sr-only">{pendingText}</span></span>}</Link>; })}</nav>}
        <div className="admin-content"><AdminContent view={view} businessTab={topic} guided={guided} /></div>
        {signedIn && <SignOutButton className="mt-10 h-11 w-full lg:hidden" />}<footer className="mt-10 border-t border-border pt-5 text-[11px] text-muted-foreground"><p>Agendo · Tu tiempo, mejor organizado.</p><p className="mt-2 text-[10px]">Hecho por KV</p></footer>
      </main>
    </div>
    <nav aria-label="Navegación principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-4 gap-1 px-2 py-1.5">{sections.map(({ label, to, icon: Icon }) => { const active = label === current.label; return <li key={to} className="min-w-0"><Link to={to} aria-current={active ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium transition-colors ${active ? "bg-accent text-primary" : "text-muted-foreground"}`}><span className="relative"><Icon size={21} strokeWidth={active ? 2 : 1.5} />{label === "Agenda" && pending > 0 && <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-semibold leading-4 text-primary-foreground"><span aria-hidden="true">{pending}</span><span className="sr-only">{pendingText}</span></span>}</span><span className="truncate">{label}</span></Link></li>; })}</ul>
    </nav>
  </div>;
}
