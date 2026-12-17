import { whatsappPhone } from '@/features/admin/whatsapp-confirmation';

export type AccessState = 'active' | 'expired' | 'blocked';
export type AccessPlan = 'trial' | 'paid';
export type MyAccess = { state: AccessState; plan: AccessPlan | null; expires_at: string | null; support_whatsapp: string | null; is_platform_admin: boolean };
export type PlatformBusiness = { business_id: string; name: string; slug: string; activity: string; agenda_mode: string; created_at: string; owner_email: string | null; owner_name: string | null; contact_whatsapp: string | null; plan: string; expires_at: string | null; blocked: boolean; notes: string | null; state: string; appointments_total: number; appointments_month: number };

/** Trial lengths the platform owner hands out, in days. */
export const TRIAL_DAYS = [15, 20, 30] as const;
/** Paid periods the platform owner registers, in days. */
export const PAID_DAYS = [30, 90, 180, 365] as const;
/** The owner is warned when this many days or fewer remain. */
export const WARN_DAYS = 3;
/** "Por vencer" in the platform panel. */
export const SOON_DAYS = 5;
const DAY = 86_400_000;

/** Mirrors the database rule: blocked wins, then a past expiry; no expiry means no limit. */
export function accessState(access: { blocked: boolean; expires_at: string | null }, now = new Date()): AccessState {
  if (access.blocked) return 'blocked';
  if (access.expires_at && Date.parse(access.expires_at) <= now.getTime()) return 'expired';
  return 'active';
}
/** Whole days left, rounded up; null without an expiry, 0 once it passed. */
export function daysLeft(expiresAt: string | null, now = new Date()): number | null {
  if (!expiresAt) return null;
  const end = Date.parse(expiresAt);
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.ceil((end - now.getTime()) / DAY));
}
export function accessLabel(access: { blocked: boolean; expires_at: string | null; plan: string }, now = new Date()) {
  const state = accessState(access, now);
  return state === 'blocked' ? 'Bloqueado' : state === 'expired' ? 'Vencido' : access.plan === 'paid' ? 'Pagado' : 'En prueba';
}
export function parseMyAccess(value: unknown): MyAccess {
  const v: Record<string, unknown> = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const state = v['state'], plan = v['plan'];
  return {
    state: state === 'expired' || state === 'blocked' ? state : 'active',
    plan: plan === 'trial' || plan === 'paid' ? plan : null,
    expires_at: typeof v['expires_at'] === 'string' ? v['expires_at'] : null,
    support_whatsapp: typeof v['support_whatsapp'] === 'string' ? v['support_whatsapp'] : null,
    is_platform_admin: v['is_platform_admin'] === true,
  };
}
/** What the owner reads in the panel: nothing while there is time, a warning in the last days, a lock once paused. */
export function accessNotice(access: Pick<MyAccess, 'state' | 'plan' | 'expires_at'>, now = new Date()): { locked: boolean; title: string; text: string } | null {
  if (access.state === 'blocked') return { locked: true, title: 'Tu acceso a Agendo está en pausa', text: 'Este negocio fue pausado. Escríbenos para reactivarlo; tus datos y citas siguen guardados.' };
  if (access.state === 'expired') return { locked: true, title: access.plan === 'paid' ? 'Tu plan de Agendo venció' : 'Tu prueba de Agendo terminó', text: 'Mientras tanto tus clientes no pueden reservar. Escríbenos para renovar; tus datos y citas siguen guardados.' };
  const left = daysLeft(access.expires_at, now);
  if (left === null || left > WARN_DAYS) return null;
  const what = access.plan === 'paid' ? 'tu plan' : 'tu prueba';
  return { locked: false, title: left <= 1 ? `Último día de ${what} en Agendo` : `Te quedan ${left} días de ${what} en Agendo`, text: 'Renueva a tiempo para que tus clientes sigan reservando.' };
}
/** A WhatsApp chat with Agendo support, already saying which business is writing. */
export function supportLink(whatsapp: string | null | undefined, businessName: string | null | undefined, reason: 'help' | 'renew' = 'help'): string | null {
  const phone = whatsapp ? whatsappPhone(whatsapp) : null;
  if (!phone) return null;
  const business = businessName?.trim() ? `mi negocio ${businessName.trim()}` : 'mi negocio';
  const text = reason === 'renew' ? `Hola, quiero renovar el acceso de ${business} en Agendo.` : `Hola, necesito ayuda con ${business} en Agendo.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
/** The message the platform owner sends to a business owner, by where their access stands. */
export function ownerMessage(business: Pick<PlatformBusiness, 'name' | 'blocked' | 'expires_at' | 'plan'>, now = new Date()) {
  const state = accessState(business, now), left = daysLeft(business.expires_at, now), what = business.plan === 'paid' ? 'tu plan' : 'tu prueba';
  if (state === 'expired') return `Hola, te escribo de Agendo. El acceso de ${business.name} venció y tus clientes no pueden reservar. ¿Lo renovamos?`;
  if (state === 'blocked') return `Hola, te escribo de Agendo sobre tu negocio ${business.name}, que está en pausa.`;
  if (left !== null && left <= SOON_DAYS) return `Hola, te escribo de Agendo. A ${business.name} le ${left === 1 ? 'queda 1 día' : `quedan ${left} días`} de ${what}. ¿Lo renovamos para que tus clientes sigan reservando?`;
  return `Hola, te escribo de Agendo sobre tu negocio ${business.name}.`;
}
export const PLATFORM_FILTERS = [['all', 'Todos'], ['soon', 'Por vencer'], ['trial', 'En prueba'], ['paid', 'Pagados'], ['expired', 'Vencidos'], ['blocked', 'Bloqueados']] as const;
export type PlatformFilter = typeof PLATFORM_FILTERS[number][0];
export function matchesFilter(business: Pick<PlatformBusiness, 'blocked' | 'expires_at' | 'plan'>, filter: PlatformFilter, now = new Date()) {
  const state = accessState(business, now), left = daysLeft(business.expires_at, now);
  if (filter === 'all') return true;
  if (filter === 'expired' || filter === 'blocked') return state === filter;
  if (state !== 'active') return false;
  if (filter === 'soon') return left !== null && left <= SOON_DAYS;
  return business.plan === filter;
}
