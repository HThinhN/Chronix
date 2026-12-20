import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  devtools: { apply: 'serve' },
  plugins: [react()],
  server: {
    host: mode === 'e2e' ? 'localhost' : '127.0.0.1',
    port: mode === 'e2e' ? 5174 : 5173,
    strictPort: true,
    allowedHosts: mode === 'e2e' ? [] : ['chronix-dev.localhost', 'chronix-dev'],
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    allowedHosts: ['chronix.localhost', 'chronix'],
  },
}))
