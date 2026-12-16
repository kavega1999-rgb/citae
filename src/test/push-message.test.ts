import { expect, test } from 'vitest';
import { newBookingMessage } from '@/features/notifications/push-message';
test('new booking alert uses business timezone', () => {
  const m = newBookingMessage({ clientName: 'Andrea', startAt: '2026-11-12T20:00:00Z', timezone: 'America/Bogota', services: ['Manicure'] });
  expect(m.body).toBe('Andrea agendó Manicure para el jueves 12 de noviembre, 3:00 PM.');
});
import { proofReceivedMessage } from '@/features/notifications/push-message';
import { proofNoticeText } from '@/features/booking/booking-utils';
import { pendingProofs } from '@/features/admin/pending-proofs';
test('proof alert tells the owner who paid, how much and for which appointment', () => {
  const m = proofReceivedMessage({ clientName: 'Andrea', amount: 30000, startAt: '2026-11-12T20:00:00Z', timezone: 'America/Bogota' });
  expect(m.title).toBe('Comprobante recibido');
  expect(m.body).toBe('Andrea envió el comprobante del anticipo de $30.000 para su cita del jueves 12 de noviembre, 3:00 PM. Toca para revisarlo.');
});
test('client notice to the business names the deposit, services and client without identifiers', () => {
  const text = proofNoticeText({ clientName: ' Andrea ', amount: 30000, startAt: '2026-11-12T20:00:00Z', timezone: 'America/Bogota', services: ['Manicure', 'Pedicure'] });
  expect(text).toContain('comprobante del anticipo de $30.000 para mi cita de Manicure, Pedicure del');
  expect(text).toContain('Mi nombre es Andrea.');
  expect(proofNoticeText({ amount: 0, startAt: '2026-11-12T20:00:00Z', timezone: 'America/Bogota', services: [] })).not.toContain('Mi nombre');
});
test('only proofs under review count as pending for the owner', () => {
  expect(pendingProofs([{ status: 'under_review' }, { status: 'approved' }, { status: 'pending' }, { status: 'under_review' }, { status: 'rejected' }])).toBe(2);
});
import { bookingCancelledMessage } from '@/features/notifications/push-message';
import { bookingHeadline, canClientCancel, cancellationRuleText, receiptContent } from '@/features/booking/booking-utils';
const base = { clientName: 'Andrea', startAt: '2026-11-12T20:00:00Z', timezone: 'America/Bogota' };
test('new booking alert says the deposit is pending when the business asks for one', () => {
  const m = newBookingMessage({ ...base, services: ['Manicure'], status: 'pending_payment', depositAmount: 7500 });
  expect(m.title).toBe('Reserva con anticipo pendiente');
  expect(m.body).toBe('Andrea agendó Manicure para el jueves 12 de noviembre, 3:00 PM. Falta el anticipo de $7.500; se activa cuando verifiques el pago.');
});
test('new booking alert says the booking is complete when no deposit is needed', () => {
  const m = newBookingMessage({ ...base, services: ['Manicure'], status: 'confirmed', depositAmount: 0 });
  expect(m.title).toBe('Reserva confirmada');
  expect(m.body).toContain('La cita quedó reservada por completo.');
});
test('owner is told when a client cancels', () => {
  expect(bookingCancelledMessage(base)).toEqual({ title: 'Cita cancelada por el cliente', body: 'Andrea canceló su cita del jueves 12 de noviembre, 3:00 PM. Ese horario volvió a quedar libre.' });
});
test('client sees pending deposit or full confirmation', () => {
  expect(bookingHeadline('pending_payment').title).toBe('Reserva con anticipo pendiente');
  expect(bookingHeadline('confirmed').title).toBe('Reserva confirmada');
});
test('client cancellation follows the owner rule', () => {
  const start = '2026-11-12T20:00:00Z', now = Date.parse('2026-11-12T10:00:00Z');
  expect(canClientCancel('confirmed', start, { allow_client_cancellation: true, cancellation_notice_hours: 0 }, now)).toBe(true);
  expect(canClientCancel('pending_payment', start, { allow_client_cancellation: true, cancellation_notice_hours: 2 }, now)).toBe(true);
  expect(canClientCancel('confirmed', start, { allow_client_cancellation: true, cancellation_notice_hours: 24 }, now)).toBe(false);
  expect(canClientCancel('confirmed', start, { allow_client_cancellation: false, cancellation_notice_hours: 0 }, now)).toBe(false);
  expect(canClientCancel('cancelled', start, { allow_client_cancellation: true, cancellation_notice_hours: 0 }, now)).toBe(false);
  expect(canClientCancel('confirmed', start, { allow_client_cancellation: true, cancellation_notice_hours: 0 }, Date.parse(start))).toBe(false);
  expect(cancellationRuleText({ allow_client_cancellation: true, cancellation_notice_hours: 24 })).toBe('Puedes cancelar hasta 1 día antes de tu cita.');
  expect(cancellationRuleText({ allow_client_cancellation: true, cancellation_notice_hours: 2 })).toBe('Puedes cancelar hasta 2 horas antes de tu cita.');
});
test('receipt shows the balance and never an access token', () => {
  const r = receiptContent({ businessName: 'Test only', status: 'confirmed', startAt: base.startAt, timezone: base.timezone, clientName: 'Andrea', services: ['Manicure'], total: 25000, deposit: 7500, depositApproved: true });
  expect(r.status).toBe('Reserva confirmada');
  expect(r.rows).toContainEqual(['Anticipo recibido', '$7.500']);
  expect(r.rows).toContainEqual(['Saldo por pagar', '$17.500']);
  const pending = receiptContent({ businessName: 'Test only', status: 'pending_payment', startAt: base.startAt, timezone: base.timezone, services: [], total: 25000, deposit: 7500, depositApproved: false });
  expect(pending.status).toBe('Reserva con anticipo pendiente');
  expect(pending.rows).toContainEqual(['Anticipo por verificar', '$7.500']);
});
