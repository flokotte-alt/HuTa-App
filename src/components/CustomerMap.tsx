// Karte im Banner der Kunden: nur der eigene Treffpunkt, kein Fahrzeug. Die Web-Vorschau nutzt CustomerMap.web.tsx.
import { useRef } from 'react';
import { View } from 'react-native';
import { MapColorScheme, MapView, type MapViewController } from '@googlemaps/react-native-navigation-sdk';
import { RouteSketch } from './RouteSketch';
import { hasGoogleMaps } from '@/lib/google';
import { useTheme } from '@/lib/theme';
import type { CustomerMapProps } from './customerMapTypes';

export function CustomerMap(props: CustomerMapProps) {
  if (hasGoogleMaps) return <GoogleCustomerMap {...props} />;
  // Test-Version ohne Google-Schluessel: Skizze statt Karte
  return (
    <View style={{ height: 180, borderRadius: 10, overflow: 'hidden' }}>
      <RouteSketch stops={[{ ...props.station, current: true }]} vehicle={null} />
    </View>
  );
}

function GoogleCustomerMap({ station }: CustomerMapProps) {
  const map = useRef<MapViewController | null>(null);
  const { dark } = useTheme();

  return (
    <View style={{ height: 220, borderRadius: 10, overflow: 'hidden' }}>
      <MapView
        key={`${station.lat},${station.lng}`}
        style={{ flex: 1 }}
        initialCameraPosition={{ target: station, zoom: 13 }}
        mapColorScheme={dark ? MapColorScheme.DARK : MapColorScheme.LIGHT}
        rotateGesturesEnabled={false}
        tiltGesturesEnabled={false}
        onMapViewControllerCreated={(controller) => {
          map.current = controller;
        }}
        onMapReady={() => {
          map.current?.addMarker({ id: 'station', position: station, title: station.label }).catch(() => {});
        }}
      />
    </View>
  );
}
