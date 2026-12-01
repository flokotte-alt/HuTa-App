// Koordinaten zu einer Adresse (OpenStreetMap). Es geht nur die Adresse raus, kein Name.
export async function geocode(address: string): Promise<{ lat: number; lng: number } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=de&q=${encodeURIComponent(address)}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'huta-app/0.4' } });
  if (!r.ok) throw new Error(`Suche: ${r.status}`);
  const found = (await r.json()) as { lat: string; lon: string }[];
  return found.length ? { lat: Number(found[0].lat), lng: Number(found[0].lon) } : null;
}
