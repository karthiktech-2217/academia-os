import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The API runs separately on port 3001 (npm run dev starts both). Proxying keeps the
// session cookie same-origin, so no CORS configuration is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    proxy: { '/api': 'http://localhost:3001' },
  },
});
