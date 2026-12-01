import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { usePolling } from '../usePolling';
import { formatTime } from '../format';
import { canOperate } from '../types';
import WarehouseGrid, { Legend } from '../components/WarehouseGrid';
import LoadDialog from '../components/LoadDialog';
import PalletDetails from '../components/PalletDetails';

type Notice = { severity: 'success' | 'error'; message: string };

export default function MapPage() {
  const { user } = useAuth();
  const operator = canOperate(user?.role);
  const { data, error, lastUpdated, refresh } = usePolling(api.map);
  const [selected, setSelected] = useState<string | null>(null);
  const [loadOpen, setLoadOpen] = useState(false);
  const [confirmUnload, setConfirmUnload] = useState(false);
  const [unloading, setUnloading] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const locations = data?.locations ?? [];
  const selectedLoc = locations.find((l) => l.code === selected) ?? null;
  const freeLocations = locations.filter((l) => l.kind === 'storage' && !l.is_occupied).map((l) => l.code);

  const doUnload = async () => {
    if (!selectedLoc?.pallet) return;
    setUnloading(true);
    try {
      const res = await api.unload(selectedLoc.code, selectedLoc.pallet.pallet_number);
      setNotice({ severity: 'success', message: res.detail });
    } catch (err) {
      setNotice({ severity: 'error', message: err instanceof ApiError ? err.message : 'Unload failed.' });
    } finally {
      setUnloading(false);
      setConfirmUnload(false);
      void refresh();
    }
  };

  return (
    <Stack spacing={2}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, justifyContent: 'space-between' }}>
        <Box>
          <Typography sx={{ fontWeight: 700 }} variant="h5" component="h1">
            Warehouse map
          </Typography>
          <Typography variant="body2" color="text.secondary" data-testid="map-summary">
            {data
              ? `${data.summary.occupied} occupied · ${data.summary.free} free of ${data.summary.capacity} storage locations`
              : 'Loading…'}
          </Typography>
        </Box>
        {operator && (
          <Button variant="contained" onClick={() => setLoadOpen(true)} disabled={!data}>
            Load pallet
          </Button>
        )}
      </Box>

      {error && (
        <Alert severity="warning" role="alert">
          {error} Showing the last known state.
        </Alert>
      )}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 3fr) minmax(280px, 2fr)' } }}>
        <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <WarehouseGrid locations={locations} selected={selected} onSelect={setSelected} />
          <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'space-between', alignItems: 'center' }}>
            <Legend />
            <Typography variant="caption" color="text.secondary">
              Auto-refreshes every 3s · updated {formatTime(lastUpdated)}
            </Typography>
          </Box>
        </Paper>

        <Paper sx={{ p: 2.5 }} aria-live="polite" data-testid="selection-panel">
          {!selectedLoc && (
            <Typography color="text.secondary">Select a location to see its details.</Typography>
          )}
          {selectedLoc?.kind === 'transfer' && (
            <Stack spacing={1}>
              <Typography variant="h6">A1 · Transfer point</Typography>
              <Typography variant="body2" color="text.secondary">
                Pallets enter here before the shuttle moves them to storage, and return here when unloaded. A1 never
                holds stock.
              </Typography>
            </Stack>
          )}
          {selectedLoc?.kind === 'storage' && !selectedLoc.pallet && (
            <Stack spacing={1.5} sx={{ alignItems: 'flex-start' }}>
              <Typography variant="h6">{selectedLoc.code} · Free</Typography>
              <Typography variant="body2" color="text.secondary">
                This storage location is empty.
              </Typography>
              {operator && (
                <Button variant="outlined" onClick={() => setLoadOpen(true)}>
                  Load into {selectedLoc.code}
                </Button>
              )}
            </Stack>
          )}
          {selectedLoc?.pallet && (
            <Stack spacing={2}>
              <Typography variant="h6">{selectedLoc.code} · Occupied</Typography>
              <PalletDetails pallet={selectedLoc.pallet} />
              {operator && (
                <Button variant="contained" color="error" onClick={() => setConfirmUnload(true)}>
                  Unload to A1
                </Button>
              )}
            </Stack>
          )}
        </Paper>
      </Box>

      {operator && (
        <LoadDialog
          open={loadOpen}
          freeLocations={freeLocations}
          initialLocation={selectedLoc?.kind === 'storage' && !selectedLoc.is_occupied ? selectedLoc.code : null}
          onClose={() => setLoadOpen(false)}
          onLoaded={(message, location) => {
            setLoadOpen(false);
            setSelected(location);
            setNotice({ severity: 'success', message });
            void refresh();
          }}
        />
      )}

      <Dialog open={confirmUnload} onClose={() => !unloading && setConfirmUnload(false)}>
        <DialogTitle>Unload pallet?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            The shuttle will return pallet <strong>{selectedLoc?.pallet?.pallet_number}</strong> from{' '}
            <strong>{selectedLoc?.code}</strong> to A1 and it will leave warehouse stock. This cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmUnload(false)} disabled={unloading}>
            Cancel
          </Button>
          <Button color="error" variant="contained" onClick={doUnload} disabled={unloading}>
            {unloading ? 'Unloading…' : 'Confirm unload'}
          </Button>
        </DialogActions>
      </Dialog>

      {notice && (
        <Snackbar
          open
          key={notice.message}
          autoHideDuration={6000}
          onClose={(_, reason) => reason !== 'clickaway' && setNotice(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert severity={notice.severity} variant="filled" onClose={() => setNotice(null)} data-testid="notice" role="status">
            {notice.message}
          </Alert>
        </Snackbar>
      )}
    </Stack>
  );
}
