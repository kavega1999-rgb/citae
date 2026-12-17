import { useState } from 'react';
import { MessageCircle, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ConfirmationTemplateEditor } from './confirmation-template-editor';
import { buildWhatsAppConfirmation, confirmationValues, renderConfirmation, type ConfirmationAppointment, type ConfirmationPayment, type ConfirmationSettings } from './whatsapp-confirmation';

export function WhatsAppConfirmationButton({ appointment, payments, settings }: {
  appointment: ConfirmationAppointment;
  payments: ConfirmationPayment[];
  settings: ConfirmationSettings | null;
}) {
  const { url, reason } = buildWhatsAppConfirmation(appointment, payments, settings);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const originalMessage = url ? new URL(url).searchParams.get('text') ?? '' : '';
  return <div className="max-w-full">
    <Button variant="outline" disabled={!url} className="h-auto min-h-9 max-w-full whitespace-normal text-left" title={reason ?? 'Abrir confirmación en WhatsApp'} onClick={() => {
      if (url) { setDraft(originalMessage); setEditing(false); setOpen(true); }
    }}><MessageCircle className="shrink-0" />Enviar confirmación por WhatsApp</Button>
    {reason && appointment.status === 'confirmed' && <p className="mt-1 max-w-xs text-xs text-muted-foreground">{reason}</p>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogTitle>{editing ? 'Mi mensaje de confirmación' : `Confirmación para ${appointment.clients?.full_name ?? ''}`}</DialogTitle>
        <DialogDescription>{editing ? 'Se guarda para todas tus citas.' : `WhatsApp · ${appointment.clients?.phone ?? ''}`}</DialogDescription>
        {editing && settings ? <ConfirmationTemplateEditor template={settings.confirmation_template} values={confirmationValues(appointment, payments, settings)} onCancel={() => setEditing(false)} onSaved={saved => {
          setDraft(renderConfirmation(saved, confirmationValues(appointment, payments, settings)));
          setEditing(false);
        }} /> : <>
          <label className="block text-sm" htmlFor={`whatsapp-message-${appointment.id}`}>Mensaje</label>
          <Textarea id={`whatsapp-message-${appointment.id}`} value={draft} onChange={event => setDraft(event.target.value)} className="min-h-64 resize-y" />
          <p className="text-xs text-muted-foreground">Lo que cambies aquí vale solo para este envío.</p>
          <div className="action-row">
            <Button disabled={!url || !draft.trim()} onClick={() => {
              if (!url || !draft.trim()) return;
              const target = new URL(url);
              target.searchParams.set('text', draft.trim());
              window.open(target.toString(), '_blank', 'noopener,noreferrer');
              setOpen(false);
            }}><MessageCircle />Abrir WhatsApp</Button>
            <Button variant="outline" onClick={() => setEditing(true)}><Pencil />Personalizar mi mensaje</Button>
            <Button variant="ghost" onClick={() => setDraft(originalMessage)}>Restaurar mensaje</Button>
          </div>
        </>}
      </DialogContent>
    </Dialog>
  </div>;
}
