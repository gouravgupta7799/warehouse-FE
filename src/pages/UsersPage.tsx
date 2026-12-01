import { useState, type FormEvent } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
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
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { usePolling } from '../usePolling';
import { formatDateTime } from '../format';
import { ROLE_LABELS, type Role, type User } from '../types';

const ASSIGNABLE: Role[] = ['technician', 'auditor'];

export default function UsersPage() {
  const { user: me } = useAuth();
  const { data: users, error, refresh } = usePolling(api.users, 0);
  const [notice, setNotice] = useState<{ severity: 'success' | 'error'; message: string } | null>(null);
  const [passwordFor, setPasswordFor] = useState<User | null>(null);
  const [deleteFor, setDeleteFor] = useState<User | null>(null);

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      setNotice({ severity: 'success', message: success });
    } catch (err) {
      setNotice({ severity: 'error', message: err instanceof ApiError ? err.message : 'Action failed.' });
    }
    void refresh();
  };

  const locked = (u: User) => u.id === me?.id || u.role === 'admin' || u.is_demo;
  const lockReason = (u: User) =>
    u.id === me?.id ? 'You' : u.role === 'admin' ? 'Admin account' : u.is_demo ? 'Demo account' : '';

  return (
    <Stack spacing={2}>
      <Typography sx={{ fontWeight: 700 }} variant="h5" component="h1">
        User administration
      </Typography>
      {error && <Alert severity="warning">{error}</Alert>}
      {notice && (
        <Alert severity={notice.severity} onClose={() => setNotice(null)} role="status" data-testid="users-notice">
          {notice.message}
        </Alert>
      )}

      <CreateUserForm onCreated={(u) => run(async () => undefined, `Created ${ROLE_LABELS[u.role].toLowerCase()} ${u.username}.`)} />

      <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
        <Typography variant="h6" gutterBottom>
          Users
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Admin, demo and your own account are read-only here to prevent lock-outs.
        </Typography>
        <TableContainer>
          <Table size="small" aria-label="Users" data-testid="users-table">
            <TableHead>
              <TableRow>
                <TableCell>Username</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Access</TableCell>
                <TableCell>Last login</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(users ?? []).map((u) => (
                <TableRow key={u.id} data-testid={`user-row-${u.username}`}>
                  <TableCell>{u.username}</TableCell>
                  <TableCell>
                    {locked(u) ? (
                      ROLE_LABELS[u.role]
                    ) : (
                      <TextField
                        select
                        size="small"
                        value={u.role}
                        aria-label={`Role for ${u.username}`}
                        onChange={(e) =>
                          run(() => api.updateUser(u.id, { role: e.target.value as Role }), `${u.username} is now ${e.target.value}.`)
                        }
                      >
                        {ASSIGNABLE.map((r) => (
                          <MenuItem key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip size="small" label={u.is_active ? 'Active' : 'Removed'} color={u.is_active ? 'success' : 'default'} />
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(u.last_login)}</TableCell>
                  <TableCell align="right">
                    {locked(u) ? (
                      <Typography variant="caption" color="text.secondary">
                        {lockReason(u)}
                      </Typography>
                    ) : (
                      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <Button size="small" onClick={() => setPasswordFor(u)}>
                          Reset password
                        </Button>
                        <Button
                          size="small"
                          color={u.is_active ? 'warning' : 'success'}
                          onClick={() =>
                            run(
                              () => api.updateUser(u.id, { is_active: !u.is_active }),
                              u.is_active ? `Access removed for ${u.username}.` : `Access restored for ${u.username}.`,
                            )
                          }
                        >
                          {u.is_active ? 'Remove access' : 'Restore access'}
                        </Button>
                        <Button size="small" color="error" onClick={() => setDeleteFor(u)}>
                          Delete
                        </Button>
                      </Box>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <PasswordDialog
        user={passwordFor}
        onClose={() => setPasswordFor(null)}
        onDone={(u) => {
          setPasswordFor(null);
          setNotice({ severity: 'success', message: `Password reset for ${u.username}. Their sessions were signed out.` });
        }}
      />

      <Dialog open={!!deleteFor} onClose={() => setDeleteFor(null)}>
        <DialogTitle>Delete {deleteFor?.username}?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            The account is removed permanently. Movement history keeps the username. Use “Remove access” instead if you may
            need the account again.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteFor(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              const u = deleteFor!;
              setDeleteFor(null);
              void run(() => api.deleteUser(u.id), `Deleted ${u.username}.`);
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

function CreateUserForm({ onCreated }: { onCreated: (u: User) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('technician');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError(null);
    try {
      const user = await api.createUser(username.trim(), password, role);
      setUsername('');
      setPassword('');
      onCreated(user);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setFormError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper component="form" onSubmit={submit} sx={{ p: { xs: 1.5, sm: 2.5 } }} noValidate aria-label="Create user">
      <Typography variant="h6" gutterBottom>
        Create user
      </Typography>
      {formError && (
        <Alert severity="error" sx={{ mb: 2 }} role="alert">
          {formError}
        </Alert>
      )}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 160px auto' }, alignItems: 'start' }}>
        <TextField label="Username" name="new-username" size="small" value={username} onChange={(e) => setUsername(e.target.value)}
          error={!!errors.username} helperText={errors.username} autoComplete="off" />
        <TextField label="Password" name="new-password" type="password" size="small" value={password}
          onChange={(e) => setPassword(e.target.value)} error={!!errors.password}
          helperText={errors.password || 'At least 8 characters, no spaces'} autoComplete="new-password" />
        <TextField select label="Role" name="new-role" size="small" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {ASSIGNABLE.map((r) => (
            <MenuItem key={r} value={r}>
              {ROLE_LABELS[r]}
            </MenuItem>
          ))}
        </TextField>
        <Button type="submit" variant="contained" disabled={busy || !username || !password}>
          Create
        </Button>
      </Box>
    </Paper>
  );
}

function PasswordDialog({ user, onClose, onDone }: { user: User | null; onClose: () => void; onDone: (u: User) => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await api.setPassword(user.id, password);
      setPassword('');
      setError(null);
      onDone(user);
    } catch (err) {
      setError(err instanceof ApiError ? err.fieldErrors.password || err.message : 'Reset failed.');
    }
  };

  return (
    <Dialog open={!!user} onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit}>
        <DialogTitle>Reset password for {user?.username}</DialogTitle>
        <DialogContent>
          <TextField label="New password" type="password" fullWidth margin="dense" value={password} autoFocus
            onChange={(e) => setPassword(e.target.value)} error={!!error} helperText={error || 'At least 8 characters, no spaces'}
            autoComplete="new-password" />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!password}>
            Set password
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
