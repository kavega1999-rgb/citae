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
