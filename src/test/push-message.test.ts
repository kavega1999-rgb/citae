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
