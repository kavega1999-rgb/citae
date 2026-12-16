import { formatInTimeZone } from 'date-fns-tz';
import { es } from 'date-fns/locale';
const money = (n: number) => `$${new Intl.NumberFormat('es-CO').format(n)}`;
const moment = (startAt: string, timezone: string) => formatInTimeZone(startAt, timezone, "EEEE d 'de' MMMM, h:mm a", { locale: es });
/** New-booking alert: says whether the booking still waits for its deposit or is already confirmed. */
export function newBookingMessage(input: { clientName: string; startAt: string; timezone: string; services: string[]; status?: string; depositAmount?: number }) {
  const base = `${input.clientName} agendó ${input.services.join(', ') || 'una cita'} para el ${moment(input.startAt, input.timezone)}.`;
  if (input.status === 'confirmed') return { title: 'Reserva confirmada', body: `${base} La cita quedó reservada por completo.` };
  if (input.status === 'pending_payment' || input.status === 'pending_verification') {
    const amount = input.depositAmount && input.depositAmount > 0 ? ` de ${money(input.depositAmount)}` : '';
    return { title: 'Reserva con anticipo pendiente', body: `${base} Falta el anticipo${amount}; se activa cuando verifiques el pago.` };
  }
  return { title: 'Nueva reserva', body: base };
}

export function proofReceivedMessage(input: { clientName: string; amount: number; startAt: string; timezone: string }) {
  const amount = input.amount > 0 ? ` de ${money(input.amount)}` : '';
  return { title: 'Comprobante recibido', body: `${input.clientName} envió el comprobante del anticipo${amount} para su cita del ${moment(input.startAt, input.timezone)}. Toca para revisarlo.` };
}

export function bookingCancelledMessage(input: { clientName: string; startAt: string; timezone: string }) {
  return { title: 'Cita cancelada por el cliente', body: `${input.clientName} canceló su cita del ${moment(input.startAt, input.timezone)}. Ese horario volvió a quedar libre.` };
}
