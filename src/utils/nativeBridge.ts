import type {
  AudioTrackItem,
  BookItem,
  DesktopShellConfig,
  DesktopShellStatus,
  LastAudioSession,
  MangaProject,
  MediaItem,
  NexusDatabase,
  NoteItem,
  PlayedVideoEntry,
  TvEpisode,
  WatchedCategory,
  WatchedFoldersConfig,
} from '../types/nexus.ts';
import { extractEmbeddedSubtitlesFromAnySource } from './ebmlSubtitleDemuxer.ts';
import {
  ALL_AUDIO_EXTENSIONS,
  ALL_IMAGE_EXTENSIONS,
  ALL_VIDEO_EXTENSIONS,
  createInitialDatabase,
  DEFAULT_DESIGN_CONFIG,
  DEFAULT_DESKTOP_SHELL_CONFIG,
  DEFAULT_WINDOWS,
  evaluateMediaPlaybackAuthorization,
  type ExternalMediaOpenEvent,
  extractFolderDisplayName,
  extractLocalPathFromMediaUrl,
  isSupportedAudioFile,
  isSupportedImageFile,
  isSupportedVideoFile,
  normalizeAlbumConfig,
  normalizeCalendarEvent,
  normalizeDesktopShellConfig,
  normalizeFinanceEntry,
  normalizeFocusStats,
  normalizeGoalItem,
  normalizeHabitItem,
  normalizeLastAudioSession,
  normalizeMangaProject,
  normalizeNoteItem,
  normalizeTaskItem,
  normalizeVaultPathInput,
  parseSeasonEpisode,
  sortSubtitleTracksByPriority,
} from './nexusLogic.ts';

const browserFileRegistry = new Map<string, File>();

export function registerBrowserFileForUrl(blobUrl: string, file: File) {
  if (blobUrl && file) {
    browserFileRegistry.set(blobUrl, file);
  }
}

export function getBrowserFileForUrl(blobUrl?: string): File | undefined {
  if (!blobUrl) return undefined;
  return browserFileRegistry.get(blobUrl);
}

export const BROWSER_MEDIA_ACCEPT = [
  'image/*',
  'video/*',
  ...ALL_IMAGE_EXTENSIONS,
  ...ALL_VIDEO_EXTENSIONS,
].join(',');

export const BROWSER_VIDEO_ACCEPT = ['video/*', ...ALL_VIDEO_EXTENSIONS].join(',');

export const BROWSER_AUDIO_ACCEPT = ['audio/*', ...ALL_AUDIO_EXTENSIONS].join(',');

export interface VaultSyncResponse {
  success: boolean;
  rootLabel?: string;
  vaultPath?: string;
  action?: 'loaded' | 'saved';
  database?: Record<string, unknown> | null;
  message: string;
}

export interface SubtitleTrackInfo {
  id: string;
  label: string;
  lang: string;
  source: 'embedded' | 'companion';
  content: string;
  isDefault?: boolean;
  isForced?: boolean;
}

declare global {
  interface Window {
    pywebview?: {
      api: {
        load_db: () => Promise<string>;
        save_db: (jsonStr: string) => Promise<void>;
        save_audio_progress?: (jsonStr: string) => Promise<void>;
        get_vault_config?: () => Promise<{
          vaultPath: string;
          watchedFolders?: Record<string, unknown>;
        }>;
        set_vault_path?: (
          customPath: string,
          mode?: 'auto' | 'load' | 'save',
          dbJson?: string
        ) => Promise<VaultSyncResponse>;
        pick_vault_folder?: (
          mode?: 'auto' | 'load' | 'save',
          dbJson?: string
        ) => Promise<VaultSyncResponse>;
        sync_vault_files: (
          folderName: string,
          dbJson: string
        ) => Promise<VaultSyncResponse>;
        open_vault_folder: (customPath?: string) => Promise<void>;
        scan_media_folder: () => Promise<{ items: MediaItem[]; folderName: string }>;
        pick_media_files: () => Promise<MediaItem[]>;
        pick_note_image: () => Promise<{ objectUrl: string; originalPath: string; fileName: string } | null>;
        scan_books_folder: () => Promise<{ books: BookItem[]; folderName: string }>;
        pick_single_book: () => Promise<BookItem | null>;
        read_book_for_ocr: (fullPath: string) => Promise<{ fileDataBase64?: string; mimeType?: string; rawText?: string }>;
        scan_tv_folder: () => Promise<{ episodes: TvEpisode[]; folderName: string }>;
        pick_tv_files?: () => Promise<TvEpisode[]>;
        launch_external: (target: string) => Promise<void>;
        toggle_fullscreen?: () => Promise<{ fullscreen: boolean }>;
        set_fullscreen?: (enable: boolean, persist?: boolean) => Promise<{ fullscreen: boolean }>;
        get_window_state?: () => Promise<{ fullscreen: boolean; x?: number; y?: number }>;
        move_window?: (x: number, y: number) => Promise<{ ok: boolean; x?: number; y?: number }>;
        move_window_by?: (dx: number, dy: number) => Promise<{ ok: boolean; x?: number; y?: number }>;
        snap_window_top?: () => Promise<{ ok: boolean; x?: number; y?: number }>;
        minimize_window?: () => Promise<boolean>;
        maximize_window?: () => Promise<boolean>;
        restore_window?: () => Promise<boolean>;
        close_window?: () => Promise<boolean>;
        get_desktop_shell_status?: () => Promise<DesktopShellStatus>;
        update_desktop_shell_config?: (cfgOrJson: Partial<DesktopShellConfig> | string) => Promise<DesktopShellStatus>;
        set_desktop_layer?: (layer: 'desktop' | 'foreground') => Promise<{ ok: boolean; layer: 'desktop' | 'foreground' }>;
        set_startup_enabled?: (enabled: boolean) => Promise<DesktopShellStatus>;
        reapply_desktop_bounds?: () => Promise<{ ok: boolean }>;
        get_video_subtitles?: (videoPath: string) => Promise<{ tracks: SubtitleTrackInfo[] }>;
        pick_subtitle_file?: () => Promise<SubtitleTrackInfo | null>;
        pick_executable?: () => Promise<{ name: string; exePath: string } | null>;
        pick_file?: () => Promise<string>;
        pick_folder?: () => Promise<string>;
        launch_app?: (exePath: string, fileArg?: string) => Promise<{ success: boolean; message: string }>;
        embed_app_window?: (exePath: string) => Promise<{ success: boolean; message: string }>;
        get_watched_folders?: () => Promise<{
          success: boolean;
          vaultPath: string;
          watched: WatchedFoldersConfig;
        }>;
        update_watched_folder?: (
          category: WatchedCategory,
          action: string,
          folderPath?: string,
          oldFolderPath?: string,
          dbJson?: string
        ) => Promise<WatchedFoldersUpdateResponse>;
        rescan_watched_folders?: (
          category?: WatchedCategory | 'all',
          dbJson?: string
        ) => Promise<WatchedFoldersUpdateResponse>;
        import_notion_payload?: (
          mode: string,
          zipBase64?: string,
          filesJson?: { relativePath: string; content: string; imageDataUrl?: string }[],
          folderPath?: string,
          currentNotesJson?: NoteItem[]
        ) => Promise<NotionImportResponse>;
        sync_notes_folder?: (
          action: string,
          folderPath?: string,
          notesJson?: NoteItem[]
        ) => Promise<NotesSyncResponse>;
        save_manga_page?: (
          projectId: string,
          fileName: string,
          base64Data: string
        ) => Promise<{
          success: boolean;
          imageUrl: string;
          originalPath: string;
          fileName: string;
          message?: string;
        }>;
        reveal_in_explorer?: (
          targetPath: string,
          isDirectory?: boolean
        ) => Promise<{ success: boolean; filePath?: string; folderPath?: string; message?: string }>;
        get_snapshot_settings?: () => Promise<{ success: boolean; defaultDir: string }>;
        save_video_snapshot?: (
          payloadJson: string
        ) => Promise<{
          success: boolean;
          savedPath?: string;
          folderPath?: string;
          fileName?: string;
          message?: string;
        }>;
        [key: string]: any;
      };
    };
  }
}

export interface WatchedFoldersUpdateResponse {
  success: boolean;
  needsManualPath?: boolean;
  vaultPath?: string;
  watched?: WatchedFoldersConfig;
  mediaItems?: MediaItem[];
  books?: BookItem[];
  tvEpisodes?: TvEpisode[];
  audioTracks?: AudioTrackItem[];
  stats?: Record<string, unknown>;
  allStats?: Record<string, unknown>;
  message: string;
}

const DB_STORAGE_KEYS = ['LIFE_OS_DB', 'NEXUS_OS_DB', 'nexus_spatial_os_db_v1'];

// معرفات العناصر الافتراضية القديمة ليتم مسحها تلقائياً إن وجدت في الذاكرة المؤقتة
const LEGACY_DEMO_IDS = new Set([
  'media-1',
  'media-2',
  'media-3',
  'media-4',
  'media-5',
  'media-6',
  'bk-1',
  'bk-2',
  'bk-3',
  'bk-4',
  'bk-5',
  'bk-6',
  'ep-1',
  'ep-2',
  'ep-3',
  'note-1',
  'note-2',
  'goal-1',
  'goal-2',
  'st-1',
  'st-2',
  'st-3',
  'st-4',
  'st-5',
  'st-6',
]);

export function isPyWebview(): boolean {
  return typeof window !== 'undefined' && Boolean(window.pywebview?.api);
}

