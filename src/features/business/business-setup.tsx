import { Link } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const SETUP_STEPS = [
  { key: 'datos', label: 'Información del negocio', hint: 'Revisa tus datos y cómo se confirman las reservas.' },
  { key: 'identidad', label: 'Colores e imagen', hint: 'Elige los colores y el logo que verán tus clientes.' },
  { key: 'horarios', label: 'Horarios', hint: 'Configura la semana completa. Este horario se usa si un profesional no tiene uno propio.' },
  { key: 'profesionales', label: 'Profesionales', hint: 'Añade las personas que atienden. Los servicios se asignan en el siguiente paso.' },
  { key: 'servicios', label: 'Servicios', hint: 'Crea tus servicios y después asígnalos a los profesionales que los realizan.' },
] as const;

export function setupStep(key: string) {
  const index = SETUP_STEPS.findIndex(s => s.key === key);
  return Math.max(0, index);
}

export function BusinessSetupHeader({ topic, solo = false }: { topic: string; solo?: boolean }) {
  const index = setupStep(topic), step = SETUP_STEPS[index]!;
  return <section aria-label="Configuración guiada" className="mt-6 rounded-xl border border-border bg-card p-5">
    <div className="flex items-center justify-between gap-3"><p className="text-sm font-medium text-primary">Configura tu negocio · Paso {index + 1} de 5</p>{step.key === 'servicios' ? <Link to="/servicios" className="text-xs text-muted-foreground underline">Salir de la guía</Link> : <Link to="/configuracion" search={{ tema: step.key }} className="text-xs text-muted-foreground underline">Salir de la guía</Link>}</div>
    <div className="mt-3 flex gap-2" aria-hidden="true">{SETUP_STEPS.map((s, i) => <span key={s.key} className={`h-1.5 flex-1 rounded-full ${i <= index ? 'bg-primary' : 'bg-muted'}`} />)}</div>
    <h2 className="mt-4 font-display text-xl">{step.label}</h2><p className="mt-1 text-sm text-muted-foreground">{solo && topic === 'profesionales' ? 'Tu perfil profesional ya está creado. Puedes personalizar su nombre y foto.' : solo && topic === 'horarios' ? 'Configura tu semana una sola vez: este horario se aplica automáticamente a tu perfil profesional.' : solo && topic === 'servicios' ? 'Crea tus servicios: se asignan automáticamente a tu único profesional.' : step.hint}</p>
    <p className="mt-3 text-xs text-muted-foreground">Guarda los cambios de este apartado antes de continuar. Avanzar no guarda automáticamente.</p>
  </section>;
}

export function BusinessSetupFooter({ topic }: { topic: string }) {
  const index = setupStep(topic), previous = SETUP_STEPS[index - 1], next = SETUP_STEPS[index + 1];
  return <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-border pt-5">
    {previous ? <Button asChild variant="outline"><Link to="/configuracion" search={{ guia: true, tema: previous.key }}><ArrowLeft />Anterior</Link></Button> : <span />}
    {next ? <Button asChild><Link to="/configuracion" search={{ guia: true, tema: next.key }}>Continuar: {next.label}<ArrowRight /></Link></Button> : <Button asChild><Link to="/configuracion" search={{ tema: 'datos' }}>Terminar recorrido<ArrowRight /></Link></Button>}
  </div>;
}