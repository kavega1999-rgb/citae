import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

export type SettingsValues = {
  business_name: string; timezone: string; currency: 'COP'; requires_deposit: boolean; deposit_percentage: number;
  buffer_minutes: number; hold_minutes: number; cancellation_policy: string | null; allow_client_cancellation: boolean; cancellation_notice_hours: number; contact_whatsapp: string | null; address: string | null; maps_url: string | null; payment_instructions: string | null;
  nequi_number: string | null; daviplata_number: string | null; bank_name: string | null; account_type: string | null; account_number: string | null; account_holder: string | null; breb_key: string | null;
};
/** Deposit channels the owner switches on; only the chosen ones ask for their details. */
export const PAYMENT_CHOICES = [['nequi', 'Nequi'], ['daviplata', 'Daviplata'], ['breb', 'Llave Bre-B'], ['bank', 'Cuenta bancaria']] as const;
type Choice = typeof PAYMENT_CHOICES[number][0];
type Row = Partial<Omit<SettingsValues, 'currency'>> & { id?: string; currency?: string };
const ZONES = ['America/Bogota', 'America/Mexico_City', 'America/Lima', 'America/Guayaquil', 'America/Caracas', 'America/Santiago', 'America/Argentina/Buenos_Aires', 'America/New_York', 'Europe/Madrid'];
const txt = (v: FormDataEntryValue | null) => { const s = String(v ?? '').trim(); return s || null; };

