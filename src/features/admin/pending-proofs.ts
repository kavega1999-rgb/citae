import { useCallback, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';

/** Deposit proofs the owner still has to approve or reject. */
export const pendingProofs = (payments: { status: string }[]) => payments.filter(p => p.status === 'under_review').length;

/** Reads the count from the data the panel already loaded; never fetches on its own. */
export function usePendingProofs() {
  const client = useQueryClient();
  const subscribe = useCallback((notify: () => void) => client.getQueryCache().subscribe(notify), [client]);
  return useSyncExternalStore(subscribe, () => {
    for (const [, data] of client.getQueriesData<{ payments?: { status: string }[] }>({ queryKey: ['admin-data'] })) if (data?.payments) return pendingProofs(data.payments);
    return 0;
  }, () => 0);
}
