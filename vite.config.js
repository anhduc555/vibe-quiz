import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// VITE_BASE cho phép deploy dưới subpath (vd GitHub Pages: '/quizforge/').
// Mặc định '/' — phù hợp Vercel / Netlify / domain riêng.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 700,
  },
})