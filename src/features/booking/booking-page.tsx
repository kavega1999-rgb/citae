import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CalendarDays, Check, ChevronRight, Clock3, MessageCircle, RotateCw, Store, X } from "lucide-react";
import { Wordmark } from "@/components/citae-shell";
import { brandStyle, useMediaUrls } from "@/features/business/business-media";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchPublicBookingSettings } from "@/components/booking-business-settings";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

import { BookingSteps, BookingResult, type CreatedBooking } from "@/features/booking/booking-steps";
import { formatBookingDate } from "@/features/booking/booking-utils";
import { whatsappPhone } from "@/features/admin/whatsapp-confirmation";
import { MyBookings } from "@/features/booking/my-bookings-list";
import { BookingSearch } from "@/features/booking/booking-search";
import { listMyBookings, rememberBooking } from "@/features/booking/my-bookings.functions";
import { splitBookings } from "@/features/booking/my-bookings";
import { BusinessLocation } from "@/features/business/business-location";

export type PublicService = Database["public"]["Functions"]["get_public_services"]["Returns"][number];


const copFormatter = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
export const formatCOP = (value: number) => copFormatter.format(value);
export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
export function summarize(services: PublicService[]) {
  return services.reduce((acc, s) => ({ price: acc.price + Number(s.price), duration: acc.duration + s.duration_minutes }), { price: 0, duration: 0 });
}

async function fetchPublicServices(slug?: string): Promise<PublicService[]> {
  const { data, error } = await supabase.rpc("get_public_services", slug ? { p_business_slug: slug } : {});
  if (error) throw error;
  return [...(data ?? [])].sort((a, b) => a.display_order - b.display_order);
}