export function normalizeDatabase(
  raw: Partial<NexusDatabase> | Record<string, unknown> | null | undefined,
  overrideVaultPath?: string
): NexusDatabase {
  const initial = createInitialDatabase();
  if (!raw || typeof raw !== 'object') {
    if (overrideVaultPath) {
      const cleanOverride = normalizeVaultPathInput(overrideVaultPath);
      return {
        ...initial,
        vaultPath: cleanOverride,
        vaultLabel: extractFolderDisplayName(cleanOverride),
      };
    }
    return initial;
  }

  const r = raw as Record<string, any>;
  const rawMedia = (r.mediaItems || r.mediaGallery || r.media || r.gallery || []) as MediaItem[];
  const rawBooks = (r.books || r.bookItems || r.library || r.booksList || []) as BookItem[];
  const rawTv = (r.tvEpisodes || r.localTvEpisodes || r.episodes || r.tv || []) as any[];
  const rawNotes = Array.isArray(r.notes) ? r.notes : [];
  const rawTasks = Array.isArray(r.tasks) ? r.tasks : [];
  const rawGoals = Array.isArray(r.annualGoals)
    ? r.annualGoals
    : Array.isArray(r.yearlyGoals)
    ? r.yearlyGoals
    : [];
  const rawHabits = Array.isArray(r.habits) ? r.habits : [];
  const rawCalendarEvents = Array.isArray(r.calendarEvents) ? r.calendarEvents : [];
  const rawFinanceEntries = Array.isArray(r.financeEntries) ? r.financeEntries : [];
  const rawMangaProjects = Array.isArray(r.mangaProjects) ? r.mangaProjects : [];
  const rawAudioTracks = Array.isArray(r.audioTracks)
    ? r.audioTracks
    : Array.isArray(r.musicTracks)
    ? r.musicTracks
    : [];
  const rawPlayedVideos = Array.isArray(r.playedVideoHistory) ? r.playedVideoHistory : [];

  // تصفية أي بيانات افتراضية سابقة وتوحيد هيكل الوسائط والمسلسلات مع مسار سريع للعناصر المهيأة مسبقاً
  const fallbackToday = new Date().toISOString().slice(0, 10);
  const cleanMedia: MediaItem[] = [];
  if (Array.isArray(rawMedia)) {
    for (let idx = 0; idx < rawMedia.length; idx++) {
      const m: any = rawMedia[idx];
      if (!m || LEGACY_DEMO_IDS.has(m.id)) continue;

      if (
        typeof m.id === 'string' &&
        m.id.length > 0 &&
        (m.mediaType === 'image' || m.mediaType === 'video') &&
        typeof m.dataUrl === 'string' &&
        typeof m.dateTaken === 'string' &&
        m.dateTaken.length > 0 &&
        typeof m.year === 'string' &&
        m.year.length > 0 &&
        typeof m.folder === 'string' &&
        typeof m.notes === 'string' &&
        typeof m.place === 'string' &&
        typeof m.fileSize === 'string' &&
        typeof m.resolution === 'string' &&
        Array.isArray(m.tags) &&
        Array.isArray(m.virtualAlbums) &&
        Array.isArray(m.palette)
      ) {
        if (
          m.aspectRatio === undefined &&
          typeof m.width === 'number' &&
          typeof m.height === 'number' &&
          m.width > 0 &&
          m.height > 0
        ) {
          cleanMedia.push({
            ...m,
            aspectRatio: Number((m.width / m.height).toFixed(4)),
          } as MediaItem);
        } else {
          cleanMedia.push(m as MediaItem);
        }
        continue;
      }

      const rawUrl = String(m.dataUrl || m.url || m.objectUrl || '');
      const rawPath = String(m.originalPath || m.path || '');
      const extractedPath = extractLocalPathFromMediaUrl(rawUrl, rawPath);
      const isVid =
        m.mediaType === 'video' ||
        m.type === 'video' ||
        isSupportedVideoFile(extractedPath || rawPath || rawUrl);
      const dateTaken = String(m.dateTaken || m.dateAdded || m.date || fallbackToday);
      cleanMedia.push({
        id: String(m.id || `media-item-${idx}`),
        title: String(m.title || m.name || `ملف ${idx + 1}`),
        mediaType: isVid ? 'video' : 'image',
        dataUrl: rawUrl,
        originalPath: rawPath || undefined,
        fileSize: String(m.fileSize || m.sizeLabel || '1.5 MB'),
        dateTaken,
        year: String(m.year || dateTaken.slice(0, 4) || '2026'),
        place: String(m.place || 'المعرض المحلي'),
        virtualAlbums: Array.isArray(m.virtualAlbums) ? m.virtualAlbums : [],
        resolution: String(m.resolution || (isVid ? '1080p FHD' : 'HD')),
        tags: Array.isArray(m.tags) ? m.tags : [],
        notes: String(m.notes || ''),
        palette: Array.isArray(m.palette) ? m.palette : ['#06b6d4', '#3b82f6'],
        folder: String(m.folder || m.category || 'عام'),
        favorite: Boolean(m.favorite),
        width: typeof m.width === 'number' && m.width > 0 ? m.width : undefined,
        height: typeof m.height === 'number' && m.height > 0 ? m.height : undefined,
        aspectRatio:
          typeof m.aspectRatio === 'number' && Number.isFinite(m.aspectRatio) && m.aspectRatio > 0
            ? m.aspectRatio
            : typeof m.width === 'number' && typeof m.height === 'number' && m.width > 0 && m.height > 0
            ? Number((m.width / m.height).toFixed(4))
            : undefined,
        thumbnailUrl: typeof m.thumbnailUrl === 'string' && m.thumbnailUrl ? m.thumbnailUrl : undefined,
      });
    }
  }
  const cleanBooks: BookItem[] = Array.isArray(rawBooks)
    ? rawBooks
        .filter((b) => b && !LEGACY_DEMO_IDS.has(b.id))
        .map((b: any, idx: number) => {
          const rawUrl = String(b.fileObjectUrl || b.fileUrl || b.objectUrl || b.url || '');
          const rawOrigPath = String(
            b.originalPath || b.path || extractLocalPathFromMediaUrl(rawUrl) || ''
          );
          const candidateExtSource = (rawOrigPath || rawUrl || String(b.title || '')).toLowerCase();
          const rawFmt = String(b.format || b.fileType || '').toLowerCase();
          const format: BookItem['format'] =
            rawFmt === 'pdf' || candidateExtSource.includes('.pdf')
              ? 'pdf'
              : rawFmt === 'md' || candidateExtSource.includes('.md')
              ? 'md'
              : 'txt';
          return {
            ...b,
            id: String(b.id || `bk-${Date.now()}-${idx}`),
            title: String(b.title || 'كتاب محلي'),
            author: String(b.author || 'كتاب إلكتروني'),
            format,
            progress: Math.max(0, Math.min(100, Number(b.progress) || 0)),
            totalPages: Number(b.totalPages) || 0,
            currentPage: Math.max(1, Number(b.currentPage) || 1),
            status: b.status || 'Reading',
            coverColor: String(b.coverColor || 'from-slate-700 to-slate-900'),
            fileSize: String(b.fileSize || 'PDF'),
            fileObjectUrl: rawUrl,
            originalPath: rawOrigPath || undefined,
            pageTheme: b.pageTheme || 'white',
          };
        })
    : [];
  const cleanTv: TvEpisode[] = Array.isArray(rawTv)
    ? rawTv
        .filter((ep) => ep && !LEGACY_DEMO_IDS.has(ep.id))
        .map((ep: any, idx: number) => {
          const rawObjUrl = String(ep.objectUrl || ep.videoUrl || ep.url || '');
          const rawOrigPath = String(
            ep.originalPath || ep.path || extractLocalPathFromMediaUrl(rawObjUrl) || ''
          );
          const pathBaseName = rawOrigPath
            ? rawOrigPath.replace(/\\/g, '/').split('/').filter(Boolean).pop() || ''
            : '';
          const fileName = String(
            ep.fileName || ep.title || ep.name || ep.episodeTitle || pathBaseName || `Episode_${idx + 1}.mp4`
          );
          const parsedSE = parseSeasonEpisode(fileName, idx);
          return {
            ...ep,
            id: String(ep.id || `tv-ep-${idx}`),
            title: String(
              ep.title || ep.name || ep.episodeTitle || fileName.replace(/\.[^/.]+$/, '') || `الحلقة ${idx + 1}`
            ),
            showName: String(ep.showName || ep.seriesName || ep.seriesTitle || 'مسلسل محلي'),
            seasonNumber: Number(ep.seasonNumber ?? parsedSE.season ?? 1),
            episodeNumber: Number(ep.episodeNumber ?? parsedSE.episode ?? idx + 1),
            fileName,
            originalPath: rawOrigPath || undefined,
            fileSize: String(ep.fileSize || ep.sizeLabel || '500 MB'),
            objectUrl: rawObjUrl,
            watched: Boolean(ep.watched),
            resumeTime: ep.resumeTime ?? ep.lastPositionSec ?? ep.lastPlaybackTime ?? 0,
            durationSec:
              typeof ep.durationSec === 'number' && Number.isFinite(ep.durationSec) && ep.durationSec > 0
                ? Math.round(ep.durationSec)
                : undefined,
          };
        })
    : [];
  const cleanNotes = rawNotes
    .filter((n: any) => {
      if (!n || LEGACY_DEMO_IDS.has(n.id)) return false;
      const firstBlockText = String(n?.blocks?.[0]?.content || '');
      if (
        firstBlockText.includes('السطر الأول في الملاحظة الذكية') ||
        firstBlockText.includes('السطر الأول في دفتر الملاحظات الذكي')
      ) {
        return false;
      }
      return true;
    })
    .map((n: any, idx: number) => normalizeNoteItem(n, idx));
  const cleanTasks = rawTasks.map((t: any, idx: number) => normalizeTaskItem(t, idx));
  const cleanGoals = rawGoals
    .filter((g: any) => g && !LEGACY_DEMO_IDS.has(g.id))
    .map((g: any, idx: number) => normalizeGoalItem(g, idx));
  const cleanHabits = rawHabits.map((h: any, idx: number) => normalizeHabitItem(h, idx));
  const cleanCalendarEvents = rawCalendarEvents.map((ev: any, idx: number) =>
    normalizeCalendarEvent(ev, idx)
  );
  const cleanFinanceEntries = rawFinanceEntries.map((fe: any, idx: number) =>
    normalizeFinanceEntry(fe, idx)
  );
  const cleanMangaProjects: MangaProject[] = rawMangaProjects
    .filter((mp: any) => mp && typeof mp === 'object')
    .map((mp: any, idx: number) => normalizeMangaProject(mp, idx));

  const cleanAudioTracks: AudioTrackItem[] = rawAudioTracks
    .filter((tr: any) => tr && typeof tr === 'object')
    .map((tr: any, idx: number) => {
      const rawUrl = String(tr.objectUrl || tr.url || tr.audioUrl || '');
      const rawOrigPath = String(
        tr.originalPath || tr.path || extractLocalPathFromMediaUrl(rawUrl) || ''
      );
      const pathBaseName = rawOrigPath
        ? rawOrigPath.replace(/\\/g, '/').split('/').filter(Boolean).pop() || ''
        : '';
      const fileName = String(tr.fileName || pathBaseName || tr.title || `Track_${idx + 1}.mp3`);
      const extMatch = fileName.match(/\.([a-zA-Z0-9]+)$/);
      return {
        id: String(tr.id || `audio-track-${idx}`),
        title: String(tr.title || fileName.replace(/\.[^/.]+$/, '') || `مقطع صوتي ${idx + 1}`),
        artist: String(tr.artist || tr.folder || 'مجلد الموسيقى'),
        album: String(tr.album || tr.folder || 'مجلد الموسيقى'),
        folder: String(tr.folder || tr.album || 'مجلد الموسيقى'),
        fileName,
        format: String(tr.format || (extMatch ? extMatch[1].toUpperCase() : 'MP3')),
        fileSize: String(tr.fileSize || '—'),
        durationSec: typeof tr.durationSec === 'number' && Number.isFinite(tr.durationSec) ? tr.durationSec : undefined,
        objectUrl: rawUrl,
        originalPath: rawOrigPath || undefined,
        favorite: Boolean(tr.favorite),
        dateAdded: String(tr.dateAdded || tr.addedAt || new Date().toISOString().slice(0, 10)),
        playCount: typeof tr.playCount === 'number' ? tr.playCount : undefined,
        resumeTime:
          typeof tr.resumeTime === 'number'
            ? tr.resumeTime
            : typeof tr.lastPositionSec === 'number'
            ? tr.lastPositionSec
            : undefined,
        coverUrl: typeof tr.coverUrl === 'string' && tr.coverUrl ? tr.coverUrl : undefined,
        customOrder:
          typeof tr.customOrder === 'number' && Number.isFinite(tr.customOrder)
            ? tr.customOrder
            : undefined,
        mediaKind:
          tr.mediaKind === 'video' || tr.mediaKind === 'audio'
            ? tr.mediaKind
            : isSupportedVideoFile(fileName)
            ? 'video'
            : 'audio',
      };
    });

  const cleanPlayedVideos: PlayedVideoEntry[] = rawPlayedVideos
    .filter((pv: any) => pv && typeof pv === 'object' && (pv.url || pv.originalPath))
    .map((pv: any, idx: number) => {
      const rawSrc = pv.sourceType || pv.source;
      const sourceType: PlayedVideoEntry['sourceType'] =
        rawSrc === 'series' || rawSrc === 'album' ? rawSrc : 'custom';
      return {
        id: String(pv.id || `played-vid-${idx}`),
        title: String(pv.title || `فيديو ${idx + 1}`),
        showName:
          typeof pv.showName === 'string'
            ? pv.showName
            : typeof pv.subtitle === 'string'
            ? pv.subtitle
            : undefined,
        url: String(pv.url || ''),
        originalPath: typeof pv.originalPath === 'string' && pv.originalPath ? pv.originalPath : undefined,
        sourceType,
        playedAt: String(pv.playedAt || new Date().toISOString()),
        durationSec: typeof pv.durationSec === 'number' ? pv.durationSec : undefined,
        resumeTime:
          typeof pv.resumeTime === 'number'
            ? pv.resumeTime
            : typeof pv.lastPositionSec === 'number'
            ? pv.lastPositionSec
            : undefined,
        favorite: typeof pv.favorite === 'boolean' ? pv.favorite : undefined,
        coverUrl: typeof pv.coverUrl === 'string' && pv.coverUrl ? pv.coverUrl : undefined,
      };
    });

  // Filter out legacy Stremio and standalone Tasks windows (Tasks now lives as an integrated side feature inside Notes)
  const savedWindows = Array.isArray(r.windows)
    ? r.windows.filter(
        (sw: any) =>
          sw &&
          sw.id !== 'win-stremio' &&
          sw.builtinId !== 'stremio' &&
          String(sw.title || '').toLowerCase() !== 'stremio' &&
          sw.id !== 'win-tasks' &&
          sw.builtinId !== 'tasks'
      )
    : [];

  const mergedWindows = DEFAULT_WINDOWS.map((w) => ({ ...w }));
  const savedHasMosaicLayout = savedWindows.some(
    (sw: any) => typeof sw?.mosaicCols === 'number'
  );
  const savedHasMusicWindow = savedWindows.some(
    (sw: any) => sw?.id === 'win-music' || sw?.builtinId === 'music'
  );
  const hasCustomGridPlacement = savedWindows.some(
    (sw: any) => typeof sw?.gridColStart === 'number' || typeof sw?.gridRowStart === 'number'
  );
  const isLegacyStockMosaicLayout =
    !hasCustomGridPlacement &&
    savedWindows.some((sw: any) => sw?.id === 'win-series' && sw?.mosaicCols === 5 && sw?.order === 1) &&
    savedWindows.some((sw: any) => sw?.id === 'win-clock' && sw?.mosaicCols === 3 && sw?.order === 2) &&
    savedWindows.some((sw: any) => sw?.id === 'win-tasks' && sw?.rowSpan === 2 && sw?.order === 3);
  const shouldAdoptBalanced8Defaults =
    (!savedHasMusicWindow && !hasCustomGridPlacement) || isLegacyStockMosaicLayout;

  for (const sw of savedWindows) {
    const idx = mergedWindows.findIndex(
      (w) => w.id === sw.id || (w.builtinId && w.builtinId === sw.builtinId)
    );
    if (idx !== -1) {
      const defWin = mergedWindows[idx];
      const validColStart =
        typeof sw.gridColStart === 'number' &&
        Number.isInteger(sw.gridColStart) &&
        sw.gridColStart >= 1 &&
        sw.gridColStart <= 12
          ? sw.gridColStart
          : undefined;
      const validRowStart =
        typeof sw.gridRowStart === 'number' &&
        Number.isInteger(sw.gridRowStart) &&
        sw.gridRowStart >= 1 &&
        sw.gridRowStart <= 6
          ? sw.gridRowStart
          : undefined;

      const migratedTitle =
        defWin.id === 'win-manga' && (sw.title === 'استوديو المانجا' || sw.title === 'المانجا')
          ? defWin.title
          : defWin.id === 'win-music' && sw.title === 'الموسيقى والأصوات'
            ? defWin.title
            : sw.title || defWin.title;

      mergedWindows[idx] = {
        ...defWin,
        ...sw,
        title: migratedTitle,
        order:
          !shouldAdoptBalanced8Defaults && savedHasMosaicLayout && typeof sw.order === 'number'
            ? sw.order
            : defWin.order,
        mosaicCols:
          !shouldAdoptBalanced8Defaults &&
          (sw.mosaicCols === 3 ||
            sw.mosaicCols === 4 ||
            sw.mosaicCols === 5 ||
            sw.mosaicCols === 6 ||
            sw.mosaicCols === 8 ||
            sw.mosaicCols === 12)
            ? sw.mosaicCols
            : defWin.mosaicCols,
        rowSpan:
          !shouldAdoptBalanced8Defaults && (sw.rowSpan === 1 || sw.rowSpan === 2)
            ? sw.rowSpan
            : defWin.rowSpan,
        colSpan: sw.colSpan || defWin.colSpan,
        gridColStart: shouldAdoptBalanced8Defaults ? defWin.gridColStart : validColStart,
        gridRowStart: shouldAdoptBalanced8Defaults ? defWin.gridRowStart : validRowStart,
        visible:
          shouldAdoptBalanced8Defaults
            ? defWin.visible
            : typeof sw.visible === 'boolean'
            ? sw.visible
            : defWin.visible,
      };
    } else if (sw.kind === 'custom') {
      const validColStart =
        typeof sw.gridColStart === 'number' &&
        Number.isInteger(sw.gridColStart) &&
        sw.gridColStart >= 1 &&
        sw.gridColStart <= 12
          ? sw.gridColStart
          : undefined;
      const validRowStart =
        typeof sw.gridRowStart === 'number' &&
        Number.isInteger(sw.gridRowStart) &&
        sw.gridRowStart >= 1 &&
        sw.gridRowStart <= 6
          ? sw.gridRowStart
          : undefined;
      mergedWindows.push({
        ...sw,
        mosaicCols:
          sw.mosaicCols === 3 ||
          sw.mosaicCols === 4 ||
          sw.mosaicCols === 5 ||
          sw.mosaicCols === 6 ||
          sw.mosaicCols === 8 ||
          sw.mosaicCols === 12
            ? sw.mosaicCols
            : sw.colSpan === 2
            ? 8
            : sw.colSpan === 3
            ? 12
            : 4,
        rowSpan: sw.rowSpan === 1 || sw.rowSpan === 2 ? sw.rowSpan : 1,
        gridColStart: validColStart,
        gridRowStart: validRowStart,
      });
    }
  }

  const resolvedPath = normalizeVaultPathInput(
    overrideVaultPath ||
      (typeof r.vaultPath === 'string' ? r.vaultPath : '') ||
      (typeof r.vaultConfig?.rootPathLabel === 'string' && !r.vaultConfig.rootPathLabel.startsWith('Local:')
        ? r.vaultConfig.rootPathLabel
        : '') ||
      (typeof r.vaultLabel === 'string' && (r.vaultLabel.includes('/') || r.vaultLabel.includes('\\'))
        ? r.vaultLabel
        : '')
  );

  const resolvedLabel = resolvedPath
    ? extractFolderDisplayName(resolvedPath)
    : typeof r.vaultLabel === 'string' && r.vaultLabel
    ? extractFolderDisplayName(r.vaultLabel)
    : initial.vaultLabel;

  const rawDesign = (r.design || {}) as Record<string, any>;
  const rawWallpaper = typeof rawDesign.wallpaperUrl === 'string' ? rawDesign.wallpaperUrl : '';
  const cleanWallpaperUrl = rawWallpaper.includes('images.unsplash.com')
    ? DEFAULT_DESIGN_CONFIG.wallpaperUrl
    : typeof rawDesign.wallpaperUrl === 'string'
    ? rawWallpaper
    : DEFAULT_DESIGN_CONFIG.wallpaperUrl;

  const shouldUpgradeLegacyDesign =
    !savedHasMosaicLayout && typeof rawDesign.adaptiveGlassTint !== 'boolean';

  const normalizedDesign = {
    ...DEFAULT_DESIGN_CONFIG,
    ...(shouldUpgradeLegacyDesign
      ? {
          fontFamily: rawDesign.fontFamily || DEFAULT_DESIGN_CONFIG.fontFamily,
        }
      : rawDesign),
    layoutMode:
      rawDesign.layoutMode === 'horizontal' || rawDesign.layoutMode === 'grid'
        ? rawDesign.layoutMode
        : DEFAULT_DESIGN_CONFIG.layoutMode,
    gridCols:
      rawDesign.gridCols === 2 ||
      rawDesign.gridCols === 3 ||
      rawDesign.gridCols === 4 ||
      rawDesign.gridCols === 5
        ? rawDesign.gridCols
        : DEFAULT_DESIGN_CONFIG.gridCols,
    windowWidthPx:
      typeof rawDesign.windowWidthPx === 'number' &&
      rawDesign.windowWidthPx >= 240 &&
      rawDesign.windowWidthPx <= 600
        ? rawDesign.windowWidthPx
        : DEFAULT_DESIGN_CONFIG.windowWidthPx,
    wallpaperUrl: cleanWallpaperUrl,
    surfaceOpacity:
      typeof rawDesign.surfaceOpacity === 'number' &&
      rawDesign.surfaceOpacity >= 0.35 &&
      rawDesign.surfaceOpacity <= 0.96
        ? rawDesign.surfaceOpacity
        : DEFAULT_DESIGN_CONFIG.surfaceOpacity,
    cardBlurPx:
      typeof rawDesign.cardBlurPx === 'number' &&
      rawDesign.cardBlurPx >= 0 &&
      rawDesign.cardBlurPx <= 32
        ? rawDesign.cardBlurPx
        : DEFAULT_DESIGN_CONFIG.cardBlurPx,
    cardRadiusPx:
      typeof rawDesign.cardRadiusPx === 'number' &&
      rawDesign.cardRadiusPx >= 8 &&
      rawDesign.cardRadiusPx <= 28
        ? rawDesign.cardRadiusPx
        : DEFAULT_DESIGN_CONFIG.cardRadiusPx,
    fontFamily:
      typeof rawDesign.fontFamily === 'string' && rawDesign.fontFamily.trim().length > 0
        ? rawDesign.fontFamily
        : DEFAULT_DESIGN_CONFIG.fontFamily,
    adaptiveGlassTint:
      typeof rawDesign.adaptiveGlassTint === 'boolean'
        ? rawDesign.adaptiveGlassTint
        : rawDesign.themeId
        ? rawDesign.themeId === 'adaptive_glass'
        : true,
  };

  return {
    vaultLabel: resolvedLabel,
    vaultPath: resolvedPath,
    design: normalizedDesign,
    albumConfig: normalizeAlbumConfig(r.albumConfig),
    windows: mergedWindows.sort((a, b) => a.order - b.order),
    notes: cleanNotes,
    mediaItems: cleanMedia,
    tasks: cleanTasks,
    annualGoals: cleanGoals,
    books: cleanBooks,
    tvEpisodes: cleanTv,
    audioTracks: cleanAudioTracks,
    audioSortMode:
      r.audioSortMode === 'oldest' || r.audioSortMode === 'custom' ? r.audioSortMode : 'newest',
    audioCustomOrder: Array.isArray(r.audioCustomOrder)
      ? r.audioCustomOrder.map((id: any) => String(id)).filter(Boolean)
      : [],
    playedVideoHistory: cleanPlayedVideos,
    mangaProjects: cleanMangaProjects,
    habits: cleanHabits,
    calendarEvents: cleanCalendarEvents,
    financeEntries: cleanFinanceEntries,
    focusStats: normalizeFocusStats(r.focusStats),
    dailyIntention: typeof r.dailyIntention === 'string' ? r.dailyIntention : '',
    quickScratchpad: typeof r.quickScratchpad === 'string' ? r.quickScratchpad : '',
    lastBookId: typeof r.lastBookId === 'string' && r.lastBookId ? r.lastBookId : undefined,
    lastEpisodeId: typeof r.lastEpisodeId === 'string' && r.lastEpisodeId ? r.lastEpisodeId : undefined,
    lastAudioTrackId:
      typeof r.lastAudioTrackId === 'string' && r.lastAudioTrackId
        ? r.lastAudioTrackId
        : undefined,
    lastAudioSession: normalizeLastAudioSession(r.lastAudioSession),
    lastMangaProjectId:
      typeof r.lastMangaProjectId === 'string' && r.lastMangaProjectId
        ? r.lastMangaProjectId
        : undefined,
  };
}

