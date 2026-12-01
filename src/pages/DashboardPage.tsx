import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import { usePolling } from '../usePolling';
import { formatDateTime, formatDay } from '../format';
import { stateColors } from '../theme';

function Stat({ label, value, testId }: { label: string; value: string | number; testId?: string }) {
  return (
    <Paper sx={{ p: 2, flex: '1 1 140px' }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography sx={{ fontWeight: 700 }} variant="h4" data-testid={testId}>
        {value}
      </Typography>
    </Paper>
  );
}

export default function DashboardPage() {
  const { data, error } = usePolling(api.dashboard, 5000);
  const { data: pallets } = usePolling(() => api.pallets(), 5000);
  const [query, setQuery] = useState('');

  const chartData = useMemo(
    () => (data?.history ?? []).map((d) => ({ ...d, label: d.is_today ? 'Today' : formatDay(d.date) })),
    [data],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (pallets ?? []).filter(
      (p) =>
        !q ||
        p.pallet_number.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.product_name.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q),
    );
  }, [pallets, query]);

  return (
    <Stack spacing={2}>
      <Typography sx={{ fontWeight: 700 }} variant="h5" component="h1">
        Auditor dashboard
      </Typography>
      {error && <Alert severity="warning">{error}</Alert>}
      {data && (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            <Stat label="Occupied locations" value={data.summary.occupied} testId="stat-occupied" />
            <Stat label="Free locations" value={data.summary.free} testId="stat-free" />
            <Stat label="Occupancy" value={`${data.summary.occupancy_percent}%`} />
            <Stat label="Units in stock" value={data.total_quantity} />
          </Box>

          <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
            <Typography variant="h6" gutterBottom>
              Occupancy over the past 7 days
            </Typography>
            <Box sx={{ width: '100%', height: 280 }} data-testid="history-chart">
              <ResponsiveContainer>
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} />
                  <YAxis domain={[0, data.summary.capacity]} allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="occupied" name="Occupied" stackId="cap" fill={stateColors.occupied.border} />
                  <Bar dataKey="free" name="Free" stackId="cap" fill={stateColors.free.border} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
              {data.history_definition} Days are calendar days in the server time zone; sample history comes from the
              seeded load/unload log.
            </Typography>
            <TableContainer sx={{ mt: 1 }}>
              <Table size="small" aria-label="Daily occupancy">
                <TableHead>
                  <TableRow>
                    <TableCell>Day</TableCell>
                    <TableCell align="right">Occupied</TableCell>
                    <TableCell align="right">Free</TableCell>
                    <TableCell align="right">Loads</TableCell>
                    <TableCell align="right">Unloads</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {chartData.map((d) => (
                    <TableRow key={d.date}>
                      <TableCell>{d.label}</TableCell>
                      <TableCell align="right">{d.occupied}</TableCell>
                      <TableCell align="right">{d.free}</TableCell>
                      <TableCell align="right">{d.loads}</TableCell>
                      <TableCell align="right">{d.unloads}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>

          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="h6" gutterBottom>
                Stock by product
              </Typography>
              {data.products.length === 0 ? (
                <Typography color="text.secondary">No stock.</Typography>
              ) : (
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Product</TableCell>
                      <TableCell align="right">Pallets</TableCell>
                      <TableCell align="right">Units</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.products.map((p) => (
                      <TableRow key={p.product_name}>
                        <TableCell>{p.product_name}</TableCell>
                        <TableCell align="right">{p.pallets}</TableCell>
                        <TableCell align="right">{p.quantity}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Paper>
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="h6" gutterBottom>
                Warehouse notes
              </Typography>
              <Stack spacing={1}>
                <Typography variant="body2">
                  <strong>Oldest pallet:</strong>{' '}
                  {data.oldest_pallet
                    ? `${data.oldest_pallet.pallet_number} at ${data.oldest_pallet.location}, loaded ${formatDateTime(data.oldest_pallet.loaded_at)}`
                    : '—'}
                </Typography>
                <Typography variant="body2">
                  <strong>Free locations:</strong> {data.free_locations.join(', ') || 'none (warehouse full)'}
                </Typography>
              </Stack>
              <Typography variant="subtitle2" sx={{ mt: 2 }}>
                Recent movements
              </Typography>
              <Stack spacing={0.5} sx={{ mt: 0.5 }} data-testid="recent-movements">
                {data.recent_movements.map((m) => (
                  <Typography key={m.id} variant="body2">
                    <Chip size="small" label={m.action} color={m.action === 'load' ? 'success' : 'error'} variant="outlined" sx={{ mr: 1 }} />
                    {m.pallet_number} {m.action === 'load' ? '→' : '←'} {m.location} · {m.performed_by || 'unknown'} ·{' '}
                    {formatDateTime(m.created_at)}
                  </Typography>
                ))}
              </Stack>
            </Paper>
          </Box>
        </>
      )}

      <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Typography variant="h6">Pallets in stock</Typography>
          <TextField size="small" label="Search pallets" value={query} onChange={(e) => setQuery(e.target.value)} />
        </Box>
        <TableContainer>
          <Table size="small" aria-label="Pallets in stock" data-testid="pallet-table">
            <TableHead>
              <TableRow>
                <TableCell>Location</TableCell>
                <TableCell>Pallet</TableCell>
                <TableCell>Barcode</TableCell>
                <TableCell>Product</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell>Loaded</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.location}</TableCell>
                  <TableCell>{p.pallet_number}</TableCell>
                  <TableCell>{p.barcode}</TableCell>
                  <TableCell>{p.product_name}</TableCell>
                  <TableCell align="right">{p.quantity}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(p.loaded_at)}</TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6}>No matching pallets.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Stack>
  );
}
