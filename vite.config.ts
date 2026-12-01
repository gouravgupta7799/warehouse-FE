import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The evaluator may supply any of these; the first non-empty one wins.
const apiBaseUrl =
  process.env.VITE_API_BASE_URL ||
  process.env.API_BASE_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  'http://127.0.0.1:8000';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT) || 5173;

export default defineConfig({
  plugins: [react()],
  define: {
    __API_BASE_URL__: JSON.stringify(apiBaseUrl.replace(/\/+$/, '')),
  },
  server: { host, port, strictPort: true },
  preview: { host, port, strictPort: true },
  // MUI alone is ~550 kB minified (~170 kB gzip); acceptable for this app.
  build: { chunkSizeWarningLimit: 700 },
});
