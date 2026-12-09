import React, { useState, useEffect, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  X,
  Volume2,
  CloudRain,
  Coffee,
  Waves,
  Headphones,
  Target,
  Clock,
} from 'lucide-react';
import type { FocusStats, TaskItem } from '../../types/nexus.ts';
import { shouldRecordFocusSessionCompletion } from '../../utils/nexusLogic.ts';

export type AmbientPresetId = 'off' | 'rain' | 'cafe' | 'waves' | 'deep';

interface FocusZenModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: TaskItem[];
  initialTaskId?: string | null;
  focusStats: FocusStats;
  ambientPreset: AmbientPresetId;
  onSelectAmbientPreset: (preset: AmbientPresetId) => void;
  onCompleteSession: (minutes: number) => void;
  onCompleteTaskAndSession: (taskId: string, minutesElapsed: number) => void;
  onToggleSubtask: (taskId: string, subId: string) => void;
}

const FOCUS_PRESETS: { id: string; label: string; minutes: number }[] = [
  { id: 'pomodoro', label: '25د بومودورو', minutes: 25 },
  { id: 'deep50', label: '50د عمل عميق', minutes: 50 },
  { id: 'sprint15', label: '15د سريع', minutes: 15 },
  { id: 'break5', label: '5د استراحة', minutes: 5 },
];

const ZEN_SOUNDS: {
  id: Exclude<AmbientPresetId, 'off'>;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'rain', label: 'مطر هادئ', icon: CloudRain },
  { id: 'cafe', label: 'مقهى دافئ', icon: Coffee },
  { id: 'waves', label: 'أمواج', icon: Waves },
  { id: 'deep', label: 'تركيز عميق', icon: Headphones },
];

