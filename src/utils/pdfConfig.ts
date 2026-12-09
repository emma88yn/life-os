import * as pdfjsLib from 'pdfjs-dist';
import bundledWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

let workerConfigured = false;

/**
 * تهيئة مسار Worker لمكتبة PDF.js v6 بشكل موحد للمتصفح و PyWebView
 */
export function configurePdfWorker(): void {
  if (workerConfigured) return;
  workerConfigured = true;
  // Prefer Vite-bundled worker URL; fallback to /pdfjs/pdf.worker.min.mjs served by server.ts / main.py
  pdfjsLib.GlobalWorkerOptions.workerSrc = bundledWorkerUrl || '/pdfjs/pdf.worker.min.mjs';
}

export type PdfSourceInput =
  | { data: Uint8Array }
  | { url: string };

/**
 * بناء خيارات تحميل PDF.js v6 الكاملة (cMaps + Standard Fonts + WASM decoders + ICC profiles)
 * لمنع الصفحات البيضاء الفارغة في الكتب العربية والملفات الممسوحة ضوئياً (JPX / JBIG2).
 */
export function buildPdfDocumentOptions(
  source: PdfSourceInput
): Parameters<typeof pdfjsLib.getDocument>[0] {
  configurePdfWorker();
  const base = 'data' in source ? { data: source.data } : { url: source.url };
  return {
    ...base,
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    wasmUrl: '/pdfjs/wasm/',
    iccUrl: '/pdfjs/iccs/',
    useSystemFonts: true,
    enableXfa: true,
    isEvalSupported: false,
    useWorkerFetch: false,
  } as unknown as Parameters<typeof pdfjsLib.getDocument>[0];
}
