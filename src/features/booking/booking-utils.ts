export const statusLabel: Record<string,string> = { pending_payment:'Pendiente de pago', pending_verification:'En revisión', confirmed:'Confirmada', completed:'Completada', cancelled:'Cancelada', expired:'Vencida', no_show:'No asistió', pending:'Pendiente', under_review:'En revisión', approved:'Aprobado', rejected:'Rechazado' };
export const paymentMethodLabel: Record<string,string> = { nequi:'Nequi', daviplata:'Daviplata', breb:'Llave Bre-B', bank_transfer:'Transferencia bancaria', cash:'Efectivo', other:'Otro' };
export function localDate(timeZone: string, date = new Date()) { const parts = new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date); return ['year','month','day'].map(t=>parts.find(p=>p.type===t)?.value).join('-'); }
export function formatBookingDate(value: string | null | undefined, timeZone: string) { const d = value ? new Date(value) : null; if (!d || Number.isNaN(d.getTime())) return '—'; return new Intl.DateTimeFormat('es-CO',{timeZone,dateStyle:'medium',timeStyle:'short'}).format(d); }
export function proofExtension(file: {type:string;size:number}) { if(file.size > 5*1024*1024 || file.size <= 0) throw new Error('El archivo debe pesar entre 1 byte y 5 MB.'); const types = {'image/jpeg':'jpg','image/png':'png','application/pdf':'pdf'} as const; if(!(file.type in types)) throw new Error('Selecciona un archivo JPG, PNG o PDF.'); return types[file.type as keyof typeof types]; }

/** Every date (YYYY-MM-DD) of a month given as YYYY-MM. */
export function monthDays(month: string) {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y ?? 0, m ?? 1, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}
export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y ?? 0, (m ?? 1) - 1 + by, 1)).toISOString().slice(0, 7);
}
/** Sunday-based weekday (0–6) of a YYYY-MM-DD date. */
export const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (v: string) => v.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
/** Calendar entries a client can save; never includes access tokens or payment identifiers. */
export function calendarEntry(event: { id: string; title: string; start: string; end: string; details?: string }) {
  const dates = `${stamp(event.start)}/${stamp(event.end)}`;
  const google = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: event.title, dates, ...(event.details ? { details: event.details } : {}) }).toString()}`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agendo//Reservas//ES', 'BEGIN:VEVENT', `UID:${event.id}@citae`, `DTSTAMP:${stamp(event.start)}`, `DTSTART:${stamp(event.start)}`, `DTEND:${stamp(event.end)}`, `SUMMARY:${icsText(event.title)}`, ...(event.details ? [`DESCRIPTION:${icsText(event.details)}`] : []), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return { google, ics };
}

/** Message a client sends the business after uploading the deposit proof; never includes access tokens or payment identifiers. */
export function proofNoticeText(input: { clientName?: string; amount: number; startAt: string; timezone: string; services: string[] }) {
  const amount = input.amount > 0 ? ` de $${new Intl.NumberFormat('es-CO').format(input.amount)}` : '';
  const services = input.services.length ? ` de ${input.services.join(', ')}` : '';
  const lines = [`Hola, acabo de enviar el comprobante del anticipo${amount} para mi cita${services} del ${formatBookingDate(input.startAt, input.timezone)}.`];
  if (input.clientName?.trim()) lines.push(`Mi nombre es ${input.clientName.trim()}.`);
  lines.push('Quedo pendiente de la confirmación de mi reserva.');
  return lines.join('\n');
}

export type CancellationRule = { allow_client_cancellation?: boolean | null; cancellation_notice_hours?: number | null };
/** A client may cancel a live booking only when the business allows it and its own notice (hours before the start) has not passed. */
export function canClientCancel(status: string, startAt: string, rule: CancellationRule | null | undefined, now = Date.now()) {
  const start = Date.parse(startAt);
  if (rule?.allow_client_cancellation === false || Number.isNaN(start)) return false;
  return ['pending_payment', 'pending_verification', 'confirmed'].includes(status) && start > now + Math.max(0, Number(rule?.cancellation_notice_hours ?? 0)) * 3_600_000;
}
/** The business's cancellation rule in the client's words. */
export function cancellationRuleText(rule: CancellationRule | null | undefined) {
  if (rule?.allow_client_cancellation === false) return 'Para cancelar esta cita, escríbele al negocio.';
  const hours = Math.max(0, Number(rule?.cancellation_notice_hours ?? 0));
  if (!hours) return 'Puedes cancelar hasta la hora de tu cita.';
  return hours % 24 === 0 ? `Puedes cancelar hasta ${hours / 24} día${hours === 24 ? '' : 's'} antes de tu cita.` : `Puedes cancelar hasta ${hours} hora${hours === 1 ? '' : 's'} antes de tu cita.`;
}
/** What the client reads right after booking: whether the appointment is fully reserved or still waits for its deposit. */
export function bookingHeadline(status: string) {
  if (status === 'confirmed') return { title: 'Reserva confirmada', text: 'Tu cita quedó reservada por completo. Te esperamos.' };
  if (status === 'pending_payment') return { title: 'Reserva con anticipo pendiente', text: 'Tu reserva aún no está activa: paga el anticipo y envía el comprobante. Se activa cuando el negocio verifique tu pago.' };
  if (status === 'pending_verification') return { title: 'Anticipo en revisión', text: 'Recibimos tu comprobante. Tu reserva se activa cuando el negocio verifique tu pago.' };
  if (status === 'cancelled') return { title: 'Cita cancelada', text: 'Esta cita fue cancelada y su horario quedó libre. Si ya habías pagado el anticipo, acuerda la devolución con el negocio.' };
  if (status === 'expired') return { title: 'Reserva vencida', text: 'Se venció el plazo para pagar el anticipo. Puedes hacer una nueva reserva.' };
  return { title: 'Tu reserva', text: '' };
}
const pesos = (n: number) => `$${new Intl.NumberFormat('es-CO').format(n)}`;
/** Text of the downloadable booking receipt image; never includes access tokens or payment identifiers. */
export function receiptContent(input: { businessName: string; status: string; startAt: string; timezone: string; clientName?: string; professionalName?: string; address?: string | null; services: string[]; total: number; deposit: number; depositApproved: boolean }) {
  const rows: [string, string][] = [];
  if (input.clientName?.trim()) rows.push(['Cliente', input.clientName.trim()]);
  rows.push(['Fecha y hora', formatBookingDate(input.startAt, input.timezone)]);
  if (input.professionalName) rows.push(['Con', input.professionalName]);
  if (input.address?.trim()) rows.push(['Dirección', input.address.trim()]);
  if (input.services.length) rows.push(['Servicios', input.services.join(', ')]);
  rows.push(['Total', pesos(input.total)]);
  if (input.deposit > 0) {
    rows.push([input.depositApproved ? 'Anticipo recibido' : 'Anticipo por verificar', pesos(input.deposit)]);
    rows.push([input.depositApproved ? 'Saldo por pagar' : 'Saldo tras el anticipo', pesos(Math.max(0, input.total - input.deposit))]);
  } else rows.push(['Pago', 'En el establecimiento']);
  return { business: input.businessName, title: 'Comprobante de reserva', status: bookingHeadline(input.status).title, confirmed: input.status === 'confirmed', rows };
}
