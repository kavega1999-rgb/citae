import { notifyNewBooking } from '@/features/notifications/push.functions';
import { useEffect, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { supabase } from '@/integrations/supabase/client';
import type { Database, Json } from '@/integrations/supabase/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ACTIVATION_NOTICE, BookingPaymentSettings, configuredPaymentMethods, type PublicBookingSettings } from '@/components/booking-business-settings';
import { prepareProofUpload, registerProof } from './proof.functions';
import { calendarEntry, formatBookingDate, localDate, monthDays, proofExtension, proofNoticeText, shiftMonth, statusLabel } from './booking-utils';
import { BookingCalendar, type DayStatus } from './booking-calendar';
import { useMediaUrls } from '@/features/business/business-media';
import { whatsappPhone } from '@/features/admin/whatsapp-confirmation';
import { ArrowLeft, CalendarPlus, Check, Download, MessageCircle, RefreshCw, UserRound, Users } from 'lucide-react';
const CLIENT_KEY='citae-client';
// Choice for clients without a preferred professional; each free time carries the professional assigned to it.
const ANY='any';
export type CreatedBooking = Database['public']['Functions']['create_public_appointment_v2']['Returns'][number];
const cop=(n:number)=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n);
export function BookingSteps({slug,stage,ids,settings,onBack,onCreated,onTime}: {slug?:string | undefined;stage:string;ids:string[];settings:PublicBookingSettings|null;onBack:()=>void;onCreated:(v:CreatedBooking)=>void;onTime:(v:string)=>void}) {
 const [pro,setPro]=useState(''),[assigned,setAssigned]=useState(''),[date,setDate]=useState(''),[month,setMonth]=useState(''),[name,setName]=useState(''),[phone,setPhone]=useState(''),[time,setTime]=useState(''),[method,setMethod]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const tz=settings?.timezone??'America/Bogota';
 const pros=useQuery({queryKey:['public-professionals',slug??'legacy',ids],enabled:!!slug&&!!ids.length,queryFn:async()=>{const {data,error}=await supabase.rpc('get_public_professionals',{p_business_slug:slug??'',p_service_ids:ids});if(error)throw error;return data??[];}});
 const photos=useMediaUrls((pros.data??[]).map(p=>p.photo_path??''));
 const allPros=useQuery({queryKey:['public-professionals',slug??'legacy','all'],enabled:!!slug&&pros.isSuccess&&!pros.data?.length,retry:false,queryFn:async()=>{const {data,error}=await supabase.rpc('get_public_professionals',{p_business_slug:slug??''});if(error)throw error;return data??[];}});
 const needsPro=!!pros.data?.length;
 const soloPro=pros.data?.length===1?pros.data[0]?.id??'':'';
 useEffect(()=>{if(soloPro)setPro(p=>p||soloPro);},[soloPro]);
 const noPro=!!slug&&pros.isSuccess&&!pros.data?.length&&!!allPros.data?.length;
 const professionalsReady=!slug||(pros.isSuccess&&(needsPro?!!pro:allPros.isSuccess&&!noPro));
 const today=localDate(tz), enabled=stage==='date'&&!!ids.length&&professionalsReady;
 const slotQuery=(d:string)=>({queryKey:['available-slots',slug??'legacy',d,ids,pro],retry:false as const,staleTime:30000,queryFn:async()=>{const base={p_date:d,p_service_ids:ids,...(slug?{p_business_slug:slug}:{})};if(pro===ANY){const {data,error}=await supabase.rpc('get_any_professional_slots',base);if(error)throw error;return (data??[]).map(s=>({slot_start:s.slot_start,professional_id:s.professional_id}));}const {data,error}=await supabase.rpc('get_available_slots',{...base,...(pro?{p_professional_id:pro}:{})});if(error)throw error;return (data??[]).map(s=>({slot_start:s.slot_start,professional_id:''}));}});
 const visible=monthDays(month||today.slice(0,7)).filter(d=>d>=today);
 // One lookup per remaining day paints the calendar dots and makes picking a day instant.
 const dayQueries=useQueries({queries:visible.map(d=>({...slotQuery(d),enabled}))});
 const slots=date?dayQueries[visible.indexOf(date)]:undefined;
 const status:Record<string,DayStatus|undefined>={};
 visible.forEach((d,i)=>{const q=dayQueries[i];status[d]=!q||q.isError?undefined:q.isPending?(enabled?'loading':undefined):!q.data?.length?'none':q.data.length<=3?'few':'open';});
 const hour=(v:string)=>new Intl.DateTimeFormat('es-CO',{timeZone:tz,hour:'numeric',minute:'2-digit'}).format(new Date(v));
 const methods=settings?configuredPaymentMethods(settings).map(m=>[m.id,m.name] as const):[];
 const onlyMethod=methods.length===1?methods[0]?.[0]??'':'';
 useEffect(()=>{if(onlyMethod)setMethod(m=>m||onlyMethod);},[onlyMethod]);
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(CLIENT_KEY)??'null');if(saved&&typeof saved.name==='string'&&typeof saved.phone==='string'){setName(n=>n||saved.name);setPhone(p=>p||saved.phone);}}catch{/* no saved details */}},[]);
 if(stage==='date')return <section>
  {needsPro&&<div className="mb-8"><h2 className="font-display text-xl">¿Con quién?</h2><ul className="mt-4 grid gap-3 sm:grid-cols-2">{(pros.data?.length??0)>1&&<li><Button type="button" variant="outline" aria-pressed={pro===ANY} onClick={()=>{setPro(ANY);setDate('');setTime('');onTime('');}} className={`h-auto w-full justify-start gap-4 whitespace-normal rounded-xl p-4 text-left ${pro===ANY?'border-primary bg-accent':'bg-card'}`}><span className="flex size-14 shrink-0 items-center justify-center rounded-full border border-border bg-background"><Users size={22} strokeWidth={1.3}/></span><span className="min-w-0"><span className="block font-display text-base">Cualquiera disponible</span><span className="mt-1 block text-sm text-muted-foreground">Verás más horarios para elegir.</span></span></Button></li>}{pros.data?.map(p=>{const active=pro===p.id;const photo=p.photo_path?photos[p.photo_path]:undefined;return <li key={p.id}><Button type="button" variant="outline" aria-pressed={active} onClick={()=>{setPro(p.id);setDate('');setTime('');onTime('');}} className={`h-auto w-full justify-start gap-4 whitespace-normal rounded-xl p-4 text-left ${active?'border-primary bg-accent':'bg-card'}`}><span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-background">{photo?<img src={photo} alt={`Foto de ${p.full_name}`} className="size-full object-cover"/>:<UserRound size={22} strokeWidth={1.3}/>}</span><span className="min-w-0"><span className="block font-display text-base">{p.full_name}</span>{p.specialty&&<span className="mt-1 block text-sm text-muted-foreground">{p.specialty}</span>}</span></Button></li>;})}</ul></div>}
  {(pros.isLoading||allPros.isLoading)&&<p role="status" className="mb-6 text-sm">Cargando profesionales…</p>}
  {(pros.isError||allPros.isError)&&<div role="alert" className="mb-6"><p className="text-sm">No pudimos cargar los profesionales.</p><Button variant="outline" className="mt-2" onClick={()=>{if(pros.isError)void pros.refetch();else void allPros.refetch();}}>Reintentar</Button></div>}
  <h2 className="font-display text-xl">Elige el día</h2>
  {needsPro&&!pro&&<p className="mt-2 text-sm text-muted-foreground">Primero elige un profesional.</p>}
  <div className="mt-4"><BookingCalendar month={month||today.slice(0,7)} today={today} maxMonth={shiftMonth(today.slice(0,7),6)} selected={date} status={status} disabled={!professionalsReady} onMonth={m=>{setMonth(m);setDate('');setTime('');onTime('');}} onSelect={d=>{setDate(d);setTime('');onTime('');}}/></div>
  {noPro?<p role="alert" className="mt-6 text-sm">Ningún profesional realiza todavía los servicios elegidos. Prueba con otro servicio o contacta al negocio.</p>
  :!date||!professionalsReady?null
  :!slots?null:<div className="mt-7"><h2 className="font-display text-xl">Horarios disponibles</h2>{slots.isFetching&&!slots.data?<p role="status" className="mt-4 text-sm">Consultando horarios…</p>
   :slots.isError?<div role="alert" className="mt-4"><p>No pudimos consultar la disponibilidad.</p><p className="mt-1 text-sm text-muted-foreground">{slots.error instanceof Error?slots.error.message:String((slots.error as {message?:string}|null)?.message??'')}</p><Button variant="outline" className="mt-3" onClick={()=>slots.refetch()}>Reintentar</Button></div>
   :!slots.data?.length?<p className="mt-4 text-sm">No hay horarios disponibles para esta fecha.</p>
   :<div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.data.map(s=>{const active=time===s.slot_start;return <button type="button" key={s.slot_start} aria-pressed={active} onClick={()=>{setTime(s.slot_start);setAssigned(s.professional_id);onTime(s.slot_start);}} className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-2 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${active?'border-primary bg-primary text-primary-foreground':'border-border bg-card hover:border-primary'}`}><span className="text-sm font-semibold">{hour(s.slot_start)}</span><span className={`text-[11px] ${active?'':'text-muted-foreground'}`}>{active?'Seleccionado':'Disponible'}</span></button>;})}</div>}</div>}
  <p className="mt-5 text-xs text-muted-foreground">Zona horaria: {tz}</p>
  <Button variant="ghost" className="mt-4" onClick={onBack}><ArrowLeft/>Volver a servicios</Button>
 </section>;
 const field='mt-2';
 return <section><h2 className="font-display text-xl">Tus datos</h2><p className="mt-2 text-sm text-muted-foreground">Solo necesitamos tu nombre y tu WhatsApp.</p><form id="booking-details" className="mt-6 space-y-5" onSubmit={async e=>{e.preventDefault();setError('');setBusy(true);const f=new FormData(e.currentTarget);try{const start=String(f.get('start'));const {data,error}=await supabase.rpc('create_public_appointment_v2',{p_full_name:name.trim(),p_phone:phone.trim(),p_email:String(f.get('email')).trim(),p_client_notes:String(f.get('notes')).trim(),p_service_ids:ids,p_payment_method:method,p_start_at:start,...(slug?{p_business_slug:slug}:{}),...(pro===ANY?(assigned?{p_professional_id:assigned}:{}):pro?{p_professional_id:pro}:{})});if(error)throw error;const created=data?.[0];if(!created)throw new Error('No se recibió la reserva.');try{localStorage.setItem(CLIENT_KEY,JSON.stringify({name:name.trim(),phone:phone.trim()}));}catch{/* storage unavailable */}void notifyNewBooking({data:{appointmentId:created.appointment_id,token:created.access_token}}).catch(()=>{});onCreated(created);}catch(e){setError(e instanceof Error?e.message:'No pudimos crear la reserva.');}finally{setBusy(false);}}}>
  <input type="hidden" name="start" value={time}/>
  <label className="block text-sm font-medium">Nombre completo<Input className={field} name="name" required maxLength={150} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>
  <label className="block text-sm font-medium">WhatsApp<Input className={field} name="phone" type="tel" inputMode="tel" required maxLength={30} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)}/></label>
  <details className="rounded-xl border border-border bg-card px-4 py-3 text-sm"><summary className="cursor-pointer font-medium">Añadir correo o una nota (opcional)</summary><div className="mt-4 space-y-4"><label className="block text-sm">Correo electrónico<Input className={field} name="email" type="email" maxLength={254} autoComplete="email"/></label><label className="block text-sm">Nota para el negocio<Textarea className={field} name="notes"/></label></div></details>
  {settings?.requires_deposit!==false&&<fieldset><legend className="mb-3 text-sm font-medium">Medio de pago del anticipo</legend><div className="flex flex-wrap gap-2">{methods.map(m=><label key={m[0]} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring ${method===m[0]?'border-primary bg-primary text-primary-foreground':'border-border bg-card hover:border-primary'}`}><input type="radio" name="method" required className="sr-only" value={m[0]} checked={method===m[0]} onChange={()=>setMethod(m[0])}/>{method===m[0]&&<Check size={16} className="shrink-0"/>}{m[1]}</label>)}</div>{!methods.length?<p role="status" className="text-sm">El negocio aún no ha configurado medios de pago.</p>:<p className="mt-3 rounded-xl bg-accent px-4 py-3 text-sm">{ACTIVATION_NOTICE}</p>}</fieldset>}
  {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
  <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3"><Button type="button" variant="outline" onClick={onBack} disabled={busy}>Volver</Button><Button type="submit" disabled={busy||!time||(settings?.requires_deposit!==false&&!method)||!settings}>{busy?'Creando reserva…':'Crear reserva'}</Button></div>
 </form></section>;
}
export function BookingResult({created,settings,onNew,businessId,scope}: {businessId?:string | undefined;scope?:string;created:CreatedBooking;settings:PublicBookingSettings|null;onNew:()=>void}) {
 const register=useServerFn(registerProof), prepare=useServerFn(prepareProofUpload),[busy,setBusy]=useState(false),[error,setError]=useState(''),[file,setFile]=useState<File|null>(null);
 const query=useQuery({queryKey:['public-appointment',scope??'legacy',created.appointment_id],refetchInterval:30000,queryFn:async()=>{const {data,error}=await supabase.rpc('get_public_appointment',{p_appointment_id:created.appointment_id,p_token:created.access_token});if(error)throw error;if(businessId && (!data||typeof data!=='object'||Array.isArray(data)||data['business_id']!==businessId))throw new Error('Esta reserva pertenece a otro negocio.');return data;}});
 const value=query.data, booking: Record<string,Json|undefined>|null=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,Json|undefined>:null;
 const payment=booking?.['payment'];const p: Record<string,Json|undefined>|null=payment&&typeof payment==='object'&&!Array.isArray(payment)?payment as Record<string,Json|undefined>:null;
 const status=String(booking?.['status']??'pending_payment');const paymentStatus=String(p?.['status']??'pending');
 const deadline=String(booking?.['payment_deadline_at']??created.payment_deadline_at);
 const canUpload=!!booking&&!!p&&['pending_payment','pending_verification'].includes(status)&&['pending','rejected'].includes(paymentStatus)&&(status!=='pending_payment'||Date.parse(deadline)>Date.now());
 const zone=settings?.timezone??'America/Bogota', start=booking?.['start_at']?String(booking['start_at']):'';
 const end=booking?.['end_at']?String(booking['end_at']):start?new Date(Date.parse(start)+Number(booking?.['duration_minutes']??60)*60000).toISOString():'';
 const entry=status==='confirmed'&&start&&end&&!Number.isNaN(Date.parse(end))?calendarEntry({id:created.appointment_id,title:`Cita en ${settings?.business_name??'Agendo'}`,start,end,...(booking?.['professional_name']?{details:`Con ${String(booking['professional_name'])}`}:{})}):null;
 const confirmed=status==='confirmed', chat=settings?.contact_whatsapp?whatsappPhone(settings.contact_whatsapp):null;
 const [clientName,setClientName]=useState('');
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(CLIENT_KEY)??'null');if(saved&&typeof saved.name==='string')setClientName(saved.name);}catch{/* no saved details */}},[]);
 const serviceList=booking?.['services'], serviceNames=Array.isArray(serviceList)?serviceList.map(s=>s&&typeof s==='object'&&!Array.isArray(s)?String(s['name']??''):'').filter(Boolean):[];
 // Opening WhatsApp is the client's own message, not a delivery guarantee: the owner is alerted by push as well.
 const notice=chat&&status==='pending_verification'&&start?`https://wa.me/${chat}?text=${encodeURIComponent(proofNoticeText({clientName,amount:Number(p?.['amount']??created.payment_amount),startAt:start,timezone:zone,services:serviceNames}))}`:null;
 return <section className="mx-auto max-w-xl">
  <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
   <div className="flex items-center gap-3"><span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${confirmed?'bg-primary text-primary-foreground':'bg-secondary text-secondary-foreground'}`}>{confirmed?<Check/>:<RefreshCw size={18}/>}</span><div className="min-w-0"><h2 className="font-display text-xl">Tu reserva</h2><p className="text-sm font-medium text-primary">{statusLabel[status]??status}</p></div></div>
   {start&&<p className="mt-5 font-display text-lg">{formatBookingDate(start,zone)}</p>}
   {booking?.['professional_name']&&<p className="mt-1 text-sm text-muted-foreground">Con {String(booking['professional_name'])}</p>}
   <dl className="mt-5 space-y-3 border-t border-border pt-4 text-sm"><div className="flex justify-between"><dt className="text-muted-foreground">Total</dt><dd className="font-medium">{cop(Number(booking?.['total_amount']??created.total_amount))}</dd></div>{(p||Number(created.payment_amount)>0)?<div className="flex justify-between"><dt className="text-muted-foreground">Anticipo</dt><dd className="font-medium">{cop(Number(p?.['amount']??created.payment_amount))}</dd></div>:<div className="flex justify-between"><dt className="text-muted-foreground">Pago</dt><dd className="font-medium">En el establecimiento</dd></div>}{status==='pending_payment'&&<div className="flex justify-between gap-4"><dt className="text-muted-foreground">Plazo de pago</dt><dd className="text-right font-medium">{formatBookingDate(deadline,zone)}</dd></div>}</dl>
   {['pending_payment','pending_verification'].includes(status)&&<p role="status" className="mt-4 rounded-xl bg-accent px-4 py-3 text-sm">{status==='pending_verification'?'Recibimos tu comprobante. Tu reserva se activa cuando el negocio verifique tu pago.':'Tu reserva aún no está activa: paga el anticipo y envía el comprobante. Se activa cuando el negocio verifique tu pago.'}</p>}
   {query.isError&&<p role="alert" className="mt-4 text-sm text-destructive">No pudimos actualizar el estado de la reserva.</p>}
   {entry&&<div className="mt-5 grid gap-2 sm:grid-cols-2"><Button asChild><a href={entry.google} target="_blank" rel="noopener noreferrer"><CalendarPlus/>Google Calendar</a></Button><Button variant="outline" onClick={()=>{const url=URL.createObjectURL(new Blob([entry.ics],{type:'text/calendar'}));const a=document.createElement('a');a.href=url;a.download='cita.ics';a.click();URL.revokeObjectURL(url);}}><CalendarPlus/>Calendario del teléfono</Button></div>}
   <div className="mt-3 grid gap-2 sm:grid-cols-2"><Button variant="outline" onClick={()=>query.refetch()}><RefreshCw/>Actualizar estado</Button><Button variant="outline" onClick={()=>{const blob=new Blob([JSON.stringify(created)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='reserva-agendo.json';a.click();URL.revokeObjectURL(url);}}><Download/>Guardar acceso a mi reserva</Button></div>
   {notice?<Button asChild className="mt-2 w-full"><a href={notice} target="_blank" rel="noopener noreferrer"><MessageCircle/>Avisar al negocio por WhatsApp</a></Button>:chat&&<Button asChild variant="outline" className="mt-2 w-full"><a href={`https://wa.me/${chat}`} target="_blank" rel="noopener noreferrer"><MessageCircle/>Escribir al negocio</a></Button>}
  </div>
  {canUpload&&<div className="mt-5 rounded-xl border border-border bg-card p-5 sm:p-6"><BookingPaymentSettings settings={settings} stage="payment"/><form className="mt-6 space-y-4 border-t border-border pt-5" onSubmit={async e=>{e.preventDefault();if(!file)return;setBusy(true);setError('');try{const extension=proofExtension(file);const signed=await prepare({data:{appointmentId:created.appointment_id,token:created.access_token,extension}});const upload=await supabase.storage.from('payment-proofs').uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type});if(upload.error)throw upload.error;await register({data:{appointmentId:created.appointment_id,token:created.access_token,path:signed.path}});setFile(null);await query.refetch();}catch(e){setError(e instanceof Error?e.message:'No pudimos enviar el comprobante.');}finally{setBusy(false);}}}><label className="block text-sm font-medium">Sube tu comprobante<span className="block text-xs font-normal text-muted-foreground">JPG, PNG o PDF; máximo 5 MB</span><Input className="mt-3" type="file" accept="image/jpeg,image/png,application/pdf" required onChange={e=>setFile(e.target.files?.[0]??null)}/></label><Button type="submit" className="w-full" disabled={busy||!file}>{busy?'Enviando…':'Enviar comprobante'}</Button>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}</form></div>}
  <Button variant="ghost" className="mt-6" onClick={onNew}>Nueva reserva</Button>
 </section>;
}
