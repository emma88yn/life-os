import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  ExternalLink,
  FileText,
  ListTree,
  Loader2,
  Maximize,
  Monitor,
  RefreshCw,
  RotateCw,
  ScrollText,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getBrowserFileForUrl, isPyWebview } from '../../utils/nativeBridge.ts';
import {
  extractLocalPathFromMediaUrl,
  hasRealFilesystemPath,
  mergePdfRenderWindow,
  selectVisiblePdfPageFromRects,
} from '../../utils/nexusLogic.ts';
import { buildPdfDocumentOptions, configurePdfWorker } from '../../utils/pdfConfig.ts';

configurePdfWorker();

export interface PdfReaderViewProps {
  fileUrl?: string;
  originalPath?: string;
  title: string;
  initialPage?: number;
  pageTheme?: 'white' | 'sepia' | 'dark';
  onProgressChange?: (page: number, totalPages: number) => void;
  onThemeChange?: (theme: 'white' | 'sepia' | 'dark') => void;
  onClose?: () => void;
}

interface OutlineEntry {
  title: string;
  pageNumber: number | null;
  items?: OutlineEntry[];
}

interface SearchHit {
  pageNumber: number;
  snippet: string;
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  rotation: number;
  fitWidth: boolean;
  containerWidth: number;
  defaultPageDims?: { width: number; height: number };
  themeFilter: string;
  isCurrent: boolean;
  shouldRender?: boolean;
  onRenderFailure?: (pageNumber: number) => void;
  registerPageRef?: (pageNumber: number, el: HTMLDivElement | null) => void;
}

const PdfPageCanvas: React.FC<PdfPageCanvasProps> = React.memo(
  ({
    pdfDoc,
    pageNumber,
    scale,
    rotation,
    fitWidth,
    containerWidth,
    defaultPageDims,
    themeFilter,
    isCurrent,
    shouldRender = true,
    onRenderFailure,
    registerPageRef,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const renderTaskRef = useRef<RenderTask | null>(null);
    const [rendering, setRendering] = useState<boolean>(shouldRender);
    const [renderError, setRenderError] = useState<boolean>(false);
    const [retryTick, setRetryTick] = useState<number>(0);
    const dimKey = `${scale}|${rotation}|${fitWidth}|${containerWidth}`;
    const [measuredDims, setMeasuredDims] = useState<{
      key: string;
      width: number;
      height: number;
    } | null>(null);
    const pageDims =
      measuredDims && measuredDims.key === dimKey
        ? { width: measuredDims.width, height: measuredDims.height }
        : defaultPageDims ?? { width: 595, height: 842 };

    useEffect(() => {
      if (!shouldRender) {
        setRendering(false);
        return;
      }

      let cancelled = false;
      setRendering(true);
      setRenderError(false);

      const draw = async () => {
        // Cancel any lingering task before creating a brand-new offscreen canvas
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // ignore cancel error
          }
          renderTaskRef.current = null;
        }

        try {
          const page = await pdfDoc.getPage(pageNumber);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1, rotation });
          const targetCssScale =
            fitWidth && containerWidth > 120
              ? Math.max(0.4, Math.min(3.0, (containerWidth - 48) / Math.max(120, baseViewport.width)))
              : scale;

          const viewport = page.getViewport({ scale: targetCssScale, rotation });
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const cssWidth = Math.max(120, Math.round(viewport.width));
          const cssHeight = Math.max(160, Math.round(viewport.height));

          setMeasuredDims((prev) =>
            prev &&
            prev.key === dimKey &&
            Math.abs(prev.width - cssWidth) <= 2 &&
            Math.abs(prev.height - cssHeight) <= 2
              ? prev
              : { key: dimKey, width: cssWidth, height: cssHeight }
          );

          // Render onto a fresh offscreen canvas to completely eliminate PDF.js v6
          // "Cannot use the same canvas during multiple render() operations" race conditions!
          const offscreen = document.createElement('canvas');
          const pixelW = Math.max(1, Math.floor(viewport.width * dpr));
          const pixelH = Math.max(1, Math.floor(viewport.height * dpr));
          offscreen.width = pixelW;
          offscreen.height = pixelH;
          const offCtx = offscreen.getContext('2d', { alpha: false });
          if (!offCtx) {
            throw new Error('Canvas 2D context unavailable');
          }

          offCtx.fillStyle = '#ffffff';
          offCtx.fillRect(0, 0, pixelW, pixelH);

          const task = page.render({
            canvasContext: offCtx,
            canvas: offscreen,
            viewport,
            transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
            background: '#ffffff',
          });
          renderTaskRef.current = task;
          await task.promise;
          if (cancelled) return;

          const visibleCanvas = canvasRef.current;
          if (!visibleCanvas) return;
          visibleCanvas.width = pixelW;
          visibleCanvas.height = pixelH;
          visibleCanvas.style.width = `${cssWidth}px`;
          visibleCanvas.style.height = `${cssHeight}px`;
          const visCtx = visibleCanvas.getContext('2d', { alpha: false });
          if (visCtx) {
            visCtx.fillStyle = '#ffffff';
            visCtx.fillRect(0, 0, pixelW, pixelH);
            visCtx.drawImage(offscreen, 0, 0);
          }

          // Release offscreen backing store immediately
          offscreen.width = 0;
          offscreen.height = 0;
          if (!cancelled) {
            setRendering(false);
            setRenderError(false);
          }
        } catch (err: unknown) {
          const name = (err as { name?: string })?.name;
          if (!cancelled && name !== 'RenderingCancelledException') {
            setRendering(false);
            setRenderError(true);
            onRenderFailure?.(pageNumber);
          }
        }
      };

      draw();

      return () => {
        cancelled = true;
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // ignore
          }
          renderTaskRef.current = null;
        }
      };
    }, [pdfDoc, pageNumber, scale, rotation, fitWidth, containerWidth, shouldRender, retryTick, onRenderFailure]);

    return (
      <div
        ref={(el) => registerPageRef?.(pageNumber, el)}
        data-page-number={pageNumber}
        className={`relative mx-auto rounded-lg overflow-hidden shadow-2xl transition-shadow ${
          isCurrent ? 'ring-2 ring-sky-400/50' : 'ring-1 ring-white/10'
        }`}
        style={{
          width: `${pageDims.width}px`,
          minHeight: `${pageDims.height}px`,
          filter: themeFilter,
          backgroundColor: '#ffffff',
        }}
      >
        {shouldRender ? (
          <canvas
            ref={canvasRef}
            data-testid="pdf-canvas"
            data-page={pageNumber}
            className="block"
          />
        ) : (
          <div
            className="w-full flex items-center justify-center text-slate-400 text-xs font-mono"
            style={{ height: `${pageDims.height}px`, backgroundColor: '#f1f5f9' }}
          >
            صفحة {pageNumber}
          </div>
        )}
        {rendering && shouldRender && (
          <div className="absolute inset-0 bg-zinc-900/10 flex items-center justify-center pointer-events-none">
            <Loader2 className="w-6 h-6 animate-spin text-zinc-300" />
          </div>
        )}
        {renderError && shouldRender && (
          <div className="absolute inset-0 bg-zinc-900/85 backdrop-blur-xl text-white flex flex-col items-center justify-center gap-2 p-4 text-center">
            <AlertTriangle className="w-6 h-6 text-amber-400" />
            <span className="text-xs font-bold">تعذر رسم الصفحة {pageNumber}</span>
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="px-3 py-1 rounded-lg bg-sky-500 text-slate-950 text-xs font-extrabold hover:bg-sky-400"
            >
              إعادة الرسم
            </button>
          </div>
        )}
      </div>
    );
  }
);

