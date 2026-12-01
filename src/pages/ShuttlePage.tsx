import { Alert, Box, Chip, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { api } from '../api';
import { usePolling } from '../usePolling';
import { formatDateTime } from '../format';

const STATUS_COLORS: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
  idle: 'success',
  busy: 'info',
  charging: 'warning',
  maintenance: 'error',
  offline: 'error',
};

export default function ShuttlePage() {
  const { data: shuttle, error } = usePolling(api.shuttle, 5000);
  const battery = shuttle?.battery_percent ?? 0;
  const batteryColor = battery < 20 ? 'error' : battery < 50 ? 'warning' : 'success';

  return (
    <Stack spacing={2}>
      <Typography sx={{ fontWeight: 700 }} variant="h5" component="h1">
        Shuttle status
      </Typography>
      {error && <Alert severity="warning">{error}</Alert>}
      {shuttle && (
        <Paper sx={{ p: { xs: 2, sm: 3 }, maxWidth: 520 }} data-testid="shuttle-card">
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="overline" color="text.secondary">
                Identifier
              </Typography>
              <Typography variant="h6" data-testid="shuttle-id">
                {shuttle.identifier}
              </Typography>
            </Box>
            <Box>
              <Typography sx={{ display: 'block' }} variant="overline" color="text.secondary">
                Status
              </Typography>
              <Chip label={shuttle.status_label} color={STATUS_COLORS[shuttle.status] ?? 'default'} data-testid="shuttle-status" />
              {!shuttle.accepting_operations && (
                <Alert severity="warning" sx={{ mt: 1 }}>
                  Load and unload are paused while the shuttle is {shuttle.status_label.toLowerCase()}.
                </Alert>
              )}
            </Box>
            <Box>
              <Typography variant="overline" color="text.secondary">
                Battery
              </Typography>
              <Typography variant="h6" data-testid="shuttle-battery">
                {battery}%
              </Typography>
              <LinearProgress
                variant="determinate"
                value={battery}
                color={batteryColor}
                sx={{ height: 10, borderRadius: 5 }}
                aria-label="Battery level"
              />
            </Box>
            <Typography variant="body2" color="text.secondary">
              Last operation: {formatDateTime(shuttle.last_operation_at)}
            </Typography>
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
