import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const akses = { proxy: { '/api': 'http://localhost:5000' }, allowedHosts: ['.trycloudflare.com'] }

export default defineConfig({ plugins: [react()], server: akses, preview: akses })
