import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  FastForward,
  Film,
  FlipHorizontal,
  FolderOpen,
  Gauge,
  Loader2,
  Maximize2,
  Minimize2,
  MonitorUp,
  MoreVertical,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Rewind,
  RotateCcw,
  Scissors,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Subtitles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  fetchVideoSubtitleTracks,
  getBrowserFileForUrl,
  hasActiveCinemaVideoPlayback,
  isPyWebview,
  notifyServerStopMediaStreams,
  pickExternalSubtitleTrack,
  registerCinemaVideoElement,
  saveVideoSnapshotToDisk,
  setAuthorizedCinemaVideo,
  stopAllCinemaVideos,
  stopCompetingVideoElements,
  unregisterCinemaVideoElement,
  type SubtitleTrackInfo,
} from '../../utils/nativeBridge.ts';
import {
  computePlayerGestureAdjustment,
  extractLocalPathFromMediaUrl,
  findActiveSubtitleCues,
  formatPlayerDurationLabel,
  formatPlayerTimecode,
  formatSeekFlashLabel,
  getLowerExtension,
  hasRealFilesystemPath,
  isTranscodePreferredVideo,
  parseSubtitleContent,
  PLAYER_SEEK_STEP_SECONDS,
  resolvePlayableVideoUrl,
  resolvePlayerKeyboardAction,
  resolvePlayerPlayToggleOutcome,
  resolvePlayerSideZone,
  resolveResumeSeekTime,
  resolveVideoSurfaceTap,
  selectPreferredSubtitleTrack,
  shouldMuteVideoDuringInitialSeek,
  shouldPersistPlaybackProgress,
  shouldUnmuteAfterDirectSeek,
  sortSubtitleTracksByPriority,
} from '../../utils/nexusLogic.ts';

const formatTime = formatPlayerTimecode;

export interface NexusCinemaPlayerProps {
  url?: string;
  videoUrl?: string;
  originalPath?: string;
  title?: string;
  subtitle?: string;
  subtitleLabel?: string;
  accentColor?: string;
  autoPlay?: boolean;
  initialTime?: number;
  compact?: boolean;
  compactMode?: boolean;
  isFullscreenModal?: boolean;
  isNativeFullscreen?: boolean;
  onToggleNativeFullscreen?: () => void | Promise<void>;
  onExpandToFullscreenModal?: () => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onEnded?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  onNextEpisode?: () => void;
  onPrevEpisode?: () => void;
  hasNext?: boolean;
  hasPrev?: boolean;
  hasNextEpisode?: boolean;
  hasPrevEpisode?: boolean;
  onClose?: () => void;
  onDeleteMedia?: () => void | Promise<void>;
  onOpenVideoEditor?: () => void;
  onRevealInExplorer?: () => void | Promise<void>;
  snapshotDir?: string;
  onSnapshotSaved?: (message: string) => void;
  keyboardDisabled?: boolean;
  customHeaderRight?: React.ReactNode;
}

const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

