import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

export type SettingsValues = {
  business_name: string; timezone: string; currency: 'COP'; requires_deposit: boolean; deposit_percentage: number;
  buffer_minutes: number; hold_minutes: number; cancellation_policy: string | null; contact_whatsapp: string | null; payment_instructions: string | null;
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
  const has = (c: Choice) => picked.includes(c);
  return <form className="mt-8" onSubmit={e => {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    if (deposit && !picked.length) { setMissing(true); return; }
    setMissing(false);
    const pay = (c: Choice, name: string) => has(c) ? txt(f.get(name)) : null;
    void onSave(row?.id, {
      business_name: String(f.get('business_name')).trim(), timezone: String(f.get('timezone')), currency: 'COP', requires_deposit: deposit,
      deposit_percentage: deposit ? Number(f.get('deposit_percentage')) : (row?.deposit_percentage ?? 30), hold_minutes: deposit ? Number(f.get('hold_minutes')) : (row?.hold_minutes ?? 60),
      buffer_minutes: Number(f.get('buffer_minutes')), contact_whatsapp: txt(f.get('contact_whatsapp')), cancellation_policy: txt(f.get('cancellation_policy')),
      payment_instructions: deposit ? txt(f.get('payment_instructions')) : row?.payment_instructions ?? null,
      nequi_number: deposit ? pay('nequi', 'nequi_number') : row?.nequi_number ?? null, daviplata_number: deposit ? pay('daviplata', 'daviplata_number') : row?.daviplata_number ?? null,
      breb_key: deposit ? pay('breb', 'breb_key') : row?.breb_key ?? null,
      bank_name: deposit ? pay('bank', 'bank_name') : row?.bank_name ?? null, account_type: deposit ? pay('bank', 'account_type') : row?.account_type ?? null,
      account_number: deposit ? pay('bank', 'account_number') : row?.account_number ?? null, account_holder: deposit ? pay('bank', 'account_holder') : row?.account_holder ?? null,
    });
  }}>
    <h2 className="mb-4 font-display text-2xl">Datos y reservas</h2>
    <Block title="Datos generales" hint="Así te ven tus clientes al reservar.">
      <Field label="Nombre del negocio" wide><Input name="business_name" required maxLength={150} defaultValue={row?.business_name ?? ''} /></Field>
      <Field label="WhatsApp del negocio (opcional)" wide><Input name="contact_whatsapp" type="tel" inputMode="tel" minLength={7} maxLength={30} pattern="[+0-9 ().\-]+" title="Solo números, espacios y el signo +" defaultValue={row?.contact_whatsapp ?? ''} placeholder="Ej.: 300 123 4567" /><span className="mt-1.5 block text-xs text-muted-foreground">Tus clientes verán un botón para escribirte desde la página de reservas.</span></Field>
      <Field label="Zona horaria"><select name="timezone" defaultValue={row?.timezone ?? 'America/Bogota'} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm">{[...new Set([row?.timezone ?? 'America/Bogota', ...ZONES])].map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select></Field>
      <Field label="Moneda"><Input value="COP · Peso colombiano" disabled readOnly /></Field>
    </Block>
    <Block title="Agenda" hint="Tiempo libre que se deja después de cada cita.">
      <Field label="Margen entre citas (minutos)"><Input name="buffer_minutes" type="number" min={0} required defaultValue={row?.buffer_minutes ?? 15} /></Field>
      <Field label="Política de cancelación" wide><Textarea name="cancellation_policy" defaultValue={row?.cancellation_policy ?? ''} placeholder="Ej.: avisa con 24 horas de anticipación." /></Field>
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
          <p className="mt-1 text-xs text-muted-foreground">Toca uno o varios. Tu cliente elige entre los que actives.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{PAYMENT_CHOICES.map(([id, label]) => <button type="button" key={id} aria-pressed={has(id)} onClick={() => { setMissing(false); setPicked(p => p.includes(id) ? p.filter(v => v !== id) : [...p, id]); }} className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${has(id) ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:border-primary'}`}>{has(id) && <Check size={16} className="shrink-0" />}{label}</button>)}</div>
          {missing && <p role="alert" className="mt-3 text-sm text-destructive">Elige al menos un medio de pago o desactiva el anticipo.</p>}
        </div>
        {has('nequi') && <Field label="Número Nequi"><Input name="nequi_number" inputMode="tel" required maxLength={30} defaultValue={row?.nequi_number ?? ''} /></Field>}
        {has('daviplata') && <Field label="Número Daviplata"><Input name="daviplata_number" inputMode="tel" required maxLength={30} defaultValue={row?.daviplata_number ?? ''} /></Field>}
        {has('breb') && <Field label="Llave Bre-B" wide><Input name="breb_key" required minLength={3} maxLength={100} defaultValue={row?.breb_key ?? ''} placeholder="Celular, cédula, correo o código" /></Field>}
        {has('bank') && <>
          <Field label="Banco"><Input name="bank_name" required defaultValue={row?.bank_name ?? ''} /></Field>
          <Field label="Tipo de cuenta"><Input name="account_type" defaultValue={row?.account_type ?? ''} placeholder="Ahorros o corriente" /></Field>
          <Field label="Número de cuenta"><Input name="account_number" required defaultValue={row?.account_number ?? ''} /></Field>
          <Field label="Titular"><Input name="account_holder" defaultValue={row?.account_holder ?? ''} /></Field>
        </>}
        {picked.length > 0 && <Field label="Indicaciones para el cliente (opcional)" wide><Textarea name="payment_instructions" defaultValue={row?.payment_instructions ?? ''} /></Field>}
        <p className="rounded-md bg-accent px-4 py-3 text-sm sm:col-span-2">Tu cliente verá que su reserva se activa cuando verifiques el pago.</p>
      </>}
    </Block>
    <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex lg:bottom-0 justify-end border-t border-border bg-background py-4">{missing && <p role="alert" className="mr-auto self-center text-sm text-destructive">Falta elegir un medio de pago en Anticipo.</p>}<Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar configuración'}</Button></div>
  </form>;
}