PdfPageCanvas.displayName = 'PdfPageCanvas';

export const PdfReaderView: React.FC<PdfReaderViewProps> = ({
  fileUrl,
  originalPath,
  title,
  initialPage = 1,
  pageTheme = 'white',
  onProgressChange,
  onThemeChange,
  onClose,
}) => {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(Math.max(1, initialPage));
  const [pageInput, setPageInput] = useState<string>(String(Math.max(1, initialPage)));
  const [viewMode, setViewMode] = useState<'single' | 'scroll'>('scroll');
  const [scale, setScale] = useState<number>(1.2);
  const [fitWidth, setFitWidth] = useState<boolean>(true);
  const [rotation, setRotation] = useState<number>(0);
  const [sidebarTab, setSidebarTab] = useState<'none' | 'pages' | 'outline' | 'search'>('none');
  const [outline, setOutline] = useState<OutlineEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [useNativeFallback, setUseNativeFallback] = useState<boolean>(false);
  const [nativeFallbackUrl, setNativeFallbackUrl] = useState<string>('');
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searching, setSearching] = useState<boolean>(false);
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pageRefsMap = useRef<Record<number, HTMLDivElement | null>>({});
  const onProgressChangeRef = useRef(onProgressChange);
  onProgressChangeRef.current = onProgressChange;
  const currentPageRef = useRef<number>(Math.max(1, initialPage));
  currentPageRef.current = currentPage;
  const pendingInitialScrollRef = useRef<boolean>(initialPage > 1);
  const prevViewModeRef = useRef<'single' | 'scroll'>(viewMode);
  const programmaticJumpUntilRef = useRef<number>(0);
  const scrollSyncRafRef = useRef<number | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(720);
  const [basePageSize, setBasePageSize] = useState<{ width: number; height: number }>({
    width: 595,
    height: 842,
  });
  const [visibleRange, setVisibleRange] = useState<{ startPage: number; endPage: number } | null>(
    null
  );

  const defaultPageDims = useMemo(() => {
    const isQuarterTurn = Math.abs(rotation) % 180 === 90;
    const baseW = isQuarterTurn ? basePageSize.height : basePageSize.width;
    const baseH = isQuarterTurn ? basePageSize.width : basePageSize.height;
    const targetCssScale =
      fitWidth && containerWidth > 120
        ? Math.max(0.4, Math.min(3.0, (containerWidth - 48) / Math.max(120, baseW)))
        : scale;
    return {
      width: Math.max(120, Math.round(baseW * targetCssScale)),
      height: Math.max(160, Math.round(baseH * targetCssScale)),
    };
  }, [basePageSize, rotation, fitWidth, containerWidth, scale]);

  const localPath = useMemo(
    () => extractLocalPathFromMediaUrl(fileUrl, originalPath),
    [fileUrl, originalPath]
  );

  const resolvedPdfUrl = useMemo(() => {
    if (fileUrl && !fileUrl.startsWith('blob:')) return fileUrl;
    if (hasRealFilesystemPath(originalPath) && localPath) {
      return `/api/local-file?path=${encodeURIComponent(localPath)}`;
    }
    return fileUrl || '';
  }, [fileUrl, originalPath, localPath]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    let rafId: number | null = null;
    const updateWidth = (rawW: number) => {
      const w = Math.round(rawW);
      if (w <= 120) return;
      // Ignore tiny <= 10px jitter (e.g. scrollbar appearance) to avoid restarting PDF.js canvas renders
      setContainerWidth((prev) => (Math.abs(prev - w) > 10 ? w : prev));
    };
    updateWidth(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(() => updateWidth(w));
      }
    });
    ro.observe(el);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let activeTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;
    let activeDoc: PDFDocumentProxy | null = null;
    let createdFallbackBlobUrl = '';
    setLoading(true);
    setLoadError(null);
    setUseNativeFallback(false);
    setNativeFallbackUrl('');
    setPdfDoc(null);
    setOutline([]);
    setSearchHits([]);

    const openWithPdfJs = async (bytes: Uint8Array): Promise<PDFDocumentProxy> => {
      const task = pdfjsLib.getDocument(buildPdfDocumentOptions({ data: bytes.slice() }));
      activeTask = task;
      return await task.promise;
    };

    const loadPdf = async () => {
      let pdfBytes: Uint8Array | null = null;
      let workingUrl = resolvedPdfUrl;

      try {
        const memFile = getBrowserFileForUrl(fileUrl);
        if (memFile) {
          const buf = await memFile.arrayBuffer();
          pdfBytes = new Uint8Array(buf);
        } else {
          const candidateUrls: string[] = [];
          if (resolvedPdfUrl) candidateUrls.push(resolvedPdfUrl);
          if (localPath) {
            const directLocal = `/api/local-file?path=${encodeURIComponent(localPath)}`;
            if (!candidateUrls.includes(directLocal)) candidateUrls.push(directLocal);
          }

          let lastStatus = 0;
          for (const candidateUrl of candidateUrls) {
            try {
              const resp = await fetch(candidateUrl);
              lastStatus = resp.status;
              if (!resp.ok) continue;
              const buf = await resp.arrayBuffer();
              if (buf && buf.byteLength > 0) {
                pdfBytes = new Uint8Array(buf);
                workingUrl = candidateUrl;
                break;
              }
            } catch {
              // try next candidate
            }
          }

          // PyWebView fallback: read via bridge base64 if HTTP fetch was blocked
          if (!pdfBytes && isPyWebview() && localPath && window.pywebview?.api.read_book_for_ocr) {
            try {
              const bridgeRes = await window.pywebview.api.read_book_for_ocr(localPath);
              if (bridgeRes?.fileDataBase64) {
                const binStr = atob(bridgeRes.fileDataBase64);
                const arr = new Uint8Array(binStr.length);
                for (let i = 0; i < binStr.length; i++) {
                  arr[i] = binStr.charCodeAt(i);
                }
                pdfBytes = arr;
              }
            } catch {
              // ignore bridge fallback error
            }
          }

          if (!pdfBytes) {
            if (lastStatus === 404) {
              throw new Error('404 Missing PDF');
            }
            throw new Error('لم يتم العثور على رابط أو مسار صالح لملف PDF.');
          }
        }

        if (cancelled) return;

        // Keep workingUrl ready for native PDF toggle without duplicating full pdfBytes into a second Blob up front
        if (workingUrl) {
          setNativeFallbackUrl(workingUrl);
        }

        // Try rendering with PDF.js (full cmaps + standard_fonts + wasm + iccs)
        try {
          const doc = await openWithPdfJs(pdfBytes);
          if (cancelled) {
            doc.cleanup();
            activeTask?.destroy().catch(() => {});
            return;
          }

          activeDoc = doc;
          pendingInitialScrollRef.current = (initialPage || 1) > 1;
          setPdfDoc(doc);
          setTotalPages(doc.numPages);
          const safeInitial = Math.max(1, Math.min(doc.numPages, initialPage || 1));
          setCurrentPage(safeInitial);
          setPageInput(String(safeInitial));
          setVisibleRange({ startPage: safeInitial, endPage: safeInitial });
          onProgressChangeRef.current?.(safeInitial, doc.numPages);

          try {
            const firstPage = await doc.getPage(1);
            if (!cancelled) {
              const vp0 = firstPage.getViewport({ scale: 1, rotation: 0 });
              setBasePageSize({
                width: Math.max(120, vp0.width),
                height: Math.max(160, vp0.height),
              });
            }
          } catch {
            // keep default A4 aspect if first page probe fails
          }

          // Extract table of contents / bookmarks if present
          try {
            const rawOutline = await doc.getOutline();
            if (Array.isArray(rawOutline) && rawOutline.length > 0 && !cancelled) {
              const resolveOutlineEntries = async (
                items: typeof rawOutline
              ): Promise<OutlineEntry[]> => {
                const mapped: OutlineEntry[] = [];
                for (const item of items.slice(0, 60)) {
                  let pageNumber: number | null = null;
                  try {
                    if (typeof item.dest === 'string') {
                      const dest = await doc.getDestination(item.dest);
                      if (Array.isArray(dest) && dest[0]) {
                        const idx = await doc.getPageIndex(
                          dest[0] as Parameters<PDFDocumentProxy['getPageIndex']>[0]
                        );
                        pageNumber = idx + 1;
                      }
                    } else if (Array.isArray(item.dest) && item.dest[0]) {
                      const idx = await doc.getPageIndex(
                        item.dest[0] as Parameters<PDFDocumentProxy['getPageIndex']>[0]
                      );
                      pageNumber = idx + 1;
                    }
                  } catch {
                    pageNumber = null;
                  }
                  const children =
                    Array.isArray(item.items) && item.items.length > 0
                      ? await resolveOutlineEntries(item.items)
                      : undefined;
                  mapped.push({ title: item.title || 'قسم', pageNumber, items: children });
                }
                return mapped;
              };
              const resolvedOutline = await resolveOutlineEntries(rawOutline);
              if (!cancelled) setOutline(resolvedOutline);
            }
          } catch {
            // ignore missing outline
          }
        } catch {
          if (cancelled) return;
          // Automatic fallback to native Chromium/WebView2 PDF engine
          if (createdFallbackBlobUrl || workingUrl) {
            setUseNativeFallback(true);
            return;
          }
          if (pdfBytes && pdfBytes.byteLength > 0) {
            const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
            createdFallbackBlobUrl = URL.createObjectURL(blob);
            setNativeFallbackUrl(createdFallbackBlobUrl);
            setUseNativeFallback(true);
            return;
          }
          throw new Error('تعذر فتح ملف PDF');
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const msg = (err as Error)?.message || '';
          setLoadError(
            msg.includes('404') || msg.includes('Missing PDF')
              ? 'لم يتم العثور على ملف PDF في المسار المحدد. تأكد من وجود الملف على الجهاز.'
              : 'تعذر فتح ملف PDF داخل العارض. تأكد من سلامة الملف أو أعد اختياره.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadPdf();

    return () => {
      cancelled = true;
      if (activeDoc) {
        activeDoc.cleanup();
      }
      if (activeTask) {
        activeTask.destroy().catch(() => {});
      }
      if (createdFallbackBlobUrl) {
        try {
          URL.revokeObjectURL(createdFallbackBlobUrl);
        } catch {}
      }
    };
  }, [fileUrl, localPath, resolvedPdfUrl, reloadNonce]);

  const syncVisiblePages = useCallback(() => {
    if (viewMode !== 'scroll' || !pdfDoc || loading || useNativeFallback || totalPages <= 0) {
      return;
    }
    const root = viewportRef.current;
    if (!root) return;
    const rootRect = root.getBoundingClientRect();
    if (rootRect.height <= 0) return;

    const boxes: Array<{ pageNumber: number; top: number; bottom: number }> = [];
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const node = pageRefsMap.current[pageNum];
      if (!node) continue;
      const rect = node.getBoundingClientRect();
      boxes.push({ pageNumber: pageNum, top: rect.top, bottom: rect.bottom });
    }
    if (boxes.length === 0) return;

    const preloadMarginPx = Math.max(480, rootRect.height * 0.75);
    const synced = selectVisiblePdfPageFromRects(
      rootRect.top,
      rootRect.bottom,
      boxes,
      preloadMarginPx
    );
    if (!synced) return;

    setVisibleRange((prev) =>
      prev &&
      prev.startPage === synced.visibleStartPage &&
      prev.endPage === synced.visibleEndPage
        ? prev
        : { startPage: synced.visibleStartPage, endPage: synced.visibleEndPage }
    );

    if (
      !pendingInitialScrollRef.current &&
      performance.now() >= programmaticJumpUntilRef.current &&
      synced.activePage !== currentPageRef.current
    ) {
      setCurrentPage(synced.activePage);
      setPageInput(String(synced.activePage));
      onProgressChangeRef.current?.(synced.activePage, totalPages);
    }
  }, [viewMode, pdfDoc, loading, useNativeFallback, totalPages]);

  const scheduleViewportSync = useCallback(() => {
    if (scrollSyncRafRef.current !== null) return;
    scrollSyncRafRef.current = window.requestAnimationFrame(() => {
      scrollSyncRafRef.current = null;
      syncVisiblePages();
    });
  }, [syncVisiblePages]);

  const goToPage = useCallback(
    (targetPage: number) => {
      if (!totalPages) return;
      const clamped = Math.max(1, Math.min(totalPages, Math.floor(targetPage)));
      const jumpDistance = Math.abs(clamped - currentPageRef.current);
      pendingInitialScrollRef.current = false;
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      setVisibleRange({ startPage: clamped, endPage: clamped });
      onProgressChangeRef.current?.(clamped, totalPages);

      if (viewMode === 'scroll') {
        const isSmooth = jumpDistance > 0 && jumpDistance <= 3;
        programmaticJumpUntilRef.current = performance.now() + (isSmooth ? 360 : 80);
        const pageNode = pageRefsMap.current[clamped];
        pageNode?.scrollIntoView({
          behavior: isSmooth ? 'smooth' : 'auto',
          block: 'start',
        });
        window.setTimeout(() => {
          syncVisiblePages();
        }, isSmooth ? 380 : 32);
      } else if (viewportRef.current) {
        viewportRef.current.scrollTop = 0;
      }
    },
    [totalPages, viewMode, syncVisiblePages]
  );

  // Sync active page and visible render window deterministically on scroll/resize/zoom
  useEffect(() => {
    const wasSingle = prevViewModeRef.current === 'single';
    prevViewModeRef.current = viewMode;
    if (viewMode !== 'scroll' || !pdfDoc || loading || useNativeFallback || totalPages <= 0) {
      return;
    }
    const root = viewportRef.current;
    if (!root) return;

    if (wasSingle && currentPageRef.current > 1 && !pendingInitialScrollRef.current) {
      pageRefsMap.current[currentPageRef.current]?.scrollIntoView({
        behavior: 'auto',
        block: 'start',
      });
    }

    scheduleViewportSync();
    root.addEventListener('scroll', scheduleViewportSync, { passive: true });
    root.addEventListener('scrollend', scheduleViewportSync, { passive: true });
    window.addEventListener('resize', scheduleViewportSync, { passive: true });

    return () => {
      root.removeEventListener('scroll', scheduleViewportSync);
      root.removeEventListener('scrollend', scheduleViewportSync);
      window.removeEventListener('resize', scheduleViewportSync);
      if (scrollSyncRafRef.current !== null) {
        window.cancelAnimationFrame(scrollSyncRafRef.current);
        scrollSyncRafRef.current = null;
      }
    };
  }, [viewMode, pdfDoc, loading, useNativeFallback, totalPages, defaultPageDims, scheduleViewportSync]);

  const initialScrollKeyRef = useRef<string>('');
  useEffect(() => {
    const key = `${resolvedPdfUrl || fileUrl || title}::${totalPages}`;
    if (
      viewMode !== 'scroll' ||
      loading ||
      !pdfDoc ||
      totalPages <= 1 ||
      initialPage <= 1 ||
      initialScrollKeyRef.current === key
    ) {
      pendingInitialScrollRef.current = false;
      return;
    }
    initialScrollKeyRef.current = key;
    pendingInitialScrollRef.current = true;
    const clamped = Math.max(1, Math.min(totalPages, Math.floor(initialPage)));
    const timer = window.setTimeout(() => {
      pendingInitialScrollRef.current = false;
      const node = pageRefsMap.current[clamped];
      node?.scrollIntoView({ behavior: 'auto', block: 'start' });
      scheduleViewportSync();
    }, 60);
    return () => {
      pendingInitialScrollRef.current = false;
      window.clearTimeout(timer);
    };
  }, [viewMode, loading, pdfDoc, totalPages, initialPage, resolvedPdfUrl, fileUrl, title, scheduleViewportSync]);

  const searchRunIdRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      searchRunIdRef.current += 1;
    };
  }, [pdfDoc]);

  const handleRunSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const runId = ++searchRunIdRef.current;
    const q = searchQuery.trim().toLowerCase();
    if (!q || !pdfDoc) {
      setSearchHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    setSidebarTab('search');
    const hits: SearchHit[] = [];
    try {
      for (let p = 1; p <= pdfDoc.numPages; p++) {
        if (searchRunIdRef.current !== runId) return;
        const page = await pdfDoc.getPage(p);
        if (searchRunIdRef.current !== runId) return;
        const tc = await page.getTextContent();
        if (searchRunIdRef.current !== runId) return;
        const fullText = tc.items
          .map((it) => ('str' in it ? it.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ');
        const idx = fullText.toLowerCase().indexOf(q);
        if (idx !== -1) {
          const start = Math.max(0, idx - 32);
          const end = Math.min(fullText.length, idx + q.length + 52);
          hits.push({
            pageNumber: p,
            snippet: `${start > 0 ? '...' : ''}${fullText.slice(start, end)}${
              end < fullText.length ? '...' : ''
            }`,
          });
          if (hits.length >= 60) break;
        }
      }
      if (searchRunIdRef.current === runId) {
        setSearchHits(hits);
      }
    } finally {
      if (searchRunIdRef.current === runId) {
        setSearching(false);
      }
    }
  };

  useEffect(() => {
    const onWinKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape' && onClose) {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      // RTL reading direction: ArrowLeft advances to next page, ArrowRight returns to previous page
      if (e.key === 'ArrowLeft' || e.key === 'PageDown') {
        e.preventDefault();
        goToPage(currentPage + 1);
      } else if (e.key === 'ArrowRight' || e.key === 'PageUp') {
        e.preventDefault();
        goToPage(currentPage - 1);
      }
    };
    window.addEventListener('keydown', onWinKeyDown, true);
    return () => window.removeEventListener('keydown', onWinKeyDown, true);
  }, [onClose, currentPage, goToPage]);

  const handleKeyDown = (_e: React.KeyboardEvent<HTMLDivElement>) => {
    // Handled globally by window capture listener above so navigation works regardless of focus
  };

  const themeFilter =
    pageTheme === 'sepia'
      ? 'sepia(0.32) brightness(0.95) contrast(1.03)'
      : pageTheme === 'dark'
      ? 'invert(0.9) hue-rotate(180deg) contrast(0.95)'
      : 'none';

  const scrollPagesToRender = useMemo(() => {
    if (totalPages <= 0) return [];
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }, [totalPages]);

  const virtualScrollWindow = useMemo(
    () => mergePdfRenderWindow(totalPages, currentPage, visibleRange, 4, 18),
    [totalPages, currentPage, visibleRange]
  );

  const registerPageRef = useCallback((pageNum: number, el: HTMLDivElement | null) => {
    pageRefsMap.current[pageNum] = el;
  }, []);

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      dir="rtl"
      data-testid="pdf-reader-view"
      className="flex flex-col h-full bg-transparent text-zinc-100 select-none outline-none"
    >
      {/* Dedicated PDF Reader Toolbar — Home Smoky-Gray Liquid Glass */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-white/15 bg-zinc-900/55 backdrop-blur-2xl shrink-0">
        {/* Title & Page Navigation */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-white/10 border border-white/15 text-zinc-200 shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <span className="text-xs font-extrabold text-white truncate max-w-[180px] sm:max-w-[260px]">
            {title}
          </span>

          {totalPages > 0 && (
            <div className="flex items-center gap-1 bg-black/30 border border-white/15 rounded-xl px-1.5 py-0.5 text-xs">
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                aria-label="الصفحة السابقة"
                className="p-1 rounded-lg hover:bg-white/10 disabled:opacity-35"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = parseInt(pageInput, 10);
                  if (Number.isFinite(parsed)) goToPage(parsed);
                  else setPageInput(String(currentPage));
                }}
                className="flex items-center gap-1 font-mono"
              >
                <input
                  type="text"
                  aria-label="رقم الصفحة"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  onBlur={() => {
                    const parsed = parseInt(pageInput, 10);
                    if (Number.isFinite(parsed)) goToPage(parsed);
                    else setPageInput(String(currentPage));
                  }}
                  className="w-10 text-center bg-white/5 border border-white/15 rounded px-1 py-0.5 text-[11px] font-bold text-white focus:outline-none focus:border-white/40"
                />
                <span className="text-[11px] text-zinc-400 tabular-nums">/ {totalPages}</span>
              </form>
              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= totalPages}
                aria-label="الصفحة التالية"
                className="p-1 rounded-lg hover:bg-white/10 disabled:opacity-35"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Zoom, View Mode, Themes, Sidebar Tools, Close */}
        <div className="flex items-center gap-1 flex-wrap">
          {/* Zoom Controls */}
          <div className="flex items-center gap-0.5 bg-black/30 border border-white/15 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => {
                setFitWidth(false);
                setScale((s) => Math.max(0.5, Number((s - 0.15).toFixed(2))));
              }}
              aria-label="تصغير الصفحة"
              className="p-1 rounded-lg hover:bg-white/10 text-zinc-200"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setFitWidth((fw) => !fw)}
              aria-label="ملء عرض الشاشة"
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors ${
                fitWidth ? 'bg-white/20 text-white' : 'text-zinc-300 hover:bg-white/10'
              }`}
            >
              <Maximize className="w-3 h-3" />
              <span className="font-mono tabular-nums">
                {fitWidth ? 'تلقائي' : `${Math.round(scale * 100)}%`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFitWidth(false);
                setScale((s) => Math.min(3.0, Number((s + 0.15).toFixed(2))));
              }}
              aria-label="تكبير الصفحة"
              className="p-1 rounded-lg hover:bg-white/10 text-zinc-200"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Native Browser PDF Viewer Toggle */}
          {nativeFallbackUrl && (
            <button
              type="button"
              onClick={() => setUseNativeFallback((v) => !v)}
              aria-label={
                useNativeFallback
                  ? 'العودة إلى قارئ NEXUS التفاعلي'
                  : 'التبديل إلى عارض PDF الأصلي في المتصفح'
              }
              className={`flex items-center gap-1 px-2 py-1 rounded-xl border text-[11px] font-bold transition-colors ${
                useNativeFallback
                  ? 'bg-zinc-200 border-white text-zinc-950'
                  : 'bg-white/[0.08] hover:bg-white/[0.16] border-white/15 text-zinc-200'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {useNativeFallback ? 'عارض NEXUS' : 'العارض الأصلي'}
              </span>
            </button>
          )}

          {/* Single Page vs Continuous Scroll */}
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'single' ? 'scroll' : 'single'))}
            aria-label={viewMode === 'single' ? 'تبديل إلى التمرير المستمر' : 'تبديل إلى صفحة بصفحة'}
            className="flex items-center gap-1 px-2 py-1 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-[11px] font-bold text-zinc-200"
          >
            {viewMode === 'single' ? (
              <>
                <Columns2 className="w-3.5 h-3.5 text-zinc-200" />
                <span className="hidden md:inline">صفحة بصفحة</span>
              </>
            ) : (
              <>
                <ScrollText className="w-3.5 h-3.5 text-zinc-200" />
                <span className="hidden md:inline">تمرير مستمر</span>
              </>
            )}
          </button>

          {/* Rotate 90° */}
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            aria-label="تدوير الصفحة"
            className="p-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-zinc-200"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          {/* Reading Theme Pills */}
          <div className="flex items-center gap-0.5 bg-black/30 border border-white/15 rounded-xl p-0.5">
            {(
              [
                { id: 'white', label: 'أبيض', dot: 'bg-white' },
                { id: 'sepia', label: 'ورقي', dot: 'bg-[#e8d5b0]' },
                { id: 'dark', label: 'ليلي', dot: 'bg-zinc-700' },
              ] as const
            ).map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => onThemeChange?.(th.id)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors ${
                  pageTheme === th.id
                    ? 'bg-zinc-200 text-zinc-950'
                    : 'text-zinc-300 hover:bg-white/10'
                }`}
              >
                <span className={`w-2 h-2 rounded-full border border-black/20 ${th.dot}`} />
                <span>{th.label}</span>
              </button>
            ))}
          </div>

          {/* Pages / Outline / Search Drawer Toggles */}
          <button
            type="button"
            onClick={() => setSidebarTab((t) => (t === 'pages' ? 'none' : 'pages'))}
            aria-label="فهرس الصفحات"
            className={`p-1.5 rounded-xl border text-xs ${
              sidebarTab === 'pages' || sidebarTab === 'outline'
                ? 'bg-zinc-200 border-white text-zinc-950'
                : 'bg-white/[0.08] hover:bg-white/[0.16] border-white/15 text-zinc-200'
            }`}
          >
            <ListTree className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSidebarTab((t) => (t === 'search' ? 'none' : 'search'))}
            aria-label="بحث داخل PDF"
            className={`p-1.5 rounded-xl border text-xs ${
              sidebarTab === 'search'
                ? 'bg-zinc-200 border-white text-zinc-950'
                : 'bg-white/[0.08] hover:bg-white/[0.16] border-white/15 text-zinc-200'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          {resolvedPdfUrl && (
            <a
              href={resolvedPdfUrl}
              download={`${title || 'book'}.pdf`}
              aria-label="حفظ نسخة PDF"
              className="hidden sm:flex p-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-zinc-200"
            >
              <Download className="w-3.5 h-3.5" />
            </a>
          )}

          {isPyWebview() && localPath && (
            <button
              type="button"
              onClick={() => window.pywebview?.api.launch_external?.(localPath)}
              aria-label="فتح في التطبيق الافتراضي"
              className="hidden sm:flex p-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-zinc-200"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق قارئ PDF"
              className="p-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-rose-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Reader Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Collapsible PDF Sidebar (Pages / Outline / Search) */}
        {sidebarTab !== 'none' && (
          <aside className="w-56 shrink-0 border-l border-white/15 bg-zinc-900/55 backdrop-blur-2xl flex flex-col p-2.5 gap-2 overflow-hidden">
            <div className="flex items-center gap-1 bg-black/35 p-1 rounded-xl border border-white/12 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setSidebarTab('pages')}
                className={`flex-1 py-1 rounded-lg ${
                  sidebarTab === 'pages' ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400'
                }`}
              >
                الصفحات
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('outline')}
                className={`flex-1 py-1 rounded-lg ${
                  sidebarTab === 'outline' ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400'
                }`}
              >
                الفهرس
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('search')}
                className={`flex-1 py-1 rounded-lg ${
                  sidebarTab === 'search' ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400'
                }`}
              >
                بحث
              </button>
            </div>

            {sidebarTab === 'pages' && (
              <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => goToPage(p)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      p === currentPage
                        ? 'bg-white/20 border border-white/30 text-white'
                        : 'bg-white/[0.04] hover:bg-white/[0.09] text-zinc-300'
                    }`}
                  >
                    <span>صفحة {p}</span>
                    <span className="font-mono text-[10px] text-zinc-400">#{p}</span>
                  </button>
                ))}
              </div>
            )}

            {sidebarTab === 'outline' && (
              <div className="flex-1 overflow-y-auto space-y-1 text-xs">
                {outline.length === 0 ? (
                  <div className="text-center py-6 text-zinc-400 text-[11px]">
                    لا يحتوي هذا الملف على فهرس عناوين مضمّن.
                  </div>
                ) : (
                  outline.map((item, idx) => (
                    <button
                      key={`${item.title}-${idx}`}
                      type="button"
                      disabled={!item.pageNumber}
                      onClick={() => item.pageNumber && goToPage(item.pageNumber)}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-zinc-200 text-right disabled:opacity-50"
                    >
                      <span className="truncate">{item.title}</span>
                      {item.pageNumber && (
                        <span className="font-mono text-[10px] text-zinc-300 shrink-0">
                          {item.pageNumber}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}

            {sidebarTab === 'search' && (
              <div className="flex-1 flex flex-col gap-2 min-h-0">
                <form onSubmit={handleRunSearch} className="flex items-center gap-1">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث داخل النص..."
                    className="flex-1 min-w-0 bg-black/35 border border-white/15 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-white/40"
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="px-2 py-1 rounded-lg bg-zinc-200 text-zinc-950 text-xs font-bold shrink-0 hover:bg-white"
                  >
                    {searching ? '...' : 'بحث'}
                  </button>
                </form>

                <div className="flex-1 overflow-y-auto space-y-1.5">
                  {searching ? (
                    <div className="flex items-center justify-center py-6 text-zinc-300 gap-2 text-xs">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري البحث...</span>
                    </div>
                  ) : searchHits.length === 0 ? (
                    <div className="text-center py-6 text-zinc-400 text-[11px]">
                      {searchQuery.trim()
                        ? 'لا توجد نتائج مطابقة.'
                        : 'اكتب كلمة أو جملة واضغط بحث.'}
                    </div>
                  ) : (
                    searchHits.map((hit, idx) => (
                      <button
                        key={`${hit.pageNumber}-${idx}`}
                        type="button"
                        onClick={() => goToPage(hit.pageNumber)}
                        className="w-full text-right p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/12 space-y-1"
                      >
                        <div className="text-[10px] font-bold text-zinc-200">
                          صفحة {hit.pageNumber}
                        </div>
                        <div className="text-[11px] text-zinc-300 leading-relaxed line-clamp-3">
                          {hit.snippet}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Main PDF Canvas Viewport */}
        <div
          ref={viewportRef}
          className="flex-1 overflow-y-scroll overflow-x-auto p-4 md:p-6 bg-zinc-950/35"
        >
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-zinc-300">
              <Loader2 className="w-8 h-8 animate-spin text-zinc-200" />
              <span className="text-xs font-bold">جاري تحميل صفحات ملف PDF...</span>
            </div>
          ) : useNativeFallback && nativeFallbackUrl ? (
            <div className="w-full h-full min-h-[420px] rounded-xl overflow-hidden border border-white/15 bg-white">
              <iframe
                src={`${nativeFallbackUrl}#page=${Math.max(1, currentPage || initialPage || 1)}`}
                aria-label={title}
                data-testid="pdf-native-iframe"
                className="w-full h-full border-0"
                style={{ filter: themeFilter }}
              />
            </div>
          ) : loadError || !pdfDoc ? (
            <div className="h-full flex items-center justify-center p-4">
              <div className="max-w-md w-full rounded-2xl bg-zinc-900/75 backdrop-blur-2xl border border-rose-400/30 p-6 text-center space-y-3 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-300 mx-auto flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-extrabold text-white">تعذر فتح ملف PDF</h4>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {loadError || 'ملف PDF غير متاح حالياً.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReloadNonce((n) => n + 1)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-extrabold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>إعادة المحاولة</span>
                  </button>
                  {isPyWebview() && localPath && (
                    <button
                      type="button"
                      onClick={() => window.pywebview?.api.launch_external?.(localPath)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-zinc-100 text-xs font-bold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>فتح خارجياً</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : viewMode === 'single' ? (
            <div className="min-h-full flex flex-col items-center justify-start gap-4">
              <PdfPageCanvas
                pdfDoc={pdfDoc}
                pageNumber={currentPage}
                scale={scale}
                rotation={rotation}
                fitWidth={fitWidth}
                containerWidth={containerWidth}
                defaultPageDims={defaultPageDims}
                themeFilter={themeFilter}
                isCurrent={true}
                shouldRender={true}
              />

              {/* Bottom Quick Page Step Bar */}
              <div className="flex items-center gap-3 px-4 py-1.5 rounded-2xl bg-zinc-900/75 backdrop-blur-2xl border border-white/15 text-xs shadow-xl">
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/15 disabled:opacity-35 font-bold"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span>الصفحة السابقة</span>
                </button>
                <span className="font-mono tabular-nums text-zinc-200 font-bold">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-200 text-zinc-950 hover:bg-white disabled:opacity-35 font-extrabold"
                >
                  <span>الصفحة التالية</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5 pb-8">
              {scrollPagesToRender.map((pageNum) => {
                const inWindow =
                  pageNum >= virtualScrollWindow.startPage &&
                  pageNum <= virtualScrollWindow.endPage;
                return (
                  <div key={pageNum} className="space-y-1.5">
                    <PdfPageCanvas
                      pdfDoc={pdfDoc}
                      pageNumber={pageNum}
                      scale={scale}
                      rotation={rotation}
                      fitWidth={fitWidth}
                      containerWidth={containerWidth}
                      defaultPageDims={defaultPageDims}
                      themeFilter={themeFilter}
                      isCurrent={pageNum === currentPage}
                      shouldRender={inWindow}
                      registerPageRef={registerPageRef}
                    />
                    <div className="text-center text-[10px] font-mono text-zinc-400">
                      صفحة {pageNum} من {totalPages}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
