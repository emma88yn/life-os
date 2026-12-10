import React, { Suspense, lazy, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  FileText,
  Image as ImageIcon,
  CheckSquare,
  BookOpen,
  Film,
  SlidersHorizontal,
  Palette,
  CheckCircle2,
  Volume2,
  Maximize,
  Minimize,
  Settings,
  Plus,
  X,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  ArrowLeft,
  Columns,
  Columns3,
  Rows3,
  Minus,
  Power,
  Sparkles,
  Search,
  Command,
  Keyboard,
  CloudRain,
  Coffee,
  Waves,
  Headphones,
  StickyNote,
  LayoutGrid,
  Compass,
  PanelRightClose,
  PanelRightOpen,
  Target,
  Clock,
  PenTool,
} from 'lucide-react';
import navySilverWallpaper from './assets/images/wallpaper_navy_silver_1794653700398.jpg';
import obsidianSilkWallpaper from './assets/images/wallpaper_obsidian_silk_1794652512757.jpg';
import midnightHorizonWallpaper from './assets/images/wallpaper_midnight_horizon_1794652513342.jpg';
import type {
  AlbumConfig,
  AnnualGoal,
  AudioTrackItem,
  BookItem,
  CalendarEvent,
  DesktopShellStatus,
  FinanceEntry,
  HabitItem,
  MangaProject,
  MediaItem,
  NexusDatabase,
  NoteItem,
  SettingsTabId,
  TaskItem,
  TvEpisode,
  WindowConfigItem,
} from './types/nexus.ts';
import {
  applyAudioProgressToDatabase,
  buildAlbumVideoThumbUrl,
  buildAudioCoverUrl,
  buildTaskItem,
  calculateHabitStreak,
  computeAdaptiveGlassTokens,
  computeDesktopShellGlassTokens,
  computeFinanceSummary,
  computeMonitorAlignedWallpaperStyle,
  createDefaultFocusStats,
  createInitialDatabase,
  createNewNote,
  DEFAULT_DESKTOP_SHELL_CONFIG,
  evaluateQuickMath,
  type ExternalMediaOpenEvent,
  formatAutoSyncResultToast,
  getTodayIsoDate,
  hasRealFilesystemPath,
  isAlbumOnlyVideoContext,
  isAudioTrackVideoItem,
  isEditableNonSeriesVideoContext,
  normalizeAlbumConfig,
  normalizeFocusStats,
  parseNaturalTaskInput,
  planAutoFullscreenOnOpen,
  pruneDeletedMediaFromHistory,
  recordPlayedVideoHistory,
  reorderWindowsList,
  resolveAdjacentEpisode,
  resolveAutoSyncTargetForWindow,
  resolveDesktopWindowLayer,
  resolveDisplayImageUrl,
  resolvePostDeleteViewerItem,
  resolveSettingsTabForContext,
  sanitizeExternalHttpUrl,
  selectMusicLibraryContinueListeningItem,
  shouldAutoFullscreenWindow,
  shouldExitFullscreenOnPlayerClose,
  shouldTriggerWidgetDoubleClick,
  shouldUseProportionalHomeLayout,
  stepExternalSiblingIndex,
  toExternalPhotoMediaItem,
  toggleMediaItemsInVirtualAlbum,
  toggleTaskWithRecurrence,
} from './utils/nexusLogic.ts';
import {
  closeAppWindow,
  fetchDesktopShellStatus,
  fetchPendingExternalOpenEvents,
  flushDatabaseOnUnload,
  getNotesSyncStatus,
  installGlobalMediaPlaybackArbiter,
  isDocumentFullscreen,
  isPyWebview,
  loadDatabaseFromStorage,
  minimizeAppWindow,
  moveMediaFileToRecycleBin,
  normalizeDesktopShellStatusPayload,
  notifyServerStopMediaStreams,
  purgeMediaMemoryCache,
  readCachedAudioSessionFallback,
  rescanWatchedFolders,
  revealFileInExplorer,
  saveAudioProgressFast,
  saveDatabaseToStorage,
  setAuthorizedCinemaVideo,
  setCinemaSessionActive,
  setDesktopShellLayer,
  setNativeOrBrowserFullscreen,
  stopAllCinemaVideos,
  syncNotesFolderAction,
  toggleNativeOrBrowserFullscreen,
} from './utils/nativeBridge.ts';
import { useAcousticAudioEngine } from './utils/useAcousticAudioEngine.ts';
import type { PlannerTabId } from './windows/planner/PlannerStudioWindow.tsx';
import type { AmbientPresetId } from './windows/planner/FocusZenModal.tsx';
import { WindowErrorBoundary } from './shared/WindowErrorBoundary.tsx';
import {
  ClockGlanceWidget,
  ContinueReadingWidget,
  ContinueWatchingWidget,
  MangaStudioWidget,
  MusicAudioWidget,
  QuickNotesWidget,
  RecentPhotosWidget,
} from './windows/home/SpatialHomeWidgets.tsx';

// Full Lazy-Loading Architecture: at Home boot, only the lightweight shell and home widgets load.
// Every window, player, viewer, and modal loads on demand in its own isolated bundle chunk.
const NotesWindow = lazy(() =>
  import('./windows/notes/NotesWindow.tsx').then((m) => ({ default: m.NotesWindow }))
);
const AlbumWindow = lazy(() =>
  import('./windows/album/AlbumWindow.tsx').then((m) => ({ default: m.AlbumWindow }))
);
const LibraryWindow = lazy(() =>
  import('./windows/library/LibraryWindow.tsx').then((m) => ({ default: m.LibraryWindow }))
);
const SeriesWindow = lazy(() =>
  import('./windows/series/SeriesWindow.tsx').then((m) => ({ default: m.SeriesWindow }))
);
const MusicWindow = lazy(() =>
  import('./windows/music/MusicWindow.tsx').then((m) => ({ default: m.MusicWindow }))
);
const NexusCinemaPlayer = lazy(() =>
  import('./windows/series/NexusCinemaPlayer.tsx').then((m) => ({ default: m.NexusCinemaPlayer }))
);
const MangaStudioWindow = lazy(() =>
  import('./windows/manga/MangaStudioWindow.tsx').then((m) => ({ default: m.MangaStudioWindow }))
);
const PlannerStudioWindow = lazy(() =>
  import('./windows/planner/PlannerStudioWindow.tsx').then((m) => ({ default: m.PlannerStudioWindow }))
);
const CustomWindowRenderer = lazy(() =>
  import('./windows/custom/CustomWindowRenderer.tsx').then((m) => ({ default: m.CustomWindowRenderer }))
);
const AdminDesignModal = lazy(() =>
  import('./windows/settings/AdminDesignModal.tsx').then((m) => ({ default: m.AdminDesignModal }))
);
const FocusZenModal = lazy(() =>
  import('./windows/planner/FocusZenModal.tsx').then((m) => ({ default: m.FocusZenModal }))
);
const NexusPhotoViewer = lazy(() =>
  import('./windows/album/NexusPhotoViewer.tsx').then((m) => ({ default: m.NexusPhotoViewer }))
);
const AlbumVideoEditorModal = lazy(() =>
  import('./windows/album/AlbumVideoEditorModal.tsx').then((m) => ({
    default: m.AlbumVideoEditorModal,
  }))
);

const AMBIENT_PRESETS: {
  id: AmbientPresetId;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'rain', label: 'مطر هادئ', icon: CloudRain },
  { id: 'cafe', label: 'مقهى دافئ', icon: Coffee },
  { id: 'waves', label: 'أمواج البحر', icon: Waves },
  { id: 'deep', label: 'تركيز عميق', icon: Headphones },
];

function resolveWallpaperAssetUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  if (rawUrl.includes('wallpaper_navy_silver')) return navySilverWallpaper;
  if (rawUrl.includes('wallpaper_obsidian_silk')) return obsidianSilkWallpaper;
  if (rawUrl.includes('wallpaper_midnight_horizon')) return midnightHorizonWallpaper;
  return rawUrl;
}

