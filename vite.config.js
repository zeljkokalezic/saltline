import { defineConfig } from 'vite';

// base './': built files use relative URLs so dist/ works from any sub-path (D3).
// cssMinify false: the captured stylesheet must reach players unchanged (D2, C-002/C-003).
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    cssMinify: false,
  },
});
