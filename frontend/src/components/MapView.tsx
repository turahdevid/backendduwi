import { useEffect, useMemo } from 'react';
import { Paper } from '@mui/material';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Device, Location } from '../types';

const DEFAULT_COORDINATES: [number, number] = [106.816666, -6.2]; // Jakarta as default center

interface MapViewProps {
  device?: Device | null;
  locations: Location[];
  height?: number | string;
  bare?: boolean;
  latestOnly?: boolean;
  autoFit?: boolean;
  onMapReady?: (map: L.Map) => void;
  from?: Date | string | null;
  to?: Date | string | null;
}

const PersistView: React.FC<{ onReady?: (map: L.Map) => void }> = ({ onReady }) => {
  const map = useMap();
  useEffect(() => {
    // Emit map instance once on mount
    if (onReady) onReady(map);

    const save = () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      try {
        localStorage.setItem('mapView', JSON.stringify({ center: [center.lat, center.lng], zoom }));
      } catch {}
    };
    map.on('moveend', save);
    map.on('zoomend', save);
    return () => {
      map.off('moveend', save);
      map.off('zoomend', save);
    };
  }, [map, onReady]);
  return null;
};

const MapView: React.FC<MapViewProps> = ({ device, locations, height = 420, bare = false, latestOnly = true, autoFit = false, onMapReady, from, to }) => {
  // Load persisted view
  const persisted = useMemo(() => {
    try {
      const raw = localStorage.getItem('mapView');
      if (!raw) return null;
      return JSON.parse(raw) as { center: [number, number]; zoom: number };
    } catch {
      return null;
    }
  }, []);
  // Determine latest location only
  const latest = useMemo(() => {
    if (locations && locations.length > 0) return locations[0];
    // fallback to device.currentLocation if available
    if (device?.currentLocation?.coordinates) {
      const coords = device.currentLocation.coordinates as [number, number];
      return {
        _id: 'current',
        device: (device as any).id || (device as any)._id || device?.deviceId,
        location: { type: 'Point', coordinates: coords },
        timestamp: (device as any).currentLocation?.timestamp || (device as any).lastSeen || new Date().toISOString(),
      } as unknown as Location;
    }
    return null;
  }, [locations, device]);

  // We intentionally do not auto-fit or auto-pan on new points to preserve user's view.

  // Default Leaflet marker icons fix for bundlers
  useEffect(() => {
    // @ts-ignore - private property in leaflet typings
    delete (L.Icon.Default as any).prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });
  }, []);

  const mapEl = (
    <MapContainer
      center={persisted?.center ? [persisted.center[0], persisted.center[1]] : [DEFAULT_COORDINATES[1], DEFAULT_COORDINATES[0]]}
      zoom={persisted?.zoom ?? 11}
      style={{ height: typeof height === 'number' ? `${height}px` : (height as string), width: '100%' }}
    >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <PersistView onReady={onMapReady} />
        {latestOnly ? (
          latest && (() => {
            const [lng, lat] = latest.location.coordinates as [number, number];
            return (
              <Marker key={latest._id || 'latest'} position={[lat, lng]}>
                <Popup>
                  <strong>{device?.name || 'Device'}</strong><br />
                  {new Date(latest.timestamp as any).toLocaleString()}<br />
                  Lat: {lat.toFixed(6)}, Lng: {lng.toFixed(6)}
                </Popup>
              </Marker>
            );
          })()
        ) : (
          (() => {
            // Apply time range filtering if provided
            const fromTs = from ? new Date(from as any).getTime() : Number.NEGATIVE_INFINITY;
            const toTs = to ? new Date(to as any).getTime() : Number.POSITIVE_INFINITY;
            const filtered = (locations && locations.length > 0 ? locations : (latest ? [latest] : []))
              .filter((l) => {
                const t = new Date((l as any).timestamp ?? Date.now()).getTime();
                return t >= fromTs && t <= toTs;
              });
            const coords = filtered
              .map((l) => {
                const [lng, lat] = l.location.coordinates as [number, number];
                return [lat, lng] as [number, number];
              });
            // Ensure path draws from oldest to newest if locations are latest-first
            const positions = coords.length > 1 ? [...coords].reverse() : coords;
            return (
              <>
                {positions.length > 1 && (
                  <Polyline positions={positions} pathOptions={{ color: '#2563eb', weight: 4, opacity: 0.9 }} />
                )}
                {positions.length > 0 && (
                  <CircleMarker center={positions[0]} radius={6} pathOptions={{ color: '#16a34a', fillColor: '#16a34a', fillOpacity: 1 }}>
                    <Popup>Start</Popup>
                  </CircleMarker>
                )}
                {positions.length > 0 && (
                  <Marker key={(latest?._id) || 'path-latest'} position={positions[positions.length - 1]}>
                    <Popup>
                      <strong>{device?.name || 'Device'}</strong><br />
                      {latest?.timestamp ? new Date(latest.timestamp as any).toLocaleString() : ''}
                    </Popup>
                  </Marker>
                )}
                {positions.length > 0 && (
                  <CircleMarker center={positions[positions.length - 1]} radius={6} pathOptions={{ color: '#dc2626', fillColor: '#dc2626', fillOpacity: 1 }}>
                    <Popup>End</Popup>
                  </CircleMarker>
                )}
              </>
            );
          })()
        )}
        {autoFit ? null : null}
    </MapContainer>
  );

  if (bare) return mapEl;

  return (
    <Paper elevation={0} sx={{ overflow: 'hidden' }}>
      {mapEl}
    </Paper>
  );
};

export default MapView;
