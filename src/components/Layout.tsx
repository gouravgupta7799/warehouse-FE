import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AppBar, Box, Button, Chip, Container, Tab, Tabs, Toolbar, Typography } from '@mui/material';
import { useAuth } from '../auth';
import { canAudit, isAdmin, ROLE_LABELS } from '../types';

export default function Layout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();

  const links = [
    { to: '/', label: 'Map', show: true },
    { to: '/shuttle', label: 'Shuttle', show: true },
    { to: '/dashboard', label: 'Dashboard', show: canAudit(user?.role) },
    { to: '/users', label: 'Users', show: isAdmin(user?.role) },
  ].filter((l) => l.show);
  const current = links.some((l) => l.to === pathname) ? pathname : false;

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="sticky" color="primary">
        <Toolbar sx={{ gap: 1, minHeight: { xs: 56 } }}>
          <Typography variant="h6" component="div" sx={{ fontWeight: 700, flexGrow: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }}>
            Warehouse
          </Typography>
          {user && (
            <Chip
              data-testid="current-user"
              label={`${user.username} · ${ROLE_LABELS[user.role]}`}
              size="small"
              sx={{ bgcolor: 'rgba(255,255,255,0.15)', color: 'common.white', maxWidth: { xs: 150, sm: 'none' } }}
            />
          )}
          <Button color="inherit" size="small" onClick={() => void logout()}>
            Log out
          </Button>
        </Toolbar>
        <Tabs
          value={current}
          variant="scrollable"
          allowScrollButtonsMobile
          textColor="inherit"
          slotProps={{ indicator: { style: { backgroundColor: '#fff' } } }}
          aria-label="Main navigation"
        >
          {links.map((l) => (
            <Tab key={l.to} label={l.label} value={l.to} component={NavLink} to={l.to} />
          ))}
        </Tabs>
      </AppBar>
      <Container maxWidth="lg" sx={{ py: { xs: 2, sm: 3 }, px: { xs: 2, sm: 3 } }}>
        <Outlet />
      </Container>
    </Box>
  );
}