export default function App() {
  const [db, setDb] = useState<NexusDatabase>(() => createInitialDatabase());
  const dbRef = useRef<NexusDatabase>(db);
  dbRef.current = db;
  const [isLoaded, setIsLoaded] = useState(false);
  const [activeNavTab, setActiveNavTab] = useState<string>('HOME');
  const [plannerTab, setPlannerTab] = useState<PlannerTabId>('today');
  const [maximizedWindowId, setMaximizedWindowId] = useState<string | null>(null);
  const [focusedWindowId, setFocusedWindowId] = useState<string | null>('win-notes');
  const [inlineEditMode, setInlineEditMode] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<SettingsTabId>('home');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [vaultToast, setVaultToast] = useState<string | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [commandSelectedIndex, setCommandSelectedIndex] = useState(0);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [ambientPopoverOpen, setAmbientPopoverOpen] = useState(false);
  const [focusZenOpen, setFocusZenOpen] = useState(false);
  const [focusZenTaskId, setFocusZenTaskId] = useState<string | null>(null);
  const ambientPopoverRef = useRef<HTMLDivElement | null>(null);
  const scratchpadRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [noteCreateTrigger, setNoteCreateTrigger] = useState(0);
  const [externalSelectNote, setExternalSelectNote] = useState<{ id: string; nonce: number } | null>(null);
  const [externalOpenBook, setExternalOpenBook] = useState<{ id: string; nonce: number } | null>(null);
  const [taskFocusTrigger, setTaskFocusTrigger] = useState(0);
  const [todayIso, setTodayIso] = useState<string>(() => getTodayIsoDate());
  const [photoLightbox, setPhotoLightbox] = useState<MediaItem | null>(null);
  const [albumLightboxOpen, setAlbumLightboxOpen] = useState(false);
  const [externalPhotoGallery, setExternalPhotoGallery] = useState<{
    items: MediaItem[];
    index: number;
  } | null>(null);
  const [externalVideoQueue, setExternalVideoQueue] = useState<{
    items: ExternalMediaOpenEvent['siblings'];
    index: number;
  } | null>(null);
  const [desktopShellStatus, setDesktopShellStatus] = useState<DesktopShellStatus>(() => {
    const bootPayload =
      typeof window !== 'undefined' ? (window as any).__NEXUS_BOOT_SHELL__ : null;
    if (bootPayload && typeof bootPayload === 'object') {
      return normalizeDesktopShellStatusPayload(bootPayload);
    }
    return {
      config: { ...DEFAULT_DESKTOP_SHELL_CONFIG },
      platform: 'web',
      isNativeDesktop: isPyWebview(),
      isWindows: false,
      startupSupported: false,
      startupRegistered: false,
      wallpaperAvailable: false,
      currentLayer: 'desktop',
    };
  });
  const [wallpaperRefreshNonce] = useState<number>(() => Date.now());
  const lastReportedLayerRef = useRef<'desktop' | 'foreground' | null>(null);

  useEffect(() => {
    let active = true;
    const hasBootShell = Boolean(
      typeof window !== 'undefined' && (window as any).__NEXUS_BOOT_SHELL__
    );
    const delayMs = hasBootShell ? 1200 : 0;
    const timer = window.setTimeout(() => {
      fetchDesktopShellStatus().then((status) => {
        if (active && status) {
          setDesktopShellStatus(status);
        }
      });
    }, delayMs);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const audioOnlyUpdateRef = useRef(false);
  const hasDirtyFullDbRef = useRef(false);
  const initialDbLoadedRef = useRef(false);

  // Persistent Hi-Fi Acoustic Audio Studio Engine (Music + Audio-Only Played Videos)
  const audioEngine = useAcousticAudioEngine({
    onTrackStarted: (item, startTimeSec = 0) => {
      audioOnlyUpdateRef.current = true;
      setDb((prev) => {
        const next = applyAudioProgressToDatabase(prev, {
          item,
          currentTime: startTimeSec,
          durationSec: item.durationSec,
        });
        if (next !== prev && next.lastAudioSession) {
          saveAudioProgressFast(next.lastAudioSession, next.lastAudioTrackId);
        }
        return next;
      });
    },
    onProgress: (item, currentTimeSec, durationSec, immediate) => {
      audioOnlyUpdateRef.current = true;
      setDb((prev) => {
        const next = applyAudioProgressToDatabase(prev, {
          item,
          currentTime: currentTimeSec,
          durationSec,
        });
        if (next !== prev && next.lastAudioSession) {
          saveAudioProgressFast(next.lastAudioSession, next.lastAudioTrackId, {
            unload: Boolean(immediate),
          });
        }
        return next;
      });
    },
  });
  const audioEngineRef = useRef(audioEngine);
  audioEngineRef.current = audioEngine;
  const audioHydratedRef = useRef(false);

  // Procedural Web Audio API Ambient Sound Engine
  const [ambientPreset, setAmbientPreset] = useState<AmbientPresetId>('off');
  const [ambientVolume, setAmbientVolume] = useState<number>(0.35);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const ambientGainRef = useRef<GainNode | null>(null);
  const ambientCleanupRef = useRef<(() => void) | null>(null);

  // Global Built-in Fullscreen Video Player Overlay
  const [fullscreenMedia, setFullscreenMedia] = useState<{
    title: string;
    url: string;
    subtitle?: string;
    originalPath?: string;
    episodeId?: string;
    albumMediaId?: string;
    mediaSource?: 'album' | 'series' | 'external' | 'other';
    initialTime?: number;
    isIframe?: boolean;
    returnToAlbumOnClose?: boolean;
    autoEnteredFullscreen?: boolean;
  } | null>(null);
  const [videoEditorTarget, setVideoEditorTarget] = useState<{
    title: string;
    url: string;
    originalPath?: string;
    albumMediaId?: string;
    isAlbumItem?: boolean;
  } | null>(null);
  const cinemaModalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    installGlobalMediaPlaybackArbiter();
    // Only triggers a React state update when the calendar day rolls over at midnight (0 idle re-renders).
    const id = window.setInterval(() => {
      setTodayIso((prev) => {
        const next = getTodayIsoDate();
        return prev === next ? prev : next;
      });
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  const fullscreenMediaRef = useRef(fullscreenMedia);
  fullscreenMediaRef.current = fullscreenMedia;

  useEffect(() => {
    const isVideoOverlay = Boolean(
      (fullscreenMedia && !fullscreenMedia.isIframe) || videoEditorTarget
    );
    setCinemaSessionActive(isVideoOverlay);
    if (isVideoOverlay) {
      audioEngineRef.current?.pause();
    }
  }, [fullscreenMedia, videoEditorTarget]);

  const applyExternalOpenEvent = useCallback((evt: ExternalMediaOpenEvent) => {
    if (!evt || !evt.kind) return;
    const rawSiblings =
      evt.siblings && evt.siblings.length > 0
        ? evt.siblings
        : [
            {
              id: evt.id,
              title: evt.title,
              filePath: evt.filePath,
              url: evt.url,
              folder: evt.folder,
              extension: evt.extension,
              dateAdded: '',
              year: '',
            },
          ];
    const safeIdx = Math.max(0, Math.min(evt.activeIndex ?? 0, rawSiblings.length - 1));

    if (evt.kind === 'image') {
      const items = rawSiblings.map(toExternalPhotoMediaItem);
      stopAllCinemaVideos();
      setFullscreenMedia(null);
      setExternalVideoQueue(null);
      const fsPlan = planAutoFullscreenOnOpen(isFullscreenRef.current || isDocumentFullscreen());
      if (fsPlan.shouldEnterFullscreen) {
        viewerAutoFullscreenRef.current = true;
        isFullscreenRef.current = true;
        setIsFullscreen(true);
        void setNativeOrBrowserFullscreen(true, { persist: false }).then((fs) => {
          isFullscreenRef.current = fs;
          setIsFullscreen(fs);
        });
      }
      setExternalPhotoGallery({ items, index: safeIdx });
      setPhotoLightbox(items[safeIdx]);
      return;
    }

    if (evt.kind === 'video') {
      const target = rawSiblings[safeIdx];
      const normTarget = target.filePath.replace(/\\/g, '/').toLowerCase();
      const matchedEp = (dbRef.current.tvEpisodes || []).find(
        (ep) => (ep.originalPath || '').replace(/\\/g, '/').toLowerCase() === normTarget
      );
      audioEngineRef.current?.pause();
      stopAllCinemaVideos(null, { pauseAudioEngine: true });
      setCinemaSessionActive(true);
      notifyServerStopMediaStreams();
      setPhotoLightbox(null);
      setExternalPhotoGallery(null);
      const fsPlan = planAutoFullscreenOnOpen(isFullscreenRef.current || isDocumentFullscreen());
      if (fsPlan.shouldEnterFullscreen) {
        isFullscreenRef.current = true;
        setIsFullscreen(true);
        void setNativeOrBrowserFullscreen(true, { persist: false }).then((fs) => {
          isFullscreenRef.current = fs;
          setIsFullscreen(fs);
        });
      }
      setExternalVideoQueue({ items: rawSiblings, index: safeIdx });
      setFullscreenMedia({
        title: target.title,
        url: target.url,
        subtitle: target.folder,
        originalPath: target.filePath,
        episodeId: matchedEp?.id,
        mediaSource: matchedEp ? 'series' : 'external',
        initialTime: matchedEp?.resumeTime || 0,
        isIframe: false,
        autoEnteredFullscreen: fsPlan.enteredAutomatically,
      });
      return;
    }

    if (evt.kind === 'audio') {
      stopAllCinemaVideos();
      const byPath = new Map(
        (dbRef.current.audioTracks || [])
          .filter((t) => t.originalPath)
          .map((t) => [t.originalPath!.replace(/\\/g, '/').toLowerCase(), t])
      );
      const contextTracks = rawSiblings.map((s) => {
        const matched = byPath.get(s.filePath.replace(/\\/g, '/').toLowerCase());
        return {
          id: matched?.id || s.id,
          kind: 'music' as const,
          title: matched?.title || s.title,
          artist: matched?.artist || s.folder || 'مجلد الصوتيات',
          subtitle: matched?.folder || s.folder,
          url: matched?.objectUrl || s.url,
          originalPath: matched?.originalPath || s.filePath,
          coverUrl:
            matched?.coverUrl || buildAudioCoverUrl(matched?.objectUrl || s.url, s.filePath),
          format: matched?.format || s.extension,
          durationSec: matched?.durationSec,
          favorite: matched?.favorite,
        };
      });
      const activeTrack = contextTracks[safeIdx];
      if (activeTrack && audioEngineRef.current?.playItem) {
        void audioEngineRef.current.playItem(activeTrack, contextTracks, { startTime: 0 });
        setVaultToast(`جاري تشغيل: ${activeTrack.title}`);
        if (toastTimerRef.current !== null) {
          window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => {
          setVaultToast(null);
          toastTimerRef.current = null;
        }, 2600);
      }
    }
  }, []);

  const drainPendingExternalOpens = useCallback(async () => {
    const events = await fetchPendingExternalOpenEvents();
    if (events.length > 0) {
      for (const evt of events) {
        applyExternalOpenEvent(evt);
      }
    }
  }, [applyExternalOpenEvent]);

  useEffect(() => {
    (window as any).__nexusDispatchExternalOpen = () => {
      void drainPendingExternalOpens();
    };
    void drainPendingExternalOpens();
    return () => {
      if ((window as any).__nexusDispatchExternalOpen) {
        delete (window as any).__nexusDispatchExternalOpen;
      }
    };
  }, [drainPendingExternalOpens]);

  // Load initial database & restore last played audio/poem with exact position
  useEffect(() => {
    let mounted = true;
    loadDatabaseFromStorage().then((loaded) => {
      if (!mounted) return;
      // Merge newer cached audio session fallback only when disk DB has no session or older timestamp
      const cachedAudio = readCachedAudioSessionFallback();
      let mergedLoaded = loaded;
      if (
        cachedAudio?.lastAudioSession &&
        (!loaded.lastAudioSession ||
          (cachedAudio.lastAudioSession.updatedAt || '') > (loaded.lastAudioSession.updatedAt || '')) &&
        (loaded.audioTracks?.length || 0) > 0
      ) {
        mergedLoaded = {
          ...loaded,
          lastAudioSession: cachedAudio.lastAudioSession,
          lastAudioTrackId: cachedAudio.lastAudioTrackId || loaded.lastAudioTrackId,
        };
      }
      initialDbLoadedRef.current = true;
      setDb(mergedLoaded);
      setIsLoaded(true);

      if (!audioHydratedRef.current) {
        audioHydratedRef.current = true;
        const restored = selectMusicLibraryContinueListeningItem(
          mergedLoaded.audioTracks || [],
          mergedLoaded.lastAudioTrackId,
          mergedLoaded.lastAudioSession
        );
        if (restored && (restored.source === 'session' || restored.source === 'lastTrack' || restored.item.resumeTime > 0)) {
          const restoredItem = restored.item;
          const contextList = (mergedLoaded.audioTracks || []).map((t) => {
            const isVid = isAudioTrackVideoItem(t);
            return {
              id: t.id,
              kind: isVid ? ('video' as const) : ('music' as const),
              title: t.title,
              artist: t.artist || t.folder || 'مجلد الموسيقى',
              subtitle: t.folder,
              url: t.objectUrl,
              originalPath: t.originalPath,
              coverUrl:
                t.coverUrl ||
                (isVid
                  ? buildAlbumVideoThumbUrl(t.objectUrl, t.originalPath, 420)
                  : buildAudioCoverUrl(t.objectUrl, t.originalPath)),
              format: t.format,
              durationSec: t.durationSec,
              resumeTime: t.resumeTime,
              favorite: t.favorite,
            };
          });

          audioEngineRef.current.hydrateItem(
            {
              id: restoredItem.id,
              kind: restoredItem.kind,
              title: restoredItem.title,
              artist: restoredItem.artist,
              subtitle: restoredItem.subtitle,
              url: restoredItem.url,
              originalPath: restoredItem.originalPath,
              coverUrl: restoredItem.coverUrl,
              format: restoredItem.format,
              durationSec: restoredItem.durationSec,
              resumeTime: restoredItem.resumeTime,
              favorite: restoredItem.favorite,
            },
            restoredItem.resumeTime,
            restoredItem.durationSec,
            contextList.length > 0 ? contextList : undefined
          );
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const fullDbSaveTimerRef = useRef<number | null>(null);

  // Debounced background save (skips heavy full-DB serialization on initial load or audio-only ticks
  // WITHOUT cancelling an already-pending full-DB save from earlier user edits)
  useEffect(() => {
    if (!isLoaded) return;
    if (initialDbLoadedRef.current) {
      initialDbLoadedRef.current = false;
      return;
    }
    if (audioOnlyUpdateRef.current) {
      audioOnlyUpdateRef.current = false;
      return;
    }
    hasDirtyFullDbRef.current = true;
    if (fullDbSaveTimerRef.current !== null) {
      window.clearTimeout(fullDbSaveTimerRef.current);
    }
    fullDbSaveTimerRef.current = window.setTimeout(() => {
      fullDbSaveTimerRef.current = null;
      hasDirtyFullDbRef.current = false;
      saveDatabaseToStorage(dbRef.current);
    }, 900);
  }, [db, isLoaded]);

  useEffect(() => {
    return () => {
      if (fullDbSaveTimerRef.current !== null) {
        window.clearTimeout(fullDbSaveTimerRef.current);
        fullDbSaveTimerRef.current = null;
      }
    };
  }, []);

  // Procedural Web Audio API Sound Generator cleanup helper (defined before unmount/shutdown effects)
  const stopAmbientAudio = useCallback(() => {
    if (ambientCleanupRef.current) {
      try {
        ambientCleanupRef.current();
      } catch {
        // ignore
      }
      ambientCleanupRef.current = null;
    }
  }, []);

  // Guaranteed flush of last played audio & exact position when closing app or hiding window
  useEffect(() => {
    if (!isLoaded) return;
    const flushLiveAudioState = () => {
      const engine = audioEngineRef.current;
      const curItem = engine.currentItem;
      let latestDb = dbRef.current;
      if (curItem) {
        const el = engine.mediaRef.current;
        const liveSec =
          el && el.src && Number.isFinite(el.currentTime) ? el.currentTime : engine.currentTime;
        const liveDur =
          el && Number.isFinite(el.duration) && el.duration > 0
            ? el.duration
            : engine.duration || curItem.durationSec;
        const nextDb = applyAudioProgressToDatabase(latestDb, {
          item: curItem,
          currentTime: liveSec,
          durationSec: liveDur,
        });
        if (nextDb !== latestDb && nextDb.lastAudioSession) {
          latestDb = nextDb;
          saveAudioProgressFast(nextDb.lastAudioSession, nextDb.lastAudioTrackId, {
            unload: true,
          });
        }
      }
      if (hasDirtyFullDbRef.current) {
        hasDirtyFullDbRef.current = false;
        flushDatabaseOnUnload(latestDb);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushLiveAudioState();
      }
    };

    window.addEventListener('beforeunload', flushLiveAudioState);
    window.addEventListener('pagehide', flushLiveAudioState);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const onCinemaActive = () => {
      audioEngineRef.current?.pause();
    };
    window.addEventListener('nexus:cinema-playback-active', onCinemaActive);
    (window as any).__nexusShutdownMedia = () => {
      audioEngineRef.current?.pause();
      stopAmbientAudio();
      stopAllCinemaVideos();
      purgeMediaMemoryCache(document.body);
    };
    return () => {
      window.removeEventListener('beforeunload', flushLiveAudioState);
      window.removeEventListener('pagehide', flushLiveAudioState);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('nexus:cinema-playback-active', onCinemaActive);
      if ((window as any).__nexusShutdownMedia) {
        delete (window as any).__nexusShutdownMedia;
      }
    };
  }, [isLoaded, stopAmbientAudio]);

  const startAmbientAudio = useCallback(
    (preset: AmbientPresetId, vol: number) => {
      stopAmbientAudio();
      if (preset === 'off') return;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }

        const masterGain = ctx.createGain();
        masterGain.gain.value = Math.max(0.02, Math.min(1, vol)) * 0.25;
        masterGain.connect(ctx.destination);
        ambientGainRef.current = masterGain;

        const stopCallbacks: (() => void)[] = [];

        if (preset === 'rain' || preset === 'cafe' || preset === 'waves') {
          const bufferSize = ctx.sampleRate * 3;
          const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const output = noiseBuffer.getChannelData(0);
          let lastOut = 0.0;
          for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            output[i] = (lastOut + 0.02 * white) / 1.02;
            lastOut = output[i];
            output[i] *= 3.2;
          }

          const whiteNoise = ctx.createBufferSource();
          whiteNoise.buffer = noiseBuffer;
          whiteNoise.loop = true;

          const filter = ctx.createBiquadFilter();
          if (preset === 'rain') {
            filter.type = 'bandpass';
            filter.frequency.value = 950;
            filter.Q.value = 0.65;
          } else if (preset === 'cafe') {
            filter.type = 'lowpass';
            filter.frequency.value = 460;
          } else {
            filter.type = 'lowpass';
            filter.frequency.value = 380;
            const lfo = ctx.createOscillator();
            const lfoGain = ctx.createGain();
            lfo.frequency.value = 0.14;
            lfoGain.gain.value = 260;
            lfo.connect(lfoGain);
            lfoGain.connect(filter.frequency);
            lfo.start();
            stopCallbacks.push(() => lfo.stop());
          }

          whiteNoise.connect(filter);
          filter.connect(masterGain);
          whiteNoise.start();
          stopCallbacks.push(() => whiteNoise.stop());
        } else if (preset === 'deep') {
          const freqs = [136.1, 140.1, 204.15];
          freqs.forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const oscGain = ctx.createGain();
            osc.type = idx === 2 ? 'triangle' : 'sine';
            osc.frequency.value = f;
            oscGain.gain.value = idx === 2 ? 0.12 : 0.35;
            osc.connect(oscGain);
            oscGain.connect(masterGain);
            osc.start();
            stopCallbacks.push(() => osc.stop());
          });
        }

        ambientCleanupRef.current = () => {
          stopCallbacks.forEach((fn) => {
            try {
              fn();
            } catch {
              // ignore
            }
          });
          try {
            masterGain.disconnect();
          } catch {
            // ignore
          }
        };
      } catch {
        // Web Audio not available or blocked
      }
    },
    [stopAmbientAudio]
  );

  const handleSelectAmbientPreset = (preset: AmbientPresetId) => {
    const next = ambientPreset === preset ? 'off' : preset;
    setAmbientPreset(next);
    startAmbientAudio(next, ambientVolume);
  };

  useEffect(() => {
    if (ambientGainRef.current) {
      ambientGainRef.current.gain.value = Math.max(0.02, Math.min(1, ambientVolume)) * 0.25;
    }
  }, [ambientVolume]);

  useEffect(() => {
    return () => {
      stopAmbientAudio();
    };
  }, [stopAmbientAudio]);

  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;

  useEffect(() => {
    const syncDocFs = () => {
      if (!isPyWebview()) {
        const active = isDocumentFullscreen();
        isFullscreenRef.current = active;
        setIsFullscreen(active);
      }
    };
    document.addEventListener('fullscreenchange', syncDocFs);
    return () => document.removeEventListener('fullscreenchange', syncDocFs);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const state = await toggleNativeOrBrowserFullscreen();
    isFullscreenRef.current = state;
    setIsFullscreen(state);
  }, []);

  const libraryAutoFullscreenRef = useRef(false);
  const viewerAutoFullscreenRef = useRef(false);
  const isPhotoOrAlbumViewerOpen = Boolean(photoLightbox) || albumLightboxOpen;

  useEffect(() => {
    if (isPhotoOrAlbumViewerOpen) {
      if (!viewerAutoFullscreenRef.current) {
        const fsPlan = planAutoFullscreenOnOpen(isFullscreenRef.current || isDocumentFullscreen());
        if (fsPlan.shouldEnterFullscreen) {
          viewerAutoFullscreenRef.current = true;
          isFullscreenRef.current = true;
          setIsFullscreen(true);
          void setNativeOrBrowserFullscreen(true, { persist: false }).then((fs) => {
            isFullscreenRef.current = fs;
            setIsFullscreen(fs);
          });
        }
      }
      return;
    }

    if (viewerAutoFullscreenRef.current) {
      const wasAuto = viewerAutoFullscreenRef.current;
      viewerAutoFullscreenRef.current = false;
      if (
        shouldExitFullscreenOnPlayerClose(
          wasAuto,
          isFullscreenRef.current || isDocumentFullscreen()
        )
      ) {
        isFullscreenRef.current = false;
        setIsFullscreen(false);
        void setNativeOrBrowserFullscreen(false, { persist: false }).then((fs) => {
          isFullscreenRef.current = fs;
          setIsFullscreen(fs);
        });
      }
    }
  }, [isPhotoOrAlbumViewerOpen]);

  const enterLibraryAutoFullscreen = useCallback(() => {
    const fsPlan = planAutoFullscreenOnOpen(isFullscreenRef.current || isDocumentFullscreen());
    if (fsPlan.shouldEnterFullscreen) {
      libraryAutoFullscreenRef.current = true;
      isFullscreenRef.current = true;
      setIsFullscreen(true);
      void setNativeOrBrowserFullscreen(true, { persist: false }).then((fs) => {
        isFullscreenRef.current = fs;
        setIsFullscreen(fs);
      });
    }
  }, []);

  const exitLibraryAutoFullscreenIfNeeded = useCallback(() => {
    const wasAutoByLibrary = libraryAutoFullscreenRef.current;
    libraryAutoFullscreenRef.current = false;
    if (!wasAutoByLibrary) return;
    if (
      shouldExitFullscreenOnPlayerClose(
        wasAutoByLibrary,
        isFullscreenRef.current || isDocumentFullscreen()
      )
    ) {
      isFullscreenRef.current = false;
      setIsFullscreen(false);
      void setNativeOrBrowserFullscreen(false, { persist: false }).then((fs) => {
        isFullscreenRef.current = fs;
        setIsFullscreen(fs);
      });
    }
  }, []);

  const isLibraryWindowActive =
    shouldAutoFullscreenWindow(activeNavTab) || shouldAutoFullscreenWindow(maximizedWindowId);

  useEffect(() => {
    if (!isLibraryWindowActive && libraryAutoFullscreenRef.current) {
      exitLibraryAutoFullscreenIfNeeded();
    }
  }, [isLibraryWindowActive, exitLibraryAutoFullscreenIfNeeded]);

  const closeFullscreenMedia = useCallback(
    (media: {
      returnToAlbumOnClose?: boolean;
      autoEnteredFullscreen?: boolean;
    } | null) => {
      const shouldReturnToAlbum = Boolean(media?.returnToAlbumOnClose);
      const shouldExitFs = shouldExitFullscreenOnPlayerClose(
        media?.autoEnteredFullscreen,
        isFullscreenRef.current || isDocumentFullscreen()
      );
      setAuthorizedCinemaVideo(null);
      setCinemaSessionActive(false);
      stopAllCinemaVideos(null, { pauseAudioEngine: true });
      purgeMediaMemoryCache(cinemaModalRef.current);
      notifyServerStopMediaStreams();
      setFullscreenMedia(null);
      setExternalVideoQueue(null);
      if (shouldExitFs) {
        isFullscreenRef.current = false;
        setIsFullscreen(false);
        void setNativeOrBrowserFullscreen(false, { persist: false }).then((fs) => {
          isFullscreenRef.current = fs;
          setIsFullscreen(fs);
        });
      }
      if (shouldReturnToAlbum && activeNavTab === 'HOME') {
        setActiveNavTab('win-album');
        setMaximizedWindowId(null);
        setFocusedWindowId('win-album');
      }
    },
    [activeNavTab]
  );

  const sortedVisibleWindows = useMemo(
    () =>
      db.windows
        .filter(
          (w) =>
            w.visible &&
            w.id !== 'win-stremio' &&
            String(w.builtinId || '') !== 'stremio' &&
            w.id !== 'win-tasks' &&
            String(w.builtinId || '') !== 'tasks'
        )
        .sort((a, b) => a.order - b.order),
    [db.windows]
  );

  // Global keyboard shortcuts:
  // Ctrl+K (Command Palette), Ctrl+N (New Note), Alt+1..5 (Windows), Alt+6 (Planner), Alt+0 (Home), ? / Ctrl+/, F11, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      const keyLower = e.key.toLowerCase();
      const code = e.code;

      if ((e.ctrlKey || e.metaKey) && (keyLower === 'k' || code === 'KeyK')) {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        setCommandSelectedIndex(0);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (keyLower === 's' || code === 'KeyS')) {
        e.preventDefault();
        const contextualTab = resolveSettingsTabForContext(activeNavTab, maximizedWindowId);
        setAdminInitialTab(contextualTab);
        setAdminModalOpen((v) => !v);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (e.key === ',' || code === 'Comma')) {
        e.preventDefault();
        const contextualTab = resolveSettingsTabForContext(activeNavTab, maximizedWindowId);
        setAdminInitialTab(contextualTab);
        setAdminModalOpen((v) => !v);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (keyLower === 'n' || code === 'KeyN')) {
        e.preventDefault();
        if (activeNavTab === 'PLANNER') {
          setActiveNavTab('win-notes');
        }
        setFocusedWindowId('win-notes');
        setNoteCreateTrigger((c) => c + 1);
        return;
      }

      if (
        ((e.ctrlKey || e.metaKey) && (e.key === '/' || code === 'Slash')) ||
        (!isTyping && (e.key === '?' || e.key === '؟'))
      ) {
        e.preventDefault();
        setShortcutsModalOpen((v) => !v);
        return;
      }

      if (e.altKey && (e.key === '0' || code === 'Digit0')) {
        e.preventDefault();
        exitLibraryAutoFullscreenIfNeeded();
        setActiveNavTab('HOME');
        setMaximizedWindowId(null);
        return;
      }

      const altDigitMatch = code.match(/^Digit([1-5])$/);
      const digitFromKey = ['1', '2', '3', '4', '5'].includes(e.key) ? e.key : altDigitMatch?.[1];
      if (e.altKey && digitFromKey) {
        const idx = parseInt(digitFromKey, 10) - 1;
        const targetWin = sortedVisibleWindows[idx];
        if (targetWin) {
          e.preventDefault();
          if (shouldAutoFullscreenWindow(targetWin.id)) {
            enterLibraryAutoFullscreen();
          } else {
            exitLibraryAutoFullscreenIfNeeded();
          }
          setActiveNavTab(targetWin.id);
          setMaximizedWindowId(null);
          setFocusedWindowId(targetWin.id);
        }
        return;
      }

      if (e.altKey && (e.key === '6' || code === 'Digit6')) {
        e.preventDefault();
        exitLibraryAutoFullscreenIfNeeded();
        setActiveNavTab('PLANNER');
        setMaximizedWindowId(null);
        return;
      }

      if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullscreen();
        return;
      }

      if (e.key === 'Escape') {
        if (e.defaultPrevented) return;
        if (adminModalOpen) {
          setAdminModalOpen(false);
        } else if (ambientPopoverOpen) {
          setAmbientPopoverOpen(false);
        } else if (focusZenOpen) {
          setFocusZenOpen(false);
        } else if (shortcutsModalOpen) {
          setShortcutsModalOpen(false);
        } else if (commandPaletteOpen) {
          setCommandPaletteOpen(false);
        } else if (scratchpadOpen) {
          setScratchpadOpen(false);
        } else if (photoLightbox) {
          const wasExternal = Boolean(externalPhotoGallery);
          setPhotoLightbox(null);
          setExternalPhotoGallery(null);
          if (!wasExternal && activeNavTab === 'HOME') {
            setActiveNavTab('win-album');
            setMaximizedWindowId(null);
            setFocusedWindowId('win-album');
          }
        } else if (videoEditorTarget) {
          setVideoEditorTarget(null);
        } else if (fullscreenMedia) {
          closeFullscreenMedia(fullscreenMedia);
        } else if (maximizedWindowId) {
          if (shouldAutoFullscreenWindow(maximizedWindowId)) {
            exitLibraryAutoFullscreenIfNeeded();
          }
          setMaximizedWindowId(null);
        } else if (activeNavTab !== 'HOME') {
          if (shouldAutoFullscreenWindow(activeNavTab)) {
            exitLibraryAutoFullscreenIfNeeded();
          }
          setActiveNavTab('HOME');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleToggleFullscreen,
    closeFullscreenMedia,
    enterLibraryAutoFullscreen,
    exitLibraryAutoFullscreenIfNeeded,
    adminModalOpen,
    photoLightbox,
    externalPhotoGallery,
    videoEditorTarget,
    fullscreenMedia,
    focusZenOpen,
    commandPaletteOpen,
    shortcutsModalOpen,
    scratchpadOpen,
    ambientPopoverOpen,
    maximizedWindowId,
    activeNavTab,
    sortedVisibleWindows,
  ]);

  // Close open popovers cleanly when clicking anywhere outside
  useEffect(() => {
    if (!ambientPopoverOpen && !scratchpadOpen) {
      return;
    }
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (ambientPopoverOpen && ambientPopoverRef.current && !ambientPopoverRef.current.contains(target)) {
        setAmbientPopoverOpen(false);
      }
      if (scratchpadOpen && scratchpadRef.current && !scratchpadRef.current.contains(target)) {
        setScratchpadOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [ambientPopoverOpen, scratchpadOpen]);

  const updateDb = useCallback((updater: (prev: NexusDatabase) => NexusDatabase) => {
    setDb((prev) => updater(prev));
  }, []);

  // Stabilized callbacks so sibling memoized windows don't re-render when typing in one window
  const handleChangeNotes = useCallback(
    (notes: NoteItem[]) => updateDb((prev) => ({ ...prev, notes })),
    [updateDb]
  );
  const handleChangeMedia = useCallback(
    (mediaItems: MediaItem[]) => updateDb((prev) => ({ ...prev, mediaItems })),
    [updateDb]
  );
  const handleChangeAlbumConfig = useCallback(
    (albumConfig: AlbumConfig) => updateDb((prev) => ({ ...prev, albumConfig })),
    [updateDb]
  );
  const handleChangeTasks = useCallback(
    (tasks: TaskItem[]) => updateDb((prev) => ({ ...prev, tasks })),
    [updateDb]
  );
  const handleChangeGoals = useCallback(
    (annualGoals: AnnualGoal[]) => updateDb((prev) => ({ ...prev, annualGoals })),
    [updateDb]
  );
  const handleChangeBooks = useCallback(
    (books: BookItem[]) => updateDb((prev) => ({ ...prev, books })),
    [updateDb]
  );
  const handleChangeEpisodes = useCallback(
    (tvEpisodes: TvEpisode[]) => updateDb((prev) => ({ ...prev, tvEpisodes })),
    [updateDb]
  );
  const handleChangeHabits = useCallback(
    (habits: HabitItem[]) => updateDb((prev) => ({ ...prev, habits })),
    [updateDb]
  );
  const handleChangeEvents = useCallback(
    (calendarEvents: CalendarEvent[]) => updateDb((prev) => ({ ...prev, calendarEvents })),
    [updateDb]
  );
  const handleChangeFinance = useCallback(
    (financeEntries: FinanceEntry[]) => updateDb((prev) => ({ ...prev, financeEntries })),
    [updateDb]
  );
  const handleChangeMangaProjects = useCallback(
    (mangaProjects: MangaProject[]) => updateDb((prev) => ({ ...prev, mangaProjects })),
    [updateDb]
  );
  const handleChangeAudioTracks = useCallback(
    (audioTracks: AudioTrackItem[]) => updateDb((prev) => ({ ...prev, audioTracks })),
    [updateDb]
  );
  const handleChangeAudioSortMode = useCallback(
    (audioSortMode: 'newest' | 'oldest' | 'custom') =>
      updateDb((prev) => ({ ...prev, audioSortMode })),
    [updateDb]
  );
  const handleChangeAudioCustomOrder = useCallback(
    (audioCustomOrder: string[]) =>
      updateDb((prev) => ({ ...prev, audioCustomOrder })),
    [updateDb]
  );
  const handleUpdateFullscreenProgress = useCallback(
    (
      target: { episodeId?: string; originalPath?: string; url?: string },
      currentTime: number,
      duration: number
    ) => {
      const sec = Math.floor(currentTime);
      if (sec < 2) return;
      const finished = duration > 60 && currentTime / duration >= 0.92;
      const normPath = (target.originalPath || '').toLowerCase();
      const normUrl = target.url || '';
      updateDb((prev) => {
        let epChanged = false;
        const nextEpisodes = prev.tvEpisodes.map((ep) => {
          const matches =
            (target.episodeId && ep.id === target.episodeId) ||
            (normPath && (ep.originalPath || '').toLowerCase() === normPath) ||
            (normUrl && ep.objectUrl === normUrl);
          if (!matches) return ep;
          const durRounded = duration > 0 ? Math.round(duration) : undefined;
          const nextDur = durRounded ?? ep.durationSec;
          if (
            (ep.resumeTime || 0) === sec &&
            (ep.durationSec || 0) === (nextDur || 0) &&
            (!finished || ep.watched)
          ) {
            return ep;
          }
          epChanged = true;
          return {
            ...ep,
            resumeTime: sec,
            durationSec: nextDur,
            watched: finished ? true : ep.watched,
          };
        });

        let histChanged = false;
        const nextHistory = (prev.playedVideoHistory || []).map((pv) => {
          const matches =
            (normPath && (pv.originalPath || '').toLowerCase() === normPath) ||
            (normUrl && pv.url === normUrl);
          if (!matches) return pv;
          if ((pv.resumeTime || 0) === sec) return pv;
          histChanged = true;
          return {
            ...pv,
            resumeTime: sec,
            durationSec: duration > 0 ? Math.floor(duration) : pv.durationSec,
          };
        });

        if (!epChanged && !histChanged) return prev;
        return {
          ...prev,
          tvEpisodes: epChanged ? nextEpisodes : prev.tvEpisodes,
          playedVideoHistory: histChanged ? nextHistory : prev.playedVideoHistory,
        };
      });
    },
    [updateDb]
  );
  const handleSelectMangaProjectId = useCallback(
    (projectId: string) => updateDb((prev) => ({ ...prev, lastMangaProjectId: projectId })),
    [updateDb]
  );
  const handleActiveBookChange = useCallback(
    (bookId: string | null) => {
      if (!bookId) return;
      updateDb((prev) => (prev.lastBookId === bookId ? prev : { ...prev, lastBookId: bookId }));
    },
    [updateDb]
  );
  const handleUpdateCustomWindow = useCallback(
    (updated: WindowConfigItem) =>
      updateDb((prev) => ({
        ...prev,
        windows: prev.windows.map((w) => (w.id === updated.id ? updated : w)),
      })),
    [updateDb]
  );

  const handleEnterAlbumWindow = useCallback(() => {
    setActiveNavTab('win-album');
    setMaximizedWindowId(null);
  }, []);

  const showVaultToast = useCallback((msg: string, durationMs = 3000) => {
    setVaultToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setVaultToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleMediaMemoryPurged = useCallback(() => {
    showVaultToast('تم مسح الذاكرة المؤقتة للصور والفيديوهات لتسريع التطبيق', 2800);
  }, [showVaultToast]);

  const recordVideoPlayback = useCallback(
    (entry: {
      title: string;
      url: string;
      originalPath?: string;
      subtitle?: string;
      source: 'series' | 'album' | 'other';
    }) => {
      audioEngineRef.current?.pause();
      if (!entry.url && !entry.originalPath) return;
      updateDb((prev) => ({
        ...prev,
        playedVideoHistory: recordPlayedVideoHistory(prev.playedVideoHistory || [], {
          title: entry.title,
          url: entry.url,
          originalPath: entry.originalPath,
          showName: entry.subtitle,
          sourceType: entry.source === 'other' ? 'custom' : entry.source,
        }),
      }));
    },
    [updateDb]
  );

  const enterCinemaAutoFullscreen = useCallback((): boolean => {
    const fsPlan = planAutoFullscreenOnOpen(isFullscreenRef.current || isDocumentFullscreen());
    if (fsPlan.shouldEnterFullscreen) {
      isFullscreenRef.current = true;
      setIsFullscreen(true);
      void setNativeOrBrowserFullscreen(true, { persist: false }).then((fs) => {
        isFullscreenRef.current = fs;
        setIsFullscreen(fs);
      });
    }
    return fsPlan.enteredAutomatically;
  }, []);

  const handleOpenMediaFullscreen = useCallback(
    (title: string, url: string, originalPath?: string, mediaId?: string) => {
      audioEngineRef.current?.pause();
      stopAllCinemaVideos(null, { pauseAudioEngine: true });
      setCinemaSessionActive(true);
      const autoFs = enterCinemaAutoFullscreen();
      recordVideoPlayback({ title, url, originalPath, source: 'album' });
      setFullscreenMedia({
        title,
        url,
        originalPath,
        albumMediaId: mediaId,
        mediaSource: 'album',
        isIframe: false,
        autoEnteredFullscreen: autoFs,
      });
    },
    [enterCinemaAutoFullscreen, recordVideoPlayback]
  );

  const handleOpenSeriesFullscreen = useCallback(
    (
      title: string,
      url: string,
      subtitle?: string,
      originalPath?: string,
      episodeId?: string,
      initialTime?: number
    ) => {
      audioEngineRef.current?.pause();
      stopAllCinemaVideos(null, { pauseAudioEngine: true });
      setCinemaSessionActive(true);
      const autoFs = enterCinemaAutoFullscreen();
      if (episodeId) {
        updateDb((prev) => ({ ...prev, lastEpisodeId: episodeId }));
      }
      recordVideoPlayback({ title, url, subtitle, originalPath, source: 'series' });
      setFullscreenMedia({
        title,
        url,
        subtitle,
        originalPath,
        episodeId,
        mediaSource: 'series',
        initialTime: initialTime || 0,
        isIframe: false,
        autoEnteredFullscreen: autoFs,
      });
    },
    [enterCinemaAutoFullscreen, recordVideoPlayback, updateDb]
  );

  const enterViewerAutoFullscreen = useCallback((): boolean => {
    if (viewerAutoFullscreenRef.current) return true;
    const fsPlan = planAutoFullscreenOnOpen(isFullscreenRef.current || isDocumentFullscreen());
    if (fsPlan.shouldEnterFullscreen) {
      viewerAutoFullscreenRef.current = true;
      isFullscreenRef.current = true;
      setIsFullscreen(true);
      void setNativeOrBrowserFullscreen(true, { persist: false }).then((fs) => {
        isFullscreenRef.current = fs;
        setIsFullscreen(fs);
      });
    }
    return fsPlan.enteredAutomatically;
  }, []);

  const handleOpenCustomFullscreen = useCallback(
    (title: string, url: string, subtitle?: string, isIframe?: boolean) => {
      let autoFs = false;
      if (!isIframe) {
        audioEngineRef.current?.pause();
        stopAllCinemaVideos(null, { pauseAudioEngine: true });
        setCinemaSessionActive(true);
        autoFs = enterCinemaAutoFullscreen();
        recordVideoPlayback({ title, url, subtitle, source: 'other' });
      }
      setFullscreenMedia({
        title,
        url,
        subtitle,
        mediaSource: 'other',
        isIframe,
        autoEnteredFullscreen: autoFs,
      });
    },
    [enterCinemaAutoFullscreen, recordVideoPlayback]
  );

  const openSettingsTab = useCallback((tab: SettingsTabId) => {
    setAdminInitialTab(tab);
    setAdminModalOpen(true);
  }, []);

  const handleOpenAlbumSettings = useCallback(() => {
    openSettingsTab('album');
  }, [openSettingsTab]);

  const handleOpenLibrarySettings = useCallback(() => {
    openSettingsTab('library');
  }, [openSettingsTab]);

  const handleOpenSeriesSettings = useCallback(() => {
    openSettingsTab('series');
  }, [openSettingsTab]);

  const handleOpenMusicSettings = useCallback(() => {
    openSettingsTab('music');
  }, [openSettingsTab]);

  const handleRescanMediaWatched = useCallback(async () => {
    const res = await rescanWatchedFolders('media', dbRef.current);
    if (res.success) {
      updateDb((prev) => ({
        ...prev,
        mediaItems: res.mediaItems ?? prev.mediaItems,
      }));
    }
    showVaultToast(res.message || 'تمت مزامنة مجلدات الألبوم');
    return res;
  }, [showVaultToast, updateDb]);

  const handleRescanBooksWatched = useCallback(async () => {
    const res = await rescanWatchedFolders('books', dbRef.current);
    if (res.success) {
      updateDb((prev) => ({
        ...prev,
        books: res.books ?? prev.books,
      }));
    }
    showVaultToast(res.message || 'تمت مزامنة مجلدات المكتبة');
    return res;
  }, [showVaultToast, updateDb]);

  const handleRescanTvWatched = useCallback(async () => {
    const res = await rescanWatchedFolders('tv', dbRef.current);
    if (res.success) {
      updateDb((prev) => ({
        ...prev,
        tvEpisodes: res.tvEpisodes ?? prev.tvEpisodes,
      }));
    }
    showVaultToast(res.message || 'تمت مزامنة مجلدات المسلسلات');
    return res;
  }, [showVaultToast, updateDb]);

  const handleRescanMusicWatched = useCallback(async () => {
    const res = await rescanWatchedFolders('music', dbRef.current);
    if (res.success) {
      updateDb((prev) => ({
        ...prev,
        audioTracks: res.audioTracks ?? prev.audioTracks,
      }));
    }
    showVaultToast(res.message || 'تمت مزامنة مجلدات الموسيقى');
    return res;
  }, [showVaultToast, updateDb]);

  // Automatic background synchronization every time the user enters any full window (Series, Album, Library, Music, Notes)
  const inFlightAutoSyncRef = useRef<Set<string>>(new Set());
  const lastAutoSyncedWindowRef = useRef<string | null>(null);

  const autoSyncWindowOnEnter = useCallback(
    async (windowId: string) => {
      const matchedWin = (dbRef.current.windows || []).find((w) => w.id === windowId);
      const target =
        resolveAutoSyncTargetForWindow(windowId) ||
        resolveAutoSyncTargetForWindow(matchedWin?.builtinId);
      if (!target) return;
      if (inFlightAutoSyncRef.current.has(target)) return;
      inFlightAutoSyncRef.current.add(target);
      try {
        if (target === 'notes') {
          const status = await getNotesSyncStatus();
          if (!status?.syncFolder) return;
          const res = await syncNotesFolderAction({
            action: 'sync_now',
            notes: dbRef.current.notes,
          });
          if (res.success && Array.isArray(res.notes)) {
            updateDb((prev) => ({
              ...prev,
              notes: res.notes ?? prev.notes,
            }));
            const addedCount = (res.stats?.added || 0) + (res.stats?.updated || 0);
            const toast = formatAutoSyncResultToast('notes', { added: addedCount });
            if (toast) showVaultToast(toast, 2800);
          }
          return;
        }

        const res = await rescanWatchedFolders(target, dbRef.current);
        if (!res.success) return;

        if (target === 'media' && Array.isArray(res.mediaItems)) {
          updateDb((prev) => ({ ...prev, mediaItems: res.mediaItems ?? prev.mediaItems }));
        } else if (target === 'tv' && Array.isArray(res.tvEpisodes)) {
          updateDb((prev) => ({ ...prev, tvEpisodes: res.tvEpisodes ?? prev.tvEpisodes }));
        } else if (target === 'books' && Array.isArray(res.books)) {
          updateDb((prev) => ({ ...prev, books: res.books ?? prev.books }));
        } else if (target === 'music' && Array.isArray(res.audioTracks)) {
          updateDb((prev) => ({ ...prev, audioTracks: res.audioTracks ?? prev.audioTracks }));
        }

        const rawCategoryStats = res.stats?.[target];
        const categoryStats =
          rawCategoryStats && typeof rawCategoryStats === 'object'
            ? (rawCategoryStats as { added?: number; moved?: number; removed?: number })
            : null;
        const toast = formatAutoSyncResultToast(target, categoryStats);
        if (toast) {
          showVaultToast(toast, 2800);
        }
      } catch {
        // Silent background fallback if local backend is temporarily unreachable
      } finally {
        inFlightAutoSyncRef.current.delete(target);
      }
    },
    [showVaultToast, updateDb]
  );

  const activeFullWindowId =
    activeNavTab !== 'HOME' && activeNavTab !== 'PLANNER'
      ? activeNavTab
      : maximizedWindowId || null;

  useEffect(() => {
    if (!isLoaded) return;
    if (!activeFullWindowId) {
      lastAutoSyncedWindowRef.current = null;
      return;
    }
    if (lastAutoSyncedWindowRef.current === activeFullWindowId) return;
    lastAutoSyncedWindowRef.current = activeFullWindowId;
    void autoSyncWindowOnEnter(activeFullWindowId);
  }, [activeFullWindowId, isLoaded, autoSyncWindowOnEnter]);

  const handleSyncVault = async () => {
    setAdminInitialTab('system');
    setAdminModalOpen(true);
    await saveDatabaseToStorage(db);
    showVaultToast(
      `مسار قاعدة البيانات النشط: ${db.vaultPath || db.vaultLabel || 'Life_OS'}`
    );
  };

  const handleConvertScratchpadToNote = () => {
    const text = (db.quickScratchpad || '').trim();
    if (!text) return;
    const lines = text.split('\n').filter((l) => l.trim().length > 0);
    const created = createNewNote(lines[0]?.slice(0, 45) || '', []);
    created.blocks = lines.map((line, i) => ({
      id: `b-scratch-${Date.now()}-${i}`,
      type: 'p',
      content: line,
    }));
    updateDb((prev) => ({
      ...prev,
      notes: [created, ...prev.notes],
      quickScratchpad: '',
    }));
    setScratchpadOpen(false);
    setFocusedWindowId('win-notes');
    setExternalSelectNote({ id: created.id, nonce: Date.now() });
    showVaultToast('تم تحويل المسودة إلى ملاحظة جديدة', 2500);
  };

  const habits = useMemo(() => db.habits || [], [db.habits]);
  const calendarEvents = useMemo(() => db.calendarEvents || [], [db.calendarEvents]);
  const financeEntries = useMemo(() => db.financeEntries || [], [db.financeEntries]);
  const audioTracksList = useMemo(() => db.audioTracks || [], [db.audioTracks]);
  const mangaProjectsList = useMemo(() => db.mangaProjects || [], [db.mangaProjects]);
  const focusStats = useMemo(
    () => normalizeFocusStats(db.focusStats || createDefaultFocusStats(todayIso), todayIso),
    [db.focusStats, todayIso]
  );

  const openFocusMode = useCallback((taskId?: string) => {
    setFocusZenTaskId(taskId || null);
    setFocusZenOpen(true);
  }, []);

  const handleCompleteFocusSession = useCallback(
    (minutes: number) => {
      updateDb((prev) => {
        const cur = normalizeFocusStats(prev.focusStats, todayIso);
        return {
          ...prev,
          focusStats: {
            ...cur,
            date: todayIso,
            sessionsToday: cur.sessionsToday + 1,
            minutesToday: cur.minutesToday + minutes,
            totalMinutes: cur.totalMinutes + minutes,
          },
        };
      });
      showVaultToast(`أحسنت! تم تسجيل جلسة تركيز (${minutes} دقيقة)`, 2800);
    },
    [todayIso, updateDb, showVaultToast]
  );

  const handleCompleteTaskFromZen = useCallback(
    (taskId: string, minutesElapsed: number) => {
      updateDb((prev) => {
        const cur = normalizeFocusStats(prev.focusStats, todayIso);
        const { nextTasks } = toggleTaskWithRecurrence(prev.tasks, taskId, todayIso);
        return {
          ...prev,
          tasks: nextTasks,
          focusStats: {
            ...cur,
            date: todayIso,
            sessionsToday: cur.sessionsToday + 1,
            minutesToday: cur.minutesToday + minutesElapsed,
            totalMinutes: cur.totalMinutes + minutesElapsed,
          },
        };
      });
      setFocusZenOpen(false);
      showVaultToast(`تم إنجاز المهمة وتسجيل ${minutesElapsed} دقيقة تركيز`, 3000);
    },
    [todayIso, updateDb, showVaultToast]
  );

  const handleChangeFocusCapacity = useCallback(
    (capacityMin: number) => {
      updateDb((prev) => {
        const cur = normalizeFocusStats(prev.focusStats, todayIso);
        return {
          ...prev,
          focusStats: { ...cur, dailyCapacityMin: capacityMin },
        };
      });
    },
    [todayIso, updateDb]
  );

  const handleSendNoteTodoToTask = useCallback(
    (rawTitle: string, noteId: string) => {
      const parsed = parseNaturalTaskInput(rawTitle, todayIso);
      const created = buildTaskItem({
        title: parsed.title,
        selectedDay: parsed.day || 'السبت',
        scope: parsed.scope || 'الأسبوع',
        priority: parsed.priority || 'normal',
        dueDate: parsed.dueDate,
        scheduledTime: parsed.scheduledTime,
        durationMin: parsed.durationMin,
        recurrence: parsed.recurrence,
        evening: parsed.evening,
        sourceNoteId: noteId,
      });
      if (!created) return;
      updateDb((prev) => ({
        ...prev,
        tasks: [created, ...prev.tasks],
      }));
      showVaultToast(`تم إرسال "${created.title}" إلى مهام الأسبوع`, 2600);
    },
    [todayIso, updateDb, showVaultToast]
  );

  const isPlannerView = activeNavTab === 'PLANNER';
  const displayedWindows =
    activeNavTab === 'HOME'
      ? maximizedWindowId
        ? sortedVisibleWindows.filter((w) => w.id === maximizedWindowId)
        : sortedVisibleWindows
      : isPlannerView
      ? []
      : sortedVisibleWindows.filter((w) => w.id === activeNavTab);

  const isSingleWindowView =
    (activeNavTab !== 'HOME' && !isPlannerView) || Boolean(maximizedWindowId);

  // Quick live KPI stats for Overview & Sidebar badges
  const pulseStats = useMemo(() => {
    const completedTasks = db.tasks.filter((t) => t.completed).length;
    const totalTasks = db.tasks.length;
    const taskRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const habitsDoneToday = habits.filter((h) => h.completedDates.includes(todayIso)).length;
    const bestStreak = habits.reduce(
      (max, h) => Math.max(max, calculateHabitStreak(h.completedDates, todayIso)),
      0
    );
    const todayEventsCount = calendarEvents.filter((e) => e.date === todayIso && !e.completed).length;
    const finSummary = computeFinanceSummary(financeEntries);
    return {
      notesCount: db.notes.length,
      mediaCount: db.mediaItems.length,
      tasksLabel: `${completedTasks}/${totalTasks}`,
      taskRate,
      booksCount: db.books.length,
      episodesCount: db.tvEpisodes.length,
      habitsDoneToday,
      habitsTotal: habits.length,
      bestStreak,
      todayEventsCount,
      netBalance: finSummary.netBalance,
    };
  }, [db.notes.length, db.mediaItems.length, db.tasks, db.books.length, db.tvEpisodes.length, habits, calendarEvents, financeEntries, todayIso]);

  // Global Command Palette Search Results & Quick Actions
  const globalSearchResults = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    const results: {
      id: string;
      title: string;
      subtitle: string;
      category: string;
      accent: string;
      action: () => void;
    }[] = [];

    if (!q) {
      results.push({
        id: 'act-focus-zen',
        title: 'بدء وضع التركيز العميق (Deep Focus)',
        subtitle: 'مؤقت تركيز بملء الشاشة مع قائمة المهام والأجواء الصوتية',
        category: 'إنتاجية',
        accent: '#10b981',
        action: () => {
          setCommandPaletteOpen(false);
          openFocusMode();
        },
      });
      results.push({
        id: 'act-today-ritual',
        title: 'اليوم والتوقيت: تخطيط الجدول الزمني وطاقة اليوم',
        subtitle: 'توزيع المهام بالساعات وتحديد مهام المساء',
        category: 'اليوم',
        accent: '#38bdf8',
        action: () => {
          setPlannerTab('today');
          setActiveNavTab('PLANNER');
          setMaximizedWindowId(null);
          setCommandPaletteOpen(false);
        },
      });
      results.push({
        id: 'act-new-note',
        title: 'إنشاء ملاحظة جديدة فوراً (Ctrl+N)',
        subtitle: 'يفتح دفتر الملاحظات ويبدأ بصفحة فارغة جاهزة للكتابة',
        category: 'أمر سريع',
        accent: '#6366f1',
        action: () => {
          setCommandPaletteOpen(false);
          if (activeNavTab === 'PLANNER') setActiveNavTab('win-notes');
          setFocusedWindowId('win-notes');
          setNoteCreateTrigger((c) => c + 1);
        },
      });
      results.push({
        id: 'act-planner',
        title: 'التخطيط والحياة: العادات والتقويم والميزانية ومصفوفة الأولويات',
        subtitle: 'اختصار لوحة المفاتيح: Alt+6',
        category: 'مساحة شاملة',
        accent: '#94a3b8',
        action: () => {
          setActiveNavTab('PLANNER');
          setMaximizedWindowId(null);
          setCommandPaletteOpen(false);
        },
      });
      results.push({
        id: 'act-eisenhower',
        title: 'مصفوفة الأولويات (أيزنهاور)',
        subtitle: 'ترتيب المهام حسب الأهمية والاستعجال',
        category: 'إنتاجية',
        accent: '#38bdf8',
        action: () => {
          setPlannerTab('matrix');
          setActiveNavTab('PLANNER');
          setMaximizedWindowId(null);
          setCommandPaletteOpen(false);
        },
      });
      sortedVisibleWindows.forEach((w, idx) => {
        results.push({
          id: `win-jump-${w.id}`,
          title: `الانتقال إلى ${w.title}`,
          subtitle: `اختصار لوحة المفاتيح: Alt+${idx + 1}`,
          category: 'تصفح النوافذ',
          accent: w.accentColor,
          action: () => {
            if (shouldAutoFullscreenWindow(w.id)) {
              enterLibraryAutoFullscreen();
            } else {
              exitLibraryAutoFullscreenIfNeeded();
            }
            setActiveNavTab(w.id);
            setMaximizedWindowId(null);
            setFocusedWindowId(w.id);
            setCommandPaletteOpen(false);
          },
        });
      });
      return results;
    }

    const mathResult = evaluateQuickMath(globalSearchQuery);
    if (mathResult !== null) {
      results.push({
        id: 'calc-math-result',
        title: `= ${mathResult}`,
        subtitle: 'حاسبة فورية — اضغط Enter لنسخ النتيجة',
        category: 'حاسبة',
        accent: '#10b981',
        action: () => {
          navigator.clipboard?.writeText(mathResult).catch(() => {});
          showVaultToast(`تم نسخ النتيجة: ${mathResult}`, 2200);
          setCommandPaletteOpen(false);
        },
      });
    }

    for (const n of db.notes) {
      if (
        (n.title || '').toLowerCase().includes(q) ||
        (n.subtitle || '').toLowerCase().includes(q) ||
        n.blocks.some((b) => (b.content || '').toLowerCase().includes(q))
      ) {
        results.push({
          id: `n-${n.id}`,
          title: n.title || n.subtitle || 'ملاحظة بدون عنوان',
          subtitle: n.subtitle || 'ملاحظة',
          category: 'الملاحظات',
          accent: '#6366f1',
          action: () => {
            setExternalSelectNote({ id: n.id, nonce: Date.now() });
            setActiveNavTab('win-notes');
            setMaximizedWindowId(null);
            setCommandPaletteOpen(false);
          },
        });
      }
    }
    for (const t of db.tasks) {
      if ((t.title || '').toLowerCase().includes(q)) {
        results.push({
          id: `t-${t.id}`,
          title: t.title,
          subtitle: `${t.day} • ${t.completed ? 'مكتملة' : 'قيد التنفيذ'}`,
          category: 'المهام (داخل الملاحظات)',
          accent: '#10b981',
          action: () => {
            setTaskFocusTrigger((c) => c + 1);
            navigateTo('win-notes');
            setCommandPaletteOpen(false);
          },
        });
      }
    }
    for (const h of habits) {
      if ((h.title || '').toLowerCase().includes(q)) {
        results.push({
          id: `h-${h.id}`,
          title: h.title,
          subtitle: `عادة يومية • ${h.category}`,
          category: 'العادات',
          accent: '#60a5fa',
          action: () => {
            setPlannerTab('habits');
            setActiveNavTab('PLANNER');
            setCommandPaletteOpen(false);
          },
        });
      }
    }
    for (const ev of calendarEvents) {
      if ((ev.title || '').toLowerCase().includes(q)) {
        results.push({
          id: `ev-${ev.id}`,
          title: ev.title,
          subtitle: `${ev.date}${ev.time ? ` • ${ev.time}` : ''}`,
          category: 'التقويم',
          accent: '#38bdf8',
          action: () => {
            setPlannerTab('calendar');
            setActiveNavTab('PLANNER');
            setCommandPaletteOpen(false);
          },
        });
      }
    }
    for (const fin of financeEntries) {
      if ((fin.title || '').toLowerCase().includes(q)) {
        results.push({
          id: `fin-${fin.id}`,
          title: fin.title,
          subtitle: `${fin.type === 'income' ? '+' : '-'}${fin.amount.toLocaleString()} • ${fin.date}`,
          category: 'الميزانية',
          accent: '#94a3b8',
          action: () => {
            setPlannerTab('finance');
            setActiveNavTab('PLANNER');
            setCommandPaletteOpen(false);
          },
        });
      }
    }
    for (const b of db.books) {
      if ((b.title || '').toLowerCase().includes(q)) {
        results.push({
          id: `b-${b.id}`,
          title: b.title,
          subtitle: `${b.author || 'كتاب'} • ${b.progress}%`,
          category: 'المكتبة',
          accent: '#f59e0b',
          action: () => {
            enterLibraryAutoFullscreen();
            updateDb((prev) => ({ ...prev, lastBookId: b.id }));
            setExternalOpenBook({ id: b.id, nonce: Date.now() });
            setActiveNavTab('win-library');
            setMaximizedWindowId(null);
            setCommandPaletteOpen(false);
          },
        });
      }
    }
    for (const ep of db.tvEpisodes) {
      if (
        (ep.title || '').toLowerCase().includes(q) ||
        (ep.showName || '').toLowerCase().includes(q) ||
        (ep.fileName || '').toLowerCase().includes(q)
      ) {
        results.push({
          id: `ep-${ep.id}`,
          title: `${ep.showName} — ${ep.title}`,
          subtitle: ep.fileSize,
          category: 'المسلسلات',
          accent: '#f43f5e',
          action: () => {
            audioEngineRef.current?.pause();
            stopAllCinemaVideos(null, { pauseAudioEngine: true });
            setCinemaSessionActive(true);
            const fsPlan = planAutoFullscreenOnOpen(
              isFullscreenRef.current || isDocumentFullscreen()
            );
            if (fsPlan.shouldEnterFullscreen) {
              isFullscreenRef.current = true;
              setIsFullscreen(true);
              void setNativeOrBrowserFullscreen(true, { persist: false }).then((fs) => {
                isFullscreenRef.current = fs;
                setIsFullscreen(fs);
              });
            }
            updateDb((prev) => ({ ...prev, lastEpisodeId: ep.id }));
            recordVideoPlayback({
              title: `${ep.showName} — ${ep.title}`,
              url: ep.objectUrl,
              subtitle: ep.subtitleUrl,
              originalPath: ep.originalPath,
              source: 'series',
            });
            setFullscreenMedia({
              title: `${ep.showName} — ${ep.title}`,
              url: ep.objectUrl,
              subtitle: ep.subtitleUrl,
              originalPath: ep.originalPath,
              episodeId: ep.id,
              mediaSource: 'series',
              initialTime: ep.resumeTime || 0,
              isIframe: false,
              autoEnteredFullscreen: fsPlan.enteredAutomatically,
            });
            setCommandPaletteOpen(false);
          },
        });
      }
    }
    for (const tr of db.audioTracks || []) {
      if (
        (tr.title || '').toLowerCase().includes(q) ||
        (tr.artist || '').toLowerCase().includes(q) ||
        (tr.folder || '').toLowerCase().includes(q)
      ) {
        results.push({
          id: `audio-${tr.id}`,
          title: tr.title,
          subtitle: `${tr.folder} · ${tr.format}`,
          category: 'الموسيقى',
          accent: '#f59e0b',
          action: () => {
            audioEngine.playItem({
              id: tr.id,
              kind: 'music',
              title: tr.title,
              artist: tr.artist || tr.folder,
              subtitle: tr.folder,
              url: tr.objectUrl,
              originalPath: tr.originalPath,
              coverUrl: tr.coverUrl,
              format: tr.format,
              durationSec: tr.durationSec,
              favorite: tr.favorite,
            });
            setActiveNavTab('win-music');
            setMaximizedWindowId(null);
            setCommandPaletteOpen(false);
          },
        });
      }
    }
    for (const mp of db.mangaProjects || []) {
      if (
        (mp.title || '').toLowerCase().includes(q) ||
        (mp.synopsis || '').toLowerCase().includes(q) ||
        mp.chapters.some((c) => (c.title || '').toLowerCase().includes(q))
      ) {
        results.push({
          id: `mp-${mp.id}`,
          title: mp.title,
          subtitle: `${mp.chapters.length} فصول`,
          category: 'القصص',
          accent: '#e2e8f0',
          action: () => {
            updateDb((prev) => ({ ...prev, lastMangaProjectId: mp.id }));
            setActiveNavTab('win-manga');
            setMaximizedWindowId(null);
            setCommandPaletteOpen(false);
          },
        });
      }
    }

    if (mathResult === null && globalSearchQuery.trim().length >= 2) {
      const parsedCmd = parseNaturalTaskInput(globalSearchQuery, todayIso);
      results.push({
        id: 'cmd-quick-create-task',
        title: `إضافة كمهمة ذكية: ${parsedCmd.title}`,
        subtitle:
          parsedCmd.detectedHints.length > 0
            ? `سيُضبط تلقائياً: ${parsedCmd.detectedHints.join(' · ')}`
            : 'إنشاء فوري داخل مهام الأسبوع',
        category: 'إنشاء مهمة',
        accent: '#10b981',
        action: () => {
          const item = buildTaskItem({
            title: parsedCmd.title,
            selectedDay: parsedCmd.day || 'السبت',
            scope: parsedCmd.scope || 'الأسبوع',
            priority: parsedCmd.priority || 'normal',
            dueDate: parsedCmd.dueDate,
            scheduledTime: parsedCmd.scheduledTime,
            durationMin: parsedCmd.durationMin,
            recurrence: parsedCmd.recurrence,
            evening: parsedCmd.evening,
          });
          if (item) {
            updateDb((prev) => ({ ...prev, tasks: [item, ...prev.tasks] }));
            showVaultToast(`تمت إضافة المهمة "${item.title}"`, 2400);
          }
          setGlobalSearchQuery('');
          setCommandPaletteOpen(false);
        },
      });
      results.push({
        id: 'cmd-quick-create-note',
        title: `إنشاء ملاحظة جديدة: ${globalSearchQuery.trim()}`,
        subtitle: 'حفظ في دفتر الملاحظات والانتقال إليه',
        category: 'ملاحظة جديدة',
        accent: '#6366f1',
        action: () => {
          const newNote = createNewNote(globalSearchQuery.trim(), []);
          updateDb((prev) => ({ ...prev, notes: [newNote, ...prev.notes] }));
          setExternalSelectNote({ id: newNote.id, nonce: Date.now() });
          setActiveNavTab('win-notes');
          setMaximizedWindowId(null);
          setGlobalSearchQuery('');
          setCommandPaletteOpen(false);
        },
      });
    }

    return results.slice(0, 18);
  }, [globalSearchQuery, db.notes, db.tasks, db.books, db.tvEpisodes, db.audioTracks, db.mangaProjects, habits, calendarEvents, financeEntries, sortedVisibleWindows, activeNavTab, openFocusMode, todayIso, updateDb, showVaultToast, recordVideoPlayback, enterLibraryAutoFullscreen, exitLibraryAutoFullscreenIfNeeded, audioEngine]);

  const handleContinueWatchingEpisode = useCallback(
    (ep: TvEpisode) => {
      if (fullscreenMediaRef.current && fullscreenMediaRef.current.episodeId === ep.id) {
        return;
      }
      audioEngineRef.current?.pause();
      stopAllCinemaVideos(null, { pauseAudioEngine: true });
      setCinemaSessionActive(true);
      const enteredAuto = enterCinemaAutoFullscreen();
      updateDb((prev) => ({ ...prev, lastEpisodeId: ep.id }));
      const code = `S${String(ep.seasonNumber || 1).padStart(2, '0')}E${String(
        ep.episodeNumber || 1
      ).padStart(2, '0')}`;
      const title = `${ep.showName} — ${code}: ${ep.title}`;
      recordVideoPlayback({
        title,
        url: ep.objectUrl,
        subtitle: ep.subtitleUrl,
        originalPath: ep.originalPath,
        source: 'series',
      });
      setFullscreenMedia({
        title,
        url: ep.objectUrl,
        subtitle: ep.subtitleUrl,
        originalPath: ep.originalPath,
        episodeId: ep.id,
        mediaSource: 'series',
        initialTime: ep.resumeTime || 0,
        isIframe: false,
        autoEnteredFullscreen: enteredAuto,
      });
    },
    [enterCinemaAutoFullscreen, recordVideoPlayback, updateDb]
  );

  const handleContinueReadingBook = useCallback(
    (bookId: string) => {
      enterLibraryAutoFullscreen();
      updateDb((prev) => ({ ...prev, lastBookId: bookId }));
      setExternalOpenBook({ id: bookId, nonce: Date.now() });
      setActiveNavTab('win-library');
      setMaximizedWindowId(null);
    },
    [enterLibraryAutoFullscreen, updateDb]
  );

  const handleOpenHomeNote = useCallback((noteId: string) => {
    setExternalSelectNote({ id: noteId, nonce: Date.now() });
    setActiveNavTab('win-notes');
    setMaximizedWindowId(null);
  }, []);

  const handleQuickCreateHomeNote = useCallback(() => {
    const newNote = createNewNote('', []);
    updateDb((prev) => ({ ...prev, notes: [newNote, ...prev.notes] }));
    setExternalSelectNote({ id: newNote.id, nonce: Date.now() });
    setActiveNavTab('win-notes');
    setMaximizedWindowId(null);
    setFocusedWindowId('win-notes');
  }, [updateDb]);

  const handlePreviewHomeMedia = useCallback(
    (item: MediaItem) => {
      if (item.mediaType === 'video') {
        audioEngineRef.current?.pause();
        stopAllCinemaVideos(null, { pauseAudioEngine: true });
        setCinemaSessionActive(true);
        notifyServerStopMediaStreams();
        const autoFs = enterCinemaAutoFullscreen();
        recordVideoPlayback({
          title: item.title,
          url: item.dataUrl,
          originalPath: item.originalPath,
          source: 'album',
        });
        setFullscreenMedia({
          title: item.title,
          url: item.dataUrl,
          originalPath: item.originalPath,
          albumMediaId: item.id,
          mediaSource: 'album',
          isIframe: false,
          returnToAlbumOnClose: true,
          autoEnteredFullscreen: autoFs,
        });
      } else {
        enterViewerAutoFullscreen();
        setPhotoLightbox(item);
      }
    },
    [enterCinemaAutoFullscreen, enterViewerAutoFullscreen, recordVideoPlayback]
  );

  const handleOpenMangaStudio = useCallback(
    (projectId?: string) => {
      if (projectId) {
        updateDb((prev) => ({ ...prev, lastMangaProjectId: projectId }));
      }
      setActiveNavTab('win-manga');
      setMaximizedWindowId(null);
    },
    [updateDb]
  );

  const handleWidgetDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLElement>, win: WindowConfigItem) => {
      // Entry into Series, Books, Music, Notes, and Album windows is exclusively via their top-left corner button
      if (
        win.builtinId === 'series' ||
        win.builtinId === 'library' ||
        win.builtinId === 'music' ||
        win.builtinId === 'notes' ||
        win.builtinId === 'album'
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const hasInteractiveAncestor = Boolean(
        target?.closest('button, input, textarea, select, a, label, [contenteditable="true"]')
      );
      if (!shouldTriggerWidgetDoubleClick(target?.tagName, hasInteractiveAncestor)) {
        return;
      }
      if (win.builtinId === 'clock') {
        setPlannerTab('today');
        setActiveNavTab('PLANNER');
        setMaximizedWindowId(null);
        return;
      }
      setActiveNavTab(win.id);
      setMaximizedWindowId(null);
      setFocusedWindowId(win.id);
    },
    []
  );

  const renderWindowIcon = (win: WindowConfigItem) => {
    switch (win.builtinId) {
      case 'notes':
        return <FileText className="w-4 h-4 shrink-0" />;
      case 'album':
        return <ImageIcon className="w-4 h-4 shrink-0" />;
      case 'tasks':
        return <CheckSquare className="w-4 h-4 shrink-0" />;
      case 'library':
        return <BookOpen className="w-4 h-4 shrink-0" />;
      case 'series':
        return <Film className="w-4 h-4 shrink-0" />;
      case 'clock':
        return <Clock className="w-4 h-4 shrink-0" />;
      case 'manga':
        return <PenTool className="w-4 h-4 shrink-0" />;
      case 'music':
        return <Headphones className="w-4 h-4 shrink-0" />;
      default:
        return <Sparkles className="w-4 h-4 shrink-0" />;
    }
  };

  const navigateTo = useCallback(
    (target: string, plannerSubTab?: PlannerTabId) => {
      if (plannerSubTab) setPlannerTab(plannerSubTab);
      if (shouldAutoFullscreenWindow(target)) {
        enterLibraryAutoFullscreen();
        setExternalOpenBook(null);
      } else {
        exitLibraryAutoFullscreenIfNeeded();
        if (target === 'win-notes') {
          setExternalSelectNote(null);
        }
      }
      setActiveNavTab(target);
      setMaximizedWindowId(null);
      if (target !== 'HOME' && target !== 'PLANNER') {
        setFocusedWindowId(target);
      }
    },
    [enterLibraryAutoFullscreen, exitLibraryAutoFullscreenIfNeeded]
  );

  const handleOpenSeriesHome = useCallback(() => navigateTo('win-series'), [navigateTo]);
  const handleOpenMusicHome = useCallback(() => navigateTo('win-music'), [navigateTo]);
  const handleOpenLibraryHome = useCallback(() => navigateTo('win-library'), [navigateTo]);
  const handleOpenAlbumHome = useCallback(() => navigateTo('win-album'), [navigateTo]);
  const handleOpenNotesHome = useCallback(() => navigateTo('win-notes'), [navigateTo]);
  const handleOpenPlannerHome = useCallback(() => navigateTo('PLANNER', 'today'), [navigateTo]);
  const handleOpenFocusFromClock = useCallback(() => openFocusMode(), [openFocusMode]);
  const handleOpenSettingsFromClock = useCallback(() => {
    setAdminInitialTab('home');
    setAdminModalOpen(true);
  }, []);
  const handleToggleHomeTask = useCallback(
    (taskId: string) =>
      updateDb((prev) => ({
        ...prev,
        tasks: toggleTaskWithRecurrence(prev.tasks, taskId).nextTasks,
      })),
    [updateDb]
  );

  const renderHomeWidgetFace = (win: WindowConfigItem) => {
    if (win.kind === 'builtin') {
      switch (win.builtinId) {
        case 'series':
          return (
            <ContinueWatchingWidget
              episodes={db.tvEpisodes}
              lastEpisodeId={db.lastEpisodeId}
              isMediaOverlayOpen={Boolean(fullscreenMedia)}
              onPlayEpisode={handleContinueWatchingEpisode}
              onOpenSeries={handleOpenSeriesHome}
            />
          );
        case 'clock':
          return (
            <ClockGlanceWidget
              tasks={db.tasks}
              onToggleTask={handleToggleHomeTask}
              habits={habits}
              calendarEvents={calendarEvents}
              onOpenFocusZen={handleOpenFocusFromClock}
              onOpenSettings={handleOpenSettingsFromClock}
              onOpenPlanner={handleOpenPlannerHome}
            />
          );
        case 'music':
          return (
            <MusicAudioWidget
              audioTracks={audioTracksList}
              lastAudioTrackId={db.lastAudioTrackId}
              lastAudioSession={db.lastAudioSession}
              audioEngine={audioEngine}
              ambientPreset={ambientPreset}
              onOpenMusic={handleOpenMusicHome}
            />
          );
        case 'library':
          return (
            <ContinueReadingWidget
              books={db.books}
              lastBookId={db.lastBookId}
              onContinueBook={handleContinueReadingBook}
              onOpenLibrary={handleOpenLibraryHome}
            />
          );
        case 'manga':
          return (
            <MangaStudioWidget
              projects={mangaProjectsList}
              lastProjectId={db.lastMangaProjectId}
              onOpenMangaStudio={handleOpenMangaStudio}
            />
          );
        case 'album':
          return (
            <RecentPhotosWidget
              mediaItems={db.mediaItems}
              onPreviewMedia={handlePreviewHomeMedia}
              onOpenAlbum={handleOpenAlbumHome}
            />
          );
        case 'notes':
          return (
            <QuickNotesWidget
              notes={db.notes}
              onOpenNote={handleOpenHomeNote}
              onCreateNote={handleQuickCreateHomeNote}
              onOpenNotes={handleOpenNotesHome}
            />
          );
      }
    }

    return (
      <WindowErrorBoundary windowTitle={win.title}>
        <Suspense fallback={null}>
          <CustomWindowRenderer
            windowConfig={win}
            onUpdateWindow={handleUpdateCustomWindow}
            isMaximized={false}
            onToggleMaximize={() => navigateTo(win.id)}
            onOpenFullscreenPlayer={handleOpenCustomFullscreen}
          />
        </Suspense>
      </WindowErrorBoundary>
    );
  };

  const renderWindowContent = (win: WindowConfigItem) => {
    const isMax = isSingleWindowView;
    const toggleMaximize = () => {
      if (activeNavTab !== 'HOME') {
        navigateTo('HOME');
      } else {
        setMaximizedWindowId((prev) => {
          const next = prev === win.id ? null : win.id;
          if (next && shouldAutoFullscreenWindow(next)) {
            enterLibraryAutoFullscreen();
          } else if (!next && shouldAutoFullscreenWindow(prev)) {
            exitLibraryAutoFullscreenIfNeeded();
          }
          return next;
        });
      }
    };

    if (win.kind === 'builtin') {
      let content: React.ReactNode = null;
      switch (win.builtinId) {
        case 'notes':
          content = (
            <NotesWindow
              notes={db.notes}
              onChangeNotes={handleChangeNotes}
              isMaximized={isMax}
              onToggleMaximize={toggleMaximize}
              externalCreateTrigger={noteCreateTrigger}
              externalSelectNote={externalSelectNote}
              booksCount={db.books.length}
              onOpenLibrary={() => navigateTo('win-library')}
              onSendTodoToTask={handleSendNoteTodoToTask}
              tasks={db.tasks}
              annualGoals={db.annualGoals}
              onChangeTasks={handleChangeTasks}
              onChangeGoals={handleChangeGoals}
              habitsDoneToday={pulseStats.habitsDoneToday}
              habitsTotal={pulseStats.habitsTotal}
              bestStreak={pulseStats.bestStreak}
              todayEventsCount={pulseStats.todayEventsCount}
              netBalance={pulseStats.netBalance}
              onOpenPlanner={(tab) => navigateTo('PLANNER', tab)}
              onOpenFocusMode={openFocusMode}
              externalTasksOpenTrigger={taskFocusTrigger}
            />
          );
          break;
        case 'album':
          content = (
            <AlbumWindow
              mediaItems={db.mediaItems}
              onChangeMedia={handleChangeMedia}
              albumConfig={db.albumConfig}
              onChangeAlbumConfig={handleChangeAlbumConfig}
              onOpenAlbumSettings={handleOpenAlbumSettings}
              isMaximized={isMax}
              onToggleMaximize={toggleMaximize}
              isMediaWindowEntered={activeNavTab === win.id || maximizedWindowId === win.id}
              onEnterMediaWindow={handleEnterAlbumWindow}
              onMemoryPurged={handleMediaMemoryPurged}
              onOpenFullscreenPlayer={handleOpenMediaFullscreen}
              onOpenVideoEditor={(item) => {
                setVideoEditorTarget({
                  title: item.title,
                  url: item.dataUrl,
                  originalPath: item.originalPath,
                  albumMediaId: item.id,
                  isAlbumItem: true,
                });
              }}
              onLightboxFullscreenChange={setAlbumLightboxOpen}
              onRescanWatched={handleRescanMediaWatched}
              onOpenFolderManager={handleOpenAlbumSettings}
              onShowToast={showVaultToast}
              videoSnapshotDir={db.videoSnapshotDir}
            />
          );
          break;
        case 'library':
          content = (
            <LibraryWindow
              books={db.books}
              onChangeBooks={handleChangeBooks}
              isMaximized={isMax}
              onToggleMaximize={toggleMaximize}
              onRescanWatched={handleRescanBooksWatched}
              onOpenFolderManager={handleOpenLibrarySettings}
              externalOpenBook={externalOpenBook}
              onActiveBookChange={handleActiveBookChange}
            />
          );
          break;
        case 'series':
          content = (
            <SeriesWindow
              episodes={db.tvEpisodes}
              onChangeEpisodes={handleChangeEpisodes}
              isMaximized={isMax}
              onToggleMaximize={toggleMaximize}
              onOpenFullscreenPlayer={handleOpenSeriesFullscreen}
              onRescanWatched={handleRescanTvWatched}
              onOpenFolderManager={handleOpenSeriesSettings}
              videoSnapshotDir={db.videoSnapshotDir}
              onShowToast={showVaultToast}
            />
          );
          break;
        case 'manga':
          content = (
            <MangaStudioWindow
              projects={db.mangaProjects || []}
              activeProjectId={db.lastMangaProjectId}
              onChangeProjects={handleChangeMangaProjects}
              onSelectProjectId={handleSelectMangaProjectId}
              onBackHome={() => navigateTo('HOME')}
              onShowToast={showVaultToast}
            />
          );
          break;
        case 'music':
          content = (
            <MusicWindow
              audioTracks={db.audioTracks || []}
              audioEngine={audioEngine}
              ambientPreset={ambientPreset}
              ambientVolume={ambientVolume}
              sortMode={db.audioSortMode || 'newest'}
              customOrder={db.audioCustomOrder || []}
              onChangeSortMode={handleChangeAudioSortMode}
              onChangeCustomOrder={handleChangeAudioCustomOrder}
              onSelectAmbientPreset={handleSelectAmbientPreset}
              onChangeAmbientVolume={setAmbientVolume}
              onChangeAudioTracks={handleChangeAudioTracks}
              onRescanWatched={handleRescanMusicWatched}
              onOpenFolderManager={handleOpenMusicSettings}
              onBackHome={() => navigateTo('HOME')}
              onShowToast={showVaultToast}
            />
          );
          break;
        case 'clock':
          content = (
            <PlannerStudioWindow
              habits={habits}
              calendarEvents={calendarEvents}
              financeEntries={financeEntries}
              tasks={db.tasks}
              focusStats={focusStats}
              onChangeTasks={handleChangeTasks}
              onChangeFocusCapacity={handleChangeFocusCapacity}
              onOpenFocusMode={openFocusMode}
              onChangeHabits={handleChangeHabits}
              onChangeEvents={handleChangeEvents}
              onChangeFinance={handleChangeFinance}
              activeTab={plannerTab}
              onTabChange={setPlannerTab}
              isMaximized={true}
              onToggleMaximize={() => navigateTo('HOME')}
            />
          );
          break;
      }
      return (
        <WindowErrorBoundary windowTitle={win.title}>
          <Suspense fallback={null}>{content}</Suspense>
        </WindowErrorBoundary>
      );
    }

    return (
      <WindowErrorBoundary windowTitle={win.title}>
        <Suspense fallback={null}>
          <CustomWindowRenderer
            windowConfig={win}
            onUpdateWindow={handleUpdateCustomWindow}
            isMaximized={isMax}
            onToggleMaximize={toggleMaximize}
            onOpenFullscreenPlayer={handleOpenCustomFullscreen}
          />
        </Suspense>
      </WindowErrorBoundary>
    );
  };

  const prevSiblingEpisode = useMemo(
    () => resolveAdjacentEpisode(db.tvEpisodes, fullscreenMedia, -1),
    [db.tvEpisodes, fullscreenMedia]
  );
  const nextSiblingEpisode = useMemo(
    () => resolveAdjacentEpisode(db.tvEpisodes, fullscreenMedia, 1),
    [db.tvEpisodes, fullscreenMedia]
  );

  const handlePlaySiblingEpisode = (offset: number) => {
    const targetEp = offset < 0 ? prevSiblingEpisode : nextSiblingEpisode;
    if (!targetEp) return;
    audioEngineRef.current?.pause();
    stopAllCinemaVideos(null, { pauseAudioEngine: true });
    setCinemaSessionActive(true);
    updateDb((prev) => ({ ...prev, lastEpisodeId: targetEp.id }));
    const code = `S${String(targetEp.seasonNumber).padStart(2, '0')}E${String(
      targetEp.episodeNumber
    ).padStart(2, '0')}`;
    const title = `${targetEp.showName} — ${code}: ${targetEp.title}`;
    recordVideoPlayback({
      title,
      url: targetEp.objectUrl,
      subtitle: targetEp.subtitleUrl,
      originalPath: targetEp.originalPath,
      source: 'series',
    });
    setFullscreenMedia({
      title,
      url: targetEp.objectUrl,
      subtitle: targetEp.subtitleUrl,
      originalPath: targetEp.originalPath,
      episodeId: targetEp.id,
      mediaSource: 'series',
      initialTime: targetEp.resumeTime || 0,
      isIframe: false,
      autoEnteredFullscreen: fullscreenMedia?.autoEnteredFullscreen,
    });
  };

  const { design } = db;
  const desktopShellEnabled = Boolean(
    desktopShellStatus.config.enabled && (design.desktopShellMode ?? true)
  );
  const desktopWidgetOpacity =
    desktopShellStatus.config.widgetOpacity ?? design.desktopGlassOpacity ?? 0.34;
  const useWindowsWallpaperSync = Boolean(
    desktopShellEnabled &&
      desktopShellStatus.config.syncWindowsWallpaper &&
      (design.syncWindowsWallpaper ?? true) &&
      desktopShellStatus.wallpaperAvailable
  );
  const desiredDesktopLayer = resolveDesktopWindowLayer({
    desktopShellEnabled,
    activeNavTab,
    hasMaximizedWindow: Boolean(maximizedWindowId),
    hasFullscreenMedia: Boolean(fullscreenMedia),
    hasPhotoLightbox: Boolean(photoLightbox),
    hasModalOpen: Boolean(
      adminModalOpen ||
        focusZenOpen ||
        commandPaletteOpen ||
        shortcutsModalOpen ||
        videoEditorTarget
    ),
  });
  const isDesktopHomeSurface = desktopShellEnabled && desiredDesktopLayer === 'desktop';
  const isNativeTransparentDesktop = Boolean(
    desktopShellStatus.isNativeDesktop &&
      desktopShellStatus.config.transparentWidgets &&
      isDesktopHomeSurface
  );
  const isPureTransparentPassThrough =
    isNativeTransparentDesktop && !useWindowsWallpaperSync;
  const hidePreloadNavyFlash = Boolean(
    desktopShellStatus.isNativeDesktop && desktopShellEnabled && !isLoaded
  );
  const resolvedWallpaper = useWindowsWallpaperSync
    ? `/api/system-wallpaper?v=${wallpaperRefreshNonce}`
    : hidePreloadNavyFlash
      ? ''
      : resolveWallpaperAssetUrl(design.wallpaperUrl);
  const isAdaptiveGlass = Boolean(design.adaptiveGlassTint ?? design.themeId === 'adaptive_glass');

  // Auto-sync Windows Desktop OS layer (desktop on Home widgets, foreground when opening a module/player)
  useEffect(() => {
    if (lastReportedLayerRef.current === desiredDesktopLayer) return;
    lastReportedLayerRef.current = desiredDesktopLayer;
    setDesktopShellLayer(desiredDesktopLayer);
  }, [desiredDesktopLayer]);

  // Toggle transparent root surface class when floating over real Windows desktop wallpaper
  useEffect(() => {
    const html = document.documentElement;
    if (isPureTransparentPassThrough || hidePreloadNavyFlash || (isNativeTransparentDesktop && useWindowsWallpaperSync)) {
      html.classList.add('nexus-desktop-shell-transparent');
    } else {
      html.classList.remove('nexus-desktop-shell-transparent');
    }
    return () => {
      html.classList.remove('nexus-desktop-shell-transparent');
    };
  }, [isPureTransparentPassThrough, hidePreloadNavyFlash, isNativeTransparentDesktop, useWindowsWallpaperSync]);

  // Adaptive Frosted-Grey Wallpaper Tint Sampler (with translucent Desktop OS Shell mode)
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--nexus-blur', `${Math.min(28, Math.max(8, design.cardBlurPx || 20))}px`);
    root.style.setProperty('--nexus-radius', `${Math.max(14, design.cardRadiusPx || 22)}px`);
    root.style.setProperty('--nexus-grid-gap', `${Math.max(10, design.gridGapPx || 16)}px`);

    if (desktopShellEnabled && desktopShellStatus.config.transparentWidgets) {
      const shellTokens = computeDesktopShellGlassTokens(
        desktopWidgetOpacity,
        design.cardBlurPx || 22
      );
      root.style.setProperty('--nexus-blur', `${shellTokens.blurPx}px`);
      root.style.setProperty('--nexus-glass-bg', shellTokens.glassBg);
      root.style.setProperty('--nexus-glass-hover-bg', shellTokens.glassHoverBg);
      root.style.setProperty('--nexus-glass-border', shellTokens.glassBorder);
      root.style.setProperty('--nexus-glass-highlight', shellTokens.glassHighlight);
      root.style.setProperty('--nexus-inner-bg', shellTokens.innerBg);
      return;
    }

    const applyTokens = (rgb: [number, number, number] | null) => {
      if (!isAdaptiveGlass) {
        const hex = (design.surfaceColor || '#22262e').replace('#', '');
        const r = parseInt(hex.slice(0, 2), 16) || 34;
        const g = parseInt(hex.slice(2, 4), 16) || 38;
        const b = parseInt(hex.slice(4, 6), 16) || 46;
        const alpha = Math.max(0.4, Math.min(0.92, design.surfaceOpacity || 0.78));
        root.style.setProperty('--nexus-glass-bg', `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`);
        root.style.setProperty(
          '--nexus-glass-hover-bg',
          `rgba(${Math.min(255, r + 10)}, ${Math.min(255, g + 10)}, ${Math.min(255, b + 10)}, ${Math.min(0.95, alpha + 0.08).toFixed(2)})`
        );
        root.style.setProperty('--nexus-glass-border', 'rgba(255, 255, 255, 0.14)');
        root.style.setProperty('--nexus-glass-highlight', 'rgba(255, 255, 255, 0.28)');
        root.style.setProperty('--nexus-inner-bg', `rgba(${Math.max(8, r - 8)}, ${Math.max(10, g - 8)}, ${Math.max(14, b - 8)}, 0.56)`);
        return;
      }

      const tokens = computeAdaptiveGlassTokens(rgb, design.surfaceOpacity || 0.48);
      root.style.setProperty('--nexus-glass-bg', tokens.glassBg);
      root.style.setProperty('--nexus-glass-hover-bg', tokens.glassHoverBg);
      root.style.setProperty('--nexus-glass-border', tokens.glassBorder);
      root.style.setProperty('--nexus-glass-highlight', tokens.glassHighlight);
      root.style.setProperty('--nexus-inner-bg', tokens.innerBg);
    };

    if (!isAdaptiveGlass || !resolvedWallpaper) {
      applyTokens(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          applyTokens(null);
          return;
        }
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        const pixels = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          rSum += data[i];
          gSum += data[i + 1];
          bSum += data[i + 2];
        }
        applyTokens([rSum / pixels, gSum / pixels, bSum / pixels]);
      } catch {
        applyTokens(null);
      }
    };
    img.onerror = () => {
      if (!cancelled) applyTokens(null);
    };
    img.src = resolvedWallpaper;

    return () => {
      cancelled = true;
    };
  }, [
    resolvedWallpaper,
    isAdaptiveGlass,
    desktopShellEnabled,
    desktopShellStatus.config.transparentWidgets,
    desktopWidgetOpacity,
    design.surfaceColor,
    design.surfaceOpacity,
    design.cardBlurPx,
    design.cardRadiusPx,
    design.gridGapPx,
  ]);

  const isHorizontalDesktop =
    !isSingleWindowView && design.layoutMode === 'horizontal';

  const isLibraryFullBleed = isSingleWindowView && isLibraryWindowActive;

  return (
    <div
      dir="rtl"
      data-desktop-shell={isDesktopHomeSurface ? 'active' : 'standard'}
      data-desktop-layer={desiredDesktopLayer}
      className="h-screen w-screen flex relative overflow-hidden"
      style={{
        backgroundColor:
          isPureTransparentPassThrough ||
          hidePreloadNavyFlash ||
          (isNativeTransparentDesktop && useWindowsWallpaperSync)
            ? 'transparent'
            : design.bgColor,
        fontFamily: design.fontFamily,
        fontSize: `${design.fontScale * 100}%`,
      }}
    >
      {/* Layer 1: Live Windows Desktop Wallpaper Sync OR Bundled Atmospheric Wallpaper (monitor-aligned pixel-for-pixel so there is zero horizontal bottom crop) */}
      {!isPureTransparentPassThrough && resolvedWallpaper && (() => {
        const wallpaperBox = useWindowsWallpaperSync
          ? computeMonitorAlignedWallpaperStyle(
              desktopShellStatus.workArea,
              desktopShellStatus.monitorRect,
              isFullscreen
            )
          : { left: '0%', top: '0%', width: '100%', height: '100%' };
        return (
          <div
            data-testid="nexus-wallpaper-layer"
            className="fixed pointer-events-none bg-cover bg-center z-0"
            style={{
              left: wallpaperBox.left,
              top: wallpaperBox.top,
              width: wallpaperBox.width,
              height: wallpaperBox.height,
              backgroundImage: `url(${resolvedWallpaper})`,
              opacity: useWindowsWallpaperSync
                ? 1
                : Math.max(0.55, 1 - design.wallpaperDim * 0.5),
            }}
          />
        );
      })()}

      {/* Persistent Audio-Only Engine Element (Music + Audio-Only Played Videos) */}
      <video
        ref={audioEngine.mediaRef}
        data-nexus-audio-engine="true"
        className="hidden"
        playsInline
        preload="metadata"
      />

      {/* Layer 2: Calm Neutral Vignette for Glass Depth (identical translucency across Home and all windows) */}
      {!isPureTransparentPassThrough && !useWindowsWallpaperSync && !hidePreloadNavyFlash && (
        <div
          className="fixed inset-0 pointer-events-none z-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(14, 16, 20, 0.14) 0%, rgba(14, 16, 20, 0.34) 100%)',
          }}
        />
      )}

      {/* Main Workspace Column — 100% Full-Bleed Canvas (Sidebar & Custom Window Buttons Removed Forever) */}
      <div
        className={`flex-1 min-w-0 h-screen flex flex-col relative z-10 overflow-hidden transition-opacity duration-150 ${
          hidePreloadNavyFlash ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >

        {/* Ambient Sound Engine Popover */}
        {ambientPopoverOpen && (
          <div
            ref={ambientPopoverRef}
            className="fixed bottom-5 right-4 lg:right-24 z-40 w-72 rounded-2xl bg-zinc-900/75 backdrop-blur-2xl border border-white/15 shadow-2xl p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
              <div className="flex items-center gap-2 font-bold text-white">
                <Volume2 className="w-4 h-4 text-zinc-300" />
                <span>الأجواء الصوتية للتركيز</span>
              </div>
              <button
                type="button"
                onClick={() => setAmbientPopoverOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {AMBIENT_PRESETS.map((preset) => {
                const Icon = preset.icon;
                const isActive = ambientPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectAmbientPreset(preset.id)}
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl font-semibold border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white text-zinc-950 border-white font-bold'
                        : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
            {ambientPreset !== 'off' && (
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] text-zinc-400">مستوى الصوت</span>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={ambientVolume}
                  onChange={(e) => setAmbientVolume(parseFloat(e.target.value))}
                  className="flex-1 accent-white cursor-pointer"
                />
              </div>
            )}
          </div>
        )}

        {/* Floating Quick Scratchpad Popover */}
        {scratchpadOpen && (
          <div
            ref={scratchpadRef}
            className="fixed top-4 left-5 z-40 w-80 sm:w-96 rounded-2xl bg-zinc-900/75 backdrop-blur-2xl border border-white/15 shadow-2xl p-4 text-zinc-100 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-100">
                <StickyNote className="w-4 h-4 text-zinc-300" />
                <span>المفكرة السريعة</span>
              </div>
              <button
                type="button"
                onClick={() => setScratchpadOpen(false)}
                className="p-1 rounded-lg bg-white/5 hover:bg-white/15 text-zinc-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <textarea
              autoFocus
              rows={6}
              value={db.quickScratchpad || ''}
              onChange={(e) =>
                updateDb((prev) => ({ ...prev, quickScratchpad: e.target.value }))
              }
              placeholder="دوّن مسودة سريعة..."
              className="w-full bg-white/[0.04] border border-white/[0.09] focus:border-white/30 rounded-xl p-3 text-xs text-zinc-100 leading-relaxed focus:outline-none resize-y"
            />

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleConvertScratchpadToNote}
                disabled={!(db.quickScratchpad || '').trim()}
                className="flex-1 py-1.5 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
              >
                تحويل إلى ملاحظة كاملة
              </button>
              <button
                type="button"
                onClick={() =>
                  updateDb((prev) => ({ ...prev, quickScratchpad: '' }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 text-xs cursor-pointer"
              >
                مسح
              </button>
            </div>
          </div>
        )}

        {/* Inline Window Edit Toolbar */}
        {inlineEditMode && (
          <div className="mx-3 md:mx-4 mt-2 shrink-0 rounded-2xl bg-zinc-900/65 backdrop-blur-2xl border border-white/[0.18] px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-slate-200 font-bold">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-sky-300" />
                <span>وضع التخصيص المباشر: عدّل العرض أو الترتيب أو الألوان مباشرة.</span>
              </div>

              <label className="flex items-center gap-2 bg-black/32 border border-white/[0.14] rounded-xl px-2.5 py-1 text-[11px]">
                <span className="text-slate-300">التباعد</span>
                <input
                  type="range"
                  min={8}
                  max={24}
                  step={2}
                  value={design.gridGapPx}
                  onChange={(e) =>
                    updateDb((prev) => ({
                      ...prev,
                      design: {
                        ...prev.design,
                        gridGapPx: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-20 accent-[#cbd5e1] cursor-pointer"
                />
                <span className="font-mono text-slate-200">{design.gridGapPx}px</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  updateDb((prev) => ({
                    ...prev,
                    design: {
                      ...prev.design,
                      layoutMode: isHorizontalDesktop ? 'grid' : 'horizontal',
                    },
                  }))
                }
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold"
              >
                {isHorizontalDesktop ? <Columns3 className="w-3.5 h-3.5" /> : <Rows3 className="w-3.5 h-3.5" />}
                <span>{isHorizontalDesktop ? 'شبكة أفقية' : 'صف أفقي واحد'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminInitialTab('home');
                  setAdminModalOpen(true);
                }}
                className="flex items-center gap-1 px-3 py-1 rounded-xl bg-zinc-200 hover:bg-white text-zinc-950 font-extrabold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة نافذة</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminInitialTab('design');
                  setAdminModalOpen(true);
                }}
                className="flex items-center gap-1 px-3 py-1 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>المظهر</span>
              </button>
              <button
                type="button"
                onClick={() => setInlineEditMode(false)}
                className="px-2.5 py-1 rounded-xl bg-black/32 border border-white/[0.15] text-slate-200"
              >
                إنهاء
              </button>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {vaultToast && (
          <div
            data-testid="nexus-vault-toast"
            className="fixed bottom-5 left-5 z-[2500] px-4 py-2.5 rounded-xl bg-zinc-900/75 backdrop-blur-2xl border border-white/15 text-zinc-100 text-xs font-semibold shadow-2xl flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-zinc-300 shrink-0" />
            <span>{vaultToast}</span>
          </div>
        )}

        {/* Main Content Viewport */}
        <main
          className={`flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden ${
            isLibraryFullBleed ? 'p-0' : 'p-3 md:p-5'
          }`}
        >
          {isPlannerView ? (
            <div
              className="nexus-glass-window nexus-studio-surface nexus-view-enter is-single-maximized flex flex-col overflow-hidden flex-1 min-h-0"
              style={
                {
                  borderRadius: 'var(--nexus-radius)',
                } as React.CSSProperties
              }
            >
              <WindowErrorBoundary windowTitle="التخطيط والحياة">
                <Suspense
                  fallback={
                    <div className="flex-1 h-full flex items-center justify-center text-zinc-400 text-xs">
                      <div className="w-5 h-5 rounded-full border-2 border-white/20 border-t-zinc-200 animate-spin" />
                    </div>
                  }
                >
                  <PlannerStudioWindow
                    habits={habits}
                    calendarEvents={calendarEvents}
                    financeEntries={financeEntries}
                    tasks={db.tasks}
                    focusStats={focusStats}
                    onChangeTasks={handleChangeTasks}
                    onChangeFocusCapacity={handleChangeFocusCapacity}
                    onOpenFocusMode={openFocusMode}
                    onChangeHabits={handleChangeHabits}
                    onChangeEvents={handleChangeEvents}
                    onChangeFinance={handleChangeFinance}
                    activeTab={plannerTab}
                    onTabChange={setPlannerTab}
                    isMaximized={true}
                    onToggleMaximize={() => navigateTo('HOME')}
                  />
                </Suspense>
              </WindowErrorBoundary>
            </div>
          ) : isSingleWindowView ? (
            /* Full-Screen Expanded Studio View — exact same translucent adaptive glass as Home */
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden nexus-view-enter">
              {displayedWindows.map((win) => {
                const isFullBleedWin = shouldAutoFullscreenWindow(win.id);
                return (
                  <section
                    key={win.id}
                    aria-label={win.title}
                    data-testid={isFullBleedWin ? 'library-fullscreen-section' : undefined}
                    data-fullscreen-window={isFullBleedWin ? 'true' : undefined}
                    className={`nexus-glass-window nexus-studio-surface is-single-maximized flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden ${
                      isFullBleedWin ? '!border-0' : ''
                    }`}
                    style={
                      {
                        borderRadius: isFullBleedWin ? 0 : 'var(--nexus-radius)',
                      } as React.CSSProperties
                    }
                  >
                    <div className="relative z-10 flex-1 min-h-0 overflow-hidden">
                      {renderWindowContent(win)}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : shouldUseProportionalHomeLayout(displayedWindows) ? (
            /* Precision Proportional Spatial Home Dashboard:
               Series = 16:9 widescreen, Music = 1:1 square, Reading = A4 vertical (210:297),
               Recent Photos = full-height 3 large rows, Notes = tall notebook, Tasks = clean vertical list */
            (() => {
              const byId = new Map(displayedWindows.map((w) => [w.id, w]));
              const renderCard = (winId: string, extraClass = '') => {
                const win = byId.get(winId);
                if (!win) return null;
                return (
                  <section
                    key={win.id}
                    data-testid={`widget-${win.id}`}
                    aria-label={win.title}
                    onDoubleClick={(e) => handleWidgetDoubleClick(e, win)}
                    className={`nexus-mosaic-widget group overflow-hidden ${extraClass}`}
                  >
                    <div className="relative z-10 flex-1 min-h-0 overflow-hidden">
                      {renderHomeWidgetFace(win)}
                    </div>
                  </section>
                );
              };

              return (
                <div className="flex-1 min-h-0 h-full overflow-y-auto lg:overflow-hidden overflow-x-hidden">
                  <div
                    data-testid="spatial-mosaic-grid"
                    className="nexus-view-enter h-auto lg:h-full max-w-[1720px] mx-auto px-2 py-2 flex flex-col lg:flex-row gap-[var(--nexus-grid-gap,14px)] min-h-0"
                  >
                    {/* Right Column (RTL first): Clock + Vertical A4 Continue Reading */}
                    <div className="w-full lg:w-[26%] lg:min-w-[275px] flex flex-col gap-[var(--nexus-grid-gap,14px)] min-h-0 shrink-0">
                      {renderCard('win-clock', 'min-h-[185px] lg:min-h-[175px] flex-1')}
                      {renderCard(
                        'win-library',
                        'w-full max-w-[360px] mx-auto lg:mx-0 lg:max-w-none lg:max-h-[72%] aspect-[210/297] shrink-0'
                      )}
                    </div>

                    {/* Center Column: Full-Width Notes Card (Tasks lives inside Notes) + Bottom 16:9 Series */}
                    <div className="w-full lg:flex-1 lg:min-w-0 flex flex-col gap-[var(--nexus-grid-gap,14px)] min-h-0">
                      {renderCard('win-notes', 'flex-1 min-w-0 min-h-[300px] sm:min-h-0')}
                      {renderCard('win-series', 'w-full aspect-[16/9] shrink-0')}
                    </div>

                    {/* Left Column (RTL last): Full-Height 3-Row Recent Photos + 1:1 Square Music */}
                    <div className="w-full lg:w-[26%] lg:min-w-[280px] flex flex-col gap-[var(--nexus-grid-gap,14px)] min-h-0 shrink-0">
                      {renderCard('win-album', 'min-h-[360px] lg:min-h-0 flex-1')}
                      {renderCard('win-music', 'w-full aspect-square shrink-0')}
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            /* Custom / Extended Asymmetric Spatial Widget Mosaic */
            <div className="flex-1 min-h-0 h-full overflow-y-auto lg:overflow-hidden overflow-x-hidden px-1">
              <div
                className="nexus-mosaic-grid nexus-view-enter max-w-[1680px] mx-auto"
                data-testid="spatial-mosaic-grid"
              >
                {displayedWindows.map((win) => {
                  const cols = win.mosaicCols ?? (win.colSpan === 2 ? 8 : win.colSpan === 3 ? 12 : 4);
                  const rows = win.rowSpan ?? (win.heightPreset === 'tall' ? 2 : 1);
                  const colSpanClass =
                    cols === 12
                      ? 'col-span-1 md:col-span-6 lg:col-span-12'
                      : cols === 8
                      ? 'col-span-1 md:col-span-6 lg:col-span-8'
                      : cols === 6
                      ? 'col-span-1 md:col-span-6 lg:col-span-6'
                      : cols === 5
                      ? 'col-span-1 md:col-span-3 lg:col-span-5'
                      : cols === 4
                      ? 'col-span-1 md:col-span-3 lg:col-span-4'
                      : 'col-span-1 md:col-span-3 lg:col-span-3';
                  const rowSpanClass = rows === 2 ? 'lg:row-span-2' : 'row-span-1';
                  const hasCustomPos =
                    typeof win.gridColStart === 'number' || typeof win.gridRowStart === 'number';
                  const customPosStyle = hasCustomPos
                    ? ({
                        '--win-grid-col':
                          typeof win.gridColStart === 'number'
                            ? `${Math.max(1, Math.min(13 - cols, win.gridColStart))} / span ${cols}`
                            : `span ${cols} / span ${cols}`,
                        '--win-grid-row':
                          typeof win.gridRowStart === 'number'
                            ? `${Math.max(1, Math.min(6, win.gridRowStart))} / span ${rows}`
                            : `span ${rows} / span ${rows}`,
                      } as React.CSSProperties)
                    : undefined;

                  return (
                    <section
                      key={win.id}
                      data-testid={`widget-${win.id}`}
                      data-custom-pos={hasCustomPos ? 'true' : undefined}
                      style={customPosStyle}
                      aria-label={win.title}
                      onDoubleClick={(e) => handleWidgetDoubleClick(e, win)}
                      className={`${colSpanClass} ${rowSpanClass} nexus-mosaic-widget group overflow-hidden`}
                    >
                      <div className="relative z-10 flex-1 min-h-0 overflow-hidden">
                        {renderHomeWidgetFace(win)}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Universal Command Palette Modal (Ctrl+K) */}
      {commandPaletteOpen && (
        <div
          onClick={() => setCommandPaletteOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-zinc-900/85 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-white/[0.12]">
              <Command className="w-5 h-5 text-slate-200 shrink-0" />
              <input
                type="text"
                autoFocus
                value={globalSearchQuery}
                onChange={(e) => {
                  setGlobalSearchQuery(e.target.value);
                  setCommandSelectedIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setCommandSelectedIndex((prev) =>
                      globalSearchResults.length > 0
                        ? (prev + 1) % globalSearchResults.length
                        : 0
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setCommandSelectedIndex((prev) =>
                      globalSearchResults.length > 0
                        ? (prev - 1 + globalSearchResults.length) %
                          globalSearchResults.length
                        : 0
                    );
                  } else if (e.key === 'Enter' && globalSearchResults.length > 0) {
                    e.preventDefault();
                    const chosen =
                      globalSearchResults[commandSelectedIndex] ||
                      globalSearchResults[0];
                    chosen?.action();
                  }
                }}
                placeholder="ابحث في الملاحظات، المهام، العادات، التقويم، الميزانية، الكتب..."
                className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none font-bold"
              />
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(false)}
                className="px-2.5 py-1 rounded-xl bg-white/10 text-xs text-slate-300 hover:text-white"
              >
                ESC
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-3 space-y-1.5">
              {globalSearchResults.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  لا توجد نتائج مطابقة لـ "{globalSearchQuery}"
                </div>
              ) : (
                globalSearchResults.map((item, idx) => {
                  const isActive = idx === commandSelectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setCommandSelectedIndex(idx)}
                      onClick={item.action}
                      className={`w-full px-4 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-right transition-colors ${
                        isActive
                          ? 'bg-slate-200/12 border-slate-300/45'
                          : 'bg-slate-300/[0.04] hover:bg-slate-300/[0.08] border-slate-400/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {item.subtitle}
                        </div>
                      </div>
                      <span
                        className="px-2.5 py-0.5 rounded-lg text-[10px] font-black shrink-0"
                        style={{
                          backgroundColor: `${item.accent}22`,
                          color: item.accent,
                          border: `1px solid ${item.accent}44`,
                        }}
                      >
                        {item.category}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-5 py-2.5 border-t border-white/10 bg-black/25 flex items-center justify-between text-[11px] text-slate-400">
              <span>↑↓ للتنقل • Enter للتنفيذ</span>
              <span>Ctrl+N ملاحظة جديدة • Alt+1..6 للتبديل</span>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Keyboard Shortcuts Guide Modal */}
      {shortcutsModalOpen && (
        <div
          onClick={() => setShortcutsModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-zinc-900/85 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden text-slate-100"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-black/20">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-white/[0.08] border border-white/[0.18] text-slate-200">
                  <Keyboard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    دليل اختصارات لوحة المفاتيح
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    اختصارات التنقل والكتابة السريعة داخل النظام
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsModalOpen(false)}
                className="p-2 rounded-xl bg-white/5 hover:bg-rose-600 text-slate-300 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-zinc-900/50 backdrop-blur-xl border border-white/[0.12] space-y-2.5">
                <h4 className="font-extrabold text-sky-300 text-xs mb-2">
                  تحرير الملاحظات
                </h4>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">سطر جديد / تقسيم الفقرة</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-sky-200 font-mono text-[11px]">
                    Enter
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">سطر فرعي داخل الفقرة</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-sky-200 font-mono text-[11px]">
                    Shift + Enter
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">دمج مع السطر السابق</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-sky-200 font-mono text-[11px]">
                    Backspace
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">قائمة الإدراج السريع</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-sky-200 font-mono text-[11px]">
                    /
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">التنقل بين الأسطر</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-sky-200 font-mono text-[11px]">
                    ↑ / ↓
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">تحريك السطر لأعلى/أسفل</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-sky-200 font-mono text-[11px]">
                    Alt + ↑ / ↓
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">تكرار السطر الحالي</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-sky-200 font-mono text-[11px]">
                    Ctrl + D
                  </kbd>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-900/50 backdrop-blur-xl border border-white/[0.12] space-y-2.5">
                <h4 className="font-extrabold text-slate-200 text-xs mb-2">
                  التنقل والنظام
                </h4>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">البحث الشامل والأوامر</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-slate-100 font-mono text-[11px]">
                    Ctrl + K
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">إعدادات النافذة الحالية</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-slate-100 font-mono text-[11px]">
                    Ctrl + S
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">إنشاء ملاحظة جديدة</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-slate-100 font-mono text-[11px]">
                    Ctrl + N
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">التبديل بين النوافذ الخمس</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-slate-100 font-mono text-[11px]">
                    Alt + 1..5
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">استوديو التخطيط والحياة</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-slate-100 font-mono text-[11px]">
                    Alt + 6
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">العودة للوحة التحكم</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-slate-100 font-mono text-[11px]">
                    Alt + 0
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">ملء الشاشة الكامل</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-slate-100 font-mono text-[11px]">
                    F11
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">إغلاق أو رجوع</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/[0.08] text-slate-100 font-mono text-[11px]">
                    Esc
                  </kbd>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Built-in Fullscreen Cinema Video Player Modal */}
      {fullscreenMedia && (
        <div
          ref={cinemaModalRef}
          data-testid="cinema-fullscreen-modal"
          data-auto-fullscreen={fullscreenMedia.autoEnteredFullscreen ? 'true' : 'false'}
          className="fixed inset-0 z-[130] w-screen h-screen bg-black flex flex-col overflow-hidden"
        >
          {fullscreenMedia.isIframe ? (
            <>
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-white/[0.08] bg-[#0c0d11]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <h3 className="text-sm font-bold text-white truncate" dir="ltr">
                    {fullscreenMedia.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 text-xs font-semibold cursor-pointer"
                  >
                    <Maximize className="w-3.5 h-3.5" />
                    <span>ملء الشاشة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => closeFullscreenMedia(fullscreenMedia)}
                    className="flex items-center gap-1 h-8 px-3 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>إغلاق</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 flex items-center justify-center overflow-hidden bg-black">
                <iframe
                  key={fullscreenMedia.url}
                  src={sanitizeExternalHttpUrl(fullscreenMedia.url)}
                  aria-label={fullscreenMedia.title}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="origin"
                  className="w-full h-full border-0"
                />
              </div>
            </>
          ) : (() => {
            const isExternalVideoActive = Boolean(
              externalVideoQueue &&
                externalVideoQueue.items.length > 1 &&
                fullscreenMedia.originalPath &&
                externalVideoQueue.items[externalVideoQueue.index]?.filePath === fullscreenMedia.originalPath
            );
            const stepExternalVideo = (delta: -1 | 1) => {
              if (!externalVideoQueue || externalVideoQueue.items.length <= 1) return;
              const nextIdx = stepExternalSiblingIndex(
                externalVideoQueue.items.length,
                externalVideoQueue.index,
                delta
              );
              if (nextIdx < 0) return;
              const nextFile = externalVideoQueue.items[nextIdx];
              const normTarget = nextFile.filePath.replace(/\\/g, '/').toLowerCase();
              const matchedEp = (dbRef.current.tvEpisodes || []).find(
                (ep) => (ep.originalPath || '').replace(/\\/g, '/').toLowerCase() === normTarget
              );
              setExternalVideoQueue({ items: externalVideoQueue.items, index: nextIdx });
              setFullscreenMedia({
                title: nextFile.title,
                url: nextFile.url,
                subtitle: nextFile.folder,
                originalPath: nextFile.filePath,
                episodeId: matchedEp?.id,
                mediaSource: matchedEp ? 'series' : 'external',
                initialTime: matchedEp?.resumeTime || 0,
                isIframe: false,
                autoEnteredFullscreen: fullscreenMedia.autoEnteredFullscreen,
              });
            };
            const hasNextVid = isExternalVideoActive || Boolean(nextSiblingEpisode);
            const hasPrevVid = isExternalVideoActive || Boolean(prevSiblingEpisode);
            const canManageVideo = isEditableNonSeriesVideoContext({
              mediaSource: fullscreenMedia.mediaSource,
              albumMediaId: fullscreenMedia.albumMediaId,
              episodeId: fullscreenMedia.episodeId,
            });
            const isAlbumVideo = isAlbumOnlyVideoContext({
              mediaSource: fullscreenMedia.mediaSource,
              albumMediaId: fullscreenMedia.albumMediaId,
              episodeId: fullscreenMedia.episodeId,
            });
            const matchedAlbumVideo = canManageVideo
              ? db.mediaItems.find(
                  (m) =>
                    m.mediaType === 'video' &&
                    ((fullscreenMedia.albumMediaId && m.id === fullscreenMedia.albumMediaId) ||
                      (fullscreenMedia.originalPath &&
                        m.originalPath &&
                        m.originalPath.replace(/\\/g, '/').toLowerCase() ===
                          fullscreenMedia.originalPath.replace(/\\/g, '/').toLowerCase()) ||
                      m.dataUrl === fullscreenMedia.url)
                ) || null
              : null;
            const resolvedVideoFsPath =
              matchedAlbumVideo?.originalPath || fullscreenMedia.originalPath;
            const canRevealVideoInExplorer =
              canManageVideo &&
              Boolean(resolvedVideoFsPath && hasRealFilesystemPath(resolvedVideoFsPath));
            const handleRevealVideoInExplorer = async () => {
              if (!resolvedVideoFsPath || !hasRealFilesystemPath(resolvedVideoFsPath)) return;
              const res = await revealFileInExplorer(resolvedVideoFsPath);
              if (!res.success) {
                showVaultToast(res.message || 'تعذر فتح موقع الفيديو في مدير الملفات', 3200);
              }
            };
            const handleDeleteManageableVideo = async () => {
              if (!canManageVideo) return;
              stopAllCinemaVideos();
              await notifyServerStopMediaStreams();
              const targetPath = resolvedVideoFsPath;
              if (targetPath && hasRealFilesystemPath(targetPath)) {
                const res = await moveMediaFileToRecycleBin(targetPath);
                if (!res.success) {
                  showVaultToast(res.message || 'تعذر نقل الفيديو إلى سلة المهملات', 3500);
                  return;
                }
              }
              const deletedId = matchedAlbumVideo?.id || fullscreenMedia.albumMediaId || '';
              if (deletedId || targetPath) {
                updateDb((prev) => ({
                  ...prev,
                  mediaItems: deletedId
                    ? prev.mediaItems.filter((m) => m.id !== deletedId)
                    : prev.mediaItems,
                  playedVideoHistory: pruneDeletedMediaFromHistory(
                    prev.playedVideoHistory || [],
                    {
                      id: deletedId,
                      originalPath: targetPath,
                      url: fullscreenMedia.url,
                    }
                  ),
                }));
              }
              if (isAlbumVideo || matchedAlbumVideo) {
                const albumVideos = dbRef.current.mediaItems.filter((m) => m.mediaType === 'video');
                const nextVideo = deletedId
                  ? resolvePostDeleteViewerItem(albumVideos, deletedId)
                  : null;
                if (nextVideo) {
                  setFullscreenMedia({
                    title: nextVideo.title,
                    url: nextVideo.dataUrl,
                    originalPath: nextVideo.originalPath,
                    albumMediaId: nextVideo.id,
                    mediaSource: 'album',
                    isIframe: false,
                    returnToAlbumOnClose: fullscreenMedia.returnToAlbumOnClose,
                    autoEnteredFullscreen: fullscreenMedia.autoEnteredFullscreen,
                  });
                } else {
                  closeFullscreenMedia(fullscreenMedia);
                }
              } else if (externalVideoQueue && externalVideoQueue.items.length > 0) {
                const remaining = externalVideoQueue.items.filter(
                  (it, idx) => idx !== externalVideoQueue.index
                );
                if (remaining.length > 0) {
                  const nextIdx = Math.min(externalVideoQueue.index, remaining.length - 1);
                  const nextFile = remaining[nextIdx];
                  const normNext = nextFile.filePath.replace(/\\/g, '/').toLowerCase();
                  const matchedNextEp = (dbRef.current.tvEpisodes || []).find(
                    (ep) => (ep.originalPath || '').replace(/\\/g, '/').toLowerCase() === normNext
                  );
                  setExternalVideoQueue({ items: remaining, index: nextIdx });
                  setFullscreenMedia({
                    title: nextFile.title,
                    url: nextFile.url,
                    subtitle: nextFile.folder,
                    originalPath: nextFile.filePath,
                    episodeId: matchedNextEp?.id,
                    mediaSource: matchedNextEp ? 'series' : 'external',
                    initialTime: matchedNextEp?.resumeTime || 0,
                    isIframe: false,
                    autoEnteredFullscreen: fullscreenMedia.autoEnteredFullscreen,
                  });
                } else {
                  setExternalVideoQueue(null);
                  closeFullscreenMedia(fullscreenMedia);
                }
              } else {
                closeFullscreenMedia(fullscreenMedia);
              }
              showVaultToast('تم نقل الفيديو إلى سلة المهملات', 2800);
            };
            const cinemaKey = `${fullscreenMedia.episodeId || fullscreenMedia.albumMediaId || fullscreenMedia.originalPath || fullscreenMedia.url}::${fullscreenMedia.url}`;
            return (
              <Suspense fallback={null}>
                <NexusCinemaPlayer
                  key={cinemaKey}
                  url={fullscreenMedia.url}
                  title={fullscreenMedia.title}
                  subtitleLabel={fullscreenMedia.subtitle}
                  originalPath={fullscreenMedia.originalPath}
                  initialTime={fullscreenMedia.initialTime || 0}
                  snapshotDir={db.videoSnapshotDir}
                  onSnapshotSaved={(msg) => showVaultToast(msg, 2800)}
                  onTimeUpdate={(sec, dur) => {
                    handleUpdateFullscreenProgress(
                      {
                        episodeId: fullscreenMedia.episodeId,
                        originalPath: fullscreenMedia.originalPath,
                        url: fullscreenMedia.url,
                      },
                      sec,
                      dur
                    );
                  }}
                  isFullscreenModal={true}
                  isNativeFullscreen={isFullscreen}
                  onToggleNativeFullscreen={handleToggleFullscreen}
                  onClose={() => closeFullscreenMedia(fullscreenMedia)}
                  onRevealInExplorer={
                    canRevealVideoInExplorer ? handleRevealVideoInExplorer : undefined
                  }
                  onDeleteMedia={canManageVideo ? handleDeleteManageableVideo : undefined}
                  keyboardDisabled={Boolean(videoEditorTarget)}
                  onOpenVideoEditor={
                    canManageVideo
                      ? () => {
                          setVideoEditorTarget({
                            title: fullscreenMedia.title,
                            url: fullscreenMedia.url,
                            originalPath: resolvedVideoFsPath,
                            albumMediaId: matchedAlbumVideo?.id || fullscreenMedia.albumMediaId,
                            isAlbumItem: Boolean(isAlbumVideo || matchedAlbumVideo),
                          });
                        }
                      : undefined
                  }
                  hasNextEpisode={hasNextVid}
                  hasPrevEpisode={hasPrevVid}
                  onNextEpisode={
                    hasNextVid
                      ? () => (isExternalVideoActive ? stepExternalVideo(1) : handlePlaySiblingEpisode(1))
                      : undefined
                  }
                  onPrevEpisode={
                    hasPrevVid
                      ? () => (isExternalVideoActive ? stepExternalVideo(-1) : handlePlaySiblingEpisode(-1))
                      : undefined
                  }
                />
              </Suspense>
            );
          })()}
        </div>
      )}

      {/* Album & External Video Editor Studio (Trim, Crop, Speed — Lossless / Studio Quality, Save Copy or Replace Original) */}
      {videoEditorTarget && (
        <Suspense fallback={null}>
          <AlbumVideoEditorModal
            videoUrl={videoEditorTarget.url}
            originalPath={videoEditorTarget.originalPath}
            title={videoEditorTarget.title}
            albumItem={
              db.mediaItems.find(
                (m) =>
                  m.mediaType === 'video' &&
                  ((videoEditorTarget.albumMediaId && m.id === videoEditorTarget.albumMediaId) ||
                    (videoEditorTarget.originalPath &&
                      m.originalPath === videoEditorTarget.originalPath))
              ) || null
            }
            onClose={() => setVideoEditorTarget(null)}
            onSavedCopy={(created) => {
              if (videoEditorTarget.isAlbumItem) {
                updateDb((prev) => ({
                  ...prev,
                  mediaItems: [created, ...prev.mediaItems],
                }));
              }
              setFullscreenMedia((prev) =>
                prev
                  ? {
                      ...prev,
                      title: created.title,
                      url: created.dataUrl,
                      originalPath: created.originalPath,
                      albumMediaId: videoEditorTarget.isAlbumItem ? created.id : undefined,
                      mediaSource: videoEditorTarget.isAlbumItem ? 'album' : 'external',
                      initialTime: 0,
                    }
                  : prev
              );
              showVaultToast('تم حفظ الفيديو المعدل كنسخة جديدة بنفس الجودة', 3200);
            }}
            onSavedOverwrite={(updated) => {
              updateDb((prev) => ({
                ...prev,
                mediaItems: prev.mediaItems.map((m) => {
                  const isMatch =
                    (videoEditorTarget.albumMediaId && m.id === videoEditorTarget.albumMediaId) ||
                    (videoEditorTarget.originalPath &&
                      m.originalPath &&
                      m.originalPath.replace(/\\/g, '/').toLowerCase() ===
                        videoEditorTarget.originalPath.replace(/\\/g, '/').toLowerCase());
                  if (!isMatch) return m;
                  return {
                    ...m,
                    dataUrl: updated.url,
                    thumbnailUrl: updated.thumbnailUrl || m.thumbnailUrl,
                    fileSize: updated.fileSize || m.fileSize,
                    width: updated.width || m.width,
                    height: updated.height || m.height,
                    resolution:
                      updated.width > 0 && updated.height > 0
                        ? `${updated.width}×${updated.height}`
                        : m.resolution,
                    aspectRatio:
                      updated.width > 0 && updated.height > 0
                        ? updated.width / updated.height
                        : m.aspectRatio,
                    dateTaken: updated.dateTaken || m.dateTaken,
                  };
                }),
              }));
              setFullscreenMedia((prev) =>
                prev
                  ? {
                      ...prev,
                      url: updated.url,
                      originalPath: updated.savedPath,
                      initialTime: 0,
                    }
                  : prev
              );
              showVaultToast('تم استبدال النسخة الأصلية بنجاح بنفس الجودة', 3200);
            }}
          />
        </Suspense>
      )}

      {/* Upgraded Unified Photo Viewer / Info Inspector / Photo Editor (Home + External Explorer Files) */}
      {photoLightbox && (() => {
        const usingExternalGallery = Boolean(
          externalPhotoGallery &&
            externalPhotoGallery.items.length > 0 &&
            externalPhotoGallery.items.some((m) => m.id === photoLightbox.id)
        );
        const viewerImages = usingExternalGallery
          ? externalPhotoGallery!.items
          : db.mediaItems.filter((m) => m.mediaType === 'image');
        const currentIdx = usingExternalGallery
          ? externalPhotoGallery!.index
          : viewerImages.findIndex((m) => m.id === photoLightbox.id);
        const stepViewerPhoto = (delta: -1 | 1) => {
          if (viewerImages.length <= 1 || currentIdx === -1) return;
          const nextIdx = stepExternalSiblingIndex(viewerImages.length, currentIdx, delta);
          if (nextIdx < 0) return;
          if (usingExternalGallery && externalPhotoGallery) {
            setExternalPhotoGallery({ items: externalPhotoGallery.items, index: nextIdx });
          }
          setPhotoLightbox(viewerImages[nextIdx]);
        };
        const handleDeleteLightboxPhoto = async (target: MediaItem) => {
          if (target.originalPath && hasRealFilesystemPath(target.originalPath)) {
            const res = await moveMediaFileToRecycleBin(target.originalPath);
            if (!res.success) {
              showVaultToast(res.message || 'تعذر نقل الصورة إلى سلة المهملات', 3500);
              return;
            }
          }
          if (usingExternalGallery && externalPhotoGallery) {
            const remaining = externalPhotoGallery.items.filter((m) => m.id !== target.id);
            if (remaining.length === 0) {
              setExternalPhotoGallery(null);
              setPhotoLightbox(null);
            } else {
              const nextIdx = Math.min(externalPhotoGallery.index, remaining.length - 1);
              setExternalPhotoGallery({ items: remaining, index: nextIdx });
              setPhotoLightbox(remaining[nextIdx]);
            }
          } else {
            const nextPhoto = resolvePostDeleteViewerItem(viewerImages, target.id);
            updateDb((prev) => ({
              ...prev,
              mediaItems: prev.mediaItems.filter((m) => m.id !== target.id),
            }));
            setPhotoLightbox(nextPhoto);
          }
          showVaultToast('تم نقل الصورة إلى سلة المهملات', 2800);
        };
        return (
          <Suspense fallback={null}>
            <NexusPhotoViewer
              item={photoLightbox}
              galleryItems={viewerImages}
              onSelectItem={(selected) => {
                setPhotoLightbox(selected);
                if (usingExternalGallery && externalPhotoGallery) {
                  const foundIdx = externalPhotoGallery.items.findIndex((m) => m.id === selected.id);
                  if (foundIdx >= 0) {
                    setExternalPhotoGallery({
                      items: externalPhotoGallery.items,
                      index: foundIdx,
                    });
                  }
                }
              }}
              onToggleFavorite={
                !usingExternalGallery
                  ? (id) => {
                      updateDb((prev) => ({
                        ...prev,
                        mediaItems: prev.mediaItems.map((m) =>
                          m.id === id ? { ...m, favorite: !m.favorite } : m
                        ),
                      }));
                      setPhotoLightbox((prev) =>
                        prev && prev.id === id ? { ...prev, favorite: !prev.favorite } : prev
                      );
                    }
                  : undefined
              }
              onClose={() => {
                setPhotoLightbox(null);
                setExternalPhotoGallery(null);
                if (!usingExternalGallery && activeNavTab === 'HOME') {
                  navigateTo('win-album');
                }
              }}
              hasPrev={viewerImages.length > 1}
              hasNext={viewerImages.length > 1}
              onPrev={() => stepViewerPhoto(-1)}
              onNext={() => stepViewerPhoto(1)}
              onDeleteItem={handleDeleteLightboxPhoto}
              onOpenAlbum={
                usingExternalGallery
                  ? () => {
                      setPhotoLightbox(null);
                      setExternalPhotoGallery(null);
                      navigateTo('win-album');
                    }
                  : undefined
              }
              onUpdateItem={(updated) => {
                setPhotoLightbox(updated);
                if (usingExternalGallery && externalPhotoGallery) {
                  setExternalPhotoGallery({
                    index: externalPhotoGallery.index,
                    items: externalPhotoGallery.items.map((m) => (m.id === updated.id ? updated : m)),
                  });
                } else {
                  updateDb((prev) => ({
                    ...prev,
                    mediaItems: prev.mediaItems.map((m) => (m.id === updated.id ? updated : m)),
                  }));
                }
              }}
              customAlbums={normalizeAlbumConfig(db.albumConfig).customAlbums}
              onToggleVirtualAlbum={
                !usingExternalGallery
                  ? (itemId, albumId) => {
                      updateDb((prev) => ({
                        ...prev,
                        mediaItems: toggleMediaItemsInVirtualAlbum(prev.mediaItems, [itemId], albumId),
                      }));
                      setPhotoLightbox((prev) => {
                        if (!prev || prev.id !== itemId) return prev;
                        const updated = toggleMediaItemsInVirtualAlbum([prev], [itemId], albumId)[0];
                        return updated || prev;
                      });
                    }
                  : undefined
              }
              onAddCopiedItem={(created) => {
                if (usingExternalGallery && externalPhotoGallery) {
                  const nextItems = [...externalPhotoGallery.items];
                  nextItems.splice(externalPhotoGallery.index + 1, 0, created);
                  setExternalPhotoGallery({
                    items: nextItems,
                    index: externalPhotoGallery.index + 1,
                  });
                } else {
                  updateDb((prev) => ({
                    ...prev,
                    mediaItems: [created, ...prev.mediaItems],
                  }));
                }
                setPhotoLightbox(created);
              }}
            />
          </Suspense>
        );
      })()}

      {/* Comprehensive Admin & Design Studio Modal */}
      {adminModalOpen && (
        <WindowErrorBoundary windowTitle="الإعدادات والمظهر">
          <Suspense fallback={null}>
            <AdminDesignModal
              isOpen={adminModalOpen}
              initialTab={adminInitialTab}
              db={db}
              onUpdateDb={updateDb}
              onClose={() => setAdminModalOpen(false)}
              onToggleTrueFullscreen={handleToggleFullscreen}
              onSyncVault={handleSyncVault}
              onShowToast={showVaultToast}
              desktopShellStatus={desktopShellStatus}
              onDesktopShellStatusChange={setDesktopShellStatus}
            />
          </Suspense>
        </WindowErrorBoundary>
      )}

      {/* Deep Focus Zen Modal (TickTick / Sunsama) */}
      {focusZenOpen && (
        <WindowErrorBoundary windowTitle="وضع التركيز العميق">
          <Suspense fallback={null}>
            <FocusZenModal
              isOpen={focusZenOpen}
              onClose={() => setFocusZenOpen(false)}
              tasks={db.tasks}
              initialTaskId={focusZenTaskId}
              focusStats={focusStats}
              ambientPreset={ambientPreset}
              onSelectAmbientPreset={handleSelectAmbientPreset}
              onCompleteSession={handleCompleteFocusSession}
              onCompleteTaskAndSession={handleCompleteTaskFromZen}
              onToggleSubtask={(taskId, subId) => {
                updateDb((prev) => ({
                  ...prev,
                  tasks: prev.tasks.map((t) =>
                    t.id === taskId
                      ? {
                          ...t,
                          subtasks: (t.subtasks || []).map((s) =>
                            s.id === subId ? { ...s, completed: !s.completed } : s
                          ),
                        }
                      : t
                  ),
                }));
              }}
            />
          </Suspense>
        </WindowErrorBoundary>
      )}
    </div>
  );
}