export async function loadDatabaseFromStorage(): Promise<NexusDatabase> {
  const clearStaleLocalCache = () => {
    try {
      for (const key of DB_STORAGE_KEYS) {
        localStorage.removeItem(key);
      }
    } catch {
      // ignore storage errors
    }
  };

  // 1. المسار الأسرع: التحميل المباشر من الخادم المحلي (/api/load-state) من الذاكرة (مع استهلاك الجلب الاستباقي من head إن وجد)
  let serverVaultPath = '';
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    try {
      let data: any = null;
      const preloadPromise = (window as any).__NEXUS_PRELOAD_STATE__;
      if (preloadPromise) {
        (window as any).__NEXUS_PRELOAD_STATE__ = null;
        try {
          data = await preloadPromise;
        } catch {
          data = null;
        }
      }
      if (!data) {
        const resp = await fetch('/api/load-state');
        const contentType = resp.headers.get('content-type') || '';
        if (resp.ok && contentType.includes('application/json')) {
          data = await resp.json();
        }
      }
      if (data && typeof data === 'object') {
        serverVaultPath = data?.watched?.vault_dir || data?.vaultPath || '';
        if (data?.database && typeof data.database === 'object') {
          return normalizeDatabase(data.database, serverVaultPath);
        }
        clearStaleLocalCache();
        return normalizeDatabase(null, serverVaultPath);
      }
    } catch {
      // fallback to PyWebview API below
    }
  }

  // 2. التحميل المباشر من مجلد الكمبيوتر عبر جسر سطح المكتب (PyWebview) — المصدر الاحتياطي عند عدم توفر HTTP
  if (isPyWebview()) {
    try {
      const res = await window.pywebview!.api.load_db();
      if (res && res.trim().startsWith('{')) {
        const parsed = JSON.parse(res);
        let vaultPath = typeof parsed?.vaultPath === 'string' ? parsed.vaultPath : '';
        if (!vaultPath && window.pywebview!.api.get_vault_config) {
          const cfg = await window.pywebview!.api.get_vault_config();
          if (cfg?.vaultPath) vaultPath = cfg.vaultPath;
        }
        return normalizeDatabase(parsed, vaultPath);
      }
      // المجلد على الجهاز فارغ حالياً — لا تُعد أي بيانات قديمة من localStorage
      clearStaleLocalCache();
      return normalizeDatabase(null, '');
    } catch (e) {
      console.warn('PyWebview load_db fallback:', e);
    }
  }

  // 3. التحميل الاحتياطي من localStorage (فقط عند عدم توفر الخادم أو تطبيق سطح المكتب)
  for (const key of DB_STORAGE_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw && raw.trim().startsWith('{')) {
        return normalizeDatabase(JSON.parse(raw), serverVaultPath);
      }
    } catch {
      // ignore parse errors
    }
  }

  return normalizeDatabase(null, serverVaultPath);
}

let serverSaveDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let pywebviewSaveDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const AUDIO_SESSION_LOCAL_KEY = 'NEXUS_LAST_AUDIO_SESSION_V1';

function postDatabaseToServer(db: NexusDatabase, keepalive = false): void {
  try {
    const body = JSON.stringify({ database: db });
    // keepalive in Chromium has a 64KB limit; use keepalive only when safely within budget
    const useKeepalive = keepalive && body.length <= 60_000;
    fetch('/api/sync-storage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: useKeepalive,
    }).catch(() => {});
  } catch {
    // ignore network error
  }
}

