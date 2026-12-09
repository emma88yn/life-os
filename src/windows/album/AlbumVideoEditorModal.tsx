import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  Eye,
  FlipHorizontal2,
  Gauge,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  Scissors,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MediaItem } from '../../types/nexus.ts';
import {
  computeAspectCropBox,
  computeEditedVideoOutputDuration,
  computeVideoPixelCrop,
  formatPreciseVideoTimecode,
  FULL_FRAME_VIDEO_CROP,
  hasRealFilesystemPath,
  isFullFrameVideoCrop,
  normalizeVideoRotation,
  planVideoEditMode,
  resizeVideoCropRect,
  resolvePlayableVideoUrl,
  type PhotoCropPresetId,
  type VideoCropDragHandle,
  type VideoEditCropRect,
  type VideoRotationDegrees,
} from '../../utils/nexusLogic.ts';
import {
  notifyServerStopMediaStreams,
  saveEditedVideoFile,
  setAuthorizedCinemaVideo,
  setCinemaSessionActive,
  stopAllCinemaVideos,
  teardownVideoElement,
} from '../../utils/nativeBridge.ts';

export interface AlbumVideoEditorModalProps {
  videoUrl: string;
  originalPath?: string;
  title: string;
  albumItem?: MediaItem | null;
  onClose: () => void;
  onSavedOverwrite?: (updated: {
    savedPath: string;
    url: string;
    thumbnailUrl?: string;
    fileName: string;
    folderName: string;
    fileSize: string;
    width: number;
    height: number;
    durationSec: number;
    dateTaken: string;
  }) => void;
  onSavedCopy?: (created: MediaItem) => void;
}

const VIDEO_CROP_PRESETS: Array<{ id: PhotoCropPresetId; label: string; ratio: number | null }> = [
  { id: 'original', label: 'الأصل', ratio: null },
  { id: 'free', label: 'حر', ratio: null },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
];

const SPEED_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
const FILMSTRIP_FRAME_COUNT = 10;