function Block({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return <details open={title === "Datos generales"} className="mb-3 rounded-xl border border-border bg-card p-4 sm:p-5">
    <summary className="cursor-pointer font-display text-base">{title}</summary>
    {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
    <div className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">{children}</div>
  </details>;
}
const Field = ({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) => <label className={`block text-sm ${wide ? 'sm:col-span-2' : ''}`}>{label}<div className="mt-2">{children}</div></label>;

export function BusinessSettingsForm({ row, busy, onSave }: { row: Row | null; busy: boolean; onSave: (id: string | undefined, values: SettingsValues) => Promise<void> }) {
  const [deposit, setDeposit] = useState(row?.requires_deposit ?? true);
  const [picked, setPicked] = useState<Choice[]>(() => PAYMENT_CHOICES.map(c => c[0]).filter(c => Boolean((c === 'nequi' ? row?.nequi_number : c === 'daviplata' ? row?.daviplata_number : c === 'breb' ? row?.breb_key : row?.account_number)?.trim())));
  const [missing, setMissing] = useState(false);
  const [selfCancel, setSelfCancel] = useState(row?.allow_client_cancellation ?? true);
  const has = (c: Choice) => picked.includes(c);
  return <form className="mt-8" onSubmit={e => {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    if (deposit && !picked.length) { setMissing(true); return; }
    setMissing(false);
    const pay = (c: Choice, name: string) => has(c) ? txt(f.get(name)) : null;
    void onSave(row?.id, {
      business_name: String(f.get('business_name')).trim(), timezone: String(f.get('timezone')), currency: 'COP', requires_deposit: deposit,
      deposit_percentage: deposit ? Number(f.get('deposit_percentage')) : (row?.deposit_percentage ?? 30), hold_minutes: deposit ? Number(f.get('hold_minutes')) : (row?.hold_minutes ?? 60),
      buffer_minutes: Number(f.get('buffer_minutes')), contact_whatsapp: txt(f.get('contact_whatsapp')), address: txt(f.get('address')), maps_url: txt(f.get('maps_url')), cancellation_policy: txt(f.get('cancellation_policy')),
      allow_client_cancellation: selfCancel, cancellation_notice_hours: selfCancel ? Number(f.get('cancellation_notice_hours')) : (row?.cancellation_notice_hours ?? 0),
      payment_instructions: deposit ? txt(f.get('payment_instructions')) : row?.payment_instructions ?? null,
      nequi_number: deposit ? pay('nequi', 'nequi_number') : row?.nequi_number ?? null, daviplata_number: deposit ? pay('daviplata', 'daviplata_number') : row?.daviplata_number ?? null,
      breb_key: deposit ? pay('breb', 'breb_key') : row?.breb_key ?? null,
      bank_name: deposit ? pay('bank', 'bank_name') : row?.bank_name ?? null, account_type: deposit ? pay('bank', 'account_type') : row?.account_type ?? null,
      account_number: deposit ? pay('bank', 'account_number') : row?.account_number ?? null, account_holder: deposit ? pay('bank', 'account_holder') : row?.account_holder ?? null,
    });
  }}>
    <h2 className="mb-4 font-display text-2xl">Datos y reservas</h2>
    <Block title="Datos generales" hint="Nombre, contacto y ubicación: así te ven tus clientes al reservar.">
      <Field label="Nombre del negocio" wide><Input name="business_name" required maxLength={150} defaultValue={row?.business_name ?? ''} /></Field>
      <Field label="WhatsApp del negocio (opcional)" wide><Input name="contact_whatsapp" type="tel" inputMode="tel" minLength={7} maxLength={30} pattern="[+0-9 ().\-]+" title="Solo números, espacios y el signo +" defaultValue={row?.contact_whatsapp ?? ''} placeholder="Ej.: 300 123 4567" /><span className="mt-1.5 block text-xs text-muted-foreground">Tus clientes verán un botón para escribirte desde la página de reservas.</span></Field>
      <Field label="Dirección del local (opcional)" wide><Input name="address" minLength={3} maxLength={200} autoComplete="street-address" defaultValue={row?.address ?? ''} placeholder="Ej.: Calle 72 # 45-10, local 2, Barranquilla" /><span className="mt-1.5 block text-xs text-muted-foreground">Tus clientes verán el mapa y el botón «Cómo llegar» en tu página de reservas.</span></Field>
      <Field label="Enlace de Google Maps (opcional)" wide><Input name="maps_url" type="url" inputMode="url" maxLength={500} pattern="https://(maps\.app\.goo\.gl|goo\.gl|www\.google\.com|google\.com|maps\.google\.com)/.*" title="Pega el enlace que te da Google Maps al tocar «Compartir»" defaultValue={row?.maps_url ?? ''} placeholder="https://maps.app.goo.gl/…" /><span className="mt-1.5 block text-xs text-muted-foreground">Lo abre el botón «Cómo llegar» con el punto exacto de tu local. El mapa de tu página se arma con la dirección escrita arriba.</span></Field>
      <Field label="Zona horaria"><select name="timezone" defaultValue={row?.timezone ?? 'America/Bogota'} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm">{[...new Set([row?.timezone ?? 'America/Bogota', ...ZONES])].map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select></Field>
      <Field label="Moneda"><Input value="COP · Peso colombiano" disabled readOnly /></Field>
    </Block>
    <Block title="Agenda" hint="Tiempo libre que se deja después de cada cita.">
      <Field label="Margen entre citas (minutos)"><Input name="buffer_minutes" type="number" min={0} required defaultValue={row?.buffer_minutes ?? 15} /></Field>
      <label className="flex items-center justify-between gap-4 rounded-md border border-border p-4 sm:col-span-2">
        <span><span className="block text-sm font-medium">El cliente puede cancelar su cita</span><span className="block text-xs text-muted-foreground">{selfCancel ? 'Verá el botón «Cancelar cita» en su reserva y te llegará un aviso.' : 'Para cancelar tendrá que escribirte.'}</span></span>
        <Switch checked={selfCancel} onCheckedChange={setSelfCancel} aria-label="El cliente puede cancelar su cita" />
      </label>
      {selfCancel && <Field label="Puede cancelar hasta"><select name="cancellation_notice_hours" defaultValue={String(row?.cancellation_notice_hours ?? 0)} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm">{[...new Set([0, 1, 2, 3, 6, 12, 24, 48, 72, row?.cancellation_notice_hours ?? 0])].sort((a, b) => a - b).map(h => <option key={h} value={h}>{h === 0 ? 'La hora de la cita' : h % 24 === 0 ? `${h / 24} día${h === 24 ? '' : 's'} antes` : `${h} hora${h === 1 ? '' : 's'} antes`}</option>)}</select></Field>}
      <Field label="Política de cancelación (texto para el cliente)" wide><Textarea name="cancellation_policy" defaultValue={row?.cancellation_policy ?? ''} placeholder="Ej.: avisa con 24 horas de anticipación." /></Field>
    </Block>
    <Block title="Anticipo" hint="Pide un pago parcial para asegurar la cita.">
      <label className="flex items-center justify-between gap-4 rounded-md border border-border p-4 sm:col-span-2">
        <span><span className="block text-sm font-medium">Pedir anticipo al reservar</span><span className="block text-xs text-muted-foreground">{deposit ? 'La cita se confirma al aprobar el comprobante.' : 'La cita queda confirmada al reservar y se paga en el negocio.'}</span></span>
        <Switch checked={deposit} onCheckedChange={setDeposit} aria-label="Pedir anticipo al reservar" />
      </label>
      {deposit && <>
        <Field label="Porcentaje del anticipo (%)"><Input name="deposit_percentage" type="number" min={1} max={100} step="0.01" required defaultValue={row?.deposit_percentage ?? 30} /></Field>
        <Field label="Plazo para pagar (minutos)"><Input name="hold_minutes" type="number" min={1} required defaultValue={row?.hold_minutes ?? 60} /></Field>
        <div role="group" aria-label="Medios de pago del anticipo" className="sm:col-span-2">
          <p className="text-sm font-medium">¿Por dónde recibes el anticipo?</p>
          <p className="mt-1 text-xs text-muted-foreground">Activa uno o varios. Tu cliente elige entre los que actives.</p>
          <ul className="mt-3 space-y-2">{PAYMENT_CHOICES.map(([id, label]) => <li key={id} className={`rounded-xl border p-3 transition-colors ${has(id) ? 'border-primary bg-accent/40' : 'border-border bg-background'}`}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <span className="min-w-0 text-sm font-medium">{label}</span>
              <Switch checked={has(id)} aria-label={`Recibir por ${label}`} onCheckedChange={on => { setMissing(false); setPicked(p => on ? [...p.filter(v => v !== id), id] : p.filter(v => v !== id)); }} />
            </div>
            {has(id) && id === 'nequi' && <Input className="mt-3" name="nequi_number" aria-label="Número Nequi" placeholder="Número de celular Nequi" inputMode="tel" required maxLength={30} defaultValue={row?.nequi_number ?? ''} />}
            {has(id) && id === 'daviplata' && <Input className="mt-3" name="daviplata_number" aria-label="Número Daviplata" placeholder="Número de celular Daviplata" inputMode="tel" required maxLength={30} defaultValue={row?.daviplata_number ?? ''} />}
            {has(id) && id === 'breb' && <Input className="mt-3" name="breb_key" aria-label="Llave Bre-B" placeholder="Tu llave: celular, cédula, correo o código" required minLength={3} maxLength={100} defaultValue={row?.breb_key ?? ''} />}
            {has(id) && id === 'bank' && <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Input name="bank_name" aria-label="Banco" placeholder="Banco" required defaultValue={row?.bank_name ?? ''} />
              <Input name="account_type" aria-label="Tipo de cuenta" placeholder="Ahorros o corriente" defaultValue={row?.account_type ?? ''} />
              <Input name="account_number" aria-label="Número de cuenta" placeholder="Número de cuenta" required defaultValue={row?.account_number ?? ''} />
              <Input name="account_holder" aria-label="Titular" placeholder="Titular" defaultValue={row?.account_holder ?? ''} />
            </div>}
          </li>)}</ul>
          {missing && <p role="alert" className="mt-3 text-sm text-destructive">Activa al menos un medio de pago o desactiva el anticipo.</p>}
        </div>
        {picked.length > 0 && <Field label="Indicaciones para el cliente (opcional)" wide><Textarea name="payment_instructions" defaultValue={row?.payment_instructions ?? ''} /></Field>}
        <p className="rounded-md bg-accent px-4 py-3 text-sm sm:col-span-2">Tu cliente verá que su reserva se activa cuando verifiques el pago.</p>
      </>}
    </Block>
    <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex lg:bottom-0 justify-end border-t border-border bg-background py-4">{missing && <p role="alert" className="mr-auto self-center text-sm text-destructive">Falta elegir un medio de pago en Anticipo.</p>}<Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar configuración'}</Button></div>
  </form>;
}
