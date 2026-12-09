import React, { useState, useEffect, useRef } from 'react';
import {
  Check,
  CheckSquare,
  Folder,
  Trophy,
  Maximize2,
  Plus,
  Calendar,
  Trash2,
  ArrowUpRight,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Flame,
  Zap,
  Columns3,
  ListTodo,
  ChevronDown,
  ChevronLeft,
  Wallet,
  MoreHorizontal,
  Target,
  Repeat,
  Sun,
  Moon,
  Undo2,
} from 'lucide-react';
import type { AnnualGoal, TaskItem, TaskRecurrence, TaskSubtask } from '../../types/nexus.ts';
import {
  applyTaskStatusWithRecurrence,
  buildTaskItem,
  parseNaturalTaskInput,
  toggleTaskWithRecurrence,
} from '../../utils/nexusLogic.ts';
import { WindowExitButton } from '../../shared/WindowExitButton.tsx';

interface TasksWindowProps {
  tasks: TaskItem[];
  annualGoals: AnnualGoal[];
  onChangeTasks: (tasks: TaskItem[]) => void;
  onChangeGoals: (goals: AnnualGoal[]) => void;
  isMaximized?: boolean;
  embeddedInNotes?: boolean;
  compactPanel?: boolean;
  onToggleMaximize?: () => void;
  externalFocusTrigger?: number;
  habitsDoneToday?: number;
  habitsTotal?: number;
  bestStreak?: number;
  todayEventsCount?: number;
  netBalance?: number;
  onOpenPlanner?: (tab: 'today' | 'habits' | 'calendar' | 'finance') => void;
  onOpenFocusMode?: (taskId?: string) => void;
}

const DAYS: TaskItem['day'][] = [
  'الكل',
  'السبت',
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
];

