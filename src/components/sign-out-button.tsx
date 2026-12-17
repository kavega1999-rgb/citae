import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

/** Ends the session on this device and returns to the sign-in screen. */
export function SignOutButton({ className, variant = 'outline', iconOnly = false }: { className?: string; variant?: 'outline' | 'ghost'; iconOnly?: boolean }) {
  const queryClient = useQueryClient(), navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  return <Button type="button" variant={variant} size={iconOnly ? 'icon' : 'default'} disabled={busy} {...(className ? { className } : {})} {...(iconOnly ? { 'aria-label': 'Cerrar sesión', title: 'Cerrar sesión' } : {})} onClick={async () => {
    setBusy(true);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut();
      await navigate({ to: '/', replace: true });
    } finally { setBusy(false); }
  }}><LogOut />{iconOnly ? null : 'Cerrar sesión'}</Button>;
}
