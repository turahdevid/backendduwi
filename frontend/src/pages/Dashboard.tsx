import { useEffect, useMemo, useState } from 'react';
import { Box, Container, Stack, Typography, Paper, Button, Chip, Divider, Skeleton, IconButton, Tooltip, Slide } from '@mui/material';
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
} from '../store/slices/deviceSlice';
import { selectAuth } from '../store/slices/authSlice';
import type { Device } from '../types';
import useWebSocket from '../hooks/useWebSocket';
import type { RootState } from '../store/store';

const DashboardPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector(selectAuth);
  const devices = useAppSelector(selectDevices);
  const deviceLoading = useAppSelector(selectDeviceLoading);
  const selectedDevice = useAppSelector(selectCurrentDevice);
  const locations = useAppSelector(selectDeviceLocations);
  const stats = useAppSelector(selectDeviceStats);
  const locationsState = useAppSelector((state: RootState) => state.device.locations);
  const deviceError = useAppSelector((state: RootState) => state.device.error);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [panelsVisible, setPanelsVisible] = useState<boolean>(true);
  const { sendCommand } = useWebSocket();
  const glassPanelSx = {
    backdropFilter: 'blur(16px)',
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    border: '1px solid rgba(255, 255, 255, 0.25)',
    boxShadow: '0 6px 18px rgba(15, 23, 42, 0.10)',
    borderRadius: 2,
    transition: 'background-color 350ms ease, backdrop-filter 350ms ease, border-color 350ms ease, box-shadow 350ms ease',
  } as const;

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
          {locationsState.loading ? (
            <Skeleton variant="rectangular" width="100%" height="100%" />
          ) : (
            <MapView device={selectedDevice} locations={locations} height="100vh" bare />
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
              {selectedDevice && (
                <Stack direction="row" justifyContent="flex-end" spacing={2} alignItems="center">
                  <Chip
                    icon={<SatelliteAltIcon />}
                    label={selectedDevice.deviceId}
                    color={selectedDevice.isActive ? 'success' : 'default'}
                    variant={selectedDevice.isActive ? 'filled' : 'outlined'}
                  />
                  <Button variant="outlined" startIcon={<HistoryIcon />} onClick={handlePingDevice}>
                    Ping Device
                  </Button>
                </Stack>
              )}

              {!isAuthenticated ? (
                renderAuthNotice()
              ) : (
                <Stack spacing={2}>
                  {/* Metric cards row */}
                  <Box sx={{
                    display: 'grid',
                    gap: 2,
                    gridTemplateColumns: { xs: '1fr', md: 'repeat(4, minmax(0, 1fr))' },
                  }}>
                    <MetricCard compact inlineLabel label="Total Devices" value={deviceLoading ? <Skeleton width={60} /> : derivedStats.total} caption="Jumlah perangkat terdaftar" icon={<DevicesOtherIcon />} />
                    <MetricCard compact inlineLabel label="Active" value={deviceLoading ? <Skeleton width={40} /> : derivedStats.active} caption="Perangkat aktif" color="success" icon={<HealthAndSafetyIcon />} />
                    <MetricCard compact inlineLabel label="Inactive" value={deviceLoading ? <Skeleton width={40} /> : derivedStats.inactive} caption="Perangkat tidak aktif" color="warning" icon={<DevicesOtherIcon />} />
                    <MetricCard compact inlineLabel label="Total Locations" value={stats ? derivedStats.totalLocations : '-'} caption="Titik koordinat tersimpan" color="info" icon={<MapIcon />} />
                  </Box>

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
                        loading={deviceLoading}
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
                            <Typography variant="h6">{derivedStats.lastUpdate ? new Date(derivedStats.lastUpdate).toLocaleString() : '-'}</Typography>
                          </Stack>
                          <Stack spacing={0.5} flex={1}>
                            <Typography variant="subtitle2" color="text.secondary">Average Speed</Typography>
                            <Typography variant="h6">{derivedStats.avgSpeed ? `${derivedStats.avgSpeed.toFixed(1)} km/h` : '-'}</Typography>
                          </Stack>
                          <Stack spacing={0.5} flex={1}>
                            <Typography variant="subtitle2" color="text.secondary">Max Speed</Typography>
                            <Typography variant="h6">{derivedStats.maxSpeed ? `${derivedStats.maxSpeed.toFixed(1)} km/h` : '-'}</Typography>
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
      </Box>
    </Box>
  );
};
export default DashboardPage;