export const TasksWindow: React.FC<TasksWindowProps> = React.memo(({
  tasks,
  annualGoals,
  onChangeTasks,
  onChangeGoals,
  isMaximized = false,
  embeddedInNotes = false,
  compactPanel = false,
  onToggleMaximize,
  externalFocusTrigger,
  habitsDoneToday = 0,
  habitsTotal = 0,
  bestStreak = 0,
  todayEventsCount = 0,
  netBalance = 0,
  onOpenPlanner,
  onOpenFocusMode,
}) => {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskItem['priority']>('normal');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [selectedScope, setSelectedScope] = useState<TaskItem['scope']>('الأسبوع');
  const [selectedDay, setSelectedDay] = useState<TaskItem['day']>('الكل');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});
  const [showGoalsDrawer, setShowGoalsDrawer] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [inputAttention, setInputAttention] = useState(false);
  const [undoState, setUndoState] = useState<{ label: string; prevTasks: TaskItem[] } | null>(null);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const taskInputRef = useRef<HTMLInputElement | null>(null);
  const lastFocusTriggerRef = useRef<number | undefined>(externalFocusTrigger);
  const undoTimerRef = useRef<number | null>(null);
  const [newGoalTitle, setNewGoalTitle] = useState('');

  const parsedInputPreview = parseNaturalTaskInput(newTaskTitle);

  const pushUndoSnapshot = (label: string, prevTasks: TaskItem[]) => {
    setUndoState({ label, prevTasks });
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => {
      setUndoState(null);
    }, 5500);
  };

  useEffect(() => {
    if (
      externalFocusTrigger !== undefined &&
      externalFocusTrigger !== lastFocusTriggerRef.current &&
      externalFocusTrigger > 0
    ) {
      lastFocusTriggerRef.current = externalFocusTrigger;
      setShowGoalsDrawer(false);
      window.setTimeout(() => {
        taskInputRef.current?.focus();
        setInputAttention(true);
        window.setTimeout(() => setInputAttention(false), 900);
      }, 40);
    }
  }, [externalFocusTrigger]);

  useEffect(() => {
    if (!toolsMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setToolsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toolsMenuOpen]);

  // مؤقت بومودورو الذكي المدمج داخل نافذة المهام
  const [showPomodoro, setShowPomodoro] = useState(false);
  const [pomodoroMode, setPomodoroMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  const switchPomodoroMode = (mode: 'focus' | 'break') => {
    setPomodoroMode(mode);
    setTimerRunning(false);
    setSecondsLeft(mode === 'focus' ? 25 * 60 : 5 * 60);
  };

  const formattedTimer = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  const focusedTask = tasks.find((t) => t.id === focusedTaskId) || null;

  const completedCount = tasks.filter((t) => t.completed).length;
  const completionPercent = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const filteredTasks = tasks
    .filter((t) => {
      if (selectedDay !== 'الكل' && t.day !== selectedDay) return false;
      if (statusFilter === 'pending' && t.completed) return false;
      if (statusFilter === 'completed' && !t.completed) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const weight: Record<TaskItem['priority'], number> = { urgent: 3, high: 2, normal: 1 };
      return (weight[b.priority] || 1) - (weight[a.priority] || 1);
    });

  const focusNewTaskInput = () => {
    taskInputRef.current?.focus();
    setInputAttention(true);
    window.setTimeout(() => setInputAttention(false), 750);
  };

  const submitNewTask = () => {
    const parsed = parseNaturalTaskInput(newTaskTitle);
    const item = buildTaskItem({
      title: parsed.title,
      selectedDay: parsed.day || selectedDay,
      scope: parsed.scope || selectedScope,
      priority: parsed.priority || newTaskPriority,
      dueDate: parsed.dueDate || newTaskDueDate || undefined,
      scheduledTime: parsed.scheduledTime,
      durationMin: parsed.durationMin,
      recurrence: parsed.recurrence,
      evening: parsed.evening,
    });
    if (!item) {
      focusNewTaskInput();
      return;
    }
    if (statusFilter === 'completed') {
      setStatusFilter('all');
    }
    onChangeTasks([item, ...tasks]);
    setNewTaskTitle('');
    setNewTaskDueDate('');
    taskInputRef.current?.focus();
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    submitNewTask();
  };

  const handleToggleTask = (id: string) => {
    const { nextTasks, clonedNextTask } = toggleTaskWithRecurrence(tasks, id);
    if (clonedNextTask) {
      pushUndoSnapshot(`تمت جدولة التكرار القادم لـ "${clonedNextTask.title}"`, tasks);
    }
    onChangeTasks(nextTasks);
  };

  const handleSetTaskStatus = (id: string, nextStatus: 'todo' | 'doing' | 'done') => {
    const { nextTasks, clonedNextTask } = applyTaskStatusWithRecurrence(tasks, id, nextStatus);
    if (clonedNextTask) {
      pushUndoSnapshot(`تمت جدولة التكرار القادم لـ "${clonedNextTask.title}"`, tasks);
    }
    onChangeTasks(nextTasks);
  };

  const handleAddSubtask = (taskId: string) => {
    const title = (subtaskDrafts[taskId] || '').trim();
    if (!title) return;
    const sub: TaskSubtask = {
      id: `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title,
      completed: false,
    };
    onChangeTasks(
      tasks.map((t) =>
        t.id === taskId ? { ...t, subtasks: [...(t.subtasks || []), sub] } : t
      )
    );
    setSubtaskDrafts((prev) => ({ ...prev, [taskId]: '' }));
  };

  const handleToggleSubtask = (taskId: string, subId: string) => {
    onChangeTasks(
      tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: (t.subtasks || []).map((s) =>
                s.id === subId ? { ...s, completed: !s.completed } : s
              ),
            }
          : t
      )
    );
  };

  const handleCyclePriority = (id: string) => {
    const order: TaskItem['priority'][] = ['normal', 'high', 'urgent'];
    onChangeTasks(
      tasks.map((t) => {
        if (t.id !== id) return t;
        const nextP = order[(order.indexOf(t.priority) + 1) % order.length];
        return { ...t, priority: nextP };
      })
    );
  };

  const handleDeleteTask = (id: string) => {
    const removed = tasks.find((t) => t.id === id);
    if (removed) {
      pushUndoSnapshot(`تم حذف "${removed.title}"`, tasks);
    }
    onChangeTasks(tasks.filter((t) => t.id !== id));
    if (focusedTaskId === id) setFocusedTaskId(null);
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    const g: AnnualGoal = {
      id: `goal-${Date.now()}`,
      title: newGoalTitle.trim(),
      category: 'هدف سنوي',
      progress: 0,
      completed: false,
    };
    onChangeGoals([...annualGoals, g]);
    setNewGoalTitle('');
  };

  return (
    <div
      className={`flex flex-col h-full text-zinc-100 select-none relative ${
        isMaximized && !embeddedInNotes ? 'bg-[#090a0d]' : ''
      }`}
    >
      {/* Pure Minimal Top Bar when standalone maximized; compact header when embedded or widget */}
      {isMaximized && !embeddedInNotes ? (
        <header
          data-testid="tasks-top-bar"
          className="h-12 px-5 border-b border-white/[0.07] bg-[#0c0d11]/95 backdrop-blur-2xl flex items-center justify-between shrink-0 z-30"
        >
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="text-[14.5px] font-bold text-white tracking-tight whitespace-nowrap">
              المهام
            </h1>
            <span className="text-[11px] font-mono tabular-nums text-zinc-400">
              {completedCount}/{tasks.length} · {completionPercent}%
            </span>
          </div>
          {onToggleMaximize && <WindowExitButton onExit={onToggleMaximize} />}
        </header>
      ) : (
        <div
          className={`flex items-center justify-between gap-1.5 ${
            compactPanel ? 'px-2.5' : 'px-4'
          } py-2.5 border-b border-white/[0.07] bg-[#0b0c10] shrink-0`}
        >
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-xs font-bold text-white tracking-tight whitespace-nowrap shrink-0">
              {embeddedInNotes ? 'المهام' : 'مهام الأسبوع'}
            </span>
            <span className="text-[11px] font-mono text-zinc-400 tabular-nums shrink-0">
              {completedCount}/{tasks.length}
              {!compactPanel ? ` · ${completionPercent}%` : ''}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 relative">
            <div className="relative" ref={toolsMenuRef}>
              <button
                type="button"
                onClick={() => setToolsMenuOpen((v) => !v)}
                aria-label="أدوات المهام"
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  toolsMenuOpen || showPomodoro
                    ? 'bg-white text-zinc-950 border-white'
                    : 'bg-white/[0.05] border-white/[0.08] text-zinc-300 hover:text-white hover:bg-white/[0.1]'
                }`}
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
              {toolsMenuOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-48 rounded-xl bg-[#111216] border border-white/[0.12] shadow-2xl p-1.5 z-50 text-xs space-y-0.5">
                  <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/[0.07] mb-1 pb-1.5 text-[11px]">
                    <span className="text-zinc-400">طريقة العرض</span>
                    <div className="flex items-center bg-[#090a0d] border border-white/[0.08] rounded-md p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode('list');
                          setToolsMenuOpen(false);
                        }}
                        aria-label="عرض القائمة"
                        className={`p-1 rounded cursor-pointer ${
                          viewMode === 'list' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                        }`}
                      >
                        <ListTodo className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode('kanban');
                          setToolsMenuOpen(false);
                        }}
                        aria-label="لوحة كانبان (Kanban)"
                        className={`p-1 rounded cursor-pointer ${
                          viewMode === 'kanban' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                        }`}
                      >
                        <Columns3 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  {onOpenFocusMode && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenFocusMode(focusedTaskId || undefined);
                        setToolsMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-100 font-medium text-right cursor-pointer"
                    >
                      <Target className="w-3.5 h-3.5 text-zinc-400" />
                      <span>وضع التركيز العميق</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowPomodoro(!showPomodoro);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-200 font-medium text-right cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Timer className="w-3.5 h-3.5 text-zinc-400" />
                      <span>مؤقت بومودورو</span>
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">{formattedTimer}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowGoalsDrawer(true);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-200 font-medium text-right cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Trophy className="w-3.5 h-3.5 text-zinc-400" />
                      <span>الأهداف السنوية</span>
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">{annualGoals.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeTasks(tasks.filter((t) => !t.completed));
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-300 text-right cursor-pointer"
                  >
                    <Folder className="w-3.5 h-3.5 text-zinc-400" />
                    <span>أرشفة المكتملة</span>
                  </button>
                </div>
              )}
            </div>

            {!embeddedInNotes && onToggleMaximize && (
              <button
                type="button"
                onClick={onToggleMaximize}
                aria-label="تكبير نافذة المهام"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.08] text-zinc-200 shrink-0 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Standalone Maximized Workspace Toolbar (moved cleanly below the pure top bar) */}
      {isMaximized && !embeddedInNotes && (
        <div
          data-testid="tasks-workspace-toolbar"
          className="shrink-0 px-5 py-2.5 border-b border-white/[0.07] bg-[#0b0c10] flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-1 bg-[#111216] border border-white/[0.08] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors cursor-pointer ${
                viewMode === 'list' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ListTodo className="w-3.5 h-3.5" />
              <span>قائمة</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors cursor-pointer ${
                viewMode === 'kanban' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>لوحة كانبان</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenFocusMode && (
              <button
                type="button"
                onClick={() => onOpenFocusMode(focusedTaskId || undefined)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] text-zinc-200 text-[11.5px] font-medium cursor-pointer transition-colors"
              >
                <Target className="w-3.5 h-3.5 text-zinc-400" />
                <span>جلسة تركيز</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPomodoro((v) => !v)}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-[11.5px] font-medium cursor-pointer transition-colors ${
                showPomodoro
                  ? 'bg-white text-zinc-950 border-white font-semibold'
                  : 'bg-white/[0.05] hover:bg-white/[0.11] border-white/[0.08] text-zinc-200'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{formattedTimer}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowGoalsDrawer(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] text-zinc-200 text-[11.5px] font-medium cursor-pointer transition-colors"
            >
              <Trophy className="w-3.5 h-3.5 text-zinc-400" />
              <span>الأهداف ({annualGoals.length})</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTasks(tasks.filter((t) => !t.completed))}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.07] text-zinc-400 hover:text-white text-[11.5px] font-medium cursor-pointer transition-colors"
            >
              <Folder className="w-3.5 h-3.5" />
              <span>أرشفة المكتملة</span>
            </button>
          </div>
        </div>
      )}

      {/* Interactive Pomodoro Focus Bar */}
      {showPomodoro && (
        <div className="px-4 py-2.5 bg-[#111216] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center bg-[#090a0d] rounded-lg p-0.5 border border-white/[0.08] text-[10.5px]">
              <button
                type="button"
                onClick={() => switchPomodoroMode('focus')}
                className={`px-2.5 py-0.5 rounded-md font-semibold cursor-pointer ${
                  pomodoroMode === 'focus' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                }`}
              >
                تركيز 25د
              </button>
              <button
                type="button"
                onClick={() => switchPomodoroMode('break')}
                className={`px-2.5 py-0.5 rounded-md font-semibold cursor-pointer ${
                  pomodoroMode === 'break' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                }`}
              >
                استراحة 5د
              </button>
            </div>
            <span className="font-mono text-sm font-bold text-white tabular-nums">
              {formattedTimer}
            </span>
            {focusedTask && (
              <span className="text-[11px] text-zinc-400 truncate max-w-[160px]">
                · {focusedTask.title}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTimerRunning(!timerRunning)}
              className="flex items-center gap-1.5 h-7 px-3 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-[11px] cursor-pointer"
            >
              {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
              <span>{timerRunning ? 'إيقاف مؤقت' : 'ابدأ التركيز'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setSecondsLeft(pomodoroMode === 'focus' ? 25 * 60 : 5 * 60);
              }}
              aria-label="إعادة ضبط المؤقت"
              className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Weekly Progress Bar */}
      {tasks.length > 0 && (
        <div className="px-4 pt-3 flex items-center gap-2.5 text-[11px]">
          <span className="text-zinc-400 shrink-0 font-medium">نسبة الإنجاز</span>
          <div className="flex-1 h-1 bg-white/[0.08] rounded-full overflow-hidden">
            <div
              className="h-full bg-white/85 transition-all duration-500 rounded-full"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
          <span className="font-mono font-semibold text-zinc-200 tabular-nums">{completionPercent}%</span>
        </div>
      )}

      {/* Add Task Input Bar */}
      <form
        onSubmit={handleAddTask}
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1.5 px-3 pt-2.5 pb-2"
      >
        <input
          ref={taskInputRef}
          type="text"
          value={newTaskTitle}
          onChange={(e) => setNewTaskTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submitNewTask();
            }
          }}
          placeholder={isMaximized ? 'اكتب مهمة ذكية (مثال: مراجعة غداً 45د يومياً !)...' : 'مهمة جديدة...'}
          aria-label="إضافة مهمة"
          className={`flex-1 min-w-0 select-text bg-black/30 border rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35 transition-colors ${
            inputAttention ? 'border-white/50 ring-1 ring-white/25' : 'border-white/[0.14]'
          }`}
        />
        <button
          type="button"
          onClick={() =>
            setNewTaskPriority((p) => (p === 'normal' ? 'high' : p === 'high' ? 'urgent' : 'normal'))
          }
          aria-label="أولوية المهمة الجديدة"
          className={`px-2 py-1.5 rounded-xl text-[10px] font-bold border shrink-0 whitespace-nowrap transition-colors ${
            newTaskPriority === 'urgent'
              ? 'bg-rose-400/15 border-rose-400/35 text-rose-200'
              : newTaskPriority === 'high'
              ? 'bg-amber-300/15 border-amber-300/35 text-amber-200'
              : 'bg-white/[0.07] border-white/[0.12] text-zinc-300 hover:text-white'
          }`}
        >
          {newTaskPriority === 'urgent' ? 'عاجل' : newTaskPriority === 'high' ? 'مهم' : 'عادي'}
        </button>
        {isMaximized && (
          <select
            aria-label="نطاق المهمة"
            value={selectedScope}
            onChange={(e) => setSelectedScope(e.target.value as TaskItem['scope'])}
            className="select-text bg-black/30 border border-white/[0.14] rounded-xl px-2 py-1.5 text-[11px] text-zinc-200 focus:outline-none shrink-0"
          >
            <option value="الأسبوع" className="bg-zinc-900">الأسبوع</option>
            <option value="اليوم" className="bg-zinc-900">اليوم</option>
            <option value="الشهر" className="bg-zinc-900">الشهر</option>
          </select>
        )}
        <button
          type="button"
          onClick={submitNewTask}
          aria-label="إضافة المهمة"
          className="p-1.5 rounded-xl bg-zinc-200 hover:bg-white text-zinc-950 font-bold transition-colors shrink-0 cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" />
        </button>
      </form>

      {/* Quiet Smart-Capture Hint Strip (Unboxed Typography) */}
      {parsedInputPreview.detectedHints.length > 0 && (
        <div className="px-3 pb-1 text-[10px] text-sky-300/90 font-semibold truncate">
          استخراج تلقائي: {parsedInputPreview.detectedHints.join(' · ')}
        </div>
      )}

      {/* 1-Click Undo Toast Inside Tasks */}
      {undoState && (
        <div className="mx-2.5 mb-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-900/68 backdrop-blur-xl border border-sky-400/35 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-200 truncate">{undoState.label}</span>
          <button
            type="button"
            onClick={() => {
              onChangeTasks(undoState.prevTasks);
              setUndoState(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-200 hover:bg-white text-zinc-950 font-extrabold shrink-0 cursor-pointer"
          >
            <Undo2 className="w-3 h-3" />
            <span>تراجع</span>
          </button>
        </div>
      )}

      {/* Days of the Week + Status Filter Bar */}
      {isMaximized ? (
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-1.5 border-b border-white/[0.12] text-[11px]">
          <div className="flex flex-wrap items-center gap-0.5">
            {DAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-1.5 py-0.5 rounded-md transition-colors shrink-0 ${
                  selectedDay === day
                    ? 'bg-slate-200/15 text-white border border-slate-300/45 font-bold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.05]'
                }`}
              >
                {day}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'pending', label: 'قيد التنفيذ' },
                { id: 'completed', label: 'مكتملة' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-1.5 py-0.5 rounded text-[10px] ${
                  statusFilter === st.id
                    ? 'bg-emerald-500/25 text-emerald-300 font-bold border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 px-3 py-1 border-b border-white/[0.12] text-[10px]">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'pending', label: 'نشط' },
                { id: 'completed', label: 'منجز' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                  statusFilter === st.id
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <select
            aria-label="تصفية حسب اليوم"
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value as TaskItem['day'])}
            className="bg-black/35 border border-white/[0.14] rounded-lg px-2 py-0.5 text-[10px] text-slate-300 focus:outline-none"
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d === 'الكل' ? 'كل الأيام' : d}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Tasks List, Kanban Board, or Empty State */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col">
        {viewMode === 'kanban' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1 min-h-0">
            {(
              [
                { id: 'todo', label: 'للتنفيذ', accent: 'text-slate-200 border-white/[0.15]' },
                { id: 'doing', label: 'جاري العمل', accent: 'text-sky-300 border-sky-400/30' },
                { id: 'done', label: 'مكتمل', accent: 'text-emerald-300 border-emerald-400/30' },
              ] as const
            ).map((col) => {
              const colTasks = filteredTasks.filter((t) => {
                const st = t.completed ? 'done' : t.status || 'todo';
                return st === col.id;
              });
              return (
                <div
                  key={col.id}
                  className={`rounded-xl bg-black/20 border ${col.accent} p-2 flex flex-col gap-1.5 min-h-[140px]`}
                >
                  <div className="flex items-center justify-between px-1 pb-1 border-b border-white/10 text-[11px] font-extrabold">
                    <span>{col.label}</span>
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {colTasks.length}
                    </span>
                  </div>
                  <div className="space-y-1.5 overflow-y-auto flex-1">
                    {colTasks.length === 0 ? (
                      <div className="text-[10px] text-slate-500 text-center py-4">فارغ</div>
                    ) : (
                      colTasks.map((task) => (
                        <div
                          key={task.id}
                          className="p-2 rounded-xl bg-white/[0.06] border border-white/10 space-y-1.5 text-xs"
                        >
                          <div className="font-bold text-slate-100 leading-snug">{task.title}</div>
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span className="text-slate-400">
                              {task.day}
                              {task.dueDate ? ` · ${task.dueDate}` : ''}
                            </span>
                            <div className="flex items-center gap-0.5">
                              {col.id !== 'doing' && (
                                <button
                                  type="button"
                                  onClick={() => handleSetTaskStatus(task.id, 'doing')}
                                  className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 font-bold"
                                >
                                  بدء
                                </button>
                              )}
                              {col.id !== 'done' && (
                                <button
                                  type="button"
                                  onClick={() => handleSetTaskStatus(task.id, 'done')}
                                  className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 font-bold"
                                >
                                  إنجاز
                                </button>
                              )}
                              {col.id === 'done' && (
                                <button
                                  type="button"
                                  onClick={() => handleSetTaskStatus(task.id, 'todo')}
                                  className="px-1.5 py-0.5 rounded bg-white/[0.08] text-slate-300 font-bold"
                                >
                                  إعادة
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : filteredTasks.length === 0 ? (
          <button
            type="button"
            onClick={focusNewTaskInput}
            className="nexus-inner-card flex-1 rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-2 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center">
              <Calendar className="w-5 h-5 text-emerald-300" />
            </div>
            <span className="text-xs font-bold text-slate-400">لا توجد مهام</span>
            <span className="text-[10px] text-emerald-300/80 font-bold">اضغط لكتابة مهمة جديدة</span>
          </button>
        ) : (
          <div className="space-y-2 self-stretch">
            {filteredTasks.map((task) => {
              const isExpanded = expandedTaskId === task.id;
              const subs = task.subtasks || [];
              const subsDone = subs.filter((s) => s.completed).length;
              return (
                <div
                  key={task.id}
                  className={`rounded-xl px-3 py-2.5 bg-white/[0.04] hover:bg-white/[0.075] border transition-all space-y-2 ${
                    focusedTaskId === task.id
                      ? 'border-white/40 ring-1 ring-white/25'
                      : 'border-white/[0.09] hover:border-white/[0.18]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={task.completed}
                        aria-label={`${task.completed ? 'إلغاء إنجاز' : 'إنجاز'} ${task.title}`}
                        onClick={() => handleToggleTask(task.id)}
                        className={`w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          task.completed
                            ? 'bg-zinc-100 border-zinc-100 text-zinc-950'
                            : 'border-zinc-500 hover:border-zinc-200 bg-black/25'
                        }`}
                      >
                        {task.completed && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>
                      <div className="truncate flex-1">
                        <div className="flex items-center gap-1.5">
                          <p
                            className={`text-[12.5px] font-semibold truncate ${
                              task.completed ? 'line-through text-zinc-500' : 'text-zinc-100'
                            }`}
                          >
                            {task.title}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCyclePriority(task.id)}
                            aria-label="تغيير الأولوية"
                            className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-bold shrink-0 cursor-pointer transition-colors ${
                              task.priority === 'urgent'
                                ? 'bg-rose-400/15 text-rose-200 border border-rose-400/30'
                                : task.priority === 'high'
                                ? 'bg-amber-300/15 text-amber-200 border border-amber-300/25'
                                : 'bg-white/[0.06] text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {task.priority === 'urgent' ? (
                              <span className="inline-flex items-center gap-0.5">
                                <Flame className="w-2.5 h-2.5" /> عاجل
                              </span>
                            ) : task.priority === 'high' ? (
                              <span className="inline-flex items-center gap-0.5">
                                <Zap className="w-2.5 h-2.5" /> مهم
                              </span>
                            ) : (
                              'عادي'
                            )}
                          </button>
                          {subs.length > 0 && (
                            <span className="text-[10px] font-mono text-zinc-300 tabular-nums shrink-0">
                              {subsDone}/{subs.length}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-zinc-400 font-medium tabular-nums truncate mt-0.5">
                          {task.day} · {task.scope}
                          {task.durationMin ? ` · ${task.durationMin}د` : ''}
                          {task.scheduledTime ? ` · @${task.scheduledTime}` : ''}
                          {task.recurrence && task.recurrence !== 'none'
                            ? ` · ${
                                task.recurrence === 'daily'
                                  ? 'يومياً'
                                  : task.recurrence === 'weekly'
                                  ? 'أسبوعياً'
                                  : 'شهرياً'
                              }`
                            : ''}
                          {task.evening ? ' · مساءً' : ''}
                          {task.status === 'doing' && !task.completed ? ' · جاري العمل' : ''}
                          {task.dueDate ? ` · ${task.dueDate}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                        aria-label="مهام فرعية وتفاصيل"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronLeft className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenFocusMode) {
                            onOpenFocusMode(task.id);
                          } else {
                            setFocusedTaskId(task.id);
                            setShowPomodoro(true);
                            setTimerRunning(true);
                          }
                        }}
                        aria-label="بدء جلسة تركيز عميق على هذه المهمة"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-emerald-500/15 transition"
                      >
                        <Timer className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(task.id)}
                        aria-label={`حذف المهمة ${task.title}`}
                        className="text-slate-400 hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-500/15 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Expandable Subtasks, Duration, Recurrence & Evening Panel */}
                  {isExpanded && (
                    <div className="pt-2 border-t border-white/[0.12] space-y-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="inline-flex items-center gap-1 bg-black/32 border border-white/[0.14] rounded-lg px-2 py-0.5">
                          <Repeat className="w-3 h-3 text-sky-300" />
                          <select
                            aria-label="تكرار المهمة"
                            value={task.recurrence || 'none'}
                            onChange={(e) =>
                              onChangeTasks(
                                tasks.map((t) =>
                                  t.id === task.id
                                    ? {
                                        ...t,
                                        recurrence:
                                          e.target.value === 'none'
                                            ? undefined
                                            : (e.target.value as TaskRecurrence),
                                      }
                                    : t
                                )
                              )
                            }
                            className="bg-transparent text-[10px] text-slate-200 focus:outline-none"
                          >
                            <option value="none" className="bg-zinc-900/68 backdrop-blur-xl">بلا تكرار</option>
                            <option value="daily" className="bg-zinc-900/68 backdrop-blur-xl">يومياً</option>
                            <option value="weekly" className="bg-zinc-900/68 backdrop-blur-xl">أسبوعياً</option>
                            <option value="monthly" className="bg-zinc-900/68 backdrop-blur-xl">شهرياً</option>
                          </select>
                        </div>

                        <select
                          aria-label="مدة المهمة المخصصة"
                          value={task.durationMin || 30}
                          onChange={(e) =>
                            onChangeTasks(
                              tasks.map((t) =>
                                t.id === task.id
                                  ? { ...t, durationMin: Number(e.target.value) }
                                  : t
                              )
                            )
                          }
                          className="bg-black/32 border border-white/[0.14] rounded-lg px-2 py-0.5 text-[10px] text-slate-200 font-mono"
                        >
                          <option value={15}>15د</option>
                          <option value={30}>30د</option>
                          <option value={45}>45د</option>
                          <option value={60}>60د</option>
                          <option value={90}>90د</option>
                        </select>

                        <button
                          type="button"
                          onClick={() =>
                            onChangeTasks(
                              tasks.map((t) =>
                                t.id === task.id ? { ...t, evening: !t.evening } : t
                              )
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold ${
                            task.evening
                              ? 'bg-indigo-500/25 border-indigo-400/40 text-indigo-200'
                              : 'bg-black/32 border-white/[0.14] text-slate-300'
                          }`}
                        >
                          <Moon className="w-3 h-3" />
                          <span>مساءً</span>
                        </button>
                      </div>

                      {subs.map((sub) => (
                        <label
                          key={sub.id}
                          className="flex items-center gap-2 text-slate-200 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={sub.completed}
                            onChange={() => handleToggleSubtask(task.id, sub.id)}
                            className="w-3.5 h-3.5 accent-emerald-500 rounded"
                          />
                          <span className={sub.completed ? 'line-through text-slate-500' : ''}>
                            {sub.title}
                          </span>
                        </label>
                      ))}
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={subtaskDrafts[task.id] || ''}
                          onChange={(e) =>
                            setSubtaskDrafts((p) => ({ ...p, [task.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddSubtask(task.id);
                            }
                          }}
                          placeholder="إضافة خطوة فرعية..."
                          className="flex-1 bg-black/32 border border-white/[0.14] rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none"
                        />
                        <input
                          type="date"
                          value={task.dueDate || ''}
                          onChange={(e) =>
                            onChangeTasks(
                              tasks.map((t) =>
                                t.id === task.id
                                  ? { ...t, dueDate: e.target.value || undefined }
                                  : t
                              )
                            )
                          }
                          aria-label="تاريخ الاستحقاق"
                          className="bg-black/32 border border-white/[0.14] rounded-lg px-1.5 py-1 text-[10px] text-slate-300 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddSubtask(task.id)}
                          className="px-2 py-1 rounded-lg bg-zinc-200 text-zinc-950 font-extrabold text-[10px]"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Integrated Today Ritual, Habits, Events, Finance & Annual Goals Footer */}
      <div className="px-2.5 py-1.5 border-t border-white/[0.12] flex items-center justify-between gap-1.5 text-[10px] font-bold whitespace-nowrap">
        {onOpenPlanner ? (
          <div className="flex items-center gap-2 min-w-0 overflow-hidden">
            <button
              type="button"
              onClick={() => onOpenPlanner('today')}
              className="inline-flex items-center gap-1 text-sky-300 hover:text-white transition-colors shrink-0"
            >
              <Sun className="w-3 h-3" />
              <span>اليوم</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPlanner('habits')}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors shrink-0"
            >
              <Flame className="w-3 h-3 text-sky-300" />
              <span className="font-mono tabular-nums">
                عادات {habitsDoneToday}/{habitsTotal}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPlanner('calendar')}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors shrink-0"
            >
              <Calendar className="w-3 h-3 text-sky-300" />
              <span className="font-mono tabular-nums">مواعيد {todayEventsCount}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPlanner('finance')}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors truncate"
            >
              <Wallet className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="font-mono tabular-nums">{netBalance.toLocaleString()}</span>
            </button>
          </div>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={() => setShowGoalsDrawer(!showGoalsDrawer)}
          className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.14] text-slate-200 font-bold transition-colors shrink-0"
        >
          <Trophy className="w-3 h-3 text-sky-300" />
          <span>الأهداف</span>
          {isMaximized && <ArrowUpRight className="w-3 h-3" />}
        </button>
      </div>

      {/* Annual Goals Drawer */}
      {showGoalsDrawer && (
        <div className="absolute inset-0 z-20 bg-zinc-950/80 backdrop-blur-2xl p-3 flex flex-col">
          <div className="flex items-center justify-between pb-2 border-b border-white/12">
            <div className="flex items-center gap-1.5 text-slate-100 text-xs font-bold">
              <Trophy className="w-4 h-4 text-sky-300" />
              <span>الأهداف السنوية الكبرى ({annualGoals.length})</span>
            </div>
            <button
              type="button"
              onClick={() => setShowGoalsDrawer(false)}
              className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/18 text-xs text-slate-200"
            >
              إغلاق
            </button>
          </div>

          <form onSubmit={handleAddGoal} className="flex gap-1.5 my-2">
            <input
              type="text"
              value={newGoalTitle}
              onChange={(e) => setNewGoalTitle(e.target.value)}
              placeholder="إضافة هدف سنوي جديد..."
              className="flex-1 bg-black/30 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-extrabold"
            >
              إضافة
            </button>
          </form>

          <div className="flex-1 overflow-y-auto space-y-2">
            {annualGoals.map((goal) => (
              <div
                key={goal.id}
                className="p-2.5 rounded-xl bg-white/[0.06] border border-white/12 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-100">{goal.title}</span>
                  <span className="font-mono text-sky-300 tabular-nums">{goal.progress}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={goal.progress}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onChangeGoals(
                      annualGoals.map((g) =>
                        g.id === goal.id ? { ...g, progress: val, completed: val === 100 } : g
                      )
                    );
                  }}
                  className="w-full accent-sky-400 h-1.5 bg-white/[0.08] rounded-lg cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});

TasksWindow.displayName = 'TasksWindow';
