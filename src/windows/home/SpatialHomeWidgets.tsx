import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as pdfjsTypes from 'pdfjs-dist';
import {
  BookOpen,
  Check,
  Clock,
  FileText,
  Film,
  Headphones,
  Image as ImageIcon,
  Pause,
  PenTool,
  Play,
  Plus,
  Settings,
  SkipBack,
  SkipForward,
  Timer,
  ArrowUpLeft,
} from 'lucide-react';
import type {
  AudioTrackItem,
  BookItem,
  CalendarEvent,
  HabitItem,
  LastAudioSession,
  MangaProject,
  MediaItem,
  NoteItem,
  TaskItem,
  TvEpisode,
} from '../../types/nexus.ts';
import type { AcousticAudioEngineApi } from '../../utils/useAcousticAudioEngine.ts';
import type { AmbientPresetId } from '../planner/FocusZenModal.tsx';
import {
  buildAlbumImageThumbUrl,
  buildAlbumVideoThumbUrl,
  buildAudioCoverUrl,
  buildVideoResumeFrameUrl,
  computeAudioProgressPercent,
  computeBookProgressPercent,
  computeEpisodeProgressPercent,
  computeHomePhotosTargetRowHeight,
  computeJustifiedGalleryRows,
  countStoryWords,
  extractLocalPathFromMediaUrl,
  format24HourClockParts,
  formatAudioTimecode,
  getTodayIsoDate,
  hasRealFilesystemPath,
  isAudioTrackVideoItem,
  resolveDisplayImageUrl,
  resolvePlayableVideoUrl,
  selectContinueReadingBook,
  selectContinueWatchingEpisode,
  selectHomeClockTasks,
  selectLatestMediaItems,
  selectMusicLibraryContinueListeningItem,
  shouldMountContinueWatchingPreviewVideo,
  shouldUseServerProbeForDuration,
} from '../../utils/nexusLogic.ts';
import { teardownVideoElement } from '../../utils/nativeBridge.ts';

const WidgetOpenLink: React.FC<{
  label: string;
  ariaLabel: string;
  onClick: () => void;
}> = ({ label, ariaLabel, onClick }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    aria-label={ariaLabel}
    data-testid="widget-open-link"
    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-zinc-200/90 hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap drop-shadow-sm"
  >
    <span>{label}</span>
    <ArrowUpLeft className="w-3.5 h-3.5 shrink-0" />
  </button>
);

const pdfPageBackdropCache = new Map<string, string>();
const PDF_BACKDROP_STORAGE_KEY = 'NEXUS_PDF_BACKDROP_CACHE_V1';

function readPersistedPdfBackdrop(cacheKey: string): string {
  const mem = pdfPageBackdropCache.get(cacheKey);
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(PDF_BACKDROP_STORAGE_KEY);
    if (!raw) return '';
    const map = JSON.parse(raw) as Record<string, string>;
    const hit = typeof map?.[cacheKey] === 'string' ? map[cacheKey] : '';
    if (hit) pdfPageBackdropCache.set(cacheKey, hit);
    return hit;
  } catch {
    return '';
  }
}

function writePersistedPdfBackdrop(cacheKey: string, dataUrl: string): void {
  pdfPageBackdropCache.set(cacheKey, dataUrl);
  try {
    const raw = localStorage.getItem(PDF_BACKDROP_STORAGE_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    map[cacheKey] = dataUrl;
    const keys = Object.keys(map);
    while (keys.length > 12) {
      const oldest = keys.shift();
      if (oldest) delete map[oldest];
    }
    localStorage.setItem(PDF_BACKDROP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota limits
  }
}

async function renderPdfPageToDataUrl(
  pdf: pdfjsTypes.PDFDocumentProxy,
  pageNumber: number,
  desiredWidth: number
): Promise<string> {
  const safePage = Math.max(1, Math.min(pdf.numPages || 1, pageNumber));
  const page = await pdf.getPage(safePage);
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = Math.min(
    1.15,
    Math.max(0.4, desiredWidth / Math.max(200, baseViewport.width))
  );
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return '';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport, canvas, background: '#ffffff' }).promise;
  const url = canvas.toDataURL('image/jpeg', 0.78);
  return url && url.length > 100 ? url : '';
}

