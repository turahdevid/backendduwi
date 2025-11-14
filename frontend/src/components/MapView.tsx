import { useEffect, useMemo } from 'react';
import { Paper } from '@mui/material';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Device, Location } from '../types';

const DEFAULT_COORDINATES: [number, number] = [106.816666, -6.2]; // Jakarta as default center

interface MapViewProps {
  device?: Device | null;
  locations: Location[];
  height?: number | string;
  bare?: boolean;
}

const FitBounds: React.FC<{ points: [number, number][] }> = ({ points }) => {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) {
      map.setView([points[0][1], points[0][0]], 14);
      return;
    }
    const bounds = L.latLngBounds(points.map(([lng, lat]) => [lat, lng] as [number, number]));
    map.fitBounds(bounds, { padding: [40, 40] });
  }, [map, points]);
  return null;
};

const MapView: React.FC<MapViewProps> = ({ device, locations, height = 420, bare = false }) => {
  const points = useMemo(() =>
    locations.map((loc) => loc.location.coordinates as [number, number])
  , [locations]);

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
      center={[DEFAULT_COORDINATES[1], DEFAULT_COORDINATES[0]]}
      zoom={11}
      style={{ height: typeof height === 'number' ? `${height}px` : (height as string), width: '100%' }}
    >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {locations.map((loc, idx) => {
          const [lng, lat] = loc.location.coordinates;
          return (
            <Marker key={loc._id || idx} position={[lat, lng]}>
              <Popup>
                <strong>{device?.name || 'Device'}</strong><br />
                {new Date(loc.timestamp).toLocaleString()}<br />
                Lat: {lat.toFixed(6)}, Lng: {lng.toFixed(6)}
              </Popup>
            </Marker>
          );
        })}
        <FitBounds points={points} />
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