function syncDatabaseViaHttp(db: NexusDatabase, immediate = false): void {
  if (serverSaveDebounceTimer) {
    clearTimeout(serverSaveDebounceTimer);
    serverSaveDebounceTimer = null;
  }
  if (immediate) {
    postDatabaseToServer(db, false);
    return;
  }
  serverSaveDebounceTimer = setTimeout(() => {
    serverSaveDebounceTimer = null;
    postDatabaseToServer(db, false);
  }, 450);
}

function writeSlimLocalStorageCache(db: NexusDatabase): void {
  try {
    const isLargeMedia =
      db.mediaItems.length > 40 || db.books.some((b) => (b.content?.length || 0) > 5000);
    const targetForLocalStorage: NexusDatabase = isLargeMedia
      ? {
          ...db,
          mediaItems: db.mediaItems.slice(0, 40),
          books: db.books.map((b) => ({ ...b, content: '', pages: undefined })),
        }
      : db;
    const slimStr = JSON.stringify(targetForLocalStorage);
    for (const key of DB_STORAGE_KEYS) {
      localStorage.setItem(key, slimStr);
    }
  } catch {
    // ignore localStorage quota limits when disk persistence is active
  }
}

/**
 * حفظ فائق الخفة (~350 بايت فقط) لآخر قصيدة/مقطع صوتي وموضع التوقف الدقيق
 * بدون إعادة تسلسل أو كتابة آلاف الصور على القرص في كل ثانية
 */
export function saveAudioProgressFast(
  session: LastAudioSession | undefined,
  lastAudioTrackId?: string,
  options?: { unload?: boolean }
): void {
  if (!session) return;
  const payloadObj = {
    lastAudioSession: session,
    lastAudioTrackId: lastAudioTrackId || (session.kind === 'music' ? session.id : undefined),
  };
  let body = '';
  try {
    body = JSON.stringify(payloadObj);
    localStorage.setItem(AUDIO_SESSION_LOCAL_KEY, body);
  } catch {
    return;
  }

  if (isPyWebview() && window.pywebview?.api.save_audio_progress) {
    try {
      void window.pywebview.api.save_audio_progress(body).catch(() => {
        // Fallback to HTTP endpoint if native bridge call fails
        fetch('/api/audio-progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: Boolean(options?.unload),
        }).catch(() => {});
      });
      return;
    } catch {
      // fall through to HTTP
    }
  }

  try {
    if (
      options?.unload &&
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function'
    ) {
      const sent = navigator.sendBeacon(
        '/api/audio-progress',
        new Blob([body], { type: 'application/json' })
      );
      if (sent) return;
    }
    fetch('/api/audio-progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: Boolean(options?.unload),
    }).catch(() => {});
  } catch {
    // ignore network errors
  }
}

export function readCachedAudioSessionFallback(): {
  lastAudioSession?: LastAudioSession;
  lastAudioTrackId?: string;
} | null {
  try {
    const raw = localStorage.getItem(AUDIO_SESSION_LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const session = normalizeLastAudioSession(parsed?.lastAudioSession);
    if (!session) return null;
    return {
      lastAudioSession: session,
      lastAudioTrackId:
        typeof parsed?.lastAudioTrackId === 'string' && parsed.lastAudioTrackId
          ? parsed.lastAudioTrackId
          : undefined,
    };
  } catch {
    return null;
  }
}

export function saveDatabaseToStorage(
  db: NexusDatabase,
  options?: { immediate?: boolean }
): void {
  const immediate = Boolean(options?.immediate);
  // 1. الحفظ المباشر في المسار المخصص على الكمبيوتر عبر PyWebview إن وجد (مع تجميع التعديلات السريعة لمنع التجميد)
  if (isPyWebview() && window.pywebview?.api.save_db) {
    if (pywebviewSaveDebounceTimer) {
      clearTimeout(pywebviewSaveDebounceTimer);
      pywebviewSaveDebounceTimer = null;
    }
    const executeNativeSave = () => {
      try {
        const fullStr = JSON.stringify(db);
        window.pywebview!.api.save_db(fullStr).catch((err) => {
          console.warn('PyWebview save_db error:', err);
          syncDatabaseViaHttp(db, immediate);
        });
      } catch (e) {
        console.warn('Serialize DB warning:', e);
        syncDatabaseViaHttp(db, immediate);
      }
    };
    if (immediate) {
      executeNativeSave();
    } else {
      pywebviewSaveDebounceTimer = setTimeout(() => {
        pywebviewSaveDebounceTimer = null;
        executeNativeSave();
      }, 450);
    }
  } else {
    // 2. المزامنة عبر الخادم المحلي في المتصفح أو عندما لا تتوفر واجهة PyWebview
    syncDatabaseViaHttp(db, immediate);
  }

  // 3. حفظ نسخة خفيفة وسريعة جداً في localStorage دون تجميد المتصفح عند وجود آلاف الصور والفيديوهات
  writeSlimLocalStorageCache(db);
}

/**
 * حفظ فوري ومضمون لآخر حالة عند إغلاق التطبيق أو تبديل التبويب
 */
export function flushDatabaseOnUnload(db: NexusDatabase): void {
  if (serverSaveDebounceTimer) {
    clearTimeout(serverSaveDebounceTimer);
    serverSaveDebounceTimer = null;
  }
  if (pywebviewSaveDebounceTimer) {
    clearTimeout(pywebviewSaveDebounceTimer);
    pywebviewSaveDebounceTimer = null;
  }
  writeSlimLocalStorageCache(db);

  if (db.lastAudioSession) {
    saveAudioProgressFast(db.lastAudioSession, db.lastAudioTrackId, { unload: true });
  }

  if (isPyWebview() && window.pywebview?.api.save_db) {
    try {
      void window.pywebview.api.save_db(JSON.stringify(db));
    } catch {
      // fallback below
    }
    return;
  }

  try {
    const body = JSON.stringify({ database: db });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function' &&
      body.length <= 60_000
    ) {
      const sent = navigator.sendBeacon(
        '/api/sync-storage',
        new Blob([body], { type: 'application/json' })
      );
      if (sent) return;
    }
    postDatabaseToServer(db, true);
  } catch {
    // ignore unload network errors
  }
}

/**
 * جلب معلومات مسار قاعدة البيانات الحالي على الكمبيوتر
 */
export async function fetchActiveVaultConfig(): Promise<{
  vaultPath: string;
  rootLabel?: string;
  watchedFolders?: Record<string, unknown>;
}> {
  if (isPyWebview() && window.pywebview?.api.get_vault_config) {
    try {
      const cfg = await window.pywebview.api.get_vault_config();
      if (cfg?.vaultPath) {
        return {
          ...cfg,
          rootLabel: extractFolderDisplayName(cfg.vaultPath),
        };
      }
    } catch {
      // fallback to HTTP
    }
  }
  try {
    const resp = await fetch('/api/vault-config');
    if (resp.ok) {
      const data = await resp.json();
      const vPath = data.vaultPath || data.watched?.vault_dir || '';
      return {
        vaultPath: vPath,
        rootLabel: data.rootLabel || extractFolderDisplayName(vPath),
        watchedFolders: data.watched,
      };
    }
  } catch {
    // ignore
  }
  return { vaultPath: '' };
}

/**
 * فتح نافذة اختيار مجلد من الكمبيوتر لتحديد مسار قاعدة البيانات (وقراءة البيانات منه أو الحفظ فيه)
 */
export async function pickComputerVaultFolder(
  currentDb: NexusDatabase,
  mode: 'auto' | 'load' | 'save' = 'auto'
): Promise<{
  success: boolean;
  vaultPath: string;
  rootLabel?: string;
  action?: 'loaded' | 'saved';
  database?: NexusDatabase;
  message: string;
}> {
  const serialized = JSON.stringify(currentDb);

  if (isPyWebview()) {
    try {
      if (window.pywebview?.api.pick_vault_folder) {
        const res = await window.pywebview.api.pick_vault_folder(mode, serialized);
        const vPath = normalizeVaultPathInput(res.vaultPath || res.rootLabel || '');
        return {
          success: Boolean(res.success),
          vaultPath: vPath,
          rootLabel: extractFolderDisplayName(vPath),
          action: res.action,
          database: res.database ? normalizeDatabase(res.database, vPath) : undefined,
          message: res.message || '',
        };
      }
      if (window.pywebview?.api.sync_vault_files) {
        const res = await window.pywebview.api.sync_vault_files(
          currentDb.vaultPath || currentDb.vaultLabel || 'Life_OS',
          serialized
        );
        const vPath = normalizeVaultPathInput(res.vaultPath || res.rootLabel || '');
        return {
          success: Boolean(res.success),
          vaultPath: vPath,
          rootLabel: extractFolderDisplayName(vPath),
          action: res.action,
          database: res.database ? normalizeDatabase(res.database, vPath) : undefined,
          message: res.message || '',
        };
      }
    } catch (e) {
      console.warn('PyWebview pick_vault_folder error:', e);
    }
  }

  try {
    const resp = await fetch('/api/pick-vault-folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, database: currentDb, db: currentDb }),
    });
    if (resp.ok) {
      const data: VaultSyncResponse = await resp.json();
      const vPath = normalizeVaultPathInput(data.vaultPath || data.rootLabel || '');
      return {
        success: Boolean(data.success),
        vaultPath: vPath,
        rootLabel: extractFolderDisplayName(vPath),
        action: data.action,
        database: data.database ? normalizeDatabase(data.database, vPath) : undefined,
        message: data.message || '',
      };
    }
  } catch {
    // ignore
  }

  return {
    success: false,
    vaultPath: currentDb.vaultPath || '',
    rootLabel: currentDb.vaultLabel || 'Life_OS',
    message: 'تعذر فتح نافذة اختيار المجلد تلقائياً — يمكنك كتابة أو لصق مسار المجلد مباشرة في الحقل المخصص.',
  };
}

/**
 * اعتماد مسار مجلد محدد على الكمبيوتر (كتابة أو لصق) ليأخذ التطبيق بيانات قاعدة البيانات منه ويحفظها فيه دائماً
 */
export async function setComputerVaultPath(
  targetPath: string,
  currentDb: NexusDatabase,
  mode: 'auto' | 'load' | 'save' = 'auto'
): Promise<{
  success: boolean;
  vaultPath: string;
  rootLabel?: string;
  action?: 'loaded' | 'saved';
  database?: NexusDatabase;
  message: string;
}> {
  const cleanPath = normalizeVaultPathInput(targetPath);
  if (!cleanPath) {
    return {
      success: false,
      vaultPath: '',
      rootLabel: 'Life_OS',
      message: 'يرجى إدخال مسار مجلد صالح داخل الكمبيوتر',
    };
  }

  const serialized = JSON.stringify({
    ...currentDb,
    vaultPath: cleanPath,
    vaultLabel: extractFolderDisplayName(cleanPath),
  });

  if (isPyWebview() && window.pywebview?.api.set_vault_path) {
    try {
      const res = await window.pywebview.api.set_vault_path(cleanPath, mode, serialized);
      const vPath = normalizeVaultPathInput(res.vaultPath || res.rootLabel || cleanPath);
      return {
        success: Boolean(res.success),
        vaultPath: vPath,
        rootLabel: extractFolderDisplayName(vPath),
        action: res.action,
        database: res.database ? normalizeDatabase(res.database, vPath) : undefined,
        message: res.message || '',
      };
    } catch (e) {
      console.warn('PyWebview set_vault_path fallback to HTTP:', e);
    }
  }

  try {
    const resp = await fetch('/api/set-vault-path', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vaultPath: cleanPath,
        mode,
        db: {
          ...currentDb,
          vaultPath: cleanPath,
          vaultLabel: extractFolderDisplayName(cleanPath),
        },
        database: {
          ...currentDb,
          vaultPath: cleanPath,
          vaultLabel: extractFolderDisplayName(cleanPath),
        },
      }),
    });
    if (resp.ok) {
      const data: VaultSyncResponse = await resp.json();
      const vPath = normalizeVaultPathInput(data.vaultPath || data.rootLabel || cleanPath);
      return {
        success: Boolean(data.success),
        vaultPath: vPath,
        rootLabel: extractFolderDisplayName(vPath),
        action: data.action,
        database: data.database ? normalizeDatabase(data.database, vPath) : undefined,
        message: data.message || '',
      };
    }
  } catch (e) {
    console.warn('HTTP /api/set-vault-path error:', e);
  }

  return {
    success: false,
    vaultPath: cleanPath,
    rootLabel: extractFolderDisplayName(cleanPath),
    message: 'تعذر الاتصال بالخادم المحلي لحفظ المسار',
  };
}

