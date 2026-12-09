import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

function resolveManualChunk(id: string): string | undefined {
  const normalized = id.replace(/\\/g, '/');

  if (normalized.includes('/node_modules/')) {
    if (
      normalized.includes('/node_modules/react/') ||
      normalized.includes('/node_modules/react-dom/') ||
      normalized.includes('/node_modules/scheduler/')
    ) {
      return 'vendor-react';
    }
    if (normalized.includes('/node_modules/lucide-react/')) {
      return 'vendor-icons';
    }
    if (normalized.includes('/node_modules/pdfjs-dist/')) {
      return 'vendor-pdfjs';
    }
    return undefined;
  }

  // Isolate each window folder into its own on-demand lazy bundle chunk
  const winMatch = normalized.match(/\/src\/windows\/([^/]+)\//);
  if (winMatch) {
    const winName = winMatch[1];
    // Home widgets are part of the initial lightweight boot shell
    if (winName === 'home') return undefined;
    // Keep cinema player independently cacheable for Series, Album, and external video playback
    if (normalized.endsWith('/NexusCinemaPlayer.tsx')) {
      return 'window-cinema-player';
    }
    return `window-${winName}`;
  }

  return undefined;
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-pdfjs-and-prune-unused-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(import.meta.dirname, 'dist');
          if (!fs.existsSync(distDir)) return;

          // Remove any unused AI Studio scratch assets from production dist to keep package lean
          const unusedAistudioDir = path.join(distDir, 'assets', 'aistudio');
          if (fs.existsSync(unusedAistudioDir)) {
            fs.rmSync(unusedAistudioDir, { recursive: true, force: true });
          }

          // Copy PDF.js runtime assets (cmaps, standard_fonts, wasm, iccs, worker) so Arabic & scanned PDFs render reliably in production & PyWebView
          const pdfDistRoot = path.resolve(import.meta.dirname, 'node_modules/pdfjs-dist');
          const outPdfDir = path.resolve(distDir, 'pdfjs');
          if (fs.existsSync(pdfDistRoot)) {
            fs.mkdirSync(outPdfDir, { recursive: true });
            for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
              const srcFolder = path.join(pdfDistRoot, folder);
              if (fs.existsSync(srcFolder)) {
                fs.cpSync(srcFolder, path.join(outPdfDir, folder), { recursive: true, force: true });
              }
            }
            const workerSrc = path.join(pdfDistRoot, 'build', 'pdf.worker.min.mjs');
            if (fs.existsSync(workerSrc)) {
              fs.copyFileSync(workerSrc, path.join(outPdfDir, 'pdf.worker.min.mjs'));
            }
          }
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: resolveManualChunk,
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
