import React, { Suspense, lazy, useState, useMemo, useEffect, useRef } from 'react';
import {
  Film,
  FolderPlus,
  Plus,
  Trash2,
  Maximize2,
  Play,
  CheckCircle2,
  Circle,
  Search,
  ArrowUpDown,
  RefreshCw,
  FolderCog,
} from 'lucide-react';
import type { TvEpisode } from '../../types/nexus.ts';
import {
  BROWSER_VIDEO_ACCEPT,
  convertFilesToTvEpisodes,
  isPyWebview,
  pickFilesFromBrowser,
  purgeMediaMemoryCache,
  stopAllCinemaVideos,
} from '../../utils/nativeBridge.ts';
import { compareEpisodesByName, formatAudioTimecode, getLowerExtension } from '../../utils/nexusLogic.ts';
import { WindowExitButton } from '../../shared/WindowExitButton.tsx';
const NexusCinemaPlayer = lazy(() =>
  import('./NexusCinemaPlayer.tsx').then((m) => ({ default: m.NexusCinemaPlayer }))
);

interface SeriesWindowProps {
  episodes: TvEpisode[];
  onChangeEpisodes: (episodes: TvEpisode[]) => void;
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
  onOpenFullscreenPlayer?: (
    title: string,
    videoUrl: string,
    subtitle?: string,
    originalPath?: string,
    episodeId?: string,
    initialTime?: number
  ) => void;
  onRescanWatched?: () => Promise<unknown>;
  onOpenFolderManager?: () => void;
  videoSnapshotDir?: string;
  onShowToast?: (msg: string, durationMs?: number) => void;
}