export async function openVaultFolderOnComputer(
  vaultPath?: string
): Promise<{ success: boolean; message: string }> {
  if (isPyWebview() && window.pywebview?.api.open_vault_folder) {
    try {
      await window.pywebview.api.open_vault_folder(vaultPath);
      return { success: true, message: 'تم فتح مجلد قاعدة البيانات على الكمبيوتر' };
    } catch {
      // fallback
    }
  }
  try {
    const resp = await fetch('/api/open-vault-folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootPathLabel: vaultPath, vaultPath }),
    });
    if (resp.ok) {
      const data = await resp.json();
      return {
        success: Boolean(data.success ?? true),
        message: data.message || 'تم فتح مجلد قاعدة البيانات',
      };
    }
  } catch {
    // ignore
  }
  return {
    success: true,
    message: 'تمت الإشارة إلى مسار مجلد قاعدة البيانات على الكمبيوتر',
  };
}

function normalizeWatchedConfig(raw: any): WatchedFoldersConfig {
  return {
    vault_dir: typeof raw?.vault_dir === 'string' ? raw.vault_dir : '',
    media_folders: Array.isArray(raw?.media_folders) ? raw.media_folders.map(String).filter(Boolean) : [],
    books_folders: Array.isArray(raw?.books_folders) ? raw.books_folders.map(String).filter(Boolean) : [],
    tv_folders: Array.isArray(raw?.tv_folders) ? raw.tv_folders.map(String).filter(Boolean) : [],
    music_folders: Array.isArray(raw?.music_folders) ? raw.music_folders.map(String).filter(Boolean) : [],
  };
}

function normalizeReconcileCollectionsPayload(res: any): WatchedFoldersUpdateResponse {
  const dummyDb = normalizeDatabase({
    mediaItems: Array.isArray(res?.mediaItems) ? res.mediaItems : [],
    books: Array.isArray(res?.books) ? res.books : [],
    tvEpisodes: Array.isArray(res?.tvEpisodes) ? res.tvEpisodes : [],
    audioTracks: Array.isArray(res?.audioTracks) ? res.audioTracks : [],
  });
  return {
    success: Boolean(res?.success),
    needsManualPath: Boolean(res?.needsManualPath),
    vaultPath: typeof res?.vaultPath === 'string' ? res.vaultPath : undefined,
    watched: res?.watched ? normalizeWatchedConfig(res.watched) : undefined,
    mediaItems: Array.isArray(res?.mediaItems) ? dummyDb.mediaItems : undefined,
    books: Array.isArray(res?.books) ? dummyDb.books : undefined,
    tvEpisodes: Array.isArray(res?.tvEpisodes) ? dummyDb.tvEpisodes : undefined,
    audioTracks: Array.isArray(res?.audioTracks) ? dummyDb.audioTracks : undefined,
    stats: res?.stats,
    allStats: res?.allStats,
    message: String(res?.message || ''),
  };
}

export async function fetchWatchedFolders(): Promise<{
  success: boolean;
  vaultPath: string;
  watched: WatchedFoldersConfig;
}> {
  if (isPyWebview() && window.pywebview?.api.get_watched_folders) {
    try {
      const res = await window.pywebview.api.get_watched_folders();
      if (res?.watched) {
        return {
          success: true,
          vaultPath: res.vaultPath || '',
          watched: normalizeWatchedConfig(res.watched),
        };
      }
    } catch {
      // fallback to HTTP
    }
  }
  try {
    const resp = await fetch('/api/watched-folders');
    if (resp.ok) {
      const data = await resp.json();
      return {
        success: Boolean(data.success ?? true),
        vaultPath: String(data.vaultPath || ''),
        watched: normalizeWatchedConfig(data.watched || data),
      };
    }
  } catch {
    // ignore
  }
  return {
    success: false,
    vaultPath: '',
    watched: { media_folders: [], books_folders: [], tv_folders: [], music_folders: [] },
  };
}

export async function updateWatchedFolderAction(params: {
  category: WatchedCategory;
  action: 'add' | 'remove' | 'replace' | 'browse_add' | 'browse_replace';
  folderPath?: string;
  oldFolderPath?: string;
  database?: NexusDatabase;
}): Promise<WatchedFoldersUpdateResponse> {
  const { category, action, folderPath = '', oldFolderPath = '', database } = params;
  if (isPyWebview() && window.pywebview?.api.update_watched_folder) {
    try {
      const res = await window.pywebview.api.update_watched_folder(
        category,
        action,
        folderPath,
        oldFolderPath,
        database ? JSON.stringify(database) : undefined
      );
      return normalizeReconcileCollectionsPayload(res);
    } catch (e) {
      console.warn('PyWebview update_watched_folder fallback to HTTP:', e);
    }
  }
  try {
    const resp = await fetch('/api/watched-folders/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category,
        action,
        folderPath,
        oldFolderPath,
        database,
      }),
    });
    if (resp.ok) {
      const data = await resp.json();
      return normalizeReconcileCollectionsPayload(data);
    }
  } catch {
    // ignore
  }
  return {
    success: false,
    message: 'تعذر الاتصال بالخادم لتحديث المجلدات',
  };
}

export async function rescanWatchedFolders(
  category: WatchedCategory | 'all' = 'all',
  database?: NexusDatabase
): Promise<WatchedFoldersUpdateResponse> {
  const compactDb =
    database && category !== 'all'
      ? category === 'tv'
        ? { tvEpisodes: database.tvEpisodes }
        : category === 'books'
          ? { books: database.books }
          : category === 'music'
            ? { audioTracks: database.audioTracks }
            : { mediaItems: database.mediaItems }
      : database;

  if (isPyWebview() && window.pywebview?.api.rescan_watched_folders) {
    try {
      const res = await window.pywebview.api.rescan_watched_folders(
        category,
        compactDb ? JSON.stringify(compactDb) : undefined
      );
      return normalizeReconcileCollectionsPayload(res);
    } catch (e) {
      console.warn('PyWebview rescan_watched_folders fallback to HTTP:', e);
    }
  }
  try {
    const resp = await fetch('/api/watched-folders/rescan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, database: compactDb }),
    });
    if (resp.ok) {
      const data = await resp.json();
      return normalizeReconcileCollectionsPayload(data);
    }
  } catch {
    // ignore
  }
  return {
    success: false,
    message: 'تعذر الاتصال بالخادم لفحص المجلدات',
  };
}

/**
 * سجل مركزي + حارس عالمي (Global Single-Active-Media Arbiter) لجميع عناصر <video> و<audio>
 * يراقب جميع العناصر المتصلة والمنفصلة عن الـ DOM ويمنع رياضياً اشتغال أي صوت خفي أو شبح أو منافس في الخلفية
 */
const registeredCinemaVideos = new Set<HTMLVideoElement>();
const allObservedMediaElements = new Set<HTMLMediaElement>();
let authorizedCinemaVideo: HTMLVideoElement | null = null;
let cinemaSessionActive = false;
let globalMediaArbiterInstalled = false;
let originalMediaPlay: ((this: HTMLMediaElement) => Promise<void>) | null = null;

export function teardownMediaElement(m: HTMLMediaElement | null | undefined): boolean {
  if (!m) return false;
  try {
    m.muted = true;
    m.defaultMuted = true;
    m.volume = 0;
    m.pause();
    m.removeAttribute('src');
    while (m.firstChild) {
      m.removeChild(m.firstChild);
    }
    m.load();
    return true;
  } catch {
    return false;
  }
}

export function teardownVideoElement(v: HTMLVideoElement | null | undefined): boolean {
  return teardownMediaElement(v);
}

function isAudioEngineElement(el: HTMLMediaElement): boolean {
  return el.dataset?.nexusAudioEngine === 'true';
}

function isPreviewMediaElement(el: HTMLMediaElement): boolean {
  return el.dataset?.nexusPreviewVideo === 'true';
}

function pauseAudioEngineElements(): number {
  let count = 0;
  const check = (el: HTMLMediaElement) => {
    if (!isAudioEngineElement(el)) return;
    try {
      if (!el.paused) {
        el.pause();
        count++;
      }
    } catch {
      // ignore
    }
  };
  for (const m of Array.from(allObservedMediaElements)) {
    check(m);
  }
  if (typeof document !== 'undefined') {
    document.querySelectorAll('video[data-nexus-audio-engine="true"], audio[data-nexus-audio-engine="true"]').forEach((node) => {
      check(node as HTMLMediaElement);
    });
  }
  return count;
}

function enforceMediaElementPolicy(el: HTMLMediaElement): 'allow' | 'blocked' {
  allObservedMediaElements.add(el);
  const isPreview = isPreviewMediaElement(el);
  const isAudioEngine = isAudioEngineElement(el);
  const isAuthorized = Boolean(authorizedCinemaVideo && el === authorizedCinemaVideo);
  const decision = evaluateMediaPlaybackAuthorization({
    isPreviewVideo: isPreview,
    isAudioEngine,
    isAuthorizedCinemaVideo: isAuthorized,
    isCinemaSessionActive: cinemaSessionActive,
    isConnected: el.isConnected,
  });

  if (decision === 'allow') {
    return 'allow';
  }
  if (decision === 'block-and-mute') {
    try {
      el.muted = true;
      el.defaultMuted = true;
      el.volume = 0;
      el.pause();
    } catch {
      // ignore
    }
    return 'blocked';
  }
  if (decision === 'block-and-pause') {
    try {
      el.pause();
    } catch {
      // ignore
    }
    return 'blocked';
  }
  // block-and-teardown
  if (el instanceof HTMLVideoElement) {
    registeredCinemaVideos.delete(el);
  }
  teardownMediaElement(el);
  if (!el.isConnected) {
    allObservedMediaElements.delete(el);
  }
  return 'blocked';
}

/**
 * تثبيت الحارس العالمي للوسائط مرة واحدة عند إقلاع التطبيق:
 * يعترض أحداث loadstart/play/playing على مستوى الوثيقة + يغلف HTMLMediaElement.prototype.play
 * بحيث يستحيل تشغيل أي عنصر فيديو شبح أو منفصل عن الـ DOM أو معاينة صامتة
 */
export function installGlobalMediaPlaybackArbiter(): void {
  if (globalMediaArbiterInstalled || typeof document === 'undefined') return;
  globalMediaArbiterInstalled = true;

  const onCaptureMediaEvent = (evt: Event) => {
    const target = evt.target;
    if (!(target instanceof HTMLMediaElement)) return;
    allObservedMediaElements.add(target);
    if (evt.type === 'play' || evt.type === 'playing') {
      enforceMediaElementPolicy(target);
    } else if (isPreviewMediaElement(target)) {
      try {
        target.muted = true;
        target.defaultMuted = true;
        target.volume = 0;
        if (!target.paused) target.pause();
      } catch {
        // ignore
      }
    }
  };

  document.addEventListener('loadstart', onCaptureMediaEvent, true);
  document.addEventListener('loadedmetadata', onCaptureMediaEvent, true);
  document.addEventListener('play', onCaptureMediaEvent, true);
  document.addEventListener('playing', onCaptureMediaEvent, true);

  if (typeof HTMLMediaElement !== 'undefined' && HTMLMediaElement.prototype?.play) {
    originalMediaPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function patchedNexusMediaPlay(this: HTMLMediaElement) {
      allObservedMediaElements.add(this);
      if (enforceMediaElementPolicy(this) === 'blocked') {
        return Promise.resolve();
      }
      return originalMediaPlay!.call(this);
    };
  }
}

export function setCinemaSessionActive(active: boolean): void {
  cinemaSessionActive = Boolean(active);
  if (cinemaSessionActive) {
    pauseAudioEngineElements();
  } else {
    authorizedCinemaVideo = null;
  }
}

export function setAuthorizedCinemaVideo(el: HTMLVideoElement | null): void {
  authorizedCinemaVideo = el;
  cinemaSessionActive = Boolean(el);
  if (el) {
    allObservedMediaElements.add(el);
    registeredCinemaVideos.add(el);
    stopCompetingVideoElements(el);
    pauseAudioEngineElements();
  }
}

