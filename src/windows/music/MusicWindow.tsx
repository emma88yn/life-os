import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CloudRain,
  Coffee,
  Disc3,
  Film,
  FolderOpen,
  FolderPlus,
  GripVertical,
  Headphones,
  Heart,
  ListMusic,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import type {
  AudioSortMode,
  AudioTrackItem,
} from '../../types/nexus.ts';
import type { AmbientPresetId } from '../planner/FocusZenModal.tsx';
import type {
  AcousticAudioEngineApi,
  AcousticPlayableItem,
} from '../../utils/useAcousticAudioEngine.ts';
import {
  buildAlbumVideoThumbUrl,
  buildAudioCoverUrl,
  formatAudioTimecode,
  isAudioTrackVideoItem,
  reorderAudioTrackCustomOrder,
  sortAudioTracksByMode,
} from '../../utils/nexusLogic.ts';
import {
  BROWSER_AUDIO_ACCEPT,
  convertFilesToAudioTracks,
  isPyWebview,
  pickFilesFromBrowser,
} from '../../utils/nativeBridge.ts';
import { WindowExitButton } from '../../shared/WindowExitButton.tsx';

type MusicLibraryTab = 'all' | 'music' | 'videos' | 'favorites' | 'ambient';

interface MusicWindowProps {
  audioTracks: AudioTrackItem[];
  audioEngine: AcousticAudioEngineApi;
  ambientPreset: AmbientPresetId;
  ambientVolume: number;
  sortMode: AudioSortMode;
  customOrder: string[];
  onChangeSortMode: (mode: AudioSortMode) => void;
  onChangeCustomOrder: (order: string[]) => void;
  onSelectAmbientPreset: (preset: AmbientPresetId) => void;
  onChangeAmbientVolume: (vol: number) => void;
  onChangeAudioTracks: (tracks: AudioTrackItem[]) => void;
  onRescanWatched: () => Promise<unknown>;
  onOpenFolderManager: () => void;
  onBackHome: () => void;
  onShowToast?: (msg: string) => void;
}

const AMBIENT_CARDS: {
  id: AmbientPresetId;
  title: string;
  subtitle: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'rain', title: 'مطر هادئ', subtitle: 'إيقاع مطر ناعم للتركيز والقراءة', Icon: CloudRain },
  { id: 'cafe', title: 'مقهى دافئ', subtitle: 'همهمة خافتة دافئة للعمل العميق', Icon: Coffee },
  { id: 'waves', title: 'أمواج البحر', subtitle: 'ترددات موجية هادئة للاسترخاء', Icon: Waves },
  { id: 'deep', title: 'ترددات تركيز', subtitle: 'نغمات رنين منخفضة للتأمل', Icon: Headphones },
];

const SORT_OPTIONS: { id: AudioSortMode; label: string }[] = [
  { id: 'newest', label: 'الأحدث' },
  { id: 'oldest', label: 'الأقدم' },
  { id: 'custom', label: 'ترتيبي الخاص' },
];

const TrackArtwork: React.FC<{
  coverUrl?: string;
  kind: 'music' | 'video';
  size: 'lg' | 'sm';
  isPlaying?: boolean;
}> = React.memo(({ coverUrl, kind, size, isPlaying }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [coverUrl]);

  const showImg = Boolean(coverUrl && !failed);
  const dimClass = size === 'lg' ? 'w-56 h-56 sm:w-60 sm:h-60 rounded-3xl' : 'w-11 h-11 rounded-xl';
  const fallbackGrad =
    kind === 'video'
      ? 'bg-gradient-to-br from-zinc-800 via-zinc-900 to-[#090a0d] text-zinc-400'
      : 'bg-gradient-to-br from-zinc-800/90 via-zinc-900 to-[#090a0d] text-zinc-400';

  return (
    <div
      className={`relative overflow-hidden shrink-0 border border-white/[0.09] flex items-center justify-center ${dimClass} ${
        showImg ? 'bg-[#111216]' : fallbackGrad
      } ${size === 'lg' ? 'shadow-[0_24px_64px_rgba(0,0,0,0.65)]' : ''}`}
    >
      {showImg ? (
        <img
          src={coverUrl}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover block"
        />
      ) : kind === 'video' ? (
        <Film className={size === 'lg' ? 'w-14 h-14 opacity-60' : 'w-4 h-4 opacity-75'} />
      ) : (
        <Music className={size === 'lg' ? 'w-14 h-14 opacity-60' : 'w-4 h-4 opacity-75'} />
      )}
      {size === 'sm' && isPlaying && (
        <span className="absolute inset-0 bg-black/55 flex items-center justify-center">
          <span className="flex items-end gap-0.5 h-3.5">
            <span className="w-0.5 h-3 bg-white rounded-full animate-pulse" />
            <span className="w-0.5 h-2 bg-white rounded-full animate-pulse [animation-delay:120ms]" />
            <span className="w-0.5 h-3.5 bg-white rounded-full animate-pulse [animation-delay:240ms]" />
          </span>
        </span>
      )}
    </div>
  );
});

