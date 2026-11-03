import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Relative asset URLs allow serving the bundle under a subdirectory.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
