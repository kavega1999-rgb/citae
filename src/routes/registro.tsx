import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Wordmark, pageHead } from '@/components/citae-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { registerAccount } from '@/features/account/account.functions';
import { firstProblem, registrationSchema } from '@/features/account/registration';

export const Route = createFileRoute('/registro')({ head: () => pageHead('Crea tu cuenta', 'Crea tu cuenta de Agendo en un solo paso y organiza las citas de tu negocio con un enlace propio.'), component: Registration });

function Registration() {
  const navigate = useNavigate(), register = useServerFn(registerAccount);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [visible, setVisible] = useState(false);
  return <main className="mx-auto max-w-md px-5 py-10 sm:py-12"><Link to="/" aria-label="Agendo, inicio"><Wordmark /></Link>
    <h1 className="mt-8 font-display text-3xl">Crea tu cuenta</h1>
    <p className="mt-2 text-sm text-muted-foreground">Un solo paso y entras a configurar tu negocio.</p>
    <form className="mt-6 space-y-4" noValidate onSubmit={async event => {
      event.preventDefault(); setError('');
      const form = new FormData(event.currentTarget);
      const parsed = registrationSchema.safeParse({ firstName: String(form.get('firstName') ?? ''), lastName: String(form.get('lastName') ?? ''), phone: String(form.get('phone') ?? ''), email: String(form.get('email') ?? ''), password: String(form.get('password') ?? '') });
      if (!parsed.success) { setError(firstProblem(parsed.error)); return; }
      setBusy(true);
      try {
        const result = await register({ data: parsed.data });
        if (!result.ok) { setError(result.error); return; }
        const signIn = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
        if (signIn.error) { setError('Tu cuenta quedó creada. Ingresa con tu correo y contraseña.'); return; }
        await navigate({ to: '/' });
      } catch { setError('No pudimos crear tu cuenta. Revisa tu conexión e inténtalo de nuevo.'); }
      finally { setBusy(false); }
    }}>
      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0 text-sm">Nombre<Input name="firstName" autoComplete="given-name" autoCapitalize="words" className="mt-2" maxLength={60} required /></label>
        <label className="block min-w-0 text-sm">Apellido<Input name="lastName" autoComplete="family-name" autoCapitalize="words" className="mt-2" maxLength={60} required /></label>
      </div>
      <label className="block text-sm">Celular<Input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="300 123 4567" className="mt-2" maxLength={20} required /></label>
      <label className="block text-sm">Correo<Input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" className="mt-2" maxLength={254} required /></label>
      <div className="text-sm"><label htmlFor="registro-password">Contraseña</label>
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input id="registro-password" name="password" type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={72} aria-describedby="registro-password-hint" required />
          <Button type="button" variant="outline" size="icon" aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={visible} onClick={() => setVisible(v => !v)}>{visible ? <EyeOff /> : <Eye />}</Button>
        </div>
        <p id="registro-password-hint" className="mt-1.5 text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="w-full" type="submit" disabled={busy}>{busy ? 'Creando cuenta…' : 'Crear cuenta'}</Button>
    </form>
    <Button asChild variant="link" className="mt-4 px-0"><Link to="/">Ya tengo cuenta · Ingresar</Link></Button>
  </main>;
}
