import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// `--mode single` builds everything into one script and one stylesheet, which
// scripts/single-file.mjs then folds into a single portable HTML file.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), tailwindcss()],
  build:
    mode === 'single'
      ? {
          outDir: 'dist-single',
          assetsInlineLimit: 10_000_000,
          cssCodeSplit: false,
          chunkSizeWarningLimit: 3000,
          rolldownOptions: { output: { codeSplitting: false } },
        }
      : { outDir: 'dist', chunkSizeWarningLimit: 1200 },
}))
