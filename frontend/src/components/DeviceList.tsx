import { Paper, List, ListItemButton, ListItemAvatar, Avatar, ListItemText, Chip, Stack, Typography, CircularProgress, Box, Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Alert } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import PowerSettingsNewIcon from '@mui/icons-material/PowerSettingsNew';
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
          <DialogContent sx={{ pt: 1 }}>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <Stack spacing={2}>
              <TextField label="Device ID" value={deviceId} onChange={(e) => setDeviceId(e.target.value)} fullWidth autoFocus disabled={submitting} />
              <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} fullWidth disabled={submitting} />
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
                    <Typography variant="body2" color="text.secondary">
                      Last seen {lastSeen}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Speed: {typeof device.currentLocation?.speed === 'number' ? `${device.currentLocation.speed.toFixed(1)} km/h` : '-'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Battery: {typeof device.currentLocation?.battery?.level === 'number' ? `${Math.round(device.currentLocation.battery.level)}%` : '-'}
                      {device.currentLocation?.battery ? (device.currentLocation.battery.isCharging ? ' (charging)' : ' (discharging)') : ''}
                    </Typography>
                  </Stack>
                }
              />
            </ListItemButton>
          );
        })}
      </List>
      <Dialog open={open} onClose={() => !submitting && setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Add Device</DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <Stack spacing={2}>
            <TextField label="Device ID" value={deviceId} onChange={(e) => setDeviceId(e.target.value)} fullWidth autoFocus disabled={submitting} />
            <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} fullWidth disabled={submitting} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={submitting}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={submitting}>Save</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};

export default DeviceList;
