import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader, getRequestIP } from '@tanstack/react-start/server';
import { fullName, registrationSchema } from './registration';

export type RegistrationResult = { ok: true } | { ok: false; error: string };

/**
 * Creates an owner account that can sign in right away, without the confirmation email,
 * and saves the person's name and phone. Open to visitors, so the database limits how many
 * accounts one origin may create per hour.
 */
/** The caller's address as the hosting edge reports it; the first forwarded entry is written by the visitor and cannot be trusted. */
function callerAddress() {
  const edge = getRequestHeader('cf-connecting-ip')?.trim();
  if (edge) return edge;
  const forwarded = getRequestHeader('x-forwarded-for')?.split(',').map(v => v.trim()).filter(Boolean) ?? [];
  return forwarded[forwarded.length - 1] ?? getRequestIP() ?? '';
}

export const registerAccount = createServerFn({ method: 'POST' })
  .inputValidator(registrationSchema)
  .handler(async ({ data }): Promise<RegistrationResult> => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const allowed = await supabaseAdmin.rpc('allow_signup', { p_caller: callerAddress() });
    if (allowed.error) { console.error('allow_signup failed', allowed.error.message); return { ok: false, error: 'No pudimos crear tu cuenta. Inténtalo de nuevo.' }; }
    if (!allowed.data) return { ok: false, error: 'Se crearon varias cuentas desde esta conexión. Inténtalo de nuevo en una hora.' };

    const created = await supabaseAdmin.auth.admin.createUser({ email: data.email, password: data.password, email_confirm: true });
    const user = created.data?.user;
    if (created.error || !user) {
      const code = created.error?.code ?? '', message = created.error?.message ?? '';
      if (code === 'email_exists' || /already (been )?registered|already exists/i.test(message)) return { ok: false, error: 'Ya existe una cuenta con este correo. Ingresa o recupera tu contraseña.' };
      if (code === 'weak_password') return { ok: false, error: 'Elige una contraseña más segura: combina letras y números.' };
      console.error('account creation failed', code, message);
      return { ok: false, error: 'No pudimos crear tu cuenta. Inténtalo de nuevo.' };
    }

    const profile = await supabaseAdmin.from('profiles').upsert({ id: user.id, full_name: fullName(data), phone: data.phone });
    if (profile.error) {
      // Never leave an account without its name and phone: undo it so the person can retry with the same email.
      console.error('profile save failed', profile.error.message);
      await supabaseAdmin.auth.admin.deleteUser(user.id);
      return { ok: false, error: 'No pudimos guardar tus datos. Inténtalo de nuevo.' };
    }
    return { ok: true };
  });
