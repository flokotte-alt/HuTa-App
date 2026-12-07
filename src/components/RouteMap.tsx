// Zoombare Karte der geplanten Route. Die Web-Vorschau nutzt RouteMap.web.tsx.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { MapColorScheme, MapView, type MapViewController } from '@googlemaps/react-native-navigation-sdk';
import { RouteSketch } from './RouteSketch';
import { hasGoogleMaps } from '@/lib/google';
import { useTheme } from '@/lib/theme';
import type { Pt } from '@/lib/trip';
import type { RouteMapProps } from './routeMapTypes';

export function RouteMap(props: RouteMapProps) {
  if (hasGoogleMaps) return <GoogleRouteMap {...props} />;
  // Test-Version ohne Google-Schluessel: Skizze statt Karte
  const { start, stops, end } = props;
  return <RouteSketch stops={[...stops.map((s, i) => ({ ...s, number: i + 1 })), { ...end, label: `Ziel: ${end.label}` }]} vehicle={start} />;
}

// Googles Kurzschreibweise fuer eine Linie
function decode(code: string): Pt[] {
  const out: Pt[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let shift = 0;
    let value = 0;
    let byte: number;
    do {
      byte = code.charCodeAt(i++) - 63;
      value |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return value & 1 ? ~(value >> 1) : value >> 1;
  };
  while (i < code.length) {
    lat += next();
    lng += next();
    out.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return out;
}

// Ausschnitt, in dem alle Punkte sichtbar sind
function camera(points: Pt[], width: number, height: number) {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const lat = (south + north) / 2;
  const zoomFor = (size: number, degrees: number) => Math.log2((size * 0.75 * 360) / (256 * Math.max(degrees, 0.004)));
  const zoom = Math.min(zoomFor(width, east - west), zoomFor(height, (north - south) / Math.cos((lat * Math.PI) / 180)), 16);
  return { target: { lat, lng: (west + east) / 2 }, zoom };
}

function GoogleRouteMap({ start, stops, end, line }: RouteMapProps) {
  const { colors, dark } = useTheme();
  const map = useRef<MapViewController | null>(null);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const shown = useRef('');

  const points = [start, ...stops, end];
  const key = JSON.stringify([points.map((p) => [p.lat, p.lng]), line]);
  // Nur bei neuen Orten neu ausrichten: beim Umsortieren bleibt der gewaehlte Ausschnitt
  const places = points.map((p) => `${p.lat},${p.lng}`).sort().join(';');

  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !size.w) return;
    m.clearMapView();
    const marker = (id: string, p: Pt, title: string, snippet?: string) =>
      m.addMarker({ id, position: { lat: p.lat, lng: p.lng }, title, snippet }).catch(() => {});
    marker('start', start, `Start: ${start.label}`);
    stops.forEach((s, i) => marker(`stop-${i}`, s, `${i + 1}. ${s.label}`, s.dogs));
    marker('end', end, `Ziel: ${end.label}`);
    const path = line ? decode(line) : points.map((p) => ({ lat: p.lat, lng: p.lng }));
    m.addPolyline({ id: 'route', points: path, color: colors.primary, width: 12 }).catch(() => {});
    if (shown.current !== places) {
      shown.current = places;
      m.moveCamera(camera(points, size.w, size.h));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, size.w > 0, colors.primary]);

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <MapView
        style={{ flex: 1 }}
        initialCameraPosition={{ target: { lat: start.lat, lng: start.lng }, zoom: 11 }}
        mapColorScheme={dark ? MapColorScheme.DARK : MapColorScheme.LIGHT}
        zoomControlsEnabled
        tiltGesturesEnabled={false}
        onMapViewControllerCreated={(controller) => {
          map.current = controller;
        }}
        onMapReady={() => setReady(true)}
      />
    </View>
  );
}
