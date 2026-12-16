import type { supabaseAdmin } from '@/integrations/supabase/client.server';
import { bookingCancelledMessage, proofReceivedMessage } from './push-message';

type Db = typeof supabaseAdmin;
export type PushNotice = { title: string; body: string; tag: string; url: string };

/** Sends one alert to every device the business owner registered; removes devices that no longer exist. */
export async function sendBusinessPush(db: Db, businessId: string, notice: PushNotice) {
  const { data: subs } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('business_id', businessId);
  if (!subs?.length) return 0;
  const { buildPushPayload } = await import('@block65/webcrypto-web-push');
  const vapid = { subject: 'mailto:notificaciones@citae.app', publicKey: process.env['VAPID_PUBLIC_KEY']!, privateKey: process.env['VAPID_PRIVATE_KEY']! };
  await Promise.allSettled(subs.map(async s => {
    const payload = await buildPushPayload({ data: JSON.stringify(notice), options: { ttl: 86400, urgency: 'high' } }, { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } }, vapid);
    const res = await fetch(s.endpoint, payload);
    if (res.status === 404 || res.status === 410) await db.from('push_subscriptions').delete().eq('id', s.id);
  }));
  return subs.length;
}

/** Tells the owner a deposit proof is waiting for review. Call only after the proof was registered. */
export async function notifyProofReceived(db: Db, appointmentId: string, amount: number) {
  const { data: appt } = await db.from('appointments').select('id, business_id, client_id, start_at').eq('id', appointmentId).maybeSingle();
  if (!appt) return 0;
  const { data: settings } = await db.from('business_settings').select('timezone').eq('business_id', appt.business_id).maybeSingle();
  const { data: client } = await db.from('clients').select('full_name').eq('id', appt.client_id).maybeSingle();
  const msg = proofReceivedMessage({ clientName: client?.full_name ?? 'Un cliente', amount, startAt: appt.start_at, timezone: settings?.timezone ?? 'America/Bogota' });
  return sendBusinessPush(db, appt.business_id, { ...msg, tag: `proof-${appt.id}`, url: '/pagos' });
}

/** Tells the owner a client cancelled their own appointment. Call only after the cancellation was saved. */
export async function notifyBookingCancelled(db: Db, appointmentId: string) {
  const { data: appt } = await db.from('appointments').select('id, business_id, client_id, start_at').eq('id', appointmentId).maybeSingle();
  if (!appt) return 0;
  const { data: settings } = await db.from('business_settings').select('timezone').eq('business_id', appt.business_id).maybeSingle();
  const { data: client } = await db.from('clients').select('full_name').eq('id', appt.client_id).maybeSingle();
  const msg = bookingCancelledMessage({ clientName: client?.full_name ?? 'Un cliente', startAt: appt.start_at, timezone: settings?.timezone ?? 'America/Bogota' });
  return sendBusinessPush(db, appt.business_id, { ...msg, tag: `cancel-${appt.id}`, url: '/reservas' });
}
