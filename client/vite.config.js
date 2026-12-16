import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// В dev-режиме API и Socket.IO проксируются на локальный бэкенд,
// чтобы фронт работал на том же origin без явного VITE_API_URL.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/auth': 'http://localhost:3000',
      '/profile': 'http://localhost:3000',
      '/users': 'http://localhost:3000',
      '/meetings': 'http://localhost:3000',
      '/health': 'http://localhost:3000',
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true,
      },
    },
    watch: {
      usePolling: true,
      interval: 300,
    },
  },
});
