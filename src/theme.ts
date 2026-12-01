import { createTheme } from '@mui/material/styles';

// Map state colours. Text labels always accompany them (colour is never the
// only signal).
export const stateColors = {
  free: { bg: '#dcfce7', border: '#16a34a', text: '#14532d' },
  occupied: { bg: '#fee2e2', border: '#dc2626', text: '#7f1d1d' },
  transfer: { bg: '#e0e7ff', border: '#4338ca', text: '#1e1b4b' },
};

export const theme = createTheme({
  palette: {
    primary: { main: '#1e3a5f' },
    secondary: { main: '#4338ca' },
    background: { default: '#f4f6f9' },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { border: '1px solid #e2e8f0' } } },
    MuiAppBar: { styleOverrides: { root: { border: 'none' } } },
  },
});
