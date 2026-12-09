import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildMediaSessionMetadataPayload,
  clampAudioSeekTime,
  resolveAcousticPlaybackCandidates,
  resolveResumeSeekTime,
  resolveUnmutedAudioVolume,
  shouldAllowMediaSessionAudioResume,
  shouldAudioEngineContinueAfterAsyncLoad,
  shouldPersistPlaybackProgress,
} from './nexusLogic.ts';
import { getBrowserFileForUrl, hasActiveCinemaVideoPlayback } from './nativeBridge.ts';

const smtcArtworkDataUrlCache = new Map<string, string>();
let fallbackSmtcArtworkDataUrl = '';

function buildFallbackSmtcArtworkDataUrl(): string {
  if (fallbackSmtcArtworkDataUrl) return fallbackSmtcArtworkDataUrl;
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.beginPath();
    ctx.arc(128, 128, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♪', 128, 134);
    fallbackSmtcArtworkDataUrl = canvas.toDataURL('image/png');
  } catch {
    fallbackSmtcArtworkDataUrl = '';
  }
  return fallbackSmtcArtworkDataUrl;
}

async function resolveSmtcSquarePngDataUrl(rawSrc: string): Promise<string> {
  if (!rawSrc) return buildFallbackSmtcArtworkDataUrl();
  if (rawSrc.startsWith('data:')) return rawSrc;
  const cached = smtcArtworkDataUrlCache.get(rawSrc);
  if (cached) return cached;
  if (typeof document === 'undefined') return rawSrc;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    let settled = false;
    const finish = (out: string) => {
      if (settled) return;
      settled = true;
      resolve(out);
    };
    const timeoutId = window.setTimeout(() => finish(rawSrc), 2500);
    img.onload = () => {
      window.clearTimeout(timeoutId);
      try {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx || !img.naturalWidth || !img.naturalHeight) {
          finish(rawSrc);
          return;
        }
        const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
        const drawW = img.naturalWidth * scale;
        const drawH = img.naturalHeight * scale;
        ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);
        const dataUrl = canvas.toDataURL('image/png');
        if (dataUrl && dataUrl.length > 64) {
          if (smtcArtworkDataUrlCache.size >= 40) {
            const oldest = smtcArtworkDataUrlCache.keys().next().value;
            if (oldest) smtcArtworkDataUrlCache.delete(oldest);
          }
          smtcArtworkDataUrlCache.set(rawSrc, dataUrl);
          finish(dataUrl);
          return;
        }
      } catch {
        // Fallback below
      }
      finish(rawSrc);
    };
    img.onerror = () => {
      window.clearTimeout(timeoutId);
      finish(buildFallbackSmtcArtworkDataUrl() || '');
    };
    img.src = rawSrc;
  });
}

export type AcousticItemKind = 'music' | 'video';
export type AcousticEqPresetId = 'flat' | 'bass' | 'vocal' | 'podcast' | 'night';
export type AcousticRepeatMode = 'off' | 'all' | 'one';

export interface AcousticPlayableItem {
  id: string;
  kind: AcousticItemKind;
  title: string;
  artist: string;
  subtitle?: string;
  url: string;
  originalPath?: string;
  coverUrl?: string;
  format?: string;
  durationSec?: number;
  resumeTime?: number;
  favorite?: boolean;
}

export const ACOUSTIC_EQ_PRESETS: {
  id: AcousticEqPresetId;
  label: string;
  lowDb: number;
  midDb: number;
  highDb: number;
}[] = [
  { id: 'flat', label: 'متوازن', lowDb: 0, midDb: 0, highDb: 0 },
  { id: 'bass', label: 'جهير عميق', lowDb: 6, midDb: -1, highDb: 1.5 },
  { id: 'vocal', label: 'صوت نقي', lowDb: -2, midDb: 4.5, highDb: 2.5 },
  { id: 'podcast', label: 'بودكاست', lowDb: -3.5, midDb: 5.5, highDb: 1 },
  { id: 'night', label: 'ليلي هادئ', lowDb: 2, midDb: -1.5, highDb: -3 },
];

export const ACOUSTIC_SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2] as const;