function usePdfBookPreviews(book: BookItem | null): {
  currentPageUrl: string;
  coverPageUrl: string;
} {
  const [previews, setPreviews] = useState<{ currentPageUrl: string; coverPageUrl: string }>({
    currentPageUrl: '',
    coverPageUrl: '',
  });
  const pdfSrc = useMemo(() => {
    if (!book || book.format !== 'pdf') return '';
    if (book.fileObjectUrl) return book.fileObjectUrl;
    if (book.originalPath && hasRealFilesystemPath(book.originalPath)) {
      return `/api/local-file?path=${encodeURIComponent(book.originalPath)}`;
    }
    return '';
  }, [book]);
  const targetPage = Math.max(1, Math.floor(Number(book?.currentPage) || 1));

  useEffect(() => {
    if (!book || book.format !== 'pdf' || !pdfSrc) {
      setPreviews({ currentPageUrl: '', coverPageUrl: '' });
      return;
    }
    const pageCacheKey = `${book.id}::${targetPage}`;
    const coverCacheKey = `${book.id}::cover:1`;
    const cachedPage = readPersistedPdfBackdrop(pageCacheKey);
    const cachedCover =
      targetPage === 1 ? cachedPage : readPersistedPdfBackdrop(coverCacheKey);
    if (cachedPage && cachedCover) {
      setPreviews({ currentPageUrl: cachedPage, coverPageUrl: cachedCover });
      return;
    }
    if (cachedPage || cachedCover) {
      setPreviews({ currentPageUrl: cachedPage, coverPageUrl: cachedCover });
    }

    let cancelled = false;
    let loadingTask: pdfjsTypes.PDFDocumentLoadingTask | null = null;
    let pdfDocRef: pdfjsTypes.PDFDocumentProxy | null = null;

    // Defer heavy multi-hundred-page PDF decoding and lazy-load pdfjs only on cache miss
    const deferTimer = window.setTimeout(() => {
      if (cancelled) return;
      (async () => {
        try {
          const [pdfjsLib, { buildPdfDocumentOptions, configurePdfWorker }] = await Promise.all([
            import('pdfjs-dist'),
            import('../../utils/pdfConfig.ts'),
          ]);
          if (cancelled) return;
          configurePdfWorker();

          let pdf: any = null;
          try {
            loadingTask = pdfjsLib.getDocument(buildPdfDocumentOptions({ url: pdfSrc }));
            pdf = await loadingTask.promise;
          } catch {
            if (cancelled) return;
            try {
              await loadingTask?.destroy();
            } catch {}
            const resp = await fetch(pdfSrc);
            if (!resp.ok) throw new Error('PDF preview fetch failed');
            const buf = await resp.arrayBuffer();
            if (cancelled || buf.byteLength === 0) return;
            loadingTask = pdfjsLib.getDocument(
              buildPdfDocumentOptions({ data: new Uint8Array(buf) })
            );
            pdf = await loadingTask.promise;
          }

          pdfDocRef = pdf;
          if (cancelled) return;

          let nextPageUrl = cachedPage;
          if (!nextPageUrl) {
            nextPageUrl = await renderPdfPageToDataUrl(pdf, targetPage, 620);
            if (!cancelled && nextPageUrl) {
              if (pdfPageBackdropCache.size >= 16) {
                const oldestKey = pdfPageBackdropCache.keys().next().value;
                if (oldestKey) pdfPageBackdropCache.delete(oldestKey);
              }
              writePersistedPdfBackdrop(pageCacheKey, nextPageUrl);
            }
          }
          if (cancelled) return;

          let nextCoverUrl = targetPage === 1 ? nextPageUrl : cachedCover;
          if (!nextCoverUrl) {
            nextCoverUrl = await renderPdfPageToDataUrl(pdf, 1, 320);
            if (!cancelled && nextCoverUrl) {
              writePersistedPdfBackdrop(coverCacheKey, nextCoverUrl);
            }
          }
          if (!cancelled) {
            setPreviews({
              currentPageUrl: nextPageUrl,
              coverPageUrl: nextCoverUrl,
            });
          }
        } catch {
          if (!cancelled) {
            setPreviews({ currentPageUrl: cachedPage, coverPageUrl: cachedCover });
          }
        } finally {
          try {
            await pdfDocRef?.cleanup();
            await loadingTask?.destroy();
          } catch {
            // ignore cleanup
          }
        }
      })();
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(deferTimer);
      try {
        void loadingTask?.destroy();
      } catch {
        // ignore
      }
    };
  }, [book?.id, pdfSrc, targetPage]);

  return previews;
}

function formatClockParts(now: Date) {
  const { hours, weekday, dayMonth } = format24HourClockParts(now);
  return { time24: hours, weekday, dayMonth };
}

function formatResumeTime(sec?: number): string {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  if (s <= 0) return '';
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/* ============================================================================
 * 1. CONTINUE WATCHING WIDGET (إكمال المسلسل / الأنمي)
 * ============================================================================ */
export const ContinueWatchingWidget: React.FC<{
  episodes: TvEpisode[];
  lastEpisodeId?: string;
  isMediaOverlayOpen?: boolean;
  onPlayEpisode: (ep: TvEpisode) => void;
  onOpenSeries: () => void;
}> = React.memo(({ episodes, lastEpisodeId, isMediaOverlayOpen = false, onPlayEpisode, onOpenSeries }) => {
  const episode = useMemo(
    () => selectContinueWatchingEpisode(episodes, lastEpisodeId),
    [episodes, lastEpisodeId]
  );

  const showStats = useMemo(() => {
    if (!episode) return null;
    const sameShow = episodes.filter(
      (e) => (e.showName || '').trim().toLowerCase() === (episode.showName || '').trim().toLowerCase()
    );
    const watchedCount = sameShow.filter((e) => e.watched).length;
    const pct = sameShow.length > 0 ? Math.round((watchedCount / sameShow.length) * 100) : 0;
    return { total: sameShow.length, watched: watchedCount, pct };
  }, [episodes, episode]);

  const [probedDurationSec, setProbedDurationSec] = useState<number>(0);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  const episodeServerPath = useMemo(
    () => (episode ? extractLocalPathFromMediaUrl(episode.objectUrl, episode.originalPath) : ''),
    [episode]
  );

  useEffect(() => {
    setProbedDurationSec(0);
    if (
      !episode ||
      !shouldUseServerProbeForDuration({
        hasServerPath: Boolean(episodeServerPath),
        currentDurationSec: episode.durationSec,
        resumeTimeSec: episode.resumeTime,
      })
    ) {
      return;
    }
    let cancelled = false;
    fetch(`/api/media-probe?path=${encodeURIComponent(episodeServerPath)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((probe) => {
        if (cancelled || !probe) return;
        const d = Number(probe.durationSec ?? probe.duration ?? 0);
        if (Number.isFinite(d) && d > 0) {
          setProbedDurationSec(Math.round(d));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [episode?.id, episode?.durationSec, episode?.resumeTime, episodeServerPath]);

  const handlePreviewVideoRef = useCallback((el: HTMLVideoElement | null) => {
    const prev = previewVideoRef.current;
    if (prev && prev !== el) {
      teardownVideoElement(prev);
    }
    previewVideoRef.current = el;
    if (el) {
      el.muted = true;
      el.defaultMuted = true;
      el.volume = 0;
    }
  }, []);

  const effectiveDurationSec =
    episode?.durationSec && episode.durationSec > 0 ? episode.durationSec : probedDurationSec;
  const episodeProgressPct = computeEpisodeProgressPercent(episode, probedDurationSec);
  const resumeLabel =
    (episode?.resumeTime || 0) > 0 && effectiveDurationSec > 0
      ? `${formatAudioTimecode(episode?.resumeTime || 0)} / ${formatAudioTimecode(effectiveDurationSec)}`
      : formatResumeTime(episode?.resumeTime);
  const seasonEpLabel = episode
    ? `S${String(episode.seasonNumber || 1).padStart(2, '0')}E${String(episode.episodeNumber || 1).padStart(2, '0')}`
    : '';

  const computedFrameUrl = useMemo(
    () =>
      episode
        ? buildVideoResumeFrameUrl(episode.objectUrl, episode.originalPath, episode.resumeTime || 0)
        : '',
    [episode]
  );
  const frozenFrameUrlRef = useRef<string>(computedFrameUrl);
  if (!isMediaOverlayOpen) {
    frozenFrameUrlRef.current = computedFrameUrl;
  }
  const frameUrl = isMediaOverlayOpen ? frozenFrameUrlRef.current : computedFrameUrl;

  const directVideoUrl = useMemo(
    () =>
      episode ? resolvePlayableVideoUrl(episode.objectUrl, episode.originalPath, 'direct') : '',
    [episode]
  );
  const [frameFailed, setFrameFailed] = useState(false);

  useEffect(() => {
    setFrameFailed(false);
  }, [frameUrl]);

  useEffect(() => {
    if (isMediaOverlayOpen && previewVideoRef.current) {
      teardownVideoElement(previewVideoRef.current);
      previewVideoRef.current = null;
    }
  }, [isMediaOverlayOpen]);

  const hasBackdrop = Boolean(episode && (frameUrl || directVideoUrl));
  const shouldProbeBlobDuration = Boolean(
    !isMediaOverlayOpen &&
      episode &&
      !episodeServerPath &&
      frameUrl &&
      !frameFailed &&
      directVideoUrl &&
      (!episode.durationSec || episode.durationSec <= 0) &&
      (episode.resumeTime || 0) > 0 &&
      probedDurationSec <= 0
  );
  const showFallbackPreviewVideo = shouldMountContinueWatchingPreviewVideo({
    hasEpisode: Boolean(episode),
    hasDirectVideoUrl: Boolean(directVideoUrl),
    hasFrameUrl: Boolean(frameUrl),
    frameFailed,
    isMediaOverlayOpen,
  });

  return (
    <div
      onClick={() => {
        if (episode) onPlayEpisode(episode);
      }}
      data-testid="continue-watching-surface"
      className={`relative h-full overflow-hidden flex flex-col justify-between p-5 select-none ${
        hasBackdrop ? 'bg-zinc-950' : ''
      } ${episode ? 'cursor-pointer' : ''}`}
    >
      {shouldProbeBlobDuration && (
        <video
          src={directVideoUrl}
          muted
          autoPlay={false}
          playsInline
          preload="metadata"
          aria-hidden="true"
          data-nexus-preview-video="true"
          className="hidden"
          onPlay={(e) => {
            e.currentTarget.muted = true;
            e.currentTarget.volume = 0;
            e.currentTarget.pause();
          }}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            v.muted = true;
            v.volume = 0;
            v.pause();
            const d = v.duration;
            if (Number.isFinite(d) && d > 0) {
              setProbedDurationSec(Math.round(d));
            }
            teardownVideoElement(v);
          }}
        />
      )}
      {episode && frameUrl && !frameFailed ? (
        <img
          src={frameUrl}
          alt=""
          aria-hidden="true"
          data-testid="continue-watching-frame"
          onError={() => setFrameFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-100 group-hover:scale-[1.03] transition-transform duration-500 pointer-events-none"
        />
      ) : showFallbackPreviewVideo ? (
        <video
          ref={handlePreviewVideoRef}
          src={directVideoUrl}
          muted
          autoPlay={false}
          playsInline
          preload="metadata"
          aria-hidden="true"
          data-nexus-preview-video="true"
          data-testid="continue-watching-video-frame"
          onPlay={(e) => {
            e.currentTarget.muted = true;
            e.currentTarget.volume = 0;
            e.currentTarget.pause();
          }}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            v.muted = true;
            v.defaultMuted = true;
            v.volume = 0;
            v.pause();
            if (Number.isFinite(v.duration) && v.duration > 0) {
              setProbedDurationSec(Math.round(v.duration));
            }
            const targetSec = Math.max(0.8, Number(episode?.resumeTime) || 0);
            try {
              if (Number.isFinite(v.duration) && v.duration > 1) {
                v.currentTime = Math.min(targetSec, Math.max(0.5, v.duration - 1));
              } else if (targetSec > 0) {
                v.currentTime = targetSec;
              }
            } catch {
              // ignore seek error on restricted stream
            }
          }}
          className="absolute inset-0 w-full h-full object-cover opacity-100 group-hover:scale-[1.03] transition-transform duration-500 pointer-events-none"
        />
      ) : null}

      {hasBackdrop && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/82 via-transparent to-black/45 pointer-events-none"
        />
      )}

      <div className="relative z-10 flex items-center justify-between gap-2 text-zinc-200">
        <div className="flex items-center gap-2 min-w-0">
          <Film className="w-4 h-4 text-zinc-300 shrink-0" />
          <span className="text-[12px] font-semibold tracking-tight drop-shadow-sm truncate">
            إكمال المشاهدة
          </span>
          {showStats && (
            <span dir="ltr" className="text-[11px] text-zinc-300/90 tabular-nums drop-shadow-sm shrink-0">
              · {showStats.watched} / {showStats.total}
            </span>
          )}
        </div>
        <WidgetOpenLink
          label="المسلسلات"
          ariaLabel="فتح نافذة المسلسلات"
          onClick={onOpenSeries}
        />
      </div>

      {episode ? (
        <div className="relative z-10 flex flex-col gap-3 mt-auto">
          <div className="min-w-0">
            <div className="text-[17px] font-bold text-white truncate leading-snug drop-shadow-sm">
              {episode.showName}
            </div>
            <div className="text-[12px] text-zinc-200/85 truncate mt-0.5 tabular-nums drop-shadow-sm">
              {seasonEpLabel} · {episode.title}
              {resumeLabel ? ` · ${resumeLabel}` : ''}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              dir="ltr"
              data-testid="continue-watching-progress"
              data-progress={Math.round(episodeProgressPct)}
              className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden"
            >
              <div
                data-testid="continue-watching-progress-fill"
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${episodeProgressPct}%` }}
              />
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayEpisode(episode);
              }}
              aria-label={`متابعة ${episode.showName}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/95 text-zinc-950 hover:bg-white text-[12px] font-bold transition-colors cursor-pointer shrink-0 shadow-md"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>متابعة</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex items-end justify-between gap-3 mt-4">
          <span className="text-[13px] text-zinc-400">لا توجد حلقات بعد</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenSeries();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 text-zinc-100 text-[12px] font-medium transition-colors cursor-pointer"
          >
            <span>فتح المسلسلات</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * 2. CLOCK & DAY GLANCE WIDGET (الساعة واليوم)
 * ============================================================================ */
export const ClockGlanceWidget: React.FC<{
  now?: Date;
  tasks?: TaskItem[];
  onToggleTask?: (taskId: string) => void;
  habits: HabitItem[];
  calendarEvents: CalendarEvent[];
  onOpenFocusZen: () => void;
  onOpenSettings?: () => void;
  onOpenPlanner?: () => void;
}> = React.memo(
  ({
    now: externalNow,
    tasks = [],
    onToggleTask,
    habits,
    calendarEvents,
    onOpenFocusZen,
    onOpenSettings,
    onOpenPlanner,
  }) => {
    const [internalNow, setInternalNow] = useState<Date>(() => externalNow || new Date());

    useEffect(() => {
      if (externalNow) return;
      let timeoutId: number | null = null;
      let intervalId: number | null = null;

      const tick = () => {
        setInternalNow(new Date());
      };

      // Align first tick precisely to the next minute boundary so the 24H clock updates
      // on the exact minute with zero idle CPU wakeups in between.
      const msUntilNextMinute = Math.max(1000, 60000 - (Date.now() % 60000) + 50);
      timeoutId = window.setTimeout(() => {
        tick();
        intervalId = window.setInterval(tick, 60000);
      }, msUntilNextMinute);

      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          tick();
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);

      return () => {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        if (intervalId !== null) window.clearInterval(intervalId);
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    }, [externalNow]);

    const now = externalNow || internalNow;
    const todayIso = getTodayIsoDate(now);
    const { time24, weekday, dayMonth } = formatClockParts(now);

    const habitsDone = useMemo(
      () => habits.filter((h) => h.completedDates.includes(todayIso)).length,
      [habits, todayIso]
    );
    const eventsToday = useMemo(
      () => calendarEvents.filter((ev) => ev.date === todayIso && !ev.completed).length,
      [calendarEvents, todayIso]
    );
    const homeTasks = useMemo(
      () => selectHomeClockTasks(tasks, todayIso, 4),
      [tasks, todayIso]
    );
    const displayedHomeTasks = useMemo(
      () =>
        homeTasks.pendingCount > 4 ? homeTasks.items.slice(0, 3) : homeTasks.items,
      [homeTasks]
    );
    const hiddenPendingCount = Math.max(0, homeTasks.pendingCount - displayedHomeTasks.length);

    return (
      <div className="h-full flex flex-col justify-between p-5 select-none overflow-hidden">
        <div className="flex items-center justify-between gap-2 text-zinc-300 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Clock className="w-4 h-4 text-zinc-400 shrink-0" />
            <span className="text-[12px] font-semibold tracking-tight truncate">{weekday}</span>
            <span dir="ltr" className="text-[11px] text-zinc-400 tabular-nums shrink-0">
              · 24H
            </span>
          </div>
          {onOpenPlanner && (
            <WidgetOpenLink
              label="التخطيط"
              ariaLabel="فتح استوديو التخطيط واليوم"
              onClick={onOpenPlanner}
            />
          )}
        </div>

        {/* Middle Split: Clock on the right (RTL start), user tasks cleanly on the left (RTL end) */}
        <div className="flex-1 min-h-0 my-2 grid grid-cols-[auto_minmax(0,1fr)] gap-4 items-center">
          <div className="shrink-0">
            <div
              dir="ltr"
              data-testid="home-clock-24h"
              className="text-[38px] leading-none font-extrabold text-zinc-50 tracking-tight tabular-nums text-right"
            >
              {time24}
            </div>
            <div className="text-[12.5px] text-zinc-300/80 mt-2 truncate">{dayMonth}</div>
          </div>

          <div
            data-testid="home-clock-tasks"
            className="min-w-0 h-full max-h-[132px] border-r border-white/[0.1] pr-3.5 flex flex-col justify-center gap-0.5 overflow-hidden"
          >
            {displayedHomeTasks.length > 0 ? (
              <>
                {displayedHomeTasks.map((task) => {
                  const isHigh = task.priority === 'urgent' || task.priority === 'high';
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTask?.(task.id);
                      }}
                      aria-label={`إنجاز المهمة: ${task.title}`}
                      className="w-full text-right flex items-center gap-2 px-1.5 py-[3px] rounded-lg hover:bg-white/[0.08] transition-colors cursor-pointer group min-w-0"
                    >
                      <span className="w-4 h-4 rounded-md border border-white/25 group-hover:border-emerald-300/80 bg-white/[0.04] flex items-center justify-center shrink-0 transition-colors">
                        <Check className="w-2.5 h-2.5 text-emerald-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </span>
                      <span className="text-[12px] font-medium text-zinc-100 truncate flex-1 min-w-0">
                        {task.title}
                      </span>
                      {task.scheduledTime ? (
                        <span
                          dir="ltr"
                          className="text-[10px] text-zinc-400 tabular-nums shrink-0"
                        >
                          {task.scheduledTime}
                        </span>
                      ) : isHigh ? (
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            task.priority === 'urgent' ? 'bg-rose-400' : 'bg-amber-300'
                          }`}
                        />
                      ) : null}
                    </button>
                  );
                })}
                {hiddenPendingCount > 0 && onOpenPlanner && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenPlanner();
                    }}
                    className="text-right pr-1.5 py-[2px] text-[10.5px] leading-tight text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer shrink-0"
                  >
                    +{hiddenPendingCount} مهام أخرى
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenPlanner?.();
                }}
                className="text-right px-1.5 py-1 rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <div className="text-[12px] text-zinc-400">لا توجد مهام معلقة</div>
                <div className="text-[10.5px] text-zinc-500 mt-0.5 flex items-center gap-1">
                  <Plus className="w-3 h-3" />
                  <span>إضافة مهمة من التخطيط</span>
                </div>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="text-[11.5px] text-zinc-300/75 tabular-nums truncate min-w-0">
            {homeTasks.pendingCount > 0
              ? `${homeTasks.pendingCount} مهام`
              : habits.length > 0
                ? `العادات ${habitsDone}/${habits.length}`
                : 'يوم هادئ'}
            {habits.length > 0 && homeTasks.pendingCount > 0
              ? ` · العادات ${habitsDone}/${habits.length}`
              : ''}
            {eventsToday > 0 ? ` · ${eventsToday} مواعيد` : ''}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenSettings && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSettings();
                }}
                aria-label="الإعدادات وترتيب النوافذ"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/12 hover:bg-white/22 text-zinc-100 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>إعدادات</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenFocusZen();
              }}
              aria-label="بدء جلسة تركيز"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-100 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>تركيز</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
);

