import React, { Suspense, lazy, useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Image as ImageIcon,
  FolderPlus,
  Upload,
  Plus,
  Maximize2,
  Star,
  Film,
  CheckSquare,
  Check,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CalendarDays,
  X,
  Play,
  Pause,
  Trash2,
  RotateCcw,
  LayoutGrid,
  RefreshCw,
  FolderCog,
  Search,
  Folder,
  SlidersHorizontal,
  Images,
} from 'lucide-react';
import type { AlbumConfig, MediaItem } from '../../types/nexus.ts';
import {
  BROWSER_MEDIA_ACCEPT,
  convertFilesToMediaItems,
  getBrowserFileForUrl,
  isPyWebview,
  moveMediaFileToRecycleBin,
  notifyServerStopMediaStreams,
  pickFilesFromBrowser,
  purgeMediaMemoryCache,
  revealFileInExplorer,
  stopAllCinemaVideos,
} from '../../utils/nativeBridge.ts';
import {
  buildAlbumImageThumbUrl,
  buildAlbumVideoThumbUrl,
  computeGalleryTimelineLayout,
  computeJustifiedGalleryRows,
  computeProportionalYearMarkers,
  computeVirtualOverscanWindow,
  countMediaInCustomVirtualAlbum,
  createCustomVirtualAlbum,
  DEFAULT_MEDIA_BATCH_SIZE,
  extractLocalPathFromMediaUrl,
  filterAndSortAlbumMedia,
  findActiveGalleryYear,
  formatArabicGalleryMonthYear,
  getLowerExtension,
  getVisibleDiskFoldersForAlbumBar,
  hasRealFilesystemPath,
  HOME_MINI_PREVIEW_LIMIT,
  normalizeAlbumConfig,
  resolveDisplayImageUrl,
  resolveLightboxImageStep,
  resolvePostDeleteViewerItem,
  selectLatestMediaItems,
  shouldAlbumItemOpenFullscreenModal,
  sliceMediaBatch,
  toggleMediaItemsInVirtualAlbum,
  VIRTUAL_ALBUM_FILTER_PREFIX,
} from '../../utils/nexusLogic.ts';
import { WindowExitButton } from '../../shared/WindowExitButton.tsx';

const NexusCinemaPlayer = lazy(() =>
  import('../series/NexusCinemaPlayer.tsx').then((m) => ({ default: m.NexusCinemaPlayer }))
);
const NexusPhotoViewer = lazy(() =>
  import('./NexusPhotoViewer.tsx').then((m) => ({ default: m.NexusPhotoViewer }))
);

interface AlbumWindowProps {
  mediaItems: MediaItem[];
  onChangeMedia: (items: MediaItem[]) => void;
  albumConfig?: AlbumConfig;
  onChangeAlbumConfig?: (config: AlbumConfig) => void;
  onOpenAlbumSettings?: () => void;
  isMaximized?: boolean;
  isMediaWindowEntered?: boolean;
  onToggleMaximize?: () => void;
  onEnterMediaWindow?: () => void;
  onMemoryPurged?: (freedCount: number) => void;
  onOpenFullscreenPlayer?: (
    title: string,
    videoUrl: string,
    originalPath?: string,
    mediaId?: string
  ) => void;
  onLightboxFullscreenChange?: (isOpen: boolean) => void;
  onRescanWatched?: () => Promise<unknown>;
  onOpenFolderManager?: () => void;
  onShowToast?: (msg: string, durationMs?: number) => void;
  videoSnapshotDir?: string;
}

// الاحتفاظ بموضع التمرير والأبعاد المقاسة عبر التنقل بين الرئيسية والألبوم بدون فقدان الكاش
const albumSessionState = {
  scrollTop: 0,
  typeFilter: 'all' as 'all' | 'image' | 'video' | 'fav',
  folderFilter: 'ALL',
  sortBy: 'newest' as 'newest' | 'oldest' | 'name',
  gridDensity: 'medium' as 'large' | 'medium' | 'compact',
  aspectRatios: {} as Record<string, number>,
};