export interface AcousticAudioEngineApi {
  mediaRef: React.RefObject<HTMLVideoElement | null>;
  currentItem: AcousticPlayableItem | null;
  isPlaying: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  isExpiredLinkError: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  playbackRate: number;
  eqPreset: AcousticEqPresetId;
  shuffle: boolean;
  repeatMode: AcousticRepeatMode;
  sleepTimerRemainingSec: number | null;
  queue: AcousticPlayableItem[];
  playItem: (
    item: AcousticPlayableItem,
    contextList?: AcousticPlayableItem[],
    playOptions?: { startTime?: number }
  ) => void;
  hydrateItem: (
    item: AcousticPlayableItem,
    resumeTimeSec: number,
    durationSec?: number,
    contextList?: AcousticPlayableItem[]
  ) => void;
  togglePlay: () => void;
  pause: () => void;
  playNext: () => void;
  playPrev: () => void;
  seekTo: (seconds: number) => void;
  skipBy: (deltaSec: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  setPlaybackRate: (rate: number) => void;
  setEqPreset: (preset: AcousticEqPresetId) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  setSleepTimerMinutes: (minutes: number | null) => void;
  addToQueue: (item: AcousticPlayableItem) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  sampleSpectrum: (out: Uint8Array) => boolean;
}

export function useAcousticAudioEngine(options?: {
  onTrackStarted?: (item: AcousticPlayableItem, startTimeSec?: number) => void;
  onProgress?: (
    item: AcousticPlayableItem,
    currentTime: number,
    duration: number,
    immediate?: boolean
  ) => void;
}): AcousticAudioEngineApi {
  const mediaRef = useRef<HTMLVideoElement | null>(null);
  const candidatesRef = useRef<string[]>([]);
  const candidateIdxRef = useRef<number>(0);
  const loadTokenRef = useRef<number>(0);
  const pendingSeekSecRef = useRef<number | null>(null);
  const lastSavedSecRef = useRef<number>(-1);
  const lastNonZeroVolumeRef = useRef<number>(0.85);
  const audioGraphRef = useRef<{
    ctx: AudioContext;
    source: MediaElementAudioSourceNode;
    low: BiquadFilterNode;
    mid: BiquadFilterNode;
    high: BiquadFilterNode;
    analyser: AnalyserNode;
  } | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const [currentItem, setCurrentItem] = useState<AcousticPlayableItem | null>(null);
  const [playlist, setPlaylist] = useState<AcousticPlayableItem[]>([]);
  const [queue, setQueue] = useState<AcousticPlayableItem[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExpiredLinkError, setIsExpiredLinkError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [eqPreset, setEqPresetState] = useState<AcousticEqPresetId>('flat');
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<AcousticRepeatMode>('off');
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState<number | null>(null);

  const stateRef = useRef({
    currentItem,
    playlist,
    queue,
    shuffle,
    repeatMode,
    playbackRate,
    volume,
    muted,
    eqPreset,
    currentTime,
    duration,
  });
  stateRef.current = {
    currentItem,
    playlist,
    queue,
    shuffle,
    repeatMode,
    playbackRate,
    volume,
    muted,
    eqPreset,
    currentTime,
    duration,
  };

  const isPausedRef = useRef<boolean>(true);

  const ensureAudioGraph = useCallback(() => {
    if (audioGraphRef.current) return audioGraphRef.current;
    const el = mediaRef.current;
    if (!el || typeof window === 'undefined') return null;
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return null;
    try {
      const ctx = new AudioCtxCtor();
      const source = ctx.createMediaElementSource(el);
      const low = ctx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 140;

      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1200;
      mid.Q.value = 1.1;

      const high = ctx.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = 6500;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;

      source.connect(low);
      low.connect(mid);
      mid.connect(high);
      high.connect(analyser);
      analyser.connect(ctx.destination);

      const graph = { ctx, source, low, mid, high, analyser };
      audioGraphRef.current = graph;
      return graph;
    } catch {
      return null;
    }
  }, []);

  const applyEqPresetToGraph = useCallback(
    (preset: AcousticEqPresetId) => {
      const spec = ACOUSTIC_EQ_PRESETS.find((p) => p.id === preset) || ACOUSTIC_EQ_PRESETS[0];
      const graph = audioGraphRef.current || (preset !== 'flat' ? ensureAudioGraph() : null);
      if (!graph) return;
      try {
        if (graph.ctx.state === 'suspended') {
          void graph.ctx.resume().catch(() => {});
        }
        const now = graph.ctx.currentTime;
        graph.low.gain.setTargetAtTime(spec.lowDb, now, 0.04);
        graph.mid.gain.setTargetAtTime(spec.midDb, now, 0.04);
        graph.high.gain.setTargetAtTime(spec.highDb, now, 0.04);
      } catch {
        // ignore audio context timing edge cases
      }
    },
    [ensureAudioGraph]
  );

  useEffect(() => {
    return () => {
      const graph = audioGraphRef.current;
      audioGraphRef.current = null;
      if (graph) {
        try {
          void graph.ctx.close().catch(() => {});
        } catch {}
      }
    };
  }, []);

  const applyCandidateUrl = useCallback((el: HTMLVideoElement, url: string, token: number) => {
    if (
      !shouldAudioEngineContinueAfterAsyncLoad({
        currentToken: loadTokenRef.current,
        loadToken: token,
        isPaused: isPausedRef.current,
        hasActiveCinemaVideo: hasActiveCinemaVideoPlayback(),
      })
    ) {
      try {
        el.pause();
      } catch {}
      setIsPlaying(false);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    setIsExpiredLinkError(false);
    try {
      el.src = url;
      el.load();
      el.volume = stateRef.current.muted ? 0 : stateRef.current.volume;
      el.playbackRate = stateRef.current.playbackRate;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (
              !shouldAudioEngineContinueAfterAsyncLoad({
                currentToken: loadTokenRef.current,
                loadToken: token,
                isPaused: isPausedRef.current,
                hasActiveCinemaVideo: hasActiveCinemaVideoPlayback(),
              })
            ) {
              try {
                el.pause();
              } catch {}
              setIsPlaying(false);
              setIsLoading(false);
              return;
            }
            setIsPlaying(true);
            setIsLoading(false);
          })
          .catch((err) => {
            if (loadTokenRef.current !== token) return;
            // Ignore AbortError caused by rapid track switching; MediaError is handled in onError
            if (err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError') {
              return;
            }
            setIsPlaying(false);
            setIsLoading(false);
          });
      }
    } catch {
      if (loadTokenRef.current !== token) return;
      setErrorMessage('تعذر تشغيل هذا الملف الصوتي');
      setIsPlaying(false);
      setIsLoading(false);
    }
  }, []);

