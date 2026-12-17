import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { deleteAppointment } from './admin.functions';

export function DeleteAppointmentButton({ id, clientName, date }: { id: string; clientName: string; date: string }) {
 const [open, setOpen] = useState(false), [confirmation, setConfirmation] = useState('');
 const remove = useServerFn(deleteAppointment), qc = useQueryClient();
 const deletion = useMutation({
  mutationFn: remove,
  onSuccess: async result => {
   setOpen(false);
   if (result.proofsRemoved) toast.success('Cita eliminada definitivamente.');
   else toast.warning('La cita y sus pagos se eliminaron, pero no se pudieron borrar todos los archivos del comprobante. Contacta a soporte.');
   await Promise.all(['admin-data', 'available-slots', 'any-professional-slots', 'reschedule-slots', 'my-bookings', 'public-appointment', 'pending-proofs'].map(key => qc.invalidateQueries({ queryKey: [key] })));
  },
 });
 return <>
  <Button variant="ghost" className="text-destructive" onClick={() => { setConfirmation(''); deletion.reset(); setOpen(true); }}><Trash2/>Eliminar cita</Button>
  <Dialog open={open} onOpenChange={value => { if (!deletion.isPending) setOpen(value); }}>
   <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
    <DialogTitle>Eliminar cita definitivamente</DialogTitle>
    <DialogDescription>Se borrarán esta cita, sus servicios reservados, pagos y comprobantes de Agendo. No quedará como cancelada y no se puede deshacer. El cliente y sus otras citas se conservarán. Esto no devuelve dinero ni borra mensajes o imágenes que ya se hayan enviado o descargado.</DialogDescription>
    <div className="rounded-lg border border-border bg-muted p-3 text-sm"><p className="font-medium break-words">{clientName}</p><p className="mt-1">{date}</p></div>
    <label className="grid gap-2 text-sm">Escribe ELIMINAR para confirmar<Input value={confirmation} onChange={e => setConfirmation(e.target.value)} autoComplete="off" disabled={deletion.isPending}/></label>
    {deletion.isError && <p role="alert" className="text-sm text-destructive">{deletion.error instanceof Error ? deletion.error.message : 'No se pudo eliminar la cita.'}</p>}
    <div className="grid gap-2 sm:grid-cols-2"><Button variant="outline" disabled={deletion.isPending} onClick={() => setOpen(false)}>Volver</Button><Button variant="destructive" disabled={confirmation.trim() !== 'ELIMINAR' || deletion.isPending} onClick={() => deletion.mutate({ data: { id } })}>{deletion.isPending ? 'Eliminando…' : 'Eliminar definitivamente'}</Button></div>
   </DialogContent>
  </Dialog>
 </>;
}