import { useQuery } from '@tanstack/react-query';

/** Deposit proofs the owner still has to approve or reject. */
export const pendingProofs = (payments: { status: string }[]) => payments.filter(p => p.status === 'under_review').length;

/** Reads the count from the data the panel already loaded; never fetches on its own. */
export function usePendingProofs() {
  const session = useQuery<{ id: string } | null>({ queryKey: ['admin-session'], enabled: false });
  const admin = useQuery<{ payments: { status: string }[] }>({ queryKey: ['admin-data', session.data?.id], enabled: false });
  return admin.data ? pendingProofs(admin.data.payments) : 0;
}