export function notifyServerStopMediaStreams(): void {
  if (typeof window === 'undefined') return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon('/api/stop-media-streams', '');
      return;
    }
  } catch {
    // fallback to fetch
  }
  try {
    void fetch('/api/stop-media-streams', {
      method: 'POST',
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore
  }
}

export function registerCinemaVideoElement(el: HTMLVideoElement | null): void {
  if (!el) return;
  allObservedMediaElements.add(el);
  registeredCinemaVideos.add(el);
}

export function unregisterCinemaVideoElement(el: HTMLVideoElement | null, teardown = true): void {
  if (!el) return;
  registeredCinemaVideos.delete(el);
  if (authorizedCinemaVideo === el) {
    authorizedCinemaVideo = null;
    cinemaSessionActive = false;
  }
  if (teardown) {
    teardownVideoElement(el);
  }
  if (!el.isConnected) {
    allObservedMediaElements.delete(el);
  }
}

export function hasActiveCinemaVideoPlayback(): boolean {
  try {
    if (cinemaSessionActive && authorizedCinemaVideo) {
      if (!authorizedCinemaVideo.isConnected) {
        unregisterCinemaVideoElement(authorizedCinemaVideo, true);
      } else {
        return true;
      }
    }
    for (const v of Array.from(registeredCinemaVideos)) {
      if (!v.isConnected) {
        registeredCinemaVideos.delete(v);
        teardownVideoElement(v);
        continue;
      }
      if (!v.paused && !v.ended) return true;
    }
    if (typeof document !== 'undefined') {
      const videos = document.querySelectorAll('video');
      for (const v of Array.from(videos)) {
        if (isAudioEngineElement(v) || isPreviewMediaElement(v)) {
          continue;
        }
        if (!v.paused && !v.ended) return true;
      }
    }
  } catch {
    // ignore DOM errors
  }
  return false;
}

/**
 * إيقاف وتفريغ جميع عناصر الفيديو السينمائية (سواء داخل الـ DOM أو المنفصلة عنه) باستثناء عنصر محدد اختيارياً
 */
export function stopAllCinemaVideos(
  exceptEl?: HTMLVideoElement | null,
  options?: { pauseAudioEngine?: boolean }
): number {
  let stoppedCount = 0;
  try {
    if (!exceptEl) {
      authorizedCinemaVideo = null;
      cinemaSessionActive = false;
    } else if (authorizedCinemaVideo && authorizedCinemaVideo !== exceptEl) {
      authorizedCinemaVideo = exceptEl;
    }

    const candidates = new Set<HTMLMediaElement>();
    for (const v of Array.from(registeredCinemaVideos)) candidates.add(v);
    for (const m of Array.from(allObservedMediaElements)) candidates.add(m);
    if (typeof document !== 'undefined') {
      document.querySelectorAll('video, audio').forEach((node) => {
        candidates.add(node as HTMLMediaElement);
      });
    }

    for (const media of Array.from(candidates)) {
      if (exceptEl && media === exceptEl) continue;
      if (isAudioEngineElement(media)) {
        if (options?.pauseAudioEngine) {
          try {
            if (!media.paused) {
              media.pause();
              stoppedCount++;
            }
          } catch {
            // ignore
          }
        }
        continue;
      }
      if (isPreviewMediaElement(media)) {
        try {
          media.muted = true;
          media.defaultMuted = true;
          media.volume = 0;
          if (!media.paused) {
            media.pause();
            stoppedCount++;
          }
          if (!media.isConnected) {
            teardownMediaElement(media);
            allObservedMediaElements.delete(media);
          }
        } catch {
          // ignore
        }
        continue;
      }
      if (media instanceof HTMLVideoElement) {
        registeredCinemaVideos.delete(media);
      }
      if (teardownMediaElement(media)) {
        stoppedCount++;
      }
      if (!media.isConnected) {
        allObservedMediaElements.delete(media);
      }
    }
  } catch {
    // ignore DOM errors
  }
  return stoppedCount;
}

/**
 * إيقاف أي عنصر <video> منافس يعمل بالتوازي (بما في ذلك العناصر المنفصلة عن الـ DOM) لضمان عدم اشتغال فيديوهين معاً
 */
export function stopCompetingVideoElements(exceptEl?: HTMLVideoElement | null): number {
  return stopAllCinemaVideos(exceptEl, { pauseAudioEngine: true });
}

/**
 * تفريغ الذاكرة المؤقتة للصور والفيديوهات فوراً عند الخروج من نافذة الألبوم أو المسلسلات
 * لمنع تراكم إطارات الفيديو والصور المفكوكة في ذاكرة المتصفح/البطاقة الرسومية (RAM & GPU)
 */
export function purgeMediaMemoryCache(rootEl?: HTMLElement | null): number {
  let freedCount = 0;
  try {
    // دائماً نظّف أي عناصر فيديو منفصلة عن الـ DOM أولاً لمنع تسرب الصوت في الخلفية
    for (const m of Array.from(allObservedMediaElements)) {
      if (isAudioEngineElement(m)) continue;
      if (!m.isConnected || !rootEl || rootEl.contains(m)) {
        if (m instanceof HTMLVideoElement) {
          registeredCinemaVideos.delete(m);
          if (authorizedCinemaVideo === m) {
            authorizedCinemaVideo = null;
            cinemaSessionActive = false;
          }
        }
        if (teardownMediaElement(m)) {
          freedCount++;
        }
        if (!m.isConnected) {
          allObservedMediaElements.delete(m);
        }
      }
    }

    for (const v of Array.from(registeredCinemaVideos)) {
      if (!v.isConnected || !rootEl || rootEl.contains(v)) {
        registeredCinemaVideos.delete(v);
        if (authorizedCinemaVideo === v) {
          authorizedCinemaVideo = null;
          cinemaSessionActive = false;
        }
        if (teardownVideoElement(v)) {
          freedCount++;
        }
      }
    }

    const scope: ParentNode = rootEl || document;
    const videos = scope.querySelectorAll('video');
    videos.forEach((v) => {
      if (isAudioEngineElement(v)) return;
      if (isPreviewMediaElement(v) && !rootEl) {
        try {
          v.muted = true;
          v.defaultMuted = true;
          v.volume = 0;
          if (!v.paused) v.pause();
        } catch {
          // ignore
        }
        return;
      }
      registeredCinemaVideos.delete(v);
      if (authorizedCinemaVideo === v) {
        authorizedCinemaVideo = null;
        cinemaSessionActive = false;
      }
      if (teardownVideoElement(v)) {
        freedCount++;
      }
    });

    if (rootEl) {
      const images = rootEl.querySelectorAll('img');
      images.forEach((img) => {
        try {
          img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
          img.removeAttribute('src');
          freedCount++;
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // ignore DOM cleanup errors
  }
  return freedCount;
}

export function isDocumentFullscreen(): boolean {
  return typeof document !== 'undefined' && Boolean(document.fullscreenElement);
}

export async function setNativeOrBrowserFullscreen(
  enable: boolean,
  options?: { persist?: boolean }
): Promise<boolean> {
  const want = Boolean(enable);
  const persist = options?.persist ?? true;

  if (isPyWebview()) {
    if (window.pywebview?.api.set_fullscreen) {
      try {
        const res = await window.pywebview.api.set_fullscreen(want, persist);
        return Boolean(res?.fullscreen);
      } catch {
        // fallback to HTTP window-control endpoint
      }
    }
    try {
      const resp = await fetch('/api/window-control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set_fullscreen', enable: want, persist }),
      });
      if (resp.ok) {
        const data = await resp.json();
        return Boolean(data?.fullscreen);
      }
    } catch {
      // fallback to browser fullscreen API below
    }
  }

  try {
    if (want) {
      if (document.fullscreenElement) return true;
      const req = document.documentElement.requestFullscreen?.();
      if (req) await req;
      return Boolean(document.fullscreenElement);
    } else {
      if (!document.fullscreenElement) return false;
      const exit = document.exitFullscreen?.();
      if (exit) await exit;
      return Boolean(document.fullscreenElement);
    }
  } catch {
    return Boolean(document.fullscreenElement);
  }
}

export async function toggleNativeOrBrowserFullscreen(): Promise<boolean> {
  if (isPyWebview() && window.pywebview?.api.toggle_fullscreen) {
    try {
      const res = await window.pywebview.api.toggle_fullscreen();
      return Boolean(res?.fullscreen);
    } catch {
      // fallback to browser fullscreen API
    }
  }
  try {
    if (!document.fullscreenElement) {
      const req = document.documentElement.requestFullscreen?.();
      if (req) await req;
      return Boolean(document.fullscreenElement);
    } else {
      const exit = document.exitFullscreen?.();
      if (exit) await exit;
      return Boolean(document.fullscreenElement);
    }
  } catch {
    return Boolean(document.fullscreenElement);
  }
}

export async function minimizeAppWindow(): Promise<void> {
  if (isPyWebview() && window.pywebview?.api.minimize_window) {
    try {
      await window.pywebview.api.minimize_window();
      return;
    } catch {}
  }
  try {
    await fetch('/api/window-control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'minimize' }),
    });
  } catch {}
}

export async function maximizeAppWindow(): Promise<void> {
  if (isPyWebview() && window.pywebview?.api.maximize_window) {
    try {
      await window.pywebview.api.maximize_window();
      return;
    } catch {}
  }
  try {
    await fetch('/api/window-control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'maximize' }),
    });
  } catch {}
}

export async function snapAppWindowToTop(): Promise<void> {
  if (isPyWebview()) {
    try {
      if (window.pywebview?.api.snap_window_top) {
        await window.pywebview.api.snap_window_top();
        return;
      }
      if (window.pywebview?.api.move_window) {
        await window.pywebview.api.move_window(0, 0);
        return;
      }
    } catch {}
  }
  try {
    await fetch('/api/window-control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'snap_top' }),
    });
  } catch {}
  try {
    window.moveTo(0, 0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch {}
}

export async function moveAppWindowBy(dx: number, dy: number): Promise<void> {
  if (!dx && !dy) return;
  if (isPyWebview() && window.pywebview?.api.move_window_by) {
    try {
      await window.pywebview.api.move_window_by(Math.round(dx), Math.round(dy));
      return;
    } catch {}
  }
  try {
    await fetch('/api/window-control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'move_by', dx: Math.round(dx), dy: Math.round(dy) }),
    });
  } catch {}
}

export async function closeAppWindow(): Promise<void> {
  if (isPyWebview() && window.pywebview?.api.close_window) {
    await window.pywebview.api.close_window();
  }
}

export function normalizeDesktopShellStatusPayload(raw: any): DesktopShellStatus {
  const cfg = normalizeDesktopShellConfig(raw?.config || raw);
  return {
    config: cfg,
    platform: typeof raw?.platform === 'string' ? raw.platform : 'web',
    isNativeDesktop: Boolean(raw?.isNativeDesktop || isPyWebview()),
    isWindows: Boolean(raw?.isWindows),
    startupSupported: Boolean(raw?.startupSupported),
    startupRegistered: Boolean(raw?.startupRegistered ?? cfg.launchOnStartup),
    wallpaperAvailable: Boolean(raw?.wallpaperAvailable),
    currentLayer: raw?.currentLayer === 'foreground' ? 'foreground' : 'desktop',
    workArea: raw?.workArea,
    monitorRect: raw?.monitorRect,
    taskbarAutoHide: Boolean(raw?.taskbarAutoHide),
    taskbarThickness: typeof raw?.taskbarThickness === 'number' ? raw.taskbarThickness : undefined,
    requiresRestart: Boolean(raw?.requiresRestart),
    message: typeof raw?.message === 'string' ? raw.message : undefined,
  };
}

export async function fetchDesktopShellStatus(): Promise<DesktopShellStatus> {
  if (isPyWebview() && window.pywebview?.api.get_desktop_shell_status) {
    try {
      const res = await window.pywebview.api.get_desktop_shell_status();
      if (res) return normalizeDesktopShellStatusPayload(res);
    } catch {
      // fallback to HTTP
    }
  }
  try {
    const resp = await fetch('/api/desktop-shell/status');
    if (resp.ok) {
      const data = await resp.json();
      return normalizeDesktopShellStatusPayload(data);
    }
  } catch {
    // ignore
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
}

export async function saveDesktopShellConfig(
  patch: Partial<DesktopShellConfig>
): Promise<DesktopShellStatus> {
  if (isPyWebview() && window.pywebview?.api.update_desktop_shell_config) {
    try {
      const res = await window.pywebview.api.update_desktop_shell_config(patch);
      if (res) return normalizeDesktopShellStatusPayload(res);
    } catch {
      // fallback to HTTP
    }
  }
  try {
    const resp = await fetch('/api/desktop-shell/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (resp.ok) {
      const data = await resp.json();
      return normalizeDesktopShellStatusPayload(data);
    }
  } catch {
    // ignore
  }
  return fetchDesktopShellStatus();
}

export async function setDesktopShellLayer(layer: 'desktop' | 'foreground'): Promise<void> {
  if (isPyWebview() && window.pywebview?.api.set_desktop_layer) {
    try {
      await window.pywebview.api.set_desktop_layer(layer);
      return;
    } catch {
      // fallback to HTTP
    }
  }
  try {
    await fetch('/api/desktop-shell/layer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ layer }),
    });
  } catch {
    // ignore
  }
}