export const AlbumVideoEditorModal: React.FC<AlbumVideoEditorModalProps> = ({
  videoUrl,
  originalPath,
  title,
  albumItem,
  onClose,
  onSavedOverwrite,
  onSavedCopy,
}) => {
  const [useTranscodeFallback, setUseTranscodeFallback] = useState<boolean>(false);
  const [videoCodecError, setVideoCodecError] = useState<boolean>(false);
  const [videoHasPaintedFrame, setVideoHasPaintedFrame] = useState<boolean>(false);

  const playableSrc = useMemo(
    () =>
      resolvePlayableVideoUrl(
        videoUrl,
        originalPath,
        useTranscodeFallback ? 'transcode' : 'direct'
      ) || videoUrl,
    [videoUrl, originalPath, useTranscodeFallback]
  );

  const hasLocalDiskVideo = Boolean(originalPath && hasRealFilesystemPath(originalPath));

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoWrapRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);

  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [stageMode, setStageMode] = useState<'edit' | 'preview'>('edit');
  const [videoDims, setVideoDims] = useState<{ width: number; height: number }>({
    width: albumItem?.width || 0,
    height: albumItem?.height || 0,
  });

  // Trim, Crop, Transform, Speed & Audio states
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(0);
  const [speed, setSpeed] = useState<number>(1);
  const [cropPreset, setCropPreset] = useState<PhotoCropPresetId>('original');
  const [cropRect, setCropRect] = useState<VideoEditCropRect>(FULL_FRAME_VIDEO_CROP);
  const [rotation, setRotation] = useState<VideoRotationDegrees>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [muteAudio, setMuteAudio] = useState<boolean>(false);
  const [preciseTrim, setPreciseTrim] = useState<boolean>(true);
  const [dateMode, setDateMode] = useState<'preserve_original' | 'today'>('preserve_original');

  // Filmstrip thumbnails extracted locally for visual timeline scrubbing
  const [filmstripFrames, setFilmstripFrames] = useState<string[]>([]);

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [savingMode, setSavingMode] = useState<'copy' | 'overwrite' | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const cropDragRef = useRef<{
    handle: VideoCropDragHandle;
    startX: number;
    startY: number;
    startRect: VideoEditCropRect;
    boxW: number;
    boxH: number;
    lockedRatio: number | null;
  } | null>(null);

  const timelineDragRef = useRef<'start' | 'end' | 'playhead' | null>(null);

  // Pause background cinema videos on open; authorize preview video for global media arbiter; teardown cleanly on unmount
  useEffect(() => {
    stopAllCinemaVideos(videoRef.current, { pauseAudioEngine: true });
    setCinemaSessionActive(true);
    if (videoRef.current) {
      setAuthorizedCinemaVideo(videoRef.current);
    }
    return () => {
      setAuthorizedCinemaVideo(null);
      setCinemaSessionActive(false);
      if (videoRef.current) {
        teardownVideoElement(videoRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!videoCodecError && videoRef.current) {
      setCinemaSessionActive(true);
      setAuthorizedCinemaVideo(videoRef.current);
    }
  }, [playableSrc, videoCodecError]);

  // Probe dimensions/duration via server fallback if video metadata hasn't populated yet
  useEffect(() => {
    if (!originalPath) return;
    let cancelled = false;
    fetch(`/api/media-probe?path=${encodeURIComponent(originalPath)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((probe) => {
        if (cancelled || !probe) return;
        const d = Number(probe.durationSec ?? probe.duration ?? 0);
        const w = Number(probe.width || 0);
        const h = Number(probe.height || 0);
        if (w > 0 && h > 0) {
          setVideoDims((prev) => (prev.width > 0 ? prev : { width: w, height: h }));
        }
        if (Number.isFinite(d) && d > 0) {
          setDuration((prev) => (prev > 0 ? prev : d));
          setTrimEnd((prev) => (prev > 0 ? prev : d));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [originalPath]);

  // Extract visual filmstrip frames for the trim timeline (FFmpeg-backed for all local codecs, canvas fallback for blobs)
  useEffect(() => {
    if (duration <= 0.15) return;
    if (hasLocalDiskVideo && originalPath) {
      const encoded = encodeURIComponent(originalPath);
      const urls: string[] = [];
      for (let i = 0; i < FILMSTRIP_FRAME_COUNT; i++) {
        const targetT = Math.min(
          Math.max(0.05, duration - 0.08),
          ((i + 0.5) / FILMSTRIP_FRAME_COUNT) * duration
        );
        urls.push(`/api/video-frame?path=${encoded}&time=${targetT.toFixed(2)}&w=180`);
      }
      setFilmstripFrames(urls);
      return;
    }
    if (!playableSrc) return;
    let cancelled = false;
    const sampler = document.createElement('video');
    sampler.muted = true;
    sampler.playsInline = true;
    sampler.preload = 'auto';
    sampler.crossOrigin = 'anonymous';
    sampler.src = playableSrc;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    const cleanupSampler = () => {
      try {
        sampler.pause();
        sampler.removeAttribute('src');
        sampler.load();
      } catch {}
    };

    const run = async () => {
      try {
        await new Promise<void>((resolve, reject) => {
          const onReady = () => {
            sampler.removeEventListener('loadeddata', onReady);
            sampler.removeEventListener('error', onErr);
            resolve();
          };
          const onErr = () => {
            sampler.removeEventListener('loadeddata', onReady);
            sampler.removeEventListener('error', onErr);
            reject(new Error('sampler load error'));
          };
          sampler.addEventListener('loadeddata', onReady, { once: true });
          sampler.addEventListener('error', onErr, { once: true });
          setTimeout(() => reject(new Error('sampler timeout')), 4500);
        });

        if (cancelled || !ctx) return;
        const vw = sampler.videoWidth || 320;
        const vh = sampler.videoHeight || 180;
        const thumbH = 56;
        const thumbW = Math.max(48, Math.min(120, Math.round((vw / Math.max(1, vh)) * thumbH)));
        canvas.width = thumbW;
        canvas.height = thumbH;

        const frames: string[] = [];
        for (let i = 0; i < FILMSTRIP_FRAME_COUNT; i++) {
          if (cancelled) break;
          const targetT = Math.min(
            Math.max(0.02, duration - 0.05),
            ((i + 0.5) / FILMSTRIP_FRAME_COUNT) * duration
          );
          await new Promise<void>((resolve) => {
            let settled = false;
            const done = () => {
              if (settled) return;
              settled = true;
              sampler.removeEventListener('seeked', done);
              resolve();
            };
            sampler.addEventListener('seeked', done, { once: true });
            try {
              sampler.currentTime = targetT;
            } catch {
              done();
            }
            setTimeout(done, 450);
          });
          if (cancelled) break;
          try {
            ctx.drawImage(sampler, 0, 0, thumbW, thumbH);
            frames.push(canvas.toDataURL('image/jpeg', 0.62));
          } catch {
            break;
          }
        }
        if (!cancelled && frames.length > 0) {
          setFilmstripFrames(frames);
        }
      } catch {
        // Silently keep clean timeline backdrop if browser blocks capture
      } finally {
        cleanupSampler();
      }
    };

    void run();
    return () => {
      cancelled = true;
      cleanupSampler();
    };
  }, [hasLocalDiskVideo, originalPath, playableSrc, duration]);

  // Keep live playbackRate and mute synced with controls
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    try {
      vid.playbackRate = speed;
      vid.muted = muteAudio;
    } catch {}
  }, [speed, muteAudio]);

  // Auto-dismiss overwrite confirmation if user changes any edit setting
  useEffect(() => {
    setConfirmOverwrite(false);
  }, [trimStart, trimEnd, speed, cropRect, rotation, flipH, muteAudio, preciseTrim, dateMode]);

  const effectiveDuration = duration > 0 ? duration : Math.max(trimEnd, 0.1);
  const safeTrimEnd = trimEnd > trimStart ? trimEnd : effectiveDuration;

  const editPlan = useMemo(
    () =>
      planVideoEditMode({
        startTime: trimStart,
        endTime: safeTrimEnd,
        duration: effectiveDuration,
        speed,
        crop: cropRect,
        rotation,
        flipH,
        muteAudio,
        preciseTrim,
      }),
    [trimStart, safeTrimEnd, effectiveDuration, speed, cropRect, rotation, flipH, muteAudio, preciseTrim]
  );

  const pixelCrop = useMemo(
    () => computeVideoPixelCrop(cropRect, videoDims.width, videoDims.height),
    [cropRect, videoDims.width, videoDims.height]
  );

  const outputDuration = useMemo(
    () => computeEditedVideoOutputDuration(trimStart, safeTrimEnd, speed),
    [trimStart, safeTrimEnd, speed]
  );

  const seekVideoTo = useCallback(
    (targetSec: number) => {
      const clamped = Math.max(0, Math.min(effectiveDuration, targetSec));
      setCurrentTime(clamped);
      const vid = videoRef.current;
      if (vid && Number.isFinite(clamped)) {
        try {
          vid.currentTime = clamped;
        } catch {}
      }
    },
    [effectiveDuration]
  );

  const togglePreviewPlay = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      setCinemaSessionActive(true);
      setAuthorizedCinemaVideo(vid);
      if (vid.currentTime < trimStart || vid.currentTime >= safeTrimEnd - 0.05) {
        vid.currentTime = trimStart;
      }
      vid.playbackRate = speed;
      vid.muted = muteAudio;
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [trimStart, safeTrimEnd, speed, muteAudio]);

  const nudgeTrimStart = useCallback(
    (delta: number) => {
      const minGap = Math.min(0.2, effectiveDuration * 0.05);
      const next = Math.max(0, Math.min(safeTrimEnd - minGap, Number((trimStart + delta).toFixed(2))));
      setTrimStart(next);
      seekVideoTo(next);
    },
    [effectiveDuration, safeTrimEnd, trimStart, seekVideoTo]
  );

  const nudgeTrimEnd = useCallback(
    (delta: number) => {
      const minGap = Math.min(0.2, effectiveDuration * 0.05);
      const next = Math.min(
        effectiveDuration,
        Math.max(trimStart + minGap, Number((safeTrimEnd + delta).toFixed(2)))
      );
      setTrimEnd(next);
      seekVideoTo(next);
    },
    [effectiveDuration, trimStart, safeTrimEnd, seekVideoTo]
  );

  // Studio keyboard shortcuts inside editor (capture phase, strictly isolated from background player)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      // Never allow Delete/Backspace inside editor to leak out and trash the video being edited
      if (e.key === 'Delete' || e.code === 'Delete') {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (confirmOverwrite) {
          setConfirmOverwrite(false);
        } else if (!isSaving) {
          onClose();
        }
        return;
      }

      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        e.stopImmediatePropagation();
        togglePreviewPlay();
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const step = e.shiftKey ? 1 : 0.1;
        const delta = e.key === 'ArrowRight' ? step : -step;
        seekVideoTo(Math.max(trimStart, Math.min(safeTrimEnd, currentTime + delta)));
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'i' || e.code === 'KeyI') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const nextStart = Math.max(0, Math.min(safeTrimEnd - 0.1, currentTime));
        setTrimStart(nextStart);
        return;
      }

      if (lower === 'o' || e.code === 'KeyO') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const nextEnd = Math.min(effectiveDuration, Math.max(trimStart + 0.1, currentTime));
        setTrimEnd(nextEnd);
        return;
      }

      if (lower === 'm' || e.code === 'KeyM') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setMuteAudio((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    confirmOverwrite,
    currentTime,
    effectiveDuration,
    isSaving,
    onClose,
    safeTrimEnd,
    seekVideoTo,
    togglePreviewPlay,
    trimStart,
  ]);

  const handleResetAll = () => {
    setTrimStart(0);
    setTrimEnd(duration > 0 ? duration : safeTrimEnd);
    setSpeed(1);
    setCropPreset('original');
    setCropRect(FULL_FRAME_VIDEO_CROP);
    setRotation(0);
    setFlipH(false);
    setMuteAudio(false);
    setStageMode('edit');
    setConfirmOverwrite(false);
    setFeedback(null);
    seekVideoTo(0);
  };

  const handleSelectCropPreset = (presetId: PhotoCropPresetId) => {
    setCropPreset(presetId);
    setStageMode('edit');
    if (presetId === 'original') {
      setCropRect(FULL_FRAME_VIDEO_CROP);
      return;
    }
    if (presetId === 'free') {
      if (isFullFrameVideoCrop(cropRect)) {
        setCropRect({ x: 0.08, y: 0.08, width: 0.84, height: 0.84 });
      }
      return;
    }
    const w = videoDims.width || 16;
    const h = videoDims.height || 9;
    const nextBox = computeAspectCropBox(w, h, presetId);
    setCropRect(nextBox);
  };

  // Interactive 8-handle crop box pointer handlers powered by unit-tested resizeVideoCropRect
  const beginCropDrag = (
    handle: VideoCropDragHandle,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const wrap = videoWrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    if (rect.width <= 10 || rect.height <= 10) return;

    const presetObj = VIDEO_CROP_PRESETS.find((p) => p.id === cropPreset);
    const lockedRatio = presetObj && presetObj.ratio ? presetObj.ratio : null;
    const wasOriginalPreset = cropPreset === 'original';

    cropDragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startRect: { ...cropRect },
      boxW: rect.width,
      boxH: rect.height,
      lockedRatio,
    };

    const onMove = (ev: PointerEvent) => {
      const drag = cropDragRef.current;
      if (!drag) return;
      const dxNorm = (ev.clientX - drag.startX) / drag.boxW;
      const dyNorm = (ev.clientY - drag.startY) / drag.boxH;
      const nextRect = resizeVideoCropRect({
        handle: drag.handle,
        startRect: drag.startRect,
        dxNorm,
        dyNorm,
        stageAspect: drag.boxW / Math.max(1, drag.boxH),
        lockedRatio: drag.lockedRatio,
      });
      if (wasOriginalPreset && drag.handle !== 'move') {
        setCropPreset('free');
      }
      setCropRect(nextRect);
    };

    const onUp = () => {
      cropDragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Interactive dual-handle trim timeline scrubbing
  const computeTimeFromTimelineClientX = useCallback(
    (clientX: number) => {
      const el = timelineRef.current;
      if (!el || effectiveDuration <= 0) return 0;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      return ratio * effectiveDuration;
    },
    [effectiveDuration]
  );

  const beginTimelineDrag = (
    kind: 'start' | 'end' | 'playhead',
    e: React.PointerEvent<HTMLElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    timelineDragRef.current = kind;

    const applyAt = (clientX: number) => {
      const t = computeTimeFromTimelineClientX(clientX);
      const minGap = Math.min(0.2, effectiveDuration * 0.05);
      if (timelineDragRef.current === 'start') {
        const nextStart = Math.max(0, Math.min(safeTrimEnd - minGap, t));
        setTrimStart(nextStart);
        seekVideoTo(nextStart);
      } else if (timelineDragRef.current === 'end') {
        const nextEnd = Math.min(effectiveDuration, Math.max(trimStart + minGap, t));
        setTrimEnd(nextEnd);
        seekVideoTo(nextEnd);
      } else if (timelineDragRef.current === 'playhead') {
        const clamped = Math.max(trimStart, Math.min(safeTrimEnd, t));
        seekVideoTo(clamped);
      }
    };

    applyAt(e.clientX);

    const onMove = (ev: PointerEvent) => {
      applyAt(ev.clientX);
    };
    const onUp = () => {
      timelineDragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleSave = async (mode: 'copy' | 'overwrite') => {
    if (isSaving) return;
    if (mode === 'overwrite' && !confirmOverwrite) {
      setConfirmOverwrite(true);
      setFeedback(null);
      return;
    }
    if (!originalPath) {
      setFeedback({
        kind: 'err',
        text: 'هذا الفيديو غير مرتبط بملف محلي على القرص، اربط مجلد الألبوم أولاً لتعديله.',
      });
      return;
    }
    if (safeTrimEnd <= trimStart + 0.08) {
      setFeedback({ kind: 'err', text: 'يرجى تحديد مدة صالحة أكبر من 0.1 ثانية.' });
      return;
    }

    setConfirmOverwrite(false);
    setIsSaving(true);
    setSavingMode(mode);
    setFeedback(null);

    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {}
      if (mode === 'overwrite') {
        teardownVideoElement(videoRef.current);
      }
    }
    if (mode === 'overwrite') {
      stopAllCinemaVideos(null, { pauseAudioEngine: true });
      await notifyServerStopMediaStreams();
    }

    const res = await saveEditedVideoFile({
      originalPath,
      mode,
      dateMode,
      startTime: trimStart,
      endTime: safeTrimEnd,
      speed,
      crop: cropRect,
      rotation,
      flipH,
      muteAudio,
      preciseTrim,
    });

    setIsSaving(false);
    setSavingMode(null);

    if (!res.success || !res.savedPath || !res.url) {
      setFeedback({
        kind: 'err',
        text: res.message || 'تعذر حفظ الفيديو المعدل.',
      });
      return;
    }

    if (mode === 'overwrite') {
      onSavedOverwrite?.({
        savedPath: res.savedPath,
        url: res.url,
        thumbnailUrl: res.thumbnailUrl,
        fileName: res.fileName || title,
        folderName: res.folderName || albumItem?.folder || 'الألبوم',
        fileSize: res.fileSize || albumItem?.fileSize || '',
        width: res.width || displayOutWidth,
        height: res.height || displayOutHeight,
        durationSec: res.durationSec || outputDuration,
        dateTaken: res.dateTaken || albumItem?.dateTaken || new Date().toISOString().slice(0, 10),
      });
      onClose();
      return;
    }

    const resolvedWidth = res.width || displayOutWidth || undefined;
    const resolvedHeight = res.height || displayOutHeight || undefined;
    const resolvedDate = res.dateTaken || new Date().toISOString().slice(0, 10);
    const resolvedYear = /^\d{4}/.test(resolvedDate)
      ? resolvedDate.slice(0, 4)
      : albumItem?.year || String(new Date().getFullYear());
    const resolvedResolution =
      resolvedWidth && resolvedHeight
        ? `${resolvedWidth}×${resolvedHeight}`
        : albumItem?.resolution || 'HD';
    const newItem: MediaItem = {
      id: `media-vid-edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: (res.fileName || `${title}_edited`).replace(/\.[^.]+$/, ''),
      dataUrl: res.url,
      thumbnailUrl: res.thumbnailUrl,
      mediaType: 'video',
      folder: res.folderName || albumItem?.folder || 'الألبوم',
      fileSize: res.fileSize || albumItem?.fileSize || '',
      originalPath: res.savedPath,
      width: resolvedWidth,
      height: resolvedHeight,
      aspectRatio:
        resolvedWidth && resolvedHeight
          ? Number((resolvedWidth / resolvedHeight).toFixed(3))
          : albumItem?.aspectRatio,
      resolution: resolvedResolution,
      dateTaken: resolvedDate,
      year: resolvedYear,
      place: albumItem?.place || 'الألبوم',
      virtualAlbums: albumItem?.virtualAlbums ? [...albumItem.virtualAlbums] : ['فيديو معدل'],
      tags: albumItem?.tags ? [...albumItem.tags] : ['معدل'],
      notes: albumItem?.notes || '',
      palette: albumItem?.palette ? [...albumItem.palette] : ['#27272a', '#52525b'],
      favorite: false,
    };
    onSavedCopy?.(newItem);
    onClose();
  };

  const startPct = effectiveDuration > 0 ? (trimStart / effectiveDuration) * 100 : 0;
  const endPct = effectiveDuration > 0 ? (safeTrimEnd / effectiveDuration) * 100 : 100;
  const playheadPct = effectiveDuration > 0 ? (currentTime / effectiveDuration) * 100 : 0;

  const croppedW = pixelCrop ? pixelCrop.width : videoDims.width;
  const croppedH = pixelCrop ? pixelCrop.height : videoDims.height;
  const isRotatedQuarter = rotation === 90 || rotation === 270;
  const displayOutWidth = isRotatedQuarter ? croppedH : croppedW;
  const displayOutHeight = isRotatedQuarter ? croppedW : croppedH;

  // Stage container sizing: full aspect in edit mode, cropped aspect in live preview mode
  const srcAspect =
    videoDims.width > 0 && videoDims.height > 0 ? videoDims.width / videoDims.height : 16 / 9;
  const previewAspect =
    stageMode === 'preview' && displayOutWidth > 0 && displayOutHeight > 0
      ? displayOutWidth / displayOutHeight
      : srcAspect;

  const isCropped = !isFullFrameVideoCrop(cropRect);

  const initialPosterUrl = useMemo(() => {
    if (!hasLocalDiskVideo || !originalPath) return undefined;
    const sampleSec = effectiveDuration > 0.4 ? Math.min(0.4, effectiveDuration * 0.15) : 0.1;
    return `/api/video-frame?path=${encodeURIComponent(originalPath)}&time=${sampleSec.toFixed(2)}&w=960`;
  }, [hasLocalDiskVideo, originalPath, effectiveDuration]);

  const liveFallbackFrameUrl = useMemo(() => {
    if (!hasLocalDiskVideo || !originalPath) return undefined;
    const snappedSec = Math.max(
      0.05,
      Math.min(Math.max(0.05, effectiveDuration - 0.05), Math.round(currentTime * 4) / 4)
    );
    return `/api/video-frame?path=${encodeURIComponent(originalPath)}&time=${snappedSec.toFixed(2)}&w=960`;
  }, [hasLocalDiskVideo, originalPath, currentTime, effectiveDuration]);

  const previewFrameWrapperStyle = useMemo<React.CSSProperties>(() => {
    if (stageMode !== 'preview') {
      return { position: 'relative', width: '100%', height: '100%' };
    }
    const transformParts = ['translate(-50%, -50%)'];
    if (rotation !== 0) transformParts.push(`rotate(${rotation}deg)`);
    if (flipH) transformParts.push('scaleX(-1)');
    return {
      position: 'absolute',
      top: '50%',
      left: '50%',
      width: isRotatedQuarter ? `${(1 / Math.max(0.05, previewAspect)) * 100}%` : '100%',
      height: isRotatedQuarter ? `${previewAspect * 100}%` : '100%',
      transform: transformParts.join(' '),
      overflow: 'hidden',
    };
  }, [stageMode, rotation, flipH, isRotatedQuarter, previewAspect]);

  const croppedMediaStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (stageMode === 'preview' && isCropped) {
      return {
        position: 'absolute',
        width: `${100 / Math.max(0.05, cropRect.width)}%`,
        height: `${100 / Math.max(0.05, cropRect.height)}%`,
        left: `${-(cropRect.x / Math.max(0.05, cropRect.width)) * 100}%`,
        top: `${-(cropRect.y / Math.max(0.05, cropRect.height)) * 100}%`,
        maxWidth: 'none',
        maxHeight: 'none',
      };
    }
    return undefined;
  }, [stageMode, isCropped, cropRect]);

  return (
    <div
      dir="rtl"
      data-testid="album-video-editor-modal"
      className="fixed inset-0 z-[2100] bg-[#090a0d]/95 backdrop-blur-2xl flex flex-col select-none text-zinc-100"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Clean 3-Zone Top Studio Bar */}
      <header className="shrink-0 h-14 px-5 border-b border-white/[0.09] bg-[rgba(26,29,35,0.85)] backdrop-blur-2xl flex items-center justify-between gap-4">
        <div className="min-w-0 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/[0.08] border border-white/[0.12] flex items-center justify-center shrink-0">
            <Scissors className="w-4 h-4 text-zinc-100" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-zinc-50 truncate">استوديو تعديل الفيديو</h2>
            <div className="flex items-center gap-2 text-[11.5px] text-zinc-400 tabular-nums truncate">
              <span className="truncate max-w-[220px]">{title}</span>
              {displayOutWidth > 0 && displayOutHeight > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr">
                    {displayOutWidth} × {displayOutHeight}
                  </span>
                </>
              )}
              {effectiveDuration > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr">{formatPreciseVideoTimecode(outputDuration)}</span>
                </>
              )}
              {Math.abs(speed - 1) >= 0.01 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr">{speed.toFixed(2).replace(/\.00$/, '')}x</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Center Stage Mode Switch (Edit Crop Frame vs Preview Final Result) */}
        <div className="hidden sm:flex items-center gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setStageMode('edit')}
            data-testid="video-editor-mode-edit"
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              stageMode === 'edit'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Crop className="w-3.5 h-3.5" />
            <span>تحديد القص</span>
          </button>
          <button
            type="button"
            onClick={() => setStageMode('preview')}
            data-testid="video-editor-mode-preview"
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              stageMode === 'preview'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>معاينة النتيجة</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetAll}
            disabled={isSaving || !editPlan.hasAnyChange}
            aria-label="إعادة ضبط جميع التعديلات"
            className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.1] text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-35 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة ضبط</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="إغلاق محرر الفيديو"
            data-testid="video-editor-close-btn"
            className="px-3 py-1.5 rounded-xl bg-white/[0.1] hover:bg-white/[0.18] border border-white/[0.14] text-zinc-100 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>إغلاق</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Video Preview Stage + Visual Filmstrip Trim Timeline */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#0a0b0e]">
          <div className="flex-1 min-h-0 flex items-center justify-center p-5 overflow-hidden relative">
            <div
              ref={videoWrapRef}
              onClick={() => {
                if (!cropDragRef.current) togglePreviewPlay();
              }}
              className="relative inline-flex items-center justify-center overflow-hidden rounded-xl shadow-2xl bg-black border border-white/[0.09] cursor-pointer"
              style={{
                aspectRatio: `${previewAspect}`,
                width: `min(100%, calc((100vh - 305px) * ${previewAspect}))`,
                maxHeight: '100%',
              }}
            >
              <div style={previewFrameWrapperStyle} className="overflow-hidden">
                {!videoCodecError && (
                  <video
                    ref={videoRef}
                    src={playableSrc}
                    poster={initialPosterUrl}
                    playsInline
                    preload="auto"
                    muted={muteAudio}
                    onLoadedMetadata={(e) => {
                      const vid = e.currentTarget;
                      setCinemaSessionActive(true);
                      setAuthorizedCinemaVideo(vid);
                      if (Number.isFinite(vid.duration) && vid.duration > 0) {
                        setDuration(vid.duration);
                        setTrimEnd((prev) => (prev > 0 ? Math.min(prev, vid.duration) : vid.duration));
                      }
                      if (vid.videoWidth > 0 && vid.videoHeight > 0) {
                        setVideoDims({ width: vid.videoWidth, height: vid.videoHeight });
                      }
                      vid.playbackRate = speed;
                      vid.muted = muteAudio;
                    }}
                    onLoadedData={(e) => {
                      const vid = e.currentTarget;
                      if (vid.videoWidth > 0 && vid.videoHeight > 0) {
                        setVideoHasPaintedFrame(true);
                      }
                      if (
                        vid.paused &&
                        vid.currentTime === 0 &&
                        Number.isFinite(vid.duration) &&
                        vid.duration > 0.05
                      ) {
                        try {
                          vid.currentTime = 0.02;
                        } catch {}
                      }
                    }}
                    onError={() => {
                      if (!useTranscodeFallback && hasLocalDiskVideo) {
                        setUseTranscodeFallback(true);
                      } else {
                        setVideoCodecError(true);
                      }
                    }}
                    onTimeUpdate={(e) => {
                      const vid = e.currentTarget;
                      const t = vid.currentTime;
                      if (safeTrimEnd > trimStart && t >= safeTrimEnd) {
                        vid.currentTime = trimStart;
                        setCurrentTime(trimStart);
                      } else {
                        setCurrentTime(t);
                      }
                    }}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    style={croppedMediaStyle}
                    className={
                      stageMode === 'preview' && isCropped
                        ? 'block object-cover'
                        : 'w-full h-full block object-contain'
                    }
                  />
                )}
                {(videoCodecError || !videoHasPaintedFrame) && liveFallbackFrameUrl && (
                  <img
                    src={liveFallbackFrameUrl}
                    alt=""
                    draggable={false}
                    style={croppedMediaStyle}
                    className={
                      stageMode === 'preview' && isCropped
                        ? 'block object-cover pointer-events-none'
                        : 'absolute inset-0 w-full h-full object-contain pointer-events-none'
                    }
                  />
                )}
              </div>

              {/* Interactive 8-Handle Crop Frame Overlay (Edit Mode Only) */}
              {stageMode === 'edit' && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  data-testid="video-editor-crop-overlay"
                >
                  {/* Dimmed exterior masks */}
                  <div
                    className="absolute left-0 right-0 top-0 bg-black/62"
                    style={{ height: `${cropRect.y * 100}%` }}
                  />
                  <div
                    className="absolute left-0 right-0 bottom-0 bg-black/62"
                    style={{ height: `${Math.max(0, 1 - cropRect.y - cropRect.height) * 100}%` }}
                  />
                  <div
                    className="absolute left-0 bg-black/62"
                    style={{
                      top: `${cropRect.y * 100}%`,
                      height: `${cropRect.height * 100}%`,
                      width: `${cropRect.x * 100}%`,
                    }}
                  />
                  <div
                    className="absolute right-0 bg-black/62"
                    style={{
                      top: `${cropRect.y * 100}%`,
                      height: `${cropRect.height * 100}%`,
                      width: `${Math.max(0, 1 - cropRect.x - cropRect.width) * 100}%`,
                    }}
                  />

                  {/* Active draggable crop frame */}
                  <div
                    onPointerDown={(e) => beginCropDrag('move', e)}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute border-2 border-white/95 shadow-[0_0_0_1px_rgba(0,0,0,0.65)] pointer-events-auto cursor-move"
                    style={{
                      left: `${cropRect.x * 100}%`,
                      top: `${cropRect.y * 100}%`,
                      width: `${cropRect.width * 100}%`,
                      height: `${cropRect.height * 100}%`,
                    }}
                  >
                    {/* Rule-of-thirds guides */}
                    {isCropped && (
                      <>
                        <div className="absolute inset-y-0 left-1/3 w-px bg-white/30 pointer-events-none" />
                        <div className="absolute inset-y-0 left-2/3 w-px bg-white/30 pointer-events-none" />
                        <div className="absolute inset-x-0 top-1/3 h-px bg-white/30 pointer-events-none" />
                        <div className="absolute inset-x-0 top-2/3 h-px bg-white/30 pointer-events-none" />
                      </>
                    )}

                    {/* 4 Studio Corner L-Bracket Handles */}
                    <div
                      onPointerDown={(e) => beginCropDrag('nw', e)}
                      data-testid="video-crop-handle-nw"
                      className="absolute -top-2.5 -left-2.5 w-5 h-5 flex items-start justify-start cursor-nwse-resize z-20"
                    >
                      <span className="w-3.5 h-3.5 border-t-[3px] border-l-[3px] border-white rounded-tl-sm shadow-[0_0_6px_rgba(0,0,0,0.85)]" />
                    </div>
                    <div
                      onPointerDown={(e) => beginCropDrag('ne', e)}
                      data-testid="video-crop-handle-ne"
                      className="absolute -top-2.5 -right-2.5 w-5 h-5 flex items-start justify-end cursor-nesw-resize z-20"
                    >
                      <span className="w-3.5 h-3.5 border-t-[3px] border-r-[3px] border-white rounded-tr-sm shadow-[0_0_6px_rgba(0,0,0,0.85)]" />
                    </div>
                    <div
                      onPointerDown={(e) => beginCropDrag('sw', e)}
                      data-testid="video-crop-handle-sw"
                      className="absolute -bottom-2.5 -left-2.5 w-5 h-5 flex items-end justify-start cursor-nesw-resize z-20"
                    >
                      <span className="w-3.5 h-3.5 border-b-[3px] border-l-[3px] border-white rounded-bl-sm shadow-[0_0_6px_rgba(0,0,0,0.85)]" />
                    </div>
                    <div
                      onPointerDown={(e) => beginCropDrag('se', e)}
                      data-testid="video-crop-handle-se"
                      className="absolute -bottom-2.5 -right-2.5 w-5 h-5 flex items-end justify-end cursor-nwse-resize z-20"
                    >
                      <span className="w-3.5 h-3.5 border-b-[3px] border-r-[3px] border-white rounded-br-sm shadow-[0_0_6px_rgba(0,0,0,0.85)]" />
                    </div>

                    {/* 4 Center Edge Handles (N / S / E / W) */}
                    <div
                      onPointerDown={(e) => beginCropDrag('n', e)}
                      data-testid="video-crop-handle-n"
                      className="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-4 flex items-center justify-center cursor-ns-resize z-10"
                    >
                      <span className="w-7 h-1 rounded-full bg-white shadow" />
                    </div>
                    <div
                      onPointerDown={(e) => beginCropDrag('s', e)}
                      data-testid="video-crop-handle-s"
                      className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-10 h-4 flex items-center justify-center cursor-ns-resize z-10"
                    >
                      <span className="w-7 h-1 rounded-full bg-white shadow" />
                    </div>
                    <div
                      onPointerDown={(e) => beginCropDrag('w', e)}
                      data-testid="video-crop-handle-w"
                      className="absolute top-1/2 -left-2 -translate-y-1/2 w-4 h-10 flex items-center justify-center cursor-ew-resize z-10"
                    >
                      <span className="w-1 h-7 rounded-full bg-white shadow" />
                    </div>
                    <div
                      onPointerDown={(e) => beginCropDrag('e', e)}
                      data-testid="video-crop-handle-e"
                      className="absolute top-1/2 -right-2 -translate-y-1/2 w-4 h-10 flex items-center justify-center cursor-ew-resize z-10"
                    >
                      <span className="w-1 h-7 rounded-full bg-white shadow" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Pro Visual Filmstrip Trim Timeline Dock */}
          <div className="shrink-0 px-5 py-4 border-t border-white/[0.09] bg-[rgba(22,25,31,0.92)] backdrop-blur-2xl flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePreviewPlay}
                  aria-label={isPlaying ? 'إيقاف المعاينة مؤقتاً' : 'تشغيل المعاينة'}
                  data-testid="video-editor-play-btn"
                  className="w-9 h-9 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 flex items-center justify-center transition cursor-pointer shrink-0"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => seekVideoTo(Math.max(trimStart, currentTime - 0.1))}
                  aria-label="رجوع 0.1 ثانية"
                  className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.08] text-zinc-200 flex items-center justify-center transition cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => seekVideoTo(Math.min(safeTrimEnd, currentTime + 0.1))}
                  aria-label="تقديم 0.1 ثانية"
                  className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.08] text-zinc-200 flex items-center justify-center transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMuteAudio((prev) => !prev)}
                  aria-label={muteAudio ? 'إلغاء كتم الصوت' : 'كتم صوت الفيديو'}
                  data-testid="video-editor-mute-btn"
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                    muteAudio
                      ? 'bg-rose-500/20 border-rose-400/35 text-rose-200'
                      : 'bg-white/[0.06] hover:bg-white/[0.14] border-white/[0.08] text-zinc-200'
                  }`}
                >
                  {muteAudio ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <div className="text-xs text-zinc-300 tabular-nums flex items-center gap-1.5 mr-1">
                  <span dir="ltr" className="font-semibold text-zinc-100">
                    {formatPreciseVideoTimecode(currentTime)}
                  </span>
                  <span className="text-zinc-500">/</span>
                  <span dir="ltr" className="text-zinc-400">
                    {formatPreciseVideoTimecode(effectiveDuration)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    const nextStart = Math.max(0, Math.min(safeTrimEnd - 0.1, currentTime));
                    setTrimStart(nextStart);
                  }}
                  aria-label="تعيين بداية القص عند الموضع الحالي"
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.15] border border-white/[0.1] text-zinc-200 font-medium transition cursor-pointer whitespace-nowrap"
                >
                  البداية هنا
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextEnd = Math.min(effectiveDuration, Math.max(trimStart + 0.1, currentTime));
                    setTrimEnd(nextEnd);
                  }}
                  aria-label="تعيين نهاية القص عند الموضع الحالي"
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.15] border border-white/[0.1] text-zinc-200 font-medium transition cursor-pointer whitespace-nowrap"
                >
                  النهاية هنا
                </button>
                <div className="text-zinc-400 tabular-nums pr-2">
                  المدة الناتجة:{' '}
                  <span dir="ltr" className="text-zinc-100 font-semibold">
                    {formatPreciseVideoTimecode(outputDuration)}
                  </span>
                </div>
              </div>
            </div>

            {/* LTR Visual Filmstrip Scrubber Track with Dual Trim Handles */}
            <div
              ref={timelineRef}
              dir="ltr"
              data-testid="video-editor-timeline"
              onPointerDown={(e) => beginTimelineDrag('playhead', e)}
              className="relative h-14 rounded-xl bg-zinc-900/90 border border-white/[0.12] cursor-pointer overflow-visible"
            >
              {/* Extracted Filmstrip Thumbnails */}
              <div className="absolute inset-0 rounded-xl overflow-hidden flex pointer-events-none">
                {filmstripFrames.length > 0 ? (
                  filmstripFrames.map((src, idx) => (
                    <img
                      key={idx}
                      src={src}
                      alt=""
                      draggable={false}
                      className="flex-1 h-full object-cover opacity-85 border-r border-black/30 last:border-r-0"
                    />
                  ))
                ) : (
                  <div className="w-full h-full bg-gradient-to-r from-white/[0.04] via-white/[0.07] to-white/[0.04]" />
                )}
              </div>

              {/* Dimmed trimmed-out exterior regions */}
              <div
                className="absolute inset-y-0 left-0 bg-black/72 rounded-l-xl pointer-events-none"
                style={{ width: `${startPct}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-black/72 rounded-r-xl pointer-events-none"
                style={{ width: `${Math.max(0, 100 - endPct)}%` }}
              />

              {/* Active trimmed bracket */}
              <div
                className="absolute inset-y-0 border-y-[3px] border-white/95 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.4)] pointer-events-none"
                style={{
                  left: `${startPct}%`,
                  width: `${Math.max(0, endPct - startPct)}%`,
                }}
              />

              {/* Playhead needle with top cap */}
              <div
                className="absolute -top-1 -bottom-1 w-0.5 bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.75)] pointer-events-none z-20"
                style={{ left: `${playheadPct}%` }}
              >
                <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-amber-300 shadow" />
              </div>

              {/* Start Trim Handle */}
              <div
                role="slider"
                aria-label="مقبض بداية قص الفيديو"
                aria-valuemin={0}
                aria-valuemax={effectiveDuration}
                aria-valuenow={trimStart}
                data-testid="video-trim-start-handle"
                onPointerDown={(e) => beginTimelineDrag('start', e)}
                className="absolute top-0 bottom-0 w-4 -ml-2 rounded-l-lg bg-white text-zinc-900 flex items-center justify-center shadow-lg cursor-ew-resize z-30"
                style={{ left: `${startPct}%` }}
              >
                <span className="w-0.5 h-5 rounded-full bg-zinc-900/75" />
              </div>

              {/* End Trim Handle */}
              <div
                role="slider"
                aria-label="مقبض نهاية قص الفيديو"
                aria-valuemin={0}
                aria-valuemax={effectiveDuration}
                aria-valuenow={safeTrimEnd}
                data-testid="video-trim-end-handle"
                onPointerDown={(e) => beginTimelineDrag('end', e)}
                className="absolute top-0 bottom-0 w-4 -mr-2 rounded-r-lg bg-white text-zinc-900 flex items-center justify-center shadow-lg cursor-ew-resize z-30"
                style={{ left: `${endPct}%`, transform: 'translateX(-100%)' }}
              >
                <span className="w-0.5 h-5 rounded-full bg-zinc-900/75" />
              </div>
            </div>

            {/* Fine Start/End Timecode Nudgers (LTR-aligned directly under Start left & End right handles) */}
            <div
              dir="ltr"
              className="flex items-center justify-between gap-3 text-[11.5px] text-zinc-400 tabular-nums flex-wrap"
            >
              <div dir="rtl" className="flex items-center gap-1.5">
                <span>البداية:</span>
                <button
                  type="button"
                  onClick={() => nudgeTrimStart(-0.1)}
                  aria-label="تقليل وقت البداية بمقدار 0.1 ثانية"
                  className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
                >
                  -0.1
                </button>
                <strong dir="ltr" className="text-zinc-100 min-w-[54px] text-center">
                  {formatPreciseVideoTimecode(trimStart)}
                </strong>
                <button
                  type="button"
                  onClick={() => nudgeTrimStart(0.1)}
                  aria-label="زيادة وقت البداية بمقدار 0.1 ثانية"
                  className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
                >
                  +0.1
                </button>
              </div>
              <div dir="rtl" className="flex items-center gap-1.5">
                <span>النهاية:</span>
                <button
                  type="button"
                  onClick={() => nudgeTrimEnd(-0.1)}
                  aria-label="تقليل وقت النهاية بمقدار 0.1 ثانية"
                  className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
                >
                  -0.1
                </button>
                <strong dir="ltr" className="text-zinc-100 min-w-[54px] text-center">
                  {formatPreciseVideoTimecode(safeTrimEnd)}
                </strong>
                <button
                  type="button"
                  onClick={() => nudgeTrimEnd(0.1)}
                  aria-label="زيادة وقت النهاية بمقدار 0.1 ثانية"
                  className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
                >
                  +0.1
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Studio Controls Sidebar — Smoky-Gray Liquid Glass */}
        <aside className="w-full lg:w-[356px] shrink-0 bg-[rgba(30,33,40,0.82)] backdrop-blur-2xl border-t lg:border-t-0 lg:border-r border-white/[0.1] flex flex-col justify-between overflow-y-auto p-5 gap-5">
          <div className="flex flex-col gap-5">
            {/* Crop Dimensions & Geometry */}
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-100">
                  <Crop className="w-4 h-4 text-zinc-300" />
                  <span>الأبعاد والاتجاه</span>
                </div>
                {displayOutWidth > 0 && displayOutHeight > 0 && (
                  <span dir="ltr" className="text-[11.5px] text-zinc-400 tabular-nums">
                    {displayOutWidth} × {displayOutHeight} px
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {VIDEO_CROP_PRESETS.map((preset) => {
                  const active = cropPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectCropPreset(preset.id)}
                      data-testid={`video-crop-preset-${preset.id}`}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white text-zinc-950 shadow-sm'
                          : 'bg-white/[0.06] hover:bg-white/[0.13] text-zinc-200 border border-white/[0.08]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Rotate 90 & Flip Horizontal */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRotation((prev) => normalizeVideoRotation(prev + 90))}
                  data-testid="video-editor-rotate-btn"
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                    rotation !== 0
                      ? 'bg-white text-zinc-950'
                      : 'bg-white/[0.06] hover:bg-white/[0.13] text-zinc-200 border border-white/[0.08]'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>{rotation !== 0 ? `تدوير ${rotation}°` : 'تدوير 90°'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipH((prev) => !prev)}
                  data-testid="video-editor-flip-btn"
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                    flipH
                      ? 'bg-white text-zinc-950'
                      : 'bg-white/[0.06] hover:bg-white/[0.13] text-zinc-200 border border-white/[0.08]'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>قلب أفقي</span>
                </button>
              </div>
            </section>

            <div className="h-px bg-white/[0.08]" />

            {/* Speed & Audio Control */}
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-100">
                  <Gauge className="w-4 h-4 text-zinc-300" />
                  <span>السرعة والصوت</span>
                </div>
                <span dir="ltr" className="text-xs font-bold text-zinc-100 tabular-nums">
                  {speed.toFixed(2).replace(/\.00$/, '')}x
                </span>
              </div>

              <input
                type="range"
                min={0.25}
                max={4}
                step={0.05}
                value={speed}
                aria-label="شريط التحكم بسرعة الفيديو"
                data-testid="video-speed-slider"
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-full accent-white cursor-pointer"
              />

              <div className="grid grid-cols-5 gap-1.5">
                {SPEED_PRESETS.map((presetSpeed) => {
                  const active = Math.abs(speed - presetSpeed) < 0.02;
                  return (
                    <button
                      key={presetSpeed}
                      type="button"
                      onClick={() => setSpeed(presetSpeed)}
                      data-testid={`video-speed-preset-${presetSpeed}`}
                      className={`py-1.5 rounded-lg text-[11.5px] font-semibold tabular-nums transition cursor-pointer ${
                        active
                          ? 'bg-white text-zinc-950 shadow-sm'
                          : 'bg-white/[0.06] hover:bg-white/[0.13] text-zinc-200 border border-white/[0.08]'
                      }`}
                    >
                      {presetSpeed}x
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setMuteAudio((prev) => !prev)}
                className={`w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap ${
                  muteAudio
                    ? 'bg-rose-500/20 text-rose-100 border border-rose-400/35'
                    : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border border-white/[0.08]'
                }`}
              >
                {muteAudio ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{muteAudio ? 'الصوت مكتوم في الفيديو الناتج' : 'إبقاء الصوت الأصلي'}</span>
              </button>
            </section>

            <div className="h-px bg-white/[0.08]" />

            {/* Precision Trim Mode & File Date */}
            <section className="flex flex-col gap-3">
              <div className="text-xs font-bold text-zinc-200">دقة التصدير وتاريخ الملف</div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setPreciseTrim(true)}
                  data-testid="video-trim-mode-precise"
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    preciseTrim ? 'bg-white text-zinc-950' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  دقيق للإطار
                </button>
                <button
                  type="button"
                  onClick={() => setPreciseTrim(false)}
                  data-testid="video-trim-mode-fast"
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    !preciseTrim ? 'bg-white text-zinc-950' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  نسخ فوري مباشر
                </button>
              </div>

              <p className="text-[11px] text-zinc-400 leading-relaxed">
                {editPlan.isLosslessStreamCopy
                  ? 'نسخ مباشر فوري بدون إعادة ترميز — يحافظ على الجودة 100% (قد يتبع أقرب إطار رئيسي عند القص).'
                  : 'تصدير دقيق على الثانية المختارة بأعلى نقاء بصري مطابق للأصل تماماً.'}
              </p>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setDateMode('preserve_original')}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    dateMode === 'preserve_original'
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  نفس تاريخ الأصل
                </button>
                <button
                  type="button"
                  onClick={() => setDateMode('today')}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    dateMode === 'today'
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  تاريخ اليوم
                </button>
              </div>
            </section>
          </div>

          {/* Feedback & Save Actions */}
          <div className="flex flex-col gap-2.5 pt-3 border-t border-white/[0.08]">
            {feedback && (
              <div
                className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2 ${
                  feedback.kind === 'ok'
                    ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/25'
                    : 'bg-rose-500/15 text-rose-200 border border-rose-400/25'
                }`}
              >
                {feedback.kind === 'ok' && <Check className="w-4 h-4 shrink-0" />}
                <span>{feedback.text}</span>
              </div>
            )}

            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave('copy')}
              data-testid="video-editor-save-copy-btn"
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isSaving && savingMode === 'copy' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري حفظ الفيديو الجديد...</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>حفظ كفيديو جديد</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave('overwrite')}
              data-testid="video-editor-save-overwrite-btn"
              className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                confirmOverwrite
                  ? 'bg-amber-400 hover:bg-amber-300 text-zinc-950'
                  : 'bg-white/[0.09] hover:bg-white/[0.17] border border-white/[0.15] text-zinc-100'
              }`}
            >
              {isSaving && savingMode === 'overwrite' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري استبدال الأصل...</span>
                </>
              ) : confirmOverwrite ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>اضغط مجدداً لتأكيد استبدال الأصل</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>استبدال النسخة الأصلية</span>
                </>
              )}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
