import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * Reads the ports from the root .env file. Vite's own loadEnv is avoided on purpose: it would
 * also apply NODE_ENV=development from that file and turn production builds into development ones.
 */
function readRootEnv() {
  const file = path.resolve(import.meta.dirname, '../.env');
  const values = fs.existsSync(file) ? parseEnv(fs.readFileSync(file, 'utf8')) : {};
  return { ...values, ...process.env };
}

export default defineConfig(() => {
  const env = readRootEnv();

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: Number(env.CLIENT_PORT) || 5180,
      strictPort: true,
      // The browser only ever talks to one origin, so cookies work the same as in production.
      // changeOrigin stays off so the API sees the browser's Host and its origin check can match.
      proxy: { '/api': { target: `http://127.0.0.1:${env.PORT || 4100}`, changeOrigin: false } },
    },
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.test.jsx'],
      setupFiles: './tests/setup.js',
      restoreMocks: true,
      testTimeout: 20_000,
    },
  };
});
