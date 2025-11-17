import { useEffect, useMemo } from 'react';
import { Paper } from '@mui/material';
import { MapContainer, TileLayer, useMap, Polyline, CircleMarker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './MapView.css';
import type { Device, Location } from '../types';
import SpeedRounded from '@mui/icons-material/SpeedRounded';
import SatelliteAltRounded from '@mui/icons-material/SatelliteAltRounded';
import BatteryChargingFullRounded from '@mui/icons-material/BatteryChargingFullRounded';
import Battery0BarRounded from '@mui/icons-material/Battery0BarRounded';
import Battery2BarRounded from '@mui/icons-material/Battery2BarRounded';
import Battery4BarRounded from '@mui/icons-material/Battery4BarRounded';
import Battery6BarRounded from '@mui/icons-material/Battery6BarRounded';
import BatteryFullRounded from '@mui/icons-material/BatteryFullRounded';

const DEFAULT_COORDINATES: [number, number] = [106.816666, -6.2]; // Jakarta as default center

interface MapViewProps {
  device?: Device | null;
  devices?: Device[];
  locations: Location[];
  height?: number | string;
  bare?: boolean;
  latestOnly?: boolean;
  showAllDevices?: boolean;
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

const MapView: React.FC<MapViewProps> = ({ device, devices, locations, height = 420, bare = false, latestOnly = true, showAllDevices = false, autoFit = false, onMapReady, from, to }) => {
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
          showAllDevices && devices && devices.length > 0 ? (
            <>
              {devices.map((d) => {
                const coords = (d as any)?.currentLocation?.coordinates as [number, number] | undefined;
                if (!coords) return null;
                const [lng, lat] = coords;
                const online = !!d.isActive;
                const color = online ? '#16a34a' : '#dc2626';
                const speed = (d as any)?.currentLocation?.speed;
                const sats = (d as any)?.currentLocation?.satellites;
                const batteryObj = (d as any)?.currentLocation?.battery;
                const level = typeof batteryObj?.level === 'number' ? Math.round(batteryObj.level) : null;
                const charging = !!batteryObj?.isCharging;
                const batteryStr = level != null ? `${level}%${charging ? ' (charging)' : ''}` : '-';
                const batteryColor = level == null ? 'text.secondary' : level < 20 ? 'error.main' : level < 50 ? 'warning.main' : 'success.main';
                const BatteryIcon = (() => {
                  if (charging) return BatteryChargingFullRounded;
                  if (level == null) return Battery4BarRounded;
                  if (level < 5) return Battery0BarRounded;
                  if (level < 25) return Battery2BarRounded;
                  if (level < 60) return Battery4BarRounded;
                  if (level < 85) return Battery6BarRounded;
                  return BatteryFullRounded;
                })();
                return (
                  <CircleMarker key={(d as any)._id || d.deviceId || d.name} center={[lat, lng]} radius={8} pathOptions={{ color: '#000000', weight: 2, fillColor: color, fillOpacity: 1 }}>
                    <Tooltip className="glass-tooltip" direction="top" offset={[0, -8]} opacity={1} sticky>
                      <div style={{
                        padding: 8,
                        borderRadius: 12,
                        background: 'rgba(255,255,255,0.16)',
                        border: '1px solid rgba(255,255,255,0.25)',
                        boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                        color: '#0f172a',
                        backdropFilter: 'blur(8px)',
                        WebkitBackdropFilter: 'blur(8px)'
                      }}>
                        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{d?.name || d?.deviceId || 'Device'}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><SpeedRounded sx={{ fontSize: 16 }} />{typeof speed === 'number' ? `${speed.toFixed(1)} km/h` : '-'}</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><SatelliteAltRounded sx={{ fontSize: 16 }} />{typeof sats === 'number' ? sats : '-'}</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <BatteryIcon sx={{ fontSize: 16, color: batteryColor }} />
                            <span>{batteryStr}</span>
                          </div>
                        </div>
                        <div style={{ marginTop: 4, fontFamily: 'monospace' }}>{lat.toFixed(6)}, {lng.toFixed(6)}</div>
                      </div>
                    </Tooltip>
                  </CircleMarker>
                );
              })}
            </>
          ) : (
          latest && (() => {
            const [lng, lat] = latest.location.coordinates as [number, number];
            const online = !!device?.isActive;
            const color = online ? '#16a34a' : '#dc2626';
            const speed = (latest as any).speed ?? (device as any)?.currentLocation?.speed;
            const sats = (latest as any).satellites ?? (device as any)?.currentLocation?.satellites;
            const batteryObj = (latest as any).battery ?? (device as any)?.currentLocation?.battery;
            const level = typeof batteryObj?.level === 'number' ? Math.round(batteryObj.level) : null;
            const charging = !!batteryObj?.isCharging;
            const batteryStr = level != null ? `${level}%${charging ? ' (charging)' : ''}` : '-';
            const batteryColor = level == null ? 'text.secondary' : level < 20 ? 'error.main' : level < 50 ? 'warning.main' : 'success.main';
            const BatteryIcon = (() => {
              if (charging) return BatteryChargingFullRounded;
              if (level == null) return Battery4BarRounded;
              if (level < 5) return Battery0BarRounded;
              if (level < 25) return Battery2BarRounded;
              if (level < 60) return Battery4BarRounded;
              if (level < 85) return Battery6BarRounded;
              return BatteryFullRounded;
            })();
            return (
              <CircleMarker center={[lat, lng]} radius={8} pathOptions={{ color: '#000000', weight: 2, fillColor: color, fillOpacity: 1 }}>
                <Tooltip className="glass-tooltip" direction="top" offset={[0, -8]} opacity={1} sticky>
                  <div style={{
                    padding: 8,
                    borderRadius: 12,
                    background: 'rgba(255,255,255,0.16)',
                    border: '1px solid rgba(255,255,255,0.25)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                    color: '#0f172a',
                    backdropFilter: 'blur(8px)',
                    WebkitBackdropFilter: 'blur(8px)'
                  }}>
                    <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{device?.name || 'Device'}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><SpeedRounded sx={{ fontSize: 16 }} />{typeof speed === 'number' ? `${speed.toFixed(1)} km/h` : '-'}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><SatelliteAltRounded sx={{ fontSize: 16 }} />{typeof sats === 'number' ? sats : '-'}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <BatteryIcon sx={{ fontSize: 16, color: batteryColor }} />
                      <span style={{ color: typeof batteryColor === 'string' ? undefined : undefined }}>{batteryStr}</span>
                    </div>
                  </div>
                  <div style={{ marginTop: 4, fontFamily: 'monospace' }}>{lat.toFixed(6)}, {lng.toFixed(6)}</div>
                  </div>
                </Tooltip>
              </CircleMarker>
            );
          })()
          )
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
                  <CircleMarker center={positions[0]} radius={6} pathOptions={{ color: '#000000', weight: 2, fillColor: '#16a34a', fillOpacity: 1 }}>
                    <Tooltip className="glass-tooltip" direction="top" offset={[0, -6]} opacity={1} sticky>
                      Start
                    </Tooltip>
                  </CircleMarker>
                )}
                {positions.length > 0 && (() => {
                  const online = !!device?.isActive;
                  const color = online ? '#16a34a' : '#dc2626';
                  const latestPos = positions[positions.length - 1];
                  const speed = (latest as any)?.speed ?? (device as any)?.currentLocation?.speed;
                  const sats = (latest as any)?.satellites ?? (device as any)?.currentLocation?.satellites;
                  const batteryObj = (latest as any)?.battery ?? (device as any)?.currentLocation?.battery;
                  const level = typeof batteryObj?.level === 'number' ? Math.round(batteryObj.level) : null;
                  const charging = !!batteryObj?.isCharging;
                  const batteryStr = level != null ? `${level}%${charging ? ' (charging)' : ''}` : '-';
                  const batteryColor = level == null ? 'text.secondary' : level < 20 ? 'error.main' : level < 50 ? 'warning.main' : 'success.main';
                  const BatteryIcon = (() => {
                    if (charging) return BatteryChargingFullRounded;
                    if (level == null) return Battery4BarRounded;
                    if (level < 5) return Battery0BarRounded;
                    if (level < 25) return Battery2BarRounded;
                    if (level < 60) return Battery4BarRounded;
                    if (level < 85) return Battery6BarRounded;
                    return BatteryFullRounded;
                  })();
                  return (
                    <CircleMarker center={latestPos} radius={8} pathOptions={{ color: '#000000', weight: 2, fillColor: color, fillOpacity: 1 }}>
                      <Tooltip className="glass-tooltip" direction="top" offset={[0, -8]} opacity={1} sticky>
                        <div style={{
                          padding: 8,
                          borderRadius: 12,
                          background: 'rgba(255,255,255,0.16)',
                          border: '1px solid rgba(255,255,255,0.25)',
                          boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                          color: '#0f172a',
                          backdropFilter: 'blur(8px)',
                          WebkitBackdropFilter: 'blur(8px)'
                        }}>
                          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{device?.name || 'Device'}</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><SpeedRounded sx={{ fontSize: 16 }} />{typeof speed === 'number' ? `${speed.toFixed(1)} km/h` : '-'}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><SatelliteAltRounded sx={{ fontSize: 16 }} />{typeof sats === 'number' ? sats : '-'}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <BatteryIcon sx={{ fontSize: 16, color: batteryColor }} />
                              <span>{batteryStr}</span>
                            </div>
                          </div>
                          <div style={{ marginTop: 4, fontFamily: 'monospace' }}>{latestPos[0].toFixed(6)}, {latestPos[1].toFixed(6)}</div>
                        </div>
                      </Tooltip>
                    </CircleMarker>
                  );
                })()}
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