TrackArtwork.displayName = 'TrackArtwork';

export const MusicWindow: React.FC<MusicWindowProps> = ({
  audioTracks,
  audioEngine,
  ambientPreset,
  ambientVolume,
  sortMode,
  customOrder,
  onChangeSortMode,
  onChangeCustomOrder,
  onSelectAmbientPreset,
  onChangeAmbientVolume,
  onChangeAudioTracks,
  onRescanWatched,
  onOpenFolderManager,
  onBackHome,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<MusicLibraryTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('ALL');
  const [queueOpen, setQueueOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [draggingTrackId, setDraggingTrackId] = useState<string | null>(null);
  const [backdropFailed, setBackdropFailed] = useState(false);

  const sortedAudioTracks = useMemo(
    () => sortAudioTracksByMode(audioTracks, sortMode, customOrder),
    [audioTracks, sortMode, customOrder]
  );

  // Strict Music-folder isolation: ONLY items from the user's chosen Music folder(s) / explicit Music imports
  const playableLibraryItems: AcousticPlayableItem[] = useMemo(
    () =>
      sortedAudioTracks.map((t) => {
        const isVideoInMusicFolder = isAudioTrackVideoItem(t);
        return {
          id: t.id,
          kind: isVideoInMusicFolder ? 'video' : 'music',
          title: t.title,
          artist: t.artist || t.folder || 'مجلد الموسيقى',
          subtitle: t.folder,
          url: t.objectUrl,
          originalPath: t.originalPath,
          coverUrl:
            t.coverUrl ||
            (isVideoInMusicFolder
              ? buildAlbumVideoThumbUrl(t.objectUrl, t.originalPath, 420)
              : buildAudioCoverUrl(t.objectUrl, t.originalPath)),
          format: t.format,
          durationSec: t.durationSec,
          favorite: t.favorite,
        };
      }),
    [sortedAudioTracks]
  );

  const musicOnlyItems = useMemo(
    () => playableLibraryItems.filter((it) => it.kind !== 'video'),
    [playableLibraryItems]
  );

  const musicFolderVideoItems = useMemo(
    () => playableLibraryItems.filter((it) => it.kind === 'video'),
    [playableLibraryItems]
  );

  useEffect(() => {
    if (musicFolderVideoItems.length === 0 && (activeTab === 'videos' || activeTab === 'music')) {
      setActiveTab('all');
    }
  }, [musicFolderVideoItems.length, activeTab]);

  const musicFoldersList = useMemo(() => {
    const set = new Set<string>();
    for (const t of audioTracks) {
      if (t.folder) set.add(t.folder);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [audioTracks]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let base: AcousticPlayableItem[] = [];
    if (activeTab === 'all') {
      base = playableLibraryItems.filter(
        (it) => selectedFolder === 'ALL' || it.subtitle === selectedFolder
      );
    } else if (activeTab === 'music') {
      base = musicOnlyItems.filter(
        (it) => selectedFolder === 'ALL' || it.subtitle === selectedFolder
      );
    } else if (activeTab === 'videos') {
      base = musicFolderVideoItems.filter(
        (it) => selectedFolder === 'ALL' || it.subtitle === selectedFolder
      );
    } else if (activeTab === 'favorites') {
      base = playableLibraryItems.filter((it) => it.favorite);
    }

    if (!q) return base;
    return base.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        it.artist.toLowerCase().includes(q) ||
        (it.subtitle || '').toLowerCase().includes(q)
    );
  }, [activeTab, searchQuery, selectedFolder, playableLibraryItems, musicOnlyItems, musicFolderVideoItems]);

  const handlePickLocalFolderBrowser = async () => {
    if (isPyWebview()) {
      onOpenFolderManager();
      return;
    }
    const files = await pickFilesFromBrowser(BROWSER_AUDIO_ACCEPT, true, true);
    if (!files.length) return;
    const added = convertFilesToAudioTracks(files);
    if (!added.length) {
      onShowToast?.('لم يتم العثور على ملفات صوتية مدعومة داخل المجلد المختار');
      return;
    }
    const existingKeys = new Set(
      audioTracks.map((t) => (t.originalPath || t.fileName).toLowerCase())
    );
    const uniqueNew = added.filter(
      (t) => !existingKeys.has((t.originalPath || t.fileName).toLowerCase())
    );
    onChangeAudioTracks([...uniqueNew, ...audioTracks]);
    onShowToast?.(`تمت إضافة ${uniqueNew.length} مقطع صوتي إلى مكتبة الموسيقى`);
  };

  const handlePickAudioFiles = async () => {
    const files = await pickFilesFromBrowser(BROWSER_AUDIO_ACCEPT, true, false);
    if (!files.length) return;
    const added = convertFilesToAudioTracks(files, 'ملفات مضافة');
    if (!added.length) {
      onShowToast?.('لم يتم اختيار ملفات صوتية صالحة');
      return;
    }
    onChangeAudioTracks([...added, ...audioTracks]);
    onShowToast?.(`تمت إضافة ${added.length} ملف صوتي`);
  };

  const handleSyncFolderNow = async () => {
    setIsSyncing(true);
    try {
      await onRescanWatched();
    } finally {
      setIsSyncing(false);
    }
  };

  const handleToggleFavorite = (trackId: string) => {
    onChangeAudioTracks(
      audioTracks.map((t) => (t.id === trackId ? { ...t, favorite: !t.favorite } : t))
    );
  };

  const handleMoveCustomOrder = (fromId: string, toId: string) => {
    if (!fromId || !toId || fromId === toId) return;
    const orderedIds = filteredItems.map((it) => it.id);
    const mergedOrder = Array.from(new Set([...orderedIds, ...customOrder]));
    const fromIdx = mergedOrder.indexOf(fromId);
    const toIdx = mergedOrder.indexOf(toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const nextOrder = reorderAudioTrackCustomOrder(mergedOrder, fromIdx, toIdx);
    if (sortMode !== 'custom') {
      onChangeSortMode('custom');
    }
    onChangeCustomOrder(nextOrder);
  };

  const activeItem = audioEngine.currentItem;
  const activeTrackFavorite = useMemo(() => {
    if (!activeItem) return false;
    return Boolean(audioTracks.find((t) => t.id === activeItem.id)?.favorite);
  }, [activeItem, audioTracks]);

  const activeCoverUrl = useMemo(() => {
    if (!activeItem) return '';
    if (activeItem.coverUrl) return activeItem.coverUrl;
    return activeItem.kind === 'video'
      ? buildAlbumVideoThumbUrl(activeItem.url, activeItem.originalPath, 480)
      : buildAudioCoverUrl(activeItem.url, activeItem.originalPath);
  }, [activeItem]);

  useEffect(() => {
    setBackdropFailed(false);
  }, [activeCoverUrl]);

  const canReorderItems =
    sortMode === 'custom' && activeTab !== 'ambient' && !searchQuery.trim();

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#090a0d] text-zinc-100 select-none">
      {/* Pure Minimal Top Bar (ZERO extra buttons beside WindowExitButton) */}
      <header
        data-testid="music-top-bar"
        className="h-12 px-5 border-b border-white/[0.07] bg-[#0c0d11]/95 backdrop-blur-2xl flex items-center justify-between shrink-0 z-30"
      >
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h1 className="text-[14.5px] font-bold text-white tracking-tight whitespace-nowrap">
            الموسيقى
          </h1>
          <span
            data-testid="music-header-count"
            className="text-[11px] font-mono tabular-nums text-zinc-400 truncate"
          >
            {musicOnlyItems.length} مقطع صوتي
            {musicFolderVideoItems.length > 0
              ? ` · ${musicFolderVideoItems.length} فيديو`
              : ''}
          </span>
        </div>

        <WindowExitButton onExit={onBackHome} />
      </header>

      {/* Main Split View: Now-Playing Studio Stage + Clean Library */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* NOW-PLAYING PANEL (5 cols on desktop) */}
        <section
          aria-label="مشغل الموسيقى"
          data-testid="phone-music-player"
          className="lg:col-span-5 relative border-b lg:border-b-0 lg:border-l border-white/[0.07] bg-[#090a0d] p-6 flex flex-col items-center justify-center overflow-y-auto"
        >
          {activeCoverUrl && !backdropFailed && (
            <img
              src={activeCoverUrl}
              alt=""
              aria-hidden="true"
              onError={() => setBackdropFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-15 blur-3xl scale-125 pointer-events-none select-none saturate-50"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#090a0d]/40 via-[#090a0d]/60 to-[#090a0d]/90 pointer-events-none"
          />

          <div className="relative z-10 w-full max-w-[340px] flex flex-col items-center gap-6">
            <TrackArtwork
              coverUrl={activeCoverUrl}
              kind={activeItem?.kind || 'music'}
              size="lg"
              isPlaying={audioEngine.isPlaying}
            />

            <div className="w-full flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 text-right">
                <h2 className="text-[17px] font-bold text-white truncate leading-snug">
                  {activeItem ? activeItem.title : 'اختر مقطعاً للاستماع'}
                </h2>
                <p className="text-xs text-zinc-400 truncate mt-1">
                  {activeItem
                    ? activeItem.subtitle && activeItem.subtitle !== activeItem.artist
                      ? `${activeItem.artist} · ${activeItem.subtitle}`
                      : activeItem.artist
                    : 'اربط مجلد الموسيقى أو اختر مقطعاً من القائمة'}
                </p>
              </div>
              {activeItem?.kind === 'music' && (
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(activeItem.id)}
                  aria-label={activeTrackFavorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    activeTrackFavorite
                      ? 'bg-white text-zinc-950'
                      : 'bg-white/[0.06] text-zinc-400 hover:text-white hover:bg-white/[0.12]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${activeTrackFavorite ? 'fill-current' : ''}`} />
                </button>
              )}
            </div>

            {audioEngine.errorMessage && (
              <div className="w-full text-center text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2.5 space-y-2">
                <p>{audioEngine.errorMessage}</p>
                {audioEngine.isExpiredLinkError && (
                  <button
                    type="button"
                    onClick={onOpenFolderManager}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-zinc-950 text-[11px] font-bold hover:bg-zinc-200 transition-colors cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>ربط مجلد الموسيقى الآن</span>
                  </button>
                )}
              </div>
            )}

            {/* Clean Scrub Timeline */}
            <div className="w-full space-y-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(1, audioEngine.duration || 1)}
                step={0.5}
                value={Math.min(audioEngine.currentTime, audioEngine.duration || 1)}
                onChange={(e) => audioEngine.seekTo(Number(e.target.value))}
                disabled={!activeItem}
                aria-label="شريط تقدم الصوت"
                className="w-full accent-white cursor-pointer disabled:opacity-35"
              />
              <div
                dir="ltr"
                className="flex items-center justify-between text-[11px] font-mono text-zinc-500 tabular-nums"
              >
                <span>{formatAudioTimecode(audioEngine.currentTime)}</span>
                <span>{formatAudioTimecode(audioEngine.duration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="w-full flex items-center justify-between px-1">
              <button
                type="button"
                onClick={audioEngine.toggleShuffle}
                aria-label="تشغيل عشوائي"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  audioEngine.shuffle
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={audioEngine.playPrev}
                disabled={!activeItem}
                aria-label="المقطع السابق"
                className="w-11 h-11 rounded-full text-zinc-200 hover:bg-white/[0.08] disabled:opacity-30 flex items-center justify-center transition-colors cursor-pointer"
              >
                <SkipForward className="w-5 h-5 fill-current" />
              </button>

              <button
                type="button"
                onClick={audioEngine.togglePlay}
                disabled={!activeItem}
                aria-label={audioEngine.isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                className="w-15 h-15 rounded-full bg-white hover:bg-zinc-200 disabled:opacity-30 text-zinc-950 flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
              >
                {audioEngine.isPlaying ? (
                  <Pause className="w-6 h-6 fill-current" />
                ) : (
                  <Play className="w-6 h-6 fill-current translate-x-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={audioEngine.playNext}
                disabled={!activeItem}
                aria-label="المقطع التالي"
                className="w-11 h-11 rounded-full text-zinc-200 hover:bg-white/[0.08] disabled:opacity-30 flex items-center justify-center transition-colors cursor-pointer"
              >
                <SkipBack className="w-5 h-5 fill-current" />
              </button>

              <button
                type="button"
                onClick={audioEngine.cycleRepeatMode}
                aria-label="تبديل التكرار"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  audioEngine.repeatMode !== 'off'
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                {audioEngine.repeatMode === 'one' ? (
                  <Repeat1 className="w-4 h-4" />
                ) : (
                  <Repeat className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Compact Volume Slider */}
            <div className="w-full flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={audioEngine.toggleMute}
                aria-label={audioEngine.muted ? 'إلغاء الكتم' : 'كتم الصوت'}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
              >
                {audioEngine.muted || audioEngine.volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={audioEngine.muted ? 0 : audioEngine.volume}
                onChange={(e) => audioEngine.setVolume(Number(e.target.value))}
                aria-label="مستوى الصوت"
                className="flex-1 accent-zinc-200 cursor-pointer"
              />
              <span dir="ltr" className="text-[11px] font-mono text-zinc-500 tabular-nums w-8 text-left">
                {Math.round((audioEngine.muted ? 0 : audioEngine.volume) * 100)}%
              </span>
            </div>
          </div>
        </section>

        {/* TRACK LIBRARY & SORTING PANEL (7 cols on desktop) */}
        <section
          aria-label="قائمة الصوتيات"
          className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden bg-[#0b0c10]"
        >
          {/* Workspace Controls: Search, Queue, Sync, Tabs, Sort */}
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.07] bg-[#0b0c10] space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث في مكتبة الموسيقى..."
                  aria-label="بحث في الصوتيات"
                  className="w-full h-8 pr-9 pl-3 rounded-lg bg-[#111216] border border-white/[0.08] focus:border-white/25 text-xs text-white placeholder:text-zinc-500 outline-none transition-colors"
                />
              </div>

              <button
                type="button"
                onClick={() => setQueueOpen((v) => !v)}
                aria-label="قائمة الانتظار"
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  queueOpen
                    ? 'bg-white text-zinc-950'
                    : 'bg-white/[0.05] hover:bg-white/[0.11] text-zinc-200 border border-white/[0.07]'
                }`}
              >
                <ListMusic className="w-3.5 h-3.5" />
                <span>التالي</span>
                <span className="font-mono tabular-nums text-[10.5px] opacity-75">
                  ({audioEngine.queue.length})
                </span>
              </button>

              <button
                type="button"
                onClick={handleSyncFolderNow}
                disabled={isSyncing}
                aria-label="مزامنة مجلد الموسيقى"
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.07] text-zinc-300 hover:text-white text-[11.5px] font-medium disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">مزامنة</span>
              </button>

              <button
                type="button"
                onClick={onOpenFolderManager}
                aria-label="إدارة مجلد الموسيقى"
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.07] text-zinc-300 hover:text-white text-[11.5px] font-medium transition-colors cursor-pointer shrink-0"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">المجلدات</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(musicFolderVideoItems.length > 0
                  ? ([
                      { id: 'all', label: `الكل (${playableLibraryItems.length})` },
                      { id: 'music', label: `الموسيقى (${musicOnlyItems.length})` },
                      {
                        id: 'videos',
                        label: `فيديوهات المجلد (${musicFolderVideoItems.length})`,
                      },
                      {
                        id: 'favorites',
                        label: `المفضلة (${audioTracks.filter((t) => t.favorite).length})`,
                      },
                      { id: 'ambient', label: 'أصوات هادئة' },
                    ] as const)
                  : ([
                      { id: 'all', label: `الكل (${playableLibraryItems.length})` },
                      {
                        id: 'favorites',
                        label: `المفضلة (${audioTracks.filter((t) => t.favorite).length})`,
                      },
                      { id: 'ambient', label: 'أصوات هادئة' },
                    ] as const)
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`h-7 px-2.5 rounded-lg text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'bg-white text-zinc-950'
                        : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.1] hover:text-white border border-white/[0.06]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab !== 'ambient' && (
                <div className="flex items-center gap-1.5">
                  <div
                    data-testid="music-sort-bar"
                    className="inline-flex items-center rounded-lg bg-[#111216] border border-white/[0.08] p-0.5"
                  >
                    <span className="px-1.5 text-zinc-500 flex items-center">
                      <ArrowUpDown className="w-3 h-3" />
                    </span>
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onChangeSortMode(opt.id);
                          if (opt.id === 'custom' && customOrder.length === 0 && audioTracks.length > 0) {
                            onChangeCustomOrder(sortedAudioTracks.map((t) => t.id));
                          }
                        }}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          sortMode === opt.id
                            ? 'bg-white text-zinc-950'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {(activeTab === 'all' || activeTab === 'music' || activeTab === 'videos') &&
                    musicFoldersList.length > 1 && (
                      <select
                        value={selectedFolder}
                        onChange={(e) => setSelectedFolder(e.target.value)}
                        aria-label="تصفية حسب المجلد"
                        className="h-7 px-2 rounded-lg bg-[#111216] border border-white/[0.08] text-[11px] text-zinc-200 outline-none"
                      >
                        <option value="ALL">كل المجلدات</option>
                        {musicFoldersList.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    )}
                </div>
              )}
            </div>

            {canReorderItems && filteredItems.length > 1 && (
              <div className="text-[11px] text-zinc-300 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-1.5">
                اسحب المقاطع أو استخدم الأسهم لترتيب قائمتك — يُحفظ الترتيب تلقائياً.
              </div>
            )}
          </div>

          {/* Queue Drawer */}
          {queueOpen && (
            <div className="shrink-0 max-h-44 overflow-y-auto px-4 py-3 border-b border-white/[0.07] bg-[#0c0d11] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">
                  التالي في القائمة ({audioEngine.queue.length})
                </span>
                {audioEngine.queue.length > 0 && (
                  <button
                    type="button"
                    onClick={audioEngine.clearQueue}
                    className="text-[11px] text-zinc-400 hover:text-rose-300 cursor-pointer"
                  >
                    تفريغ
                  </button>
                )}
              </div>
              {audioEngine.queue.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  اضغط زر (+) بجانب أي مقطع لإضافته لقائمة الانتظار
                </p>
              ) : (
                <div className="space-y-1">
                  {audioEngine.queue.map((qItem, idx) => (
                    <div
                      key={`${qItem.id}-${idx}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.05] text-xs"
                    >
                      <span className="truncate text-zinc-200">
                        {idx + 1}. {qItem.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => audioEngine.removeFromQueue(idx)}
                        aria-label={`إزالة ${qItem.title}`}
                        className="p-1 text-zinc-500 hover:text-rose-300 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Main Track List */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            {activeTab === 'ambient' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {AMBIENT_CARDS.map(({ id, title, subtitle, Icon }) => {
                    const isActive = ambientPreset === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectAmbientPreset(id)}
                        className={`p-4 rounded-xl border text-right flex items-center gap-3.5 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-white/[0.1] border-white/30 text-white'
                            : 'bg-[#111216] hover:bg-[#16181e] border-white/[0.07] text-zinc-200'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                            isActive
                              ? 'bg-white text-zinc-950'
                              : 'bg-white/[0.06] text-zinc-300'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate">{title}</div>
                          <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                            {subtitle}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            isActive ? 'text-white' : 'text-zinc-500'
                          }`}
                        >
                          {isActive ? 'يعمل' : 'تشغيل'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {ambientPreset !== 'off' && (
                  <div className="p-3.5 rounded-xl bg-[#111216] border border-white/[0.08] flex items-center gap-3">
                    <Volume2 className="w-4 h-4 text-zinc-300 shrink-0" />
                    <span className="text-xs text-zinc-300 shrink-0">مستوى الصوت</span>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={ambientVolume}
                      onChange={(e) => onChangeAmbientVolume(Number(e.target.value))}
                      aria-label="مستوى الصوت المحيطي"
                      className="flex-1 accent-white cursor-pointer"
                    />
                    <span dir="ltr" className="text-xs font-mono text-zinc-400 tabular-nums w-10 text-left">
                      {Math.round(ambientVolume * 100)}%
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <>
                {filteredItems.length === 0 ? (
                  <div className="rounded-2xl border border-white/[0.07] bg-[#111216] p-8 text-center space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-white/[0.06] border border-white/[0.08] text-zinc-300 flex items-center justify-center mx-auto">
                      {activeTab === 'videos' ? (
                        <Film className="w-5 h-5" />
                      ) : (
                        <Disc3 className="w-5 h-5" />
                      )}
                    </div>
                    <div className="text-sm font-bold text-white">
                      {activeTab === 'videos'
                        ? 'لا توجد فيديوهات داخل مجلد الموسيقى'
                        : activeTab === 'favorites'
                        ? 'لا توجد مقاطع مفضلة بعد'
                        : 'اربط مجلد الموسيقى للبدء'}
                    </div>
                    <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
                      {activeTab === 'videos'
                        ? 'تظهر هنا فقط ملفات الفيديو الموجودة فعلياً داخل مجلد الموسيقى الذي اخترته.'
                        : 'اربط مجلد الموسيقى من جهازك لتظهر جميع المقاطع الصوتية منه مباشرة.'}
                    </p>
                    {activeTab !== 'videos' && (
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={onOpenFolderManager}
                          className="h-9 px-4 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer transition-colors"
                        >
                          ربط مجلد الموسيقى
                        </button>
                        <button
                          type="button"
                          onClick={handlePickLocalFolderBrowser}
                          className="h-9 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 text-xs font-medium cursor-pointer transition-colors"
                        >
                          فتح مجلد من الجهاز
                        </button>
                        <button
                          type="button"
                          onClick={handlePickAudioFiles}
                          className="h-9 px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.07] text-zinc-300 text-xs font-medium cursor-pointer transition-colors"
                        >
                          ملفات صوتية
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5" data-testid="music-track-list">
                    {filteredItems.map((item, idx) => {
                      const isCurrent = activeItem?.id === item.id;
                      return (
                        <div
                          key={item.id}
                          data-testid="music-track-row"
                          draggable={canReorderItems}
                          onDragStart={() => canReorderItems && setDraggingTrackId(item.id)}
                          onDragOver={(e) => {
                            if (canReorderItems) e.preventDefault();
                          }}
                          onDrop={() => {
                            if (canReorderItems && draggingTrackId) {
                              handleMoveCustomOrder(draggingTrackId, item.id);
                            }
                            setDraggingTrackId(null);
                          }}
                          onDragEnd={() => setDraggingTrackId(null)}
                          className={`group flex items-center gap-3 px-3 py-2 rounded-xl border transition-colors ${
                            isCurrent
                              ? 'bg-white/[0.09] border-white/[0.18]'
                              : 'bg-[#111216] hover:bg-[#16181e] border-white/[0.06]'
                          }`}
                        >
                          {canReorderItems && (
                            <span className="text-zinc-500 cursor-grab active:cursor-grabbing shrink-0">
                              <GripVertical className="w-4 h-4" />
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              if (isCurrent) {
                                audioEngine.togglePlay();
                              } else {
                                audioEngine.playItem(item, filteredItems);
                              }
                            }}
                            aria-label={`تشغيل ${item.title}`}
                            className="shrink-0 cursor-pointer"
                          >
                            <TrackArtwork
                              coverUrl={item.coverUrl}
                              kind={item.kind}
                              size="sm"
                              isPlaying={isCurrent && audioEngine.isPlaying}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (isCurrent) {
                                audioEngine.togglePlay();
                              } else {
                                audioEngine.playItem(item, filteredItems);
                              }
                            }}
                            className="flex-1 min-w-0 text-right cursor-pointer"
                          >
                            <div
                              className={`text-[13px] font-semibold truncate ${
                                isCurrent ? 'text-white' : 'text-zinc-100'
                              }`}
                            >
                              {item.title}
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate mt-0.5 tabular-nums">
                              {item.artist}
                              {item.subtitle && item.subtitle !== item.artist
                                ? ` · ${item.subtitle}`
                                : ''}
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            {canReorderItems && (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() =>
                                    idx > 0 &&
                                    handleMoveCustomOrder(item.id, filteredItems[idx - 1].id)
                                  }
                                  aria-label={`تحريك ${item.title} للأعلى`}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === filteredItems.length - 1}
                                  onClick={() =>
                                    idx < filteredItems.length - 1 &&
                                    handleMoveCustomOrder(item.id, filteredItems[idx + 1].id)
                                  }
                                  aria-label={`تحريك ${item.title} للأسفل`}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleFavorite(item.id)}
                              aria-label={item.favorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                item.favorite
                                  ? 'text-white'
                                  : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.08]'
                              }`}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${item.favorite ? 'fill-current' : ''}`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                audioEngine.addToQueue(item);
                                onShowToast?.(`أُضيف "${item.title}" إلى قائمة الانتظار`);
                              }}
                              aria-label={`إضافة ${item.title} لقائمة الانتظار`}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
