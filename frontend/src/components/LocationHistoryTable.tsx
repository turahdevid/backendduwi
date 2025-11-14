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

const headers = ['Timestamp', 'Latitude', 'Longitude', 'Speed (km/h)', 'Accuracy (m)'];

const LocationHistoryTable: React.FC<LocationHistoryTableProps> = ({ locations, height = 360, containerSx }) => {
  const mergedSx: SxProps<Theme> = containerSx
    ? ([...(Array.isArray(containerSx) ? containerSx : [containerSx]), { overflow: 'hidden', height }] as SxProps<Theme>)
    : { overflow: 'hidden', height };

  return (
    <Paper elevation={0} sx={mergedSx}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" px={2} py={1.5}>
        <Typography variant="subtitle1" fontWeight={600}>
          Location History
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Showing latest {Math.min(locations.length, 20)} points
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
            {locations.slice(0, 20).map((loc) => {
              const [lng, lat] = loc.location.coordinates;
              return (
                <TableRow key={loc.id || loc._id || loc.timestamp} hover>
                  <TableCell>{format(new Date(loc.timestamp), 'PPpp')}</TableCell>
                  <TableCell>{lat.toFixed(6)}</TableCell>
                  <TableCell>{lng.toFixed(6)}</TableCell>
                  <TableCell>{loc.speed ? loc.speed.toFixed(1) : '-'}</TableCell>
                  <TableCell>{loc.accuracy ? loc.accuracy.toFixed(1) : '-'}</TableCell>
                </TableRow>
              );
            })}
            {!locations.length && (
              <TableRow>
                <TableCell colSpan={headers.length} align="center">
                  <Typography variant="body2" color="text.secondary" py={3}>
                    No location records yet for this device.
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