/* ============================================================================
 * 3. CONTINUE READING BOOK WIDGET (إكمال قراءة آخر كتاب)
 * ============================================================================ */
export const ContinueReadingWidget: React.FC<{
  books: BookItem[];
  lastBookId?: string;
  onContinueBook: (bookId: string) => void;
  onOpenLibrary: () => void;
}> = React.memo(({ books, lastBookId, onContinueBook, onOpenLibrary }) => {
  const book = useMemo(
    () => selectContinueReadingBook(books, lastBookId),
    [books, lastBookId]
  );

  const { currentPageUrl: pdfPageBackdropUrl, coverPageUrl: pdfCoverPageUrl } =
    usePdfBookPreviews(book);
  const textPageExcerpt = useMemo(() => {
    if (!book || book.format === 'pdf') return '';
    const idx = Math.max(0, (book.currentPage || 1) - 1);
    const pageEntry = Array.isArray(book.pages) ? book.pages[idx] : undefined;
    const pageText =
      typeof pageEntry === 'string'
        ? pageEntry
        : pageEntry && typeof pageEntry === 'object' && typeof pageEntry.content === 'string'
        ? pageEntry.content
        : book.content || '';
    return String(pageText).trim().slice(0, 750);
  }, [book]);

  const computedProgress = computeBookProgressPercent(book);

  const hasBackdrop = Boolean(pdfPageBackdropUrl || textPageExcerpt);

  return (
    <div
      onClick={() => {
        if (book) onContinueBook(book.id);
      }}
      data-testid="continue-reading-surface"
      className={`relative h-full overflow-hidden flex flex-col justify-between p-5 select-none ${
        pdfPageBackdropUrl ? 'bg-white' : textPageExcerpt ? 'bg-[#14171f]' : ''
      } ${book ? 'cursor-pointer' : ''}`}
    >
      {pdfPageBackdropUrl ? (
        <img
          src={pdfPageBackdropUrl}
          alt=""
          aria-hidden="true"
          data-testid="continue-reading-page-backdrop"
          className="absolute inset-0 w-full h-full object-cover object-top opacity-100 group-hover:scale-[1.03] transition-transform duration-500 pointer-events-none"
        />
      ) : textPageExcerpt ? (
        <div
          aria-hidden="true"
          data-testid="continue-reading-text-backdrop"
          className="absolute inset-0 p-4 pt-12 text-[11px] leading-relaxed text-zinc-200/85 whitespace-pre-wrap overflow-hidden pointer-events-none"
        >
          {textPageExcerpt}
        </div>
      ) : null}

      {hasBackdrop && (
        <>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/85 via-black/52 to-transparent pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/94 via-black/68 to-transparent pointer-events-none"
          />
        </>
      )}

      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-zinc-300 shrink-0" />
          <span className="text-[12px] font-semibold tracking-tight text-zinc-200 drop-shadow-sm truncate">
            إكمال القراءة
          </span>
          {book && (
            <span dir="ltr" className="text-[11px] text-zinc-300/90 tabular-nums drop-shadow-sm shrink-0">
              · {book.totalPages > 0 ? `${book.currentPage}/${book.totalPages}` : `${computedProgress}%`}
            </span>
          )}
        </div>
        <WidgetOpenLink
          label="المكتبة"
          ariaLabel="فتح المكتبة الكاملة"
          onClick={onOpenLibrary}
        />
      </div>

      {book ? (
        <div className="relative z-10 flex items-end gap-3 mt-auto">
          {/* غلاف الكتاب المصغّر في أسفل اليمين بدون أي نص "الغلاف" */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onContinueBook(book.id);
            }}
            data-testid="continue-reading-book-cover-inset"
            aria-label={`فتح ${book.title}`}
            className="relative w-[29%] max-w-[100px] min-w-[68px] aspect-[3/4] rounded-xl overflow-hidden border border-white/35 bg-zinc-900/90 shadow-[0_10px_26px_rgba(0,0,0,0.65)] ring-1 ring-black/45 cursor-pointer transition-transform duration-300 hover:scale-[1.04] shrink-0 group/cover"
          >
            {pdfCoverPageUrl ? (
              <img
                src={pdfCoverPageUrl}
                alt={book.title}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div
                className="w-full h-full p-2 flex flex-col justify-between text-right relative"
                style={{
                  background: book.coverColor
                    ? `linear-gradient(145deg, ${book.coverColor}, #111827)`
                    : 'linear-gradient(145deg, #1e293b, #0f172a)',
                }}
              >
                <BookOpen className="w-3.5 h-3.5 text-white/75" />
                <div className="text-[10px] font-extrabold text-white leading-snug line-clamp-3">
                  {book.title}
                </div>
              </div>
            )}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-1.5 bg-gradient-to-l from-black/35 to-transparent"
            />
          </button>

          <div className="flex-1 min-w-0 flex flex-col gap-2.5 pb-0.5">
            <div className="min-w-0">
              <div className="text-[15px] font-bold text-white line-clamp-2 leading-snug drop-shadow-sm">
                {book.title}
              </div>
              <div className="text-[11.5px] text-zinc-200/85 truncate mt-0.5 drop-shadow-sm">
                {book.author || book.format.toUpperCase()}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div
                data-testid="continue-reading-progress"
                data-progress={Math.round(computedProgress)}
                className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden"
              >
                <div
                  data-testid="continue-reading-progress-fill"
                  className="h-full rounded-full bg-white transition-all duration-300"
                  style={{ width: `${computedProgress}%` }}
                />
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onContinueBook(book.id);
                }}
                aria-label={`إكمال قراءة ${book.title}`}
                className="px-3 py-1.5 rounded-xl bg-white/95 text-zinc-950 hover:bg-white text-[12px] font-bold transition-colors cursor-pointer shrink-0 shadow-md"
              >
                إكمال
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex items-end justify-between gap-2 mt-4">
          <span className="text-[13px] text-zinc-400">المكتبة فارغة</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLibrary();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 text-zinc-100 text-[12px] font-medium transition-colors cursor-pointer"
          >
            <span>فتح</span>
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * 5. STORY STUDIO WIDGET (القصص — النص، الشخصيات، صفحات المانجا)
 * ============================================================================ */
export const MangaStudioWidget: React.FC<{
  projects: MangaProject[];
  lastProjectId?: string;
  onOpenMangaStudio: (projectId?: string) => void;
}> = React.memo(({ projects, lastProjectId, onOpenMangaStudio }) => {
  const activeProject = useMemo(() => {
    if (!projects.length) return null;
    if (lastProjectId) {
      const exact = projects.find((p) => p.id === lastProjectId);
      if (exact) return exact;
    }
    return projects[0];
  }, [projects, lastProjectId]);

  const activeChapter = activeProject?.chapters[activeProject.chapters.length - 1] || null;
  const totalWords = useMemo(() => {
    if (!activeProject) return 0;
    return activeProject.chapters.reduce((sum, ch) => sum + countStoryWords(ch.storyText), 0);
  }, [activeProject]);

  const latestArtPage = useMemo(() => {
    if (!activeChapter) return null;
    for (let i = activeChapter.pages.length - 1; i >= 0; i--) {
      if (activeChapter.pages[i].imageUrl) return activeChapter.pages[i];
    }
    return activeChapter.pages[0] || null;
  }, [activeChapter]);

  const latestExcerpt = useMemo(() => {
    if (!activeProject) return '';
    if (activeChapter?.storyText?.trim()) {
      return activeChapter.storyText.trim().replace(/\s+/g, ' ').slice(0, 110);
    }
    if (activeProject.synopsis?.trim()) return activeProject.synopsis.trim();
    if (activeChapter) {
      for (let i = activeChapter.pages.length - 1; i >= 0; i--) {
        const pg = activeChapter.pages[i];
        for (let j = pg.panels.length - 1; j >= 0; j--) {
          const pn = pg.panels[j];
          if (pn.dialogues.length > 0) {
            const lastDlg = pn.dialogues[pn.dialogues.length - 1];
            if (lastDlg.text.trim()) {
              return lastDlg.character.trim()
                ? `${lastDlg.character}: «${lastDlg.text.trim()}»`
                : `«${lastDlg.text.trim()}»`;
            }
          }
          if (pn.scene.trim()) return pn.scene.trim();
        }
      }
    }
    return activeChapter?.title || 'مساحة كتابة القصة والشخصيات وصفحات المانجا';
  }, [activeChapter, activeProject]);

  return (
    <div className="h-full flex flex-col justify-between p-5 select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <PenTool className="w-4 h-4 text-zinc-300 shrink-0" />
          <span className="text-[12px] font-semibold tracking-tight text-zinc-200 truncate">القصص</span>
          {projects.length > 0 && (
            <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
              · {projects.length} {projects.length === 1 ? 'قصة' : 'قصص'}
              {activeProject ? ` · ${activeProject.chapters.length} فصول` : ''}
            </span>
          )}
        </div>
        <WidgetOpenLink
          label="القصص"
          ariaLabel="فتح استوديو القصص"
          onClick={() => onOpenMangaStudio(activeProject?.id)}
        />
      </div>

      {activeProject ? (
        <div className="flex items-center gap-3.5 mt-3">
          {activeProject.coverUrl || latestArtPage?.imageUrl ? (
            <div className="w-16 h-20 rounded-xl overflow-hidden bg-black/40 border border-white/10 shrink-0">
              <img
                src={activeProject.coverUrl || latestArtPage?.imageUrl}
                alt={activeProject.title}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          ) : (
            <div
              className="w-16 h-20 rounded-xl border border-white/15 flex flex-col items-center justify-center shrink-0 text-white/90"
              style={{
                background: `linear-gradient(135deg, ${activeProject.accentColor || '#6366f1'}44, rgba(15,23,42,0.85))`,
              }}
            >
              <BookOpen className="w-5 h-5" />
              <span className="text-[10px] mt-1 tabular-nums text-zinc-200">
                {totalWords > 0 ? `${totalWords} ك` : `${activeProject.characters.length} ش`}
              </span>
            </div>
          )}

          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
            <div>
              <div className="text-[16px] font-bold text-zinc-50 truncate leading-snug">
                {activeProject.title}
              </div>
              <div className="text-[12px] text-zinc-400 truncate mt-1">{latestExcerpt}</div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenMangaStudio(activeProject.id);
                }}
                aria-label={`متابعة كتابة ${activeProject.title}`}
                className="px-3.5 py-1.5 rounded-xl bg-white/90 text-zinc-950 hover:bg-white text-[12px] font-bold transition-colors cursor-pointer"
              >
                متابعة الكتابة
              </button>
              <span className="text-[11px] text-zinc-400 tabular-nums truncate">
                {activeProject.characters.length} شخصيات
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-end justify-between gap-3 mt-4">
          <div className="min-w-0">
            <div className="text-[15px] font-bold text-zinc-100">ابدأ قصتك الأولى</div>
            <div className="text-[12px] text-zinc-400 mt-0.5 truncate">
              اكتب الفصول، ابنِ الشخصيات والعالم، وأرفق صفحات المانجا
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenMangaStudio();
            }}
            aria-label="إنشاء قصة جديدة"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/90 text-zinc-950 hover:bg-white text-[12px] font-bold transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>قصة جديدة</span>
          </button>
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * 6. RECENT PHOTOS & ALBUM WIDGET (آخر الصور — مرتّبة بأبعادها الطبيعية تماماً كالألبوم)
 * ============================================================================ */
export const RecentPhotosWidget: React.FC<{
  mediaItems: MediaItem[];
  onPreviewMedia: (item: MediaItem) => void;
  onOpenAlbum: () => void;
}> = React.memo(({ mediaItems, onPreviewMedia, onOpenAlbum }) => {
  const latest = useMemo(() => selectLatestMediaItems(mediaItems, 24), [mediaItems]);
  const [forcedConvertIds, setForcedConvertIds] = useState<Set<string>>(() => new Set());
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());
  const [measuredRatios, setMeasuredRatios] = useState<Record<string, number>>({});
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 400,
    height: 440,
  });
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const pendingRatiosRef = useRef<Record<string, number>>({});
  const ratioRafRef = useRef<number | null>(null);
  const probedIdsRef = useRef<Set<string>>(new Set());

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
        setMeasuredRatios((prev) => {
          let changed = false;
          for (const key of Object.keys(batch)) {
            if (!prev[key] || Math.abs(prev[key] - batch[key]) > 0.015) {
              changed = true;
              break;
            }
          }
          return changed ? { ...prev, ...batch } : prev;
        });
      });
    }
  }, []);

  useEffect(() => {
    const el = gridContainerRef.current;
    if (!el) return;
    const updateSize = () => {
      const nextW = Math.floor(el.clientWidth - 4);
      const nextH = Math.floor(el.clientHeight);
      if (nextW > 140) {
        setContainerSize((prev) => {
          const wDiff = Math.abs(prev.width - nextW) >= 4;
          const hDiff = nextH > 120 && Math.abs(prev.height - nextH) >= 6;
          if (!wDiff && !hDiff) return prev;
          return {
            width: wDiff ? nextW : prev.width,
            height: hDiff ? nextH : prev.height,
          };
        });
      }
    };
    updateSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (ratioRafRef.current !== null) {
        window.cancelAnimationFrame(ratioRafRef.current);
        ratioRafRef.current = null;
      }
    };
  }, [latest.length]);

  // Batch-probe missing natural dimensions for the visible 18 items (deferred slightly for smooth boot)
  useEffect(() => {
    if (latest.length === 0) return;
    const toProbe: { id: string; path: string }[] = [];
    for (const item of latest) {
      if (
        (item.aspectRatio && item.aspectRatio > 0) ||
        (item.width && item.height && item.width > 0 && item.height > 0) ||
        measuredRatios[item.id] ||
        probedIdsRef.current.has(item.id)
      ) {
        continue;
      }
      const localPath = extractLocalPathFromMediaUrl(item.dataUrl, item.originalPath);
      if (localPath && hasRealFilesystemPath(localPath)) {
        probedIdsRef.current.add(item.id);
        toProbe.push({ id: item.id, path: localPath });
      }
    }
    if (toProbe.length === 0) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetch('/api/media-dims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paths: toProbe.map((p) => p.path) }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data?.dims) return;
          const updates: Record<string, number> = {};
          for (const entry of toProbe) {
            const d = data.dims[entry.path];
            if (d && d.width > 0 && d.height > 0) {
              updates[entry.id] = d.width / d.height;
            }
          }
          if (Object.keys(updates).length > 0) {
            setMeasuredRatios((prev) => ({ ...prev, ...updates }));
          }
        })
        .catch(() => {});
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [latest, measuredRatios]);

  const effectiveAspectRatios = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of latest) {
      if (measuredRatios[item.id] && measuredRatios[item.id] > 0) {
        map[item.id] = measuredRatios[item.id];
      } else if (item.aspectRatio && Number.isFinite(item.aspectRatio) && item.aspectRatio > 0) {
        map[item.id] = item.aspectRatio;
      } else if (item.width && item.height && item.width > 0 && item.height > 0) {
        map[item.id] = item.width / item.height;
      } else {
        map[item.id] = item.mediaType === 'video' ? 16 / 9 : 4 / 3;
      }
    }
    return map;
  }, [latest, measuredRatios]);

  const justifiedRows = useMemo(() => {
    if (latest.length === 0) return [];
    const targetH = computeHomePhotosTargetRowHeight(containerSize.height, 3, 7);
    return computeJustifiedGalleryRows(latest, effectiveAspectRatios, containerSize.width, targetH, 7);
  }, [latest, effectiveAspectRatios, containerSize.width, containerSize.height]);

  const handleThumbError = (item: MediaItem) => {
    const canConvert =
      hasRealFilesystemPath(item.originalPath) ||
      (item.dataUrl || '').includes('/api/local-file');
    if (canConvert && !forcedConvertIds.has(item.id)) {
      setForcedConvertIds((prev) => {
        const next = new Set(prev);
        next.add(item.id);
        return next;
      });
      return;
    }
    setFailedIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });
  };

  return (
    <div className="h-full flex flex-col justify-between p-3.5 gap-2.5 select-none min-h-0 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-1 shrink-0">
        <div className="flex items-center gap-2 text-zinc-300">
          <ImageIcon className="w-4 h-4 text-zinc-400" />
          <span className="text-[12px] font-semibold tracking-tight">آخر الصور</span>
          {mediaItems.length > 0 && (
            <span className="text-[11px] text-zinc-400 tabular-nums">· {mediaItems.length}</span>
          )}
        </div>
        <WidgetOpenLink
          label="الألبوم"
          ariaLabel="فتح الألبوم الكامل"
          onClick={onOpenAlbum}
        />
      </div>

      {latest.length > 0 ? (
        <div
          ref={gridContainerRef}
          data-testid="home-photos-grid"
          className="flex-1 min-h-0 flex flex-col gap-[7px] overflow-y-auto overflow-x-hidden pl-0.5"
        >
          {justifiedRows.map((row, rowIdx) => (
            <div
              key={`home-photo-row-${rowIdx}`}
              className="flex items-stretch gap-[7px] shrink-0"
              style={{
                height: `${row.height}px`,
                contentVisibility: 'auto',
                containIntrinsicSize: `auto ${Math.max(92, Math.round(row.height))}px`,
              }}
            >
              {row.items.map(({ item, width, height }) => {
                const thumbImgSrc =
                  item.mediaType === 'image' && !forcedConvertIds.has(item.id)
                    ? buildAlbumImageThumbUrl(item.dataUrl, item.originalPath, 380)
                    : '';
                const imgSrc =
                  thumbImgSrc ||
                  resolveDisplayImageUrl(
                    item.dataUrl,
                    item.originalPath,
                    forcedConvertIds.has(item.id)
                  );
                const isFailed = failedIds.has(item.id);

                if (item.mediaType === 'video') {
                  const thumbUrl =
                    item.thumbnailUrl || buildAlbumVideoThumbUrl(item.dataUrl, item.originalPath, 320);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreviewMedia(item);
                      }}
                      aria-label={`عرض ${item.title}`}
                      data-testid="home-photo-tile"
                      style={{ width: `${width}px`, height: `${height}px` }}
                      className="relative shrink-0 rounded-lg overflow-hidden border border-white/15 hover:border-white/45 transition-all group/tile cursor-pointer p-0 block bg-black/45"
                    >
                      {thumbUrl && !isFailed ? (
                        <img
                          src={thumbUrl}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onLoad={(e) => {
                            const img = e.currentTarget;
                            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                              recordAspectRatio(item.id, img.naturalWidth, img.naturalHeight);
                            }
                          }}
                          onError={() =>
                            setFailedIds((prev) => {
                              const next = new Set(prev);
                              next.add(item.id);
                              return next;
                            })
                          }
                          className="w-full h-full object-cover block group-hover/tile:scale-[1.04] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-zinc-900/90 flex items-center justify-center text-zinc-400">
                          <Film className="w-4 h-4" />
                        </div>
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/18 group-hover/tile:bg-black/8 transition-colors">
                        <span className="w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center shadow-sm">
                          <Play className="w-3 h-3 fill-current" />
                        </span>
                      </span>
                    </button>
                  );
                }

                if (isFailed) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreviewMedia(item);
                      }}
                      aria-label={`عرض ${item.title}`}
                      data-testid="home-photo-tile"
                      style={{ width: `${width}px`, height: `${height}px` }}
                      className="relative shrink-0 rounded-lg overflow-hidden bg-black/35 border border-white/15 hover:border-white/35 transition-all cursor-pointer flex flex-col items-center justify-center gap-1 px-1.5 text-zinc-400"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <span className="text-[9.5px] truncate max-w-full" dir="ltr">
                        {item.title}
                      </span>
                    </button>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPreviewMedia(item);
                    }}
                    aria-label={`عرض ${item.title}`}
                    data-testid="home-photo-tile"
                    style={{ width: `${width}px`, height: `${height}px` }}
                    className="relative shrink-0 rounded-lg overflow-hidden border border-white/15 hover:border-white/45 transition-all group/tile cursor-pointer p-0 block bg-black/35"
                  >
                    <img
                      src={imgSrc}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onLoad={(e) => {
                        const img = e.currentTarget;
                        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                          recordAspectRatio(item.id, img.naturalWidth, img.naturalHeight);
                        }
                      }}
                      onError={() => handleThumbError(item)}
                      className="w-full h-full object-cover block group-hover/tile:scale-[1.04] transition-transform duration-300"
                    />
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-between px-1">
          <span className="text-[13px] text-zinc-400">اربط مجلد صورك لعرض أحدث اللقطات</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenAlbum();
            }}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 text-zinc-100 text-[12px] font-medium transition-colors cursor-pointer"
          >
            فتح الألبوم
          </button>
        </div>
      )}
    </div>
  );
});

