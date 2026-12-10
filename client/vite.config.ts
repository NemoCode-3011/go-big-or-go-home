import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // '@/…' means client/src/…, written as a full path so every tool reads it the same way
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // Matches production, where Vercel forwards /api to the Render API
    proxy: { '/api': 'http://localhost:4000' },
  },

  build: {
    // Rewrite newer JavaScript and CSS syntax so older iPhones (Safari 14+) can run it
    target: ['es2020', 'safari14'],
    cssTarget: 'safari14',
  },
})
