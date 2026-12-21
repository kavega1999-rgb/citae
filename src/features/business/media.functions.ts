import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

const path = z.string().regex(/^[0-9a-f-]{36}\/[a-z]+-[0-9a-f-]{36}\.(jpg|png|webp)$/);

/**
 * Signed display URLs for the images a business shows publicly: its current logo and
 * the photos of its active professionals. Any other path is ignored, so the storage
 * bucket itself stays readable only by each business owner.
 */
export const signPublicMedia = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ paths: z.array(path).max(100) }))
  .handler(async ({ data }) => {
    const urls: Record<string, string> = {};
    if (data.paths.length === 0) return urls;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const [logos, photos] = await Promise.all([
      supabaseAdmin.from('businesses').select('logo_path').in('logo_path', data.paths),
      supabaseAdmin.from('professionals').select('photo_path').in('photo_path', data.paths).eq('is_active', true),
    ]);
    if (logos.error || photos.error) throw new Error('No se pudieron cargar las imágenes.');
    const allowed = new Set<string>();
    for (const r of logos.data ?? []) if (r.logo_path) allowed.add(r.logo_path);
    for (const r of photos.data ?? []) if (r.photo_path) allowed.add(r.photo_path);
    const visible = data.paths.filter(p => allowed.has(p));
    if (visible.length === 0) return urls;
    const { data: signed, error } = await supabaseAdmin.storage.from('business-media').createSignedUrls(visible, 3600);
    if (error) throw new Error('No se pudieron cargar las imágenes.');
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
    return urls;
  });
