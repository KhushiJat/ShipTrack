import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The gateway has no CORS setup and signs users in with an HttpOnly cookie, so the browser must see
// the UI and the gateway as ONE origin. In development Vite forwards /api/* to the gateway
// (the /api prefix is removed). In Docker, nginx.conf does the same job.
const gateway = process.env.GATEWAY_URL || 'http://localhost:8080';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: gateway,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
