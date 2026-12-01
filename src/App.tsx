import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { useAuth } from './auth';
import { canAudit, isAdmin, type Role } from './types';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import MapPage from './pages/MapPage';
import ShuttlePage from './pages/ShuttlePage';
import UsersPage from './pages/UsersPage';
import ForbiddenPage from './pages/ForbiddenPage';

// Code-split: the chart library is only needed by auditors/admins.
const DashboardPage = lazy(() => import('./pages/DashboardPage'));

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  const location = useLocation();
  if (initializing) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
        <CircularProgress aria-label="Loading" />
      </Box>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

/** UI-side role guard. The API enforces the same rules independently. */
function RequireRole({ allow, children }: { allow: (role?: Role) => boolean; children: ReactNode }) {
  const { user } = useAuth();
  return allow(user?.role) ? <>{children}</> : <ForbiddenPage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<MapPage />} />
        <Route path="/shuttle" element={<ShuttlePage />} />
        <Route
          path="/dashboard"
          element={
            <RequireRole allow={canAudit}>
              <Suspense fallback={<CircularProgress aria-label="Loading dashboard" />}>
                <DashboardPage />
              </Suspense>
            </RequireRole>
          }
        />
        <Route
          path="/users"
          element={
            <RequireRole allow={isAdmin}>
              <UsersPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
