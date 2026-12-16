import { formatInTimeZone } from 'date-fns-tz';
import { es } from 'date-fns/locale';
export function newBookingMessage(input: { clientName: string; startAt: string; timezone: string; services: string[] }) {
  const when = formatInTimeZone(input.startAt, input.timezone, "EEEE d 'de' MMMM, h:mm a", { locale: es });
  return { title: 'Nueva reserva', body: `${input.clientName} agendó ${input.services.join(', ') || 'una cita'} para el ${when}.` };
}

export function proofReceivedMessage(input: { clientName: string; amount: number; startAt: string; timezone: string }) {
  const when = formatInTimeZone(input.startAt, input.timezone, "EEEE d 'de' MMMM, h:mm a", { locale: es });
  const amount = input.amount > 0 ? ` de $${new Intl.NumberFormat('es-CO').format(input.amount)}` : '';
  return { title: 'Comprobante recibido', body: `${input.clientName} envió el comprobante del anticipo${amount} para su cita del ${when}. Toca para revisarlo.` };
}