  const loadAndPlay = useCallback(
    (item: AcousticPlayableItem, startTimeSec = 0) => {
      const el = mediaRef.current;
      isPausedRef.current = false;
      const token = ++loadTokenRef.current;
      const { candidates, isExpiredBlob } = resolveAcousticPlaybackCandidates(
        item,
        (blobUrl) => Boolean(getBrowserFileForUrl(blobUrl))
      );

      candidatesRef.current = candidates;
      candidateIdxRef.current = 0;

      const safeStart = resolveResumeSeekTime(startTimeSec, item.durationSec);
      pendingSeekSecRef.current = safeStart > 0.5 ? safeStart : null;
      lastSavedSecRef.current = safeStart > 0.5 ? Math.floor(safeStart) : -1;

      setCurrentItem(item);
      setErrorMessage(null);
      setIsExpiredLinkError(false);
      setCurrentTime(safeStart);
      setDuration(item.durationSec || 0);
      optionsRef.current?.onTrackStarted?.(item, safeStart);

      if (!el) return;

      if (isExpiredBlob) {
        try {
          el.pause();
          el.removeAttribute('src');
          el.load();
        } catch {}
        setIsExpiredLinkError(true);
        setErrorMessage(
          'انتهت صلاحية الرابط المؤقت لهذا الملف — اضغط «ربط مجلد» لربط مجلد الموسيقى بشكل دائم'
        );
        setIsPlaying(false);
        setIsLoading(false);
        return;
      }

      const firstUrl = candidates[0];
      if (!firstUrl) {
        setErrorMessage('مسار الملف الصوتي غير متاح حالياً');
        setIsPlaying(false);
        setIsLoading(false);
        return;
      }

      applyCandidateUrl(el, firstUrl, token);
    },
    [applyCandidateUrl]
  );

