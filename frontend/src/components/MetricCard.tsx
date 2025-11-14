import { Paper, Stack, Typography, Avatar, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { ReactNode } from 'react';

type MetricColor = 'primary' | 'secondary' | 'success' | 'warning' | 'info' | 'error';

interface MetricCardProps {
  label: string;
  value: ReactNode;
  caption?: string;
  icon?: ReactNode;
  color?: MetricColor;
  compact?: boolean;
  inlineLabel?: boolean;
}

const MetricCard: React.FC<MetricCardProps> = ({ label, value, caption, icon, color = 'primary', compact = false, inlineLabel = false }) => {
  const theme = useTheme();

  const paletteColor = (
    {
      primary: theme.palette.primary,
      secondary: theme.palette.secondary,
      success: theme.palette.success,
      warning: theme.palette.warning,
      info: theme.palette.info,
      error: theme.palette.error,
    } as Record<MetricColor, typeof theme.palette.primary>
  )[color];

  return (
    <Paper sx={{ p: compact ? 1.5 : 2.5, height: '100%' }}>
      <Stack direction="row" alignItems="center" spacing={compact ? 1.5 : 2}>
        {icon && (
          <Avatar
            variant="rounded"
            sx={{
              bgcolor: alpha(paletteColor.main, 0.12),
              color: paletteColor.main,
              border: `1px solid ${alpha(paletteColor.main, 0.24)}`,
              width: compact ? 36 : 44,
              height: compact ? 36 : 44,
            }}
          >
            {icon}
          </Avatar>
        )}
        <Stack spacing={compact ? 0.25 : 0.5}>
          {inlineLabel ? (
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography
                variant={compact ? 'h5' : 'h4'}
                component="div"
                sx={{
                  fontWeight: 700,
                  lineHeight: 1,
                  fontSize: { xs: theme.typography.h5.fontSize, md: theme.typography.h3.fontSize },
                }}
              >
                {value}
              </Typography>
              <Typography
                variant="overline"
                color="text.secondary"
                sx={{
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  lineHeight: 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                {label}
              </Typography>
            </Stack>
          ) : (
            <>
              <Typography variant={compact ? 'caption' : 'subtitle2'} color="text.secondary">
                {label}
              </Typography>
              <Typography variant={compact ? 'h6' : 'h5'} component="div">
                {value}
              </Typography>
            </>
          )}
          {!compact && !inlineLabel && caption && (
            <Typography variant="caption" color="text.secondary">
              {caption}
            </Typography>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}
;

export default MetricCard;
