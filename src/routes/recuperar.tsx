import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Wordmark, pageHead } from '@/components/citae-shell';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/recuperar')({ head: () => pageHead('Recuperar contraseña', 'Recibe un enlace en tu correo para crear una nueva contraseña de Agendo.'), component: Recovery });

// Read once when the page loads in the browser, before the sign-in library clears the link's data from the address.
const openedHash = typeof window === 'undefined' ? '' : window.location.hash;

type Mode = 'request' | 'sent' | 'new' | 'done';

function Recovery() {
  const [mode, setMode] = useState<Mode>('request'), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    const hash = openedHash + window.location.hash;
    if (/error(_code|_description)?=/.test(hash)) setError('El enlace venció o ya fue usado. Pide uno nuevo.');
    else if (hash.includes('type=recovery')) setMode('new');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => { if (event === 'PASSWORD_RECOVERY') { setError(''); setMode('new'); } });
    return () => subscription.unsubscribe();
  }, []);

  return <main className="mx-auto max-w-md px-5 py-10 sm:py-12"><Link to="/" aria-label="Agendo, inicio"><Wordmark /></Link>
    {mode === 'request' && <>
      <h1 className="mt-8 font-display text-3xl">Recupera tu contraseña</h1>
      <p className="mt-2 text-sm text-muted-foreground">Escribe el correo de tu cuenta y te enviamos un enlace para crear una nueva.</p>
      <form className="mt-6 space-y-4" onSubmit={async e => {
        e.preventDefault(); setBusy(true); setError('');
        const r = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/recuperar` });
        setBusy(false);
        if (r.error) setError(r.error.status === 429 ? 'Ya pediste un enlace hace poco. Espera unos minutos e inténtalo de nuevo.' : 'No pudimos enviar el enlace. Revisa el correo e inténtalo de nuevo.');
        else setMode('sent');
      }}>
        <label className="block text-sm">Correo<Input className="mt-2" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" maxLength={254} required value={email} onChange={e => setEmail(e.target.value)} /></label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="w-full" disabled={busy} type="submit">{busy ? 'Enviando…' : 'Enviar enlace'}</Button>
      </form>
    </>}
    {mode === 'sent' && <section role="status" className="mt-8">
      <h1 className="font-display text-3xl">Revisa tu correo</h1>
      <p className="mt-3 text-sm text-muted-foreground">Si <span className="font-medium text-foreground">{email.trim()}</span> tiene una cuenta, te llegará un enlace para crear una nueva contraseña. Mira también la carpeta de correo no deseado.</p>
      <Button variant="outline" className="mt-6 w-full" onClick={() => setMode('request')}>Usar otro correo</Button>
    </section>}
    {mode === 'new' && <>
      <h1 className="mt-8 font-display text-3xl">Nueva contraseña</h1>
      <form className="mt-6 space-y-4" onSubmit={async e => {
        e.preventDefault(); setBusy(true); setError('');
        const { error: failed } = await supabase.auth.updateUser({ password });
        setBusy(false);
        if (failed) setError(failed.code === 'same_password' ? 'Elige una contraseña distinta a la anterior.' : failed.code === 'weak_password' ? 'Elige una contraseña más segura: combina letras y números.' : 'No pudimos cambiar la contraseña. Abre de nuevo el enlace de tu correo o pide uno nuevo.');
        else { setPassword(''); setMode('done'); }
      }}>
        <label className="block text-sm">Contraseña nueva<Input className="mt-2" type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={e => setPassword(e.target.value)} /></label>
        <p className="text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="w-full" disabled={busy} type="submit">{busy ? 'Guardando…' : 'Guardar contraseña'}</Button>
        <Button type="button" variant="link" className="px-0" onClick={() => { setError(''); setMode('request'); }}>Pedir un enlace nuevo</Button>
      </form>
    </>}
    {mode === 'done' && <section role="status" className="mt-8">
      <h1 className="font-display text-3xl">Contraseña actualizada</h1>
      <p className="mt-3 text-sm text-muted-foreground">Ya puedes entrar con tu nueva contraseña.</p>
      <Button asChild className="mt-6 w-full"><Link to="/">Ir a mi negocio</Link></Button>
    </section>}
    {mode !== 'done' && <Button asChild variant="link" className="mt-4 px-0"><Link to="/">Volver a ingresar</Link></Button>}
  </main>;
}
