import { createServerFn } from '@tanstack/react-start';
import { getCookie, getRequestIP, setCookie, setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { addSaved, parseSaved, phoneDigits, savedCookieName, serializeSaved, type FoundBookings, type MyBooking } from './my-bookings';

const token = z.string().regex(/^[a-f0-9]{64}$/);
// sameSite none: the preview runs in an iframe, which drops Lax cookies. No function here changes a booking by cookie alone.
const cookieOptions = { httpOnly: true, secure: true, sameSite: 'none' as const, path: '/', maxAge: 60 * 60 * 24 * 400 };
type Row = Record<string, unknown>;
const asRow = (v: unknown): Row | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Row) : null);

/** Public: remembers a reservation on this device only after its secret token proved valid. */
export const rememberBooking = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ appointmentId: z.string().uuid(), token }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: found, error } = await supabaseAdmin.rpc('get_public_appointment', { p_appointment_id: data.appointmentId, p_token: data.token });
    const booking = error ? null : asRow(found);
    const businessId = typeof booking?.['business_id'] === 'string' ? booking['business_id'] : '';
    if (!z.string().uuid().safeParse(businessId).success) return false;
    const name = savedCookieName(businessId);
    setCookie(name, serializeSaved(addSaved(parseSaved(getCookie(name)), { id: data.appointmentId, token: data.token })), cookieOptions);
    return true;
  });

/** Public: the reservations this device remembers for one business. Never returns access tokens. */
export const listMyBookings = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ businessId: z.string().uuid() }))
  .handler(async ({ data }): Promise<MyBooking[]> => {
    setResponseHeader('Cache-Control', 'no-store');
    const saved = parseSaved(getCookie(savedCookieName(data.businessId)));
    if (!saved.length) return [];
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const rows = await Promise.all(saved.map(async (b): Promise<MyBooking | null> => {
      const { data: found, error } = await supabaseAdmin.rpc('get_public_appointment', { p_appointment_id: b.id, p_token: b.token });
      const v = error ? null : asRow(found);
      if (!v || v['business_id'] !== data.businessId || typeof v['start_at'] !== 'string') return null;
      const services = Array.isArray(v['services']) ? v['services'].map(s => String(asRow(s)?.['name'] ?? '')).filter(Boolean) : [];
      return { id: b.id, status: String(v['status'] ?? ''), startAt: v['start_at'], professionalName: typeof v['professional_name'] === 'string' ? v['professional_name'] : null, services, total: Number(v['total_amount'] ?? 0) };
    }));
    return rows.filter((r): r is MyBooking => r !== null);
  });

/** Public: hands this device the access to one of its own remembered reservations, so the client can manage it. */
export const openMyBooking = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ businessId: z.string().uuid(), appointmentId: z.string().uuid() }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const saved = parseSaved(getCookie(savedCookieName(data.businessId))).find(b => b.id === data.appointmentId);
    if (!saved) throw new Error('No encontramos esta cita en este dispositivo.');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: found, error } = await supabaseAdmin.rpc('get_public_appointment', { p_appointment_id: saved.id, p_token: saved.token });
    const v = error ? null : asRow(found);
    if (!v || v['business_id'] !== data.businessId) throw new Error('No pudimos abrir esta cita.');
    const payment = asRow(v['payment']);
    return { appointment_id: saved.id, access_token: saved.token, payment_id: '', payment_amount: Number(payment?.['amount'] ?? 0), total_amount: Number(v['total_amount'] ?? 0), payment_deadline_at: typeof v['payment_deadline_at'] === 'string' ? v['payment_deadline_at'] : '' };
  });

/** Public: read-only search of one business's appointments by the client's WhatsApp number, for a client on another device.
 * It returns no names, ids, tokens or payment details and grants no access: every change still needs the reservation token. */
export const searchBookings = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ businessId: z.string().uuid(), phone: z.string().max(30).refine(v => { const n = phoneDigits(v).length; return n >= 10 && n <= 15; }, 'Escribe tu número de WhatsApp completo.') }))
  .handler(async ({ data }): Promise<FoundBookings> => {
    setResponseHeader('Cache-Control', 'no-store');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // The database limits how many searches one origin may run, so numbers cannot be tried in bulk.
    const { data: found, error } = await supabaseAdmin.rpc('search_public_appointments', { p_business_id: data.businessId, p_phone: phoneDigits(data.phone), p_caller: getRequestIP({ xForwardedFor: true }) ?? '' });
    const v = error ? null : asRow(found);
    if (!v) throw new Error('No pudimos buscar tus citas. Inténtalo de nuevo.');
    if (v['status'] === 'locked') return { locked: true, bookings: [] };
    const items = Array.isArray(v['items']) ? v['items'] : [];
    const bookings = items.flatMap((item, i): MyBooking[] => {
      const r = asRow(item);
      if (!r || typeof r['start_at'] !== 'string') return [];
      return [{ id: `found-${i}`, status: String(r['status'] ?? ''), startAt: r['start_at'], professionalName: typeof r['professional_name'] === 'string' ? r['professional_name'] : null, services: Array.isArray(r['services']) ? r['services'].map(String).filter(Boolean) : [], total: Number(r['total_amount'] ?? 0) }];
    });
    return { locked: false, bookings };
  });
