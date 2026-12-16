import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Copy, Download, ExternalLink, MessageCircle, QrCode } from 'lucide-react';
import { renderSVG } from 'uqr';
import { Button } from '@/components/ui/button';

/** The client link with one-tap sharing: copy, WhatsApp and a printable QR code. */
export function BusinessLink({ slug }: { slug: string }) {
  const [message, setMessage] = useState(''), [url, setUrl] = useState(''), [showQr, setShowQr] = useState(false);
  useEffect(() => { setUrl(new URL(`/agenda/${encodeURIComponent(slug)}`, window.location.origin).toString()); }, [slug]);
  const qr = showQr && url ? `data:image/svg+xml;utf8,${encodeURIComponent(renderSVG(url, { border: 2 }))}` : '';
  function downloadQr() {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
      const context = canvas.getContext('2d'); if (!context) return;
      context.imageSmoothingEnabled = false; context.drawImage(image, 0, 0, 1024, 1024);
      canvas.toBlob(blob => { if (!blob) return; const href = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = href; a.download = `qr-${slug}.png`; a.click(); URL.revokeObjectURL(href); });
    };
    image.src = qr;
  }
  return <section className="my-6 rounded-xl border border-border bg-card p-4 sm:p-5">
    <h2 className="font-display text-xl">Enlace para tus clientes</h2>
    <p className="mt-2 break-all text-sm text-muted-foreground">{url || `/agenda/${slug}`}</p>
    <div className="mt-4 flex flex-wrap gap-2">
      <Button variant="outline" onClick={async () => {
        try { await navigator.clipboard.writeText(url); setMessage('Enlace copiado.'); }
        catch { setMessage('No pudimos copiar el enlace. Abre la página y copia su dirección.'); }
      }}><Copy />Copiar enlace</Button>
      <Button asChild variant="outline"><a href={`https://wa.me/?text=${encodeURIComponent(`Reserva tu cita aquí: ${url}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle />Compartir por WhatsApp</a></Button>
      <Button variant="outline" aria-expanded={showQr} onClick={() => setShowQr(v => !v)}><QrCode />{showQr ? 'Ocultar QR' : 'Código QR'}</Button>
      <Button asChild variant="ghost"><Link to="/agenda/$slug" params={{ slug }}><ExternalLink />Ver mi página</Link></Button>
    </div>
    {qr && <div className="mt-4 flex flex-wrap items-end gap-4"><img src={qr} alt={`Código QR del enlace de reservas ${url}`} width={176} height={176} className="size-44 rounded-lg border border-border" /><Button variant="outline" onClick={downloadQr}><Download />Descargar QR</Button></div>}
    {message && <p role="status" className="mt-3 text-sm">{message}</p>}
  </section>;
}