  const hydrateItem = useCallback(
    (
      item: AcousticPlayableItem,
      resumeTimeSec: number,
      durationSec?: number,
      contextList?: AcousticPlayableItem[]
    ) => {
      const { candidates, isExpiredBlob } = resolveAcousticPlaybackCandidates(
        item,
        (blobUrl) => Boolean(getBrowserFileForUrl(blobUrl))
      );
      candidatesRef.current = candidates;
      candidateIdxRef.current = 0;

      const resolvedDuration =
        Number.isFinite(durationSec) && (durationSec || 0) > 0
          ? Number(durationSec)
          : item.durationSec || 0;
      const safeResume = resolveResumeSeekTime(resumeTimeSec, resolvedDuration);

      pendingSeekSecRef.current = safeResume > 0.5 ? safeResume : null;
      lastSavedSecRef.current = Math.floor(safeResume);

      if (contextList && contextList.length > 0) {
        setPlaylist(contextList);
      }
      setCurrentItem(item);
      setCurrentTime(safeResume);
      setDuration(resolvedDuration);
      setIsPlaying(false);
      setIsLoading(false);
      setErrorMessage(null);
      setIsExpiredLinkError(isExpiredBlob);
    },
    []
  );

  const playItem = useCallback(
    (
      item: AcousticPlayableItem,
      contextList?: AcousticPlayableItem[],
      playOptions?: { startTime?: number }
    ) => {
      if (contextList && contextList.length > 0) {
        setPlaylist(contextList);
      }
      const cur = stateRef.current.currentItem;
      const isSameHydratedUnloaded =
        cur &&
        cur.id === item.id &&
        mediaRef.current &&
        !mediaRef.current.src &&
        pendingSeekSecRef.current !== null &&
        playOptions?.startTime === undefined;
      const startTime =
        playOptions?.startTime !== undefined
          ? playOptions.startTime
          : isSameHydratedUnloaded
          ? pendingSeekSecRef.current || 0
          : 0;
      loadAndPlay(item, startTime);
    },
    [loadAndPlay]
  );

  const pause = useCallback(() => {
    isPausedRef.current = true;
    loadTokenRef.current += 1;
    const el = mediaRef.current;
    if (el) {
      el.pause();
    }
    setIsPlaying(false);
    setIsLoading(false);
  }, []);

  const togglePlay = useCallback(() => {
    const el = mediaRef.current;
    const cur = stateRef.current.currentItem;
    if (!el || !cur) return;
    if (!el.paused) {
      isPausedRef.current = true;
      loadTokenRef.current += 1;
      el.pause();
      setIsPlaying(false);
      setIsLoading(false);
    } else {
      isPausedRef.current = false;
      if (!el.src) {
        const resumeFrom =
          pendingSeekSecRef.current !== null
            ? pendingSeekSecRef.current
            : stateRef.current.currentTime;
        loadAndPlay(cur, resumeFrom);
        return;
      }
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [loadAndPlay]);

  const playNext = useCallback(() => {
    const { queue: q, playlist: list, currentItem: cur, shuffle: isShuffle, repeatMode: rep } =
      stateRef.current;

    if (q.length > 0) {
      const [nextFromQueue, ...rest] = q;
      setQueue(rest);
      loadAndPlay(nextFromQueue, 0);
      return;
    }

    if (!list.length) {
      if (cur && rep === 'one') {
        loadAndPlay(cur, 0);
      }
      return;
    }

    const curIdx = cur ? list.findIndex((i) => i.id === cur.id) : -1;
    if (isShuffle && list.length > 1) {
      let nextIdx = curIdx;
      while (nextIdx === curIdx) {
        nextIdx = Math.floor(Math.random() * list.length);
      }
      loadAndPlay(list[nextIdx], 0);
      return;
    }

    const nextIdx = curIdx + 1;
    if (nextIdx < list.length) {
      loadAndPlay(list[nextIdx], 0);
    } else if (rep === 'all') {
      loadAndPlay(list[0], 0);
    } else {
      setIsPlaying(false);
    }
  }, [loadAndPlay]);

  const playPrev = useCallback(() => {
    const el = mediaRef.current;
    if (el && el.currentTime > 4) {
      el.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    const { playlist: list, currentItem: cur } = stateRef.current;
    if (!list.length || !cur) return;
    const curIdx = list.findIndex((i) => i.id === cur.id);
    if (curIdx > 0) {
      loadAndPlay(list[curIdx - 1], 0);
    } else {
      loadAndPlay(list[list.length - 1], 0);
    }
  }, [loadAndPlay]);

  const seekTo = useCallback((seconds: number) => {
    const el = mediaRef.current;
    const cur = stateRef.current.currentItem;
    const fallbackDur = stateRef.current.duration || cur?.durationSec || 0;
    const maxDur =
      el && Number.isFinite(el.duration) && el.duration > 0 ? el.duration : fallbackDur;
    const clamped = clampAudioSeekTime(seconds, maxDur);

    if (!el || !el.src) {
      pendingSeekSecRef.current = clamped;
      setCurrentTime(clamped);
      lastSavedSecRef.current = Math.floor(clamped);
      if (cur) {
        optionsRef.current?.onProgress?.(cur, clamped, maxDur || 0, true);
      }
      return;
    }

    try {
      el.currentTime = clamped;
      setCurrentTime(clamped);
      lastSavedSecRef.current = Math.floor(clamped);
      if (cur) {
        optionsRef.current?.onProgress?.(cur, clamped, maxDur || 0, true);
      }
    } catch {
      // Ignore seek error on non-seekable live transcode stream
    }
  }, []);

  const skipBy = useCallback(
    (deltaSec: number) => {
      const el = mediaRef.current;
      const baseTime = el && el.src ? el.currentTime || 0 : stateRef.current.currentTime;
      seekTo(baseTime + deltaSec);
    },
    [seekTo]
  );

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    if (clamped > 0) {
      lastNonZeroVolumeRef.current = clamped;
    }
    setVolumeState(clamped);
    setMuted(clamped === 0);
    if (mediaRef.current) {
      mediaRef.current.volume = clamped;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const nextMuted = !prev;
      if (nextMuted) {
        if (stateRef.current.volume > 0) {
          lastNonZeroVolumeRef.current = stateRef.current.volume;
        }
        if (mediaRef.current) {
          mediaRef.current.volume = 0;
        }
      } else {
        const restoredVol = resolveUnmutedAudioVolume(
          stateRef.current.volume,
          lastNonZeroVolumeRef.current
        );
        if (stateRef.current.volume !== restoredVol) {
          setVolumeState(restoredVol);
        }
        if (mediaRef.current) {
          mediaRef.current.volume = restoredVol;
        }
      }
      return nextMuted;
    });
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (mediaRef.current) {
      mediaRef.current.playbackRate = rate;
    }
  }, []);

