import { MapPin, Navigation } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { directionsUrl, mapEmbedUrl } from './location';

/** Where the business is: address, an embedded Google map and a one-tap route. Renders nothing without an address or link. */
export function BusinessLocation({ name, address, mapsUrl }: { name: string; address: string | null | undefined; mapsUrl: string | null | undefined }) {
  const route = directionsUrl(address, mapsUrl);
  if (!route) return null;
  const key: unknown = import.meta.env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY'];
  const embed = mapEmbedUrl(address, typeof key === 'string' ? key : null);
  return <section aria-label="Ubicación del negocio" className="mt-8 overflow-hidden rounded-xl border border-border bg-card">
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 p-4 sm:p-5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary"><MapPin size={18} /></span>
      <div className="min-w-0"><h2 className="font-display text-lg">Dónde estamos</h2><p className="mt-1 break-words text-sm text-muted-foreground">{address?.trim() || 'Abre el mapa para ver la ubicación.'}</p></div>
    </div>
    {embed && <iframe title={`Mapa de ${name}`} src={embed} loading="lazy" allowFullScreen referrerPolicy="no-referrer-when-downgrade" className="block h-56 w-full border-0 sm:h-72" />}
    <div className="p-4 sm:p-5"><Button asChild variant="outline" className="h-11 w-full shadow-none sm:w-auto"><a href={route} target="_blank" rel="noopener noreferrer"><Navigation />Cómo llegar</a></Button></div>
  </section>;
}
