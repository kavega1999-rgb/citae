import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { KeyRound, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { deleteAccount, setAccountPassword } from './platform.functions';

const errorText = (e: unknown) => e instanceof Error ? e.message : 'No se pudo completar la operación.';
/** Deleting needs the account's email typed exactly, so it never happens by a slip of the finger. */
export const confirmsDeletion = (typed: string, email: string) => !!email && typed.trim().toLowerCase() === email.trim().toLowerCase();

/** Platform owner's actions on one account: set a new password, or delete it with its businesses. */
export function AccountActions({ userId, email, businesses }: { userId: string; email: string; businesses: number }) {
  const qc = useQueryClient(), changePassword = useServerFn(setAccountPassword), remove = useServerFn(deleteAccount);
  const [open, setOpen] = useState<'password' | 'delete' | null>(null), [busy, setBusy] = useState(false);
  const [password, setPassword] = useState(''), [typed, setTyped] = useState('');
  const close = () => { setOpen(null); setPassword(''); setTyped(''); };
  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try { await action(); toast.success(done); close(); await qc.invalidateQueries({ queryKey: ['platform'] }); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  }
  return <div className="action-row">
    <Dialog open={open === 'password'} onOpenChange={v => v ? setOpen('password') : close()}>
      <DialogTrigger asChild><Button variant="outline" size="sm"><KeyRound />Cambiar contraseña</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Nueva contraseña</DialogTitle><DialogDescription>Para <span className="font-medium text-foreground">{email}</span>. Entrégasela a la persona; podrá cambiarla después con «¿Olvidaste tu contraseña?».</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={e => { e.preventDefault(); void run(() => changePassword({ data: { user_id: userId, password } }), 'Contraseña cambiada'); }}>
          <label className="block text-sm">Contraseña nueva<Input className="mt-2" type="text" autoComplete="off" autoCapitalize="none" minLength={8} maxLength={72} required value={password} onChange={e => setPassword(e.target.value)} /></label>
          <p className="text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
          <DialogFooter><Button type="button" variant="outline" onClick={close}>Cancelar</Button><Button type="submit" disabled={busy || password.length < 8}>{busy ? 'Guardando…' : 'Guardar contraseña'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={open === 'delete'} onOpenChange={v => v ? setOpen('delete') : close()}>
      <DialogTrigger asChild><Button variant="ghost" size="sm" className="text-destructive"><Trash2 />Eliminar cuenta</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Eliminar cuenta</DialogTitle><DialogDescription>Se borra <span className="font-medium text-foreground">{email}</span>{businesses > 0 ? ` con ${businesses === 1 ? 'su negocio' : `sus ${businesses} negocios`}, sus clientes, citas y pagos` : ''}. No se puede deshacer.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (confirmsDeletion(typed, email)) void run(() => remove({ data: { user_id: userId } }), 'Cuenta eliminada'); }}>
          <label className="block text-sm">Escribe el correo de la cuenta para confirmar<Input className="mt-2" type="email" autoComplete="off" autoCapitalize="none" required value={typed} onChange={e => setTyped(e.target.value)} /></label>
          <DialogFooter><Button type="button" variant="outline" onClick={close}>Cancelar</Button><Button type="submit" variant="destructive" disabled={busy || !confirmsDeletion(typed, email)}>{busy ? 'Eliminando…' : 'Eliminar cuenta'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>;
}