  const setEqPreset = useCallback(
    (preset: AcousticEqPresetId) => {
      setEqPresetState(preset);
      applyEqPresetToGraph(preset);
    },
    [applyEqPresetToGraph]
  );

  const toggleShuffle = useCallback(() => setShuffle((v) => !v), []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const setSleepTimerMinutes = useCallback((minutes: number | null) => {
    if (!minutes || minutes <= 0) {
      setSleepTimerRemainingSec(null);
      return;
    }
    setSleepTimerRemainingSec(Math.round(minutes * 60));
  }, []);

  const addToQueue = useCallback((item: AcousticPlayableItem) => {
    setQueue((prev) => [...prev, item]);
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const clearQueue = useCallback(() => setQueue([]), []);

  const sampleSpectrum = useCallback(
    (out: Uint8Array): boolean => {
      if (!out || out.length === 0) return false;
      const el = mediaRef.current;
      if (!el || el.paused || !el.src) return false;
      const graph = audioGraphRef.current || ensureAudioGraph();
      if (!graph) return false;
      try {
        if (graph.ctx.state === 'suspended') {
          void graph.ctx.resume().catch(() => {});
        }
        const bins = new Uint8Array(graph.analyser.frequencyBinCount);
        graph.analyser.getByteFrequencyData(bins);
        const count = Math.min(out.length, bins.length);
        for (let i = 0; i < count; i++) {
          out[i] = bins[i];
        }
        return true;
      } catch {
        return false;
      }
    },
    [ensureAudioGraph]
  );

  // Bind HTMLMediaElement events with automatic fallback to audio transcoding & exact position saving
  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;

    const applyPendingSeekIfReady = () => {
      const target = pendingSeekSecRef.current;
      if (target === null || target <= 0.5) return;
      const safeTarget = resolveResumeSeekTime(target, el.duration);
      try {
        el.currentTime = safeTarget;
        setCurrentTime(safeTarget);
        pendingSeekSecRef.current = null;
      } catch {
        // Retry on canplay if metadata seek wasn't ready yet
      }
    };

    const onTimeUpdate = () => {
      const nowSec = el.currentTime || 0;
      const prevSec = stateRef.current.currentTime;
      if (
        Math.floor(nowSec) !== Math.floor(prevSec) ||
        Math.abs(nowSec - prevSec) >= 1.25
      ) {
        setCurrentTime(Math.floor(nowSec));
      }
      const cur = stateRef.current.currentItem;
      if (cur && shouldPersistPlaybackProgress(nowSec, lastSavedSecRef.current, 5)) {
        lastSavedSecRef.current = Math.floor(nowSec);
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : cur.durationSec || 0;
        optionsRef.current?.onProgress?.(cur, nowSec, dur, false);
      }
    };
    const onLoadedMetadata = () => {
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
      if (dur > 0) {
        setDuration(dur);
      }
      applyPendingSeekIfReady();
      const cur = stateRef.current.currentItem;
      if (cur && dur > 0) {
        optionsRef.current?.onProgress?.(
          cur,
          el.currentTime || pendingSeekSecRef.current || 0,
          dur,
          false
        );
      }
      setIsLoading(false);
    };
    const onCanPlay = () => {
      applyPendingSeekIfReady();
    };
    const onPlay = () => {
      setIsPlaying(true);
      setIsLoading(false);
      setErrorMessage(null);
      if (audioGraphRef.current) {
        if (audioGraphRef.current.ctx.state === 'suspended') {
          void audioGraphRef.current.ctx.resume().catch(() => {});
        }
      } else if (stateRef.current.eqPreset !== 'flat') {
        applyEqPresetToGraph(stateRef.current.eqPreset);
      }
    };
    const onPause = () => {
      setIsPlaying(false);
      const cur = stateRef.current.currentItem;
      const nowSec = el.currentTime || 0;
      if (cur && nowSec > 0.5) {
        lastSavedSecRef.current = Math.floor(nowSec);
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : cur.durationSec || 0;
        optionsRef.current?.onProgress?.(cur, nowSec, dur, true);
      }
    };
    const onEnded = () => {
      if (isPausedRef.current || hasActiveCinemaVideoPlayback()) {
        setIsPlaying(false);
        return;
      }
      if (stateRef.current.repeatMode === 'one' && stateRef.current.currentItem) {
        el.currentTime = 0;
        el.play().catch(() => {});
        return;
      }
      playNext();
    };
    const onError = () => {
      if (!stateRef.current.currentItem) return;
      if (isPausedRef.current || hasActiveCinemaVideoPlayback()) {
        setIsLoading(false);
        setIsPlaying(false);
        return;
      }

      // Try next fallback candidate (e.g. /api/stream-audio-transcode) automatically
      const nextIdx = candidateIdxRef.current + 1;
      if (nextIdx < candidatesRef.current.length) {
        candidateIdxRef.current = nextIdx;
        const fallbackUrl = candidatesRef.current[nextIdx];
        applyCandidateUrl(el, fallbackUrl, loadTokenRef.current);
        return;
      }

      setIsLoading(false);
      setIsPlaying(false);
      setErrorMessage('تعذر تشغيل الملف الصوتي — تأكد من وجود الملف أو صيغته');
    };

    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('loadedmetadata', onLoadedMetadata);
    el.addEventListener('canplay', onCanPlay);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);

    return () => {
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
      el.removeEventListener('canplay', onCanPlay);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };
  }, [playNext, applyCandidateUrl, applyEqPresetToGraph]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepTimerRemainingSec === null) return;
    if (sleepTimerRemainingSec <= 0) {
      pause();
      setSleepTimerRemainingSec(null);
      return;
    }
    const timer = window.setInterval(() => {
      setSleepTimerRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          pause();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepTimerRemainingSec, pause]);

