import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type SettingsRow = Database["public"]["Functions"]["get_public_booking_settings"]["Returns"][number];
type PaymentField = "payment_instructions" | "nequi_number" | "daviplata_number" | "bank_name" | "account_type" | "account_number" | "account_holder" | "breb_key";
export type PublicBookingSettings = Omit<SettingsRow, PaymentField | "contact_whatsapp"> & {
  [K in PaymentField | "contact_whatsapp"]: string | null;
};

/** Shown wherever the client chooses or makes the deposit payment. */
export const ACTIVATION_NOTICE = "Tu reserva se activa cuando el negocio verifique tu pago.";

export async function fetchPublicBookingSettings(slug?: string): Promise<PublicBookingSettings | null> {
  const { data, error } = slug ? await supabase.rpc("get_public_booking_settings", { p_business_slug: slug }) : await supabase.rpc("get_public_booking_settings");
  if (error) throw error;
  return data?.[0] ?? null;
}

export function configuredPaymentMethods(settings: PublicBookingSettings) {
  return [
    settings.nequi_number?.trim() ? { id: "nequi", name: "Nequi", details: [settings.nequi_number], copy: settings.nequi_number.trim() } : null,
    settings.daviplata_number?.trim() ? { id: "daviplata", name: "Daviplata", details: [settings.daviplata_number], copy: settings.daviplata_number.trim() } : null,
    settings.breb_key?.trim() ? { id: "breb", name: "Llave Bre-B", details: [settings.breb_key], copy: settings.breb_key.trim() } : null,
    settings.bank_name?.trim() && settings.account_number?.trim()
      ? { id: "bank_transfer", name: settings.bank_name, details: [settings.account_type, settings.account_number, settings.account_holder].filter((value): value is string => Boolean(value?.trim())), copy: settings.account_number.trim() }
      : null,
  ].filter((method) => method !== null);
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  return <Button type="button" variant="outline" size="sm" aria-label={`Copiar dato de ${label}`} onClick={async () => {
    try { await navigator.clipboard.writeText(value); setState("done"); } catch { setState("failed"); }
  }}>{state === "done" ? <Check /> : <Copy />}<span aria-live="polite">{state === "done" ? "Copiado" : state === "failed" ? "Copia manual" : "Copiar"}</span></Button>;
}

// Later booking phases must explicitly enter payment; service selection never reveals identifiers.
export function BookingPaymentSettings({ settings, stage }: { settings: PublicBookingSettings | null; stage: "services" | "date" | "details" | "payment" }) {
  if (stage !== "payment") return null;
  if (!settings) return <p role="status" className="text-sm text-muted-foreground">Configuración de pagos no disponible.</p>;
  const methods = configuredPaymentMethods(settings);
  return <section aria-label="Información de pago">
    <h2 className="font-display text-xl">Paga tu anticipo</h2>
    {methods.length ? <dl className="mt-4 space-y-3">{methods.map((method) => <div key={method.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border p-3">
      <div className="min-w-0"><dt className="break-words text-sm font-medium">{method.name}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm text-muted-foreground">{method.details.join(" · ")}</dd></div>
      <CopyButton value={method.copy} label={method.name} />
    </div>)}</dl> : <p className="mt-4 text-sm text-muted-foreground">No hay métodos de pago configurados.</p>}
    {settings.payment_instructions?.trim() && <p className="mt-4 whitespace-pre-wrap break-words text-sm text-muted-foreground">{settings.payment_instructions}</p>}
  </section>;
}
