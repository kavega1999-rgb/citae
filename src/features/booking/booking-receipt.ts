import type { receiptContent } from './booking-utils';

type Receipt = ReturnType<typeof receiptContent>;
const W = 1080, PAD = 80;

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > max) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

/** Draws the booking receipt as a PNG in the browser and downloads it. Browser-only: call from an event handler. */
export async function downloadReceipt(receipt: Receipt, accent: string, filename = 'comprobante-reserva.png') {
  const font = (size: number, weight = 400) => `${weight} ${size}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`;
  try { await document.fonts.ready; } catch { /* fall back to system fonts */ }
  const canvas = document.createElement('canvas');
  const measure = canvas.getContext('2d');
  if (!measure) throw new Error('No pudimos crear la imagen.');
  const valueWidth = W - PAD * 2;
  measure.font = font(40, 600);
  const blocks = receipt.rows.map(([label, value]) => ({ label, lines: wrap(measure, value, valueWidth) }));
  const height = 430 + blocks.reduce((sum, b) => sum + 60 + b.lines.length * 54 + 34, 0) + 150;
  canvas.width = W; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No pudimos crear la imagen.');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, height);
  // An unsupported colour string is ignored, keeping the fallback.
  ctx.fillStyle = '#0F6B66'; ctx.fillStyle = accent || '#0F6B66';
  ctx.fillRect(0, 0, W, 300);
  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'alphabetic';
  ctx.font = font(34, 500); ctx.fillText(receipt.title.toUpperCase(), PAD, 120);
  ctx.font = font(64, 800);
  const name = wrap(ctx, receipt.business, valueWidth)[0] ?? receipt.business;
  ctx.fillText(name, PAD, 215);
  ctx.fillStyle = receipt.confirmed ? '#0f766e' : '#b45309';
  ctx.font = font(38, 700); ctx.fillText(receipt.status, PAD, 385);
  let y = 430;
  for (const block of blocks) {
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke();
    y += 60;
    ctx.fillStyle = '#64748b'; ctx.font = font(30, 500); ctx.fillText(block.label, PAD, y);
    ctx.fillStyle = '#0f172a'; ctx.font = font(40, 600);
    for (const line of block.lines) { y += 54; ctx.fillText(line, PAD, y); }
    y += 34;
  }
  ctx.fillStyle = '#94a3b8'; ctx.font = font(28, 500); ctx.fillText('Reservas con Agendo', PAD, height - 70);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No pudimos crear la imagen.');
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
