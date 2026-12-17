import { describe, expect, it } from 'vitest';
import { PAID_DAYS, TRIAL_DAYS, accessLabel, accessNotice, accessState, daysLeft, matchesFilter, ownerMessage, parseMyAccess, supportLink } from '@/features/platform/access';
import { directionsUrl, mapEmbedUrl, MAPS_URL_PATTERN } from '@/features/business/location';
import { intervalChoices, intervalLabel } from '@/features/admin/scheduling-utils';
import { buildWhatsAppConfirmation } from '@/features/admin/whatsapp-confirmation';
import { receiptContent } from '@/features/booking/booking-utils';

const now = new Date('2026-12-17T12:00:00Z');
const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000).toISOString();

describe('business access', () => {
  it('offers trials of 15, 20 and 30 days', () => {
    expect([...TRIAL_DAYS]).toEqual([15, 20, 30]);
    expect(PAID_DAYS).toContain(30);
  });
  it('is active while the time lasts and expired once it passes', () => {
    expect(accessState({ blocked: false, expires_at: inDays(15) }, now)).toBe('active');
    expect(accessState({ blocked: false, expires_at: inDays(-1) }, now)).toBe('expired');
    expect(accessState({ blocked: false, expires_at: now.toISOString() }, now)).toBe('expired');
  });
  it('has no limit without an expiry date', () => {
    expect(accessState({ blocked: false, expires_at: null }, now)).toBe('active');
    expect(daysLeft(null, now)).toBeNull();
  });
  it('stays blocked even with time left', () => {
    expect(accessState({ blocked: true, expires_at: inDays(20) }, now)).toBe('blocked');
    expect(accessLabel({ blocked: true, expires_at: inDays(20), plan: 'paid' }, now)).toBe('Bloqueado');
  });
  it('counts the days left rounding up, never below zero', () => {
    expect(daysLeft(inDays(15), now)).toBe(15);
    expect(daysLeft(inDays(0.5), now)).toBe(1);
    expect(daysLeft(inDays(-3), now)).toBe(0);
  });
  it('labels trial and paid businesses', () => {
    expect(accessLabel({ blocked: false, expires_at: inDays(10), plan: 'trial' }, now)).toBe('En prueba');
    expect(accessLabel({ blocked: false, expires_at: inDays(10), plan: 'paid' }, now)).toBe('Pagado');
    expect(accessLabel({ blocked: false, expires_at: inDays(-1), plan: 'paid' }, now)).toBe('Vencido');
  });
  it('warns the owner only in the last 3 days and locks the panel once expired or blocked', () => {
    expect(accessNotice({ state: 'active', plan: 'trial', expires_at: inDays(4) }, now)).toBeNull();
    expect(accessNotice({ state: 'active', plan: 'trial', expires_at: inDays(3) }, now)).toMatchObject({ locked: false, title: 'Te quedan 3 días de tu prueba en Agendo' });
    expect(accessNotice({ state: 'active', plan: 'paid', expires_at: null }, now)).toBeNull();
    expect(accessNotice({ state: 'expired', plan: 'trial', expires_at: inDays(-1) }, now)).toMatchObject({ locked: true, title: 'Tu prueba de Agendo terminó' });
    expect(accessNotice({ state: 'blocked', plan: 'paid', expires_at: inDays(9) }, now)?.locked).toBe(true);
  });
  it('treats an unreadable answer as an active business without privileges', () => {
    expect(parseMyAccess(null)).toEqual({ state: 'active', plan: null, expires_at: null, support_whatsapp: null, is_platform_admin: false });
    expect(parseMyAccess({ state: 'expired', plan: 'trial', is_platform_admin: 'true' })).toMatchObject({ state: 'expired', is_platform_admin: false });
  });
  it('filters the platform list by state', () => {
    const soon = { blocked: false, expires_at: inDays(4), plan: 'trial' }, paid = { blocked: false, expires_at: inDays(40), plan: 'paid' }, gone = { blocked: false, expires_at: inDays(-2), plan: 'trial' };
    expect([soon, paid, gone].filter(b => matchesFilter(b, 'soon', now))).toEqual([soon]);
    expect([soon, paid, gone].filter(b => matchesFilter(b, 'trial', now))).toEqual([soon]);
    expect([soon, paid, gone].filter(b => matchesFilter(b, 'paid', now))).toEqual([paid]);
    expect([soon, paid, gone].filter(b => matchesFilter(b, 'expired', now))).toEqual([gone]);
  });
});