  // Windows 11 System Media Transport Controls (SMTC) metadata, thumbnail artwork, and transport buttons
  const smtcItemNonceRef = useRef<number>(0);

  const syncWindowsMediaSession = useCallback(
    (item: AcousticPlayableItem | null, playingState: boolean) => {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
      const ms = navigator.mediaSession;
      try {
        ms.playbackState = item ? (playingState ? 'playing' : 'paused') : 'none';
      } catch {
        // ignore unsupported browser
      }

      if (!item) {
        try {
          ms.metadata = null;
        } catch {
          // ignore
        }
        return;
      }

      const origin =
        typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
      const payload = buildMediaSessionMetadataPayload(item, origin);
      if (!payload) return;

      const applyMeta = (artSrc: string, artType?: string) => {
        if (typeof MediaMetadata === 'undefined') return;
        const artwork = artSrc
          ? [{ src: artSrc, sizes: '256x256', ...(artType ? { type: artType } : {}) }]
          : [];
        try {
          ms.metadata = new MediaMetadata({
            title: payload.title,
            artist: payload.artist,
            album: payload.album,
            artwork,
          });
        } catch {
          // ignore
        }
      };

      const cachedArt = payload.artworkSrc ? smtcArtworkDataUrlCache.get(payload.artworkSrc) : '';
      if (cachedArt) {
        applyMeta(cachedArt, 'image/png');
        return;
      }

      // Apply immediate metadata right away so track name appears instantly, then upgrade to square PNG artwork
      applyMeta(payload.artworkSrc || buildFallbackSmtcArtworkDataUrl());

      const nonce = ++smtcItemNonceRef.current;
      void resolveSmtcSquarePngDataUrl(payload.artworkSrc).then((pngDataUrl) => {
        if (smtcItemNonceRef.current !== nonce) return;
        if (stateRef.current.currentItem?.id !== item.id) return;
        if (pngDataUrl) {
          applyMeta(pngDataUrl, pngDataUrl.startsWith('data:image/png') ? 'image/png' : undefined);
        }
      });
    },
    []
  );