export function Booking({ slug }: { slug?: string }) {
  const storageKey = slug ? `citae-reservation:${slug}` : "citae-reservation";
  const businessQuery = useQuery({ queryKey: ["public-business", slug ?? "legacy"], queryFn: async () => { const { data, error } = await supabase.rpc("get_public_business", slug ? { p_slug: slug } : {}); if(error) throw error; return data?.[0] ?? null; } });
  const { data: services = [], isLoading, isError, refetch, isFetching } = useQuery({ queryKey: ["public-services", slug ?? "legacy"], queryFn: () => fetchPublicServices(slug) });
  const settingsQuery = useQuery({ queryKey: ["public-booking-settings", slug ?? "legacy"], queryFn: () => fetchPublicBookingSettings(slug) });
  const settings = settingsQuery.data;
  // Address, map link and whether the business is paused; the database refuses new bookings for a paused business on its own.
  const infoQuery = useQuery({ queryKey: ["public-business-info", slug ?? "legacy"], queryFn: async () => { const { data, error } = await supabase.rpc("get_public_business_info", slug ? { p_business_slug: slug } : {}); if (error) throw error; return data?.[0] ?? null; } });
  const info = infoQuery.data, paused = info?.paused === true;
  const brand = businessQuery.data;
  const chat = settings?.contact_whatsapp ? whatsappPhone(settings.contact_whatsapp) : null;
  const logo = useMediaUrls(brand?.logo_path ? [brand.logo_path] : [])[brand?.logo_path ?? ""];
  const [stage, setStage] = useState<"services"|"date"|"details"|"payment">("services");
  const [time, setTime] = useState("");
  const [created, setCreated] = useState<CreatedBooking|null>(null);
  const [view, setView] = useState<"book"|"mine"|"search">("book");
  const mine = view !== "book", searching = view === "search", listing = view === "mine", businessId = businessQuery.data?.id;
  const queryClient = useQueryClient(), remember = useServerFn(rememberBooking), listMine = useServerFn(listMyBookings);
  const mineQuery = useQuery({ queryKey: ["my-bookings", businessId], enabled: !!businessId, queryFn: () => listMine({ data: { businessId: businessId ?? "" } }) });
  const upcomingCount = splitBookings(mineQuery.data ?? []).upcoming.length;
  // Keeps the reservation in "Mis citas" on this device; failing to remember it never blocks the booking itself.
  const keep = (v: CreatedBooking) => { void remember({ data: { appointmentId: v.appointment_id, token: v.access_token } }).then(() => queryClient.invalidateQueries({ queryKey: ["my-bookings"] })).catch(() => {}); };
  const show = (v: CreatedBooking) => { setCreated(v); setStage("payment"); setView("book"); try { sessionStorage.setItem(storageKey, JSON.stringify(v)); } catch {} };
  useEffect(() => { try { const raw=sessionStorage.getItem(storageKey); if(raw){ const v=JSON.parse(raw); if(v.appointment_id && /^[a-f0-9]{64}$/.test(v.access_token)){setCreated(v);setStage("payment");keep(v);} } } catch {} // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setSelectedIds((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const selected = useMemo(() => services.filter((s) => selectedIds.has(s.id)), [services, selectedIds]);
  const totals = summarize(selected);
  const steps = ["Servicio", "Fecha y hora", "Tus datos", settings?.requires_deposit === false ? "Confirmación" : "Pago y confirmación"];
  const step = ["services", "date", "details", "payment"].indexOf(stage), percent = Math.round(((step + 1) / steps.length) * 100);
  const canContinue = selected.length > 0 && (stage !== "date" || !!time) && !!settings;
  const next = () => setStage(stage === "services" ? "date" : "details");

  if (businessQuery.isSuccess && !businessQuery.data) return <main className="mx-auto max-w-xl px-5 py-12"><Wordmark /><h1 className="mt-8 font-display text-2xl">Negocio no disponible</h1><p className="mt-4 text-sm text-muted-foreground">Revisa el enlace de reservas.</p></main>;
  return <div className="min-h-screen bg-background font-sans" style={brandStyle(brand?.primary_color, brand?.secondary_color)}>
    <header className="border-b border-border bg-card"><div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 md:px-6" aria-busy={settingsQuery.isLoading}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-background">{logo ? <img src={logo} alt={`Logo de ${brand?.name ?? "el negocio"}`} className="size-full object-contain" /> : <Store size={20} strokeWidth={1.3} />}</span>
        <div className="min-w-0">
          {settingsQuery.isLoading ? <div role="status" aria-label="Cargando información del negocio" className="space-y-2"><Skeleton className="h-5 w-40 max-w-full" /><Skeleton className="h-3 w-28 max-w-full" /></div>
          : settingsQuery.isError ? <div role="alert"><p className="text-sm font-medium">No pudimos cargar la información del negocio</p><Button variant="outline" size="sm" className="mt-2 shadow-none" onClick={() => settingsQuery.refetch()} disabled={settingsQuery.isFetching}><RotateCw className={settingsQuery.isFetching ? "animate-spin" : ""} />Reintentar información</Button></div>
          : settings ? <><h1 className="truncate font-display text-lg leading-tight">{settings.business_name}</h1><p className="truncate text-xs text-muted-foreground">{settings.requires_deposit ? `Anticipo: ${settings.deposit_percentage}% · ` : "Sin anticipo · "}Moneda: {settings.currency}</p></>
          : <p role="status" className="text-sm text-muted-foreground">Información del negocio no disponible</p>}
        </div>
      </div>
      {chat ? <Button asChild variant="outline" size="sm" className="shadow-none"><a href={`https://wa.me/${chat}`} target="_blank" rel="noopener noreferrer" aria-label="Escribir al negocio por WhatsApp"><MessageCircle /><span className="hidden sm:inline">Escribir al negocio</span></a></Button> : <span className="text-xs text-muted-foreground">Reserva tu cita</span>}
    </div></header>
    <main className={`mx-auto max-w-5xl px-5 py-6 md:px-6 md:py-10 ${!created && !mine && !paused && stage !== "details" ? "pb-28 lg:pb-10" : ""}`}>
      <div role="tablist" aria-label="Reservar, ver o buscar mis citas" className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-border bg-card p-1">
        <button type="button" role="tab" aria-selected={!mine} onClick={() => setView("book")} className={`min-h-11 rounded-lg px-3 text-sm font-medium transition-colors ${!mine ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>Reservar</button>
        <button type="button" role="tab" aria-selected={listing} onClick={() => { setView("mine"); void mineQuery.refetch(); }} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium transition-colors ${listing ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>Mis citas{upcomingCount > 0 && <span className={`rounded-full px-2 py-0.5 text-xs ${listing ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground"}`}>{upcomingCount}</span>}</button>
        <button type="button" role="tab" aria-selected={searching} onClick={() => setView("search")} className={`min-h-11 rounded-lg px-2 text-sm font-medium transition-colors ${searching ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>Buscar</button>
      </div>
      {!created && !mine && !paused && <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-baseline justify-between gap-3 text-sm"><p><span className="font-medium">Paso {step + 1} de {steps.length}</span><span className="text-muted-foreground"> · {steps[step]}</span></p><span className="text-muted-foreground">{percent}%</span></div>
        <div role="progressbar" aria-label="Avance de la reserva" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} /></div>
      </div>}
      <div className={`mt-6 grid min-w-0 gap-8 ${created || mine || paused ? "" : "lg:grid-cols-[minmax(0,1fr)_300px]"}`}>
        <section aria-busy={isLoading}>
          {searching && <BookingSearch businessId={businessId} timezone={settings?.timezone ?? "America/Bogota"} contact={chat ? <Button asChild variant="outline" className="mt-3 h-11 w-full shadow-none"><a href={`https://wa.me/${chat}`} target="_blank" rel="noopener noreferrer"><MessageCircle />Escribir al negocio</a></Button> : null} />}
          {listing && <MyBookings businessId={businessId} bookings={mineQuery.data ?? []} loading={mineQuery.isLoading} failed={mineQuery.isError} timezone={settings?.timezone ?? "America/Bogota"} rule={settings ?? null} onOpen={show} onBook={() => setView("book")} recovery={<details className="mt-6 text-sm"><summary className="cursor-pointer text-muted-foreground">¿No ves tu cita? Recupérala con tu archivo de acceso</summary><label className="mt-3 block text-xs text-muted-foreground">Archivo de acceso guardado<Input className="mt-2 max-w-sm" type="file" accept="application/json" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{const v=JSON.parse(await file.text());if(typeof v.appointment_id!=="string"||!/^[a-f0-9]{64}$/.test(v.access_token))throw new Error();const {data: recovered,error}=await supabase.rpc("get_public_appointment",{p_appointment_id:v.appointment_id,p_token:v.access_token});if(error)throw error;if(!recovered||typeof recovered!=="object"||Array.isArray(recovered)||recovered["business_id"]!==businessQuery.data?.id)throw new Error();show(v);keep(v);}catch{window.alert("No pudimos recuperar esta reserva. Revisa el archivo de acceso.");}}} /></label></details>} />}
          {/* Hidden, not unmounted: the chosen time and typed details survive a visit to "Mis citas". */}
          <div hidden={mine}>{paused && !created ? <div role="status" className="rounded-xl border border-border bg-card p-6 text-center"><CalendarDays size={30} strokeWidth={1} className="mx-auto mb-4 text-primary" /><h2 className="font-display text-xl">Agenda en pausa</h2><p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">Este negocio no está recibiendo reservas en línea por ahora. Tus citas ya agendadas siguen en «Mis citas».</p>{chat && <Button asChild variant="outline" className="mt-5 h-11 w-full shadow-none sm:w-auto"><a href={`https://wa.me/${chat}`} target="_blank" rel="noopener noreferrer"><MessageCircle />Escribir al negocio</a></Button>}</div> : stage === "services" ? <>
          <h2 className="font-display text-xl">Elige tus servicios</h2>
          <p className="mt-2 text-sm text-muted-foreground">Puedes seleccionar uno o varios.</p>
          <div className="mt-6">
            {isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full rounded-md bg-secondary/60" />)}</div>
            : isError ? <div role="alert" className="flex min-h-56 flex-col items-center justify-center rounded-md border border-border bg-card px-6 text-center"><AlertCircle size={28} strokeWidth={1.2} className="mb-4 text-primary" /><p className="font-medium">No pudimos cargar los servicios</p><p className="mt-2 max-w-xs text-sm text-muted-foreground">Revisa tu conexión e inténtalo de nuevo.</p><Button variant="outline" className="mt-5 shadow-none" onClick={() => refetch()} disabled={isFetching}><RotateCw className={isFetching ? "animate-spin" : ""} />Reintentar</Button></div>
            : services.length === 0 ? <div className="flex min-h-56 flex-col items-center justify-center text-center"><CalendarDays size={30} strokeWidth={1} className="mb-5 text-primary" /><p className="font-medium">Aún no hay servicios disponibles</p><p className="mt-2 max-w-xs text-sm text-muted-foreground">El catálogo de este negocio todavía no tiene servicios publicados.</p></div>
            : <ul className="space-y-3">{services.map((s) => { const active = selectedIds.has(s.id); return <li key={s.id}><Button variant="outline" type="button" aria-pressed={active} onClick={() => { toggle(s.id); setTime(""); setStage("services"); }} className={`h-auto w-full items-start justify-start gap-4 whitespace-normal rounded-xl border p-4 text-left transition-colors sm:p-5 ${active ? "border-primary bg-accent" : "border-border bg-card hover:border-primary"}`}><span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${active ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{active && <Check size={12} />}</span><span className="min-w-0 flex-1"><span className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline"><span className="font-display text-base">{s.name}</span><span className="text-sm font-medium">{formatCOP(Number(s.price))}</span></span>{s.description && <span className="mt-1 block text-sm text-muted-foreground">{s.description}</span>}<span className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground"><Clock3 size={13} />{formatDuration(s.duration_minutes)}</span></span></Button></li>; })}</ul>}
          </div>
          </> : created ? <BookingResult address={info?.address} businessId={businessQuery.data?.id} scope={slug ?? "legacy"} created={created} settings={settings ?? null} onNew={()=>{sessionStorage.removeItem(storageKey);void mineQuery.refetch();setCreated(null);setSelectedIds(new Set());setTime("");setStage("services");}} /> : <>{stage === "details" && <div className="mb-6 rounded-xl border border-border bg-card p-4 text-sm lg:hidden"><p className="font-medium">{selected.map(s => s.name).join(" · ")}</p><p className="mt-1 text-muted-foreground">{time ? formatBookingDate(time, settings?.timezone ?? "America/Bogota") : "—"} · {formatCOP(totals.price)}</p></div>}<BookingSteps key={selected.map(s=>s.id).join(",")} slug={slug} stage={stage} ids={selected.map(s=>s.id)} settings={settings ?? null} onTime={setTime} onBack={()=>setStage(stage === "details" ? "date" : "services")} onCreated={v=>{show(v);keep(v);}} /></>}</div>
        </section>
        {!created && !mine && !paused && <aside className="hidden min-w-0 self-start rounded-xl border border-border bg-card p-5 lg:sticky lg:top-6 lg:block">
          <h2 className="font-display text-xl">Tu cita</h2>
          {selected.length > 0 ? <ul className="mt-5 space-y-3 text-sm">{selected.map((s) => <li key={s.id} className="flex items-start justify-between gap-3"><span><span className="block">{s.name}</span><span className="text-xs text-muted-foreground">{formatDuration(s.duration_minutes)} · {formatCOP(Number(s.price))}</span></span><Button variant="ghost" size="icon" type="button" aria-label={`Quitar ${s.name}`} onClick={() => { toggle(s.id); setTime(""); setStage("services"); }} className="text-muted-foreground hover:text-foreground"><X size={15} /></Button></li>)}</ul> : <p className="mt-5 text-sm text-muted-foreground">Aún no has elegido servicios.</p>}
          <dl className="mt-6 space-y-4 border-t border-border pt-5 text-sm"><div className="flex justify-between"><dt className="text-muted-foreground">Duración</dt><dd>{selected.length ? formatDuration(totals.duration) : "—"}</dd></div><div className="flex justify-between"><dt className="text-muted-foreground">Fecha y hora</dt><dd className="max-w-40 text-right">{time ? formatBookingDate(time,settings?.timezone ?? "America/Bogota") : "—"}</dd></div><div className="flex justify-between font-medium"><dt>Total</dt><dd>{selected.length ? formatCOP(totals.price) : "—"}</dd></div></dl>
          {(stage === "services" || stage === "date") && <Button disabled={!canContinue} onClick={next} className="mt-7 hidden h-11 w-full shadow-none lg:inline-flex">Continuar<ChevronRight /></Button>}
        </aside>}
      </div>
      <BusinessLocation name={settings?.business_name ?? brand?.name ?? "el negocio"} address={info?.address} mapsUrl={info?.maps_url} />
    </main>
    {!created && !mine && !paused && stage !== "details" && <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card px-5 py-3 lg:hidden"><div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4"><p className="min-w-0 text-sm"><span className="block truncate font-medium">{selected.length ? formatCOP(totals.price) : "Elige un servicio"}</span><span className="block truncate text-xs text-muted-foreground">{time ? formatBookingDate(time, settings?.timezone ?? "America/Bogota") : selected.length ? `${selected.length} servicio${selected.length === 1 ? "" : "s"} · ${formatDuration(totals.duration)}` : "Para continuar"}</span></p><Button disabled={!canContinue} onClick={next} className="h-11 shadow-none">Continuar<ChevronRight /></Button></div></div>}
    <footer className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-t border-border px-5 py-6 text-xs text-muted-foreground md:px-6"><span className="flex items-center gap-2"><span>Reservas con</span><Wordmark small /></span><Link to="/registro" className="underline underline-offset-4">Crea la agenda de tu negocio</Link><p className="col-span-2 text-center text-[10px]">Hecho por KV</p></footer>
  </div>;
}