export const FocusZenModal: React.FC<FocusZenModalProps> = ({
  isOpen,
  onClose,
  tasks,
  initialTaskId,
  focusStats,
  ambientPreset,
  onSelectAmbientPreset,
  onCompleteSession,
  onCompleteTaskAndSession,
  onToggleSubtask,
}) => {
  const pendingTasks = useMemo(() => tasks.filter((t) => !t.completed), [tasks]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('pomodoro');
  const [totalSeconds, setTotalSeconds] = useState<number>(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    initialTaskId || pendingTasks[0]?.id || ''
  );

  useEffect(() => {
    if (!isOpen) {
      setIsRunning(false);
      return;
    }
    if (initialTaskId) {
      setSelectedTaskId(initialTaskId);
    } else if (!selectedTaskId && pendingTasks.length > 0) {
      setSelectedTaskId(pendingTasks[0].id);
    }
  }, [isOpen, initialTaskId, pendingTasks, selectedTaskId]);

  useEffect(() => {
    if (!isOpen || !isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, isRunning]);

  useEffect(() => {
    if (!isOpen || !isRunning || secondsLeft > 0) return;
    setIsRunning(false);
    if (shouldRecordFocusSessionCompletion(selectedPresetId)) {
      const completedMin = Math.max(1, Math.round(totalSeconds / 60));
      onCompleteSession(completedMin);
    }
  }, [isOpen, isRunning, secondsLeft, totalSeconds, selectedPresetId, onCompleteSession]);

  if (!isOpen) return null;

  const activeTask = pendingTasks.find((t) => t.id === selectedTaskId) || pendingTasks[0] || null;

  const applyPreset = (presetId: string, minutes: number) => {
    setSelectedPresetId(presetId);
    setIsRunning(false);
    setTotalSeconds(minutes * 60);
    setSecondsLeft(minutes * 60);
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedClock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const elapsedMin = Math.max(1, Math.round((totalSeconds - secondsLeft) / 60));
  const progressRatio = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;

  // SVG Ring geometry
  const radius = 116;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-label="وضع التركيز العميق"
      className="fixed inset-0 z-50 bg-zinc-950/88 backdrop-blur-2xl flex flex-col text-zinc-100 select-none nexus-view-enter"
    >
      {/* Top Minimal Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-white/[0.12]">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-300">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-white">وضع التركيز العميق</h2>
            <p className="text-[11px] text-slate-400 tabular-nums">
              {focusStats.sessionsToday} جلسات اليوم · {focusStats.minutesToday} دقيقة تركيز · الإجمالي {focusStats.totalMinutes} د
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق وضع التركيز"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-xs font-bold text-slate-200 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
          <span>خروج</span>
        </button>
      </header>

      {/* Center Workspace */}
      <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col items-center justify-center gap-6">
        {/* Preset Selector */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 p-1 rounded-xl bg-zinc-900/72 backdrop-blur-2xl border border-white/[0.14] text-xs font-bold">
          {FOCUS_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id, preset.minutes)}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                selectedPresetId === preset.id
                  ? 'bg-zinc-200 text-zinc-950 font-extrabold'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Circular SVG Focus Ring */}
        <div className="relative w-[264px] h-[264px] flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 264 264">
            <circle
              cx="132"
              cy="132"
              r={radius}
              stroke="rgba(148, 163, 184, 0.14)"
              strokeWidth="8"
              fill="none"
            />
            <circle
              cx="132"
              cy="132"
              r={radius}
              stroke={selectedPresetId === 'break5' ? '#38bdf8' : '#10b981'}
              strokeWidth="8"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-700 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] font-bold text-slate-400 mb-1">
              {selectedPresetId === 'break5' ? 'وقت الاستراحة' : 'تركيز متواصل'}
            </span>
            <span className="font-mono text-5xl font-black text-white tracking-tight tabular-nums">
              {formattedClock}
            </span>
            {activeTask && (
              <span className="mt-2 px-4 text-xs font-bold text-sky-300 truncate max-w-[200px]">
                {activeTask.title}
              </span>
            )}
          </div>
        </div>

        {/* Primary Timer Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (!isRunning && secondsLeft <= 0) {
                setSecondsLeft(totalSeconds);
              }
              setIsRunning((r) => !r);
            }}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-zinc-200 hover:bg-white text-zinc-950 text-sm font-black transition-colors cursor-pointer shadow-lg"
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            <span>{isRunning ? 'إيقاف مؤقت' : secondsLeft <= 0 ? 'بدء جلسة جديدة' : 'ابدأ الجلسة'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              setSecondsLeft(totalSeconds);
            }}
            aria-label="إعادة ضبط المؤقت"
            className="p-2.5 rounded-xl bg-zinc-900/68 backdrop-blur-xl hover:bg-white/[0.08] border border-white/[0.15] text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {activeTask && (
            <button
              type="button"
              onClick={() => {
                setIsRunning(false);
                onCompleteTaskAndSession(activeTask.id, elapsedMin);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-extrabold transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              <span>إنجاز المهمة وتسجيل الجلسة</span>
            </button>
          )}
        </div>

        {/* Task Selector & Subtasks Checklist Card */}
        <div className="w-full max-w-xl nexus-inner-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-200">
              <Clock className="w-3.5 h-3.5 text-sky-300" />
              <span>المهمة الحالية في التركيز</span>
            </div>
            {pendingTasks.length > 0 ? (
              <select
                aria-label="اختيار المهمة للتركيز"
                value={activeTask?.id || ''}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="bg-black/32 border border-white/[0.15] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none max-w-xs"
              >
                {pendingTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.durationMin || 30}د)
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-[11px] text-slate-400">لا توجد مهام نشطة حالياً</span>
            )}
          </div>

          {activeTask && (activeTask.subtasks || []).length > 0 && (
            <div className="pt-2 border-t border-white/[0.12] space-y-1.5">
              {(activeTask.subtasks || []).map((sub) => (
                <label
                  key={sub.id}
                  className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={sub.completed}
                    onChange={() => onToggleSubtask(activeTask.id, sub.id)}
                    className="w-3.5 h-3.5 accent-emerald-400 rounded"
                  />
                  <span className={sub.completed ? 'line-through text-slate-500' : ''}>
                    {sub.title}
                  </span>
                </label>
              ))}
            </div>
          )}

          {/* Ambient Audio Integration */}
          <div className="pt-2.5 border-t border-white/[0.12] flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-slate-400 font-bold">
              <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
              <span>أجواء صوتية:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {ZEN_SOUNDS.map((sound) => {
                const Icon = sound.icon;
                const active = ambientPreset === sound.id;
                return (
                  <button
                    key={sound.id}
                    type="button"
                    onClick={() => onSelectAmbientPreset(sound.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400/45 text-cyan-100'
                        : 'bg-black/28 border-white/[0.12] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3 text-cyan-300" />
                    <span>{sound.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
