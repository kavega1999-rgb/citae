import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { parseMyAccess } from './access';

/** The signed-in owner's access to their active business, plus the support contact. */
export const loadMyAccess = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc('get_my_access');
  if (error) throw new Error(error.message);
  return parseMyAccess(data);
});

type Db = { rpc: (name: 'is_platform_admin') => PromiseLike<{ data: boolean | null; error: { message: string } | null }> };
async function platformAdmin(db: Db) {
  const { data, error } = await db.rpc('is_platform_admin');
  if (error || !data) throw new Error('Esta página no está disponible para tu cuenta.');
}

export const loadPlatform = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await platformAdmin(context.supabase);
  const db = context.supabase;
  const [businesses, accounts, access] = await Promise.all([db.rpc('platform_list_businesses'), db.rpc('platform_list_accounts'), db.rpc('get_my_access')]);
  for (const r of [businesses, accounts, access]) if (r.error) throw new Error(r.error.message);
  return { businesses: businesses.data ?? [], accounts: accounts.data ?? [], support_whatsapp: parseMyAccess(access.data).support_whatsapp };
});

export const updateBusinessAccess = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.discriminatedUnion('action', [
    z.object({ business_id: z.string().uuid(), action: z.enum(['trial', 'paid']), days: z.number().int().min(1).max(3650) }),
    z.object({ business_id: z.string().uuid(), action: z.enum(['unlimited', 'block', 'unblock']) }),
    z.object({ business_id: z.string().uuid(), action: z.literal('notes'), notes: z.string().trim().max(500) }),
  ]))
  .handler(async ({ data, context }) => {
    await platformAdmin(context.supabase);
    const { error } = await context.supabase.rpc('platform_update_access', { p_business_id: data.business_id, p_action: data.action, ...('days' in data ? { p_days: data.days } : {}), ...('notes' in data ? { p_notes: data.notes } : {}) });
    if (error) throw new Error(error.message);
    return true;
  });

export const setSupportWhatsapp = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ whatsapp: z.string().trim().min(7).max(30).regex(/^[+0-9 ().-]+$/, 'Escribe un número de WhatsApp válido.') }))
  .handler(async ({ data, context }) => {
    await platformAdmin(context.supabase);
    const { error } = await context.supabase.rpc('platform_set_support', { p_whatsapp: data.whatsapp });
    if (error) throw new Error(error.message);
    return true;
  });

/** Deletes an account with the businesses it owns and all their data. Never the caller's own account or another platform owner. */
export const deleteAccount = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ user_id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    await platformAdmin(context.supabase);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const removed = await supabaseAdmin.rpc('platform_delete_account_data', { p_actor: context.userId, p_user_id: data.user_id });
    if (removed.error) throw new Error(removed.error.message);
    const result = z.object({ businesses: z.array(z.string()).default([]), proofs: z.array(z.string()).default([]) }).catch({ businesses: [], proofs: [] }).parse(removed.data);
    // Clients' deposit proofs of the deleted businesses; a leftover file never blocks the deletion.
    try { for (let i = 0; i < result.proofs.length; i += 100) await supabaseAdmin.storage.from('payment-proofs').remove(result.proofs.slice(i, i + 100)); }
    catch (e) { console.error('payment proof cleanup failed', e); }
    // Logos and photos of the deleted businesses, under the same rule.
    for (const business of result.businesses) {
      try {
        const media = supabaseAdmin.storage.from('business-media');
        const paths: string[] = [];
        for (const entry of (await media.list(business, { limit: 1000 })).data ?? []) {
          if (entry.id) paths.push(`${business}/${entry.name}`);
          else for (const inner of (await media.list(`${business}/${entry.name}`, { limit: 1000 })).data ?? []) paths.push(`${business}/${entry.name}/${inner.name}`);
        }
        if (paths.length) await media.remove(paths);
      } catch (e) { console.error('business media cleanup failed', e); }
    }
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.user_id);
    if (error) { console.error('account deletion failed', error.message); throw new Error('Se borraron sus negocios, pero no la cuenta. Inténtalo de nuevo.'); }
    return true;
  });

/** Sets a new password for an account that asked for help. Never for another platform owner. */
export const setAccountPassword = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ user_id: z.string().uuid(), password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(72) }))
  .handler(async ({ data, context }) => {
    await platformAdmin(context.supabase);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    if (data.user_id !== context.userId) {
      const other = await supabaseAdmin.from('platform_admins').select('user_id').eq('user_id', data.user_id).maybeSingle();
      if (other.error) throw new Error('No pudimos comprobar la cuenta. Inténtalo de nuevo.');
      if (other.data) throw new Error('No se puede cambiar la contraseña de una cuenta administradora.');
    }
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, { password: data.password });
    if (error) { console.error('password change failed', error.message); throw new Error(error.code === 'weak_password' ? 'Elige una contraseña más segura: combina letras y números.' : 'No pudimos cambiar la contraseña. Inténtalo de nuevo.'); }
    return true;
  });
