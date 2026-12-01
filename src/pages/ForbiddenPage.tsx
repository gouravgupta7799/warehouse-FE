import { Link as RouterLink } from 'react-router-dom';
import { Alert, Button, Stack } from '@mui/material';

export default function ForbiddenPage() {
  return (
    <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
      <Alert severity="warning" role="alert">
        Your role does not have access to this page.
      </Alert>
      <Button component={RouterLink} to="/" variant="outlined">
        Back to map
      </Button>
    </Stack>
  );
}
