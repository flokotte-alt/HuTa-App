// Web-Vorschau: Skizze statt Karte
import { RouteSketch } from './RouteSketch';
import type { RouteMapProps } from './routeMapTypes';

export function RouteMap({ start, stops, end }: RouteMapProps) {
  return <RouteSketch stops={[...stops.map((s, i) => ({ ...s, number: i + 1 })), { ...end, label: `Ziel: ${end.label}` }]} vehicle={start} />;
}