export const AlbumWindow: React.FC<AlbumWindowProps> = React.memo(({
  mediaItems,
  onChangeMedia,
  albumConfig,
  onChangeAlbumConfig,
  onOpenAlbumSettings,
  isMaximized = false,
  isMediaWindowEntered = false,
  onToggleMaximize,
  onEnterMediaWindow,
  onMemoryPurged,
  onOpenFullscreenPlayer,
  onLightboxFullscreenChange,
  onRescanWatched,
  onOpenFolderManager,
  onShowToast,
  videoSnapshotDir,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'video' | 'fav'>(() => albumSessionState.typeFilter);
  const [folderFilter, setFolderFilter] = useState<string>(() => albumSessionState.folderFilter);
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name'>(() => albumSessionState.sortBy);
  const [gridDensity, setGridDensity] = useState<'large' | 'medium' | 'compact'>(() => albumSessionState.gridDensity);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeLightboxItem, setActiveLightboxItem] = useState<MediaItem | null>(null);
  const [isAddingFolder, setIsAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [assignAlbumPopoverOpen, setAssignAlbumPopoverOpen] = useState(false);
  const [quickAssignAlbumName, setQuickAssignAlbumName] = useState('');
  const [isRescanning, setIsRescanning] = useState(false);
  const addMenuRef = useRef<HTMLDivElement | null>(null);
  const assignPopoverRef = useRef<HTMLDivElement | null>(null);
  const lastCommittedScrollTopRef = useRef<number>(0);

  const effectiveAlbumConfig = useMemo(() => normalizeAlbumConfig(albumConfig), [albumConfig]);

  const handleRescanClick = async () => {
    if (!onRescanWatched || isRescanning) return;
    setIsRescanning(true);
    try {
      await onRescanWatched();
    } finally {
      setIsRescanning(false);
    }
  };

  useEffect(() => {
    if (!addMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setAddMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [addMenuOpen]);

  // عرض الشرائح التلقائي
  const [isSlideshowPlaying, setIsSlideshowPlaying] = useState(false);

  // التحكم الذكي بتحميل أحدث 12 ملف في الشاشة الرئيسية المصغرة، والتمثيل الافتراضي السريع لكل السنوات عند دخول الألبوم
  const [convertedBlobUrls, setConvertedBlobUrls] = useState<Record<string, string>>({});
  const [forcedConvertIds, setForcedConvertIds] = useState<Set<string>>(() => new Set());
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(() => new Set());
  const [failedVideoPreviewIds, setFailedVideoPreviewIds] = useState<Set<string>>(() => new Set());
  const [aspectRatios, setAspectRatios] = useState<Record<string, number>>(() => albumSessionState.aspectRatios);
  const [containerWidth, setContainerWidth] = useState<number>(1180);
  const [viewportHeight, setViewportHeight] = useState<number>(720);
  const [railHeight, setRailHeight] = useState<number>(560);
  const [scrollTop, setScrollTop] = useState<number>(() => (isMaximized || isMediaWindowEntered ? albumSessionState.scrollTop : 0));
  const [isScrubbingRail, setIsScrubbingRail] = useState<boolean>(false);
  const [scrubPreview, setScrubPreview] = useState<{ label: string; count: number; topPx: number } | null>(null);
  const pendingRatiosRef = useRef<Record<string, number>>({});
  const ratioRafRef = useRef<number | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const dimsPersistTimerRef = useRef<number | null>(null);
  const pendingDimsMapRef = useRef<Map<string, { width: number; height: number; aspectRatio: number }>>(new Map());
  const aspectRatiosRef = useRef<Record<string, number>>(aspectRatios);
  aspectRatiosRef.current = aspectRatios;
  const scrubberTrackRef = useRef<HTMLDivElement | null>(null);
  const uploadAttemptedImgRef = useRef<Set<string>>(new Set());
  const probedDimsIdsRef = useRef<Set<string>>(new Set());
  const mediaItemsRef = useRef<MediaItem[]>(mediaItems);
  mediaItemsRef.current = mediaItems;
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const wasEnteredRef = useRef<boolean>(Boolean(isMaximized || isMediaWindowEntered));

  const isMediaActive = Boolean(isMaximized || isMediaWindowEntered);

  const recordAspectRatio = useCallback((id: string, width: number, height: number) => {
    if (!width || !height || width <= 0 || height <= 0) return;
    const ratio = width / height;
    if (!Number.isFinite(ratio) || ratio <= 0) return;
    pendingRatiosRef.current[id] = ratio;
    if (ratioRafRef.current === null) {
      ratioRafRef.current = window.requestAnimationFrame(() => {
        ratioRafRef.current = null;
        const batch = pendingRatiosRef.current;
        pendingRatiosRef.current = {};
        setAspectRatios((prev) => {
          let changed = false;
          for (const key of Object.keys(batch)) {
            if (!prev[key] || Math.abs(prev[key] - batch[key]) > 0.01) {
              changed = true;
              break;
            }
          }
          return changed ? { ...prev, ...batch } : prev;
        });
      });
    }
  }, []);

  const resolveItemImageSrc = useCallback(
    (item: MediaItem) => {
      if (convertedBlobUrls[item.id]) return convertedBlobUrls[item.id];
      return resolveDisplayImageUrl(
        item.dataUrl,
        item.originalPath,
        forcedConvertIds.has(item.id)
      );
    },
    [convertedBlobUrls, forcedConvertIds]
  );

  const handleImageLoadError = useCallback(
    (item: MediaItem) => {
      const canServerConvert =
        hasRealFilesystemPath(item.originalPath) ||
        (item.dataUrl || '').includes('/api/local-file');
      if (canServerConvert && !forcedConvertIds.has(item.id)) {
        setForcedConvertIds((prev) => {
          const next = new Set(prev);
          next.add(item.id);
          return next;
        });
        return;
      }

      if (
        !uploadAttemptedImgRef.current.has(item.id) &&
        (item.dataUrl?.startsWith('blob:') || item.dataUrl?.startsWith('data:'))
      ) {
        uploadAttemptedImgRef.current.add(item.id);
        (async () => {
          try {
            let blob: Blob | undefined = getBrowserFileForUrl(item.dataUrl);
            const fileName = (blob as File | undefined)?.name || item.title || 'image.tif';
            if (!blob) {
              const fetched = await fetch(item.dataUrl);
              if (fetched.ok) blob = await fetched.blob();
            }
            if (!blob) throw new Error('no_blob');
            const resp = await fetch(`/api/transcode-upload?name=${encodeURIComponent(fileName)}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/octet-stream' },
              body: blob,
            });
            if (!resp.ok) throw new Error('upload_failed');
            const data = await resp.json();
            if (data?.tempPath) {
              setConvertedBlobUrls((prev) => ({
                ...prev,
                [item.id]: `/api/image-convert?path=${encodeURIComponent(data.tempPath)}`,
              }));
              return;
            }
          } catch {
            // fall through to mark failed
          }
          setFailedImageIds((prev) => {
            const next = new Set(prev);
            next.add(item.id);
            return next;
          });
        })();
        return;
      }

      setFailedImageIds((prev) => {
        const next = new Set(prev);
        next.add(item.id);
        return next;
      });
    },
    [forcedConvertIds]
  );

  const handlePurgeMemoryCache = useCallback(
    (silent = false) => {
      const freed = purgeMediaMemoryCache(gridContainerRef.current);
      setActiveLightboxItem(null);
      setIsSlideshowPlaying(false);
      setScrollTop(0);
      if (gridContainerRef.current) {
        gridContainerRef.current.scrollTop = 0;
      }
      if (!silent && onMemoryPurged) {
        onMemoryPurged(freed);
      }
    },
    [onMemoryPurged]
  );

  const filterMountedRef = useRef<boolean>(false);

  // عند الخروج من نافذة الصور والفيديوهات: إغلاق المشغّل فقط مع الحفاظ على الكاش وموضع التمرير لفتح فوري لاحقاً
  useEffect(() => {
    const currentlyEntered = Boolean(isMaximized || isMediaWindowEntered);
    if (wasEnteredRef.current && !currentlyEntered) {
      setActiveLightboxItem(null);
      setIsSlideshowPlaying(false);
    }
    wasEnteredRef.current = currentlyEntered;
  }, [isMaximized, isMediaWindowEntered]);

  // استعادة موضع التمرير الأخير بسلاسة عند إعادة فتح الألبوم وحفظ الإعدادات
  useEffect(() => {
    albumSessionState.typeFilter = typeFilter;
    albumSessionState.folderFilter = folderFilter;
    albumSessionState.sortBy = sortBy;
    albumSessionState.gridDensity = gridDensity;
  }, [typeFilter, folderFilter, sortBy, gridDensity]);

  useEffect(() => {
    albumSessionState.aspectRatios = aspectRatios;
  }, [aspectRatios]);

  useEffect(() => {
    if (!isMediaActive) return;
    const el = gridContainerRef.current;
    if (el && albumSessionState.scrollTop > 0 && Math.abs(el.scrollTop - albumSessionState.scrollTop) > 4) {
      el.scrollTop = albumSessionState.scrollTop;
      setScrollTop(albumSessionState.scrollTop);
    }
  }, [isMediaActive]);

  // تنظيف عناصر الفيديو عند إغلاق المكون بالكامل دون مسح كاش مصغرات الصور
  useEffect(() => {
    return () => {
      purgeMediaMemoryCache(null);
    };
  }, []);

  // إعادة ضبط موضع التمرير للأعلى فقط عند قيام المستخدم بتغيير التصنيف أو الفلتر أو الترتيب
  useEffect(() => {
    if (!filterMountedRef.current) {
      filterMountedRef.current = true;
      return;
    }
    albumSessionState.scrollTop = 0;
    setScrollTop(0);
    if (gridContainerRef.current) {
      gridContainerRef.current.scrollTop = 0;
    }
  }, [typeFilter, folderFilter, sortBy]);

  const counts = useMemo(() => {
    let images = 0;
    let videos = 0;
    let favs = 0;
    for (let i = 0; i < mediaItems.length; i++) {
      const m = mediaItems[i];
      if (!m) continue;
      if (m.mediaType === 'video') videos++;
      else images++;
      if (m.favorite) favs++;
    }
    return {
      total: mediaItems.length,
      images,
      videos,
      favs,
    };
  }, [mediaItems]);

  const folders = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < mediaItems.length; i++) {
      const folder = mediaItems[i]?.folder;
      if (folder) set.add(folder);
    }
    return Array.from(set);
  }, [mediaItems]);

  const visibleDiskFolders = useMemo(
    () => getVisibleDiskFoldersForAlbumBar(folders, effectiveAlbumConfig),
    [folders, effectiveAlbumConfig]
  );

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const hasSmartCollections = useMemo(() => {
    let memories = false;
    let picks = false;
    for (let i = 0; i < mediaItems.length; i++) {
      const va = mediaItems[i]?.virtualAlbums;
      if (!va || va.length === 0) continue;
      if (!memories && va.includes('الذكريات')) memories = true;
      if (!picks && va.includes('مختارات')) picks = true;
      if (memories && picks) break;
    }
    return { memories, picks };
  }, [mediaItems]);

  const filteredItems = useMemo(() => {
    if (!isMediaActive) {
      return selectLatestMediaItems(mediaItems, HOME_MINI_PREVIEW_LIMIT, typeFilter, folderFilter);
    }
    return filterAndSortAlbumMedia(mediaItems, {
      typeFilter,
      folderFilter,
      searchQuery,
      sortBy,
      hiddenFromAllFolders: effectiveAlbumConfig.hiddenFromAllFolders,
      customAlbums: effectiveAlbumConfig.customAlbums,
    });
  }, [
    mediaItems,
    typeFilter,
    folderFilter,
    searchQuery,
    sortBy,
    isMediaActive,
    effectiveAlbumConfig.hiddenFromAllFolders,
    effectiveAlbumConfig.customAlbums,
  ]);

  const { visibleItems } = useMemo(
    () =>
      sliceMediaBatch(
        filteredItems,
        DEFAULT_MEDIA_BATCH_SIZE,
        false,
        HOME_MINI_PREVIEW_LIMIT
      ),
    [filteredItems]
  );

  const lightboxPool = isMediaActive ? filteredItems : visibleItems;
  const imageLightboxPool = useMemo(
    () => lightboxPool.filter((m) => m.mediaType === 'image'),
    [lightboxPool]
  );
  const videoLightboxPool = useMemo(
    () => lightboxPool.filter((m) => m.mediaType === 'video'),
    [lightboxPool]
  );

  // مؤقت عرض الشرائح التلقائي
  useEffect(() => {
    if (!isSlideshowPlaying) return;
    const imagePool = lightboxPool.filter((i) => i.mediaType === 'image');
    if (imagePool.length === 0) {
      setIsSlideshowPlaying(false);
      return;
    }
    if (!activeLightboxItem || activeLightboxItem.mediaType !== 'image') {
      setActiveLightboxItem(imagePool[0]);
    }
    const timer = window.setInterval(() => {
      setActiveLightboxItem((curr) => {
        if (!curr) return imagePool[0];
        const idx = imagePool.findIndex((x) => x.id === curr.id);
        return imagePool[(idx + 1) % imagePool.length];
      });
    }, 3500);
    return () => window.clearInterval(timer);
  }, [isSlideshowPlaying, lightboxPool, activeLightboxItem]);

  const handleStepLightbox = (dir: 'next' | 'prev') => {
    if (!activeLightboxItem || lightboxPool.length === 0) return;
    if (activeLightboxItem.mediaType === 'image') {
      const nextImg = resolveLightboxImageStep(lightboxPool, activeLightboxItem.id, dir);
      if (nextImg) setActiveLightboxItem(nextImg);
      return;
    }
    const idx = lightboxPool.findIndex((i) => i.id === activeLightboxItem.id);
    if (idx === -1) return;
    const nextIdx =
      dir === 'next'
        ? (idx + 1) % lightboxPool.length
        : (idx - 1 + lightboxPool.length) % lightboxPool.length;
    setActiveLightboxItem(lightboxPool[nextIdx]);
  };

  useEffect(() => {
    const isOpen = Boolean(activeLightboxItem);
    onLightboxFullscreenChange?.(isOpen);
    return () => {
      if (isOpen) onLightboxFullscreenChange?.(false);
    };
  }, [activeLightboxItem, onLightboxFullscreenChange]);

  const handleGridScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    if (!isMediaActive) return;
    const nextTop = e.currentTarget.scrollTop;
    albumSessionState.scrollTop = nextTop;
    if (scrollRafRef.current === null) {
      scrollRafRef.current = window.requestAnimationFrame(() => {
        scrollRafRef.current = null;
        if (nextTop === 0 || Math.abs(nextTop - lastCommittedScrollTopRef.current) >= 16) {
          lastCommittedScrollTopRef.current = nextTop;
          setScrollTop(nextTop);
        }
      });
    }
  }, [isMediaActive]);

  const handleLinkFolder = async () => {
    if (isPyWebview() && window.pywebview?.api.scan_media_folder) {
      const res = await window.pywebview.api.scan_media_folder();
      if (res?.folderName && onRescanWatched) {
        await onRescanWatched();
        return;
      }
      if (res?.items?.length) {
        const existingPaths = new Set(mediaItems.map((m) => m.originalPath).filter(Boolean));
        const fresh = res.items.filter((it) => !it.originalPath || !existingPaths.has(it.originalPath));
        if (fresh.length > 0) onChangeMedia([...fresh, ...mediaItems]);
      }
      return;
    }
    const files = await pickFilesFromBrowser(BROWSER_MEDIA_ACCEPT, true, true);
    if (files.length > 0) {
      const items = convertFilesToMediaItems(files, 'مجلد مرتبط');
      onChangeMedia([...items, ...mediaItems]);
    }
  };

  const handlePickFiles = async () => {
    if (isPyWebview() && window.pywebview?.api.pick_media_files) {
      const items = await window.pywebview.api.pick_media_files();
      if (items?.length) {
        onChangeMedia([...items, ...mediaItems]);
      }
      return;
    }
    const files = await pickFilesFromBrowser(BROWSER_MEDIA_ACCEPT, true, false);
    if (files.length > 0) {
      const items = convertFilesToMediaItems(files, 'ملفات مفرقة');
      onChangeMedia([...items, ...mediaItems]);
    }
  };

  const toggleFavorite = useCallback((id: string) => {
    const updated = mediaItemsRef.current.map((m) =>
      m.id === id ? { ...m, favorite: !m.favorite } : m
    );
    onChangeMedia(updated);
    setActiveLightboxItem((prev) =>
      prev && prev.id === id ? { ...prev, favorite: !prev.favorite } : prev
    );
  }, [onChangeMedia]);

  const handleToggleFavoriteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const set = new Set(selectedIds);
    const allFav = mediaItemsRef.current
      .filter((m) => set.has(m.id))
      .every((m) => Boolean(m.favorite));
    onChangeMedia(
      mediaItemsRef.current.map((m) => (set.has(m.id) ? { ...m, favorite: !allFav } : m))
    );
    onShowToast?.(allFav ? 'تمت إزالة التفضيل من العناصر المحددة' : 'تمت إضافة العناصر المحددة للمفضلة', 2200);
  }, [selectedIds, onChangeMedia, onShowToast]);

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    const selectedSet = new Set(selectedIds);
    const targets = mediaItemsRef.current.filter((m) => selectedSet.has(m.id));
    if (targets.some((m) => m.mediaType === 'video')) {
      stopAllCinemaVideos();
      await notifyServerStopMediaStreams();
    }
    const deletedIds = new Set<string>();
    let failedCount = 0;
    for (const item of targets) {
      if (item.originalPath && hasRealFilesystemPath(item.originalPath)) {
        const res = await moveMediaFileToRecycleBin(item.originalPath);
        if (!res.success) {
          failedCount += 1;
          continue;
        }
      }
      deletedIds.add(item.id);
    }
    if (deletedIds.size > 0) {
      onChangeMedia(mediaItemsRef.current.filter((m) => !deletedIds.has(m.id)));
      onShowToast?.(
        failedCount > 0
          ? `تم نقل ${deletedIds.size} عنصر إلى سلة المهملات وتعذر نقل ${failedCount}`
          : deletedIds.size === 1
            ? 'تم نقل الملف إلى سلة المهملات'
            : `تم نقل ${deletedIds.size} عناصر إلى سلة المهملات`,
        3000
      );
    } else if (failedCount > 0) {
      onShowToast?.('تعذر نقل العناصر المحددة إلى سلة المهملات', 3200);
    }
    setSelectedIds([]);
    setSelectMode(false);
  };

  const handleTrashAlbumItem = useCallback(
    async (target: MediaItem) => {
      if (target.mediaType === 'video') {
        stopAllCinemaVideos();
        await notifyServerStopMediaStreams();
      }
      if (target.originalPath && hasRealFilesystemPath(target.originalPath)) {
        const res = await moveMediaFileToRecycleBin(target.originalPath);
        if (!res.success) {
          onShowToast?.(res.message || 'تعذر نقل الملف إلى سلة المهملات', 3500);
          return;
        }
      }
      const currentPool = lightboxPool.filter((m) => m.mediaType === target.mediaType);
      const nextItem = resolvePostDeleteViewerItem(currentPool, target.id);
      onChangeMedia(mediaItemsRef.current.filter((m) => m.id !== target.id));
      setActiveLightboxItem((prev) => (prev?.id === target.id ? nextItem : prev));
      if (!nextItem) {
        setIsSlideshowPlaying(false);
      }
      onShowToast?.('تم نقل الملف إلى سلة المهملات', 2800);
    },
    [lightboxPool, onChangeMedia, onShowToast]
  );

  // Seed aspect ratios immediately from persisted/server-scanned item dimensions to prevent reflow jumping
  const effectiveAspectRatios = useMemo(() => {
    const pool = isMediaActive ? filteredItems : visibleItems;
    const merged: Record<string, number> = {};
    for (let i = 0; i < pool.length; i++) {
      const it = pool[i];
      if (!it) continue;
      if (it.aspectRatio && Number.isFinite(it.aspectRatio) && it.aspectRatio > 0) {
        merged[it.id] = it.aspectRatio;
      } else if (it.width && it.height && it.width > 0 && it.height > 0) {
        merged[it.id] = it.width / it.height;
      }
    }
    for (const k of Object.keys(aspectRatios)) {
      merged[k] = aspectRatios[k];
    }
    return merged;
  }, [isMediaActive, filteredItems, visibleItems, aspectRatios]);

  const targetRowHeight =
    gridDensity === 'large' ? 285 : gridDensity === 'compact' ? 155 : 215;

  const justifiedRows = useMemo(
    () =>
      isMediaActive
        ? []
        : computeJustifiedGalleryRows(
            visibleItems,
            effectiveAspectRatios,
            Math.max(260, containerWidth - 22),
            targetRowHeight,
            10
          ),
    [isMediaActive, visibleItems, effectiveAspectRatios, containerWidth, targetRowHeight]
  );

  const timelineLayout = useMemo(() => {
    if (!isMediaActive) {
      return { sections: [], totalHeight: 0 };
    }
    return computeGalleryTimelineLayout(
      filteredItems,
      effectiveAspectRatios,
      Math.max(260, containerWidth - 26),
      {
        targetRowHeight,
        gap: 6,
        headerHeight: sortBy !== 'name' ? 32 : 0,
        sectionGap: 10,
        groupByYear: sortBy !== 'name',
        sortDirection: sortBy === 'oldest' ? 'asc' : 'desc',
      }
    );
  }, [isMediaActive, filteredItems, effectiveAspectRatios, containerWidth, targetRowHeight, sortBy]);

  const { start: virtualRangeStart, end: virtualRangeEnd } = useMemo(
    () => computeVirtualOverscanWindow(scrollTop, viewportHeight, 750),
    [scrollTop, viewportHeight]
  );

  const visibleSections = useMemo(() => {
    if (!isMediaActive) return [];
    return timelineLayout.sections
      .filter((sec) => sec.top + sec.height >= virtualRangeStart && sec.top <= virtualRangeEnd)
      .map((sec) => ({
        ...sec,
        visibleRows: sec.rows.filter(
          (row) => row.top + row.height >= virtualRangeStart && row.top <= virtualRangeEnd
        ),
      }));
  }, [isMediaActive, timelineLayout.sections, virtualRangeStart, virtualRangeEnd]);

  const activeYearLabel = useMemo(
    () =>
      isMediaActive && sortBy !== 'name'
        ? findActiveGalleryYear(timelineLayout.sections, scrollTop, 72)
        : null,
    [isMediaActive, sortBy, timelineLayout.sections, scrollTop]
  );

  const activePeriodLabel = useMemo(() => {
    if (!isMediaActive || timelineLayout.sections.length === 0) return '';
    if (sortBy === 'name') return 'مرتب أبجدياً';
    const probeY = Math.max(0, scrollTop) + 48;
    for (const sec of visibleSections) {
      for (const row of sec.visibleRows) {
        if (row.top + row.height >= probeY && row.items[0]?.item) {
          return formatArabicGalleryMonthYear(row.items[0].item);
        }
      }
      if (sec.top + sec.height >= probeY && sec.rows[0]?.items[0]?.item) {
        return formatArabicGalleryMonthYear(sec.rows[0].items[0].item);
      }
    }
    const firstItem = timelineLayout.sections[0]?.rows[0]?.items[0]?.item;
    return firstItem ? formatArabicGalleryMonthYear(firstItem) : activeYearLabel || '';
  }, [isMediaActive, sortBy, visibleSections, timelineLayout.sections, scrollTop, activeYearLabel]);

  const showTimelineRail =
    isMediaActive && sortBy !== 'name' && timelineLayout.sections.length > 1;

  useEffect(() => {
    const el = gridContainerRef.current;
    if (!el) return;
    const updateMetrics = () => {
      const nextW = Math.floor(el.clientWidth);
      const nextH = Math.floor(el.clientHeight);
      if (nextW > 120) {
        setContainerWidth((prev) => (Math.abs(prev - nextW) >= 4 ? nextW : prev));
      }
      if (nextH > 120) {
        setViewportHeight((prev) => (Math.abs(prev - nextH) >= 8 ? nextH : prev));
      }
      const nextRailH = Math.floor(scrubberTrackRef.current?.clientHeight || 0);
      if (nextRailH > 80) {
        setRailHeight((prev) => (Math.abs(prev - nextRailH) >= 6 ? nextRailH : prev));
      }
    };
    updateMetrics();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateMetrics);
    ro.observe(el);
    if (scrubberTrackRef.current) {
      ro.observe(scrubberTrackRef.current);
    }
    return () => {
      ro.disconnect();
      if (ratioRafRef.current !== null) {
        window.cancelAnimationFrame(ratioRafRef.current);
        ratioRafRef.current = null;
      }
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, [isMediaActive, sortBy, showTimelineRail]);

  const proportionalMarkers = useMemo(
    () =>
      showTimelineRail
        ? computeProportionalYearMarkers(
            timelineLayout.sections,
            timelineLayout.totalHeight,
            railHeight,
            activeYearLabel,
            18
          )
        : [],
    [showTimelineRail, timelineLayout.sections, timelineLayout.totalHeight, railHeight, activeYearLabel]
  );

  const maxScrollableHeight = Math.max(0, timelineLayout.totalHeight - viewportHeight + 24);
  const scrollThumbRatio =
    maxScrollableHeight > 0 ? Math.max(0, Math.min(1, scrollTop / maxScrollableHeight)) : 0;

  const scrollToY = useCallback((targetY: number, behavior: ScrollBehavior = 'auto') => {
    const el = gridContainerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const clamped = Math.max(0, Math.min(maxScroll, Math.round(targetY)));
    el.scrollTo({ top: clamped, behavior });
    setScrollTop(clamped);
  }, []);

  const scrollToYear = useCallback(
    (year: string) => {
      const sec = timelineLayout.sections.find((s) => s.year === year);
      if (!sec) return;
      scrollToY(sec.top, 'auto');
    },
    [timelineLayout.sections, scrollToY]
  );

  const scrollToBottomEnd = useCallback(() => {
    const el = gridContainerRef.current;
    if (!el) return;
    const maxTarget = Math.max(0, timelineLayout.totalHeight - el.clientHeight + 24);
    scrollToY(maxTarget, 'auto');
  }, [timelineLayout.totalHeight, scrollToY]);

  const describeScrollTargetAtY = useCallback(
    (yPos: number) => {
      const secs = timelineLayout.sections;
      const year = findActiveGalleryYear(secs, yPos, 72) || secs[0]?.year || '';
      const sec = secs.find((s) => s.year === year) || secs[0];
      if (!sec) return { label: year, count: 0 };
      let label = sec.year;
      for (const row of sec.rows) {
        if (row.top + row.height >= yPos) {
          if (row.items[0]?.item) {
            label = formatArabicGalleryMonthYear(row.items[0].item);
          }
          break;
        }
      }
      return { label, count: sec.count };
    },
    [timelineLayout.sections]
  );

  const scrubToClientY = useCallback(
    (clientY: number) => {
      const track = scrubberTrackRef.current;
      const el = gridContainerRef.current;
      const secs = timelineLayout.sections;
      if (!track || !el || secs.length === 0) return;
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
      const clampedTopPx = Math.round(ratio * rect.height);
      const maxScroll = Math.max(0, timelineLayout.totalHeight - el.clientHeight + 24);
      const targetY = ratio >= 0.985 ? maxScroll : Math.round(ratio * maxScroll);
      const info = describeScrollTargetAtY(targetY);
      setScrubPreview({ label: info.label, count: info.count, topPx: clampedTopPx });
      scrollToY(targetY, 'auto');
    },
    [timelineLayout.sections, timelineLayout.totalHeight, describeScrollTargetAtY, scrollToY]
  );

  const renderedItemsForProbe = useMemo(() => {
    if (!isMediaActive) return visibleItems;
    const out: MediaItem[] = [];
    for (const sec of visibleSections) {
      for (const row of sec.visibleRows) {
        for (const tile of row.items) {
          out.push(tile.item);
        }
      }
    }
    return out;
  }, [isMediaActive, visibleItems, visibleSections]);

  // Batch-probe missing real dimensions (images & videos) for currently mounted viewport items
  useEffect(() => {
    if (isScrubbingRail) return;
    const currentRatios = aspectRatiosRef.current;
    const missing: { id: string; path: string }[] = [];
    for (let i = 0; i < renderedItemsForProbe.length; i++) {
      const it = renderedItemsForProbe[i];
      if (!it) continue;
      if (it.aspectRatio && it.aspectRatio > 0) continue;
      if (it.width && it.height && it.width > 0 && it.height > 0) continue;
      if (currentRatios[it.id]) continue;
      if (probedDimsIdsRef.current.has(it.id)) continue;
      const localPath = extractLocalPathFromMediaUrl(it.dataUrl, it.originalPath);
      if (localPath && hasRealFilesystemPath(localPath)) {
        missing.push({ id: it.id, path: localPath });
      }
    }
    if (missing.length === 0) return;
    const batch = missing.slice(0, 60);
    batch.forEach((m) => probedDimsIdsRef.current.add(m.id));

    let cancelled = false;
    fetch('/api/media-dims', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paths: batch.map((b) => b.path) }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.dims) return;
        const dimsMap: Record<string, { width: number; height: number; aspectRatio: number }> =
          data.dims;
        const nextRatios: Record<string, number> = {};
        for (const entry of batch) {
          const d = dimsMap[entry.path];
          if (d && d.width > 0 && d.height > 0) {
            const ratio = d.aspectRatio || d.width / d.height;
            nextRatios[entry.id] = ratio;
            pendingDimsMapRef.current.set(entry.id, {
              width: d.width,
              height: d.height,
              aspectRatio: ratio,
            });
          }
        }
        if (Object.keys(nextRatios).length > 0) {
          setAspectRatios((prev) => ({ ...prev, ...nextRatios }));
          if (dimsPersistTimerRef.current !== null) {
            window.clearTimeout(dimsPersistTimerRef.current);
          }
          dimsPersistTimerRef.current = window.setTimeout(() => {
            dimsPersistTimerRef.current = null;
            const buffered = pendingDimsMapRef.current;
            if (buffered.size === 0) return;
            const snapshot = new Map(buffered);
            buffered.clear();
            const currentList = mediaItemsRef.current;
            let anyUpdated = false;
            const updatedList = currentList.map((m) => {
              const found = snapshot.get(m.id);
              if (!found || (m.aspectRatio && Math.abs(m.aspectRatio - found.aspectRatio) < 0.01)) {
                return m;
              }
              anyUpdated = true;
              return {
                ...m,
                width: found.width,
                height: found.height,
                aspectRatio: found.aspectRatio,
              };
            });
            if (anyUpdated) {
              onChangeMedia(updatedList);
            }
          }, 1400);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [renderedItemsForProbe, isScrubbingRail, onChangeMedia]);

  useEffect(() => {
    return () => {
      if (dimsPersistTimerRef.current !== null) {
        window.clearTimeout(dimsPersistTimerRef.current);
        dimsPersistTimerRef.current = null;
      }
    };
  }, []);

  const thumbTargetWidth = gridDensity === 'large' ? 560 : 420;

  const renderGalleryRow = (
    row: { height: number; items: Array<{ item: MediaItem; width: number; height: number }> },
    rowKey: string,
    rowStyle: React.CSSProperties,
    isImmediateViewport = true
  ) => (
    <div
      key={rowKey}
      className="flex items-stretch"
      style={{ gap: isMediaActive ? '6px' : '8px', contain: 'layout style', ...rowStyle }}
    >
      {row.items.map(({ item, width, height }) => {
        const isChecked = selectedIdSet.has(item.id);
        const videoThumbSrc =
          item.mediaType === 'video'
            ? item.thumbnailUrl || buildAlbumVideoThumbUrl(item.dataUrl, item.originalPath, 420)
            : '';
        const fileExtLabel = (
          getLowerExtension(item.originalPath || item.title || item.dataUrl) || ''
        )
          .replace('.', '')
          .toUpperCase();
        const videoThumbFailed = !videoThumbSrc || failedVideoPreviewIds.has(item.id);
        const gridImageThumbUrl =
          item.mediaType === 'image' && !forcedConvertIds.has(item.id) && !convertedBlobUrls[item.id]
            ? buildAlbumImageThumbUrl(item.dataUrl, item.originalPath, thumbTargetWidth)
            : '';
        const resolvedImgSrc = gridImageThumbUrl || resolveItemImageSrc(item);
        const imageFailed = failedImageIds.has(item.id);

        return (
          <div
            key={item.id}
            data-testid="album-gallery-tile"
            onClick={() => {
              if (selectMode) {
                setSelectedIds((prev) =>
                  prev.includes(item.id) ? prev.filter((i) => i !== item.id) : [...prev, item.id]
                );
              } else if (shouldAlbumItemOpenFullscreenModal(item.mediaType, Boolean(onOpenFullscreenPlayer))) {
                onOpenFullscreenPlayer?.(item.title, item.dataUrl, item.originalPath, item.id);
              } else {
                setActiveLightboxItem(item);
              }
            }}
            style={{ width: `${width}px`, height: `${height}px` }}
            className={`group relative shrink-0 overflow-hidden border transition-all duration-200 cursor-pointer bg-[#111216] ${
              isMediaActive ? 'rounded-md' : 'rounded-xl'
            } ${
              isChecked
                ? 'border-white ring-2 ring-white/50 scale-[0.985]'
                : 'border-white/[0.06] hover:border-white/30'
            }`}
          >
            {isScrubbingRail ? (
              <div className="w-full h-full bg-zinc-900/90 flex items-center justify-center text-zinc-600">
                {item.mediaType === 'video' ? (
                  <Film className="w-5 h-5 opacity-60" />
                ) : (
                  <ImageIcon className="w-5 h-5 opacity-40" />
                )}
              </div>
            ) : item.mediaType === 'video' ? (
              <div className="w-full h-full bg-zinc-950 flex items-center justify-center relative pointer-events-none">
                {!videoThumbFailed ? (
                  <img
                    src={videoThumbSrc}
                    alt={item.title}
                    loading={isImmediateViewport ? 'eager' : 'lazy'}
                    decoding="async"
                    fetchPriority={isImmediateViewport ? 'high' : 'low'}
                    onLoad={(e) => {
                      const nw = e.currentTarget.naturalWidth;
                      const nh = e.currentTarget.naturalHeight;
                      if (nw > 0 && nh > 0) {
                        const natRatio = nw / nh;
                        const expected = effectiveAspectRatios[item.id] ?? item.aspectRatio;
                        if (!expected || Math.abs(natRatio - expected) > 0.025) {
                          recordAspectRatio(item.id, nw, nh);
                        }
                      }
                    }}
                    onError={() => {
                      setFailedVideoPreviewIds((prev) => {
                        const next = new Set(prev);
                        next.add(item.id);
                        return next;
                      });
                    }}
                    className="w-full h-full object-cover block group-hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-zinc-900 via-[#121318] to-zinc-950 flex flex-col items-center justify-center pb-4 text-zinc-400">
                    <Film className="w-5 h-5 opacity-80" />
                    {fileExtLabel && (
                      <span className="mt-1 text-[10px] font-mono font-bold tracking-wider text-zinc-400">
                        {fileExtLabel}
                      </span>
                    )}
                  </div>
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/10 transition-colors pointer-events-none">
                  <div className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/25 text-white flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-white group-hover:text-zinc-950 transition-all duration-200">
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  </div>
                </div>
                {fileExtLabel && !videoThumbFailed && (
                  <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-sm text-[9px] font-mono font-semibold text-white/85 tracking-wide">
                    {fileExtLabel}
                  </span>
                )}
              </div>
            ) : imageFailed ? (
              <div className="w-full h-full bg-zinc-950 flex flex-col items-center justify-center gap-1.5 p-4 text-center text-zinc-500 pointer-events-none">
                <ImageIcon className="w-6 h-6" />
                {fileExtLabel && (
                  <span className="text-[10px] font-mono font-bold text-zinc-400">
                    {fileExtLabel}
                  </span>
                )}
              </div>
            ) : (
              <img
                src={resolvedImgSrc}
                alt={item.title}
                loading={isImmediateViewport ? 'eager' : 'lazy'}
                decoding="async"
                fetchPriority={isImmediateViewport ? 'high' : 'low'}
                referrerPolicy="no-referrer"
                onLoad={(e) => {
                  const nw = e.currentTarget.naturalWidth;
                  const nh = e.currentTarget.naturalHeight;
                  if (nw > 0 && nh > 0) {
                    const natRatio = nw / nh;
                    const expected = effectiveAspectRatios[item.id] ?? item.aspectRatio;
                    if (!expected || Math.abs(natRatio - expected) > 0.025) {
                      recordAspectRatio(item.id, nw, nh);
                    }
                  }
                }}
                onError={() => handleImageLoadError(item)}
                className="w-full h-full object-cover block group-hover:scale-[1.03] transition-transform duration-300 ease-out pointer-events-none"
              />
            )}

            {selectMode ? (
              <div
                className={`absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center border transition-all ${
                  isChecked
                    ? 'bg-white border-white text-zinc-950 shadow'
                    : 'bg-black/45 border-white/50 text-transparent'
                }`}
              >
                <Check className="w-3 h-3 stroke-[3]" />
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(item.id);
                }}
                aria-label={`تفضيل ${item.title}`}
                className={`absolute top-2 right-2 p-1.5 rounded-full backdrop-blur-sm transition-all ${
                  item.favorite
                    ? 'bg-amber-400 text-zinc-950 opacity-100 shadow-sm'
                    : 'bg-black/40 text-white/80 hover:text-white opacity-0 group-hover:opacity-100'
                }`}
              >
                <Star className="w-3 h-3 fill-current" />
              </button>
            )}

            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-2.5 pb-2 pt-5 text-right opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
              <div className="text-[11px] font-semibold text-white truncate" dir="auto">
                {item.title}
              </div>
              <div className="flex items-center justify-between text-[10px] text-white/70 mt-0.5">
                <span className="truncate max-w-[55%]">{item.folder}</span>
                <span className="font-mono tabular-nums">{item.dateTaken}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  const showFolderStrip =
    isMediaActive &&
    counts.total > 0 &&
    (visibleDiskFolders.length > 0 ||
      effectiveAlbumConfig.customAlbums.length > 0 ||
      hasSmartCollections.memories ||
      hasSmartCollections.picks ||
      folderFilter !== 'ALL');

  const renderAddMenu = () => (
    <div className="relative" ref={addMenuRef}>
      <button
        type="button"
        onClick={() => setAddMenuOpen((v) => !v)}
        aria-label="إضافة إلى الألبوم"
        aria-expanded={addMenuOpen}
        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
          addMenuOpen
            ? 'bg-white text-zinc-950 border-white'
            : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.1] text-zinc-100'
        }`}
      >
        <Plus className="w-3.5 h-3.5" />
        <span>إضافة</span>
      </button>
      {addMenuOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-52 rounded-xl bg-[#121318]/95 backdrop-blur-2xl border border-white/[0.12] shadow-2xl p-1.5 z-50 text-xs space-y-0.5">
          <button
            type="button"
            onClick={() => {
              setAddMenuOpen(false);
              handleLinkFolder();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-white font-semibold text-right transition-colors"
          >
            <FolderPlus className="w-3.5 h-3.5 shrink-0 text-zinc-300" />
            <span>ربط مجلد صور</span>
          </button>
          {onRescanWatched && (
            <button
              type="button"
              disabled={isRescanning}
              onClick={() => {
                setAddMenuOpen(false);
                void handleRescanClick();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] disabled:opacity-60 text-zinc-200 font-medium text-right transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 text-zinc-400 ${isRescanning ? 'animate-spin' : ''}`} />
              <span>{isRescanning ? 'جاري المزامنة...' : 'مزامنة الموجود الآن'}</span>
            </button>
          )}
          {onOpenFolderManager && (
            <button
              type="button"
              onClick={() => {
                setAddMenuOpen(false);
                onOpenFolderManager();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-zinc-200 font-medium text-right transition-colors"
            >
              <FolderCog className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
              <span>إدارة المجلدات المرتبطة</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setAddMenuOpen(false);
              handlePickFiles();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-zinc-200 text-right transition-colors"
          >
            <Upload className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
            <span>استيراد ملفات مفرقة</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAddMenuOpen(false);
              setIsAddingFolder((v) => !v);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-zinc-200 text-right transition-colors"
          >
            <Folder className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
            <span>تصنيف ألبوم جديد</span>
          </button>
          {counts.total > 0 && (
            <button
              type="button"
              onClick={() => {
                setAddMenuOpen(false);
                handlePurgeMemoryCache(false);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-200 text-right border-t border-white/[0.08] mt-1 pt-2 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>تحديث الذاكرة المؤقتة</span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className={`flex flex-col h-full text-zinc-100 select-none relative ${isMaximized ? 'bg-[#090a0d]' : ''}`}>
      {/* Pure Minimal Top Bar (ZERO extra buttons — ONLY Title + Home Exit Button) */}
      {isMaximized ? (
        <>
          <header
            data-testid="album-top-bar"
            className="h-12 flex items-center justify-between gap-3 px-5 border-b border-white/[0.07] bg-[#0c0d11]/95 backdrop-blur-2xl shrink-0 z-30"
          >
            <div className="flex items-baseline gap-2.5 min-w-0">
              <h1 className="text-[14.5px] font-bold text-white tracking-tight whitespace-nowrap">
                الألبوم
              </h1>
              <span className="text-[11px] font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                {filteredItems.length !== counts.total
                  ? `${filteredItems.length.toLocaleString('en-US')} / ${counts.total.toLocaleString('en-US')}`
                  : counts.total.toLocaleString('en-US')}
              </span>
            </div>

            {onToggleMaximize && <WindowExitButton onExit={onToggleMaximize} />}
          </header>

          {/* Workspace Control Toolbar (Below Top Bar) */}
          <div
            data-testid="album-workspace-toolbar"
            className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2 border-b border-white/[0.07] bg-[#0b0c10] shrink-0 z-20"
          >
            {/* Right: Search + Segmented Type Filter */}
            <div className="flex items-center gap-2.5 flex-wrap min-w-0">
              {counts.total > 0 && (
                <>
                  <div className="relative w-44 sm:w-56 shrink-0">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="بحث بالاسم أو المجلد..."
                      aria-label="بحث في الألبوم"
                      data-testid="album-search-input"
                      className="w-full h-8 bg-white/[0.04] hover:bg-white/[0.07] focus:bg-white/[0.09] border border-white/[0.08] focus:border-white/25 rounded-lg pr-8 pl-7 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="مسح البحث"
                        className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-0.5 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <nav
                    aria-label="تصفية نوع الوسائط"
                    className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.07] shrink-0"
                  >
                    {(
                      [
                        { id: 'all', label: 'الكل', count: counts.total },
                        { id: 'image', label: 'صور', count: counts.images },
                        { id: 'video', label: 'فيديو', count: counts.videos },
                        { id: 'fav', label: 'المفضلة', count: counts.favs },
                      ] as const
                    ).map((tab) => {
                      const active = typeFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTypeFilter(tab.id)}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-white text-zinc-950 font-bold'
                              : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                          }`}
                        >
                          {tab.id === 'fav' && (
                            <Star
                              className={`w-3 h-3 ${
                                active ? 'fill-amber-500 text-amber-500' : 'text-amber-400/80'
                              }`}
                            />
                          )}
                          <span>{tab.label}</span>
                          <span
                            className={`text-[10px] font-mono tabular-nums ${
                              active ? 'text-zinc-600' : 'text-zinc-500'
                            }`}
                          >
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </nav>
                </>
              )}
            </div>

            {/* Left: Density, Sort, Select, Slideshow, Album Settings, Add */}
            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
              {counts.total > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setGridDensity((d) =>
                        d === 'medium' ? 'large' : d === 'large' ? 'compact' : 'medium'
                      )
                    }
                    aria-label="تغيير حجم شبكة العرض"
                    className="h-8 flex items-center gap-1 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="hidden xl:inline">
                      {gridDensity === 'large' ? 'كبير' : gridDensity === 'compact' ? 'مدمج' : 'متوسط'}
                    </span>
                  </button>

                  <div className="h-8 flex items-center gap-1 bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] rounded-lg px-2 transition-colors">
                    <ArrowUpDown className="w-3 h-3 text-zinc-400 shrink-0" />
                    <select
                      aria-label="ترتيب الوسائط"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name')}
                      className="bg-transparent text-zinc-200 focus:outline-none text-[11px] font-medium cursor-pointer"
                    >
                      <option value="newest" className="bg-zinc-900 text-zinc-100">
                        الأحدث
                      </option>
                      <option value="oldest" className="bg-zinc-900 text-zinc-100">
                        الأقدم
                      </option>
                      <option value="name" className="bg-zinc-900 text-zinc-100">
                        الاسم
                      </option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectMode((v) => !v);
                      setSelectedIds([]);
                      setAssignAlbumPopoverOpen(false);
                    }}
                    aria-label="وضع التحديد المتعدد"
                    data-testid="album-select-mode-btn"
                    className={`h-8 flex items-center gap-1 px-2.5 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      selectMode
                        ? 'bg-white text-zinc-950 border-white font-bold'
                        : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.08] text-zinc-200'
                    }`}
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>تحديد</span>
                  </button>

                  {counts.images > 1 && (
                    <button
                      type="button"
                      onClick={() => setIsSlideshowPlaying((v) => !v)}
                      aria-label={isSlideshowPlaying ? 'إيقاف عرض الشرائح' : 'بدء عرض الشرائح'}
                      className={`h-8 flex items-center gap-1 px-2.5 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isSlideshowPlaying
                          ? 'bg-white text-zinc-950 border-white font-bold'
                          : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.08] text-zinc-200'
                      }`}
                    >
                      {isSlideshowPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current" />
                      )}
                      <span className="hidden xl:inline">{isSlideshowPlaying ? 'إيقاف' : 'عرض'}</span>
                    </button>
                  )}
                </>
              )}

              {onOpenAlbumSettings && (
                <button
                  type="button"
                  data-testid="album-open-settings-btn"
                  onClick={onOpenAlbumSettings}
                  aria-label="إعدادات الألبوم والمجلدات"
                  className="h-8 flex items-center gap-1.5 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
                  <span className="hidden xl:inline">إعدادات الألبوم</span>
                </button>
              )}

              {renderAddMenu()}
            </div>
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between gap-1.5 px-3 py-2 border-b border-white/[0.08] bg-white/[0.02]">
          <div className="flex items-center gap-2 text-xs font-bold min-w-0">
            <ImageIcon className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
            <span className="text-white font-bold tracking-wide whitespace-nowrap truncate">الألبوم</span>
            <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
              {counts.total}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0 relative">
            {counts.images > 0 && (
              <button
                type="button"
                onClick={() => setIsSlideshowPlaying(!isSlideshowPlaying)}
                aria-label="عرض شرائح تلقائي"
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap ${
                  isSlideshowPlaying
                    ? 'bg-white text-zinc-950 border-white'
                    : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.1] text-zinc-200'
                }`}
              >
                {isSlideshowPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
              </button>
            )}
            {renderAddMenu()}
            {onToggleMaximize && (
              <button
                type="button"
                onClick={onToggleMaximize}
                aria-label="تكبير نافذة الألبوم"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {isAddingFolder && (
        <div className="flex items-center gap-2 px-4 py-2 bg-[#111216] border-b border-white/[0.08] text-xs">
          <input
            type="text"
            autoFocus
            data-testid="album-inline-create-virtual-input"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newFolderName.trim()) {
                const { config: nextCfg, created } = createCustomVirtualAlbum(
                  effectiveAlbumConfig,
                  newFolderName.trim()
                );
                if (created && onChangeAlbumConfig) {
                  onChangeAlbumConfig(nextCfg);
                  setFolderFilter(`${VIRTUAL_ALBUM_FILTER_PREFIX}${created.id}`);
                  onShowToast?.(`تم إنشاء الألبوم المخصص «${created.name}» بدون تكرار للملفات`);
                }
                setNewFolderName('');
                setIsAddingFolder(false);
              } else if (e.key === 'Escape') {
                setNewFolderName('');
                setIsAddingFolder(false);
              }
            }}
            placeholder="اسم الألبوم المخصص الجديد (بدون تكرار الملفات)..."
            className="flex-1 h-8 bg-white/[0.05] border border-white/[0.12] rounded-lg px-3 text-xs text-white focus:outline-none focus:border-white/30"
          />
          <button
            type="button"
            data-testid="album-inline-create-virtual-save"
            onClick={() => {
              if (newFolderName.trim()) {
                const { config: nextCfg, created } = createCustomVirtualAlbum(
                  effectiveAlbumConfig,
                  newFolderName.trim()
                );
                if (created && onChangeAlbumConfig) {
                  onChangeAlbumConfig(nextCfg);
                  setFolderFilter(`${VIRTUAL_ALBUM_FILTER_PREFIX}${created.id}`);
                  onShowToast?.(`تم إنشاء الألبوم المخصص «${created.name}» بدون تكرار للملفات`);
                }
              }
              setNewFolderName('');
              setIsAddingFolder(false);
            }}
            className="h-8 px-3 rounded-lg bg-white text-zinc-950 font-bold hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            إنشاء
          </button>
          <button
            type="button"
            onClick={() => {
              setNewFolderName('');
              setIsAddingFolder(false);
            }}
            aria-label="إلغاء إنشاء الألبوم"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Compact Widget Filter Strip (Widget mode only) */}
      {counts.total > 0 && !isMaximized && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-1.5 border-b border-white/[0.07] bg-black/20 text-[11px]">
          <div className="flex items-center gap-1 min-w-0">
            {(
              [
                { id: 'all', label: `الكل (${counts.total})` },
                { id: 'image', label: `صور (${counts.images})` },
                { id: 'video', label: `فيديو (${counts.videos})` },
                { id: 'fav', label: `${counts.favs}` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors tabular-nums ${
                  typeFilter === tab.id
                    ? 'bg-white text-zinc-950 font-bold'
                    : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                }`}
              >
                {tab.id === 'fav' && <Star className="w-3 h-3 fill-current text-amber-400" />}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Slim Contextual Folder & Custom Virtual Albums Strip */}
      {showFolderStrip && (
        <div
          data-testid="album-folder-strip"
          className="flex items-center gap-1.5 px-4 py-1.5 border-b border-white/[0.06] bg-[#0a0b0e]/85 overflow-x-auto nexus-hide-scrollbar text-[11px] shrink-0"
        >
          <button
            type="button"
            data-testid="album-folder-pill-ALL"
            onClick={() => setFolderFilter('ALL')}
            className={`px-2.5 py-1 rounded-md shrink-0 transition-colors cursor-pointer ${
              folderFilter === 'ALL'
                ? 'bg-white text-zinc-950 font-bold'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
            }`}
          >
            كل الصور
          </button>

          {/* Custom Zero-Duplicate Virtual Albums */}
          {effectiveAlbumConfig.customAlbums.map((album) => {
            const filterKey = `${VIRTUAL_ALBUM_FILTER_PREFIX}${album.id}`;
            const count = countMediaInCustomVirtualAlbum(mediaItems, album);
            const active = folderFilter === filterKey;
            return (
              <button
                key={album.id}
                type="button"
                data-testid={`album-virtual-pill-${album.id}`}
                onClick={() => setFolderFilter(filterKey)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-zinc-950 font-bold'
                    : 'bg-white/[0.04] text-zinc-300 hover:text-white hover:bg-white/[0.09]'
                }`}
              >
                <Images className="w-3 h-3 opacity-75" />
                <span>{album.name}</span>
                <span
                  className={`text-[10px] font-mono tabular-nums ${
                    active ? 'text-zinc-600' : 'text-zinc-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {hasSmartCollections.memories && (
            <button
              type="button"
              onClick={() => setFolderFilter('MEMORIES')}
              className={`px-2.5 py-1 rounded-md shrink-0 transition-colors cursor-pointer ${
                folderFilter === 'MEMORIES'
                  ? 'bg-white text-zinc-950 font-bold'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
              }`}
            >
              الذكريات
            </button>
          )}
          {hasSmartCollections.picks && (
            <button
              type="button"
              onClick={() => setFolderFilter('PICKS')}
              className={`px-2.5 py-1 rounded-md shrink-0 transition-colors cursor-pointer ${
                folderFilter === 'PICKS'
                  ? 'bg-white text-zinc-950 font-bold'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
              }`}
            >
              مختارات
            </button>
          )}

          {visibleDiskFolders.length > 0 && effectiveAlbumConfig.customAlbums.length > 0 && (
            <span className="w-px h-3.5 bg-white/[0.1] mx-0.5 shrink-0" />
          )}

          {visibleDiskFolders.map((folder) => (
            <button
              key={folder}
              type="button"
              data-testid={`album-disk-pill-${folder}`}
              onClick={() => setFolderFilter(folder)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md shrink-0 transition-colors cursor-pointer ${
                folderFilter === folder
                  ? 'bg-white/[0.14] text-white font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
              }`}
            >
              <Folder className="w-3 h-3 opacity-60" />
              <span>{folder}</span>
            </button>
          ))}

          {onChangeAlbumConfig && (
            <button
              type="button"
              data-testid="album-new-virtual-pill-btn"
              onClick={() => setIsAddingFolder((v) => !v)}
              className="flex items-center gap-1 px-2 py-1 rounded-md shrink-0 text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>ألبوم مخصص</span>
            </button>
          )}

          {sortBy !== 'name' && timelineLayout.sections.length > 1 && (
            <div className="mr-auto flex items-center gap-1.5 shrink-0 pr-2">
              <CalendarDays className="w-3 h-3 text-zinc-500" />
              <select
                aria-label="الانتقال إلى السنة"
                value={activeYearLabel || timelineLayout.sections[0]?.year || ''}
                onChange={(e) => scrollToYear(e.target.value)}
                className="bg-transparent text-zinc-300 hover:text-white font-mono font-semibold focus:outline-none text-[11px] cursor-pointer"
              >
                {timelineLayout.sections.map((sec) => (
                  <option key={sec.year} value={sec.year} className="bg-zinc-900 text-zinc-100">
                    {sec.year} ({sec.count})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Media Grid + Proportional Year Timeline Rail */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        <div
          ref={gridContainerRef}
          onScroll={handleGridScroll}
          className={`flex-1 min-w-0 overflow-y-auto px-3.5 pb-16 pt-1 flex flex-col relative ${
            showTimelineRail ? 'nexus-hide-scrollbar' : ''
          }`}
        >
          {counts.total === 0 ? (
            <div className="flex-1 border border-white/[0.06] bg-white/[0.015] rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-300">
                <ImageIcon className="w-5 h-5" />
              </div>
              <p className="text-xs text-zinc-400">اربط مجلد صور أو أضف ملفات لعرض مكتبتك هنا</p>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={handleLinkFolder}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>ربط مجلد</span>
                </button>
                <button
                  type="button"
                  onClick={handlePickFiles}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.1] text-zinc-100 text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>ملفات مفرقة</span>
                </button>
                {onOpenFolderManager && (
                  <button
                    type="button"
                    onClick={onOpenFolderManager}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.1] text-zinc-300 text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <FolderCog className="w-3.5 h-3.5 shrink-0" />
                    <span>إدارة المجلدات</span>
                  </button>
                )}
              </div>
            </div>
          ) : (isMediaActive ? filteredItems.length === 0 : visibleItems.length === 0) ? (
            <div className="flex-1 border border-white/[0.06] bg-white/[0.015] rounded-2xl p-8 flex flex-col items-center justify-center text-center gap-2.5">
              <p className="text-sm font-semibold text-zinc-300">لا توجد عناصر تطابق هذا البحث أو التصنيف</p>
              {(searchQuery || folderFilter !== 'ALL' || typeFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFolderFilter('ALL');
                    setTypeFilter('all');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white transition-colors"
                >
                  عرض جميع الوسائط
                </button>
              )}
            </div>
          ) : isMediaActive ? (
            <div className="flex flex-col">
              {/* Sticky Gallery Month-Year Header */}
              {activePeriodLabel && (
                <div className="sticky top-0 z-20 -mx-3.5 px-3.5 py-2 mb-1.5 bg-[#090a0d]/85 backdrop-blur-xl border-b border-white/[0.05] flex items-center justify-between">
                  <span className="text-[13px] font-bold text-white tracking-tight">
                    {activePeriodLabel}
                  </span>
                  <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400 tabular-nums">
                    <span>{filteredItems.length.toLocaleString('en-US')} عنصر</span>
                    {scrollTop > 320 && (
                      <button
                        type="button"
                        onClick={() => scrollToY(0, 'auto')}
                        aria-label="العودة لأول الألبوم"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 transition-colors"
                      >
                        <ArrowUp className="w-3 h-3" />
                        <span>أعلى</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div
                data-testid="album-justified-gallery"
                className="relative w-full shrink-0"
                style={{ height: `${timelineLayout.totalHeight}px` }}
              >
                {visibleSections.map((sec) => (
                  <React.Fragment key={`year-sec-${sec.year}`}>
                    {sec.headerHeight > 0 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: `${sec.top}px`,
                          left: 0,
                          right: 0,
                          height: `${sec.headerHeight}px`,
                        }}
                        className="flex items-center justify-between px-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => scrollToYear(sec.year)}
                          className="inline-flex items-baseline gap-2 text-zinc-200 hover:text-white transition-colors"
                        >
                          <span className="text-[13px] font-bold font-mono tracking-wide">{sec.year}</span>
                          <span className="text-[10px] font-mono text-zinc-500 tabular-nums">
                            {sec.count.toLocaleString('en-US')}
                          </span>
                        </button>
                      </div>
                    )}

                    {sec.visibleRows.map((row) =>
                      renderGalleryRow(
                        row,
                        `gallery-row-${sec.year}-${row.rowIndex}`,
                        {
                          position: 'absolute',
                          top: `${row.top}px`,
                          left: 0,
                          right: 0,
                          height: `${row.height}px`,
                        },
                        row.top <= scrollTop + viewportHeight + 120 &&
                          row.top + row.height >= scrollTop - 120
                      )
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col gap-[8px]" data-testid="album-justified-gallery">
                {justifiedRows.map((row, rowIdx) =>
                  renderGalleryRow(row, `gallery-row-${rowIdx}`, {
                    height: `${row.height}px`,
                    contentVisibility: 'auto',
                    containIntrinsicSize: `auto ${Math.max(120, Math.round(row.height))}px`,
                  })
                )}
              </div>

              {counts.total > visibleItems.length && (
                <div className="py-2.5 px-3.5 rounded-xl bg-white/[0.04] backdrop-blur-xl border border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-300">
                    معروض أحدث <strong className="text-white">{visibleItems.length}</strong> من أصل{' '}
                    <strong className="text-white font-mono">{counts.total}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (onEnterMediaWindow) {
                        onEnterMediaWindow();
                      } else if (onToggleMaximize) {
                        onToggleMaximize();
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs transition-colors"
                  >
                    فتح الألبوم الكامل ({counts.total})
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Floating Multi-Select Action Bar */}
        {selectMode && isMediaActive && (
          <div
            ref={assignPopoverRef}
            data-testid="album-multiselect-bar"
            className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#131419]/95 backdrop-blur-2xl border border-white/[0.14] shadow-[0_14px_40px_rgba(0,0,0,0.65)] text-xs"
          >
            <span className="font-bold text-white tabular-nums whitespace-nowrap">
              {selectedIds.length > 0 ? `تم تحديد ${selectedIds.length}` : 'اختر العناصر'}
            </span>
            <span className="w-px h-4 bg-white/[0.12]" />
            <button
              type="button"
              onClick={() => {
                if (selectedIds.length === filteredItems.length) {
                  setSelectedIds([]);
                } else {
                  setSelectedIds(filteredItems.map((m) => m.id));
                }
              }}
              className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-zinc-200 font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              {selectedIds.length === filteredItems.length && filteredItems.length > 0
                ? 'إلغاء الكل'
                : 'تحديد الكل'}
            </button>

            {/* Zero-Duplicate Virtual Album Assignment Popover */}
            <div className="relative">
              <button
                type="button"
                data-testid="album-assign-virtual-btn"
                disabled={selectedIds.length === 0}
                onClick={() => setAssignAlbumPopoverOpen((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                  assignAlbumPopoverOpen
                    ? 'bg-white text-zinc-950'
                    : 'bg-white/[0.09] hover:bg-white/[0.16] text-white'
                }`}
              >
                <Images className="w-3.5 h-3.5" />
                <span>إضافة لألبوم</span>
              </button>

              {assignAlbumPopoverOpen && selectedIds.length > 0 && (
                <div
                  data-testid="album-assign-virtual-popover"
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 w-64 rounded-2xl bg-[#111216]/98 backdrop-blur-2xl border border-white/[0.12] shadow-2xl p-2.5 space-y-2 z-50 text-right"
                >
                  <div className="px-1.5 pt-0.5 pb-1 border-b border-white/[0.07]">
                    <div className="text-[11.5px] font-bold text-white">الألبومات المخصصة</div>
                    <div className="text-[10px] text-zinc-400">
                      تظهر في أكثر من ألبوم دون نسخ الملف على الجهاز
                    </div>
                  </div>

                  {effectiveAlbumConfig.customAlbums.length > 0 ? (
                    <div className="max-h-44 overflow-y-auto space-y-1">
                      {effectiveAlbumConfig.customAlbums.map((album) => {
                        const selectedItemsList = mediaItems.filter((m) => selectedIdSet.has(m.id));
                        const allIn =
                          selectedItemsList.length > 0 &&
                          selectedItemsList.every((m) => (m.virtualAlbums || []).includes(album.id));
                        return (
                          <button
                            key={album.id}
                            type="button"
                            data-testid={`assign-virtual-option-${album.id}`}
                            onClick={() => {
                              const nextMedia = toggleMediaItemsInVirtualAlbum(
                                mediaItemsRef.current,
                                selectedIds,
                                album.id
                              );
                              onChangeMedia(nextMedia);
                              onShowToast?.(
                                allIn
                                  ? `تمت إزالة التحديد من «${album.name}»`
                                  : `تمت إضافة ${selectedIds.length} عنصر إلى «${album.name}» بدون تكرار الملفات`
                              );
                            }}
                            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.07] transition-colors cursor-pointer"
                          >
                            <span className="text-[11.5px] text-zinc-100 font-medium truncate">
                              {album.name}
                            </span>
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                allIn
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
                  ) : (
                    <div className="px-2 py-2 text-[11px] text-zinc-500 text-center">
                      أنشئ أول ألبوم مخصص أدناه
                    </div>
                  )}

                  {onChangeAlbumConfig && (
                    <div className="flex items-center gap-1 pt-1.5 border-t border-white/[0.07]">
                      <input
                        type="text"
                        data-testid="assign-new-virtual-input"
                        value={quickAssignAlbumName}
                        onChange={(e) => setQuickAssignAlbumName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && quickAssignAlbumName.trim()) {
                            const { config: nextCfg, created } = createCustomVirtualAlbum(
                              effectiveAlbumConfig,
                              quickAssignAlbumName.trim()
                            );
                            if (created) {
                              onChangeAlbumConfig(nextCfg);
                              onChangeMedia(
                                toggleMediaItemsInVirtualAlbum(
                                  mediaItemsRef.current,
                                  selectedIds,
                                  created.id,
                                  'add'
                                )
                              );
                              setQuickAssignAlbumName('');
                              onShowToast?.(
                                `تم إنشاء «${created.name}» وإضافة ${selectedIds.length} عنصر إليه`
                              );
                            }
                          }
                        }}
                        placeholder="ألبوم جديد..."
                        className="flex-1 min-w-0 h-7 bg-white/[0.05] border border-white/[0.1] rounded-md px-2 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
                      />
                      <button
                        type="button"
                        data-testid="assign-new-virtual-btn"
                        disabled={!quickAssignAlbumName.trim()}
                        onClick={() => {
                          const { config: nextCfg, created } = createCustomVirtualAlbum(
                            effectiveAlbumConfig,
                            quickAssignAlbumName.trim()
                          );
                          if (created) {
                            onChangeAlbumConfig(nextCfg);
                            onChangeMedia(
                              toggleMediaItemsInVirtualAlbum(
                                mediaItemsRef.current,
                                selectedIds,
                                created.id,
                                'add'
                              )
                            );
                            setQuickAssignAlbumName('');
                            onShowToast?.(
                              `تم إنشاء «${created.name}» وإضافة ${selectedIds.length} عنصر إليه`
                            );
                          }
                        }}
                        className="h-7 px-2 rounded-md bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        إضافة
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleToggleFavoriteSelected}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] disabled:opacity-40 text-amber-300 font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <Star className="w-3.5 h-3.5" />
              <span>تفضيل</span>
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleDeleteSelected}
              className="flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف ({selectedIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectMode(false);
                setSelectedIds([]);
                setAssignAlbumPopoverOpen(false);
              }}
              aria-label="إغلاق وضع التحديد"
              className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Proportional Vertical Year Timeline Scrubber Rail */}
        {showTimelineRail && (
          <aside
            aria-label="شريط خط الزمن بالسنوات"
            className="w-12 shrink-0 border-r border-white/[0.06] bg-[#0b0c10]/85 backdrop-blur-md flex flex-col items-center py-2 px-1 select-none relative z-20"
          >
            <button
              type="button"
              onClick={() => scrollToY(0, 'auto')}
              aria-label="الانتقال لأول الألبوم"
              className="w-full py-0.5 text-zinc-500 hover:text-white flex items-center justify-center transition-colors shrink-0"
            >
              <ArrowUp className="w-3 h-3" />
            </button>

            <div
              ref={scrubberTrackRef}
              onPointerDown={(e) => {
                setIsScrubbingRail(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                scrubToClientY(e.clientY);
              }}
              onPointerMove={(e) => {
                if (isScrubbingRail) {
                  scrubToClientY(e.clientY);
                } else {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
                  const targetY = Math.round(ratio * maxScrollableHeight);
                  const info = describeScrollTargetAtY(targetY);
                  setScrubPreview({
                    label: info.label,
                    count: info.count,
                    topPx: Math.round(ratio * rect.height),
                  });
                }
              }}
              onPointerUp={(e) => {
                setIsScrubbingRail(false);
                setScrubPreview(null);
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              }}
              onPointerCancel={() => {
                setIsScrubbingRail(false);
                setScrubPreview(null);
              }}
              onPointerLeave={() => {
                if (!isScrubbingRail) setScrubPreview(null);
              }}
              className="flex-1 w-full my-1 relative cursor-ns-resize touch-none"
            >
              {/* Subtle vertical track bar + neutral white thumb indicator */}
              <div className="absolute right-0.5 top-1 bottom-1 w-[2px] rounded-full bg-white/[0.08] pointer-events-none">
                <div
                  style={{ top: `${Math.round(scrollThumbRatio * 94)}%` }}
                  className="absolute right-0 w-[2px] h-6 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.45)] transition-[top] duration-75"
                />
              </div>

              {proportionalMarkers.map((marker) => {
                const topPx = Math.round(
                  Math.max(8, Math.min(Math.max(24, railHeight - 10), marker.ratio * railHeight))
                );
                return (
                  <button
                    key={`rail-${marker.year}`}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      scrollToYear(marker.year);
                    }}
                    style={{ top: `${topPx}px`, transform: 'translateY(-50%)' }}
                    aria-label={`${marker.year} (${marker.count} عنصر)`}
                    className={`absolute left-0 right-1.5 text-[10px] font-mono leading-none text-center transition-colors ${
                      marker.isActive
                        ? 'text-white font-black'
                        : 'text-zinc-500 hover:text-zinc-200 font-medium'
                    }`}
                  >
                    {marker.year}
                  </button>
                );
              })}

              {scrubPreview && (
                <div
                  style={{
                    top: `${Math.max(8, Math.min(scrubPreview.topPx - 14, Math.max(40, railHeight - 36)))}px`,
                  }}
                  className="absolute left-full ml-2 z-30 pointer-events-none px-3 py-1.5 rounded-xl bg-[#14151a]/95 backdrop-blur-2xl border border-white/[0.15] text-white shadow-2xl whitespace-nowrap flex items-center gap-2"
                >
                  <span className="text-xs font-bold text-white">{scrubPreview.label}</span>
                  <span className="text-[10px] font-mono text-zinc-400">{scrubPreview.count}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={scrollToBottomEnd}
              aria-label="النزول مباشرة للأخير"
              className="w-full py-0.5 text-zinc-500 hover:text-white flex items-center justify-center transition-colors shrink-0"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
          </aside>
        )}
      </div>

      {/* Instant Lightbox Photo Viewer / Pro Cinema Video Player via Portal */}
      {activeLightboxItem &&
        createPortal(
        <div className="fixed inset-0 z-[130] w-screen h-screen bg-[#050505] flex flex-col overflow-hidden">
          <Suspense fallback={null}>
          {activeLightboxItem.mediaType === 'video' ? (() => {
            const vIdx = videoLightboxPool.findIndex((v) => v.id === activeLightboxItem.id);
            const hasVideoSiblings = videoLightboxPool.length > 1 && vIdx >= 0;
            return (
              <NexusCinemaPlayer
                key={activeLightboxItem.id}
                title={activeLightboxItem.title}
                url={activeLightboxItem.dataUrl}
                originalPath={activeLightboxItem.originalPath}
                subtitleLabel={[activeLightboxItem.folder, activeLightboxItem.fileSize].filter(Boolean).join(' · ')}
                isFullscreenModal={true}
                hasPrev={hasVideoSiblings}
                hasNext={hasVideoSiblings}
                onPrev={
                  hasVideoSiblings
                    ? () => {
                        stopAllCinemaVideos();
                        const prevVideo = videoLightboxPool[(vIdx - 1 + videoLightboxPool.length) % videoLightboxPool.length];
                        if (prevVideo) setActiveLightboxItem(prevVideo);
                      }
                    : undefined
                }
                onNext={
                  hasVideoSiblings
                    ? () => {
                        stopAllCinemaVideos();
                        const nextVideo = videoLightboxPool[(vIdx + 1) % videoLightboxPool.length];
                        if (nextVideo) setActiveLightboxItem(nextVideo);
                      }
                    : undefined
                }
                onClose={() => {
                  stopAllCinemaVideos();
                  setActiveLightboxItem(null);
                  setIsSlideshowPlaying(false);
                }}
                onDeleteMedia={() => handleTrashAlbumItem(activeLightboxItem)}
                onRevealInExplorer={
                  activeLightboxItem.originalPath &&
                  hasRealFilesystemPath(activeLightboxItem.originalPath)
                    ? () => void revealFileInExplorer(activeLightboxItem.originalPath!)
                    : undefined
                }
                snapshotDir={videoSnapshotDir}
                onSnapshotSaved={(msg) => onShowToast?.(msg, 2800)}
                onExpandToFullscreenModal={
                  onOpenFullscreenPlayer
                    ? () => {
                        const item = activeLightboxItem;
                        stopAllCinemaVideos();
                        setActiveLightboxItem(null);
                        onOpenFullscreenPlayer(item.title, item.dataUrl, item.originalPath, item.id);
                      }
                    : undefined
                }
              />
            );
          })() : (
            <NexusPhotoViewer
              item={activeLightboxItem}
              imageSrc={resolveItemImageSrc(activeLightboxItem)}
              galleryItems={imageLightboxPool}
              onSelectItem={(selected) => setActiveLightboxItem(selected)}
              onToggleFavorite={toggleFavorite}
              isSlideshowPlaying={isSlideshowPlaying}
              onToggleSlideshow={() => setIsSlideshowPlaying((v) => !v)}
              resolveThumbUrl={(it) =>
                buildAlbumImageThumbUrl(it.dataUrl, it.originalPath, 220) || resolveItemImageSrc(it)
              }
              resolveFullUrl={resolveItemImageSrc}
              onClose={() => {
                setActiveLightboxItem(null);
                setIsSlideshowPlaying(false);
              }}
              hasPrev={imageLightboxPool.length > 1}
              hasNext={imageLightboxPool.length > 1}
              onPrev={() => handleStepLightbox('prev')}
              onNext={() => handleStepLightbox('next')}
              onDeleteItem={handleTrashAlbumItem}
              onUpdateItem={(updated) => {
                setActiveLightboxItem(updated);
                onChangeMedia(
                  mediaItemsRef.current.map((m) => (m.id === updated.id ? updated : m))
                );
              }}
              customAlbums={effectiveAlbumConfig.customAlbums}
              onToggleVirtualAlbum={(itemId, albumId) => {
                const nextMedia = toggleMediaItemsInVirtualAlbum(
                  mediaItemsRef.current,
                  [itemId],
                  albumId
                );
                onChangeMedia(nextMedia);
                const updated = nextMedia.find((m) => m.id === itemId);
                if (updated) setActiveLightboxItem(updated);
              }}
              onAddCopiedItem={(created) => {
                onChangeMedia([created, ...mediaItemsRef.current]);
                setActiveLightboxItem(created);
              }}
            />
          )}
          </Suspense>
        </div>,
        document.body
      )}
    </div>
  );
});

AlbumWindow.displayName = 'AlbumWindow';
