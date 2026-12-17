/** Google Maps links an owner may paste; the same hosts the database accepts. */
export const MAPS_URL_PATTERN = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl|www\.google\.com|google\.com|maps\.google\.com)\//;

/** Where "Cómo llegar" opens: the owner's own Google Maps link when there is one, otherwise a search for the address. */
export function directionsUrl(address: string | null | undefined, mapsUrl: string | null | undefined): string | null {
  const link = mapsUrl?.trim();
  if (link && MAPS_URL_PATTERN.test(link)) return link;
  const place = address?.trim();
  return place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}` : null;
}
/** The embedded map of the address; null without an address or a browser key. */
export function mapEmbedUrl(address: string | null | undefined, key: string | null | undefined): string | null {
  const place = address?.trim();
  return place && key ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(key)}&q=${encodeURIComponent(place)}` : null;
}
