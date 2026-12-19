import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  devtools: { apply: 'serve' },
  plugins: [react()],
  server: { host: 'localhost', port: mode === 'e2e' ? 5174 : 5173, strictPort: true },
  preview: { host: 'localhost', port: 4173, strictPort: true },
}))
