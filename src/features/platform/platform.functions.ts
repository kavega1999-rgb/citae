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