describe('support by WhatsApp', () => {
  it('opens a chat with the support number naming the business', () => {
    const link = supportLink('3045738917', 'Kei Spa');
    expect(link).toContain('https://wa.me/573045738917?text=');
    expect(decodeURIComponent(link ?? '')).toContain('necesito ayuda con mi negocio Kei Spa en Agendo');
    expect(decodeURIComponent(supportLink('3045738917', 'Kei Spa', 'renew') ?? '')).toContain('quiero renovar el acceso de mi negocio Kei Spa');
  });
  it('has no link without a valid number', () => {
    expect(supportLink(null, 'Kei Spa')).toBeNull();
    expect(supportLink('abc', 'Kei Spa')).toBeNull();
  });
  it('tells the business owner where their access stands', () => {
    expect(ownerMessage({ name: 'Kei Spa', blocked: false, expires_at: inDays(2), plan: 'trial' }, now)).toContain('quedan 2 días de tu prueba');
    expect(ownerMessage({ name: 'Kei Spa', blocked: false, expires_at: inDays(-1), plan: 'paid' }, now)).toContain('venció');
  });
});

describe('business location', () => {
  it('uses the owner link for directions and falls back to the address', () => {
    expect(directionsUrl('Calle 72 # 45-10', 'https://maps.app.goo.gl/abc')).toBe('https://maps.app.goo.gl/abc');
    expect(directionsUrl('Calle 72 # 45-10, Barranquilla', null)).toBe('https://www.google.com/maps/search/?api=1&query=Calle%2072%20%23%2045-10%2C%20Barranquilla');
    expect(directionsUrl(' ', null)).toBeNull();
  });
  it('accepts only Google Maps links', () => {
    expect(MAPS_URL_PATTERN.test('https://www.google.com/maps/place/x')).toBe(true);
    expect(MAPS_URL_PATTERN.test('https://evil.example/maps.app.goo.gl/')).toBe(false);
    expect(MAPS_URL_PATTERN.test('http://maps.app.goo.gl/abc')).toBe(false);
    expect(directionsUrl('Calle 1', 'https://evil.example/x')).toContain('google.com/maps/search');
  });
  it('embeds the map only with an address and a key', () => {
    expect(mapEmbedUrl('Calle 72', 'KEY')).toBe('https://www.google.com/maps/embed/v1/place?key=KEY&q=Calle%2072');
    expect(mapEmbedUrl('Calle 72', null)).toBeNull();
    expect(mapEmbedUrl(null, 'KEY')).toBeNull();
  });
  it('adds the address to the client receipt and the WhatsApp confirmation', () => {
    const receipt = receiptContent({ businessName: 'Kei Spa', status: 'confirmed', startAt: inDays(1), timezone: 'America/Bogota', address: 'Calle 72 # 45-10', services: ['Masaje'], total: 90000, deposit: 0, depositApproved: false });
    expect(receipt.rows).toContainEqual(['Dirección', 'Calle 72 # 45-10']);
    const { url } = buildWhatsAppConfirmation({ id: 'a', status: 'confirmed', start_at: inDays(1), duration_minutes: 60, total_amount: 90000, clients: { full_name: 'Ana', phone: '3001234567' }, appointment_services: [{ service_name: 'Masaje' }] }, [], { business_name: 'Kei Spa', timezone: 'America/Bogota', cancellation_policy: null, address: 'Calle 72 # 45-10', maps_url: null });
    const text = decodeURIComponent(url ?? '');
    expect(text).toContain('Dirección: Calle 72 # 45-10');
    expect(text).toContain('Cómo llegar: https://www.google.com/maps/search/');
  });
});

describe('turn interval', () => {
  it('offers the usual attention lengths and keeps a saved custom one', () => {
    expect(intervalChoices()).toEqual([15, 20, 30, 45, 60, 90, 120]);
    expect(intervalChoices(40)).toEqual([15, 20, 30, 40, 45, 60, 90, 120]);
    expect(intervalChoices(30)).toHaveLength(7);
  });
  it('names each interval', () => {
    expect(intervalLabel(20)).toBe('20 minutos');
    expect(intervalLabel(60)).toBe('1 hora');
    expect(intervalLabel(90)).toBe('1 h 30 min');
  });
});
