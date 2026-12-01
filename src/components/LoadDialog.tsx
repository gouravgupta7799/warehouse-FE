import { useEffect, useState, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { api, ApiError } from '../api';
import type { LoadInput } from '../types';

interface Props {
  open: boolean;
  freeLocations: string[];
  initialLocation: string | null;
  onClose: () => void;
  onLoaded: (message: string, location: string) => void;
}

type Fields = Omit<LoadInput, 'quantity'> & { quantity: string };
const EMPTY: Fields = { pallet_number: '', barcode: '', product_name: '', quantity: '', location: '' };

/** Client-side checks mirror the API's rules; the API remains authoritative. */
function validate(f: Fields): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!f.pallet_number.trim()) errors.pallet_number = 'Pallet number is required.';
  else if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(f.pallet_number.trim()))
    errors.pallet_number = "Use letters, digits, '-' or '_' (e.g. PLT-0001).";
  if (!f.barcode.trim()) errors.barcode = 'Barcode is required.';
  else if (!/^[A-Za-z0-9-]{4,64}$/.test(f.barcode.trim())) errors.barcode = 'Barcode: 4–64 letters, digits or "-".';
  if (!f.product_name.trim()) errors.product_name = 'Product name is required.';
  const qty = Number(f.quantity);
  if (!f.quantity) errors.quantity = 'Quantity is required.';
  else if (!Number.isInteger(qty) || qty < 1 || qty > 100000) errors.quantity = 'Enter a whole number from 1 to 100000.';
  if (!f.location) errors.location = 'Choose a free storage location.';
  return errors;
}

export default function LoadDialog({ open, freeLocations, initialLocation, onClose, onLoaded }: Props) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setFields({ ...EMPTY, location: initialLocation ?? '' });
      setErrors({});
      setFormError(null);
    }
  }, [open, initialLocation]);

  // If the chosen location gets taken by someone else while the dialog is open.
  const locationTaken = fields.location !== '' && !freeLocations.includes(fields.location);
  const options = locationTaken ? [fields.location, ...freeLocations] : freeLocations;

  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFields((f) => ({ ...f, [key]: e.target.value }));
    setErrors((errs) => ({ ...errs, [key]: '' }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clientErrors = validate(fields);
    setErrors(clientErrors);
    setFormError(null);
    if (Object.keys(clientErrors).length) return;
    setSubmitting(true);
    try {
      const res = await api.load({
        pallet_number: fields.pallet_number.trim(),
        barcode: fields.barcode.trim(),
        product_name: fields.product_name.trim(),
        quantity: Number(fields.quantity),
        location: fields.location,
      });
      onLoaded(res.detail, fields.location);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setFormError(err.message);
      } else {
        setFormError('Load failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullScreen={fullScreen} fullWidth maxWidth="xs">
      <form onSubmit={onSubmit} noValidate aria-label="Load pallet form">
        <DialogTitle>Load pallet</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {formError && (
              <Alert severity="error" role="alert" data-testid="load-error">
                {formError}
              </Alert>
            )}
            {locationTaken && !formError && (
              <Alert severity="warning">Location {fields.location} was just taken. Choose another.</Alert>
            )}
            {freeLocations.length === 0 && <Alert severity="warning">The warehouse is full. Unload a pallet first.</Alert>}
            <TextField label="Pallet number" name="pallet_number" value={fields.pallet_number} onChange={set('pallet_number')}
              error={!!errors.pallet_number} helperText={errors.pallet_number || 'e.g. PLT-0101'} required autoFocus />
            <TextField label="Barcode" name="barcode" value={fields.barcode} onChange={set('barcode')}
              error={!!errors.barcode} helperText={errors.barcode} required />
            <TextField label="Product name" name="product_name" value={fields.product_name} onChange={set('product_name')}
              error={!!errors.product_name} helperText={errors.product_name} required />
            <TextField label="Quantity" name="quantity" type="number" value={fields.quantity} onChange={set('quantity')}
              error={!!errors.quantity} helperText={errors.quantity} required
              slotProps={{ htmlInput: { min: 1, max: 100000, step: 1, inputMode: 'numeric' } }} />
            <TextField select label="Destination location" name="location" value={fields.location} onChange={set('location')}
              error={!!errors.location || locationTaken} helperText={errors.location || 'Free storage locations only'} required
              slotProps={{ select: { MenuProps: { slotProps: { paper: { sx: { maxHeight: 300 } } } } } }}
              data-testid="load-location">
              {options.map((code) => (
                <MenuItem key={code} value={code} disabled={!freeLocations.includes(code)}>
                  {code}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={submitting || freeLocations.length === 0}>
            {submitting ? 'Loading…' : 'Load pallet'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
