import { useEffect, useMemo, useState } from 'react';
import { Box, Container, Stack, Typography, Paper, Button, Chip, Divider, Skeleton, IconButton, Tooltip, Slide, FormControlLabel, Switch, TextField } from '@mui/material';
import L from 'leaflet';
import DevicesOtherIcon from '@mui/icons-material/DevicesOther';
import HealthAndSafetyIcon from '@mui/icons-material/HealthAndSafety';
import SatelliteAltIcon from '@mui/icons-material/SatelliteAlt';
import HistoryIcon from '@mui/icons-material/History';
import MapIcon from '@mui/icons-material/Map';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';

import MetricCard from '../components/MetricCard';
import DeviceList from '../components/DeviceList';
import MapView from '../components/MapView';
import LocationHistoryTable from '../components/LocationHistoryTable';

import { useAppDispatch, useAppSelector } from '../store/store';
import {
  fetchDevices,
  fetchDevice,
  fetchDeviceLocations,
  fetchDeviceStats,
  setCurrentDevice,
  selectDevices,
  selectCurrentDevice,
  selectDeviceLoading,
  selectDeviceLocations,
  selectDeviceStats,
  selectDeviceError,
  selectDeviceLocationsState,
} from '../store/slices/deviceSlice';
import { selectAuth, logout } from '../store/slices/authSlice';
import type { Device } from '../types';
import useWebSocket from '../hooks/useWebSocket';

const DashboardPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector(selectAuth);
  const devices = useAppSelector(selectDevices);
  const deviceLoading = useAppSelector(selectDeviceLoading);
  const selectedDevice = useAppSelector(selectCurrentDevice);
  const locations = useAppSelector(selectDeviceLocations);
  const stats = useAppSelector(selectDeviceStats);
  const locationsState = useAppSelector(selectDeviceLocationsState);
  const deviceError = useAppSelector(selectDeviceError);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [panelsVisible, setPanelsVisible] = useState<boolean>(true);
  const [latestOnly, setLatestOnly] = useState<boolean>(true);
  const [showAllDevices, setShowAllDevices] = useState<boolean>(false);
  const [dateStr, setDateStr] = useState<string | null>(null); // YYYY-MM-DD
  const [fromTimeStr, setFromTimeStr] = useState<string | null>(null); // HH:MM
  const [toTimeStr, setToTimeStr] = useState<string | null>(null); // HH:MM
  const pathFrom = useMemo(() => {
    if (!dateStr && !fromTimeStr) return null;
    const d = dateStr || new Date().toISOString().slice(0, 10);
    const t = fromTimeStr || '00:00';
    return new Date(`${d}T${t}:00`);
  }, [dateStr, fromTimeStr]);

  const pathTo = useMemo(() => {
    if (!dateStr && !toTimeStr) return null;
    const d = dateStr || new Date().toISOString().slice(0, 10);
    const t = toTimeStr || '23:59';
    return new Date(`${d}T${t}:59`);
  }, [dateStr, toTimeStr]);
  const { sendCommand } = useWebSocket();
  const [map, setMap] = useState<L.Map | null>(null);
  const [cachedDevice, setCachedDevice] = useState<Device | null>(null);
  const glassPanelSx = {
    backdropFilter: 'blur(16px)',
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    border: '1px solid rgba(255, 255, 255, 0.25)',
    boxShadow: '0 6px 18px rgba(15, 23, 42, 0.10)',
    borderRadius: 2,
    transition: 'background-color 350ms ease, backdrop-filter 350ms ease, border-color 350ms ease, box-shadow 350ms ease',
  } as const;

  const visitsCount = useMemo(() => {
    if (!locations?.length) return 0;
    const RADIUS_M = 20;
    const MIN_DURATION_MS = 60 * 1000;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const haversine = (lat1: number, lon1: number, lat2: number, lon2: number) => {
      const R = 6371000;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    };
    const sorted = [...locations].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    let centerLat = 0, centerLng = 0, count = 0;
    let start: Date | null = null, end: Date | null = null;
    let visits = 0;
    const flush = () => {
      if (start && end && count > 0) {
        const duration = end.getTime() - start.getTime();
        if (duration >= MIN_DURATION_MS) visits += 1;
      }
    };
    for (const loc of sorted) {
      const [lng, lat] = loc.location.coordinates as [number, number];
      const t = new Date(loc.timestamp);
      if (count === 0) {
        centerLat = lat; centerLng = lng; count = 1; start = t; end = t; continue;
      }
      const dist = haversine(centerLat, centerLng, lat, lng);
      if (dist <= RADIUS_M) {
        centerLat = (centerLat * count + lat) / (count + 1);
        centerLng = (centerLng * count + lng) / (count + 1);
        count += 1; end = t;
      } else {
        flush();
        centerLat = lat; centerLng = lng; count = 1; start = t; end = t;
      }
    }
    flush();
    return visits;
  }, [locations]);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }
    dispatch(fetchDevices());
  }, [dispatch, isAuthenticated]);


  useEffect(() => {
    if (!devices.length || selectedDeviceId) {
      return;
    }
    const first = devices[0];
    const firstId = first.id || first._id || first.deviceId;
    if (firstId) {
      handleSelectDevice(firstId, first as Device);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devices]);

  useEffect(() => {
    if (!selectedDeviceId) {
      return;
    }
    dispatch(fetchDevice(selectedDeviceId));
    dispatch(fetchDeviceLocations(selectedDeviceId));
    dispatch(fetchDeviceStats(selectedDeviceId));
  }, [dispatch, selectedDeviceId]);

  // Cache last selected device to avoid UI blink while loading next one
  useEffect(() => {
    if (selectedDevice && !deviceLoading) {
      setCachedDevice(selectedDevice);
    }
  }, [selectedDevice, deviceLoading]);

  const handleSelectDevice = (id: string, device?: Device) => {
    setSelectedDeviceId(id);
    const resolvedDevice =
      device || devices.find((item: Device) => (item.id || item._id || item.deviceId) === id);
    if (resolvedDevice) {
      dispatch(setCurrentDevice(resolvedDevice));
    }
  };

  const derivedStats = useMemo(() => {
    const total = devices.length;
    const active = devices.filter((d: Device) => d.isActive).length;
    return {
      total,
      active,
      inactive: total - active,
      lastUpdate: selectedDevice?.lastSeen,
      avgSpeed: stats?.stats?.avgSpeed ?? null,
      maxSpeed: stats?.stats?.maxSpeed ?? null,
      totalLocations: stats?.stats?.totalLocations ?? 0,
    };
  }, [devices, selectedDevice, stats]);

  // Cache last stable stats (avoid UI blinking when switching devices)
  const [cachedStats, setCachedStats] = useState(derivedStats);
  useEffect(() => {
    if (!deviceLoading) {
      setCachedStats(derivedStats);
    }
  }, [derivedStats, deviceLoading]);

  const metricsRow = useMemo(() => (
    <Box sx={{
      display: 'grid',
      gap: 2,
      gridTemplateColumns: { xs: '1fr', md: 'repeat(4, minmax(0, 1fr))' },
    }}>
      <MetricCard compact inlineLabel label="Total Devices" value={cachedStats.total} valueKey={`total-${cachedStats.total}`} icon={<DevicesOtherIcon />} />
      <MetricCard compact inlineLabel label="Active" value={cachedStats.active} valueKey={`active-${cachedStats.active}`} color="success" icon={<HealthAndSafetyIcon />} />
      <MetricCard compact inlineLabel label="Inactive" value={cachedStats.inactive} valueKey={`inactive-${cachedStats.inactive}`} color="warning" icon={<DevicesOtherIcon />} />
      <MetricCard compact inlineLabel label="Total Locations" value={visitsCount} valueKey={`visits-${visitsCount}`} color="info" icon={<MapIcon />} />
    </Box>
  ), [cachedStats.total, cachedStats.active, cachedStats.inactive, visitsCount]);

  const renderAuthNotice = () => (
    <Paper
      elevation={0}
      sx={{
        ...glassPanelSx,
        px: 6,
        py: 8,
        textAlign: 'center',
        border: '1px dashed rgba(255,255,255,0.45)',
      }}
    >
      <Stack spacing={3} alignItems="center">
        <Typography variant="h4" fontWeight={600}>
          Welcome to GPS Tracker Dashboard
        </Typography>
        <Typography variant="body1" color="text.secondary" maxWidth={560}>
          Login terlebih dahulu atau registrasikan akun untuk mulai mengelola perangkat GPS, memantau posisi
          real-time, dan melihat histori pergerakan.
        </Typography>
        <Stack direction="row" spacing={2}>
          <Button variant="contained" size="large" color="primary">
            Login
          </Button>
          <Button variant="outlined" size="large" color="secondary">
            Register
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );

  const handlePingDevice = () => {
    if (!selectedDevice) {
      return;
    }
    const deviceId = selectedDevice.deviceId;
    sendCommand(deviceId, 'PING');
  };

  return (
    <Box sx={{ position: 'relative', height: '100vh', bgcolor: 'background.default' }}>
      {/* Fullscreen background map */}
      {isAuthenticated && (
        <Box sx={{ position: 'absolute', inset: 0, zIndex: 0 }}>
          <MapView
            device={selectedDevice}
            devices={devices as unknown as Device[]}
            locations={locations}
            height="100vh"
            bare
            latestOnly={latestOnly}
            showAllDevices={showAllDevices}
            onMapReady={(m) => setMap(m)}
            from={pathFrom}
            to={pathTo}
          />
          {locationsState.loading && (
            <Skeleton
              variant="rectangular"
              width="100%"
              height="100%"
              sx={{ position: 'absolute', inset: 0, zIndex: 0, opacity: 0.35, transition: 'opacity 200ms ease', willChange: 'opacity' }}
            />
          )}
        </Box>
      )}

      {/* Overlay content */}
      <Box sx={{ position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'none' }}>
        {/* Toggle button */}
        <Box sx={{ position: 'absolute', top: 16, right: 16, zIndex: 2, pointerEvents: 'auto' }}>
          <Tooltip title={panelsVisible ? 'Sembunyikan panel' : 'Tampilkan panel'}>
            <IconButton color="primary" onClick={() => setPanelsVisible((prev) => !prev)}>
              {panelsVisible ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            </IconButton>
          </Tooltip>
        </Box>

        <Container maxWidth="xl" sx={{ pt: 3, pb: 3, pointerEvents: 'auto' }}>
          <Slide
            in={panelsVisible}
            direction="down"
            timeout={{ enter: 550, exit: 500 }}
            easing={{ enter: 'cubic-bezier(0.22, 1, 0.36, 1)', exit: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
            mountOnEnter
            unmountOnExit
            appear
          >
            <Stack spacing={2} sx={{ pointerEvents: panelsVisible ? 'auto' : 'none' }}>
              {/* Use cachedDevice to keep UI stable while switching */}
              <Stack direction="row" justifyContent="flex-end" spacing={2} alignItems="center" sx={{ px: 1 }}>
                  <Chip
                    icon={<SatelliteAltIcon />}
                    label={(cachedDevice || selectedDevice)?.deviceId || '-'}
                    color={(cachedDevice || selectedDevice)?.isActive ? 'success' : 'warning'}
                    variant="filled"
                    sx={{
                      fontWeight: 700,
                      bgcolor: (theme) => (cachedDevice || selectedDevice)?.isActive ? theme.palette.success.main : theme.palette.warning.main,
                      color: (theme) => theme.palette.getContrastText((cachedDevice || selectedDevice)?.isActive ? theme.palette.success.main : theme.palette.warning.main),
                      boxShadow: '0 3px 10px rgba(15,23,42,0.15)',
                      transition: 'none !important'
                    }}
                  />
                  <FormControlLabel
                    control={<Switch color="primary" checked={!latestOnly} onChange={(e) => setLatestOnly(!e.target.checked)} />}
                    label={
                      <Typography variant="button" sx={{ fontWeight: 700, letterSpacing: '0.08em' }}>
                        SHOW PATH
                      </Typography>
                    }
                  />
                  <FormControlLabel
                    control={<Switch color="primary" checked={showAllDevices} onChange={(e) => setShowAllDevices(e.target.checked)} disabled={!latestOnly} />}
                    label={
                      <Typography variant="button" sx={{ fontWeight: 700, letterSpacing: '0.08em' }}>
                        SHOW ALL DEVICES
                      </Typography>
                    }
                  />
                  <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    spacing={1.5}
                    alignItems="center"
                    sx={{ opacity: latestOnly ? 0.5 : 1, transition: 'opacity 250ms ease' }}
                  >
                      <TextField
                        label="Date"
                        type="date"
                        size="small"
                        value={dateStr ?? ''}
                        onChange={(e) => setDateStr(e.target.value || null)}
                        InputLabelProps={{ shrink: true }}
                        sx={{ minWidth: 170, bgcolor: 'rgba(255,255,255,0.9)', borderRadius: 1 }}
                        disabled={latestOnly}
                      />
                      <TextField
                        label="From"
                        type="time"
                        size="small"
                        value={fromTimeStr ?? ''}
                        onChange={(e) => setFromTimeStr(e.target.value || null)}
                        InputLabelProps={{ shrink: true }}
                        sx={{ minWidth: 150, bgcolor: 'rgba(255,255,255,0.9)', borderRadius: 1 }}
                        disabled={latestOnly}
                      />
                      <TextField
                        label="To"
                        type="time"
                        size="small"
                        value={toTimeStr ?? ''}
                        onChange={(e) => setToTimeStr(e.target.value || null)}
                        InputLabelProps={{ shrink: true }}
                        sx={{ minWidth: 150, bgcolor: 'rgba(255,255,255,0.9)', borderRadius: 1 }}
                        disabled={latestOnly}
                      />
                      <Button variant="text" disabled={latestOnly} onClick={() => { setDateStr(null); setFromTimeStr(null); setToTimeStr(null); }}>Clear</Button>
                  </Stack>
                  <Button
                    variant="contained"
                    color="primary"
                    sx={{ boxShadow: '0 6px 16px rgba(15,23,42,0.18)' }}
                    onClick={() => {
                      if (!map) return;
                      const indonesiaBounds = L.latLngBounds([[-11.0, 95.0], [6.5, 141.0]]);
                      map.fitBounds(indonesiaBounds, { padding: [24, 24] });
                    }}
                  >
                    Reset View
                  </Button>
                  <Button variant="contained" startIcon={<HistoryIcon />} onClick={handlePingDevice} disabled={!cachedDevice && !selectedDevice} sx={{ boxShadow: '0 6px 16px rgba(15,23,42,0.18)' }}>
                    Ping Device
                  </Button>
                  <Button
                    variant="contained"
                    color="secondary"
                    onClick={() => dispatch(logout())}
                    sx={{ boxShadow: '0 6px 16px rgba(15,23,42,0.18)' }}
                  >
                    Logout
                  </Button>
              </Stack>

              {!isAuthenticated ? (
                renderAuthNotice()
              ) : (
                <Stack spacing={2}>
                  {/* Metric cards row */}
                  {metricsRow}

                  {/* Panels above the map */}
                  <Box sx={{
                    display: 'grid',
                    gap: 2,
                    gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1.4fr)' },
                    alignItems: 'stretch',
                  }}>
                    <Stack spacing={1.5}>
                      <DeviceList
                        devices={devices}
                        selectedId={selectedDeviceId}
                        onSelect={(id) => handleSelectDevice(id)}
                        loading={deviceLoading && devices.length === 0}
                        containerSx={glassPanelSx}
                        onRefresh={() => dispatch(fetchDevices())}
                      />
                      {deviceError && (
                        <Paper sx={{ ...glassPanelSx, p: 2 }}>
                          <Typography variant="subtitle2" color="error">
                            {deviceError}
                          </Typography>
                        </Paper>
                      )}
                    </Stack>

                    <Stack spacing={1.5}>
                      <Paper sx={{ ...glassPanelSx, p: 2 }}>
                        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} divider={<Divider flexItem orientation="vertical" />}>
                          <Stack spacing={0.5} flex={1}>
                            <Typography variant="subtitle2" color="text.secondary">Last Update</Typography>
                            <Typography variant="body2" sx={{ fontWeight: 400 }}>
                              {cachedStats.lastUpdate ? new Date(cachedStats.lastUpdate).toLocaleString() : '-'}
                            </Typography>
                          </Stack>
                          <Stack spacing={0.5} flex={1}>
                            <Typography variant="subtitle2" color="text.secondary">Average Speed</Typography>
                            <Typography variant="body2" sx={{ fontWeight: 400 }}>
                              {cachedStats.avgSpeed ? `${cachedStats.avgSpeed.toFixed(1)} km/h` : '-'}
                            </Typography>
                          </Stack>
                          <Stack spacing={0.5} flex={1}>
                            <Typography variant="subtitle2" color="text.secondary">Max Speed</Typography>
                            <Typography variant="body2" sx={{ fontWeight: 400 }}>
                              {cachedStats.maxSpeed ? `${cachedStats.maxSpeed.toFixed(1)} km/h` : '-'}
                            </Typography>
                          </Stack>
                        </Stack>
                      </Paper>

                      <LocationHistoryTable locations={locations} containerSx={glassPanelSx} />
                    </Stack>
                  </Box>
                </Stack>
              )}
            </Stack>
          </Slide>
        </Container>
        {/* Footer copyright */}
        <Box sx={{ position: 'absolute', bottom: 8, left: 16, opacity: 0.8 }}>
          <Typography variant="caption" color="text.secondary">
            © dwuiarsana {new Date().getFullYear()}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};
export default DashboardPage;