  useEffect(() => {
    syncWindowsMediaSession(currentItem, isPlaying);
  }, [currentItem, isPlaying, syncWindowsMediaSession]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const bind = (
      action: MediaSessionAction,
      handler: ((details: MediaSessionActionDetails) => void) | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // ignore unsupported action on older engines
      }
    };

    bind('play', () => {
      const cur = stateRef.current.currentItem;
      if (
        !shouldAllowMediaSessionAudioResume({
          hasCurrentItem: Boolean(cur),
          hasActiveCinemaVideo: hasActiveCinemaVideoPlayback(),
        })
      ) {
        return;
      }
      const el = mediaRef.current;
      if (el && el.paused) {
        togglePlay();
      }
    });
    bind('pause', () => pause());
    bind('stop', () => {
      pause();
      seekTo(0);
    });
    bind('previoustrack', () => {
      if (hasActiveCinemaVideoPlayback()) return;
      playPrev();
    });
    bind('nexttrack', () => {
      if (hasActiveCinemaVideoPlayback()) return;
      playNext();
    });
    bind('seekbackward', (details) => skipBy(-(details?.seekOffset || 10)));
    bind('seekforward', (details) => skipBy(details?.seekOffset || 10));
    bind('seekto', (details) => {
      if (typeof details?.seekTime === 'number' && Number.isFinite(details.seekTime)) {
        seekTo(details.seekTime);
      }
    });

    return () => {
      bind('play', null);
      bind('pause', null);
      bind('stop', null);
      bind('previoustrack', null);
      bind('nexttrack', null);
      bind('seekbackward', null);
      bind('seekforward', null);
      bind('seekto', null);
    };
  }, [togglePlay, pause, playPrev, playNext, seekTo, skipBy]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (typeof ms.setPositionState !== 'function') return;
    if (!currentItem || !Number.isFinite(duration) || duration <= 0) return;
    try {
      ms.setPositionState({
        duration,
        playbackRate: Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1,
        position: Math.max(0, Math.min(duration, Number.isFinite(currentTime) ? currentTime : 0)),
      });
    } catch {
      // ignore invalid position edge cases
    }
  }, [currentItem, duration, currentTime, playbackRate]);

  return {
    mediaRef,
    currentItem,
    isPlaying,
    isLoading,
    errorMessage,
    isExpiredLinkError,
    currentTime,
    duration,
    volume,
    muted,
    playbackRate,
    eqPreset,
    shuffle,
    repeatMode,
    sleepTimerRemainingSec,
    queue,
    playItem,
    hydrateItem,
    togglePlay,
    pause,
    playNext,
    playPrev,
    seekTo,
    skipBy,
    setVolume,
    toggleMute,
    setPlaybackRate,
    setEqPreset,
    toggleShuffle,
    cycleRepeatMode,
    setSleepTimerMinutes,
    addToQueue,
    removeFromQueue,
    clearQueue,
    sampleSpectrum,
  };
}
