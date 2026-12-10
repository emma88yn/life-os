import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  Download,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Image as ImageIcon,
  Info,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  SlidersHorizontal,
  Star,
  Trash2,
  ZoomIn,
  ZoomOut,
  Images,
} from 'lucide-react';
import type { CustomVirtualAlbum, MediaItem } from '../../types/nexus';
import {
  buildAlbumImageThumbUrl,
  buildEditedPhotoFilterCss,
  computeAspectCropBox,
  computeCursorZoomTransform,
  computeFilmstripWindow,
  DEFAULT_PHOTO_ADJUSTMENTS,
  extractYearFromIsoDate,
  formatBytesDetailed,
  formatPhotoMegapixelsAndRatio,
  getAdjacentPhotoPreloadTargets,
  getTodayIsoDate,
  hasRealFilesystemPath,
  PhotoCropPresetId,
  PhotoCropRect,
  PhotoEditorAdjustments,
  PhotoZoomState,
  resolveDisplayImageUrl,
} from '../../utils/nexusLogic';
import {
  fetchPhotoMetadata,
  PhotoFileMetadata,
  revealFileInExplorer,
  saveEditedPhotoFile,
  updatePhotoFileTimestamp,
} from '../../utils/nativeBridge';

interface NexusPhotoViewerProps {
  item: MediaItem;
  imageSrc?: string;
  galleryItems?: MediaItem[];
  onSelectItem?: (item: MediaItem) => void;
  onToggleFavorite?: (id: string) => void;
  isSlideshowPlaying?: boolean;
  onToggleSlideshow?: () => void;
  resolveThumbUrl?: (item: MediaItem) => string;
  resolveFullUrl?: (item: MediaItem) => string;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  onUpdateItem?: (updated: MediaItem) => void;
  onAddCopiedItem?: (created: MediaItem) => void;
  onDeleteItem?: (item: MediaItem) => void | Promise<void>;
  onOpenAlbum?: () => void;
  customAlbums?: CustomVirtualAlbum[];
  onToggleVirtualAlbum?: (itemId: string, albumId: string) => void;
}

const CROP_PRESETS: Array<{ id: PhotoCropPresetId; label: string; ratio: number | null }> = [
  { id: 'free', label: 'حر', ratio: null },
  { id: 'original', label: 'أصلي', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: 'a4', label: 'A4', ratio: 210 / 297 },
];

