import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { diffWeek } from './scheduling-utils';
import { MAPS_URL_PATTERN } from '@/features/business/location';

const id = z.string().uuid();
const text = z.string().trim().min(1);
const optional = z.string().nullable().default(null);
const service = z.object({ name: text, description: optional, price: z.number().int().nonnegative(), duration_minutes: z.number().int().positive(), display_order: z.number().int().nonnegative(), is_active: z.boolean() });
const client = z.object({ full_name: text, phone: text.max(30), email: z.union([z.string().email(), z.literal(''), z.null()]).default(null), notes: optional });
const settings = z.object({ business_name: text, timezone: text.refine(v => { try { new Intl.DateTimeFormat('es', { timeZone: v }); return true; } catch { return false; } }, 'Zona horaria inválida'), currency: z.literal('COP'), requires_deposit: z.boolean().default(true), deposit_percentage: z.number().min(0).max(100), buffer_minutes: z.number().int().nonnegative(), hold_minutes: z.number().int().positive(), cancellation_policy: optional, allow_client_cancellation: z.boolean().default(true), cancellation_notice_hours: z.number().int().min(0).max(720).default(0), contact_whatsapp: z.string().min(7).max(30).regex(/^[+0-9 ().-]+$/, 'WhatsApp inválido').nullable().default(null), address: z.string().trim().min(3, 'Escribe la dirección completa.').max(200).nullable().default(null), maps_url: z.string().trim().max(500).regex(MAPS_URL_PATTERN, 'Pega un enlace de Google Maps.').nullable().default(null), payment_instructions: optional, nequi_number: optional, daviplata_number: optional, bank_name: optional, account_type: optional, account_number: optional, account_holder: optional, breb_key: z.string().trim().min(3).max(100).nullable().default(null) });
const hours = z.object({ weekday: z.number().int().min(0).max(6), opens_at: text, closes_at: text, interval_minutes: z.number().int().positive(), slot_mode: z.enum(['interval','specific']), is_active: z.boolean() }).refine(v => v.closes_at > v.opens_at, 'El cierre debe ser posterior a la apertura');
const block = z.object({ start_at: z.string().datetime({ offset: true }), end_at: z.string().datetime({ offset: true }), reason: optional, professional_id: id.nullable().default(null) }).refine(v => Date.parse(v.end_at) > Date.parse(v.start_at), 'El final debe ser posterior al inicio');
export const editSchema = z.discriminatedUnion('table', [
 z.object({ table: z.literal('services'), id: id.optional(), values: service }),
 z.object({ table: z.literal('clients'), id: id.optional(), values: client }),
 z.object({ table: z.literal('business_settings'), id: id.optional(), values: settings }),
 z.object({ table: z.literal('business_hours'), id: id.optional(), values: hours }),
 z.object({ table: z.literal('business_hour_slots'), id: id.optional(), values: z.object({ business_hours_id: id, slot_time: text, display_order: z.number().int().nonnegative() }) }),
 z.object({ table: z.literal('blocked_slots'), id: id.optional(), values: block }),
]);
async function owner(db: Parameters<typeof requireOwner>[0]) { await requireOwner(db); }
async function requireOwner(db: { rpc: (name: 'is_admin') => PromiseLike<{ data: boolean | null; error: { message: string } | null }> }) {
 const { data, error } = await db.rpc('is_admin');
 if (error || !data) throw new Error('Acceso reservado al propietario del negocio.');
}
export const loadAdmin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 await owner(context.supabase);
 const db = context.supabase;
 const results = await Promise.all([
 db.from('services').select('*').order('display_order').limit(500),
 db.from('clients').select('*').order('created_at', { ascending: false }).limit(500),
 db.from('appointments').select('id,client_id,start_at,end_at,duration_minutes,total_amount,status,professional_id,admin_notes,client_notes,cancellation_reason,payment_deadline_at,clients!appointments_client_id_fkey(full_name,phone),appointment_services!appointment_services_appointment_id_fkey(service_name,unit_price,duration_minutes)').order('start_at', { ascending: false }).limit(500),
 db.from('payments').select('*').order('created_at', { ascending: false }).limit(500),
 db.from('business_settings').select('*').limit(1),
 db.from('business_hours').select('*').order('weekday').limit(500),
 db.from('business_hour_slots').select('*').order('slot_time').limit(500),
 db.from('blocked_slots').select('*').order('start_at').limit(500),
 db.from('professionals').select('id,full_name,specialty,is_active').order('display_order').limit(200),
 db.from('professional_hours').select('*').order('weekday').order('opens_at').limit(1000),
 ]);
 for (const r of results) if (r.error) throw new Error(r.error.message);
 return { services: results[0].data ?? [], clients: results[1].data ?? [], appointments: results[2].data ?? [], payments: results[3].data ?? [], settings: results[4].data?.[0] ?? null, hours: results[5].data ?? [], slots: results[6].data ?? [], blocks: results[7].data ?? [], professionals: results[8].data ?? [], professionalHours: results[9].data ?? [] };
});
export const saveAdmin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => editSchema.parse(v)).handler(async ({ data, context }) => {
 await owner(context.supabase);
 // The discriminated union validates each table's allowed columns before the database call.
 const db=context.supabase;
 let result;
 switch(data.table) {
 case 'services': result = await (data.id ? db.from('services').update(data.values).eq('id',data.id) : db.from('services').insert(data.values)).select('id').single(); break;
 case 'clients': result = await (data.id ? db.from('clients').update(data.values).eq('id',data.id) : db.from('clients').insert(data.values)).select('id').single(); break;
 case 'business_settings': result = await (data.id ? db.from('business_settings').update(data.values).eq('id',data.id) : db.from('business_settings').insert(data.values)).select('id').single(); break;
 case 'business_hours': result = await (data.id ? db.from('business_hours').update(data.values).eq('id',data.id) : db.from('business_hours').insert(data.values)).select('id').single(); break;
 case 'business_hour_slots': result = await (data.id ? db.from('business_hour_slots').update(data.values).eq('id',data.id) : db.from('business_hour_slots').insert(data.values)).select('id').single(); break;
 case 'blocked_slots': result = await (data.id ? db.from('blocked_slots').update(data.values).eq('id',data.id) : db.from('blocked_slots').insert(data.values)).select('id').single(); break;
 }
 if (result.error) throw new Error(result.error.message); return true;
});
export const deleteAdmin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ table: z.enum(['business_hours','business_hour_slots','blocked_slots']), id })).handler(async ({ data, context }) => {
 await owner(context.supabase); const { error } = await context.supabase.from(data.table).delete().eq('id',data.id).select('id').single(); if(error) throw new Error(error.message); return true;
});
export const deleteAppointment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id })).handler(async ({ data, context }) => {
 await owner(context.supabase);
 // The invoker RPC locks the appointment and deletes its dependent rows atomically under tenant RLS.
 const { data: deleted, error } = await context.supabase.rpc('delete_owner_appointment', { p_appointment_id: data.id });
 if (error || !deleted) throw new Error('No se pudo eliminar la cita. Revisa que pertenezca a tu negocio y vuelve a intentar.');
 // Only after a successful owner-authorized deletion can the privileged client remove this reservation's files.
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const bucket = supabaseAdmin.storage.from('payment-proofs');
 try {
  for (;;) {
   const listed = await bucket.list(data.id, { limit: 100 });
   if (listed.error) throw listed.error;
   const files = listed.data ?? [];
   if (!files.length) break;
   const removed = await bucket.remove(files.map(file => `${data.id}/${file.name}`));
   if (removed.error) throw removed.error;
  }
  return { proofsRemoved: true };
 } catch {
  return { proofsRemoved: false };
 }
});
export const updateAppointment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id, status: z.enum(['cancelled','completed','no_show']).optional(), admin_notes: z.string().optional(), cancellation_reason: z.string().optional() })).handler(async ({ data, context }) => {
 await owner(context.supabase); const { id: appointmentId, ...values } = data;
 const clean: {status?: string; admin_notes?: string; cancellation_reason?: string} = {};
 if(values.status !== undefined) clean.status=values.status; if(values.admin_notes !== undefined) clean.admin_notes=values.admin_notes; if(values.cancellation_reason !== undefined) clean.cancellation_reason=values.cancellation_reason;
 const { error } = await context.supabase.from('appointments').update(clean).eq('id',appointmentId).select('id').single(); if(error) throw new Error(error.message); return true;
});
export const reviewPayment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id, approve: z.boolean(), reason: z.string().trim().max(500).optional() })).handler(async ({ data, context }) => {
 await owner(context.supabase);
 if (!data.approve && !data.reason) throw new Error('Indica el motivo del rechazo.');
 const result = data.approve ? await context.supabase.rpc('approve_payment',{p_payment_id:data.id}) : await context.supabase.rpc('reject_payment',{p_payment_id:data.id,p_rejection_reason:data.reason ?? ''});
 if(result.error) throw new Error(result.error.message); return result.data;
});
/** Saves the owner's own confirmation message for the active business; null goes back to the suggested one. */
export const saveConfirmationTemplate = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ template: z.string().trim().min(1).max(2000).nullable() })).handler(async ({ data, context }) => {
 await owner(context.supabase);
 // RLS narrows the settings to the active business, as in loadAdmin.
 const { data: row, error: readError } = await context.supabase.from('business_settings').select('id').limit(1).maybeSingle();
 if (readError) throw new Error(readError.message);
 if (!row) throw new Error('Guarda primero los datos de tu negocio.');
 const { error } = await context.supabase.from('business_settings').update({ confirmation_template: data.template }).eq('id', row.id).select('id').single();
 if (error) throw new Error(error.message); return true;
});
export const viewProof = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ path: text })).handler(async ({ data, context }) => {
 await owner(context.supabase); const { data: result, error } = await context.supabase.storage.from('payment-proofs').createSignedUrl(data.path,60); if(error) throw new Error(error.message); return result.signedUrl;
});
/** Replaces the business base week: new ranges are added before old ones are removed, so a failure never leaves the week empty. */
export const setBusinessWeek = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ hours: z.array(z.object({ weekday: z.number().int().min(0).max(6), opens_at: z.string().regex(/^\d{2}:\d{2}$/), closes_at: z.string().regex(/^\d{2}:\d{2}$/) }).refine(v => v.closes_at > v.opens_at, 'El cierre debe ser posterior a la apertura')).max(28), interval_minutes: z.number().int().min(5).max(480).optional() })).handler(async ({ data, context }) => {
 await owner(context.supabase); const db = context.supabase;
 const current = await db.from('business_hours').select('id,weekday,opens_at,closes_at,interval_minutes').limit(500);
 if (current.error) throw new Error(current.error.message);
 const { add, keep, remove } = diffWeek(current.data ?? [], data.hours);
 const interval_minutes = data.interval_minutes ?? current.data?.[0]?.interval_minutes ?? 30;
 if (add.length) { const added = await db.from('business_hours').insert(add.map(h => ({ ...h, interval_minutes, slot_mode: 'interval', is_active: true }))); if (added.error) throw new Error(added.error.message); }
 if (keep.length) { const kept = await db.from('business_hours').update({ is_active: true, interval_minutes }).in('id', keep); if (kept.error) throw new Error(kept.error.message); }
 if (remove.length) { const removed = await db.from('business_hours').delete().in('id', remove); if (removed.error) throw new Error(removed.error.message); }
 return true;
});
