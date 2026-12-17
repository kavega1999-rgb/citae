import { describe, expect, it } from 'vitest';
import { buildWhatsAppConfirmation, confirmationValues, renderConfirmation, whatsappPhone, type ConfirmationAppointment } from '@/features/admin/whatsapp-confirmation';

const appointment: ConfirmationAppointment = { id: 'booking-1', status: 'confirmed', start_at: '2026-11-11T19:30:00Z', duration_minutes: 75, total_amount: 100000, clients: { full_name: 'Ana', phone: '300 123 4567' }, appointment_services: [{ service_name: 'Manicura' }, { service_name: 'Pedicura' }] };
const settings = { business_name: 'Negocio de prueba', timezone: 'America/Bogota', cancellation_policy: 'Cancela con 24 horas de anticipación.' };
const payments = [{ appointment_id: 'booking-1', status: 'approved', amount: 30000 }, { appointment_id: 'booking-1', status: 'under_review', amount: 90000 }, { appointment_id: 'other', status: 'approved', amount: 50000 }];
const text = (url: string | null) => new URL(url ?? 'https://wa.me').searchParams.get('text') ?? '';

describe('direct WhatsApp confirmation', () => {
  it('is unavailable until the reservation is confirmed', () => {
    expect(buildWhatsAppConfirmation({ ...appointment, status: 'pending_verification' }, payments, settings).url).toBeNull();
  });
  it('requires an approved deposit', () => {
    expect(buildWhatsAppConfirmation(appointment, [{ appointment_id: 'booking-1', status: 'under_review', amount: 30000 }], settings).url).toBeNull();
  });
  it('uses the client phone and includes the name, local date, time and services, without the timezone name', () => {
    const result = buildWhatsAppConfirmation(appointment, payments, settings);
    expect(result.url).toMatch(/^https:\/\/wa.me\/573001234567\?text=/);
    const message = text(result.url);
    expect(message).toContain('Hola Ana');
    expect(message).toContain('11 de noviembre');
    expect(message).toMatch(/2:30/);
    expect(message).toContain('Servicios: Manicura, Pedicura');
    expect(message).not.toContain('Tratamientos');
    expect(message).not.toContain('America/Bogota');
  });
  it('calculates the balance from approved payments for this booking only', () => {
    const message = text(buildWhatsAppConfirmation(appointment, payments, settings).url);
    expect(message).toMatch(/Total:.*100\.000/);
    expect(message).toMatch(/Anticipo recibido:.*30\.000/);
    expect(message).toMatch(/Saldo por pagar:.*70\.000/);
  });
  it('uses the message the owner saved, filled with the data of the appointment', () => {
    const custom = { ...settings, confirmation_template: 'Hola {nombre} 💖 te espero el {fecha} a las {hora}.\nServicios: {servicios} ({duracion})\n{politica}' };
    const message = text(buildWhatsAppConfirmation(appointment, payments, custom).url);
    expect(message).toContain('Hola Ana 💖 te espero el miércoles, 11 de noviembre a las 2:30');
    expect(message).toContain('Servicios: Manicura, Pedicura (75 min)');
    expect(message).toContain(settings.cancellation_policy);
    expect(message).not.toContain('Total');
  });
  it('leaves out a line whose data is missing and keeps unknown words in braces as written', () => {
    const values = confirmationValues(appointment, [], settings);
    const message = renderConfirmation('Hola {nombre}\n\nAnticipo: {anticipo}\nDirección: {direccion}\n\nGracias {algo}', values);
    expect(message).toBe('Hola Ana\n\nGracias {algo}');
  });
  it('rejects invalid phones and preserves explicit international country codes', () => {
    expect(whatsappPhone('sin teléfono')).toBeNull();
    expect(whatsappPhone('+34 612 345 678')).toBe('34612345678');
    expect(whatsappPhone('0057 300 123 4567')).toBe('573001234567');
    expect(buildWhatsAppConfirmation({ ...appointment, clients: { full_name: 'Ana', phone: '' } }, payments, settings).url).toBeNull();
  });
});
import { buildWhatsAppConfirmation as build2 } from '@/features/admin/whatsapp-confirmation';
import { it as it2, expect as expect2 } from 'vitest';
it2('allows confirmation without deposit when the reservation has no payment', () => {
  const r = build2({ id: 'a', status: 'confirmed', start_at: '2026-11-12T14:00:00Z', duration_minutes: 45, total_amount: 25000, clients: { full_name: 'Test', phone: '3001234567' }, appointment_services: [{ service_name: 'S' }] }, [], { business_name: 'B', timezone: 'America/Bogota', cancellation_policy: null });
  expect2(r.url).toContain('wa.me/573001234567');
  expect2(decodeURIComponent(r.url ?? '')).not.toContain('Anticipo recibido');
});
it2('still blocks when a deposit exists but is not approved', () => {
  expect2(build2({ id: 'a', status: 'confirmed', start_at: '2026-11-12T14:00:00Z', duration_minutes: 45, total_amount: 25000, clients: { full_name: 'T', phone: '3001234567' }, appointment_services: [] }, [{ appointment_id: 'a', status: 'under_review', amount: 1 }], { business_name: 'B', timezone: 'America/Bogota', cancellation_policy: null }).url).toBeNull();
});