export async function setWindowsStartupEnabled(enabled: boolean): Promise<DesktopShellStatus> {
  if (isPyWebview() && window.pywebview?.api.set_startup_enabled) {
    try {
      const res = await window.pywebview.api.set_startup_enabled(enabled);
      if (res) return normalizeDesktopShellStatusPayload(res);
    } catch {
      // fallback to HTTP
    }
  }
  try {
    const resp = await fetch('/api/desktop-shell/startup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
    if (resp.ok) {
      const data = await resp.json();
      return normalizeDesktopShellStatusPayload(data);
    }
  } catch {
    // ignore
  }
  return fetchDesktopShellStatus();
}

export async function reapplyDesktopShellBounds(): Promise<boolean> {
  if (isPyWebview() && window.pywebview?.api.reapply_desktop_bounds) {
    try {
      const res = await window.pywebview.api.reapply_desktop_bounds();
      return Boolean(res?.ok);
    } catch {
      // fallback
    }
  }
  try {
    const resp = await fetch('/api/window-control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reapply_desktop_bounds' }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

/**
 * اكتشاف واستخراج مسارات الترجمة المدمجة (داخل MKV/MP4) والمصاحبة (.srt / .vtt / .ass) تلقائياً
 */
export async function fetchVideoSubtitleTracks(
  videoUrl?: string,
  originalPath?: string
): Promise<SubtitleTrackInfo[]> {
  const localPath = extractLocalPathFromMediaUrl(videoUrl, originalPath);
  const queryTarget = localPath || videoUrl || '';
  const collected: SubtitleTrackInfo[] = [];

  if (queryTarget && !queryTarget.startsWith('blob:') && !queryTarget.startsWith('data:')) {
    if (isPyWebview() && window.pywebview?.api.get_video_subtitles) {
      try {
        const res = await window.pywebview.api.get_video_subtitles(queryTarget);
        if (Array.isArray(res?.tracks) && res.tracks.length > 0) {
          collected.push(...res.tracks);
        }
      } catch {
        // fallback to HTTP
      }
    }

    if (collected.length === 0) {
      try {
        const resp = await fetch(`/api/video-subtitles?path=${encodeURIComponent(queryTarget)}`);
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data?.tracks)) {
            collected.push(...data.tracks);
          }
        }
      } catch {
        // ignore
      }
    }
  }

  // If no embedded tracks were returned by the backend (e.g. blob: URL or browser-picked file), run client-side EBML/MP4 demuxer
  const hasEmbedded = collected.some((t) => t.source === 'embedded');
  if (!hasEmbedded && videoUrl && !videoUrl.startsWith('data:')) {
    try {
      const memFile = getBrowserFileForUrl(videoUrl);
      const clientTracks = await extractEmbeddedSubtitlesFromAnySource(memFile, videoUrl);
      for (const ct of clientTracks) {
        if (ct.content && !collected.some((x) => x.id === ct.id || x.label === ct.label)) {
          collected.push({
            id: ct.id,
            label: ct.label,
            lang: ct.lang,
            source: 'embedded',
            content: ct.content,
          });
        }
      }
    } catch {
      // ignore client demux errors
    }
  }

  // Deduplicate by id/label and sort deterministically (Embedded Arabic -> Embedded Default -> Embedded -> Companion Arabic -> Other)
  const deduped: SubtitleTrackInfo[] = [];
  const seenKeys = new Set<string>();
  for (const track of collected) {
    const key = `${track.source}::${track.id}::${track.label}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    deduped.push(track);
  }

  return sortSubtitleTracksByPriority(deduped);
}

/**
 * اختيار ملف ترجمة خارجي (.srt / .vtt / .ass) من جهاز المستخدم
 */
export async function pickExternalSubtitleTrack(): Promise<SubtitleTrackInfo | null> {
  if (isPyWebview() && window.pywebview?.api.pick_subtitle_file) {
    try {
      const picked = await window.pywebview.api.pick_subtitle_file();
      if (picked) return picked;
    } catch {
      // fallback to browser file picker
    }
  }

  const files = await pickFilesFromBrowser('.srt,.vtt,.ass,.ssa,.sub', false, false);
  if (files.length === 0) return null;
  const file = files[0];
  try {
    const buf = await file.arrayBuffer();
    let content = new TextDecoder('utf-8').decode(buf);
    if (content.includes('\uFFFD')) {
      try {
        content = new TextDecoder('windows-1256').decode(buf);
      } catch {}
    }
    return {
      id: `ext-sub-${Date.now()}`,
      label: `ترجمة خارجية — ${file.name}`,
      lang: 'ar',
      source: 'companion',
      content,
    };
  } catch {
    return null;
  }
}

// قراءة الملفات والمجلدات مباشرة من جهاز المستخدم في وضع المتصفح أو سطح المكتب
export function pickFilesFromBrowser(accept: string, multiple = true, directory = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    if (directory) {
      input.setAttribute('webkitdirectory', 'true');
      input.setAttribute('directory', 'true');
    }
    input.onchange = () => {
      const files = input.files ? Array.from(input.files) : [];
      resolve(files);
    };
    input.oncancel = () => resolve([]);
    input.click();
  });
}

export function convertFilesToMediaItems(files: File[], defaultFolder = 'ملفات الجهاز'): MediaItem[] {
  const items: MediaItem[] = [];

  for (const file of files) {
    const isImg = isSupportedImageFile(file.name, file.type);
    const isVid = isSupportedVideoFile(file.name, file.type);
    if (!isImg && !isVid) continue;

    const dt = new Date(file.lastModified || Date.now());
    const isoDate = dt.toISOString().slice(0, 10);
    const year = String(dt.getFullYear());
    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const parts = relPath.split('/');
    const folder = parts.length > 1 ? parts[parts.length - 2] : defaultFolder;
    const blobUrl = URL.createObjectURL(file);
    registerBrowserFileForUrl(blobUrl, file);

    items.push({
      id: `device-media-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      mediaType: isVid ? 'video' : 'image',
      dataUrl: blobUrl,
      originalPath: relPath,
      fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      dateTaken: isoDate,
      year,
      place: folder,
      virtualAlbums: [],
      resolution: isVid ? 'فيديو من الجهاز' : 'صورة من الجهاز',
      tags: [folder, year, isVid ? 'فيديو' : 'صورة'],
      notes: relPath,
      palette: ['#6366F1', '#06B6D4', '#10B981'],
      folder,
      favorite: false,
    });
  }
  return items;
}

export function convertFilesToBookItems(files: File[]): BookItem[] {
  const colors = [
    'from-amber-600 to-orange-900',
    'from-indigo-600 to-slate-900',
    'from-emerald-600 to-teal-900',
    'from-purple-600 to-indigo-950',
    'from-rose-600 to-zinc-900',
  ];
  const books: BookItem[] = [];
  files.forEach((file, idx) => {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.txt') && !lower.endsWith('.md')) return;
    const fmt = lower.endsWith('.txt') ? 'txt' : lower.endsWith('.md') ? 'md' : 'pdf';
    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const parts = relPath.split('/');
    const author = parts.length > 1 ? parts[parts.length - 2] : 'ملفات الجهاز';
    const blobUrl = URL.createObjectURL(file);
    registerBrowserFileForUrl(blobUrl, file);

    books.push({
      id: `device-bk-${Date.now()}-${idx}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      author,
      format: fmt,
      progress: 0,
      totalPages: 1,
      currentPage: 1,
      status: 'Reading',
      coverColor: colors[idx % colors.length],
      content: '',
      originalPath: relPath,
      fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      fileObjectUrl: blobUrl,
      mimeType: fmt === 'pdf' ? 'application/pdf' : 'text/plain',
      aiExtracted: false,
      pageTheme: 'white',
    });
  });
  return books;
}

export function convertFilesToTvEpisodes(files: File[]): TvEpisode[] {
  const eps: TvEpisode[] = [];
  files.forEach((file, idx) => {
    if (!isSupportedVideoFile(file.name, file.type)) return;
    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const parts = relPath.split('/');
    const showName = parts.length > 1 ? parts[parts.length - 2] : 'مسلسلات الجهاز';
    const { season, episode } = parseSeasonEpisode(file.name, idx);
    const blobUrl = URL.createObjectURL(file);
    registerBrowserFileForUrl(blobUrl, file);
    eps.push({
      id: `device-tv-${Date.now()}-${idx}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      showName,
      seasonNumber: season,
      episodeNumber: episode,
      fileName: file.name,
      originalPath: relPath,
      fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      objectUrl: blobUrl,
      watched: false,
    });
  });
  return eps;
}

export function convertFilesToAudioTracks(
  files: File[],
  defaultFolder = 'مجلد الموسيقى'
): AudioTrackItem[] {
  const tracks: AudioTrackItem[] = [];
  files.forEach((file, idx) => {
    const isAudio = isSupportedAudioFile(file.name, file.type);
    const isVideo = !isAudio && isSupportedVideoFile(file.name, file.type);
    if (!isAudio && !isVideo) return;
    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const parts = relPath.split('/');
    const folder = parts.length > 1 ? parts[parts.length - 2] : defaultFolder;
    const blobUrl = URL.createObjectURL(file);
    registerBrowserFileForUrl(blobUrl, file);
    const extMatch = file.name.match(/\.([a-zA-Z0-9]+)$/);
    const dt = new Date(file.lastModified || Date.now());
    tracks.push({
      id: `device-audio-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: folder,
      album: folder,
      folder,
      fileName: file.name,
      format: extMatch ? extMatch[1].toUpperCase() : isVideo ? 'VIDEO' : 'AUDIO',
      fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      objectUrl: blobUrl,
      originalPath: relPath,
      favorite: false,
      dateAdded: dt.toISOString().slice(0, 10),
      mediaKind: isVideo ? 'video' : 'audio',
    });
  });
  return tracks;
}

export interface NotionImportResponse {
  success: boolean;
  importedCount?: number;
  notes?: NoteItem[];
  importedNotes?: NoteItem[];
  needsManualPath?: boolean;
  stats?: { added: number; updated: number; unchanged: number };
  message: string;
}

export interface NotesSyncResponse {
  success: boolean;
  syncFolder?: string;
  vaultPath?: string;
  notes?: NoteItem[];
  needsManualPath?: boolean;
  stats?: { added: number; updated: number; unchanged: number; total: number; exportedFiles?: number };
  message?: string;
}

export async function importNotionPayload(params: {
  mode: 'zip' | 'files' | 'folder' | 'browse_folder';
  zipBase64?: string;
  files?: { relativePath: string; content: string; imageDataUrl?: string }[];
  folderPath?: string;
  currentNotes?: NoteItem[];
}): Promise<NotionImportResponse> {
  if (isPyWebview() && window.pywebview?.api.import_notion_payload) {
    try {
      const res = await window.pywebview.api.import_notion_payload(
        params.mode,
        params.zipBase64 || '',
        params.files,
        params.folderPath || '',
        params.currentNotes
      );
      if (res && typeof res === 'object') {
        return {
          ...res,
          notes: Array.isArray(res.notes)
            ? res.notes.map((n: any, idx: number) => normalizeNoteItem(n, idx))
            : undefined,
          importedNotes: Array.isArray(res.importedNotes)
            ? res.importedNotes.map((n: any, idx: number) => normalizeNoteItem(n, idx))
            : undefined,
        };
      }
    } catch (e) {
      console.warn('PyWebview import_notion_payload fallback to HTTP:', e);
    }
  }

  try {
    const resp = await fetch('/api/notes/import-notion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await resp.json();
    return {
      ...data,
      notes: Array.isArray(data?.notes)
        ? data.notes.map((n: any, idx: number) => normalizeNoteItem(n, idx))
        : undefined,
      importedNotes: Array.isArray(data?.importedNotes)
        ? data.importedNotes.map((n: any, idx: number) => normalizeNoteItem(n, idx))
        : undefined,
    };
  } catch {
    return {
      success: false,
      message: 'تعذر الاتصال بالخادم لاستيراد صفحات نوشن',
    };
  }
}

export async function getNotesSyncStatus(): Promise<NotesSyncResponse> {
  if (isPyWebview() && window.pywebview?.api.sync_notes_folder) {
    try {
      const res = await window.pywebview.api.sync_notes_folder('status');
      if (res && typeof res === 'object') return res;
    } catch {}
  }
  try {
    const resp = await fetch('/api/notes/sync-folder');
    if (resp.ok) return await resp.json();
  } catch {}
  return { success: false, syncFolder: '' };
}

export async function syncNotesFolderAction(params: {
  action: 'status' | 'set_folder' | 'browse_folder' | 'sync_now' | 'disconnect';
  folderPath?: string;
  notes?: NoteItem[];
}): Promise<NotesSyncResponse> {
  if (isPyWebview() && window.pywebview?.api.sync_notes_folder) {
    try {
      const res = await window.pywebview.api.sync_notes_folder(
        params.action,
        params.folderPath || '',
        params.notes
      );
      if (res && typeof res === 'object') {
        return {
          ...res,
          notes: Array.isArray(res.notes)
            ? res.notes.map((n: any, idx: number) => normalizeNoteItem(n, idx))
            : undefined,
        };
      }
    } catch (e) {
      console.warn('PyWebview sync_notes_folder fallback to HTTP:', e);
    }
  }

  try {
    const resp = await fetch('/api/notes/sync-folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await resp.json();
    return {
      ...data,
      notes: Array.isArray(data?.notes)
        ? data.notes.map((n: any, idx: number) => normalizeNoteItem(n, idx))
        : undefined,
    };
  } catch {
    return {
      success: false,
      message: 'تعذر الاتصال بالخادم لمزامنة الملاحظات',
    };
  }
}

export async function uploadMangaPageImage(
  projectId: string,
  file: File
): Promise<{
  success: boolean;
  imageUrl: string;
  originalPath?: string;
  fileName: string;
  message?: string;
}> {
  const safeProjectId = String(projectId || 'manga-default').replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = file.name || `page_${Date.now()}.png`;

  if (isPyWebview() && window.pywebview?.api.save_manga_page) {
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const res = await window.pywebview.api.save_manga_page(safeProjectId, fileName, base64);
      if (res?.success && res.imageUrl) {
        return res;
      }
    } catch (e) {
      console.warn('PyWebview save_manga_page fallback:', e);
    }
  }

  try {
    const resp = await fetch(
      `/api/manga/upload-page?projectId=${encodeURIComponent(safeProjectId)}&fileName=${encodeURIComponent(fileName)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file,
      }
    );
    if (resp.ok) {
      const data = await resp.json();
      if (data?.success && data.imageUrl) {
        return {
          success: true,
          imageUrl: String(data.imageUrl),
          originalPath: typeof data.originalPath === 'string' ? data.originalPath : undefined,
          fileName: String(data.fileName || fileName),
        };
      }
    }
  } catch (e) {
    console.warn('HTTP /api/manga/upload-page fallback:', e);
  }

  // Fallback for offline browser-only preview: store data URL cleanly
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('read failed'));
      reader.readAsDataURL(file);
    });
    return {
      success: true,
      imageUrl: dataUrl,
      fileName,
    };
  } catch {
    return {
      success: false,
      imageUrl: '',
      fileName,
      message: 'تعذر قراءة ملف الصورة',
    };
  }
}

