import { Paper, List, ListItemButton, ListItemAvatar, Avatar, ListItemText, Chip, Stack, Typography, CircularProgress, Box, Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Alert, IconButton, Tooltip } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import PowerSettingsNewIcon from '@mui/icons-material/PowerSettingsNew';
import SpeedRounded from '@mui/icons-material/SpeedRounded';
import SatelliteAltRounded from '@mui/icons-material/SatelliteAltRounded';
import BatteryChargingFullRounded from '@mui/icons-material/BatteryChargingFullRounded';
import Battery0BarRounded from '@mui/icons-material/Battery0BarRounded';
import Battery2BarRounded from '@mui/icons-material/Battery2BarRounded';
import Battery4BarRounded from '@mui/icons-material/Battery4BarRounded';
import Battery6BarRounded from '@mui/icons-material/Battery6BarRounded';
import BatteryFullRounded from '@mui/icons-material/BatteryFullRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import type { Device } from '../types';
import { formatDistanceToNow } from 'date-fns';
import { useState } from 'react';
import { apiService } from '../services/api';

interface DeviceListProps {
  devices: Device[];
  selectedId?: string;
  onSelect: (deviceId: string) => void;
  loading?: boolean;
  containerSx?: SxProps<Theme>;
  onRefresh?: () => void;
}