/* ============================================================================
 * 7. QUICK NOTES WIDGET (الملاحظات والمهام المدمجة — دفتر مخطّط + قسم مهام جانبي متناغم)
 * ============================================================================ */
export const QuickNotesWidget: React.FC<{
  notes: NoteItem[];
  onOpenNote: (noteId: string) => void;
  onCreateNote: () => void;
  onOpenNotes?: () => void;
}> = React.memo(({ notes, onOpenNote, onCreateNote, onOpenNotes }) => {
  const recentNotes = useMemo(() => {
    return [...notes]
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      })
      .slice(0, 8);
  }, [notes]);

  return (
    <div
      data-testid="notes-notebook-surface"
      className="relative h-full overflow-hidden flex flex-col select-none"
    >
      {/* Top notebook header bar */}
      <div className="relative z-10 flex items-center justify-between gap-2.5 px-5 py-3.5 border-b border-white/[0.09] shrink-0">
        <div className="flex items-center gap-2 text-zinc-200 min-w-0">
          <FileText className="w-4 h-4 text-zinc-300 shrink-0" />
          <span className="text-[12.5px] font-semibold tracking-tight truncate">الملاحظات</span>
          {notes.length > 0 && (
            <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">· {notes.length}</span>
          )}
        </div>
        {onOpenNotes && (
          <WidgetOpenLink
            label="الملاحظات"
            ariaLabel="فتح نافذة الملاحظات"
            onClick={onOpenNotes}
          />
        )}
      </div>

      {/* Unified ruled notebook page */}
      <div className="relative flex-1 min-h-0 flex flex-col overflow-y-auto">
        <div
          aria-hidden="true"
          data-testid="notes-margin-rule"
          className="pointer-events-none absolute top-0 bottom-0 right-5 w-px bg-rose-300/[0.16] z-10"
        />

        {/* Horizontal "إضافة ملاحظة جديدة" notebook row directly above the notes list */}
        <button
          type="button"
          data-testid="home-add-note-row"
          onClick={(e) => {
            e.stopPropagation();
            onCreateNote();
          }}
          aria-label="إضافة ملاحظة جديدة"
          className="relative w-full h-[56px] shrink-0 text-right pr-8 pl-5 flex items-center gap-2.5 border-b border-white/[0.09] bg-white/[0.02] hover:bg-white/[0.07] transition-colors cursor-pointer group"
        >
          <span className="w-6 h-6 rounded-lg bg-white/[0.09] group-hover:bg-white/[0.18] border border-white/[0.12] text-zinc-100 flex items-center justify-center shrink-0 transition-colors">
            <Plus className="w-3.5 h-3.5" />
          </span>
          <span className="text-[13px] font-semibold text-zinc-200 group-hover:text-white transition-colors truncate">
            إضافة ملاحظة جديدة
          </span>
        </button>

        {recentNotes.length > 0 ? (
          <>
            {recentNotes.map((note) => {
              const firstText =
                note.blocks.find((b) => b.content?.trim())?.content?.trim() || note.subtitle || '';
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenNote(note.id);
                  }}
                  className="relative w-full h-[56px] shrink-0 text-right pr-8 pl-5 flex flex-col justify-center border-b border-white/[0.07] hover:bg-white/[0.045] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[13.5px] font-semibold text-zinc-100 truncate">
                      {note.icon ? `${note.icon} ` : ''}
                      {note.title || 'بدون عنوان'}
                    </span>
                    {note.pinned && (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-amber-300/80 shrink-0"
                      />
                    )}
                  </div>
                  {firstText && (
                    <div className="text-[11.5px] text-zinc-400 truncate mt-0.5 leading-snug">
                      {firstText}
                    </div>
                  )}
                </button>
              );
            })}
            {/* Seamless continuation of the exact same 56px notebook lines below the existing notes */}
            <div
              aria-hidden="true"
              className="flex-1 min-h-[56px] pointer-events-none"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, transparent 0px, transparent 55px, rgba(255, 255, 255, 0.06) 55px, rgba(255, 255, 255, 0.06) 56px)',
              }}
            />
          </>
        ) : (
          <div
            className="flex-1 flex flex-col justify-start pr-8 pl-5 pt-4"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to bottom, transparent 0px, transparent 55px, rgba(255, 255, 255, 0.06) 55px, rgba(255, 255, 255, 0.06) 56px)',
            }}
          >
            <span className="text-[12.5px] text-zinc-400">لا توجد ملاحظات بعد</span>
          </div>
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * 8. MUSIC & AUDIO STUDIO WIDGET (الموسيقى والأصوات — خلفية كاملة + حفظ آخر قصيدة وموضعها)
 * ============================================================================ */