function toDateTimeLocalValue(ms: number): string {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatArabicDateTime(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

export const NexusPhotoViewer: React.FC<NexusPhotoViewerProps> = ({
  item,
  imageSrc,
  galleryItems,
  onSelectItem,
  onToggleFavorite,
  isSlideshowPlaying = false,
  onToggleSlideshow,
  resolveThumbUrl,
  resolveFullUrl,
  onClose,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  onUpdateItem,
  onAddCopiedItem,
  onDeleteItem,
  onOpenAlbum,
  customAlbums = [],
  onToggleVirtualAlbum,
}) => {
  const resolvedSrc = useMemo(
    () => imageSrc || resolveDisplayImageUrl(item.dataUrl, item.originalPath),
    [imageSrc, item.dataUrl, item.originalPath]
  );

  // Zoom & Pan state (smooth cursor-targeted zoom up to 3200%)
  const [zoom, setZoom] = useState<PhotoZoomState>({ scale: 1, panX: 0, panY: 0 });
  const [viewRotation, setViewRotation] = useState(0);
  const [isDraggingPan, setIsDraggingPan] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [showFilmstrip, setShowFilmstrip] = useState(true);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [virtualAlbumsOpen, setVirtualAlbumsOpen] = useState(false);
  const [naturalDims, setNaturalDims] = useState<{ width: number; height: number }>({
    width: item.width || 0,
    height: item.height || 0,
  });

  // Panels: Info Inspector OR Photo Editor
  const [showInfo, setShowInfo] = useState(false);
  const [showEditor, setShowEditor] = useState(false);

  const preloadCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const chromeTimerRef = useRef<number | null>(null);

  // Background preload adjacent high-res photos for zero-lag navigation
  useEffect(() => {
    if (!galleryItems || galleryItems.length <= 1) return;
    const targets = getAdjacentPhotoPreloadTargets(galleryItems, item.id, 1);
    const cache = preloadCacheRef.current;
    for (const target of targets) {
      const fullUrl = resolveFullUrl
        ? resolveFullUrl(target)
        : resolveDisplayImageUrl(target.dataUrl, target.originalPath);
      if (!fullUrl || cache.has(fullUrl)) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = fullUrl;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
      cache.set(fullUrl, img);
      if (cache.size > 24) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) cache.delete(oldestKey);
      }
    }
  }, [galleryItems, item.id, resolveFullUrl]);

  const filmstrip = useMemo(() => {
    if (!galleryItems || galleryItems.length <= 1) return null;
    return computeFilmstripWindow(galleryItems, item.id, 19);
  }, [galleryItems, item.id]);

  const bumpChromeVisibility = useCallback(() => {
    setChromeVisible(true);
    if (chromeTimerRef.current !== null) {
      window.clearTimeout(chromeTimerRef.current);
      chromeTimerRef.current = null;
    }
    if (isSlideshowPlaying && !showInfo && !showEditor) {
      chromeTimerRef.current = window.setTimeout(() => {
        setChromeVisible(false);
      }, 2800);
    }
  }, [isSlideshowPlaying, showInfo, showEditor]);

  useEffect(() => {
    bumpChromeVisibility();
    return () => {
      if (chromeTimerRef.current !== null) {
        window.clearTimeout(chromeTimerRef.current);
        chromeTimerRef.current = null;
      }
    };
  }, [bumpChromeVisibility]);

  // Info metadata & editable file timestamp
  const [meta, setMeta] = useState<PhotoFileMetadata | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [dateInputValue, setDateInputValue] = useState('');
  const [savingDate, setSavingDate] = useState(false);
  const [dateFeedback, setDateFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedPath, setCopiedPath] = useState(false);

  // Editor state
  const [cropPreset, setCropPreset] = useState<PhotoCropPresetId>('free');
  const [cropRect, setCropRect] = useState<PhotoCropRect>({ x: 0, y: 0, width: 1, height: 1 });
  const [editRotation, setEditRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [adjustments, setAdjustments] = useState<PhotoEditorAdjustments>(DEFAULT_PHOTO_ADJUSTMENTS);
  const [saveMode, setSaveMode] = useState<'overwrite' | 'copy'>('copy');
  const [dateMode, setDateMode] = useState<'preserve_original' | 'today'>('preserve_original');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeletingItem, setIsDeletingItem] = useState(false);
  const [editorFeedback, setEditorFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const deletingLockRef = useRef(false);

  const triggerDeleteCurrent = useCallback(async () => {
    if (!onDeleteItem || deletingLockRef.current) return;
    deletingLockRef.current = true;
    setIsDeletingItem(true);
    try {
      await onDeleteItem(item);
    } finally {
      deletingLockRef.current = false;
      setIsDeletingItem(false);
    }
  }, [item, onDeleteItem]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const editorImgWrapRef = useRef<HTMLDivElement | null>(null);
  const cropDragRef = useRef<{
    mode: 'move' | 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    startRect: PhotoCropRect;
    boxW: number;
    boxH: number;
    lockedRatio: number | null;
  } | null>(null);

  // Reset per-photo state when navigating between photos
  useEffect(() => {
    setZoom({ scale: 1, panX: 0, panY: 0 });
    setViewRotation(0);
    setImageError(false);
    setNaturalDims({ width: item.width || 0, height: item.height || 0 });
    setDateFeedback(null);
    setEditorFeedback(null);
    setShowEditor(false);
    setCropPreset('free');
    setCropRect({ x: 0, y: 0, width: 1, height: 1 });
    setEditRotation(0);
    setFlipH(false);
    setFlipV(false);
    setAdjustments(DEFAULT_PHOTO_ADJUSTMENTS);
  }, [item.id, resolvedSrc]);

  // Load real disk metadata when Info panel is opened (or when item changes while Info is open)
  const loadMetadata = useCallback(async () => {
    if (!item.originalPath) {
      setMeta(null);
      const parsed = item.dateTaken ? Date.parse(`${item.dateTaken}T12:00:00`) : Date.now();
      setDateInputValue(toDateTimeLocalValue(Number.isFinite(parsed) ? parsed : Date.now()));
      return;
    }
    setLoadingMeta(true);
    const data = await fetchPhotoMetadata(item.originalPath);
    setLoadingMeta(false);
    if (data) {
      setMeta(data);
      const baseMs = data.modifiedMs || data.createdMs || Date.now();
      setDateInputValue(toDateTimeLocalValue(baseMs));
      if (data.width > 0 && data.height > 0) {
        setNaturalDims({ width: data.width, height: data.height });
      }
    } else {
      setMeta(null);
      const parsed = item.dateTaken ? Date.parse(`${item.dateTaken}T12:00:00`) : Date.now();
      setDateInputValue(toDateTimeLocalValue(Number.isFinite(parsed) ? parsed : Date.now()));
    }
  }, [item.originalPath, item.dateTaken]);

  useEffect(() => {
    if (showInfo) {
      loadMetadata();
    }
  }, [showInfo, loadMetadata]);

  // Non-passive wheel listener for smooth cursor-targeted zoom down to individual pixels
  useEffect(() => {
    const el = stageRef.current;
    if (!el || showEditor) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      const cursorOffsetX = e.clientX - rect.left - rect.width / 2;
      const cursorOffsetY = e.clientY - rect.top - rect.height / 2;
      const factor = Math.max(0.76, Math.min(1.34, Math.exp(-e.deltaY * 0.0024)));

      setZoom((prev) => computeCursorZoomTransform(prev, cursorOffsetX, cursorOffsetY, factor, 1, 32));
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [showEditor]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (showEditor) {
          setShowEditor(false);
        } else if (showInfo) {
          setShowInfo(false);
        } else {
          onClose();
        }
      } else if (!showEditor && e.key === 'ArrowRight' && hasPrev && onPrev) {
        e.preventDefault();
        onPrev();
      } else if (!showEditor && e.key === 'ArrowLeft' && hasNext && onNext) {
        e.preventDefault();
        onNext();
      } else if (!showEditor && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        setZoom((prev) => computeCursorZoomTransform(prev, 0, 0, 1.35, 1, 32));
      } else if (!showEditor && e.key === '-') {
        e.preventDefault();
        setZoom((prev) => computeCursorZoomTransform(prev, 0, 0, 1 / 1.35, 1, 32));
      } else if (
        !showEditor &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        (e.key === 'Delete' || e.code === 'Delete') &&
        onDeleteItem
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        void triggerDeleteCurrent();
      } else if (!showEditor && e.key === '0') {
        e.preventDefault();
        setZoom({ scale: 1, panX: 0, panY: 0 });
      } else if (!showEditor && e.key === ' ' && onToggleSlideshow) {
        e.preventDefault();
        onToggleSlideshow();
      } else if (!showEditor && (e.key === 'f' || e.key === 'F') && onToggleFavorite) {
        e.preventDefault();
        onToggleFavorite(item.id);
      } else if (!showEditor && (e.key === 'i' || e.key === 'I')) {
        e.preventDefault();
        setShowEditor(false);
        setShowInfo((v) => !v);
      } else if (!showEditor && (e.key === 'e' || e.key === 'E')) {
        e.preventDefault();
        setShowInfo(false);
        setShowEditor(true);
      } else if (!showEditor && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        setViewRotation((r) => (r + 90) % 360);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    showEditor,
    showInfo,
    onClose,
    hasPrev,
    hasNext,
    onPrev,
    onNext,
    onDeleteItem,
    triggerDeleteCurrent,
    onToggleSlideshow,
    onToggleFavorite,
    item.id,
  ]);

  // Pointer drag panning when zoomed
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom.scale <= 1.01 || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    panStartRef.current = { x: e.clientX, y: e.clientY, panX: zoom.panX, panY: zoom.panY };
    setIsDraggingPan(true);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setZoom((prev) => ({
      ...prev,
      panX: panStartRef.current!.panX + dx,
      panY: panStartRef.current!.panY + dy,
    }));
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panStartRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    panStartRef.current = null;
    setIsDraggingPan(false);
  };

  const handleStageDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (zoom.scale > 1.05) {
      setZoom({ scale: 1, panX: 0, panY: 0 });
      return;
    }
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = e.clientX - rect.left - rect.width / 2;
    const cy = e.clientY - rect.top - rect.height / 2;
    setZoom((prev) => computeCursorZoomTransform(prev, cx, cy, 3, 1, 32));
  };

  // Save real-file date from Info drawer
  const handleSaveRealDate = async () => {
    if (!dateInputValue) return;
    const parsedMs = new Date(dateInputValue).getTime();
    if (!Number.isFinite(parsedMs)) {
      setDateFeedback({ kind: 'err', text: 'يرجى اختيار تاريخ ووقت صحيحين' });
      return;
    }

    setSavingDate(true);
    setDateFeedback(null);

    if (item.originalPath) {
      const res = await updatePhotoFileTimestamp(item.originalPath, parsedMs);
      setSavingDate(false);
      if (res.success) {
        const nextDateTaken = res.dateTaken || dateInputValue.slice(0, 10);
        setMeta((prev) =>
          prev
            ? {
                ...prev,
                createdMs: res.createdMs ?? parsedMs,
                modifiedMs: res.modifiedMs ?? parsedMs,
                accessedMs: res.accessedMs ?? parsedMs,
                exifDateTaken: res.exifDateTaken || prev.exifDateTaken,
              }
            : prev
        );
        onUpdateItem?.({
          ...item,
          dateTaken: nextDateTaken,
          year: extractYearFromIsoDate(nextDateTaken, item.year),
        });
        setDateFeedback({
          kind: 'ok',
          text: res.exifUpdated
            ? 'تم تحديث تاريخ الملف الأصلي (الإنشاء والتعديل وEXIF) بنجاح'
            : 'تم تحديث تاريخ الملف الأصلي بنجاح',
        });
      } else {
        setDateFeedback({ kind: 'err', text: res.message || 'تعذر تحديث تاريخ الملف الأصلي' });
      }
    } else {
      setSavingDate(false);
      const nextDateTaken = dateInputValue.slice(0, 10);
      onUpdateItem?.({
        ...item,
        dateTaken: nextDateTaken,
        year: extractYearFromIsoDate(nextDateTaken, item.year),
      });
      setDateFeedback({ kind: 'ok', text: 'تم تحديث التاريخ داخل المكتبة' });
    }
  };

  // Editor crop box drag & corner resize
  const effectiveOrientedDims = useMemo(() => {
    const w = naturalDims.width || meta?.width || 1000;
    const h = naturalDims.height || meta?.height || 1000;
    const swapped = editRotation % 180 !== 0;
    return swapped ? { width: h, height: w } : { width: w, height: h };
  }, [naturalDims, meta, editRotation]);

  const activeLockedRatio = useMemo(() => {
    if (cropPreset === 'free') return null;
    if (cropPreset === 'original') {
      return effectiveOrientedDims.width / Math.max(1, effectiveOrientedDims.height);
    }
    return CROP_PRESETS.find((p) => p.id === cropPreset)?.ratio ?? null;
  }, [cropPreset, effectiveOrientedDims]);

  const handleSelectCropPreset = (preset: PhotoCropPresetId) => {
    setCropPreset(preset);
    setCropRect(computeAspectCropBox(effectiveOrientedDims.width, effectiveOrientedDims.height, preset));
  };

  const startCropDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    mode: 'move' | 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const wrap = editorImgWrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    cropDragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startRect: { ...cropRect },
      boxW: rect.width,
      boxH: rect.height,
      lockedRatio: activeLockedRatio,
    };

    const onMove = (ev: PointerEvent) => {
      const drag = cropDragRef.current;
      if (!drag) return;
      const dx = (ev.clientX - drag.startX) / drag.boxW;
      const dy = (ev.clientY - drag.startY) / drag.boxH;
      const sr = drag.startRect;
      const minSize = 0.08;

      if (drag.mode === 'move') {
        const nx = Math.max(0, Math.min(1 - sr.width, sr.x + dx));
        const ny = Math.max(0, Math.min(1 - sr.height, sr.y + dy));
        setCropRect({ x: nx, y: ny, width: sr.width, height: sr.height });
        return;
      }

      let left = sr.x;
      let top = sr.y;
      let right = sr.x + sr.width;
      let bottom = sr.y + sr.height;

      if (drag.mode === 'nw' || drag.mode === 'sw') left = Math.max(0, Math.min(right - minSize, sr.x + dx));
      if (drag.mode === 'ne' || drag.mode === 'se') right = Math.min(1, Math.max(left + minSize, sr.x + sr.width + dx));
      if (drag.mode === 'nw' || drag.mode === 'ne') top = Math.max(0, Math.min(bottom - minSize, sr.y + dy));
      if (drag.mode === 'sw' || drag.mode === 'se') bottom = Math.min(1, Math.max(top + minSize, sr.y + sr.height + dy));

      let w = right - left;
      let h = bottom - top;

      if (drag.lockedRatio) {
        const boxAspect = drag.boxW / Math.max(1, drag.boxH);
        const normRatio = drag.lockedRatio / boxAspect;
        h = w / normRatio;
        if (drag.mode === 'nw' || drag.mode === 'ne') {
          top = bottom - h;
          if (top < 0) {
            top = 0;
            h = bottom;
            w = h * normRatio;
            if (drag.mode === 'nw') left = right - w;
            else right = left + w;
          }
        } else {
          bottom = top + h;
          if (bottom > 1) {
            bottom = 1;
            h = 1 - top;
            w = h * normRatio;
            if (drag.mode === 'sw') left = right - w;
            else right = left + w;
          }
        }
      }

      setCropRect({
        x: Math.max(0, Math.min(1 - minSize, left)),
        y: Math.max(0, Math.min(1 - minSize, top)),
        width: Math.max(minSize, Math.min(1 - left, w)),
        height: Math.max(minSize, Math.min(1 - top, h)),
      });
    };

    const onUp = () => {
      cropDragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const resetEditor = () => {
    setCropPreset('free');
    setCropRect({ x: 0, y: 0, width: 1, height: 1 });
    setEditRotation(0);
    setFlipH(false);
    setFlipV(false);
    setAdjustments(DEFAULT_PHOTO_ADJUSTMENTS);
    setEditorFeedback(null);
  };

  // Render full-resolution edited canvas and save to disk (or browser download/state fallback)
  const handleSaveEditedPhoto = async () => {
    setIsSavingEdit(true);
    setEditorFeedback(null);
    try {
      const loadedImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('تعذر تحميل الصورة للتحرير'));
        img.src = resolvedSrc;
      });

      const srcW = loadedImg.naturalWidth || loadedImg.width;
      const srcH = loadedImg.naturalHeight || loadedImg.height;
      const swapped = editRotation % 180 !== 0;
      const rotW = swapped ? srcH : srcW;
      const rotH = swapped ? srcW : srcH;

      // Step 1: Rotate & flip onto full-res oriented canvas
      const orientedCanvas = document.createElement('canvas');
      orientedCanvas.width = rotW;
      orientedCanvas.height = rotH;
      const oCtx = orientedCanvas.getContext('2d');
      if (!oCtx) throw new Error('تعذر تهيئة لوحة الرسم');
      oCtx.save();
      oCtx.translate(rotW / 2, rotH / 2);
      oCtx.rotate((editRotation * Math.PI) / 180);
      oCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      oCtx.drawImage(loadedImg, -srcW / 2, -srcH / 2, srcW, srcH);
      oCtx.restore();

      // Step 2: Apply crop & color/light adjustments
      const sx = Math.max(0, Math.round(cropRect.x * rotW));
      const sy = Math.max(0, Math.round(cropRect.y * rotH));
      const sw = Math.max(1, Math.min(rotW - sx, Math.round(cropRect.width * rotW)));
      const sh = Math.max(1, Math.min(rotH - sy, Math.round(cropRect.height * rotH)));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = sw;
      outCanvas.height = sh;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) throw new Error('تعذر إنشاء الصورة المعدلة');

      const cssFilter = buildEditedPhotoFilterCss(adjustments);
      if (cssFilter !== 'none') {
        outCtx.filter = cssFilter;
      }
      outCtx.drawImage(orientedCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

      const lowerPath = (item.originalPath || item.title || '').toLowerCase();
      const outMime = lowerPath.endsWith('.png')
        ? 'image/png'
        : lowerPath.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
      const dataUrl = outMime === 'image/png' ? outCanvas.toDataURL(outMime) : outCanvas.toDataURL(outMime, 0.93);

      if (item.originalPath) {
        const res = await saveEditedPhotoFile({
          originalPath: item.originalPath,
          imageBase64: dataUrl,
          mode: saveMode,
          dateMode,
        });
        if (!res.success) {
          setEditorFeedback({ kind: 'err', text: res.message || 'تعذر حفظ الصورة على القرص' });
          setIsSavingEdit(false);
          return;
        }

        if (saveMode === 'overwrite') {
          const updatedItem: MediaItem = {
            ...item,
            dataUrl: res.url || item.dataUrl,
            width: res.width || sw,
            height: res.height || sh,
            fileSize: res.fileSize || item.fileSize,
            dateTaken: res.dateTaken || item.dateTaken,
          };
          onUpdateItem?.(updatedItem);
          setNaturalDims({ width: updatedItem.width || sw, height: updatedItem.height || sh });
          setEditorFeedback({
            kind: 'ok',
            text:
              dateMode === 'preserve_original'
                ? 'تم استبدال الصورة الأصلية مع الحفاظ على تاريخها الأصلي بالضبط'
                : 'تم استبدال الصورة الأصلية بتاريخ اليوم',
          });
        } else {
          const newItem: MediaItem = {
            ...item,
            id: `img-edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: res.fileName || `${item.title}_edited`,
            dataUrl: res.url || dataUrl,
            originalPath: res.savedPath || item.originalPath,
            folder: res.folderName || item.folder,
            width: res.width || sw,
            height: res.height || sh,
            fileSize: res.fileSize || item.fileSize,
            dateTaken: res.dateTaken || item.dateTaken,
          };
          onAddCopiedItem?.(newItem);
          setEditorFeedback({
            kind: 'ok',
            text:
              dateMode === 'preserve_original'
                ? `تم حفظ نسخة جديدة (${newItem.title}) بنفس تاريخ الصورة الأصلية`
                : `تم حفظ نسخة جديدة (${newItem.title}) بتاريخ اليوم`,
          });
        }
        setShowEditor(false);
        setZoom({ scale: 1, panX: 0, panY: 0 });
      } else {
        // Non-local browser-only photo fallback
        const todayStr = getTodayIsoDate();
        const nextDate = dateMode === 'preserve_original' ? item.dateTaken : todayStr;
        if (saveMode === 'overwrite') {
          onUpdateItem?.({ ...item, dataUrl, width: sw, height: sh, dateTaken: nextDate });
        } else {
          onAddCopiedItem?.({
            ...item,
            id: `img-edit-${Date.now()}`,
            title: `${item.title.replace(/\.[^.]+$/, '')}_edited.jpg`,
            dataUrl,
            width: sw,
            height: sh,
            dateTaken: nextDate,
          });
        }
        setShowEditor(false);
      }
    } catch (err) {
      setEditorFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء معالجة الصورة',
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const displayWidth = naturalDims.width || meta?.width || 0;
  const displayHeight = naturalDims.height || meta?.height || 0;
  const mpAndRatio = useMemo(
    () => formatPhotoMegapixelsAndRatio(displayWidth, displayHeight),
    [displayWidth, displayHeight]
  );
  const croppedPixelPreview = useMemo(() => {
    const w = Math.max(1, Math.round(cropRect.width * effectiveOrientedDims.width));
    const h = Math.max(1, Math.round(cropRect.height * effectiveOrientedDims.height));
    return { w, h };
  }, [cropRect, effectiveOrientedDims]);

  const zoomPercent = Math.round(zoom.scale * 100);
  const isPixelated = zoom.scale >= 4;
  const editorPreviewFilter = useMemo(() => buildEditedPhotoFilterCss(adjustments), [adjustments]);

  const showChromeNow = chromeVisible || showEditor || showInfo;

  return (
    <div
      dir="rtl"
      data-testid="nexus-photo-viewer"
      onPointerMove={bumpChromeVisibility}
      className="fixed inset-0 z-[130] w-screen h-screen bg-[#050505] flex flex-col text-zinc-100 select-none overflow-hidden"
    >
      {/* Sleek Floating / Editorial Glass Top Header */}
      <header
        className={`relative z-30 flex items-center justify-between gap-3 px-4 py-2.5 transition-opacity duration-200 ${
          showEditor
            ? 'bg-[#0e1015]/95 backdrop-blur-2xl border-b border-white/[0.08]'
            : 'bg-gradient-to-b from-black/85 via-black/45 to-transparent'
        } ${showChromeNow ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      >
        {/* Right: Title & clean unboxed typographic metadata + counter */}
        <div className="min-w-0 flex items-center gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-[13px] font-bold text-white truncate max-w-[38vw]" dir="auto">
                {item.title}
              </h2>
              {filmstrip && filmstrip.total > 1 && (
                <span
                  dir="ltr"
                  data-testid="photo-index-counter"
                  className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0"
                >
                  {filmstrip.activeIndex + 1} / {filmstrip.total}
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-400 truncate">
              {[
                item.folder,
                item.dateTaken,
                displayWidth > 0 && displayHeight > 0 ? `${displayWidth} × ${displayHeight}` : '',
                meta?.sizeLabel || item.fileSize,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>

        {/* Left: Favorite, Slideshow, Info, Edit, Delete, and Top-Left رجوع */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!showEditor && onToggleFavorite && (
            <button
              type="button"
              data-testid="photo-favorite-btn"
              onClick={() => onToggleFavorite(item.id)}
              aria-label={item.favorite ? 'إزالة من المفضلة (F)' : 'إضافة إلى المفضلة (F)'}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                item.favorite
                  ? 'bg-amber-400/20 border-amber-400/45 text-amber-300'
                  : 'bg-white/[0.07] hover:bg-white/[0.14] border-white/[0.1] text-zinc-200'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${item.favorite ? 'fill-current' : ''}`} />
            </button>
          )}

          {!showEditor && onToggleSlideshow && hasNext && (
            <button
              type="button"
              data-testid="photo-slideshow-btn"
              onClick={onToggleSlideshow}
              aria-label={isSlideshowPlaying ? 'إيقاف عرض الشرائح (Space)' : 'بدء عرض الشرائح (Space)'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                isSlideshowPlaying
                  ? 'bg-white text-zinc-950 border-white shadow-sm'
                  : 'bg-white/[0.07] hover:bg-white/[0.14] text-zinc-100 border-white/[0.1]'
              }`}
            >
              {isSlideshowPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span className="hidden md:inline">{isSlideshowPlaying ? 'إيقاف' : 'عرض شرائح'}</span>
            </button>
          )}

          {/* Info Button */}
          <button
            type="button"
            data-testid="photo-info-btn"
            onClick={() => {
              setShowEditor(false);
              setShowInfo((v) => !v);
            }}
            aria-label="معلومات الصورة (I)"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold border transition-all cursor-pointer whitespace-nowrap ${
              showInfo
                ? 'bg-white text-zinc-950 border-white shadow-sm'
                : 'bg-white/[0.07] hover:bg-white/[0.14] text-zinc-100 border-white/[0.1]'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>معلومات</span>
          </button>

          {/* Edit Photo Button */}
          <button
            type="button"
            data-testid="photo-edit-btn"
            onClick={() => {
              setShowInfo(false);
              setShowEditor((v) => !v);
            }}
            aria-label="تعديل الصورة (E)"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold border transition-all cursor-pointer whitespace-nowrap ${
              showEditor
                ? 'bg-white text-zinc-950 border-white shadow-sm'
                : 'bg-white/[0.07] hover:bg-white/[0.14] text-zinc-100 border-white/[0.1]'
            }`}
          >
            <Crop className="w-3.5 h-3.5" />
            <span>تعديل</span>
          </button>

          {!showEditor && onDeleteItem && (
            <button
              type="button"
              disabled={isDeletingItem}
              onClick={() => void triggerDeleteCurrent()}
              aria-label="نقل الصورة إلى سلة المهملات (Delete)"
              data-testid="photo-viewer-trash-btn"
              className="p-2 rounded-xl bg-white/[0.07] hover:bg-rose-500/25 border border-white/[0.1] hover:border-rose-400/35 text-zinc-200 hover:text-rose-200 transition-colors cursor-pointer disabled:opacity-40"
            >
              {isDeletingItem ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {onOpenAlbum && (
            <button
              type="button"
              onClick={onOpenAlbum}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.1] text-zinc-100 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>الألبوم</span>
            </button>
          )}

          {/* Unified Top-Left Back Button (رجوع) */}
          <button
            type="button"
            data-testid="photo-back-btn"
            onClick={() => {
              if (showEditor) {
                setShowEditor(false);
              } else {
                onClose();
              }
            }}
            aria-label="رجوع"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/[0.12] hover:bg-white/[0.22] border border-white/[0.15] text-white text-[12px] font-semibold transition-all cursor-pointer whitespace-nowrap"
          >
            <span>رجوع</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Inline Feedback Toast Banner (after save edit) */}
      {editorFeedback && !showEditor && (
        <div
          className={`mx-auto mt-1.5 px-4 py-2 rounded-xl text-[12px] font-medium border backdrop-blur-xl flex items-center gap-2 z-30 ${
            editorFeedback.kind === 'ok'
              ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-100'
              : 'bg-rose-500/15 border-rose-400/30 text-rose-100'
          }`}
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{editorFeedback.text}</span>
        </div>
      )}

      {/* Main Content Area: Either Interactive Photo Editor OR Cursor-Zoom Photo Viewer + Info Drawer */}
      {showEditor ? (
        <div
          data-testid="photo-editor-panel"
          className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden"
        >
          {/* Right Sidebar: Crop Presets, Adjustments, Save & Date Mode */}
          <aside className="w-full lg:w-[340px] shrink-0 bg-[rgba(22,25,32,0.72)] backdrop-blur-2xl border-b lg:border-b-0 lg:border-l border-white/10 p-4 overflow-y-auto space-y-5">
            {/* Crop & Geometry */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[12px] font-bold text-white flex items-center gap-1.5">
                  <Crop className="w-3.5 h-3.5 text-zinc-300" />
                  <span>القص والأبعاد</span>
                </h3>
                <span className="text-[11px] font-mono text-zinc-400">
                  {croppedPixelPreview.w} × {croppedPixelPreview.h} px
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {CROP_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`crop-preset-${preset.id}`}
                    onClick={() => handleSelectCropPreset(preset.id)}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                      cropPreset === preset.id
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/10'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setEditRotation((r) => (r + 90) % 360)}
                  className="flex flex-col items-center gap-1 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[10px] text-zinc-200 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>تدوير</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipH((v) => !v)}
                  className={`flex flex-col items-center gap-1 py-2 rounded-xl border text-[10px] cursor-pointer ${
                    flipH
                      ? 'bg-white text-zinc-950 border-white'
                      : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-zinc-200'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>قلب أفقي</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipV((v) => !v)}
                  className={`flex flex-col items-center gap-1 py-2 rounded-xl border text-[10px] cursor-pointer ${
                    flipV
                      ? 'bg-white text-zinc-950 border-white'
                      : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-zinc-200'
                  }`}
                >
                  <FlipVertical2 className="w-3.5 h-3.5" />
                  <span>قلب عمودي</span>
                </button>
                <button
                  type="button"
                  onClick={resetEditor}
                  className="flex flex-col items-center gap-1 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[10px] text-zinc-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة ضبط</span>
                </button>
              </div>
            </section>

            {/* Light & Color Adjustments */}
            <section className="space-y-3 pt-3 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="text-[12px] font-bold text-white flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-300" />
                  <span>الإضاءة والألوان</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setAdjustments(DEFAULT_PHOTO_ADJUSTMENTS)}
                  className="text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                >
                  تصفير
                </button>
              </div>

              {(
                [
                  { key: 'brightness', label: 'الإضاءة', min: 20, max: 180, unit: '%' },
                  { key: 'contrast', label: 'التباين', min: 20, max: 200, unit: '%' },
                  { key: 'saturation', label: 'التشبع اللوني', min: 0, max: 200, unit: '%' },
                  { key: 'exposure', label: 'التعرض الضوئي', min: 50, max: 150, unit: '%' },
                  { key: 'warmth', label: 'الدفء اللوني', min: 0, max: 100, unit: '%' },
                ] as const
              ).map((ctrl) => (
                <div key={ctrl.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-zinc-300">{ctrl.label}</span>
                    <span className="font-mono text-zinc-200">
                      {adjustments[ctrl.key]}
                      {ctrl.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    data-testid={`editor-slider-${ctrl.key}`}
                    min={ctrl.min}
                    max={ctrl.max}
                    value={adjustments[ctrl.key]}
                    onChange={(e) =>
                      setAdjustments((prev) => ({ ...prev, [ctrl.key]: Number(e.target.value) }))
                    }
                    className="w-full accent-white h-1.5 bg-white/15 rounded-lg cursor-pointer"
                  />
                </div>
              ))}
            </section>

            {/* Save Mode & Date Preservation */}
            <section className="space-y-3 pt-3 border-t border-white/10">
              <h3 className="text-[12px] font-bold text-white flex items-center gap-1.5">
                <Save className="w-3.5 h-3.5 text-zinc-300" />
                <span>خيارات الحفظ</span>
              </h3>

              <div className="space-y-1.5">
                <span className="text-[11px] text-zinc-400 block">طريقة الحفظ:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="photo-save-mode-copy"
                    onClick={() => setSaveMode('copy')}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                      saveMode === 'copy'
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/10'
                    }`}
                  >
                    حفظ كصورة جديدة
                  </button>
                  <button
                    type="button"
                    data-testid="photo-save-mode-overwrite"
                    onClick={() => setSaveMode('overwrite')}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                      saveMode === 'overwrite'
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/10'
                    }`}
                  >
                    استبدال الأصلية
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] text-zinc-400 block">تاريخ الملف المحفوظ:</span>
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    data-testid="photo-date-mode-original"
                    onClick={() => setDateMode('preserve_original')}
                    className={`w-full text-right px-3 py-2 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer flex items-center justify-between ${
                      dateMode === 'preserve_original'
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/10'
                    }`}
                  >
                    <span>تاريخ الصورة الأصلية نفسها بالضبط</span>
                    {dateMode === 'preserve_original' && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    data-testid="photo-date-mode-today"
                    onClick={() => setDateMode('today')}
                    className={`w-full text-right px-3 py-2 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer flex items-center justify-between ${
                      dateMode === 'today'
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/10'
                    }`}
                  >
                    <span>تاريخ اليوم والوقت الحالي</span>
                    {dateMode === 'today' && <Check className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {editorFeedback && (
                <p
                  className={`text-[11px] px-3 py-2 rounded-xl border ${
                    editorFeedback.kind === 'ok'
                      ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-100'
                      : 'bg-rose-500/15 border-rose-400/30 text-rose-100'
                  }`}
                >
                  {editorFeedback.text}
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  data-testid="photo-editor-save-btn"
                  disabled={isSavingEdit}
                  onClick={handleSaveEditedPhoto}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-[12px] font-bold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {isSavingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{isSavingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-zinc-200 text-[12px] font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </section>
          </aside>

          {/* Left/Center Live Crop Preview Canvas */}
          <div className="flex-1 min-w-0 min-h-0 flex items-center justify-center p-6 overflow-hidden relative bg-black/40">
            <div
              ref={editorImgWrapRef}
              className="relative inline-flex items-center justify-center max-w-full max-h-full shadow-2xl rounded-lg overflow-hidden"
            >
              <img
                src={resolvedSrc}
                alt={item.title}
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                    setNaturalDims({ width: el.naturalWidth, height: el.naturalHeight });
                  }
                }}
                style={{
                  filter: editorPreviewFilter,
                  transform: `rotate(${editRotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
                }}
                className="max-w-full max-h-[76vh] object-contain block pointer-events-none"
              />

              {/* Dimmed Overlay Outside Crop */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `linear-gradient(to bottom, rgba(0,0,0,0.58) ${cropRect.y * 100}%, transparent ${cropRect.y * 100}%, transparent ${(cropRect.y + cropRect.height) * 100}%, rgba(0,0,0,0.58) ${(cropRect.y + cropRect.height) * 100}%)`,
                }}
              />

              {/* Interactive Crop Box */}
              <div
                data-testid="photo-crop-box"
                onPointerDown={(e) => startCropDrag(e, 'move')}
                style={{
                  left: `${cropRect.x * 100}%`,
                  top: `${cropRect.y * 100}%`,
                  width: `${cropRect.width * 100}%`,
                  height: `${cropRect.height * 100}%`,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.52)',
                }}
                className="absolute border-2 border-white cursor-move"
              >
                {/* Rule of Thirds Grid */}
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/35" />
                  <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/35" />
                  <div className="absolute top-1/3 left-0 right-0 h-px bg-white/35" />
                  <div className="absolute top-2/3 left-0 right-0 h-px bg-white/35" />
                </div>

                {/* 4 Corner Handles */}
                <div
                  onPointerDown={(e) => startCropDrag(e, 'nw')}
                  className="absolute -top-2 -left-2 w-4 h-4 rounded-full bg-white border-2 border-zinc-900 shadow cursor-nwse-resize"
                />
                <div
                  onPointerDown={(e) => startCropDrag(e, 'ne')}
                  className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-white border-2 border-zinc-900 shadow cursor-nesw-resize"
                />
                <div
                  onPointerDown={(e) => startCropDrag(e, 'sw')}
                  className="absolute -bottom-2 -left-2 w-4 h-4 rounded-full bg-white border-2 border-zinc-900 shadow cursor-nesw-resize"
                />
                <div
                  onPointerDown={(e) => startCropDrag(e, 'se')}
                  className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-white border-2 border-zinc-900 shadow cursor-nwse-resize"
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex relative overflow-hidden">
          {/* Interactive Cursor-Zoom Viewport + Bottom Floating Glass Dock & Filmstrip */}
          <div className="flex-1 min-w-0 h-full flex flex-col relative overflow-hidden">
            <div
              ref={stageRef}
              data-testid="photo-viewer-stage"
              data-zoom-percent={zoomPercent}
              data-pixelated={isPixelated ? 'true' : 'false'}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              onDoubleClick={handleStageDoubleClick}
              className={`flex-1 min-h-0 flex items-center justify-center overflow-hidden relative px-4 ${
                zoom.scale > 1.01
                  ? isDraggingPan
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-zoom-in'
              }`}
            >
              {/* Prev / Next Navigation */}
              {hasPrev && onPrev && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPrev();
                  }}
                  aria-label="الصورة السابقة"
                  className={`absolute right-4 z-20 w-10 h-10 rounded-full bg-black/55 hover:bg-white/20 border border-white/[0.14] text-white flex items-center justify-center backdrop-blur-xl transition-all cursor-pointer ${
                    showChromeNow ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}

              {imageError ? (
                <div className="flex flex-col items-center justify-center gap-2 text-center p-8 rounded-2xl bg-[#121318] border border-white/[0.1]">
                  <ImageIcon className="w-10 h-10 text-zinc-400" />
                  <p className="text-[13px] font-bold text-white">{item.title}</p>
                  <p className="text-[11px] text-zinc-400">تعذر عرض معاينة هذه الصورة في المتصفح</p>
                </div>
              ) : (
                <img
                  ref={imgRef}
                  data-testid="photo-viewer-img"
                  src={resolvedSrc}
                  alt={item.title}
                  draggable={false}
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy="no-referrer"
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                      setNaturalDims({ width: el.naturalWidth, height: el.naturalHeight });
                    }
                  }}
                  onError={() => setImageError(true)}
                  style={{
                    transform: `translate3d(${zoom.panX}px, ${zoom.panY}px, 0) scale(${zoom.scale}) rotate(${viewRotation}deg)`,
                    imageRendering: isPixelated ? 'pixelated' : 'auto',
                    transition: isDraggingPan ? 'none' : 'transform 90ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className={`max-w-[94%] object-contain will-change-transform rounded-md ${
                    filmstrip && showFilmstrip ? 'max-h-[calc(100vh-195px)]' : 'max-h-[calc(100vh-120px)]'
                  }`}
                />
              )}

              {hasNext && onNext && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNext();
                  }}
                  aria-label="الصورة التالية"
                  className={`absolute left-4 z-20 w-10 h-10 rounded-full bg-black/55 hover:bg-white/20 border border-white/[0.14] text-white flex items-center justify-center backdrop-blur-xl transition-all cursor-pointer ${
                    showChromeNow ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Bottom Floating Glass Control Dock + Interactive Sliding Thumbnail Filmstrip */}
            <div
              className={`shrink-0 z-20 px-4 pb-3 pt-1.5 flex flex-col items-center gap-2.5 bg-gradient-to-t from-black/90 via-black/45 to-transparent transition-opacity duration-200 ${
                showChromeNow ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* Sleek Utility Pill Dock */}
              <div className="flex items-center gap-1 px-2 py-1 rounded-2xl bg-[#14151a]/88 backdrop-blur-2xl border border-white/[0.12] shadow-2xl">
                <button
                  type="button"
                  onClick={() => setZoom((prev) => computeCursorZoomTransform(prev, 0, 0, 1 / 1.35, 1, 32))}
                  aria-label="تصغير الصورة"
                  className="p-1.5 rounded-xl hover:bg-white/[0.12] text-zinc-200 transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="photo-zoom-indicator"
                  onClick={() => setZoom({ scale: 1, panX: 0, panY: 0 })}
                  aria-label="إعادة ضبط التكبير (0)"
                  className="px-2 py-1 text-[11px] font-mono font-semibold text-zinc-100 hover:bg-white/[0.1] rounded-lg min-w-[50px] text-center cursor-pointer tabular-nums"
                >
                  {zoomPercent}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((prev) => computeCursorZoomTransform(prev, 0, 0, 1.35, 1, 32))}
                  aria-label="تكبير الصورة"
                  className="p-1.5 rounded-xl hover:bg-white/[0.12] text-zinc-200 transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>

                {zoom.scale > 1.02 && (
                  <button
                    type="button"
                    onClick={() => setZoom({ scale: 1, panX: 0, panY: 0 })}
                    aria-label="ملائمة الصورة للشاشة"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white/[0.12] hover:bg-white/[0.2] text-[11px] font-medium text-white cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>ملائمة</span>
                  </button>
                )}

                <span className="w-px h-4 bg-white/[0.12] mx-1" />

                <button
                  type="button"
                  onClick={() => setViewRotation((r) => (r + 90) % 360)}
                  aria-label="تدوير العرض 90 درجة (R)"
                  className="p-1.5 rounded-xl hover:bg-white/[0.12] text-zinc-200 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>

                {item.originalPath && hasRealFilesystemPath(item.originalPath) && (
                  <button
                    type="button"
                    onClick={() => void revealFileInExplorer(item.originalPath!)}
                    aria-label="فتح موقع الصورة في مدير الملفات"
                    data-testid="photo-viewer-reveal-explorer-btn"
                    className="p-1.5 rounded-xl hover:bg-white/[0.12] text-zinc-200 hover:text-white transition-colors cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                )}

                <a
                  href={resolvedSrc}
                  download={item.title || 'photo.jpg'}
                  aria-label="تنزيل الصورة"
                  className="p-1.5 rounded-xl hover:bg-white/[0.12] text-zinc-200 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                </a>

                {onToggleVirtualAlbum && customAlbums.length > 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      data-testid="photo-virtual-albums-btn"
                      onClick={() => setVirtualAlbumsOpen((v) => !v)}
                      aria-label="إضافة الصورة لألبوم مخصص"
                      className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                        virtualAlbumsOpen || (item.virtualAlbums && item.virtualAlbums.length > 0)
                          ? 'bg-white/[0.16] text-white'
                          : 'hover:bg-white/[0.12] text-zinc-200'
                      }`}
                    >
                      <Images className="w-3.5 h-3.5" />
                    </button>

                    {virtualAlbumsOpen && (
                      <div
                        data-testid="photo-virtual-albums-popover"
                        className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 w-56 rounded-2xl bg-[#111216]/95 backdrop-blur-2xl border border-white/[0.12] shadow-2xl p-2 space-y-1 z-50 text-right"
                      >
                        <div className="px-2 py-1 text-[11px] font-bold text-zinc-300 border-b border-white/[0.07]">
                          الألبومات المخصصة
                        </div>
                        {customAlbums.map((album) => {
                          const assigned = (item.virtualAlbums || []).includes(album.id);
                          return (
                            <button
                              key={album.id}
                              type="button"
                              onClick={() => onToggleVirtualAlbum(item.id, album.id)}
                              className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.08] text-[11.5px] text-zinc-100 cursor-pointer"
                            >
                              <span className="truncate">{album.name}</span>
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                  assigned
                                    ? 'bg-white border-white text-zinc-950'
                                    : 'border-white/25 text-transparent'
                                }`}
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {filmstrip && filmstrip.total > 1 && (
                  <>
                    <span className="w-px h-4 bg-white/[0.12] mx-1" />
                    <button
                      type="button"
                      onClick={() => setShowFilmstrip((v) => !v)}
                      aria-label={showFilmstrip ? 'إخفاء شريط الصور المصغرة' : 'إظهار شريط الصور المصغرة'}
                      className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                        showFilmstrip
                          ? 'bg-white/[0.15] text-white'
                          : 'hover:bg-white/[0.12] text-zinc-400'
                      }`}
                    >
                      <Film className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>

              {/* Interactive Sliding Thumbnail Filmstrip */}
              {filmstrip && showFilmstrip && (
                <div
                  data-testid="photo-filmstrip"
                  className="max-w-[92vw] flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-[#101116]/80 backdrop-blur-xl border border-white/[0.08] overflow-x-auto nexus-hide-scrollbar"
                >
                  {filmstrip.items.map((thumb) => {
                    const isActive = thumb.id === item.id;
                    const thumbSrc = resolveThumbUrl
                      ? resolveThumbUrl(thumb)
                      : buildAlbumImageThumbUrl(thumb.dataUrl, thumb.originalPath, 180) ||
                        resolveDisplayImageUrl(thumb.dataUrl, thumb.originalPath);
                    return (
                      <button
                        key={thumb.id}
                        type="button"
                        onClick={() => onSelectItem?.(thumb)}
                        aria-label={`عرض ${thumb.title}`}
                        aria-current={isActive ? 'true' : undefined}
                        className={`relative shrink-0 h-11 rounded-lg overflow-hidden transition-all duration-150 cursor-pointer ${
                          isActive
                            ? 'w-14 ring-2 ring-white scale-105 opacity-100 shadow-lg z-10'
                            : 'w-11 opacity-55 hover:opacity-95 hover:scale-105'
                        }`}
                      >
                        {thumbSrc ? (
                          <img
                            src={thumbSrc}
                            alt={thumb.title}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover block pointer-events-none"
                          />
                        ) : (
                          <div className="w-full h-full bg-zinc-900 flex items-center justify-center text-zinc-400">
                            <Film className="w-3.5 h-3.5" />
                          </div>
                        )}
                        {thumb.mediaType === 'video' && (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none">
                            <Play className="w-3 h-3 text-white fill-current drop-shadow" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Windows Photos–Style Slide-Over Info Drawer */}
          {showInfo && (
            <aside
              data-testid="photo-info-panel"
              className="w-[340px] max-w-[92vw] shrink-0 h-full bg-[rgba(20,23,30,0.84)] backdrop-blur-2xl border-r border-white/12 p-4 overflow-y-auto space-y-4 z-20"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <h3 className="text-[13px] font-bold text-white flex items-center gap-2">
                  <Info className="w-4 h-4 text-zinc-300" />
                  <span>معلومات الصورة</span>
                </h3>
                {loadingMeta && <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-400" />}
              </div>

              {/* Editable Real-File Date & Time */}
              <div className="p-3 rounded-2xl bg-white/[0.05] border border-white/10 space-y-2.5">
                <label
                  htmlFor="photo-date-editor-input"
                  className="text-[11px] font-bold text-zinc-200 flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-zinc-300" />
                  <span>تاريخ ووقت الصورة (يُحدّث الملف الأصلي)</span>
                </label>
                <input
                  id="photo-date-editor-input"
                  data-testid="photo-date-input"
                  type="datetime-local"
                  value={dateInputValue}
                  onChange={(e) => setDateInputValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-[12px] text-white font-mono focus:outline-none focus:border-white/40"
                />
                <button
                  type="button"
                  data-testid="photo-save-date-btn"
                  disabled={savingDate || !dateInputValue}
                  onClick={handleSaveRealDate}
                  className="w-full py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-[12px] font-bold transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {savingDate ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{savingDate ? 'جاري التحديث...' : 'حفظ التاريخ في الملف الأصلي'}</span>
                </button>
                {dateFeedback && (
                  <p
                    data-testid="photo-date-feedback"
                    className={`text-[11px] leading-relaxed ${
                      dateFeedback.kind === 'ok' ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {dateFeedback.text}
                  </p>
                )}
              </div>

              {/* Core Image Specs (Windows Photos Style) */}
              <div className="space-y-2">
                <h4 className="text-[11px] font-bold text-zinc-400">تفاصيل الملف والأبعاد</h4>
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 divide-y divide-white/[0.07] text-[12px]">
                  <div className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="text-zinc-400">اسم الملف</span>
                    <span className="text-zinc-100 font-medium truncate max-w-[190px]">
                      {meta?.fileName || item.title}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="text-zinc-400">الأبعاد (بكسل)</span>
                    <span dir="ltr" data-testid="photo-info-dims" className="text-zinc-100 font-mono">
                      {displayWidth > 0 && displayHeight > 0 ? `${displayWidth} × ${displayHeight}` : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="text-zinc-400">الدقة والنسبة</span>
                    <span dir="ltr" className="text-zinc-100 font-mono">
                      {mpAndRatio.megapixels} · {mpAndRatio.aspectRatioLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="text-zinc-400">الاتجاه</span>
                    <span className="text-zinc-100">{mpAndRatio.orientation}</span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="text-zinc-400">حجم الملف</span>
                    <span dir="ltr" data-testid="photo-info-size" className="text-zinc-100 font-mono text-[11px]">
                      {meta?.sizeBytes
                        ? (() => {
                            const b = formatBytesDetailed(meta.sizeBytes);
                            return `${b.readable} (${b.exactBytes})`;
                          })()
                        : item.fileSize || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="text-zinc-400">الصيغة</span>
                    <span className="text-zinc-100 font-mono">
                      {meta?.extension || item.title.split('.').pop()?.toUpperCase() || 'IMAGE'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="text-zinc-400">المجلد</span>
                    <span className="text-zinc-100 truncate max-w-[180px]">{meta?.folderName || item.folder || '—'}</span>
                  </div>
                </div>
              </div>

              {/* All File Timestamps */}
              <div className="space-y-2">
                <h4 className="text-[11px] font-bold text-zinc-400">تواريخ الملف</h4>
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 divide-y divide-white/[0.07] text-[11px]">
                  <div className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="text-zinc-400">تاريخ التعديل</span>
                    <span data-testid="photo-info-modified" className="text-zinc-100">
                      {meta ? formatArabicDateTime(meta.modifiedMs) : item.dateTaken || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="text-zinc-400">تاريخ الإنشاء</span>
                    <span className="text-zinc-100">
                      {meta ? formatArabicDateTime(meta.createdMs) : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="text-zinc-400">آخر وصول</span>
                    <span className="text-zinc-100">
                      {meta ? formatArabicDateTime(meta.accessedMs) : '—'}
                    </span>
                  </div>
                  {meta?.exifDateTaken && (
                    <div className="flex items-center justify-between px-3 py-2 gap-2">
                      <span className="text-zinc-400">تاريخ الالتقاط (EXIF)</span>
                      <span className="text-zinc-100 font-mono">{meta.exifDateTaken}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Camera EXIF Details (when present) */}
              {(meta?.cameraMake || meta?.cameraModel || meta?.aperture || meta?.exposureTime || meta?.iso || meta?.focalLength) && (
                <div className="space-y-2">
                  <h4 className="text-[11px] font-bold text-zinc-400 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" />
                    <span>بيانات الكاميرا (EXIF)</span>
                  </h4>
                  <div className="rounded-2xl bg-white/[0.04] border border-white/10 divide-y divide-white/[0.07] text-[11px]">
                    {(meta.cameraMake || meta.cameraModel) && (
                      <div className="flex items-center justify-between px-3 py-2 gap-2">
                        <span className="text-zinc-400">الكاميرا</span>
                        <span className="text-zinc-100 truncate">
                          {[meta.cameraMake, meta.cameraModel].filter(Boolean).join(' ')}
                        </span>
                      </div>
                    )}
                    {meta.aperture && (
                      <div className="flex items-center justify-between px-3 py-2 gap-2">
                        <span className="text-zinc-400">فتحة العدسة</span>
                        <span className="text-zinc-100 font-mono">{meta.aperture}</span>
                      </div>
                    )}
                    {meta.exposureTime && (
                      <div className="flex items-center justify-between px-3 py-2 gap-2">
                        <span className="text-zinc-400">سرعة الغالق</span>
                        <span className="text-zinc-100 font-mono">{meta.exposureTime}</span>
                      </div>
                    )}
                    {meta.iso && (
                      <div className="flex items-center justify-between px-3 py-2 gap-2">
                        <span className="text-zinc-400">ISO</span>
                        <span className="text-zinc-100 font-mono">{meta.iso}</span>
                      </div>
                    )}
                    {meta.focalLength && (
                      <div className="flex items-center justify-between px-3 py-2 gap-2">
                        <span className="text-zinc-400">البعد البؤري</span>
                        <span className="text-zinc-100 font-mono">{meta.focalLength}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Disk Path */}
              {(meta?.fullPath || item.originalPath) && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-bold text-zinc-400">مسار الملف على الجهاز</h4>
                    <button
                      type="button"
                      onClick={() => {
                        const p = meta?.fullPath || item.originalPath || '';
                        if (p && navigator.clipboard) {
                          navigator.clipboard.writeText(p).catch(() => {});
                          setCopiedPath(true);
                          setTimeout(() => setCopiedPath(false), 1600);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-[10px] text-zinc-300 hover:text-white cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedPath ? 'تم النسخ' : 'نسخ'}</span>
                    </button>
                  </div>
                  <p
                    dir="ltr"
                    className="p-2.5 rounded-xl bg-black/35 border border-white/10 text-[10px] font-mono text-zinc-300 break-all select-text"
                  >
                    {meta?.fullPath || item.originalPath}
                  </p>
                </div>
              )}
            </aside>
          )}
        </div>
      )}
    </div>
  );
};