export interface PhotoFileMetadata {
  success: boolean;
  fileName: string;
  folderName: string;
  directory: string;
  fullPath: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  width: number;
  height: number;
  createdMs: number;
  modifiedMs: number;
  accessedMs: number;
  canEditDiskFile: boolean;
  exifDateTaken?: string;
  cameraMake?: string;
  cameraModel?: string;
  aperture?: string;
  exposureTime?: string;
  iso?: number;
  focalLength?: string;
  message?: string;
}

export async function fetchPhotoMetadata(originalPath: string): Promise<PhotoFileMetadata | null> {
  if (!originalPath) return null;
  try {
    const resp = await fetch(`/api/photo-info?path=${encodeURIComponent(originalPath)}`);
    const data = await resp.json();
    if (resp.ok && data?.success) {
      return data as PhotoFileMetadata;
    }
    return null;
  } catch {
    return null;
  }
}

export async function updatePhotoFileTimestamp(
  originalPath: string,
  timestampMs: number
): Promise<{
  success: boolean;
  dateTaken?: string;
  exifUpdated?: boolean;
  exifDateTaken?: string;
  createdMs?: number;
  modifiedMs?: number;
  accessedMs?: number;
  message?: string;
}> {
  try {
    const resp = await fetch('/api/photo-update-date', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: originalPath, timestampMs }),
    });
    const data = await resp.json();
    if (resp.ok && data?.success) {
      return data;
    }
    return { success: false, message: data?.message || 'تعذر تحديث تاريخ الصورة' };
  } catch {
    return { success: false, message: 'تعذر الاتصال بالخادم لتحديث تاريخ الصورة' };
  }
}

export async function saveEditedPhotoFile(params: {
  originalPath: string;
  imageBase64: string;
  mode: 'overwrite' | 'copy';
  dateMode: 'preserve_original' | 'today';
}): Promise<{
  success: boolean;
  mode?: 'overwrite' | 'copy';
  dateMode?: 'preserve_original' | 'today';
  savedPath?: string;
  fileName?: string;
  folderName?: string;
  url?: string;
  fileSize?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  dateTaken?: string;
  createdMs?: number;
  modifiedMs?: number;
  message?: string;
}> {
  try {
    const resp = await fetch('/api/photo-save-edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: params.originalPath,
        imageBase64: params.imageBase64,
        mode: params.mode,
        dateMode: params.dateMode,
      }),
    });
    const data = await resp.json();
    if (resp.ok && data?.success) {
      return data;
    }
    return { success: false, message: data?.message || 'تعذر حفظ تعديلات الصورة' };
  } catch {
    return { success: false, message: 'تعذر الاتصال بالخادم لحفظ الصورة' };
  }
}

export async function moveMediaFileToRecycleBin(originalPath: string): Promise<{
  success: boolean;
  trashedPath?: string;
  message?: string;
}> {
  if (!originalPath || !originalPath.trim()) {
    return { success: false, message: 'لا يوجد مسار محلي لهذا الملف' };
  }
  try {
    const resp = await fetch('/api/media-trash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: originalPath }),
    });
    const data = await resp.json();
    if (resp.ok && data?.success) {
      return {
        success: true,
        trashedPath: data.trashedPath,
        message: data.message || 'تم نقل الملف إلى سلة المهملات',
      };
    }
    return { success: false, message: data?.message || 'تعذر نقل الملف إلى سلة المهملات' };
  } catch {
    return { success: false, message: 'تعذر الاتصال بالخادم لنقل الملف إلى سلة المهملات' };
  }
}

export async function saveEditedVideoFile(params: {
  originalPath: string;
  mode: 'overwrite' | 'copy';
  dateMode?: 'preserve_original' | 'today';
  startTime: number;
  endTime: number;
  speed: number;
  crop: { x: number; y: number; width: number; height: number };
  rotation?: 0 | 90 | 180 | 270;
  flipH?: boolean;
  muteAudio?: boolean;
  preciseTrim?: boolean;
}): Promise<{
  success: boolean;
  mode?: 'overwrite' | 'copy';
  dateMode?: 'preserve_original' | 'today';
  isStreamCopy?: boolean;
  savedPath?: string;
  fileName?: string;
  folderName?: string;
  url?: string;
  thumbnailUrl?: string;
  fileSize?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  durationSec?: number;
  dateTaken?: string;
  createdMs?: number;
  modifiedMs?: number;
  message?: string;
}> {
  try {
    const resp = await fetch('/api/video-save-edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: params.originalPath,
        mode: params.mode,
        dateMode: params.dateMode || 'preserve_original',
        startTime: params.startTime,
        endTime: params.endTime,
        speed: params.speed,
        crop: params.crop,
        rotation: params.rotation || 0,
        flipH: Boolean(params.flipH),
        muteAudio: Boolean(params.muteAudio),
        preciseTrim: Boolean(params.preciseTrim),
      }),
    });
    const data = await resp.json();
    if (resp.ok && data?.success) {
      return data;
    }
    return { success: false, message: data?.message || 'تعذر حفظ تعديلات الفيديو' };
  } catch {
    return { success: false, message: 'تعذر الاتصال بالخادم لحفظ الفيديو' };
  }
}

export interface FileAssociationCounts {
  images: number;
  videos: number;
  audio: number;
  total: number;
}

export interface FileAssociationStatus {
  supported: boolean;
  registered: boolean;
  command?: string;
  counts: FileAssociationCounts;
  defaultActiveCounts: FileAssociationCounts;
  openedSettings?: boolean;
  message?: string;
}

export async function fetchPendingExternalOpenEvents(): Promise<ExternalMediaOpenEvent[]> {
  try {
    const resp = await fetch('/api/external-open/pending', { cache: 'no-store' });
    if (!resp.ok) return [];
    const data = await resp.json();
    return Array.isArray(data?.events) ? (data.events as ExternalMediaOpenEvent[]) : [];
  } catch {
    return [];
  }
}

export async function fetchFileAssociationStatus(): Promise<FileAssociationStatus | null> {
  try {
    const resp = await fetch('/api/system/file-associations', { cache: 'no-store' });
    if (!resp.ok) return null;
    return (await resp.json()) as FileAssociationStatus;
  } catch {
    return null;
  }
}

export async function registerSystemFileAssociations(
  openSettings = false
): Promise<FileAssociationStatus & { success: boolean }> {
  try {
    const resp = await fetch('/api/system/file-associations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ openSettings }),
    });
    const data = await resp.json();
    if (resp.ok && data) {
      return {
        success: Boolean(data.success ?? data.registered),
        supported: Boolean(data.supported),
        registered: Boolean(data.registered),
        command: data.command,
        counts: data.counts || { images: 0, videos: 0, audio: 0, total: 0 },
        defaultActiveCounts: data.defaultActiveCounts || {
          images: 0,
          videos: 0,
          audio: 0,
          total: 0,
        },
        openedSettings: Boolean(data.openedSettings),
        message: data.message,
      };
    }
  } catch {}
  return {
    success: false,
    supported: false,
    registered: false,
    counts: { images: 0, videos: 0, audio: 0, total: 0 },
    defaultActiveCounts: { images: 0, videos: 0, audio: 0, total: 0 },
    message: 'تعذر تسجيل صيغ الوسائط في نظام ويندوز',
  };
}

export interface WindowsSystemFontStatus {
  supported: boolean;
  isAdmin: boolean;
  userInstalled: boolean;
  systemInstalled: boolean;
  systemDefaultActive: boolean;
  currentSubstitute: string;
  sourceCount: number;
  requiresRestart?: boolean;
  success?: boolean;
  message?: string;
}

export async function fetchWindowsSystemFontStatus(): Promise<WindowsSystemFontStatus | null> {
  try {
    const resp = await fetch('/api/system/windows-font', { cache: 'no-store' });
    if (!resp.ok) return null;
    return (await resp.json()) as WindowsSystemFontStatus;
  } catch {
    return null;
  }
}

export async function applyWindowsSystemFont(
  action: 'apply' | 'restore'
): Promise<WindowsSystemFontStatus> {
  try {
    const resp = await fetch('/api/system/windows-font', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = await resp.json();
    if (resp.ok && data) {
      return data as WindowsSystemFontStatus;
    }
  } catch {}
  return {
    supported: false,
    isAdmin: false,
    userInstalled: false,
    systemInstalled: false,
    systemDefaultActive: false,
    currentSubstitute: '',
    sourceCount: 0,
    success: false,
    message: 'تعذر تحديث إعداد خط نظام ويندوز',
  };
}

export async function revealFileInExplorer(
  targetPath: string,
  isDirectory = false
): Promise<{ success: boolean; filePath?: string; folderPath?: string; message?: string }> {
  const cleanPath = String(targetPath || '').trim();
  if (!cleanPath) {
    return { success: false, message: 'مسار الملف غير متوفر' };
  }
  if (isPyWebview() && window.pywebview?.api.reveal_in_explorer) {
    try {
      const res = await window.pywebview.api.reveal_in_explorer(cleanPath, isDirectory);
      if (res && typeof res === 'object') return res;
    } catch {}
  }
  try {
    const resp = await fetch('/api/reveal-in-explorer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: cleanPath, isDirectory }),
    });
    const data = await resp.json();
    if (data && typeof data === 'object') return data;
  } catch {}
  return { success: false, message: 'تعذر فتح الملف في مدير الملفات' };
}

export async function fetchSnapshotSettings(): Promise<{ success: boolean; defaultDir: string }> {
  if (isPyWebview() && window.pywebview?.api.get_snapshot_settings) {
    try {
      const res = await window.pywebview.api.get_snapshot_settings();
      if (res && typeof res === 'object' && res.defaultDir) return res;
    } catch {}
  }
  try {
    const resp = await fetch('/api/snapshot-settings', { cache: 'no-store' });
    if (resp.ok) {
      const data = await resp.json();
      if (data && typeof data === 'object') {
        return { success: Boolean(data.success), defaultDir: String(data.defaultDir || '') };
      }
    }
  } catch {}
  return { success: false, defaultDir: '' };
}

export async function pickAnyComputerFolder(
  description = 'اختر مجلد حفظ لقطات شاشة الفيديو'
): Promise<string> {
  if (isPyWebview() && window.pywebview?.api.pick_folder) {
    try {
      const picked = await window.pywebview.api.pick_folder();
      if (picked && typeof picked === 'string') return picked.trim();
    } catch {}
  }
  try {
    const resp = await fetch('/api/pick-folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description }),
    });
    if (resp.ok) {
      const data = await resp.json();
      if (data?.success && data.folderPath) return String(data.folderPath).trim();
    }
  } catch {}
  return '';
}

export async function saveVideoSnapshotToDisk(params: {
  imageDataUrl?: string;
  originalPath?: string;
  title?: string;
  timeSec?: number;
  targetDir?: string;
}): Promise<{
  success: boolean;
  savedPath?: string;
  folderPath?: string;
  fileName?: string;
  message?: string;
}> {
  if (isPyWebview() && window.pywebview?.api.save_video_snapshot) {
    try {
      const res = await window.pywebview.api.save_video_snapshot(JSON.stringify(params));
      if (res && typeof res === 'object') return res;
    } catch {}
  }
  try {
    const resp = await fetch('/api/save-video-snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await resp.json();
    if (data && typeof data === 'object') return data;
  } catch {}
  return { success: false, message: 'تعذر حفظ لقطة الشاشة' };
}




