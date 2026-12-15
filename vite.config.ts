import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1550,
    rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } },
  },
})
