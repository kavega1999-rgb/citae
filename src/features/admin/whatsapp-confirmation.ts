import { directionsUrl } from '@/features/business/location';

export type ConfirmationAppointment = {
  id: string;
  status: string;
  start_at: string;
  duration_minutes: number;
  total_amount: number;
  clients: { full_name: string; phone: string } | null;
  appointment_services: { service_name: string }[];
};
export type ConfirmationPayment = { appointment_id: string; status: string; amount: number };
export type ConfirmationSettings = { business_name: string; timezone: string; cancellation_policy: string | null; address?: string | null; maps_url?: string | null; confirmation_template?: string | null };

/** Words the owner can place in their saved message; each is replaced with the data of the appointment being confirmed. */
export const CONFIRMATION_FIELDS = [
  { key: 'nombre', label: 'Nombre del cliente' },
  { key: 'negocio', label: 'Nombre del negocio' },
  { key: 'fecha', label: 'Fecha' },
  { key: 'hora', label: 'Hora' },
  { key: 'servicios', label: 'Servicios' },
  { key: 'duracion', label: 'Duración' },
  { key: 'total', label: 'Total' },
  { key: 'anticipo', label: 'Anticipo recibido' },
  { key: 'saldo', label: 'Saldo por pagar' },
  { key: 'direccion', label: 'Dirección' },
  { key: 'como_llegar', label: 'Cómo llegar' },
  { key: 'politica', label: 'Política de cancelación' },
] as const;
export type ConfirmationField = (typeof CONFIRMATION_FIELDS)[number]['key'];
export type ConfirmationValues = Record<ConfirmationField, string>;
export const CONFIRMATION_TEMPLATE_MAX = 2000;

export const DEFAULT_CONFIRMATION_TEMPLATE = [
  'Hola {nombre},',
  'Tu cita en {negocio} está confirmada.',
  '',
  'Fecha: {fecha}',
  'Hora: {hora}',
  'Servicios: {servicios}',
  '',
  'Total: {total}',
  'Anticipo recibido: {anticipo}',
  'Saldo por pagar: {saldo}',
  '',
  'Dirección: {direccion}',
  'Cómo llegar: {como_llegar}',
].join('\n');

export function whatsappPhone(value: string): string | null {
  const trimmed = value.trim();
  if (!/^[+\d\s().-]+$/.test(trimmed)) return null;
  let digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('00')) digits = digits.slice(2);
  // Local Colombian mobile numbers need their international country code.
  if (digits.length === 10 && digits.startsWith('3')) digits = `57${digits}`;
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

const money = (amount: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount);

/** The data of one appointment for the message. Deposit and balance stay empty when the business took no deposit. */
export function confirmationValues(appointment: ConfirmationAppointment, payments: ConfirmationPayment[], settings: ConfirmationSettings): ConfirmationValues {
  const own = payments.filter(p => p.appointment_id === appointment.id);
  const paid = own.filter(p => p.status === 'approved').reduce((sum, p) => sum + p.amount, 0);
  const date = new Date(appointment.start_at);
  return {
    nombre: appointment.clients?.full_name ?? '',
    negocio: settings.business_name,
    fecha: new Intl.DateTimeFormat('es-CO', { timeZone: settings.timezone, weekday: 'long', day: 'numeric', month: 'long' }).format(date),
    hora: new Intl.DateTimeFormat('es-CO', { timeZone: settings.timezone, hour: 'numeric', minute: '2-digit', hour12: true }).format(date),
    servicios: appointment.appointment_services.map(s => s.service_name).join(', '),
    duracion: `${appointment.duration_minutes} min`,
    total: money(appointment.total_amount),
    anticipo: own.length > 0 ? money(paid) : '',
    saldo: own.length > 0 ? money(Math.max(0, appointment.total_amount - paid)) : '',
    // Arrival details come only from the business address and its own map link, never from private notes or payment instructions.
    direccion: settings.address?.trim() ?? '',
    como_llegar: directionsUrl(settings.address, settings.maps_url) ?? '',
    politica: settings.cancellation_policy?.trim() ?? '',
  };
}

/** Example data for the preview where there is no appointment at hand; it is never sent. */
export function sampleConfirmationValues(settings: ConfirmationSettings): ConfirmationValues {
  const start = new Date(); start.setUTCDate(start.getUTCDate() + 1); start.setUTCHours(15, 0, 0, 0);
  return confirmationValues(
    { id: 'ejemplo', status: 'confirmed', start_at: start.toISOString(), duration_minutes: 60, total_amount: 80000, clients: { full_name: 'María', phone: '' }, appointment_services: [{ service_name: 'Servicio de ejemplo' }] },
    [{ appointment_id: 'ejemplo', status: 'approved', amount: 24000 }],
    settings,
  );
}

/** Fills the owner's message. A line whose data is missing for this appointment is left out instead of showing an empty label. */
export function renderConfirmation(template: string, values: ConfirmationValues): string {
  const known = values as Record<string, string | undefined>;
  const lines: string[] = [];
  for (const line of template.split('\n')) {
    let missing = false;
    const filled = line.replace(/\{([a-z_]+)\}/g, (whole, key: string) => {
      const value = known[key];
      if (value === undefined) return whole;
      if (!value) missing = true;
      return value;
    });
    if (missing) continue;
    if (!filled.trim() && !lines[lines.length - 1]?.trim()) continue;
    lines.push(filled.trimEnd());
  }
  return lines.join('\n').trim();
}

export function buildWhatsAppConfirmation(
  appointment: ConfirmationAppointment,
  payments: ConfirmationPayment[],
  settings: ConfirmationSettings | null,
): { url: string | null; reason: string | null } {
  if (appointment.status !== 'confirmed') return { url: null, reason: 'Disponible cuando la reserva esté confirmada.' };
  const own = payments.filter(p => p.appointment_id === appointment.id);
  const paid = own.filter(p => p.status === 'approved').reduce((sum, p) => sum + p.amount, 0);
  // Businesses without deposits confirm at booking time and have no payment rows.
  if (own.length > 0 && paid <= 0) return { url: null, reason: 'El anticipo aún no está aprobado.' };
  if (!settings) return { url: null, reason: 'Falta la configuración del negocio.' };
  const phone = whatsappPhone(appointment.clients?.phone ?? '');
  if (!phone) return { url: null, reason: 'Revisa el teléfono del cliente; debe ser un número válido.' };
  const template = settings.confirmation_template?.trim() || DEFAULT_CONFIRMATION_TEMPLATE;
  const message = renderConfirmation(template, confirmationValues(appointment, payments, settings));
  return { url: `https://wa.me/${phone}?text=${encodeURIComponent(message)}`, reason: null };
}
