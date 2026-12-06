import { defineConfig } from 'vite';

export default defineConfig({
  base: './',               // funciona en la raíz o en una subcarpeta del hosting
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  server: { port: 5173 },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
