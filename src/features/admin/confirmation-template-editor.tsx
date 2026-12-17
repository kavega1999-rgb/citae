import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { saveConfirmationTemplate } from './admin.functions';
import { CONFIRMATION_FIELDS, CONFIRMATION_TEMPLATE_MAX, DEFAULT_CONFIRMATION_TEMPLATE, renderConfirmation, type ConfirmationValues } from './whatsapp-confirmation';

/** The owner writes their own confirmation message once; it is saved for the business and reused for every appointment. */
export function ConfirmationTemplateEditor({ template, values, onSaved, onCancel }: {
  template: string | null | undefined;
  values: ConfirmationValues;
  onSaved?: (template: string) => void;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(template?.trim() || DEFAULT_CONFIRMATION_TEMPLATE);
  const field = useRef<HTMLTextAreaElement>(null);
  const queryClient = useQueryClient();
  const save = useServerFn(saveConfirmationTemplate);
  const mutation = useMutation({
    mutationFn: (value: string) => save({ data: { template: value === DEFAULT_CONFIRMATION_TEMPLATE ? null : value } }),
    onSuccess: async (_result, value) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-data'] });
      toast.success('Tu mensaje quedó guardado');
      onSaved?.(value);
    },
    onError: error => toast.error(error instanceof Error ? error.message : 'No se pudo guardar el mensaje.'),
  });
  function insert(key: string) {
    const token = `{${key}}`;
    const el = field.current;
    const start = el?.selectionStart ?? text.length, end = el?.selectionEnd ?? text.length;
    setText(text.slice(0, start) + token + text.slice(end));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + token.length, start + token.length); });
  }
  const clean = text.trim();
  return <div className="grid min-w-0 gap-4">
    <p className="text-sm text-muted-foreground">Escribe tu mensaje como quieras. Las palabras entre llaves, como {'{nombre}'}, se cambian solas por los datos de cada cita.</p>
    <label className="grid gap-2 text-sm font-medium">Mi mensaje
      <Textarea ref={field} value={text} maxLength={CONFIRMATION_TEMPLATE_MAX} onChange={event => setText(event.target.value)} className="min-h-56 resize-y font-normal" />
    </label>
    <div>
      <p className="text-xs text-muted-foreground">Toca un dato para añadirlo donde está el cursor</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {CONFIRMATION_FIELDS.map(f => <button key={f.key} type="button" onClick={() => insert(f.key)} className="min-h-9 rounded-full border border-border bg-background px-3 text-xs font-medium hover:bg-accent">{f.label}</button>)}
      </div>
    </div>
    <div>
      <p className="text-xs text-muted-foreground">Así lo recibe tu cliente</p>
      <p data-testid="confirmation-preview" className="mt-2 whitespace-pre-wrap break-words rounded-xl border border-border bg-muted p-3 text-sm">{renderConfirmation(clean, values) || '—'}</p>
    </div>
    <div className="action-row">
      <Button disabled={!clean || mutation.isPending} onClick={() => mutation.mutate(clean)}>{mutation.isPending ? 'Guardando…' : 'Guardar mi mensaje'}</Button>
      <Button type="button" variant="outline" onClick={() => setText(DEFAULT_CONFIRMATION_TEMPLATE)}>Usar mensaje sugerido</Button>
      {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Volver</Button>}
    </div>
  </div>;
}