const DeviceList: React.FC<DeviceListProps> = ({ devices, selectedId, onSelect, loading, containerSx, onRefresh }) => {
  const mergeSx = (base: SxProps<Theme>): SxProps<Theme> =>
    containerSx ? ([...(Array.isArray(containerSx) ? containerSx : [containerSx]), base] as SxProps<Theme>) : base;

  const [open, setOpen] = useState(false);
  const [deviceId, setDeviceId] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Device | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!deviceId || !name) {
      setError('Device ID and Name are required');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiService.createDevice({ deviceId, name });
      setOpen(false);
      setDeviceId('');
      setName('');
      onRefresh && onRefresh();
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to create device');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestDelete = (device: Device) => {
    setDeleteTarget(device);
    setDeleteError(null);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    let id = deleteTarget.id || deleteTarget._id;
    if (!id) {
      try {
        // Fallback: resolve by deviceId from the list endpoint
        const { data } = await apiService.getDevices();
        const found = (data || []).find((d: any) => d.deviceId === deleteTarget.deviceId);
        id = found?.id || found?._id;
      } catch (e) {
        // ignore, handled below
      }
      if (!id) {
        setDeleteError('Unable to resolve device internal id. Please refresh the page and try again.');
        return;
      }
    }
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await apiService.deleteDevice(id);
      if (selectedId === id) {
        onSelect('');
      }
      setDeleteTarget(null);
      onRefresh && onRefresh();
    } catch (e: any) {
      setDeleteError(e?.response?.data?.error || 'Failed to delete device');
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return (
      <Paper elevation={0} sx={mergeSx({ p: 3, textAlign: 'center' })}>
        <CircularProgress size={32} />
        <Typography variant="subtitle1" sx={{ mt: 2 }}>
          Loading devices...
        </Typography>
      </Paper>
    );
  }

  if (!devices.length) {
    return (
      <Paper elevation={0} sx={mergeSx({})}>
        <Box px={2} pt={2} pb={1}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="subtitle1" fontWeight={600}>
              Devices
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip label={`0 total`} size="small" color="primary" variant="outlined" />
              <Button size="small" variant="contained" onClick={() => setOpen(true)}>Add Device</Button>
            </Stack>
          </Stack>
        </Box>
        <Box px={2} pb={2}>
          <Typography variant="h6" align="center">No devices yet</Typography>
          <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 1 }}>
            Register a device to start tracking locations.
          </Typography>
        </Box>
        <Dialog open={open} onClose={() => !submitting && setOpen(false)} fullWidth maxWidth="xs">
          <DialogTitle>Add Device</DialogTitle>
          <DialogContent sx={{ pt: 1, overflow: 'visible' }}>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <Stack spacing={2}>
              <TextField
                label="Device ID"
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                fullWidth
                autoFocus
                disabled={submitting}
                variant="outlined"
                autoComplete="off"
                sx={{
                  '& .MuiOutlinedInput-root': { overflow: 'visible' },
                  '& .MuiOutlinedInput-notchedOutline': { overflow: 'visible' },
                  '& .MuiOutlinedInput-root > fieldset': { overflow: 'visible' },
                  '& .MuiInputLabel-root': { overflow: 'visible', zIndex: 2 },
                }}
              />
              <TextField
                label="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                fullWidth
                disabled={submitting}
                variant="outlined"
                autoComplete="off"
                sx={{
                  '& .MuiOutlinedInput-root': { overflow: 'visible' },
                  '& .MuiOutlinedInput-notchedOutline': { overflow: 'visible' },
                  '& .MuiOutlinedInput-root > fieldset': { overflow: 'visible' },
                  '& .MuiInputLabel-root': { overflow: 'visible', zIndex: 2 },
                }}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)} disabled={submitting}>Cancel</Button>
            <Button variant="contained" onClick={handleCreate} disabled={submitting}>Save</Button>
          </DialogActions>
        </Dialog>
      </Paper>
    );
  }

  return (
    <Paper elevation={0} sx={mergeSx({})}>
      <Box px={2} pt={2} pb={1}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="subtitle1" fontWeight={600}>
            Devices
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <Chip label={`${devices.length} total`} size="small" color="primary" variant="outlined" />
            <Button size="small" variant="contained" onClick={() => setOpen(true)}>Add Device</Button>
          </Stack>
        </Stack>
      </Box>
      <List disablePadding>
        {devices.map((device) => {
          const id = device.id || device._id || device.deviceId;
          const lastSeen = device.lastSeen ? formatDistanceToNow(new Date(device.lastSeen), { addSuffix: true }) : 'Unknown';
          return (
            <ListItemButton
              key={id}
              selected={id === selectedId}
              onClick={() => onSelect(id)}
              sx={{ px: 2, py: 1.25, alignItems: 'flex-start' }}
            >
              <ListItemAvatar>
                <Avatar variant="rounded" sx={{ bgcolor: 'primary.main' }}>
                  <GpsFixedIcon fontSize="small" />
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="subtitle1" fontWeight={600}>
                      {device.name}
                    </Typography>
                    <Chip
                      size="small"
                      label={device.isActive ? 'Active' : 'Inactive'}
                      icon={<PowerSettingsNewIcon fontSize="inherit" />}
                      color={device.isActive ? 'success' : 'default'}
                      variant={device.isActive ? 'filled' : 'outlined'}
                    />
                  </Stack>
                }
                secondary={
                  <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                    <Typography variant="body2" color="text.secondary">
                      Device ID: {device.deviceId}
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                      <Typography variant="body2" color="text.secondary">
                        Last seen {lastSeen}
                      </Typography>
                      <Stack direction="row" spacing={2} alignItems="center">
                        {/* Speed */}
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          <SpeedRounded fontSize="small" color="action" />
                          <Typography variant="body2" color="text.secondary">
                            {typeof device.currentLocation?.speed === 'number' ? `${device.currentLocation.speed.toFixed(1)} km/h` : '-'}
                          </Typography>
                        </Stack>
                        {/* Satellites */}
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          <SatelliteAltRounded fontSize="small" color="action" />
                          <Typography variant="body2" color="text.secondary">
                            {typeof device.currentLocation?.satellites === 'number' ? `${device.currentLocation.satellites}` : '-'}
                          </Typography>
                        </Stack>
                        {/* Battery with color-coded icon */}
                        {(() => {
                          const level = typeof device.currentLocation?.battery?.level === 'number' ? Math.round(device.currentLocation.battery.level) : null;
                          const charging = !!device.currentLocation?.battery?.isCharging;
                          const color = level == null ? 'text.secondary' : level < 20 ? 'error.main' : level < 50 ? 'warning.main' : 'success.main';
                          const Icon = (() => {
                            if (charging) return BatteryChargingFullRounded;
                            if (level == null) return Battery4BarRounded;
                            if (level < 5) return Battery0BarRounded;
                            if (level < 25) return Battery2BarRounded;
                            if (level < 60) return Battery4BarRounded;
                            if (level < 85) return Battery6BarRounded;
                            return BatteryFullRounded;
                          })();
                          return (
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              <Icon fontSize="small" sx={{ color }} />
                              <Typography variant="body2" sx={{ color }}>
                                {level != null ? `${level}%` : '-'}
                              </Typography>
                            </Stack>
                          );
                        })()}
                        {/* Delete */}
                        <Tooltip title="Delete device">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleRequestDelete(device);
                            }}
                          >
                            <DeleteOutlineRounded fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </Box>
                  </Stack>
                }
              />
            </ListItemButton>
          );
        })}
      </List>
      <Dialog open={open} onClose={() => !submitting && setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Add Device</DialogTitle>
        <DialogContent sx={{ pt: 1, overflow: 'visible' }}>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <Stack spacing={2}>
            <TextField
              label="Device ID"
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              fullWidth
              autoFocus
              disabled={submitting}
              variant="outlined"
              autoComplete="off"
              sx={{
                '& .MuiOutlinedInput-root': { overflow: 'visible' },
                '& .MuiOutlinedInput-notchedOutline': { overflow: 'visible' },
                '& .MuiOutlinedInput-root > fieldset': { overflow: 'visible' },
                '& .MuiInputLabel-root': { overflow: 'visible', zIndex: 2 },
              }}
            />
            <TextField
              label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              fullWidth
              disabled={submitting}
              variant="outlined"
              autoComplete="off"
              sx={{
                '& .MuiOutlinedInput-root': { overflow: 'visible' },
                '& .MuiOutlinedInput-notchedOutline': { overflow: 'visible' },
                '& .MuiOutlinedInput-root > fieldset': { overflow: 'visible' },
                '& .MuiInputLabel-root': { overflow: 'visible', zIndex: 2 },
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={submitting}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={submitting}>Save</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={!!deleteTarget} onClose={() => !deleteLoading && setDeleteTarget(null)} fullWidth maxWidth="xs">
        <DialogTitle>Delete Device</DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          {deleteError && <Alert severity="error" sx={{ mb: 2 }}>{deleteError}</Alert>}
          <Typography variant="body2" color="text.secondary">
            Are you sure you want to delete
            {' '}
            <Typography component="span" fontWeight={600} color="text.primary">
              {deleteTarget?.name || deleteTarget?.deviceId}
            </Typography>
            {' '}device? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)} disabled={deleteLoading}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleDelete} disabled={deleteLoading}>
            {deleteLoading ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};

export default DeviceList;
