import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ rpc: vi.fn(), jar: new Map<string, string>(), options: [] as unknown[] }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc: mock.rpc } }));
vi.mock('@tanstack/react-start/server', () => ({
  getCookie: (name: string) => mock.jar.get(name),
  setCookie: (name: string, value: string, options: unknown) => { mock.jar.set(name, value); mock.options.push(options); },
  setResponseHeader: vi.fn(),
  getRequestIP: () => '203.0.113.7',
}));
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({ inputValidator: (schema: { parse: (v: unknown) => unknown }) => ({ handler: (fn: (v: { data: unknown }) => unknown) => async (input: { data: unknown }) => fn({ data: schema.parse(input.data) }) }) }),
}));
import { listMyBookings, openMyBooking, rememberBooking, searchBookings } from '@/features/booking/my-bookings.functions';
import { MAX_SAVED, addSaved, parseSaved, savedCookieName, serializeSaved, splitBookings } from '@/features/booking/my-bookings';

const business = '4f35c2ea-d77f-4de0-9054-fbffdcd8bd77', other = '313ab4f0-8e65-497a-9ccf-b4ed282f208e';
const id = 'd92080a8-6356-45f1-9e6c-b3592a7ad2d3', token = 'a'.repeat(64);
const row = (businessId = business) => ({ appointment_id: id, business_id: businessId, status: 'confirmed', start_at: '2026-12-20T15:00:00Z', total_amount: 90000, professional_name: 'Profesional de prueba', services: [{ name: 'Servicio de prueba' }], payment: { amount: 27000, status: 'approved' } });
beforeEach(() => { vi.resetAllMocks(); mock.jar.clear(); mock.options.length = 0; });

describe('my bookings on this device', () => {
  it('remembers a reservation only after its token proved valid, in a cookie scripts cannot read', async () => {
    mock.rpc.mockResolvedValueOnce({ data: null, error: { message: 'Reserva no encontrada o token inválido.' } });
    expect(await rememberBooking({ data: { appointmentId: id, token } })).toBe(false);
    expect(mock.jar.size).toBe(0);
    mock.rpc.mockResolvedValueOnce({ data: row(), error: null });
    expect(await rememberBooking({ data: { appointmentId: id, token } })).toBe(true);
    expect(parseSaved(mock.jar.get(savedCookieName(business)))).toEqual([{ id, token }]);
    expect(mock.options[0]).toMatchObject({ httpOnly: true, secure: true });
  });
  it('lists the remembered reservations of this business without their access tokens', async () => {
    mock.jar.set(savedCookieName(business), serializeSaved([{ id, token }]));
    mock.rpc.mockResolvedValue({ data: row(), error: null });
    const list = await listMyBookings({ data: { businessId: business } });
    expect(list).toEqual([{ id, status: 'confirmed', startAt: '2026-12-20T15:00:00Z', professionalName: 'Profesional de prueba', services: ['Servicio de prueba'], total: 90000 }]);
    expect(JSON.stringify(list)).not.toContain(token);
  });
  it('never shows or opens a reservation that belongs to another business', async () => {
    mock.jar.set(savedCookieName(business), serializeSaved([{ id, token }]));
    mock.rpc.mockResolvedValue({ data: row(other), error: null });
    expect(await listMyBookings({ data: { businessId: business } })).toEqual([]);
    await expect(openMyBooking({ data: { businessId: business, appointmentId: id } })).rejects.toThrow();
  });
  it('opens only reservations this device remembers', async () => {
    await expect(openMyBooking({ data: { businessId: business, appointmentId: id } })).rejects.toThrow('No encontramos esta cita en este dispositivo.');
    expect(mock.rpc).not.toHaveBeenCalled();
    mock.jar.set(savedCookieName(business), serializeSaved([{ id, token }]));
    mock.rpc.mockResolvedValue({ data: row(), error: null });
    expect(await openMyBooking({ data: { businessId: business, appointmentId: id } })).toMatchObject({ appointment_id: id, access_token: token, payment_amount: 27000, total_amount: 90000 });
  });
  it('keeps one entry per reservation, newest first, and drops malformed cookie text', () => {
    const second = { id: other, token: 'b'.repeat(64) };
    expect(addSaved(addSaved([{ id, token }], second), { id, token })).toEqual([{ id, token }, second]);
    expect(parseSaved(`${id}.${token}~broken~${other}.short`)).toEqual([{ id, token }]);
    const many = Array.from({ length: MAX_SAVED + 5 }, (_, i) => ({ id: `${String(i).padStart(8, '0')}-6356-45f1-9e6c-b3592a7ad2d3`, token }));
    expect(many.reduce(addSaved, [] as typeof many)).toHaveLength(MAX_SAVED);
  });
  it('separates upcoming active appointments from past, cancelled and expired ones', () => {
    const now = Date.parse('2026-12-16T12:00:00Z'), base = { professionalName: null, services: [], total: 0 };
    const list = [
      { ...base, id: 'later', status: 'confirmed', startAt: '2026-12-20T15:00:00Z' },
      { ...base, id: 'soon', status: 'pending_payment', startAt: '2026-12-17T15:00:00Z' },
      { ...base, id: 'done', status: 'completed', startAt: '2026-12-01T15:00:00Z' },
      { ...base, id: 'cancelled', status: 'cancelled', startAt: '2026-12-19T15:00:00Z' },
      { ...base, id: 'missed', status: 'confirmed', startAt: '2026-12-15T15:00:00Z' },
    ];
    const { upcoming, past } = splitBookings(list, now);
    expect(upcoming.map(b => b.id)).toEqual(['soon', 'later']);
    expect(past.map(b => b.id)).toEqual(['cancelled', 'missed', 'done']);
  });
  it('searches by WhatsApp number read-only: no names, ids or access, and nothing remembered on the device', async () => {
    mock.rpc.mockResolvedValueOnce({ data: { status: 'ok', items: [{ status: 'confirmed', start_at: '2026-12-20T15:00:00Z', total_amount: 90000, professional_name: 'Profesional de prueba', services: ['Servicio de prueba'], client_name: 'No debe salir', appointment_id: id }] }, error: null });
    const result = await searchBookings({ data: { businessId: business, phone: '300 000 0000' } });
    expect(mock.rpc).toHaveBeenCalledWith('search_public_appointments', { p_business_id: business, p_phone: '3000000000', p_caller: '203.0.113.7' });
    expect(result).toEqual({ locked: false, bookings: [{ id: 'found-0', status: 'confirmed', startAt: '2026-12-20T15:00:00Z', professionalName: 'Profesional de prueba', services: ['Servicio de prueba'], total: 90000 }] });
    expect(JSON.stringify(result)).not.toContain(id);
    expect(mock.jar.size).toBe(0);
  });
  it('refuses an incomplete number and reports when too many searches were made', async () => {
    await expect(searchBookings({ data: { businessId: business, phone: '300123' } })).rejects.toThrow();
    expect(mock.rpc).not.toHaveBeenCalled();
    mock.rpc.mockResolvedValueOnce({ data: { status: 'locked', items: [] }, error: null });
    expect(await searchBookings({ data: { businessId: business, phone: '3000000000' } })).toEqual({ locked: true, bookings: [] });
  });
});