export const NexusCinemaPlayer: React.FC<NexusCinemaPlayerProps> = ({
  url,
  videoUrl: videoUrlProp,
  originalPath,
  title,
  subtitle: subtitleProp,
  subtitleLabel,
  accentColor = '#e2e8f0',
  autoPlay = true,
  initialTime = 0,
  compact: compactProp,
  compactMode,
  isFullscreenModal = false,
  isNativeFullscreen = false,
  onToggleNativeFullscreen,
  onExpandToFullscreenModal,
  onTimeUpdate,
  onEnded,
  onNext: onNextProp,
  onPrev: onPrevProp,
  onNextEpisode,
  onPrevEpisode,
  hasNext: hasNextProp,
  hasPrev: hasPrevProp,
  hasNextEpisode,
  hasPrevEpisode,
  onClose,
  onDeleteMedia,
  onOpenVideoEditor,
  onRevealInExplorer,
  snapshotDir,
  onSnapshotSaved,
  keyboardDisabled = false,
  customHeaderRight,
}) => {
  const videoUrl = url || videoUrlProp || '';
  const subtitle = subtitleLabel ?? subtitleProp;
  const compact = Boolean(compactMode ?? compactProp);
  const onNext = onNextEpisode ?? onNextProp;
  const onPrev = onPrevEpisode ?? onPrevProp;
  const hasNext = Boolean(hasNextEpisode ?? hasNextProp);
  const hasPrev = Boolean(hasPrevEpisode ?? hasPrevProp);
  const showEpisodeNav = Boolean(onNext || onPrev || hasNext || hasPrev);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mountedVideoRef = useRef<HTMLVideoElement | null>(null);
  const ambilightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const seekBarRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const gestureTimerRef = useRef<number | null>(null);
  const initialSeekUnmuteTimerRef = useRef<number | null>(null);
  const suppressMouseShowUntilRef = useRef<number>(0);
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null);
  const isSeekingRef = useRef<boolean>(false);
  const isHoveringControlsRef = useRef<boolean>(false);
  const dragGestureRef = useRef<{
    active: boolean;
    zone: 'volume' | 'brightness';
    startY: number;
    startValue: number;
    pointerId: number;
  } | null>(null);

  // Web Audio API refs for 100% - 300% Audio Booster
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const mediaSourceConnectedRef = useRef<boolean>(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [audioBoostPercent, setAudioBoostPercent] = useState(100);
  const [isMuted, setIsMuted] = useState(false);
  const isMutedRef = useRef<boolean>(false);
  isMutedRef.current = isMuted;
  const initialNeedsDirectMute = shouldMuteVideoDuringInitialSeek({
    streamMode:
      (hasRealFilesystemPath(originalPath) || videoUrl.includes('/api/local-file')) &&
      isTranscodePreferredVideo(originalPath || videoUrl || title)
        ? 'transcode'
        : 'direct',
    targetResumeSec: resolveResumeSeekTime(initialTime),
    initialSeekApplied: resolveResumeSeekTime(initialTime) <= 0,
  });
  const [isAwaitingInitialSeek, setIsAwaitingInitialSeek] = useState<boolean>(initialNeedsDirectMute);
  const mutedForInitialSeekRef = useRef<boolean>(initialNeedsDirectMute);
  const pendingDirectResumeTargetRef = useRef<number>(
    initialNeedsDirectMute ? resolveResumeSeekTime(initialTime) : 0
  );
  const userPausedRef = useRef<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [showRemainingTime, setShowRemainingTime] = useState(false);
  const [activePopover, setActivePopover] = useState<'none' | 'speed' | 'subtitles' | 'studio' | 'more'>('none');
  const [gestureHud, setGestureHud] = useState<{
    zone: 'volume' | 'brightness';
    value: number;
  } | null>(null);

  // Hover timeline preview state
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPercent, setHoverPercent] = useState<number>(0);

  // Resolution & Ambilight (off by default for maximum decode/seek speed; toggleable in Studio)
  const [videoResolutionLabel, setVideoResolutionLabel] = useState<string>('');
  const [ambilightEnabled, setAmbilightEnabled] = useState<boolean>(false);

  // Subtitles state
  const [tracks, setTracks] = useState<SubtitleTrackInfo[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string>('off');
  const [nativeBrowserCueText, setNativeBrowserCueText] = useState<string>('');
  const [subtitleOffsetSec, setSubtitleOffsetSec] = useState(0);
  const [subtitleFontSize, setSubtitleFontSize] = useState<'sm' | 'md' | 'lg' | 'xl'>('lg');
  const [subtitleColor, setSubtitleColor] = useState<'#ffffff' | '#fef08a' | '#67e8f9' | '#6ee7b7'>('#ffffff');
  const [subtitleBgStyle, setSubtitleBgStyle] = useState<'none' | 'outline'>('none');
  const [subtitleBottomPx, setSubtitleBottomPx] = useState<number>(compact ? 54 : 88);
  const [loadingSubtitles, setLoadingSubtitles] = useState(false);
  const [autoSubToast, setAutoSubToast] = useState<string | null>(null);
  const userManuallySelectedTrackRef = useRef<boolean>(false);
  const activeNativeTrackIndexRef = useRef<number>(-1);

  // Cinema Visual Filters & A-B Loop
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [aspectMode, setAspectMode] = useState<'contain' | 'cover' | 'fill'>('contain');
  const [mirrored, setMirrored] = useState(false);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);

  // Universal Video Transcode / Remux Fallback State
  const serverLocalPath = useMemo(
    () => extractLocalPathFromMediaUrl(videoUrl, originalPath),
    [videoUrl, originalPath]
  );
  const canUseServerDirect = useMemo(
    () => hasRealFilesystemPath(originalPath) || videoUrl.includes('/api/local-file'),
    [originalPath, videoUrl]
  );

  const [streamMode, setStreamMode] = useState<'direct' | 'remux' | 'transcode'>(() =>
    canUseServerDirect && isTranscodePreferredVideo(originalPath || videoUrl || title)
      ? 'transcode'
      : 'direct'
  );
  const [uploadedTempPath, setUploadedTempPath] = useState<string>('');
  const [seekOffsetSec, setSeekOffsetSec] = useState<number>(() =>
    canUseServerDirect && isTranscodePreferredVideo(originalPath || videoUrl || title)
      ? resolveResumeSeekTime(initialTime)
      : 0
  );
  const [probedDuration, setProbedDuration] = useState<number>(0);
  const [isUploadingForTranscode, setIsUploadingForTranscode] = useState<boolean>(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const uploadAttemptedRef = useRef<boolean>(false);
  const appliedInitialSeekRef = useRef<boolean>(resolveResumeSeekTime(initialTime) <= 0);
  const lastReportedSecRef = useRef<number>(resolveResumeSeekTime(initialTime));
  const latestPosRef = useRef<number>(resolveResumeSeekTime(initialTime));
  const latestDurRef = useRef<number>(0);
  const initialTimeRef = useRef<number>(initialTime);
  initialTimeRef.current = initialTime;
  const onTimeUpdateRef = useRef(onTimeUpdate);
  onTimeUpdateRef.current = onTimeUpdate;

  const effectiveServerPath = uploadedTempPath || (canUseServerDirect ? serverLocalPath : '');
  const resolvedVideoSrc = useMemo(() => {
    if (uploadedTempPath) {
      return resolvePlayableVideoUrl('', uploadedTempPath, streamMode === 'direct' ? 'transcode' : streamMode, seekOffsetSec);
    }
    return resolvePlayableVideoUrl(videoUrl, originalPath, streamMode, seekOffsetSec);
  }, [uploadedTempPath, videoUrl, originalPath, streamMode, seekOffsetSec]);

  const effectiveDuration =
    Number.isFinite(duration) && duration > 0 ? Math.max(duration, probedDuration) : probedDuration;
  const displayCurrentTime =
    streamMode === 'direct' && !uploadedTempPath
      ? currentTime
      : Math.min(effectiveDuration || Infinity, seekOffsetSec + currentTime);

  // Center Flash HUD
  const [centerFlash, setCenterFlash] = useState<{
    label: string;
    type: 'forward' | 'rewind' | 'play' | 'pause' | 'speed' | 'snapshot' | 'volume' | 'next' | 'prev';
  } | null>(null);

  const triggerFlash = useCallback(
    (
      label: string,
      type: 'forward' | 'rewind' | 'play' | 'pause' | 'speed' | 'snapshot' | 'volume' | 'next' | 'prev'
    ) => {
      setCenterFlash({ label, type });
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => {
        setCenterFlash(null);
      }, 720);
    },
    []
  );

  const triggerGestureHud = useCallback((zone: 'volume' | 'brightness', value: number) => {
    setGestureHud({ zone, value });
    if (gestureTimerRef.current) window.clearTimeout(gestureTimerRef.current);
    gestureTimerRef.current = window.setTimeout(() => {
      setGestureHud(null);
    }, 1400);
  }, []);

  const applyVolumePercent = useCallback(
    (nextPercent: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(nextPercent)));
      const normalized = Number((clamped / 100).toFixed(2));
      setVolume(normalized);
      setIsMuted(clamped === 0);
      if (videoRef.current) {
        videoRef.current.volume = normalized;
        videoRef.current.muted = clamped === 0;
      }
      triggerGestureHud('volume', clamped);
    },
    [triggerGestureHud]
  );

  const applyBrightnessPercent = useCallback(
    (nextPercent: number) => {
      const clamped = Math.max(15, Math.min(100, Math.round(nextPercent)));
      setBrightness(clamped);
      triggerGestureHud('brightness', clamped);
    },
    [triggerGestureHud]
  );

  const triggerAutoSubToast = useCallback((message: string) => {
    setAutoSubToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setAutoSubToast(null);
    }, 4200);
  }, []);

  const startControlsHideTimer = useCallback(() => {
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      if (activePopover === 'none' && !isSeekingRef.current && !isHoveringControlsRef.current) {
        setShowControls(false);
      }
    }, 2600);
  }, [activePopover]);

  const scheduleHideControls = useCallback(() => {
    setShowControls(true);
    startControlsHideTimer();
  }, [startControlsHideTimer]);

  const handleContainerMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const prev = lastMousePosRef.current;
      const movedSignificantly =
        !prev || Math.abs(e.clientX - prev.x) > 4 || Math.abs(e.clientY - prev.y) > 4;
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };

      if (!showControls && (Date.now() < suppressMouseShowUntilRef.current || !movedSignificantly)) {
        return;
      }
      scheduleHideControls();
    },
    [scheduleHideControls, showControls]
  );

  // Clicking center video surface hides active HUD/popovers without pausing; bar appears only on mouse movement
  const handleVideoSurfaceClick = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      e.stopPropagation();
      const decision = resolveVideoSurfaceTap(showControls, activePopover !== 'none');
      if (decision.shouldClosePopover) {
        setActivePopover('none');
      }
      if (!decision.nextShowControls) {
        if (hideTimerRef.current) {
          window.clearTimeout(hideTimerRef.current);
          hideTimerRef.current = null;
        }
        suppressMouseShowUntilRef.current = Date.now() + decision.suppressMouseMoveMs;
        setShowControls(false);
      }
    },
    [activePopover, showControls]
  );

  // Web Audio API Booster application
  const applyAudioBoost = useCallback((percent: number) => {
    setAudioBoostPercent(percent);
    const vid = videoRef.current;
    if (!vid) return;
    if (percent > 100 && !mediaSourceConnectedRef.current) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaElementSource(vid);
        const gain = ctx.createGain();
        gain.gain.value = percent / 100;
        source.connect(gain);
        gain.connect(ctx.destination);
        audioCtxRef.current = ctx;
        gainNodeRef.current = gain;
        mediaSourceConnectedRef.current = true;
      } catch {
        // Fallback if CORS or browser policy blocks createMediaElementSource
      }
    }
    if (gainNodeRef.current && audioCtxRef.current) {
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      gainNodeRef.current.gain.value = percent / 100;
    }
  }, []);

  const restoreMuteAfterInitialSeek = useCallback((vid?: HTMLVideoElement | null) => {
    if (initialSeekUnmuteTimerRef.current !== null) {
      window.clearTimeout(initialSeekUnmuteTimerRef.current);
      initialSeekUnmuteTimerRef.current = null;
    }
    pendingDirectResumeTargetRef.current = 0;
    if (mutedForInitialSeekRef.current) {
      mutedForInitialSeekRef.current = false;
      setIsAwaitingInitialSeek(false);
      const targetVid = vid ?? mountedVideoRef.current ?? videoRef.current;
      if (targetVid) {
        targetVid.muted = isMutedRef.current;
        targetVid.defaultMuted = isMutedRef.current;
      }
    } else {
      setIsAwaitingInitialSeek(false);
    }
  }, []);

  // React 19-safe ref callback: registers & authorizes the exact DOM <video> and tears it down synchronously on unmount
  const handleVideoRef = useCallback((el: HTMLVideoElement | null) => {
    const prev = mountedVideoRef.current;
    if (prev && prev !== el) {
      unregisterCinemaVideoElement(prev, true);
    }
    videoRef.current = el;
    mountedVideoRef.current = el;
    if (el) {
      if (mutedForInitialSeekRef.current) {
        el.muted = true;
        el.defaultMuted = true;
      }
      registerCinemaVideoElement(el);
      setAuthorizedCinemaVideo(el);
      stopCompetingVideoElements(el);
    }
  }, []);

  // Immediate audio/video/stream teardown on unmount so no background sound can ever persist
  useEffect(() => {
    const containerSnapshot = containerRef.current;
    return () => {
      if (initialSeekUnmuteTimerRef.current !== null) {
        window.clearTimeout(initialSeekUnmuteTimerRef.current);
        initialSeekUnmuteTimerRef.current = null;
      }
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (gestureTimerRef.current !== null) {
        window.clearTimeout(gestureTimerRef.current);
        gestureTimerRef.current = null;
      }
      const vid = mountedVideoRef.current || videoRef.current;
      if (vid) {
        unregisterCinemaVideoElement(vid, true);
        mountedVideoRef.current = null;
        videoRef.current = null;
      } else if (containerSnapshot) {
        containerSnapshot.querySelectorAll('video').forEach((v) => {
          unregisterCinemaVideoElement(v, true);
        });
      }
      if (!hasActiveCinemaVideoPlayback()) {
        notifyServerStopMediaStreams();
      }
      if (audioCtxRef.current) {
        try {
          void audioCtxRef.current.close();
        } catch {}
        audioCtxRef.current = null;
        gainNodeRef.current = null;
        mediaSourceConnectedRef.current = false;
      }
    };
  }, []);

  // Reset playback state and automatically discover subtitles + probe metadata when source changes
  useEffect(() => {
    let cancelled = false;
    userManuallySelectedTrackRef.current = false;
    userPausedRef.current = false;
    setTracks([]);
    setActiveTrackId('off');
    setNativeBrowserCueText('');
    setSubtitleOffsetSec(0);
    setLoopA(null);
    setLoopB(null);
    setVideoResolutionLabel('');
    const safeResume = resolveResumeSeekTime(initialTimeRef.current);
    const preferTranscode = isTranscodePreferredVideo(originalPath || videoUrl || title);
    const hasServer = hasRealFilesystemPath(originalPath) || (videoUrl || '').includes('/api/local-file');
    const initialMode: 'direct' | 'remux' | 'transcode' =
      hasServer && preferTranscode ? 'transcode' : 'direct';

    setUploadedTempPath('');
    setSeekOffsetSec(initialMode === 'direct' ? 0 : safeResume);
    setProbedDuration(0);
    setCurrentTime(initialMode === 'direct' ? safeResume : 0);
    setDuration(0);
    setPlaybackError(null);
    setIsUploadingForTranscode(false);
    uploadAttemptedRef.current = false;
    const seekAlreadyApplied = initialMode !== 'direct' || safeResume <= 0;
    appliedInitialSeekRef.current = seekAlreadyApplied;
    lastReportedSecRef.current = safeResume;
    latestPosRef.current = safeResume;
    latestDurRef.current = 0;
    setStreamMode(initialMode);

    // Silence brief 00:00 audio bleed until direct resume seek lands
    const shouldSuppressStartAudio = shouldMuteVideoDuringInitialSeek({
      streamMode: initialMode,
      targetResumeSec: safeResume,
      initialSeekApplied: seekAlreadyApplied,
    });
    const currentVid = mountedVideoRef.current || videoRef.current;
    if (shouldSuppressStartAudio) {
      mutedForInitialSeekRef.current = true;
      pendingDirectResumeTargetRef.current = safeResume;
      setIsAwaitingInitialSeek(true);
      if (currentVid) {
        currentVid.muted = true;
        currentVid.defaultMuted = true;
      }
      if (initialSeekUnmuteTimerRef.current !== null) {
        window.clearTimeout(initialSeekUnmuteTimerRef.current);
      }
      initialSeekUnmuteTimerRef.current = window.setTimeout(() => {
        restoreMuteAfterInitialSeek(mountedVideoRef.current || videoRef.current);
      }, 1800);
    } else {
      restoreMuteAfterInitialSeek(currentVid);
    }

    if (!videoUrl) return;

    // Probe server file metadata so duration & resolution work even on fragmented streams
    const probePath = extractLocalPathFromMediaUrl(videoUrl, originalPath);
    if (hasServer && probePath) {
      fetch(`/api/media-probe?path=${encodeURIComponent(probePath)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((probe) => {
          if (cancelled || !probe) return;
          const probedDur = Number(probe.durationSec ?? probe.duration ?? 0);
          if (Number.isFinite(probedDur) && probedDur > 0) {
            setProbedDuration(probedDur);
          }
          if (probe.height > 0) {
            if (probe.height >= 2160) setVideoResolutionLabel('4K UHD');
            else if (probe.height >= 1440) setVideoResolutionLabel('2K QHD');
            else if (probe.height >= 1080) setVideoResolutionLabel('1080p FHD');
            else if (probe.height >= 720) setVideoResolutionLabel('720p HD');
            else setVideoResolutionLabel(`${probe.height}p`);
          }
        })
        .catch(() => {});
    } else if (preferTranscode && videoUrl.startsWith('blob:')) {
      // Browser-picked non-HTML5 format (e.g. .avi/.wmv/.flv) -> upload once for server transcode
      uploadBlobForTranscode();
    }

    setLoadingSubtitles(true);

    fetchVideoSubtitleTracks(videoUrl, originalPath)
      .then((found) => {
        if (cancelled) return;
        setTracks((prev) => {
          // Never wipe out already-detected native HTML5 embedded tracks if backend returned empty
          const nativeOnly = prev.filter((t) => t.id.startsWith('native-html5-'));
          const mergedMap = new Map<string, SubtitleTrackInfo>();
          for (const tr of [...found, ...nativeOnly]) {
            if (!mergedMap.has(tr.id)) mergedMap.set(tr.id, tr);
          }
          return sortSubtitleTracksByPriority(Array.from(mergedMap.values()));
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingSubtitles(false);
      });

    return () => {
      cancelled = true;
      if (appliedInitialSeekRef.current && latestPosRef.current > 2) {
        onTimeUpdateRef.current?.(latestPosRef.current, latestDurRef.current);
      }
    };
  }, [videoUrl, originalPath]);

  const uploadBlobForTranscode = useCallback(async () => {
    if (uploadAttemptedRef.current || !videoUrl) return;
    uploadAttemptedRef.current = true;
    setIsUploadingForTranscode(true);
    setPlaybackError(null);
    try {
      let blob: Blob | undefined = getBrowserFileForUrl(videoUrl);
      let fileName = (blob as File | undefined)?.name || title || 'video.bin';
      if (!blob && (videoUrl.startsWith('blob:') || videoUrl.startsWith('data:'))) {
        const fetched = await fetch(videoUrl);
        if (fetched.ok) {
          blob = await fetched.blob();
        }
      }
      if (!blob) {
        setPlaybackError('تعذر الوصول إلى ملف الفيديو الأصلي للتحويل المباشر.');
        return;
      }
      const ext = getLowerExtension(fileName) || '.mp4';
      const uploadName = fileName.includes('.') ? fileName : `${fileName}${ext}`;
      const resp = await fetch(`/api/transcode-upload?name=${encodeURIComponent(uploadName)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: blob,
      });
      if (!resp.ok) {
        setPlaybackError('تعذر تجهيز بث التحويل التلقائي لهذا التنسيق.');
        return;
      }
      const data = await resp.json();
      if (data?.tempPath) {
        const probedDur = Number(data?.probe?.durationSec ?? data?.durationSec ?? data?.duration ?? 0);
        if (Number.isFinite(probedDur) && probedDur > 0) {
          setProbedDuration(probedDur);
        }
        const resumeSec = resolveResumeSeekTime(
          Math.max(latestPosRef.current, initialTimeRef.current || 0),
          probedDur > 0 ? probedDur : undefined
        );
        setUploadedTempPath(data.tempPath);
        setSeekOffsetSec(resumeSec);
        appliedInitialSeekRef.current = true;
        setStreamMode('transcode');

        // Also auto-extract embedded subtitles from the uploaded temp file via ffmpeg
        fetchVideoSubtitleTracks(undefined, data.tempPath)
          .then((found) => {
            if (!found || found.length === 0) return;
            setTracks((prev) => {
              const mergedMap = new Map<string, SubtitleTrackInfo>();
              for (const tr of [...found, ...prev]) {
                if (!mergedMap.has(tr.id)) mergedMap.set(tr.id, tr);
              }
              return sortSubtitleTracksByPriority(Array.from(mergedMap.values()));
            });
          })
          .catch(() => {});
      } else {
        setPlaybackError('فشل تجهيز مسار الفيديو المحوّل.');
      }
    } catch {
      setPlaybackError('حدث خطأ أثناء تحويل صيغة الفيديو للعرض في المشغل.');
    } finally {
      setIsUploadingForTranscode(false);
    }
  }, [title, videoUrl]);

  const handleVideoElementError = useCallback(() => {
    setIsBuffering(false);
    const vid = mountedVideoRef.current || videoRef.current;
    if (vid) {
      try {
        vid.pause();
      } catch {
        // ignore
      }
    }
    const resumeSec = resolveResumeSeekTime(
      Math.max(latestPosRef.current, initialTimeRef.current || 0),
      probedDuration || duration || undefined
    );
    if (canUseServerDirect && serverLocalPath) {
      if (streamMode === 'direct') {
        restoreMuteAfterInitialSeek(vid);
        setSeekOffsetSec(resumeSec);
        appliedInitialSeekRef.current = true;
        setStreamMode('remux');
        triggerAutoSubToast('جاري التبديل تلقائياً للبث المتوافق (Remux)...');
        return;
      }
      if (streamMode === 'remux') {
        restoreMuteAfterInitialSeek(vid);
        setSeekOffsetSec(resumeSec);
        appliedInitialSeekRef.current = true;
        setStreamMode('transcode');
        triggerAutoSubToast('جاري تحويل الصيغة تلقائياً لتشغيلها بسلاسة...');
        return;
      }
    } else if (!uploadAttemptedRef.current && (videoUrl.startsWith('blob:') || videoUrl.startsWith('data:'))) {
      restoreMuteAfterInitialSeek(vid);
      uploadBlobForTranscode();
      return;
    }
    restoreMuteAfterInitialSeek(vid);
    setPlaybackError('المتصفح لم يتمكن من تشغيل هذه الصيغة أو برنامج الترميز مباشرة.');
  }, [canUseServerDirect, duration, probedDuration, restoreMuteAfterInitialSeek, serverLocalPath, streamMode, triggerAutoSubToast, uploadBlobForTranscode, videoUrl]);

  // Inspect native HTML5 <video>.textTracks (including dynamically added tracks) as an automatic embedded subtitle bridge
  const syncNativeTextTracks = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || !vid.textTracks) return;
    const textTracks = vid.textTracks;
    if (textTracks.length === 0) return;

    const nativeEntries: SubtitleTrackInfo[] = [];
    for (let i = 0; i < textTracks.length; i++) {
      const tr = textTracks[i];
      if (tr.kind && tr.kind !== 'subtitles' && tr.kind !== 'captions') continue;
      const nativeLabel = tr.label || tr.language || `مسار ${i + 1}`;
      nativeEntries.push({
        id: `native-html5-${i}`,
        label: `ترجمة مدمجة داخل الفيديو (${nativeLabel})`,
        lang: tr.language || (/عرب|arab/i.test(nativeLabel) ? 'ar' : `native-${i + 1}`),
        source: 'embedded',
        content: '',
      });
    }
    if (nativeEntries.length === 0) return;

    const preferredNative = selectPreferredSubtitleTrack(nativeEntries) || nativeEntries[0];
    const preferredIdx = Number(preferredNative.id.replace('native-html5-', '')) || 0;

    for (let i = 0; i < textTracks.length; i++) {
      const tr = textTracks[i];
      // Use 'hidden' so browser decodes cues silently without clashing with our cinema subtitle renderer
      tr.mode = i === preferredIdx ? 'hidden' : 'disabled';
      const idxCopy = i;
      tr.oncuechange = () => {
        if (activeNativeTrackIndexRef.current !== idxCopy) return;
        const activeCues = tr.activeCues;
        if (activeCues && activeCues.length > 0) {
          const lines: string[] = [];
          for (let c = 0; c < activeCues.length; c++) {
            const cue = activeCues[c] as VTTCue;
            if (cue.text) lines.push(cue.text.replace(/<[^>]+>/g, '').trim());
          }
          setNativeBrowserCueText(lines.join('\n'));
        } else {
          setNativeBrowserCueText('');
        }
      };
    }
    activeNativeTrackIndexRef.current = preferredIdx;

    setTracks((prev) => {
      const mergedMap = new Map<string, SubtitleTrackInfo>();
      for (const existing of prev) mergedMap.set(existing.id, existing);
      for (const n of nativeEntries) {
        if (!mergedMap.has(n.id)) mergedMap.set(n.id, n);
      }
      return sortSubtitleTracksByPriority(Array.from(mergedMap.values()));
    });
  }, []);

  // Deterministic automatic activation of embedded/preferred subtitles whenever tracks arrive (React 19 safe)
  useEffect(() => {
    if (userManuallySelectedTrackRef.current || tracks.length === 0) return;
    const preferred = selectPreferredSubtitleTrack(tracks);
    if (!preferred) return;
    const shouldUpgrade =
      activeTrackId === 'off' ||
      (activeTrackId.startsWith('native-html5-') && !preferred.id.startsWith('native-html5-'));
    if (shouldUpgrade && activeTrackId !== preferred.id) {
      setActiveTrackId(preferred.id);
      triggerAutoSubToast(
        preferred.source === 'embedded'
          ? `تم تفعيل الترجمة المدمجة تلقائياً • ${preferred.label}`
          : `تم تفعيل الترجمة تلقائياً • ${preferred.label}`
      );
    }
  }, [tracks, activeTrackId, triggerAutoSubToast]);

  // Listen for late-arriving native textTracks via addtrack event (common in Chromium/WebView2 MKV/MP4 playback)
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !vid.textTracks || typeof vid.textTracks.addEventListener !== 'function') return;
    const onAddTrack = () => syncNativeTextTracks();
    vid.textTracks.addEventListener('addtrack', onAddTrack);
    return () => {
      vid.textTracks.removeEventListener('addtrack', onAddTrack);
    };
  }, [syncNativeTextTracks, resolvedVideoSrc]);

  // Keep native HTML5 textTrack mode synchronized when user switches between native tracks or turns subtitles off
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !vid.textTracks) return;
    if (activeTrackId.startsWith('native-html5-')) {
      const idx = Number(activeTrackId.replace('native-html5-', ''));
      if (Number.isFinite(idx)) {
        activeNativeTrackIndexRef.current = idx;
        for (let i = 0; i < vid.textTracks.length; i++) {
          vid.textTracks[i].mode = i === idx ? 'hidden' : 'disabled';
        }
      }
    } else {
      activeNativeTrackIndexRef.current = -1;
      for (let i = 0; i < vid.textTracks.length; i++) {
        vid.textTracks[i].mode = 'disabled';
      }
      setNativeBrowserCueText('');
    }
  }, [activeTrackId]);

  // Ambilight real-time canvas glow loop
  useEffect(() => {
    if (!ambilightEnabled || compact) return;
    let rafId: number | null = null;
    let lastDraw = 0;

    const renderAmbilight = (timestamp: number) => {
      if (timestamp - lastDraw >= 160) {
        lastDraw = timestamp;
        const vid = videoRef.current;
        const canvas = ambilightCanvasRef.current;
        if (vid && canvas && !vid.paused && !vid.ended && vid.readyState >= 2) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            try {
              ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
            } catch {
              // ignore cross-origin canvas taint if external stream
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(renderAmbilight);
    };

    if (isPlaying) {
      rafId = window.requestAnimationFrame(renderAmbilight);
    }
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [ambilightEnabled, compact, isPlaying]);

  const applyDirectInitialSeek = useCallback(
    (vid: HTMLVideoElement) => {
      if (streamMode !== 'direct' || uploadedTempPath || appliedInitialSeekRef.current) return;
      const nativeDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 0;
      const knownDur = nativeDur || probedDuration || undefined;
      const target = resolveResumeSeekTime(initialTimeRef.current, knownDur);
      if (target > 0) {
        try {
          pendingDirectResumeTargetRef.current = target;
          if (mutedForInitialSeekRef.current) {
            vid.muted = true;
            vid.defaultMuted = true;
          }
          vid.currentTime = target;
          setCurrentTime(target);
          latestPosRef.current = target;
          appliedInitialSeekRef.current = true;
          // Wait for onSeeked to verify currentTime actually reached near target before unmuting
          if (
            shouldUnmuteAfterDirectSeek({
              currentTimeSec: vid.currentTime,
              targetResumeSec: target,
            }) &&
            !vid.seeking
          ) {
            restoreMuteAfterInitialSeek(vid);
          }
        } catch {
          // Will retry on canPlay if stream was not seekable yet
        }
      } else {
        appliedInitialSeekRef.current = true;
        restoreMuteAfterInitialSeek(vid);
      }
    },
    [probedDuration, restoreMuteAfterInitialSeek, streamMode, uploadedTempPath]
  );

  // Apply initialTime when video metadata loads
  const handleLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;
    setPlaybackError(null);
    const nativeDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 0;
    if (nativeDur > 0) {
      setDuration(nativeDur);
      latestDurRef.current = Math.max(nativeDur, probedDuration);
    }
    applyDirectInitialSeek(vid);
    vid.playbackRate = playbackRate;
    vid.volume = volume;
    vid.muted = mutedForInitialSeekRef.current ? true : isMutedRef.current;

    // Detect resolution badge
    const h = vid.videoHeight;
    const w = vid.videoWidth;
    if (h >= 2160 || w >= 3840) setVideoResolutionLabel('4K UHD');
    else if (h >= 1440 || w >= 2560) setVideoResolutionLabel('2K QHD');
    else if (h >= 1080 || w >= 1920) setVideoResolutionLabel('1080p FHD');
    else if (h >= 720 || w >= 1280) setVideoResolutionLabel('720p HD');
    else if (h > 0) setVideoResolutionLabel(`${h}p`);

    syncNativeTextTracks();
  };

  // Parse active subtitle cues
  const parsedCues = useMemo(() => {
    if (activeTrackId === 'off') return [];
    const activeTrack = tracks.find((t) => t.id === activeTrackId);
    if (!activeTrack || !activeTrack.content) return [];
    return parseSubtitleContent(activeTrack.content);
  }, [tracks, activeTrackId]);

  // Compute current active subtitle text at displayCurrentTime
  const activeSubtitleText = useMemo(() => {
    if (activeTrackId === 'off') return '';
    if (activeTrackId.startsWith('native-html5-')) {
      return nativeBrowserCueText;
    }
    if (parsedCues.length > 0) {
      const matches = findActiveSubtitleCues(parsedCues, displayCurrentTime, subtitleOffsetSec);
      if (matches.length > 0) {
        return matches.map((m) => m.text).join('\n');
      }
    }
    return '';
  }, [parsedCues, displayCurrentTime, subtitleOffsetSec, activeTrackId, nativeBrowserCueText]);

  const activeTrackObj = useMemo(
    () => tracks.find((t) => t.id === activeTrackId) || null,
    [tracks, activeTrackId]
  );

  // Toggle Play / Pause (icon-only center flash without text; Space never reveals control bar)
  const togglePlay = useCallback(
    (source: 'keyboard' | 'button' = 'button') => {
      const vid = videoRef.current;
      if (!vid) return;
      if (source === 'keyboard') {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl && activeEl.tagName === 'BUTTON' && containerRef.current?.contains(activeEl)) {
          activeEl.blur();
        }
      }
      const outcome = resolvePlayerPlayToggleOutcome({
        isPaused: vid.paused,
        source,
        currentShowControls: showControls,
        hasActivePopover: activePopover !== 'none',
      });

      if (!outcome.nextShowControls) {
        if (hideTimerRef.current) {
          window.clearTimeout(hideTimerRef.current);
          hideTimerRef.current = null;
        }
        setShowControls(false);
      }

      if (outcome.nextAction === 'play') {
        userPausedRef.current = false;
        vid
          .play()
          .then(() => {
            triggerFlash(outcome.flashLabel, outcome.flashType);
          })
          .catch(() => {});
      } else {
        userPausedRef.current = true;
        vid.pause();
        triggerFlash(outcome.flashLabel, outcome.flashType);
      }
    },
    [activePopover, showControls, triggerFlash]
  );

  const seekToAbsoluteTime = useCallback(
    (absTargetSec: number) => {
      const vid = videoRef.current;
      if (!vid) return;
      const clamped = Math.max(0, Math.min(effectiveDuration || Infinity, absTargetSec));
      if (streamMode === 'direct' && !uploadedTempPath) {
        vid.currentTime = clamped;
        setCurrentTime(clamped);
        return;
      }
      // Inside fragmented transcoded stream: check if local relative seek falls inside buffered range
      const relTarget = clamped - seekOffsetSec;
      let isBuffered = false;
      try {
        for (let i = 0; i < vid.buffered.length; i++) {
          if (relTarget >= vid.buffered.start(i) && relTarget <= vid.buffered.end(i)) {
            isBuffered = true;
            break;
          }
        }
      } catch {
        isBuffered = false;
      }
      if (isBuffered && relTarget >= 0) {
        vid.currentTime = relTarget;
        setCurrentTime(relTarget);
      } else {
        setSeekOffsetSec(clamped);
        setCurrentTime(0);
        setIsBuffering(true);
      }
    },
    [effectiveDuration, seekOffsetSec, streamMode, uploadedTempPath]
  );

  // Seek relative seconds (+5s / -5s without showing the bottom bar)
  const seekRelative = useCallback(
    (deltaSeconds: number) => {
      const target = Math.max(
        0,
        Math.min(effectiveDuration || Infinity, displayCurrentTime + deltaSeconds)
      );
      seekToAbsoluteTime(target);
      triggerFlash(
        formatSeekFlashLabel(deltaSeconds),
        deltaSeconds > 0 ? 'forward' : 'rewind'
      );
    },
    [displayCurrentTime, effectiveDuration, seekToAbsoluteTime, triggerFlash]
  );

  // Change playback speed
  const changeSpeed = useCallback(
    (newRate: number) => {
      const clamped = Math.max(0.25, Math.min(4, Number(newRate.toFixed(2))));
      setPlaybackRate(clamped);
      if (videoRef.current) {
        videoRef.current.playbackRate = clamped;
      }
      triggerFlash(`السرعة ${clamped}x`, 'speed');
      setActivePopover('none');
      if (showControls) {
        startControlsHideTimer();
      }
    },
    [showControls, startControlsHideTimer, triggerFlash]
  );

  const effectiveFullscreen = isFullscreen || Boolean(isNativeFullscreen);

  // Toggle Fullscreen
  const toggleFullscreen = useCallback(() => {
    if (onExpandToFullscreenModal && !isFullscreenModal) {
      onExpandToFullscreenModal();
      return;
    }
    if (onToggleNativeFullscreen) {
      void onToggleNativeFullscreen();
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [isFullscreenModal, onExpandToFullscreenModal, onToggleNativeFullscreen]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    onFsChange();
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Capture Current Frame Snapshot & Save Directly to Disk (Documents or Custom Settings Folder)
  const captureSnapshot = useCallback(async () => {
    const vid = videoRef.current;
    let dataUrl = '';
    if (vid && vid.videoWidth > 0 && vid.videoHeight > 0) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = vid.videoWidth;
        canvas.height = vid.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
          dataUrl = canvas.toDataURL('image/png');
        }
      } catch {
        dataUrl = '';
      }
    }

    const resolvedSourcePath =
      originalPath || extractLocalPathFromMediaUrl(videoUrl) || undefined;
    const currentSec = vid && Number.isFinite(vid.currentTime) ? vid.currentTime : 0;

    if (!dataUrl && !resolvedSourcePath) {
      triggerFlash('تعذر التقاط لقطة الشاشة', 'snapshot');
      return;
    }

    const saveRes = await saveVideoSnapshotToDisk({
      imageDataUrl: dataUrl || undefined,
      originalPath: resolvedSourcePath,
      title: title || 'video',
      timeSec: currentSec,
      targetDir: snapshotDir || undefined,
    });

    if (saveRes.success) {
      triggerFlash('تم حفظ لقطة الشاشة', 'snapshot');
      onSnapshotSaved?.(saveRes.message || 'تم حفظ لقطة الشاشة بنجاح');
      return;
    }

    if (dataUrl) {
      try {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `nexus-frame-${Math.floor(currentSec)}s.png`;
        a.click();
        triggerFlash('تم التقاط صورة الشاشة', 'snapshot');
      } catch {
        // ignore
      }
    } else {
      triggerFlash(saveRes.message || 'تعذر حفظ لقطة الشاشة', 'snapshot');
    }
  }, [onSnapshotSaved, originalPath, snapshotDir, title, triggerFlash, videoUrl]);

  // Picture in Picture
  const togglePiP = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (vid.requestPictureInPicture) {
        await vid.requestPictureInPicture();
      }
    } catch {
      // ignore
    }
  }, []);

  // Load external subtitle file manually
  const handlePickExternalSubtitle = async () => {
    const picked = await pickExternalSubtitleTrack();
    if (!picked) return;
    setTracks((prev) => [picked, ...prev]);
    setActiveTrackId(picked.id);
    setActivePopover('none');
    triggerAutoSubToast(`تم تحميل ملف الترجمة • ${picked.label}`);
  };

  // Unified Keyboard Handler (Arrows seek/volume, Ctrl+Arrows episode navigation, Space, F, M, C, [, ])
  const processKeyboardEvent = useCallback(
    (e: KeyboardEvent | React.KeyboardEvent<HTMLDivElement>) => {
      if (keyboardDisabled) return;
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }

      if (e.key === 'Escape' && activePopover !== 'none') {
        e.preventDefault();
        e.stopPropagation();
        if ('stopImmediatePropagation' in e && typeof e.stopImmediatePropagation === 'function') {
          e.stopImmediatePropagation();
        }
        setActivePopover('none');
        return;
      }

      const action = resolvePlayerKeyboardAction({
        key: e.key,
        code: e.code,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        hasNext: Boolean(hasNext && onNext),
        hasPrev: Boolean(hasPrev && onPrev),
        canDeleteMedia: Boolean(onDeleteMedia),
      });

      if (action === 'none') return;

      e.preventDefault();
      e.stopPropagation();

      switch (action) {
        case 'delete-media': {
          if (onDeleteMedia) {
            const vid = mountedVideoRef.current || videoRef.current;
            setAuthorizedCinemaVideo(null);
            if (vid) {
              unregisterCinemaVideoElement(vid, true);
            }
            stopAllCinemaVideos();
            void notifyServerStopMediaStreams();
            void onDeleteMedia();
          }
          break;
        }
        case 'toggle-play':
          togglePlay('keyboard');
          break;
        case 'seek-forward':
          seekRelative(PLAYER_SEEK_STEP_SECONDS);
          break;
        case 'seek-backward':
          seekRelative(-PLAYER_SEEK_STEP_SECONDS);
          break;
        case 'next-episode':
          if (hasNext && onNext) {
            triggerFlash('الحلقة التالية', 'next');
            onNext();
          }
          break;
        case 'prev-episode':
          if (hasPrev && onPrev) {
            triggerFlash('الحلقة السابقة', 'prev');
            onPrev();
          }
          break;
        case 'volume-up': {
          const currentVolPct = isMuted ? 0 : Math.round(volume * 100);
          applyVolumePercent(computePlayerGestureAdjustment('volume', currentVolPct, 1));
          break;
        }
        case 'volume-down': {
          const currentVolPct = isMuted ? 0 : Math.round(volume * 100);
          applyVolumePercent(computePlayerGestureAdjustment('volume', currentVolPct, -1));
          break;
        }
        case 'toggle-fullscreen':
          toggleFullscreen();
          break;
        case 'toggle-mute': {
          const vid = videoRef.current;
          if (vid) {
            vid.muted = !vid.muted;
            setIsMuted(vid.muted);
            triggerGestureHud('volume', vid.muted ? 0 : Math.round(vid.volume * 100));
          }
          break;
        }
        case 'speed-up':
          changeSpeed(playbackRate + 0.25);
          break;
        case 'speed-down':
          changeSpeed(playbackRate - 0.25);
          break;
        case 'toggle-subtitles':
          if (tracks.length > 0) {
            setActiveTrackId((prev) => (prev === 'off' ? tracks[0].id : 'off'));
          }
          break;
      }
    },
    [
      activePopover,
      applyVolumePercent,
      changeSpeed,
      hasNext,
      hasPrev,
      isMuted,
      keyboardDisabled,
      onDeleteMedia,
      onNext,
      onPrev,
      playbackRate,
      seekRelative,
      toggleFullscreen,
      togglePlay,
      tracks,
      triggerFlash,
      triggerGestureHud,
      volume,
    ]
  );

  // Listen globally in capture phase while player is open in fullscreen modal so Escape closes popovers before closing the player
  useEffect(() => {
    if (!isFullscreenModal || keyboardDisabled) return;
    const onWinKeyDown = (e: KeyboardEvent) => {
      processKeyboardEvent(e);
    };
    window.addEventListener('keydown', onWinKeyDown, true);
    return () => window.removeEventListener('keydown', onWinKeyDown, true);
  }, [isFullscreenModal, keyboardDisabled, processKeyboardEvent]);

  // Pause background cinema playback automatically whenever an overlay editor takes focus
  useEffect(() => {
    if (!keyboardDisabled) return;
    const vid = videoRef.current;
    if (vid && !vid.paused) {
      try {
        vid.pause();
      } catch {
        // ignore
      }
      setIsPlaying(false);
    }
  }, [keyboardDisabled]);

  // MX Player-style vertical mouse wheel gesture (Right half = Volume, Left half = Brightness)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleNativeWheel = (e: WheelEvent) => {
      if (activePopover !== 'none') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-player-controls="true"]')) return;
      if (Math.abs(e.deltaY) < 1) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const zone = resolvePlayerSideZone(e.clientX, rect.left, rect.width);
      const deltaStep = e.deltaY < 0 ? 1 : -1;
      if (zone === 'volume') {
        const curVol = isMuted ? 0 : Math.round(volume * 100);
        applyVolumePercent(computePlayerGestureAdjustment('volume', curVol, deltaStep));
      } else {
        applyBrightnessPercent(computePlayerGestureAdjustment('brightness', brightness, deltaStep));
      }
    };
    el.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleNativeWheel);
  }, [activePopover, applyBrightnessPercent, applyVolumePercent, brightness, isMuted, volume]);

  // MX Player-style Middle-Mouse-Button (button === 1) or Touch vertical drag (Right = Volume, Left = Brightness)
  const handleStagePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePopover !== 'none') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-player-controls="true"]')) return;
      const isMiddleBtn = e.button === 1;
      const isTouch = e.pointerType === 'touch';
      if (!isMiddleBtn && !isTouch) return;
      if (isMiddleBtn) e.preventDefault();
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const zone = resolvePlayerSideZone(e.clientX, rect.left, rect.width);
      dragGestureRef.current = {
        active: true,
        zone,
        startY: e.clientY,
        startValue: zone === 'volume' ? (isMuted ? 0 : Math.round(volume * 100)) : brightness,
        pointerId: e.pointerId,
      };
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // ignore pointer capture error
      }
    },
    [activePopover, brightness, isMuted, volume]
  );

  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const g = dragGestureRef.current;
      if (!g || !g.active || g.pointerId !== e.pointerId) return;
      const deltaPx = g.startY - e.clientY;
      if (Math.abs(deltaPx) < 4) return;
      const steps = deltaPx / 18;
      if (g.zone === 'volume') {
        applyVolumePercent(computePlayerGestureAdjustment('volume', g.startValue, steps));
      } else {
        applyBrightnessPercent(computePlayerGestureAdjustment('brightness', g.startValue, steps));
      }
    },
    [applyBrightnessPercent, applyVolumePercent]
  );

  const handleStagePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const g = dragGestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    dragGestureRef.current = null;
    try {
      containerRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }, []);

  // Timeline scrubbing & hover preview (supports both click and smooth drag)
  const seekAtClientX = useCallback(
    (clientX: number) => {
      const bar = seekBarRef.current;
      if (!bar || !effectiveDuration) return;
      const rect = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      seekToAbsoluteTime(ratio * effectiveDuration);
    },
    [effectiveDuration, seekToAbsoluteTime]
  );

  const handleSeekBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    isSeekingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    seekAtClientX(e.clientX);
  };

  const handleSeekBarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const bar = seekBarRef.current;
    if (!bar || !effectiveDuration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPercent(ratio * 100);
    setHoverTime(ratio * effectiveDuration);
    if (isSeekingRef.current) {
      seekToAbsoluteTime(ratio * effectiveDuration);
    }
  };

  const handleSeekBarPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSeekingRef.current) return;
    isSeekingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const progressPercent =
    effectiveDuration > 0 ? Math.min(100, (displayCurrentTime / effectiveDuration) * 100) : 0;
  const bufferedPercent =
    effectiveDuration > 0
      ? Math.min(100, ((seekOffsetSec + bufferedEnd) / effectiveDuration) * 100)
      : 0;

  const subtitleSizeClass =
    subtitleFontSize === 'sm'
      ? 'text-sm md:text-base'
      : subtitleFontSize === 'md'
      ? 'text-base md:text-lg'
      : subtitleFontSize === 'lg'
      ? 'text-lg md:text-2xl'
      : 'text-xl md:text-3xl';

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      data-testid="nexus-cinema-player"
      data-controls-visible={showControls ? 'true' : 'false'}
      onKeyDown={isFullscreenModal ? undefined : processKeyboardEvent}
      onMouseMove={handleContainerMouseMove}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={handleStagePointerUp}
      onAuxClick={(e) => {
        if (e.button === 1) e.preventDefault();
      }}
      onMouseLeave={() => {
        isHoveringControlsRef.current = false;
        if (activePopover === 'none' && !isSeekingRef.current) setShowControls(false);
      }}
      className={`relative w-full h-full ${
        isFullscreenModal ? 'bg-black' : 'bg-[#080a0f]'
      } select-none overflow-hidden flex items-center justify-center outline-none group`}
      style={{
        cursor: showControls ? 'default' : 'none',
      }}
    >
      {/* Dynamic Ambilight Cinema Glow Canvas */}
      {ambilightEnabled && !compact && (
        <canvas
          ref={ambilightCanvasRef}
          width={32}
          height={18}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none scale-110 blur-3xl opacity-50 transition-opacity duration-700"
        />
      )}

      {/* Subtle Cinema Vignette */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_55%,rgba(2,4,9,0.75)_100%)]" />

      {/* Core HTML5 Video Element */}
      <video
        ref={handleVideoRef}
        data-nexus-cinema-video="true"
        src={resolvedVideoSrc || undefined}
        preload="auto"
        autoPlay={autoPlay}
        muted={isMuted || isAwaitingInitialSeek}
        playsInline
        onClick={handleVideoSurfaceClick}
        onDoubleClick={(e) => {
          e.stopPropagation();
          toggleFullscreen();
        }}
        onPlay={(e) => {
          setAuthorizedCinemaVideo(e.currentTarget);
          stopCompetingVideoElements(e.currentTarget);
          try {
            window.dispatchEvent(new CustomEvent('nexus:cinema-playback-active'));
          } catch {}
          setIsPlaying(true);
          setPlaybackError(null);
          if (showControls) {
            startControlsHideTimer();
          }
        }}
        onPause={() => {
          setIsPlaying(false);
          if (appliedInitialSeekRef.current && latestPosRef.current > 1) {
            lastReportedSecRef.current = Math.floor(latestPosRef.current);
            onTimeUpdateRef.current?.(latestPosRef.current, latestDurRef.current);
          }
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => {
          setIsBuffering(false);
          setPlaybackError(null);
        }}
        onCanPlay={(e) => {
          const vid = e.currentTarget;
          setIsBuffering(false);
          applyDirectInitialSeek(vid);
          syncNativeTextTracks();
          if (
            autoPlay &&
            !userPausedRef.current &&
            vid.paused &&
            appliedInitialSeekRef.current &&
            !mutedForInitialSeekRef.current
          ) {
            setAuthorizedCinemaVideo(vid);
            vid.play().catch(() => {});
          }
        }}
        onSeeked={(e) => {
          const vid = e.currentTarget;
          if (
            shouldUnmuteAfterDirectSeek({
              currentTimeSec: vid.currentTime,
              targetResumeSec: pendingDirectResumeTargetRef.current,
            })
          ) {
            restoreMuteAfterInitialSeek(vid);
            if (autoPlay && !userPausedRef.current && vid.paused) {
              setAuthorizedCinemaVideo(vid);
              vid.play().catch(() => {});
            }
          }
        }}
        onError={handleVideoElementError}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={(e) => {
          const vid = e.currentTarget;
          const t = vid.currentTime;
          const nativeDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 0;
          setCurrentTime(t);
          if (nativeDur > 0) {
            setDuration((prev) => (Math.abs(prev - nativeDur) > 0.25 ? nativeDur : prev));
          }

          // Update buffered end only when meaningfully changed
          try {
            if (vid.buffered && vid.buffered.length > 0) {
              const nextBuf = vid.buffered.end(vid.buffered.length - 1);
              setBufferedEnd((prev) => (Math.abs(prev - nextBuf) > 0.5 ? nextBuf : prev));
            }
          } catch {}

          const absTime =
            streamMode === 'direct' && !uploadedTempPath ? t : seekOffsetSec + t;
          const totalDur = nativeDur > 0 ? Math.max(nativeDur, probedDuration) : probedDuration;

          // Handle A-B Loop
          if (loopA !== null && loopB !== null && loopB > loopA && absTime >= loopB) {
            seekToAbsoluteTime(loopA);
          }

          if (!appliedInitialSeekRef.current) {
            return;
          }

          latestPosRef.current = absTime;
          latestDurRef.current = totalDur;
          if (shouldPersistPlaybackProgress(absTime, lastReportedSecRef.current, 3)) {
            lastReportedSecRef.current = Math.floor(absTime);
            onTimeUpdate?.(absTime, totalDur);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          onEnded?.();
        }}
        className="relative z-[1] w-full h-full transition-transform duration-200"
        style={{
          objectFit: aspectMode,
          filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`,
          transform: mirrored ? 'scaleX(-1)' : 'none',
        }}
      />

      {/* Double-Tap Left/Right Zones for Quick -5s / +5s */}
      <div
        onClick={handleVideoSurfaceClick}
        onDoubleClick={(e) => {
          e.stopPropagation();
          seekRelative(-PLAYER_SEEK_STEP_SECONDS);
        }}
        className="absolute left-0 top-16 bottom-28 w-1/5 z-[6]"
      />
      <div
        onClick={handleVideoSurfaceClick}
        onDoubleClick={(e) => {
          e.stopPropagation();
          seekRelative(PLAYER_SEEK_STEP_SECONDS);
        }}
        className="absolute right-0 top-16 bottom-28 w-1/5 z-[6]"
      />

      {/* Buffering or Transcode Upload Indicator */}
      {(isBuffering || isUploadingForTranscode) && !playbackError && (
        <div className="absolute inset-0 z-[15] pointer-events-none flex flex-col items-center justify-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-[rgba(38,41,48,0.68)] backdrop-blur-2xl border border-white/[0.18] flex items-center justify-center shadow-[0_16px_45px_rgba(0,0,0,0.65)]">
            <Loader2 className="w-7 h-7 animate-spin text-zinc-100" />
          </div>
          {isUploadingForTranscode && (
            <span className="px-3.5 py-1.5 rounded-xl bg-[rgba(34,37,44,0.82)] backdrop-blur-xl border border-white/16 text-zinc-100 text-xs font-semibold">
              جاري تجهيز البث المتوافق لهذه الصيغة...
            </span>
          )}
        </div>
      )}

      {/* Playback Error Recovery Overlay */}
      {playbackError && (
        <div
          dir="rtl"
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-[25] bg-black/75 backdrop-blur-xl flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full rounded-[22px] bg-[rgba(38,41,48,0.78)] backdrop-blur-2xl border border-white/[0.18] p-5 text-center space-y-3 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.08] border border-white/16 text-zinc-100 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-white">تعذر تشغيل الفيديو مباشرة</h4>
            <p className="text-xs text-zinc-300 leading-relaxed">{playbackError}</p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPlaybackError(null);
                  setSeekOffsetSec(0);
                  if (canUseServerDirect) {
                    setStreamMode('transcode');
                  } else {
                    uploadAttemptedRef.current = false;
                    uploadBlobForTranscode();
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/95 hover:bg-white text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة بالتحويل الكامل</span>
              </button>
              {isPyWebview() && serverLocalPath && (
                <button
                  type="button"
                  onClick={() => window.pywebview?.api.launch_external?.(serverLocalPath)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.1] hover:bg-white/[0.18] border border-white/16 text-zinc-100 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>فتح بمشغل خارجي</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Auto-Activated Embedded Subtitle Notification Badge */}
      {autoSubToast && (
        <div
          dir="rtl"
          className="absolute top-16 left-5 z-[30] pointer-events-none flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#14161c]/90 backdrop-blur-2xl border border-white/[0.14] text-zinc-100 text-xs font-semibold shadow-[0_12px_35px_rgba(0,0,0,0.6)] animate-in fade-in slide-in-from-top-2 duration-200"
        >
          <Subtitles size={15} className="text-zinc-200 shrink-0" />
          <span className="truncate max-w-[340px]">{autoSubToast}</span>
        </div>
      )}

      {/* MX Player-Style Vertical Frosted-Glass Side Meters (Right = Volume, Left = Brightness) */}
      {gestureHud && (
        <div
          data-testid={`player-gesture-hud-${gestureHud.zone}`}
          className={`absolute top-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-center gap-2.5 px-3 py-3.5 rounded-2xl bg-[rgba(34,37,44,0.72)] backdrop-blur-2xl border border-white/[0.18] shadow-[0_16px_45px_rgba(0,0,0,0.65)] transition-opacity duration-150 ${
            gestureHud.zone === 'volume' ? 'right-6 md:right-10' : 'left-6 md:left-10'
          }`}
        >
          {gestureHud.zone === 'volume' ? (
            gestureHud.value === 0 ? (
              <VolumeX size={18} className="text-zinc-200" />
            ) : (
              <Volume2 size={18} className="text-white" />
            )
          ) : (
            <Sun size={18} className="text-white" />
          )}
          <div className="relative w-1.5 h-28 rounded-full bg-white/15 overflow-hidden">
            <div
              className="absolute bottom-0 inset-x-0 rounded-full bg-white transition-all duration-75"
              style={{
                height: `${Math.max(0, Math.min(100, gestureHud.value))}%`,
              }}
            />
          </div>
          <span className="text-[11px] font-bold tabular-nums text-white">
            {gestureHud.value}%
          </span>
        </div>
      )}

      {/* Center Action Flash HUD (Play/Pause renders pure centered icon ONLY, with zero text) */}
      {centerFlash && (
        <div
          data-testid="player-center-flash"
          data-flash-type={centerFlash.type}
          className="absolute inset-0 pointer-events-none flex items-center justify-center z-30"
        >
          {centerFlash.type === 'play' || centerFlash.type === 'pause' ? (
            <div
              className="p-3 bg-transparent border-0 rounded-none flex items-center justify-center text-white/95 animate-in fade-in zoom-in-95 duration-150"
              style={{ filter: 'drop-shadow(0 6px 22px rgba(0, 0, 0, 0.78))' }}
            >
              {centerFlash.type === 'play' ? (
                <Play size={58} className="translate-x-0.5 text-white" fill="currentColor" strokeWidth={1.5} />
              ) : (
                <Pause size={58} className="text-white" fill="currentColor" strokeWidth={1.5} />
              )}
            </div>
          ) : (
            <div className="px-5 py-3.5 rounded-2xl bg-[rgba(30,33,40,0.68)] backdrop-blur-2xl border border-white/[0.16] text-white flex items-center gap-3 shadow-[0_20px_55px_rgba(0,0,0,0.65)] animate-in fade-in zoom-in-95 duration-150">
              {centerFlash.type === 'forward' && <FastForward size={22} className="text-zinc-100" />}
              {centerFlash.type === 'rewind' && <Rewind size={22} className="text-zinc-100" />}
              {centerFlash.type === 'speed' && <Gauge size={22} className="text-zinc-100" />}
              {centerFlash.type === 'snapshot' && <Camera size={22} className="text-zinc-100" />}
              {centerFlash.type === 'volume' && <Volume2 size={22} className="text-zinc-100" />}
              {centerFlash.type === 'next' && <SkipForward size={22} className="text-white" />}
              {centerFlash.type === 'prev' && <SkipBack size={22} className="text-white" />}
              {centerFlash.label && (
                <span className="text-sm md:text-base font-bold tracking-wide">{centerFlash.label}</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Clean Borderless Center Play Icon when Paused & Controls Revealed by Mouse Movement */}
      {!isPlaying && showControls && !centerFlash && !isBuffering && !isUploadingForTranscode && !playbackError && (
        <button
          type="button"
          data-testid="player-center-play-btn"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay('button');
          }}
          aria-label="تشغيل الفيديو"
          className="absolute z-[12] p-3 bg-transparent border-0 rounded-none flex items-center justify-center text-white/95 hover:text-white transition-transform duration-200 hover:scale-110 active:scale-95 cursor-pointer"
          style={{ filter: 'drop-shadow(0 6px 22px rgba(0, 0, 0, 0.72))' }}
        >
          <Play size={54} className="translate-x-0.5 text-white" fill="currentColor" strokeWidth={1.5} />
        </button>
      )}

      {/* Pure Borderless Cinema Subtitle Overlay (Thmanyah Sans Font, Text Only) */}
      {activeSubtitleText && (
        <div
          dir="auto"
          className="absolute inset-x-4 md:inset-x-12 pointer-events-none flex justify-center z-20 transition-all duration-150"
          style={{
            bottom: `${
              showControls ? Math.max(subtitleBottomPx, compact ? 84 : 118) : subtitleBottomPx
            }px`,
          }}
        >
          <p
            data-subtitle-overlay="true"
            className={`max-w-4xl m-0 p-0 bg-transparent border-0 rounded-none shadow-none text-center font-bold leading-relaxed whitespace-pre-line ${subtitleSizeClass}`}
            style={{
              fontFamily: "'Thmanyah Sans', 'IBM Plex Sans Arabic', sans-serif",
              color: subtitleColor,
              backgroundColor: 'transparent',
              textShadow:
                subtitleBgStyle === 'outline'
                  ? '0 2px 10px rgba(0,0,0,1), 0 0 6px #000, -1.5px -1.5px 0 #000, 1.5px -1.5px 0 #000, -1.5px 1.5px 0 #000, 1.5px 1.5px 0 #000'
                  : '0 2px 8px rgba(0,0,0,0.96), 0 0 4px rgba(0,0,0,0.92), -1px -1px 0 rgba(0,0,0,0.88), 1px -1px 0 rgba(0,0,0,0.88), -1px 1px 0 rgba(0,0,0,0.88), 1px 1px 0 rgba(0,0,0,0.88)',
            }}
          >
            {activeSubtitleText}
          </p>
        </div>
      )}

      {/* Top Cinema Header Bar — Clean Minimal Frosted-Grey Glass */}
      {(title || onClose || customHeaderRight) && (
        <div
          dir="rtl"
          data-player-controls="true"
          onMouseEnter={() => {
            isHoveringControlsRef.current = true;
            if (hideTimerRef.current) {
              window.clearTimeout(hideTimerRef.current);
              hideTimerRef.current = null;
            }
          }}
          onMouseLeave={() => {
            isHoveringControlsRef.current = false;
            if (showControls) startControlsHideTimer();
          }}
          className={`absolute top-0 inset-x-0 z-30 px-4 md:px-6 pt-3.5 pb-8 bg-gradient-to-b from-black/80 via-black/35 to-transparent flex items-center justify-between gap-3 transition-all duration-200 ${
            showControls || playbackError ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'
          }`}
        >
          <div className="min-w-0 flex items-center gap-3">
            <div className="min-w-0">
              {title && (
                <div className="text-sm font-bold text-white truncate drop-shadow" dir="auto">
                  {title}
                </div>
              )}
              <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-zinc-300/90 truncate">
                {[
                  subtitle,
                  videoResolutionLabel,
                  activeTrackObj && activeTrackId !== 'off'
                    ? activeTrackObj.source === 'embedded'
                      ? 'ترجمة مدمجة'
                      : 'ترجمة مفعلة'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onExpandToFullscreenModal && !isFullscreenModal && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onExpandToFullscreenModal();
                }}
                className="px-3 py-1.5 rounded-xl bg-[rgba(36,39,46,0.46)] hover:bg-white/[0.18] border border-white/[0.16] text-zinc-100 text-xs font-semibold flex items-center gap-1.5 transition backdrop-blur-xl cursor-pointer"
                aria-label="توسيع لوضع السينما الكامل"
              >
                <Maximize2 size={13} /> سينما كاملة
              </button>
            )}
            {onRevealInExplorer && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void onRevealInExplorer();
                }}
                aria-label="فتح موقع الملف في مدير الملفات"
                data-testid="media-reveal-explorer-btn"
                className="p-2 rounded-xl bg-[rgba(36,39,46,0.52)] hover:bg-white/[0.2] border border-white/[0.16] text-zinc-100 hover:text-white transition backdrop-blur-xl cursor-pointer"
              >
                <FolderOpen size={14} />
              </button>
            )}
            {onOpenVideoEditor && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const vid = mountedVideoRef.current || videoRef.current;
                  if (vid && !vid.paused) {
                    try {
                      vid.pause();
                    } catch {}
                  }
                  onOpenVideoEditor();
                }}
                aria-label="تعديل الفيديو"
                data-testid="album-video-edit-btn"
                className="p-2 rounded-xl bg-[rgba(36,39,46,0.52)] hover:bg-white/[0.2] border border-white/[0.16] text-zinc-100 hover:text-white transition backdrop-blur-xl cursor-pointer"
              >
                <Scissors size={14} />
              </button>
            )}
            {onDeleteMedia && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const vid = mountedVideoRef.current || videoRef.current;
                  setAuthorizedCinemaVideo(null);
                  if (vid) {
                    unregisterCinemaVideoElement(vid, true);
                  }
                  stopAllCinemaVideos();
                  void notifyServerStopMediaStreams();
                  void onDeleteMedia();
                }}
                aria-label="نقل الفيديو إلى سلة المهملات (Delete)"
                data-testid="album-video-trash-btn"
                className="p-2 rounded-xl bg-[rgba(36,39,46,0.52)] hover:bg-rose-500/25 border border-white/[0.16] hover:border-rose-400/40 text-zinc-200 hover:text-rose-200 transition backdrop-blur-xl cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            )}
            {customHeaderRight}
            {onClose && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const vid = mountedVideoRef.current || videoRef.current;
                  setAuthorizedCinemaVideo(null);
                  if (vid) {
                    unregisterCinemaVideoElement(vid, true);
                  }
                  stopAllCinemaVideos();
                  notifyServerStopMediaStreams();
                  onClose();
                }}
                aria-label="رجوع"
                data-testid="player-back-btn"
                className="px-3 py-1.5 rounded-xl bg-[rgba(36,39,46,0.46)] hover:bg-white/[0.18] border border-white/[0.16] text-zinc-100 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition backdrop-blur-xl cursor-pointer"
              >
                <span>رجوع</span>
                <ArrowLeft size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Floating Cinema Control Deck with High-Contrast Scrim */}
      <div
        dir="ltr"
        data-player-controls="true"
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => {
          isHoveringControlsRef.current = true;
          if (hideTimerRef.current) {
            window.clearTimeout(hideTimerRef.current);
            hideTimerRef.current = null;
          }
        }}
        onMouseLeave={() => {
          isHoveringControlsRef.current = false;
          if (showControls) startControlsHideTimer();
        }}
        className={`absolute bottom-0 inset-x-0 z-20 px-3 md:px-6 pb-3 md:pb-5 pt-10 bg-gradient-to-t from-black/85 via-black/35 to-transparent transition-all duration-200 ${
          showControls ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
        }`}
      >
        <div
          data-testid="player-control-deck"
          className="max-w-5xl mx-auto rounded-[20px] bg-[#0e1015]/78 backdrop-blur-xl border border-white/[0.12] px-4 md:px-5 py-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.5)]"
        >
          {/* Timeline Row: Far-Left Elapsed Time · Modern Linear Bar with Vertical Line Marker · Far-Right Toggleable Total/Remaining Time */}
          <div className="flex items-center gap-3.5 mb-2.5">
            <span
              data-testid="player-elapsed-time"
              className="text-[12px] font-semibold tabular-nums text-white shrink-0 min-w-[42px] text-left select-none"
            >
              {formatPlayerTimecode(displayCurrentTime)}
            </span>

            <div
              ref={seekBarRef}
              data-testid="player-seek-bar"
              onPointerDown={handleSeekBarPointerDown}
              onPointerMove={handleSeekBarPointerMove}
              onPointerUp={handleSeekBarPointerUp}
              onPointerCancel={handleSeekBarPointerUp}
              onPointerLeave={() => {
                if (!isSeekingRef.current) setHoverTime(null);
              }}
              className="relative flex-1 py-2 cursor-pointer group/seek touch-none"
            >
              {/* Hover Time Preview Pill */}
              {hoverTime !== null && (
                <div
                  className="absolute -top-8 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-[#14161c]/95 backdrop-blur-xl border border-white/[0.16] text-[11px] font-semibold tabular-nums text-white shadow-xl pointer-events-none"
                  style={{ left: `${Math.max(4, Math.min(96, hoverPercent))}%` }}
                >
                  {formatPlayerTimecode(hoverTime)}
                </div>
              )}

              {/* Base Track */}
              <div className="relative h-[4px] group-hover/seek:h-[6px] bg-white/20 rounded-full transition-all duration-150">
                {/* Buffered Bar */}
                <div
                  className="absolute inset-y-0 left-0 bg-white/30 rounded-full pointer-events-none transition-all"
                  style={{ width: `${bufferedPercent}%` }}
                />

                {/* A-B Loop Highlight */}
                {loopA !== null && effectiveDuration > 0 && (
                  <div
                    className="absolute inset-y-0 bg-white/45 rounded-full pointer-events-none"
                    style={{
                      left: `${(loopA / effectiveDuration) * 100}%`,
                      width: `${(((loopB ?? displayCurrentTime) - loopA) / effectiveDuration) * 100}%`,
                    }}
                  />
                )}

                {/* Played Progress Bar */}
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-white pointer-events-none"
                  style={{
                    width: `${progressPercent}%`,
                  }}
                />

                {/* Modern Sleek Playhead Indicator */}
                <div
                  data-testid="player-playhead-line"
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[3px] h-3.5 group-hover/seek:h-4 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)] transition-all duration-150 pointer-events-none"
                  style={{ left: `${progressPercent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              data-testid="player-duration-toggle"
              onClick={() => setShowRemainingTime((v) => !v)}
              aria-label={showRemainingTime ? 'عرض المدة الكلية للفيديو' : 'عرض الوقت المتبقي من الفيديو'}
              className="text-[12px] font-semibold tabular-nums text-zinc-200 hover:text-white px-1.5 py-0.5 rounded-lg hover:bg-white/[0.1] transition-colors shrink-0 min-w-[46px] text-right cursor-pointer"
            >
              {formatPlayerDurationLabel(displayCurrentTime, effectiveDuration, showRemainingTime)}
            </button>
          </div>

          {/* Control Buttons Row: Transport + Quick Skip + Volume Slider on Left, Subtitles/Speed/Fullscreen/More on Right */}
          <div className="flex items-center justify-between gap-2 text-white">
            {/* Left Transport & Volume Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {showEpisodeNav && (
                <button
                  type="button"
                  data-testid="player-prev-episode"
                  disabled={!hasPrev || !onPrev}
                  onClick={() => {
                    if (hasPrev && onPrev) {
                      triggerFlash('السابق', 'prev');
                      onPrev();
                    }
                  }}
                  aria-label="الفيديو أو الحلقة السابقة"
                  className={`w-8 h-8 rounded-full border flex items-center justify-center transition ${
                    hasPrev && onPrev
                      ? 'bg-white/[0.08] hover:bg-white/[0.18] border-white/[0.14] text-white cursor-pointer'
                      : 'bg-white/[0.04] border-white/[0.08] text-zinc-500 opacity-45 cursor-not-allowed'
                  }`}
                >
                  <SkipBack size={14} />
                </button>
              )}

              <button
                type="button"
                data-testid="player-play-toggle"
                onClick={() => togglePlay('button')}
                aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                className="w-9 h-9 rounded-full bg-white hover:bg-zinc-200 text-zinc-950 flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.4)] transition transform active:scale-95 cursor-pointer shrink-0"
              >
                {isPlaying ? (
                  <Pause size={17} fill="currentColor" />
                ) : (
                  <Play size={17} className="translate-x-[1px]" fill="currentColor" />
                )}
              </button>

              {showEpisodeNav && (
                <button
                  type="button"
                  data-testid="player-next-episode"
                  disabled={!hasNext || !onNext}
                  onClick={() => {
                    if (hasNext && onNext) {
                      triggerFlash('التالي', 'next');
                      onNext();
                    }
                  }}
                  aria-label="الفيديو أو الحلقة التالية"
                  className={`w-8 h-8 rounded-full border flex items-center justify-center transition ${
                    hasNext && onNext
                      ? 'bg-white/[0.08] hover:bg-white/[0.18] border-white/[0.14] text-white cursor-pointer'
                      : 'bg-white/[0.04] border-white/[0.08] text-zinc-500 opacity-45 cursor-not-allowed'
                  }`}
                >
                  <SkipForward size={14} />
                </button>
              )}

              {/* Quick -5s / +5s Skip Buttons */}
              <div className="hidden sm:flex items-center gap-1 ml-1">
                <button
                  type="button"
                  data-testid="player-seek-back-btn"
                  onClick={() => seekRelative(-PLAYER_SEEK_STEP_SECONDS)}
                  aria-label={`رجوع ${PLAYER_SEEK_STEP_SECONDS} ثوانٍ`}
                  className="h-8 px-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.16] border border-white/[0.1] text-zinc-100 flex items-center gap-1 text-[11px] font-mono font-semibold transition cursor-pointer"
                >
                  <Rewind size={13} />
                  <span>-{PLAYER_SEEK_STEP_SECONDS}</span>
                </button>
                <button
                  type="button"
                  data-testid="player-seek-forward-btn"
                  onClick={() => seekRelative(PLAYER_SEEK_STEP_SECONDS)}
                  aria-label={`تقديم ${PLAYER_SEEK_STEP_SECONDS} ثوانٍ`}
                  className="h-8 px-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.16] border border-white/[0.1] text-zinc-100 flex items-center gap-1 text-[11px] font-mono font-semibold transition cursor-pointer"
                >
                  <span>+{PLAYER_SEEK_STEP_SECONDS}</span>
                  <FastForward size={13} />
                </button>
              </div>

              {/* Direct Mute & Interactive Volume Slider */}
              <div className="flex items-center gap-1.5 ml-1 px-2 h-8 rounded-xl bg-white/[0.06] border border-white/[0.1] group/vol">
                <button
                  type="button"
                  data-testid="player-mute-btn"
                  onClick={() => {
                    if (isMuted || volume <= 0.01) {
                      const nextPct = Math.max(20, Math.round((volume > 0.05 ? volume : 0.8) * 100));
                      applyVolumePercent(nextPct);
                    } else {
                      setIsMuted(true);
                      if (videoRef.current) videoRef.current.muted = true;
                      triggerGestureHud('volume', 0);
                    }
                  }}
                  aria-label={isMuted || volume === 0 ? 'إلغاء كتم الصوت (M)' : 'كتم الصوت (M)'}
                  className="text-zinc-200 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  {isMuted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>
                <input
                  type="range"
                  data-testid="player-volume-slider"
                  aria-label="مستوى الصوت"
                  min={0}
                  max={100}
                  value={isMuted ? 0 : Math.round(volume * 100)}
                  onChange={(e) => applyVolumePercent(Number(e.target.value))}
                  className="w-16 sm:w-20 h-1 accent-white bg-white/25 rounded-full cursor-pointer"
                />
              </div>
            </div>

            {/* Right Controls: Subtitles · Speed · Fullscreen · Far-Right More Menu (Each with its own anchored popover above) */}
            <div className="flex items-center gap-1.5">
              {/* Subtitles Trigger + Anchored Popover Directly Above */}
              <div className="relative">
                {activePopover === 'subtitles' && (
                  <div
                    dir="rtl"
                    data-player-controls="true"
                    data-testid="player-popover-subtitles"
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-[calc(100%+48px)] left-1/2 -translate-x-1/2 z-30 w-[320px] sm:w-[360px] max-h-[65vh] overflow-y-auto rounded-[20px] bg-[rgba(24,27,34,0.86)] backdrop-blur-2xl border border-white/[0.15] p-3.5 text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_20px_56px_rgba(0,0,0,0.72)] animate-in fade-in slide-in-from-bottom-2 duration-150 space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-white/[0.1]">
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Subtitles size={14} className="text-zinc-200" />
                        <span>الترجمة</span>
                        {tracks.length > 0 && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-white/[0.1] text-zinc-200 tabular-nums">
                            {tracks.length}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handlePickExternalSubtitle}
                        className="px-2.5 py-1 rounded-xl bg-white/[0.1] hover:bg-white/[0.18] border border-white/[0.14] text-zinc-100 text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Upload size={11} />
                        <span>إضافة ملف</span>
                      </button>
                    </div>

                    {loadingSubtitles && (
                      <div className="text-[11px] text-zinc-300 py-1.5 flex items-center gap-2">
                        <Loader2 size={13} className="animate-spin" />
                        جاري قراءة مسارات الترجمة المدمجة...
                      </div>
                    )}

                    {/* Track Picker */}
                    <div className="space-y-1 max-h-36 overflow-y-auto pl-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          userManuallySelectedTrackRef.current = true;
                          setActiveTrackId('off');
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-right text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                          activeTrackId === 'off'
                            ? 'bg-white text-zinc-950'
                            : 'bg-white/[0.05] hover:bg-white/[0.12] text-zinc-200'
                        }`}
                      >
                        <span>بدون ترجمة</span>
                        {activeTrackId === 'off' && <Check size={14} />}
                      </button>

                      {tracks.map((tr) => (
                        <button
                          type="button"
                          key={tr.id}
                          onClick={() => {
                            userManuallySelectedTrackRef.current = true;
                            setActiveTrackId(tr.id);
                          }}
                          className={`w-full px-3 py-2 rounded-xl text-right text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
                            activeTrackId === tr.id
                              ? 'bg-white text-zinc-950'
                              : 'bg-white/[0.05] hover:bg-white/[0.12] text-zinc-100'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{tr.label}</div>
                            <div
                              className={`text-[10px] mt-0.5 ${
                                activeTrackId === tr.id ? 'text-zinc-600' : 'text-zinc-400'
                              }`}
                            >
                              {tr.source === 'embedded'
                                ? 'مدمجة'
                                : tr.source === 'companion'
                                ? 'ملف مصاحب'
                                : 'ملف خارجي'}
                            </div>
                          </div>
                          {activeTrackId === tr.id && <Check size={14} className="shrink-0" />}
                        </button>
                      ))}

                      {!loadingSubtitles && tracks.length === 0 && (
                        <div className="text-[11px] text-zinc-400 py-2 px-2.5 text-center bg-white/[0.04] rounded-xl">
                          لا توجد ترجمة مدمجة — يمكنك إضافة ملف (.srt / .vtt / .ass)
                        </div>
                      )}
                    </div>

                    {/* Clean Streamlined Subtitle Appearance Card */}
                    <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-2.5 space-y-2.5 text-[11px]">
                      {/* Size Segmented Control */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-zinc-400">الحجم</span>
                        <div className="grid grid-cols-4 gap-1 bg-black/25 p-0.5 rounded-xl">
                          {(
                            [
                              { id: 'sm', label: 'صغير' },
                              { id: 'md', label: 'متوسط' },
                              { id: 'lg', label: 'كبير' },
                              { id: 'xl', label: 'عملاق' },
                            ] as const
                          ).map((sz) => (
                            <button
                              type="button"
                              key={sz.id}
                              onClick={() => setSubtitleFontSize(sz.id)}
                              className={`px-2 py-1 rounded-lg font-semibold transition cursor-pointer ${
                                subtitleFontSize === sz.id
                                  ? 'bg-white text-zinc-950'
                                  : 'text-zinc-300 hover:text-white'
                              }`}
                            >
                              {sz.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Color & Edge */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-zinc-400">اللون والحد</span>
                        <div className="flex items-center gap-1.5">
                          {(
                            [
                              { color: '#ffffff', name: 'أبيض' },
                              { color: '#fef08a', name: 'أصفر' },
                              { color: '#67e8f9', name: 'سماوي' },
                              { color: '#6ee7b7', name: 'زمردي' },
                            ] as const
                          ).map((c) => (
                            <button
                              type="button"
                              key={c.color}
                              onClick={() => setSubtitleColor(c.color)}
                              aria-label={c.name}
                              className={`w-4.5 h-4.5 rounded-full border transition cursor-pointer ${
                                subtitleColor === c.color
                                  ? 'scale-120 border-white ring-2 ring-white/40'
                                  : 'border-white/30'
                              }`}
                              style={{ backgroundColor: c.color }}
                            />
                          ))}
                          <div className="h-3.5 w-[1px] bg-white/15 mx-0.5" />
                          <button
                            type="button"
                            onClick={() =>
                              setSubtitleBgStyle((s) => (s === 'outline' ? 'none' : 'outline'))
                            }
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
                              subtitleBgStyle === 'outline'
                                ? 'bg-white text-zinc-950'
                                : 'bg-white/[0.08] text-zinc-300 hover:text-white'
                            }`}
                          >
                            حدود قوية
                          </button>
                        </div>
                      </div>

                      {/* Sync & Height */}
                      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/[0.07]">
                        <div className="flex items-center justify-between bg-black/20 rounded-xl px-2 py-1">
                          <span className="text-zinc-400 flex items-center gap-1">
                            <Clock size={11} /> توقيت
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSubtitleOffsetSec((s) => Number((s - 0.5).toFixed(1)))}
                              className="w-5 h-5 rounded-md bg-white/[0.08] hover:bg-white/[0.18] text-zinc-100 font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={() => setSubtitleOffsetSec(0)}
                              aria-label="اضغط لإعادة الضبط للصفر"
                              className="font-mono text-[10px] font-bold text-white tabular-nums min-w-[30px] text-center cursor-pointer"
                            >
                              {subtitleOffsetSec > 0 ? `+${subtitleOffsetSec}` : `${subtitleOffsetSec}`}s
                            </button>
                            <button
                              type="button"
                              onClick={() => setSubtitleOffsetSec((s) => Number((s + 0.5).toFixed(1)))}
                              className="w-5 h-5 rounded-md bg-white/[0.08] hover:bg-white/[0.18] text-zinc-100 font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between bg-black/20 rounded-xl px-2 py-1">
                          <span className="text-zinc-400">ارتفاع</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSubtitleBottomPx((p) => Math.max(24, p - 14))}
                              className="w-5 h-5 rounded-md bg-white/[0.08] hover:bg-white/[0.18] text-zinc-100 cursor-pointer"
                            >
                              ↓
                            </button>
                            <span className="font-mono text-[10px] text-white tabular-nums min-w-[28px] text-center">
                              {subtitleBottomPx}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSubtitleBottomPx((p) => Math.min(220, p + 14))}
                              className="w-5 h-5 rounded-md bg-white/[0.08] hover:bg-white/[0.18] text-zinc-100 cursor-pointer"
                            >
                              ↑
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  data-testid="player-subtitles-btn"
                  onClick={() => setActivePopover((p) => (p === 'subtitles' ? 'none' : 'subtitles'))}
                  className={`h-9 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                    activeTrackId !== 'off' || activePopover === 'subtitles'
                      ? 'bg-white/[0.22] border-white/[0.32] text-white'
                      : 'bg-white/[0.1] hover:bg-white/[0.18] border-white/[0.14] text-zinc-100 hover:text-white'
                  }`}
                  aria-label="الترجمات المدمجة والخارجية (C)"
                >
                  <Subtitles size={15} />
                  <span className="hidden md:inline">
                    {activeTrackId !== 'off' ? 'الترجمة مفعلة' : 'الترجمة'}
                  </span>
                  {tracks.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-white/[0.2] text-white text-[10px] font-bold tabular-nums">
                      {tracks.length}
                    </span>
                  )}
                </button>
              </div>

              {/* Speed Selector Trigger + Anchored Popover Directly Above */}
              <div className="relative">
                {activePopover === 'speed' && (
                  <div
                    dir="rtl"
                    data-player-controls="true"
                    data-testid="player-popover-speed"
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-[calc(100%+48px)] left-1/2 -translate-x-1/2 z-30 w-60 rounded-[20px] bg-[rgba(24,27,34,0.86)] backdrop-blur-2xl border border-white/[0.15] p-3.5 text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_20px_56px_rgba(0,0,0,0.72)] animate-in fade-in slide-in-from-bottom-2 duration-150 space-y-2.5"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-white/[0.1]">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Gauge size={13} className="text-zinc-200" />
                        سرعة التشغيل
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => changeSpeed(playbackRate - 0.25)}
                          className="w-6 h-6 rounded-lg bg-white/[0.08] hover:bg-white/[0.18] text-white text-xs font-bold cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-mono text-xs font-bold text-white tabular-nums min-w-[34px] text-center">
                          {playbackRate}x
                        </span>
                        <button
                          type="button"
                          onClick={() => changeSpeed(playbackRate + 0.25)}
                          className="w-6 h-6 rounded-lg bg-white/[0.08] hover:bg-white/[0.18] text-white text-xs font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PLAYBACK_SPEEDS.map((sp) => (
                        <button
                          type="button"
                          key={sp}
                          onClick={() => {
                            changeSpeed(sp);
                            setActivePopover('none');
                          }}
                          className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                            playbackRate === sp
                              ? 'bg-white text-zinc-950 shadow-sm'
                              : 'bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200'
                          }`}
                        >
                          {sp === 1 ? '1x عادي' : `${sp}x`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  data-testid="player-speed-btn"
                  onClick={() => setActivePopover((p) => (p === 'speed' ? 'none' : 'speed'))}
                  className={`h-9 px-3 rounded-full border text-xs font-semibold tabular-nums flex items-center gap-1.5 transition cursor-pointer ${
                    playbackRate !== 1 || activePopover === 'speed'
                      ? 'bg-white/[0.22] border-white/[0.32] text-white'
                      : 'bg-white/[0.1] hover:bg-white/[0.18] border-white/[0.14] text-zinc-100 hover:text-white'
                  }`}
                  aria-label="سرعة التشغيل ([ و ])"
                >
                  <Gauge size={14} />
                  <span>{playbackRate}x</span>
                </button>
              </div>

              {/* Fullscreen Toggle */}
              <button
                type="button"
                data-testid="player-fullscreen-btn"
                onClick={toggleFullscreen}
                aria-label={effectiveFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                className="w-9 h-9 rounded-full bg-white/[0.1] hover:bg-white/[0.18] border border-white/[0.14] text-zinc-100 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                {effectiveFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>

              {/* Far-Right More Menu Trigger + Anchored Popover (More & Studio) Directly Above */}
              {!compact && (
                <div className="relative">
                  {(activePopover === 'more' || activePopover === 'studio') && (
                    <div
                      dir="rtl"
                      data-player-controls="true"
                      data-testid={`player-popover-${activePopover}`}
                      onClick={(e) => e.stopPropagation()}
                      className={`absolute bottom-[calc(100%+48px)] right-0 z-30 ${
                        activePopover === 'more' ? 'w-64' : 'w-[330px] sm:w-[360px]'
                      } max-h-[68vh] overflow-y-auto rounded-[20px] bg-[rgba(24,27,34,0.86)] backdrop-blur-2xl border border-white/[0.15] p-3.5 text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_20px_56px_rgba(0,0,0,0.74)] animate-in fade-in slide-in-from-bottom-2 duration-150`}
                    >
                      {/* MORE TOOLS MENU POPOVER */}
                      {activePopover === 'more' && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-semibold text-zinc-400 px-2 pb-1.5 border-b border-white/[0.1]">
                            أدوات المشغّل
                          </div>
                          <button
                            type="button"
                            data-testid="player-menu-studio"
                            onClick={() => setActivePopover('studio')}
                            className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.14] text-right text-xs font-semibold text-zinc-100 flex items-center justify-between gap-2 transition cursor-pointer"
                          >
                            <span className="flex items-center gap-2.5">
                              <Sliders size={15} className="text-zinc-200" />
                              <span>استوديو الصوت والألوان</span>
                            </span>
                            <span className="flex items-center gap-1.5">
                              {(brightness !== 100 ||
                                contrast !== 100 ||
                                audioBoostPercent > 100 ||
                                ambilightEnabled ||
                                loopA !== null) && (
                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                              )}
                              <ArrowLeft size={12} className="text-zinc-400" />
                            </span>
                          </button>
                          <button
                            type="button"
                            data-testid="player-menu-snapshot"
                            onClick={() => {
                              void captureSnapshot();
                              setActivePopover('none');
                            }}
                            className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.14] text-right text-xs font-semibold text-zinc-100 flex items-center gap-2.5 transition cursor-pointer"
                          >
                            <Camera size={15} className="text-zinc-200" />
                            <span>لقطة شاشة من المشهد</span>
                          </button>
                          <button
                            type="button"
                            data-testid="player-menu-pip"
                            onClick={() => {
                              void togglePiP();
                              setActivePopover('none');
                            }}
                            className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.14] text-right text-xs font-semibold text-zinc-100 flex items-center gap-2.5 transition cursor-pointer"
                          >
                            <MonitorUp size={15} className="text-zinc-200" />
                            <span>النافذة العائمة (PiP)</span>
                          </button>
                        </div>
                      )}

                      {/* STUDIO POPOVER (Audio Booster + Visual EQ + Ambilight Toggle + Aspect + A-B Loop) */}
                      {activePopover === 'studio' && (
                        <div className="space-y-3 text-xs">
                          <div className="flex items-center justify-between border-b border-white/[0.1] pb-2">
                            <button
                              type="button"
                              onClick={() => setActivePopover('more')}
                              className="flex items-center gap-1.5 font-bold text-white hover:text-zinc-200 cursor-pointer"
                            >
                              <ChevronRight size={15} className="text-zinc-300" />
                              <Wand2 size={13} className="text-zinc-200" />
                              <span>استوديو الصوت والألوان</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setBrightness(100);
                                setContrast(100);
                                setSaturation(100);
                                setAspectMode('contain');
                                setMirrored(false);
                                setAmbilightEnabled(false);
                                setLoopA(null);
                                setLoopB(null);
                                applyAudioBoost(100);
                              }}
                              className="px-2 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.15] text-[10.5px] text-zinc-200 flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw size={11} />
                              <span>إعادة ضبط</span>
                            </button>
                          </div>

                          {/* Audio Booster 100% - 300% with Quick Pills */}
                          <div className="p-2.5 rounded-2xl bg-white/[0.05] border border-white/[0.08] space-y-2">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-zinc-100 font-semibold flex items-center gap-1.5">
                                <Volume2 size={13} /> مضخم الصوت
                              </span>
                              <span className="font-mono font-bold text-white tabular-nums">
                                {audioBoostPercent}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={100}
                              max={300}
                              step={10}
                              value={audioBoostPercent}
                              onChange={(e) => applyAudioBoost(Number(e.target.value))}
                              className="w-full accent-white h-1.5 bg-white/15 rounded-lg cursor-pointer"
                            />
                            <div className="grid grid-cols-4 gap-1">
                              {[100, 150, 200, 300].map((lvl) => (
                                <button
                                  key={lvl}
                                  type="button"
                                  onClick={() => applyAudioBoost(lvl)}
                                  className={`py-1 rounded-lg text-[10.5px] font-semibold tabular-nums transition cursor-pointer ${
                                    audioBoostPercent === lvl
                                      ? 'bg-white text-zinc-950'
                                      : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.14]'
                                  }`}
                                >
                                  {lvl}%
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Visual Sliders & Ambilight Toggle */}
                          <div className="p-2.5 rounded-2xl bg-white/[0.05] border border-white/[0.08] space-y-2.5">
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-zinc-300">الإضاءة (الحد الأقصى 100%)</span>
                                <span className="font-mono text-white tabular-nums">{brightness}%</span>
                              </div>
                              <input
                                type="range"
                                data-testid="player-studio-brightness-slider"
                                min={15}
                                max={100}
                                value={brightness}
                                onChange={(e) =>
                                  setBrightness(Math.max(15, Math.min(100, Number(e.target.value))))
                                }
                                className="w-full accent-white h-1.5 bg-white/15 rounded-lg cursor-pointer"
                              />
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-zinc-300">التباين</span>
                                <span className="font-mono text-white tabular-nums">{contrast}%</span>
                              </div>
                              <input
                                type="range"
                                min={60}
                                max={160}
                                value={contrast}
                                onChange={(e) => setContrast(Number(e.target.value))}
                                className="w-full accent-white h-1.5 bg-white/15 rounded-lg cursor-pointer"
                              />
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-zinc-300">تشبع الألوان</span>
                                <span className="font-mono text-white tabular-nums">{saturation}%</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={200}
                                value={saturation}
                                onChange={(e) => setSaturation(Number(e.target.value))}
                                className="w-full accent-white h-1.5 bg-white/15 rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* Cinematic Ambilight Toggle (Moved Here From Top Bar) */}
                            <button
                              type="button"
                              data-testid="player-studio-ambilight-toggle"
                              onClick={() => setAmbilightEnabled((v) => !v)}
                              className="w-full pt-2 mt-1 border-t border-white/[0.08] flex items-center justify-between text-[11.5px] font-semibold text-zinc-100 cursor-pointer"
                            >
                              <span className="flex items-center gap-1.5">
                                <Sparkles size={13} className="text-zinc-200" />
                                <span>إضاءة سينمائية محيطية (Ambilight)</span>
                              </span>
                              <span
                                className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                                  ambilightEnabled ? 'bg-white justify-start' : 'bg-white/15 justify-end'
                                }`}
                              >
                                <span
                                  className={`w-4 h-4 rounded-full transition-colors ${
                                    ambilightEnabled ? 'bg-zinc-950' : 'bg-zinc-300'
                                  }`}
                                />
                              </span>
                            </button>
                          </div>

                          {/* Aspect & A-B Loop Compact Row */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-zinc-400">أبعاد الشاشة</span>
                              <div className="flex items-center gap-1">
                                {(
                                  [
                                    { id: 'contain', label: 'أصلي' },
                                    { id: 'cover', label: 'ملء' },
                                    { id: 'fill', label: 'تمدد' },
                                  ] as const
                                ).map((m) => (
                                  <button
                                    type="button"
                                    key={m.id}
                                    onClick={() => setAspectMode(m.id)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                      aspectMode === m.id
                                        ? 'bg-white text-zinc-950'
                                        : 'bg-white/[0.07] text-zinc-300 hover:bg-white/[0.15]'
                                    }`}
                                  >
                                    {m.label}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => setMirrored((v) => !v)}
                                  className={`p-1.5 rounded-lg cursor-pointer ${
                                    mirrored
                                      ? 'bg-white text-zinc-950'
                                      : 'bg-white/[0.07] text-zinc-300 hover:bg-white/[0.15]'
                                  }`}
                                  aria-label="عكس اتجاه الصورة أفقياً"
                                >
                                  <FlipHorizontal size={13} />
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[11px] text-zinc-400 flex items-center gap-1">
                                <Repeat size={12} /> تكرار (A-B)
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setLoopA(displayCurrentTime)}
                                  className={`px-2 py-1 rounded-lg text-[11px] font-mono font-semibold cursor-pointer ${
                                    loopA !== null
                                      ? 'bg-white text-zinc-950'
                                      : 'bg-white/[0.07] text-zinc-300 hover:bg-white/[0.15]'
                                  }`}
                                >
                                  {loopA !== null ? `A ${formatTime(loopA)}` : 'تحديد A'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (loopA !== null && displayCurrentTime > loopA) {
                                      setLoopB(displayCurrentTime);
                                    }
                                  }}
                                  className={`px-2 py-1 rounded-lg text-[11px] font-mono font-semibold cursor-pointer ${
                                    loopB !== null
                                      ? 'bg-white text-zinc-950'
                                      : 'bg-white/[0.07] text-zinc-300 hover:bg-white/[0.15]'
                                  }`}
                                >
                                  {loopB !== null ? `B ${formatTime(loopB)}` : 'تحديد B'}
                                </button>
                                {(loopA !== null || loopB !== null) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLoopA(null);
                                      setLoopB(null);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-white/[0.1] hover:bg-white/[0.2] text-zinc-200 text-[11px] cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="player-more-menu-btn"
                    onClick={() =>
                      setActivePopover((p) => (p === 'more' || p === 'studio' ? 'none' : 'more'))
                    }
                    aria-label="المزيد من أدوات المشغل"
                    className={`w-9 h-9 rounded-full border flex items-center justify-center transition cursor-pointer ${
                      activePopover === 'more' || activePopover === 'studio'
                        ? 'bg-white/[0.22] border-white/[0.32] text-white'
                        : 'bg-white/[0.1] hover:bg-white/[0.18] border-white/[0.14] text-zinc-100 hover:text-white'
                    }`}
                  >
                    <MoreVertical size={16} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