export const SeriesWindow: React.FC<SeriesWindowProps> = React.memo(({
  episodes,
  onChangeEpisodes,
  isMaximized = false,
  onToggleMaximize,
  onOpenFullscreenPlayer,
  onRescanWatched,
  onOpenFolderManager,
  videoSnapshotDir,
  onShowToast,
}) => {
  const [selectedShow, setSelectedShow] = useState<string>('ALL');
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);
  const [episodeSearch, setEpisodeSearch] = useState('');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [visibleLimit, setVisibleLimit] = useState<number>(60);
  const [addMenuOpen, setAddMenuOpen] = useState<boolean>(false);
  const [isRescanning, setIsRescanning] = useState<boolean>(false);
  const addMenuRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wasMaximizedRef = useRef<boolean>(isMaximized);
  const inlineLatestSecRef = useRef<number>(0);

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

  // عند الخروج من نافذة المسلسلات/الفيديوهات: تفريغ الذاكرة المؤقتة وإيقاف الفيديو المدمج
  useEffect(() => {
    if (wasMaximizedRef.current && !isMaximized) {
      stopAllCinemaVideos();
      purgeMediaMemoryCache(containerRef.current);
      setActiveEpisodeId(null);
      setVisibleLimit(60);
    }
    wasMaximizedRef.current = isMaximized;
  }, [isMaximized]);

  useEffect(() => {
    const containerSnapshot = containerRef.current;
    return () => {
      stopAllCinemaVideos();
      if (containerSnapshot) {
        purgeMediaMemoryCache(containerSnapshot);
      }
    };
  }, []);

  const shows = useMemo(() => {
    const s = new Set<string>();
    episodes.forEach((ep) => {
      if (ep.showName) s.add(ep.showName);
    });
    return Array.from(s);
  }, [episodes]);

  useEffect(() => {
    if (selectedShow !== 'ALL' && !shows.includes(selectedShow)) {
      setSelectedShow('ALL');
    }
  }, [selectedShow, shows]);

  const handleRescanClick = async () => {
    if (!onRescanWatched || isRescanning) return;
    setIsRescanning(true);
    try {
      await onRescanWatched();
    } finally {
      setIsRescanning(false);
    }
  };

  const filteredEpisodes = useMemo(() => {
    const q = episodeSearch.trim().toLowerCase();
    const list = episodes.filter((ep) => {
      if (selectedShow !== 'ALL' && ep.showName !== selectedShow) return false;
      if (q) {
        const code = `s${String(ep.seasonNumber).padStart(2, '0')}e${String(ep.episodeNumber).padStart(2, '0')}`;
        return (
          (ep.title || '').toLowerCase().includes(q) ||
          (ep.showName || '').toLowerCase().includes(q) ||
          code.includes(q)
        );
      }
      return true;
    });
    return [...list].sort((a, b) => compareEpisodesByName(a, b, sortAsc));
  }, [episodes, selectedShow, episodeSearch, sortAsc]);

  // الحلقة المقترحة لمتابعة المشاهدة (أول حلقة غير مشاهدة أو آخر حلقة فيها وقت استئناف)
  const continueWatchingEpisode = useMemo(() => {
    const withResume = filteredEpisodes.find((ep) => !ep.watched && (ep.resumeTime || 0) > 15);
    if (withResume) return withResume;
    return filteredEpisodes.find((ep) => !ep.watched) || filteredEpisodes[0] || null;
  }, [filteredEpisodes]);

  const visibleEpisodes = useMemo(
    () => filteredEpisodes.slice(0, visibleLimit),
    [filteredEpisodes, visibleLimit]
  );

  const activeEpisode = episodes.find((e) => e.id === activeEpisodeId) || null;

  const handleScanFolder = async () => {
    if (isPyWebview() && window.pywebview?.api.scan_tv_folder) {
      const res = await window.pywebview.api.scan_tv_folder();
      if (res?.folderName && onRescanWatched) {
        await onRescanWatched();
        return;
      }
      if (res?.episodes?.length) {
        const existingPaths = new Set(episodes.map((e) => e.originalPath).filter(Boolean));
        const fresh = res.episodes.filter((e) => !e.originalPath || !existingPaths.has(e.originalPath));
        if (fresh.length > 0) onChangeEpisodes([...fresh, ...episodes]);
      }
      return;
    }
    const files = await pickFilesFromBrowser(BROWSER_VIDEO_ACCEPT, true, true);
    if (files.length > 0) {
      const added = convertFilesToTvEpisodes(files);
      onChangeEpisodes([...added, ...episodes]);
    }
  };

  const handlePickEpisodes = async () => {
    if (isPyWebview() && window.pywebview?.api.pick_tv_files) {
      const added = await window.pywebview.api.pick_tv_files();
      if (added?.length) {
        onChangeEpisodes([...added, ...episodes]);
      }
      return;
    }
    const files = await pickFilesFromBrowser(BROWSER_VIDEO_ACCEPT, true, false);
    if (files.length > 0) {
      const added = convertFilesToTvEpisodes(files);
      onChangeEpisodes([...added, ...episodes]);
    }
  };

  const handlePlayEpisode = (ep: TvEpisode) => {
    inlineLatestSecRef.current = ep.resumeTime || 0;
    if (onOpenFullscreenPlayer) {
      onOpenFullscreenPlayer(
        `${ep.showName} — S${String(ep.seasonNumber).padStart(2, '0')}E${String(ep.episodeNumber).padStart(2, '0')}: ${ep.title}`,
        ep.objectUrl,
        ep.fileName,
        ep.originalPath,
        ep.id,
        ep.resumeTime || 0
      );
    } else {
      setActiveEpisodeId(ep.id);
    }
  };

  const toggleWatched = (id: string) => {
    onChangeEpisodes(
      episodes.map((ep) => (ep.id === id ? { ...ep, watched: !ep.watched } : ep))
    );
  };

  const handleClearWatched = () => {
    const unwatched = episodes.filter((e) => !e.watched);
    if (unwatched.length !== episodes.length) {
      onChangeEpisodes(unwatched);
    }
  };

  const watchedCount = useMemo(() => episodes.filter((e) => e.watched).length, [episodes]);

  return (
    <div
      ref={containerRef}
      className={`flex flex-col h-full text-zinc-100 select-none relative ${
        isMaximized ? 'bg-[#090a0d]' : ''
      }`}
    >
      {/* Pure Minimal Top Bar (ZERO extra buttons beside WindowExitButton when maximized) */}
      <header
        data-testid="series-top-bar"
        className={`flex items-center justify-between gap-2 shrink-0 z-30 ${
          isMaximized
            ? 'h-12 px-5 border-b border-white/[0.07] bg-[#0c0d11]/95 backdrop-blur-2xl'
            : 'px-3 py-2 border-b border-white/[0.08] bg-white/[0.02]'
        }`}
      >
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h1
            className={`font-bold text-white tracking-tight whitespace-nowrap truncate ${
              isMaximized ? 'text-[14.5px]' : 'text-xs'
            }`}
          >
            المسلسلات
          </h1>
          <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
            {filteredEpisodes.length === episodes.length
              ? `${episodes.length}`
              : `${filteredEpisodes.length} / ${episodes.length}`}
            {isMaximized && episodes.length > 0 ? ` · ${watchedCount} مكتملة` : ''}
          </span>
        </div>

        {onToggleMaximize &&
          (isMaximized ? (
            <WindowExitButton onExit={onToggleMaximize} />
          ) : (
            <button
              type="button"
              onClick={onToggleMaximize}
              aria-label="تكبير نافذة المسلسلات"
              className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.08] text-zinc-200 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          ))}
      </header>

      {/* Workspace Toolbar: Show Filters, Search, Sort & Add/Sync Menu */}
      <div
        data-testid="series-workspace-toolbar"
        className="shrink-0 px-4 py-2.5 border-b border-white/[0.07] bg-[#0b0c10] flex flex-wrap items-center justify-between gap-2.5 z-20"
      >
        {/* Show Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedShow('ALL')}
            className={`h-8 px-3 rounded-lg text-[11.5px] font-semibold transition-colors tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
              selectedShow === 'ALL'
                ? 'bg-white text-zinc-950'
                : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white border border-white/[0.06]'
            }`}
          >
            الكل ({episodes.length})
          </button>
          {shows.map((show) => (
            <button
              key={show}
              type="button"
              onClick={() => setSelectedShow(show)}
              className={`h-8 px-3 rounded-lg text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedShow === show
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white border border-white/[0.06]'
              }`}
            >
              {show}
            </button>
          ))}
        </div>

        {/* Search + Sort + Add/Sync Menu */}
        <div className="flex items-center gap-2 shrink-0">
          {episodes.length > 0 && (
            <>
              <div className="relative w-40 sm:w-52">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={episodeSearch}
                  onChange={(e) => setEpisodeSearch(e.target.value)}
                  placeholder="بحث حلقة أو مسلسل..."
                  aria-label="بحث في الحلقات"
                  className="w-full h-8 bg-[#111216] border border-white/[0.08] rounded-lg pr-8 pl-2.5 text-[11.5px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
                />
              </div>
              <button
                type="button"
                onClick={() => setSortAsc(!sortAsc)}
                aria-label="تبديل ترتيب الحلقات حسب الاسم"
                className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.07] text-zinc-300 hover:text-white text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{sortAsc ? 'تصاعدي' : 'تنازلي'}</span>
              </button>
            </>
          )}

          <div className="relative" ref={addMenuRef}>
            <button
              type="button"
              onClick={() => setAddMenuOpen((v) => !v)}
              aria-label="إضافة أو مزامنة المسلسلات"
              aria-expanded={addMenuOpen}
              className={`h-8 px-3 rounded-lg text-[11.5px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                addMenuOpen
                  ? 'bg-white text-zinc-950'
                  : 'bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.09] text-zinc-100'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة</span>
            </button>
            {addMenuOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-52 rounded-xl bg-[#111216] border border-white/[0.12] shadow-2xl p-1.5 z-50 text-xs space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setAddMenuOpen(false);
                    handleScanFolder();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-zinc-100 font-medium text-right cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                  <span>ربط مجلد المسلسلات</span>
                </button>
                {onRescanWatched && (
                  <button
                    type="button"
                    disabled={isRescanning}
                    onClick={() => {
                      setAddMenuOpen(false);
                      void handleRescanClick();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] disabled:opacity-50 text-zinc-200 font-medium text-right cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 shrink-0 text-zinc-400 ${
                        isRescanning ? 'animate-spin' : ''
                      }`}
                    />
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
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-zinc-200 font-medium text-right cursor-pointer"
                  >
                    <FolderCog className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                    <span>إدارة المجلدات</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAddMenuOpen(false);
                    handlePickEpisodes();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-zinc-200 text-right cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                  <span>إضافة حلقات منفردة</span>
                </button>
                {episodes.some((e) => e.watched) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddMenuOpen(false);
                      handleClearWatched();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-rose-500/15 text-rose-300 text-right border-t border-white/[0.07] mt-1 pt-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>حذف الحلقات المشاهَدة</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Inline Built-in Cinema Video Player when an episode is playing inline */}
      {activeEpisode && (
        <div className="bg-black border-b border-white/[0.08] h-64 md:h-80 relative overflow-hidden shrink-0">
          <Suspense fallback={null}>
          <NexusCinemaPlayer
            key={activeEpisode.id}
            title={`${activeEpisode.showName} — S${String(activeEpisode.seasonNumber).padStart(2, '0')}E${String(activeEpisode.episodeNumber).padStart(2, '0')}: ${activeEpisode.title}`}
            url={activeEpisode.objectUrl}
            originalPath={activeEpisode.originalPath}
            subtitleLabel={activeEpisode.fileSize}
            compactMode={!isMaximized}
            initialTime={activeEpisode.resumeTime || 0}
            snapshotDir={videoSnapshotDir}
            onSnapshotSaved={(msg) => onShowToast?.(msg, 2800)}
            onTimeUpdate={(sec: number, dur: number) => {
              const floored = Math.floor(sec);
              inlineLatestSecRef.current = floored;
              if (floored < 2) return;
              const finished = dur > 60 && sec / dur >= 0.92;
              const durationRounded = dur > 0 ? Math.round(dur) : undefined;
              onChangeEpisodes(
                episodes.map((ep) =>
                  ep.id === activeEpisode.id
                    ? {
                        ...ep,
                        resumeTime: floored,
                        durationSec: durationRounded ?? ep.durationSec,
                        watched: finished ? true : ep.watched,
                      }
                    : ep
                )
              );
            }}
            onClose={() => {
              stopAllCinemaVideos();
              purgeMediaMemoryCache(containerRef.current);
              setActiveEpisodeId(null);
            }}
            onExpandToFullscreenModal={
              onOpenFullscreenPlayer
                ? () => {
                    const epSnapshot = activeEpisode;
                    const resumePos = Math.max(
                      epSnapshot.resumeTime || 0,
                      inlineLatestSecRef.current || 0
                    );
                    stopAllCinemaVideos();
                    purgeMediaMemoryCache(containerRef.current);
                    setActiveEpisodeId(null);
                    onOpenFullscreenPlayer(
                      `${epSnapshot.showName} — S${String(epSnapshot.seasonNumber).padStart(2, '0')}E${String(epSnapshot.episodeNumber).padStart(2, '0')}: ${epSnapshot.title}`,
                      epSnapshot.objectUrl,
                      epSnapshot.fileName,
                      epSnapshot.originalPath,
                      epSnapshot.id,
                      resumePos
                    );
                  }
                : undefined
            }
            hasPrevEpisode={filteredEpisodes.findIndex((e) => e.id === activeEpisode.id) > 0}
            hasNextEpisode={
              filteredEpisodes.findIndex((e) => e.id === activeEpisode.id) <
              filteredEpisodes.length - 1
            }
            onPrevEpisode={() => {
              const idx = filteredEpisodes.findIndex((e) => e.id === activeEpisode.id);
              if (idx > 0) setActiveEpisodeId(filteredEpisodes[idx - 1].id);
            }}
            onNextEpisode={() => {
              const idx = filteredEpisodes.findIndex((e) => e.id === activeEpisode.id);
              if (idx < filteredEpisodes.length - 1) setActiveEpisodeId(filteredEpisodes[idx + 1].id);
            }}
          />
          </Suspense>
        </div>
      )}

      {/* Episode List */}
      <div
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.scrollHeight - el.scrollTop - el.clientHeight < 160 && visibleLimit < filteredEpisodes.length) {
            setVisibleLimit((prev) => Math.min(filteredEpisodes.length, prev + 40));
          }
        }}
        className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 flex flex-col"
      >
        {filteredEpisodes.length === 0 ? (
          <div className="max-w-lg mx-auto w-full my-auto border border-white/[0.07] bg-[#111216] rounded-2xl px-8 py-12 flex flex-col items-center justify-center text-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-white/[0.06] border border-white/[0.09] flex items-center justify-center text-zinc-300">
              <Film className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-white">
                {episodes.length === 0 ? 'لا توجد مسلسلات مضافة بعد' : 'لا توجد حلقات مطابقة للبحث'}
              </h2>
              <p className="text-xs text-zinc-400">
                {episodes.length === 0
                  ? 'اربط مجلد المسلسلات المحلي ليتم فرز الحلقات ومتابعة المشاهدة تلقائياً.'
                  : 'جرّب تغيير كلمة البحث أو اختيار مسلسل آخر.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleScanFolder}
                className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                <span>ربط مجلد المسلسلات</span>
              </button>
              <button
                type="button"
                onClick={handlePickEpisodes}
                className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>إضافة حلقات</span>
              </button>
              {onOpenFolderManager && (
                <button
                  type="button"
                  onClick={onOpenFolderManager}
                  className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.07] text-zinc-300 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FolderCog className="w-3.5 h-3.5 shrink-0" />
                  <span>إدارة المجلدات</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="max-w-5xl w-full mx-auto space-y-3">
            {/* Monochrome Continue Watching Hero Banner */}
            {continueWatchingEpisode && !activeEpisode && (
              <div className="p-4 rounded-2xl bg-[#111216] border border-white/[0.09] flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-medium">
                    <span>متابعة المشاهدة</span>
                    <span className="text-zinc-600">·</span>
                    <span className="text-zinc-300 truncate">{continueWatchingEpisode.showName}</span>
                    {(continueWatchingEpisode.resumeTime || 0) >= 5 && !continueWatchingEpisode.watched && (
                      <>
                        <span className="text-zinc-600">·</span>
                        <span className="font-mono tabular-nums text-zinc-300">
                          {formatAudioTimecode(continueWatchingEpisode.resumeTime || 0)}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-sm font-bold text-white truncate" dir="ltr">
                    S{String(continueWatchingEpisode.seasonNumber).padStart(2, '0')}E
                    {String(continueWatchingEpisode.episodeNumber).padStart(2, '0')} —{' '}
                    {continueWatchingEpisode.title}
                  </div>
                  {continueWatchingEpisode.durationSec && continueWatchingEpisode.resumeTime ? (
                    <div className="w-full max-w-sm h-1 bg-white/[0.08] rounded-full overflow-hidden mt-2">
                      <div
                        className="h-full bg-white rounded-full"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              3,
                              Math.round(
                                (continueWatchingEpisode.resumeTime / continueWatchingEpisode.durationSec) * 100
                              )
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => handlePlayEpisode(continueWatchingEpisode)}
                  className="flex items-center gap-2 h-9 px-4 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold shrink-0 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{(continueWatchingEpisode.resumeTime || 0) >= 5 ? 'استئناف الآن' : 'تشغيل الآن'}</span>
                </button>
              </div>
            )}

            {/* Clean Episode Rows */}
            <div className="space-y-1.5">
              {visibleEpisodes.map((ep) => {
                const code = `S${String(ep.seasonNumber).padStart(2, '0')}E${String(ep.episodeNumber).padStart(2, '0')}`;
                const ext = getLowerExtension(ep.fileName || ep.originalPath || ep.objectUrl).replace('.', '');
                const hasResume = (ep.resumeTime || 0) >= 5 && !ep.watched;
                return (
                  <div
                    key={ep.id}
                    className="group flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#111216] hover:bg-[#16181e] border border-white/[0.06] hover:border-white/[0.14] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleWatched(ep.id)}
                        aria-label={`تحديد ${code} كمشاهد`}
                        className="text-zinc-500 hover:text-white shrink-0 transition-colors cursor-pointer"
                      >
                        {ep.watched ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>

                      <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.08] text-zinc-200 font-mono text-[10.5px] font-semibold tabular-nums shrink-0">
                        {code}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[13px] font-semibold truncate ${
                            ep.watched ? 'line-through text-zinc-500' : 'text-zinc-100'
                          }`}
                          dir="ltr"
                        >
                          {ep.title}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                          <span className="truncate">{ep.showName}</span>
                          {ep.fileSize && (
                            <>
                              <span>·</span>
                              <span className="font-mono">{ep.fileSize}</span>
                            </>
                          )}
                          {ext && (
                            <>
                              <span>·</span>
                              <span className="font-mono uppercase">{ext}</span>
                            </>
                          )}
                          {hasResume && (
                            <>
                              <span>·</span>
                              <span className="text-zinc-300 font-mono">
                                توقف عند {formatAudioTimecode(ep.resumeTime || 0)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePlayEpisode(ep)}
                      className="flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-white/[0.07] hover:bg-white text-zinc-100 hover:text-zinc-950 border border-white/[0.08] text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{hasResume ? 'متابعة' : 'تشغيل'}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {visibleLimit < filteredEpisodes.length && (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => Math.min(filteredEpisodes.length, prev + 40))}
                className="w-full py-2.5 rounded-xl bg-[#111216] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                عرض المزيد ({filteredEpisodes.length - visibleLimit} حلقة متبقية)
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

SeriesWindow.displayName = 'SeriesWindow';
