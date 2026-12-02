import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Font kecil jangan di-inline sebagai data: karena CSP (default-src 'self') memblokirnya
  build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
  server: {
    proxy: { '/api': 'http://localhost:3000' },
  },
})
