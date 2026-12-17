import { useCallback, useSyncExternalStore } from 'react';
import { Link } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, Lock, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { accessNotice, supportLink, type MyAccess } from './access';

/** Reads what the panel already loaded for this query key; never fetches on its own. */
function useCached<T>(key: string): T | undefined {
  const client = useQueryClient();
  const subscribe = useCallback((notify: () => void) => client.getQueryCache().subscribe(notify), [client]);
  return useSyncExternalStore(subscribe, () => {
    for (const [, data] of client.getQueriesData<T>({ queryKey: [key] })) if (data) return data;
    return undefined;
  }, () => undefined);
}
/** Support chat link and platform-owner flag for the signed-in owner, once the panel has loaded them. */
export function useSupport() {
  const access = useCached<MyAccess>('my-access'), business = useCached<{ name?: string }>('my-business');
  return { link: supportLink(access?.support_whatsapp, business?.name), admin: access?.is_platform_admin === true };
}

/** Whether the panel found a signed-in account on this device. */
export function useSignedIn() { return !!useCached<{ id: string }>('admin-session'); }

/** Warning in the last days of a trial or plan. */
export function AccessBanner({ access, businessName }: { access: MyAccess; businessName: string }) {
  const notice = accessNotice(access);
  if (!notice || notice.locked) return null;
  const renew = supportLink(access.support_whatsapp, businessName, 'renew');
  return <section role="status" className="mt-4 grid gap-3 rounded-xl border border-warning bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
    <div className="min-w-0"><p className="font-medium">{notice.title}</p><p className="mt-0.5 text-sm text-muted-foreground">{notice.text}</p></div>
    {renew && <Button asChild className="h-11 w-full sm:w-auto"><a href={renew} target="_blank" rel="noopener noreferrer"><LifeBuoy />Escribir a soporte para renovar</a></Button>}
  </section>;
}

/** Shown instead of the panel while the business is expired or blocked. */
export function AccessLocked({ access, businessName, children }: { access: MyAccess; businessName: string; children?: React.ReactNode }) {
  const notice = accessNotice(access), renew = supportLink(access.support_whatsapp, businessName, 'renew');
  return <section className="mx-auto w-full max-w-md py-8 text-center sm:py-12">
    <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-accent text-primary"><Lock /></span>
    <h2 className="mt-5 font-display text-2xl">{notice?.title ?? 'Tu acceso a Agendo está en pausa'}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{businessName}: {notice?.text ?? 'Escríbenos para reactivarlo.'}</p>
    {renew ? <Button asChild className="mt-6 h-12 w-full"><a href={renew} target="_blank" rel="noopener noreferrer"><LifeBuoy />Escribir a soporte para renovar</a></Button> : <p className="mt-6 text-sm">Escribe a soporte de Agendo para renovar.</p>}
    {access.is_platform_admin && <Button asChild variant="outline" className="mt-3 h-11 w-full"><Link to="/superadmin"><ShieldCheck />Panel de control</Link></Button>}
    <div className="mt-6 grid gap-3 border-t border-border pt-6 text-left">{children}</div>
  </section>;
}
