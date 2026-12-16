/** A client's own reservations remembered on their device, per business, in an httpOnly cookie the page scripts cannot read. */
export type SavedBooking = { id: string; token: string };
export type MyBooking = { id: string; status: string; startAt: string; professionalName: string | null; services: string[]; total: number };
export const MAX_SAVED = 20;
/** Result of the read-only search by WhatsApp number; `locked` means too many searches in a short time. */
export type FoundBookings = { locked: boolean; bookings: MyBooking[] };
export const phoneDigits = (value: string) => value.replace(/\D/g, '');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, TOKEN = /^[a-f0-9]{64}$/;
export const savedCookieName = (businessId: string) => `agendo-citas-${businessId}`;
/** Cookie text is `id.token` pairs joined by `~`; anything malformed is dropped. */
export function parseSaved(raw: string | null | undefined): SavedBooking[] {
  return (raw ?? '').split('~').flatMap(pair => {
    const [id, token] = pair.split('.');
    return id && token && UUID.test(id) && TOKEN.test(token) ? [{ id, token }] : [];
  }).slice(0, MAX_SAVED);
}
export const serializeSaved = (list: SavedBooking[]) => list.map(b => `${b.id}.${b.token}`).join('~');
/** Newest first, one entry per reservation, never more than MAX_SAVED. */
export const addSaved = (list: SavedBooking[], entry: SavedBooking) => [entry, ...list.filter(b => b.id !== entry.id)].slice(0, MAX_SAVED);
const LIVE = ['pending_payment', 'pending_verification', 'confirmed'];
/** Upcoming: still active and not started yet, soonest first. Everything else is history, newest first. */
export function splitBookings(list: MyBooking[], now = Date.now()) {
  const isUpcoming = (b: MyBooking) => LIVE.includes(b.status) && Date.parse(b.startAt) > now;
  const byStart = (a: MyBooking, b: MyBooking) => Date.parse(a.startAt) - Date.parse(b.startAt);
  return { upcoming: list.filter(isUpcoming).sort(byStart), past: list.filter(b => !isUpcoming(b)).sort((a, b) => byStart(b, a)) };
}
