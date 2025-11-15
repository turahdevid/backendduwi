import * as React from 'react';
import { Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, Stack } from '@mui/material';
import type { Location } from '../types';
import type { SxProps, Theme } from '@mui/material/styles';
import { format } from 'date-fns';

interface LocationHistoryTableProps {
  locations: Location[];
  height?: number;
  containerSx?: SxProps<Theme>;
}

const headers = ['Start', 'End', 'Duration', 'Center Lat', 'Center Lng', 'Points'];

type Visit = {
  start: Date;
  end: Date;
  centerLat: number;
  centerLng: number;
  count: number;
};

const RADIUS_M = 20; // meters
const MIN_DURATION_MS = 60 * 1000; // 1 minute

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371000; // Earth radius in meters
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

const LocationHistoryTable: React.FC<LocationHistoryTableProps> = ({ locations, height = 360, containerSx }) => {
  const mergedSx: SxProps<Theme> = containerSx
    ? ([...(Array.isArray(containerSx) ? containerSx : [containerSx]), { overflow: 'hidden', height }] as SxProps<Theme>)
    : { overflow: 'hidden', height };

  const visits = React.useMemo<Visit[]>(() => {
    if (!locations?.length) return [];
    // Sort chronologically by timestamp (oldest first)
    const sorted = [...locations].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    const out: Visit[] = [];
    let centerLat = 0;
    let centerLng = 0;
    let count = 0;
    let start: Date | null = null;
    let end: Date | null = null;

    const flushIfVisit = () => {
      if (start && end && count > 0) {
        const duration = end.getTime() - start.getTime();
        if (duration >= MIN_DURATION_MS) {
          out.push({ start, end, centerLat, centerLng, count });
        }
      }
    };

    for (const loc of sorted) {
      const [lng, lat] = loc.location.coordinates as [number, number];
      const t = new Date(loc.timestamp);
      if (count === 0) {
        centerLat = lat;
        centerLng = lng;
        count = 1;
        start = t;
        end = t;
        continue;
      }

      const dist = haversineMeters(centerLat, centerLng, lat, lng);
      if (dist <= RADIUS_M) {
        // Update running center (incremental average)
        centerLat = (centerLat * count + lat) / (count + 1);
        centerLng = (centerLng * count + lng) / (count + 1);
        count += 1;
        end = t;
      } else {
        // Leaving current cluster
        flushIfVisit();
        // Start new cluster
        centerLat = lat;
        centerLng = lng;
        count = 1;
        start = t;
        end = t;
      }
    }
    // finalize
    flushIfVisit();

    // Show latest visits first in UI
    return out.sort((a, b) => b.end.getTime() - a.end.getTime());
  }, [locations]);

  return (
    <Paper elevation={0} sx={mergedSx}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" px={2} py={1.5}>
        <Typography variant="subtitle1" fontWeight={600}>
          Location History (Visits)
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Showing latest {Math.min(visits.length, 20)} visits
        </Typography>
      </Stack>
      <TableContainer sx={{ maxHeight: height - 64 }}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              {headers.map((header) => (
                <TableCell key={header}>
                  {header}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {visits.slice(0, 20).map((v, idx) => (
              <TableRow key={`${v.start.toISOString()}_${idx}`} hover>
                <TableCell>{format(v.start, 'PPpp')}</TableCell>
                <TableCell>{format(v.end, 'PPpp')}</TableCell>
                <TableCell>{formatDuration(v.end.getTime() - v.start.getTime())}</TableCell>
                <TableCell>{v.centerLat.toFixed(6)}</TableCell>
                <TableCell>{v.centerLng.toFixed(6)}</TableCell>
                <TableCell>{v.count}</TableCell>
              </TableRow>
            ))}
            {!visits.length && (
              <TableRow>
                <TableCell colSpan={headers.length} align="center">
                  <Typography variant="body2" color="text.secondary" py={3}>
                    No visits detected yet for this device.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
};

export default LocationHistoryTable;
