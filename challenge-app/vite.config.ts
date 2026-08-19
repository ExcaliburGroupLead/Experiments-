import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base './' keeps the built dist/ openable straight from file://
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
