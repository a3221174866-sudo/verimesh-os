import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { relay } from './server/relay'
export default defineConfig({
  base: './',
  plugins: [react(), tailwind(), relay()],
  server: { cors: false },
})