export const MusicAudioWidget: React.FC<{
  audioTracks: AudioTrackItem[];
  lastAudioTrackId?: string;
  lastAudioSession?: LastAudioSession;
  audioEngine: AcousticAudioEngineApi;
  ambientPreset: AmbientPresetId;
  onOpenMusic: () => void;
}> = React.memo(
  ({
    audioTracks,
    lastAudioTrackId,
    lastAudioSession,
    audioEngine,
    ambientPreset,
    onOpenMusic,
  }) => {
    const activeItem = audioEngine.currentItem;
    const persistedSelection = useMemo(
      () =>
        selectMusicLibraryContinueListeningItem(
          audioTracks,
          lastAudioTrackId,
          lastAudioSession
        ),
      [audioTracks, lastAudioTrackId, lastAudioSession]
    );
    const persistedItem = persistedSelection?.item || null;
    const displayItem = activeItem || persistedItem;
    const [thumbFailed, setThumbFailed] = useState(false);

    const displayThumbUrl = useMemo(() => {
      if (!displayItem) return '';
      if (displayItem.coverUrl) return displayItem.coverUrl;
      return displayItem.kind === 'video'
        ? buildAlbumVideoThumbUrl(displayItem.url, displayItem.originalPath, 540)
        : buildAudioCoverUrl(displayItem.url, displayItem.originalPath);
    }, [displayItem]);

    useEffect(() => {
      setThumbFailed(false);
    }, [displayThumbUrl]);

    const [probedAudioDurationSec, setProbedAudioDurationSec] = useState<number>(0);

    useEffect(() => {
      setProbedAudioDurationSec(0);
    }, [persistedItem?.id]);

    const displayCurrentTime = activeItem
      ? audioEngine.currentTime
      : persistedItem?.resumeTime || 0;
    const displayDuration = activeItem
      ? audioEngine.duration || activeItem.durationSec || 0
      : persistedItem?.durationSec || probedAudioDurationSec || 0;

    const progressPct = computeAudioProgressPercent(displayCurrentTime, displayDuration);

    const timeLabel =
      displayDuration > 0
        ? `${formatAudioTimecode(displayCurrentTime)} / ${formatAudioTimecode(displayDuration)}`
        : displayCurrentTime > 0
        ? formatAudioTimecode(displayCurrentTime)
        : '';

    const handleQuickPlayOrResume = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (activeItem) {
        audioEngine.togglePlay();
        return;
      }
      if (persistedItem) {
        const list = audioTracks.map((t) => {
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
        const targetPlayable = {
          id: persistedItem.id,
          kind: persistedItem.kind,
          title: persistedItem.title,
          artist: persistedItem.artist,
          subtitle: persistedItem.subtitle,
          url: persistedItem.url,
          originalPath: persistedItem.originalPath,
          coverUrl: displayThumbUrl || persistedItem.coverUrl,
          format: persistedItem.format,
          durationSec: persistedItem.durationSec,
          resumeTime: persistedItem.resumeTime,
          favorite: persistedItem.favorite,
        };
        audioEngine.playItem(targetPlayable, list.length > 0 ? list : [targetPlayable], {
          startTime: persistedItem.resumeTime || 0,
        });
        return;
      }
      onOpenMusic();
    };

    const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (!displayItem || displayDuration <= 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      // Progress bar is LTR for consistent timecode scrubbing
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const targetSec = ratio * displayDuration;
      if (activeItem) {
        audioEngine.seekTo(targetSec);
      } else {
        audioEngine.playItem(
          {
            id: displayItem.id,
            kind: displayItem.kind,
            title: displayItem.title,
            artist: displayItem.artist,
            subtitle: displayItem.subtitle,
            url: displayItem.url,
            originalPath: displayItem.originalPath,
            coverUrl: displayThumbUrl || displayItem.coverUrl,
            format: displayItem.format,
            durationSec: displayDuration,
            resumeTime: targetSec,
            favorite: displayItem.favorite,
          },
          undefined,
          { startTime: targetSec }
        );
      }
    };

    const persistedServerPath = useMemo(
      () =>
        persistedItem
          ? extractLocalPathFromMediaUrl(persistedItem.url, persistedItem.originalPath)
          : '',
      [persistedItem]
    );

    useEffect(() => {
      if (
        activeItem ||
        !persistedItem ||
        !shouldUseServerProbeForDuration({
          hasServerPath: Boolean(persistedServerPath),
          currentDurationSec: persistedItem.durationSec,
          resumeTimeSec: persistedItem.resumeTime,
        })
      ) {
        return;
      }
      let cancelled = false;
      fetch(`/api/media-probe?path=${encodeURIComponent(persistedServerPath)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((probe) => {
          if (cancelled || !probe) return;
          const d = Number(probe.durationSec ?? probe.duration ?? 0);
          if (Number.isFinite(d) && d > 0) {
            setProbedAudioDurationSec(Math.round(d));
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, [activeItem, persistedItem?.id, persistedItem?.durationSec, persistedItem?.resumeTime, persistedServerPath]);

    const hasBackdrop = Boolean(displayThumbUrl && !thumbFailed);
    const shouldProbeBlobAudioDuration = Boolean(
      !activeItem &&
        persistedItem &&
        !persistedServerPath &&
        (!persistedItem.durationSec || persistedItem.durationSec <= 0) &&
        (persistedItem.resumeTime || 0) > 0 &&
        persistedItem.url &&
        probedAudioDurationSec <= 0
    );

    return (
      <div
        onClick={(e) => {
          if (displayItem) handleQuickPlayOrResume(e);
        }}
        data-testid="music-widget-surface"
        className={`relative h-full overflow-hidden flex flex-col justify-between p-5 gap-3 select-none ${
          hasBackdrop ? 'bg-zinc-950' : ''
        } ${displayItem ? 'cursor-pointer' : ''}`}
      >
        {shouldProbeBlobAudioDuration && persistedItem?.url && (
          <audio
            src={persistedItem.url}
            muted
            autoPlay={false}
            preload="metadata"
            aria-hidden="true"
            className="hidden"
            onPlay={(e) => {
              e.currentTarget.muted = true;
              e.currentTarget.volume = 0;
              e.currentTarget.pause();
            }}
            onLoadedMetadata={(e) => {
              const a = e.currentTarget;
              a.muted = true;
              a.volume = 0;
              a.pause();
              const d = a.duration;
              if (Number.isFinite(d) && d > 0) {
                setProbedAudioDurationSec(Math.round(d));
              }
              a.removeAttribute('src');
              a.load();
            }}
          />
        )}
        {hasBackdrop ? (
          <img
            src={displayThumbUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            data-testid="music-widget-backdrop"
            onError={() => setThumbFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-100 group-hover:scale-[1.03] transition-transform duration-500 pointer-events-none"
          />
        ) : displayItem ? (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-amber-950/35 via-zinc-900/55 to-black/80 pointer-events-none"
          />
        ) : null}

        {(hasBackdrop || displayItem) && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/45 pointer-events-none"
          />
        )}

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-zinc-200 min-w-0">
            <Headphones className="w-4 h-4 text-zinc-200 shrink-0 drop-shadow-sm" />
            <span className="text-[12px] font-semibold tracking-tight truncate drop-shadow-sm">
              الموسيقى
            </span>
            {audioTracks.length > 0 && (
              <span
                data-testid="music-widget-count"
                className="text-[11px] text-zinc-300/90 tabular-nums shrink-0 drop-shadow-sm"
              >
                · {audioTracks.length}
              </span>
            )}
          </div>

          <WidgetOpenLink
            label="الصوتيات"
            ariaLabel="فتح مكتبة الصوتيات"
            onClick={onOpenMusic}
          />
        </div>

        {displayItem ? (
          <div className="relative z-10 flex flex-col gap-3 mt-auto">
            <div className="min-w-0">
              <div
                data-testid="music-widget-title"
                className="text-[16px] font-bold text-white truncate leading-snug drop-shadow-sm"
              >
                {displayItem.title}
              </div>
              <div
                data-testid="music-widget-meta"
                className="text-[12px] text-zinc-200/85 truncate mt-0.5 tabular-nums drop-shadow-sm"
              >
                {displayItem.artist}
                {timeLabel ? ` · ${timeLabel}` : displayItem.format ? ` · ${displayItem.format}` : ''}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div
                dir="ltr"
                onClick={handleSeekClick}
                data-testid="music-widget-progress"
                data-progress={Math.round(progressPct)}
                className={`flex-1 h-2 py-0.5 flex items-center ${
                  displayDuration > 0 ? 'cursor-pointer' : ''
                }`}
              >
                <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
                  <div
                    data-testid="music-widget-progress-fill"
                    className="h-full rounded-full bg-white transition-all duration-300"
                    style={{
                      width: `${progressPct}%`,
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {activeItem && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      audioEngine.playPrev();
                    }}
                    aria-label="المقطع السابق"
                    className="w-7 h-7 rounded-lg bg-black/45 hover:bg-black/65 border border-white/15 text-zinc-100 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleQuickPlayOrResume}
                  aria-label={audioEngine.isPlaying ? 'إيقاف الصوت مؤقتاً' : 'تشغيل الصوت'}
                  className="w-8 h-8 rounded-xl bg-white/95 hover:bg-white text-zinc-950 flex items-center justify-center cursor-pointer transition-colors shadow-md"
                >
                  {audioEngine.isPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                </button>
                {activeItem && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      audioEngine.playNext();
                    }}
                    aria-label="المقطع التالي"
                    className="w-7 h-7 rounded-lg bg-black/45 hover:bg-black/65 border border-white/15 text-zinc-100 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex items-end justify-between gap-2 mt-auto">
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-zinc-100 truncate">
                {ambientPreset !== 'off' ? 'صوت محيطي يعمل الآن' : 'اربط مجلد الموسيقى'}
              </div>
              <div className="text-[11.5px] text-zinc-400 truncate mt-0.5">
                موسيقى محلية · استماع صوتي للفيديوهات
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenMusic();
              }}
              aria-label="فتح استوديو الموسيقى"
              className="px-3 py-1.5 rounded-xl bg-white/90 hover:bg-white text-zinc-950 text-[12px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              فتح
            </button>
          </div>
        )}
      </div>
    );
  }
);

