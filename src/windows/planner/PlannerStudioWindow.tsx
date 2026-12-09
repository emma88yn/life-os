import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Flame,
  LayoutGrid,
  Maximize2,
  Plus,
  Timer,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  CalendarEvent,
  FinanceEntry,
  FocusStats,
  HabitItem,
  TaskItem,
} from '../../types/nexus.ts';
import {
  buildMonthCalendarGrid,
  buildTaskItem,
  calculateHabitStreak,
  classifyEisenhowerQuadrant,
  computeFinanceSummary,
  getArabicDayName,
  getLastNDaysIso,
  getTodayIsoDate,
  toggleHabitDate,
  toggleTaskWithRecurrence,
} from '../../utils/nexusLogic.ts';
import { WindowExitButton } from '../../shared/WindowExitButton.tsx';

export type PlannerTabId = 'today' | 'habits' | 'calendar' | 'finance' | 'matrix';

interface PlannerStudioWindowProps {
  habits: HabitItem[];
  calendarEvents: CalendarEvent[];
  financeEntries: FinanceEntry[];
  tasks?: TaskItem[];
  focusStats?: FocusStats;
  onChangeTasks?: (tasks: TaskItem[]) => void;
  onChangeFocusCapacity?: (capacityMin: number) => void;
  onOpenFocusMode?: (taskId?: string) => void;
  onChangeHabits: (habits: HabitItem[]) => void;
  onChangeEvents: (events: CalendarEvent[]) => void;
  onChangeFinance: (entries: FinanceEntry[]) => void;
  activeTab?: PlannerTabId;
  onTabChange?: (tab: PlannerTabId) => void;
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
}

const HABIT_CATEGORIES = ['صحة', 'تطوير', 'عمل', 'قراءة', 'روحاني'];
const HABIT_COLORS = ['#60a5fa', '#10b981', '#f59e0b', '#a78bfa', '#38bdf8'];
const FINANCE_CATEGORIES = ['عام', 'راتب', 'طعام', 'سكن', 'تنقل', 'تقنية', 'ترفيه'];
const DAY_HOURS = Array.from({ length: 16 }, (_, idx) => idx + 7); // 07:00 -> 22:00
const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];
const WEEKDAY_HEADERS = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

const PRIORITY_OPTIONS: { id: TaskItem['priority']; label: string; dot: string }[] = [
  { id: 'normal', label: 'عادي', dot: 'bg-zinc-400' },
  { id: 'high', label: 'مهم', dot: 'bg-amber-300' },
  { id: 'urgent', label: 'عاجل', dot: 'bg-rose-400' },
];

export const PlannerStudioWindow: React.FC<PlannerStudioWindowProps> = React.memo(
  ({
    habits,
    calendarEvents,
    financeEntries,
    tasks = [],
    onChangeTasks,
    onOpenFocusMode,
    onChangeHabits,
    onChangeEvents,
    onChangeFinance,
    activeTab: controlledTab,
    onTabChange,
    isMaximized = false,
    onToggleMaximize,
  }) => {
    const [internalTab, setInternalTab] = useState<PlannerTabId>('today');
    const activeTab = controlledTab ?? internalTab;
    const setTab = (tab: PlannerTabId) => {
      setInternalTab(tab);
      onTabChange?.(tab);
    };

    const [todayIso, setTodayIso] = useState<string>(() => getTodayIsoDate());
    useEffect(() => {
      const id = window.setInterval(() => {
        const next = getTodayIsoDate();
        setTodayIso((prev) => (prev === next ? prev : next));
      }, 30000);
      return () => window.clearInterval(id);
    }, []);
    const todayDayName = useMemo(() => getArabicDayName(0, todayIso), [todayIso]);

    // ---------------- TODAY TASKS & SCHEDULE ----------------
    const [taskDraft, setTaskDraft] = useState('');
    const [taskPriority, setTaskPriority] = useState<TaskItem['priority']>('normal');
    const [taskFilter, setTaskFilter] = useState<'active' | 'completed'>('active');
    const [selectedTaskForHour, setSelectedTaskForHour] = useState<string | null>(null);

    const activeTasks = useMemo(() => tasks.filter((t) => !t.completed), [tasks]);
    const completedTasks = useMemo(() => tasks.filter((t) => t.completed), [tasks]);

    const handleAddTask = (e: React.FormEvent) => {
      e.preventDefault();
      if (!onChangeTasks || !taskDraft.trim()) return;
      const item = buildTaskItem({
        title: taskDraft,
        selectedDay: todayDayName,
        scope: 'اليوم',
        priority: taskPriority,
        dueDate: todayIso,
      });
      if (!item) return;
      onChangeTasks([item, ...tasks]);
      setTaskDraft('');
    };

    const handleToggleTask = (taskId: string) => {
      if (!onChangeTasks) return;
      onChangeTasks(toggleTaskWithRecurrence(tasks, taskId).nextTasks);
    };

    const handleDeleteTask = (taskId: string) => {
      if (!onChangeTasks) return;
      if (selectedTaskForHour === taskId) setSelectedTaskForHour(null);
      onChangeTasks(tasks.filter((t) => t.id !== taskId));
    };

    const assignTaskToHour = (taskId: string, hour: number | undefined) => {
      if (!onChangeTasks) return;
      const timeStr = typeof hour === 'number' ? `${String(hour).padStart(2, '0')}:00` : undefined;
      onChangeTasks(
        tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                scheduledTime: timeStr,
                dueDate: typeof hour === 'number' ? todayIso : t.dueDate,
                scope: typeof hour === 'number' ? 'اليوم' : t.scope,
              }
            : t
        )
      );
      setSelectedTaskForHour(null);
    };

    const selectedTaskObj = useMemo(
      () => tasks.find((t) => t.id === selectedTaskForHour) || null,
      [tasks, selectedTaskForHour]
    );

    // ---------------- HABITS ----------------
    const last7Days = useMemo(() => getLastNDaysIso(7, todayIso), [todayIso]);
    const [habitTitle, setHabitTitle] = useState('');
    const [habitCategory, setHabitCategory] = useState(HABIT_CATEGORIES[0]);

    const habitsDoneToday = useMemo(
      () => habits.filter((h) => h.completedDates.includes(todayIso)).length,
      [habits, todayIso]
    );
    const longestStreak = useMemo(
      () => habits.reduce((best, h) => Math.max(best, calculateHabitStreak(h.completedDates, todayIso)), 0),
      [habits, todayIso]
    );

    const handleAddHabit = (e: React.FormEvent) => {
      e.preventDefault();
      const title = habitTitle.trim();
      if (!title) return;
      const newHabit: HabitItem = {
        id: `habit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        category: habitCategory,
        color: HABIT_COLORS[habits.length % HABIT_COLORS.length],
        targetDaysPerWeek: 7,
        completedDates: [],
        createdAt: new Date().toISOString(),
      };
      onChangeHabits([newHabit, ...habits]);
      setHabitTitle('');
    };

    // ---------------- CALENDAR ----------------
    const nowDate = useMemo(() => new Date(), []);
    const [calYear, setCalYear] = useState(nowDate.getFullYear());
    const [calMonth, setCalMonth] = useState(nowDate.getMonth());
    const [selectedDate, setSelectedDate] = useState(todayIso);
    const [eventTitle, setEventTitle] = useState('');
    const [eventTime, setEventTime] = useState('10:00');

    const calendarCells = useMemo(() => buildMonthCalendarGrid(calYear, calMonth), [calYear, calMonth]);
    const eventsByDate = useMemo(() => {
      const map = new Map<string, CalendarEvent[]>();
      for (const ev of calendarEvents) {
        const list = map.get(ev.date) || [];
        list.push(ev);
        map.set(ev.date, list);
      }
      return map;
    }, [calendarEvents]);

    const selectedDateEvents = useMemo(
      () =>
        (eventsByDate.get(selectedDate) || []).sort((a, b) =>
          (a.time || '').localeCompare(b.time || '')
        ),
      [eventsByDate, selectedDate]
    );

    const handleAddEvent = (e: React.FormEvent) => {
      e.preventDefault();
      const title = eventTitle.trim();
      if (!title) return;
      const newEvent: CalendarEvent = {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        date: selectedDate,
        time: eventTime || undefined,
        category: 'موعد',
        color: '#38bdf8',
        completed: false,
      };
      onChangeEvents([...calendarEvents, newEvent]);
      setEventTitle('');
    };

    const stepMonth = (delta: -1 | 1) => {
      const next = new Date(calYear, calMonth + delta, 1);
      setCalYear(next.getFullYear());
      setCalMonth(next.getMonth());
    };

    // ---------------- FINANCE ----------------
    const [financeType, setFinanceType] = useState<'expense' | 'income'>('expense');
    const [financeTitle, setFinanceTitle] = useState('');
    const [financeAmount, setFinanceAmount] = useState('');
    const [financeCategory, setFinanceCategory] = useState(FINANCE_CATEGORIES[0]);

    const financeSummary = useMemo(() => computeFinanceSummary(financeEntries), [financeEntries]);

    const handleAddFinance = (e: React.FormEvent) => {
      e.preventDefault();
      const amount = Number(financeAmount);
      const title = financeTitle.trim();
      if (!title || !Number.isFinite(amount) || amount <= 0) return;
      const entry: FinanceEntry = {
        id: `fin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        amount,
        type: financeType,
        category: financeCategory,
        date: todayIso,
      };
      onChangeFinance([entry, ...financeEntries]);
      setFinanceTitle('');
      setFinanceAmount('');
    };

    // ---------------- EISENHOWER MATRIX ----------------
    const [matrixDraft, setMatrixDraft] = useState('');
    const [matrixQuadrant, setMatrixQuadrant] = useState<
      'do_first' | 'schedule' | 'delegate' | 'eliminate'
    >('do_first');

    const matrixGroups = useMemo(() => {
      const groups: Record<'do_first' | 'schedule' | 'delegate' | 'eliminate', TaskItem[]> = {
        do_first: [],
        schedule: [],
        delegate: [],
        eliminate: [],
      };
      for (const t of activeTasks) {
        groups[classifyEisenhowerQuadrant(t)].push(t);
      }
      return groups;
    }, [activeTasks]);

    const handleAddMatrixTask = (e: React.FormEvent) => {
      e.preventDefault();
      if (!onChangeTasks || !matrixDraft.trim()) return;
      const priority: TaskItem['priority'] =
        matrixQuadrant === 'do_first'
          ? 'urgent'
          : matrixQuadrant === 'schedule'
            ? 'high'
            : 'normal';
      const item = buildTaskItem({
        title: matrixDraft,
        selectedDay: todayDayName,
        scope: matrixQuadrant === 'do_first' || matrixQuadrant === 'delegate' ? 'اليوم' : 'الأسبوع',
        priority,
        dueDate: matrixQuadrant === 'do_first' || matrixQuadrant === 'delegate' ? todayIso : undefined,
      });
      if (!item) return;
      onChangeTasks([item, ...tasks]);
      setMatrixDraft('');
    };

    const navTabs: { id: PlannerTabId; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
      { id: 'today', label: 'اليوم', Icon: Compass },
      { id: 'habits', label: 'العادات', Icon: Flame },
      { id: 'calendar', label: 'التقويم', Icon: CalendarIcon },
      { id: 'finance', label: 'الميزانية', Icon: Wallet },
      { id: 'matrix', label: 'الأولويات', Icon: LayoutGrid },
    ];

    return (
      <div
        data-testid="planner-studio-window"
        className={`flex flex-col h-full text-zinc-100 select-none overflow-hidden ${
          isMaximized ? 'bg-[#090a0d]' : ''
        }`}
      >
        {/* Pure Minimal Top Bar (ZERO extra buttons beside WindowExitButton when maximized) */}
        <header
          data-testid="planner-top-bar"
          className={`flex items-center justify-between gap-2 shrink-0 z-30 ${
            isMaximized
              ? 'h-12 px-5 border-b border-white/[0.07] bg-[#0c0d11]/95 backdrop-blur-2xl'
              : 'px-3.5 py-2.5 border-b border-white/[0.08] bg-white/[0.02]'
          }`}
        >
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1
              className={`font-bold text-white tracking-tight whitespace-nowrap truncate ${
                isMaximized ? 'text-[14.5px]' : 'text-xs'
              }`}
            >
              التخطيط
            </h1>
            <span className="text-[11px] text-zinc-400 font-mono tabular-nums truncate">
              {todayDayName} · {activeTasks.length} متبقية
            </span>
          </div>

          {onToggleMaximize &&
            (isMaximized ? (
              <WindowExitButton onExit={onToggleMaximize} />
            ) : (
              <button
                type="button"
                onClick={onToggleMaximize}
                aria-label="تكبير التخطيط"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.08] text-zinc-200 cursor-pointer transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            ))}
        </header>

        {/* Split Workspace: Clean Navigation Rail + Main Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside className="shrink-0 md:w-52 bg-[#0b0c10] border-b md:border-b-0 md:border-l border-white/[0.07] p-2.5 md:p-3 flex md:flex-col justify-between gap-2 overflow-x-auto no-scrollbar">
            <nav
              aria-label="أقسام التخطيط"
              className="flex md:flex-col items-center md:items-stretch gap-1"
            >
              {navTabs.map(({ id, label, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`planner-tab-${id}`}
                    onClick={() => setTab(id)}
                    className={`inline-flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap text-right ${
                      isActive
                        ? 'bg-white text-zinc-950'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            {onOpenFocusMode && (
              <div className="md:pt-3 md:border-t md:border-white/[0.07] shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenFocusMode()}
                  className="w-full inline-flex items-center justify-center gap-2 h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white hover:text-zinc-950 border border-white/[0.08] text-zinc-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Timer className="w-3.5 h-3.5 shrink-0" />
                  <span>جلسة تركيز</span>
                </button>
              </div>
            )}
          </aside>

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 bg-[#090a0d]">
            {/* ===================== 1. TODAY ===================== */}
            {activeTab === 'today' && (
              <div className="max-w-5xl mx-auto flex flex-col gap-5 h-full">
                {/* Quiet Top Summary Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.07]">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 tabular-nums">
                    <span className="font-bold text-white">{todayDayName}</span>
                    <span className="text-zinc-600">·</span>
                    <span>{activeTasks.length} مهام متبقية</span>
                    <span className="text-zinc-600">·</span>
                    <span className="text-zinc-200">{completedTasks.length} مكتملة</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0">
                  {/* Right Column: Quick Add & Clean Task List */}
                  <section className="lg:col-span-7 flex flex-col gap-4 min-h-0">
                    <form
                      onSubmit={handleAddTask}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-[#111216] border border-white/[0.08] rounded-xl p-2"
                    >
                    <input
                      type="text"
                      data-testid="planner-task-input"
                      value={taskDraft}
                      onChange={(e) => setTaskDraft(e.target.value)}
                      placeholder="اكتب مهمة جديدة واضغط Enter..."
                      className="flex-1 min-w-0 bg-transparent px-3 py-2 text-sm text-white placeholder-zinc-400 focus:outline-none"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      {PRIORITY_OPTIONS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setTaskPriority(p.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                            taskPriority === p.id
                              ? 'bg-white/[0.16] text-white'
                              : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${p.dot}`} />
                          <span>{p.label}</span>
                        </button>
                      ))}
                      <button
                        type="submit"
                        data-testid="planner-task-submit"
                        disabled={!taskDraft.trim()}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة</span>
                      </button>
                    </div>
                  </form>

                  {/* Filter Switch */}
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setTaskFilter('active')}
                      className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                        taskFilter === 'active'
                          ? 'bg-white/[0.14] text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      النشطة ({activeTasks.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskFilter('completed')}
                      className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                        taskFilter === 'completed'
                          ? 'bg-white/[0.14] text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      المكتملة ({completedTasks.length})
                    </button>
                  </div>

                  {/* Clean Task Rows */}
                  <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-white/[0.06] bg-white/[0.025] border border-white/[0.08] rounded-2xl">
                    {(taskFilter === 'active' ? activeTasks : completedTasks).length === 0 ? (
                      <div className="py-14 px-6 text-center text-sm text-zinc-400">
                        {taskFilter === 'active'
                          ? 'لا توجد مهام نشطة — أضف مهمتك الأولى بالأعلى وستظهر تلقائياً على يسار الساعة في الرئيسية.'
                          : 'لا توجد مهام مكتملة بعد.'}
                      </div>
                    ) : (
                      (taskFilter === 'active' ? activeTasks : completedTasks).map((task) => {
                        const isPicking = selectedTaskForHour === task.id;
                        const timeLabel = task.scheduledTime;
                        return (
                          <div
                            key={task.id}
                            className={`flex items-center gap-3 px-4 py-3 transition-colors group ${
                              isPicking ? 'bg-white/[0.1]' : 'hover:bg-white/[0.04]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleTask(task.id)}
                              aria-label={task.completed ? `إلغاء إنجاز ${task.title}` : `إنجاز ${task.title}`}
                              className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                task.completed
                                  ? 'bg-emerald-400 border-emerald-400 text-zinc-950'
                                  : 'border-white/25 hover:border-emerald-300 bg-white/[0.04]'
                              }`}
                            >
                              {task.completed && <Check className="w-3 h-3 stroke-[3]" />}
                            </button>

                            <div className="flex-1 min-w-0">
                              <div
                                className={`text-sm font-medium truncate ${
                                  task.completed ? 'line-through text-zinc-500' : 'text-zinc-100'
                                }`}
                              >
                                {task.title}
                              </div>
                            </div>

                            {(task.priority === 'urgent' || task.priority === 'high') && !task.completed && (
                              <span
                                aria-hidden="true"
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  task.priority === 'urgent' ? 'bg-rose-400' : 'bg-amber-300'
                                }`}
                              />
                            )}

                            {!task.completed && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedTaskForHour(isPicking ? null : task.id)
                                }
                                aria-label={`تحديد وقت للمهمة ${task.title}`}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
                                  isPicking
                                    ? 'bg-zinc-100 text-zinc-950'
                                    : timeLabel
                                      ? 'bg-white/[0.09] text-zinc-200 hover:bg-white/[0.16]'
                                      : 'text-zinc-400 opacity-70 group-hover:opacity-100 hover:bg-white/[0.08] hover:text-zinc-100'
                                }`}
                              >
                                <Clock className="w-3 h-3" />
                                <span dir="ltr" className="tabular-nums">
                                  {timeLabel || 'وقت'}
                                </span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              aria-label={`حذف المهمة ${task.title}`}
                              className="p-1.5 rounded-lg text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-rose-300 hover:bg-rose-500/15 transition-all cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>

                {/* Left Column: Clean Day Schedule */}
                <section className="lg:col-span-5 flex flex-col gap-3 min-h-0">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-bold text-zinc-300">جدول ساعات اليوم</h2>
                    {selectedTaskObj && (
                      <div className="flex items-center gap-1.5 text-[11px] text-amber-200 bg-amber-400/10 border border-amber-300/25 px-2.5 py-1 rounded-lg min-w-0">
                        <span className="truncate max-w-[160px]">
                          اختر ساعة لـ: {selectedTaskObj.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedTaskForHour(null)}
                          aria-label="إلغاء تحديد الساعة"
                          className="hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto bg-white/[0.025] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.05]">
                    {DAY_HOURS.map((hour) => {
                      const label = `${String(hour).padStart(2, '0')}:00`;
                      const hourTasks = activeTasks.filter((t) => t.scheduledTime === label);
                      const hourEvents = (eventsByDate.get(todayIso) || []).filter(
                        (ev) => ev.time && ev.time.startsWith(String(hour).padStart(2, '0'))
                      );
                      return (
                        <div
                          key={hour}
                          onClick={() => {
                            if (selectedTaskForHour) {
                              assignTaskToHour(selectedTaskForHour, hour);
                            }
                          }}
                          className={`flex items-start gap-3 px-3.5 py-2.5 min-h-[42px] transition-colors ${
                            selectedTaskForHour
                              ? 'cursor-pointer hover:bg-white/[0.08]'
                              : 'hover:bg-white/[0.025]'
                          }`}
                        >
                          <span
                            dir="ltr"
                            className="w-11 text-[11px] font-mono text-zinc-400 tabular-nums pt-0.5 shrink-0"
                          >
                            {label}
                          </span>
                          <div className="flex-1 min-w-0 flex flex-col gap-1">
                            {hourTasks.map((t) => (
                              <div
                                key={t.id}
                                className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-white/[0.09] text-xs text-zinc-100"
                              >
                                <span className="truncate font-medium">{t.title}</span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    assignTaskToHour(t.id, undefined);
                                  }}
                                  aria-label={`إزالة ${t.title} من الساعة ${label}`}
                                  className="text-zinc-400 hover:text-white cursor-pointer shrink-0"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                            {hourEvents.map((ev) => (
                              <div
                                key={ev.id}
                                className="px-2.5 py-1 rounded-lg bg-white/[0.07] border-r-2 border-white/70 text-xs text-zinc-200 truncate"
                              >
                                {ev.title}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ===================== 2. HABITS ===================== */}
          {activeTab === 'habits' && (
            <div className="max-w-4xl mx-auto flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08] text-xs text-zinc-300 tabular-nums">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">اليوم: {habitsDoneToday}/{habits.length}</span>
                  <span className="text-zinc-500">·</span>
                  <span>أطول سلسلة: {longestStreak} يوم</span>
                </div>
              </div>

              <form
                onSubmit={handleAddHabit}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white/[0.04] border border-white/[0.1] rounded-2xl p-2"
              >
                <input
                  type="text"
                  value={habitTitle}
                  onChange={(e) => setHabitTitle(e.target.value)}
                  placeholder="أضف عادة يومية جديدة (مثلاً: قراءة 20 دقيقة)..."
                  className="flex-1 min-w-0 bg-transparent px-3 py-2 text-sm text-white placeholder-zinc-400 focus:outline-none"
                />
                <select
                  value={habitCategory}
                  onChange={(e) => setHabitCategory(e.target.value)}
                  aria-label="تصنيف العادة"
                  className="bg-zinc-900/80 border border-white/[0.12] rounded-xl px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
                >
                  {HABIT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!habitTitle.trim()}
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة</span>
                </button>
              </form>

              <div className="bg-white/[0.025] border border-white/[0.08] rounded-2xl overflow-hidden">
                {habits.length === 0 ? (
                  <div className="py-14 px-6 text-center text-sm text-zinc-400">
                    لم تضف أي عادات بعد — ابدأ بعادة بسيطة وواظب عليها يومياً.
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-[minmax(0,1fr)_repeat(7,36px)_36px] items-center gap-1.5 px-4 py-2.5 border-b border-white/[0.08] text-[11px] text-zinc-400">
                      <span>العادة</span>
                      {last7Days.map((dayObj) => (
                        <span key={dayObj.iso} className="text-center font-mono tabular-nums">
                          {dayObj.shortNum}
                        </span>
                      ))}
                      <span />
                    </div>
                    <div className="divide-y divide-white/[0.06]">
                      {habits.map((habit) => {
                        const streak = calculateHabitStreak(habit.completedDates, todayIso);
                        return (
                          <div
                            key={habit.id}
                            className="grid grid-cols-[minmax(0,1fr)_repeat(7,36px)_36px] items-center gap-1.5 px-4 py-3 hover:bg-white/[0.03] transition-colors group"
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span
                                aria-hidden="true"
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: habit.color }}
                              />
                              <span className="text-sm font-medium text-zinc-100 truncate">
                                {habit.title}
                              </span>
                              {streak > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-[11px] text-amber-300 tabular-nums shrink-0">
                                  <Flame className="w-3 h-3" />
                                  {streak}
                                </span>
                              )}
                            </div>
                            {last7Days.map((dayObj) => {
                              const done = habit.completedDates.includes(dayObj.iso);
                              return (
                                <button
                                  key={dayObj.iso}
                                  type="button"
                                  onClick={() =>
                                    onChangeHabits(
                                      habits.map((h) =>
                                        h.id === habit.id ? toggleHabitDate(h, dayObj.iso) : h
                                      )
                                    )
                                  }
                                  aria-label={`${habit.title} - ${dayObj.iso}`}
                                  className={`w-7 h-7 mx-auto rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                                    done
                                      ? 'bg-emerald-400 border-emerald-400 text-zinc-950'
                                      : 'border-white/[0.14] bg-white/[0.03] hover:bg-white/[0.1]'
                                  }`}
                                >
                                  {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => onChangeHabits(habits.filter((h) => h.id !== habit.id))}
                              aria-label={`حذف العادة ${habit.title}`}
                              className="p-1.5 mx-auto rounded-lg text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-rose-300 hover:bg-rose-500/15 transition-all cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ===================== 3. CALENDAR ===================== */}
          {activeTab === 'calendar' && (
            <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Month Grid */}
              <section className="lg:col-span-7 bg-white/[0.025] border border-white/[0.08] rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stepMonth(-1)}
                      aria-label="الشهر السابق"
                      className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <h2 className="text-sm font-bold text-white min-w-[120px] text-center">
                      {ARABIC_MONTHS[calMonth]} {calYear}
                    </h2>
                    <button
                      type="button"
                      onClick={() => stepMonth(1)}
                      aria-label="الشهر التالي"
                      className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      setCalYear(d.getFullYear());
                      setCalMonth(d.getMonth());
                      setSelectedDate(todayIso);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-xs font-semibold text-zinc-100 cursor-pointer"
                  >
                    اليوم
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-zinc-400 pb-1">
                  {WEEKDAY_HEADERS.map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {calendarCells.map((cell) => {
                    const isSelected = cell.iso === selectedDate;
                    const isToday = cell.iso === todayIso;
                    const dayEvents = eventsByDate.get(cell.iso) || [];
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => setSelectedDate(cell.iso)}
                        className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                          isSelected
                            ? 'bg-zinc-100 text-zinc-950 font-extrabold'
                            : isToday
                              ? 'bg-white/[0.14] text-white border border-white/30'
                              : cell.inCurrentMonth
                                ? 'text-zinc-200 hover:bg-white/[0.08]'
                                : 'text-zinc-600 hover:bg-white/[0.04]'
                        }`}
                      >
                        <span>{cell.dayNumber}</span>
                        {dayEvents.length > 0 && (
                          <span
                            aria-hidden="true"
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected ? 'bg-zinc-900' : 'bg-sky-300'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Selected Day Events */}
              <section className="lg:col-span-5 flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs text-zinc-300">
                  <span className="font-bold text-white">مواعيد {selectedDate}</span>
                  <span className="tabular-nums text-zinc-400">{selectedDateEvents.length} مواعيد</span>
                </div>

                <form
                  onSubmit={handleAddEvent}
                  className="flex flex-col gap-2 bg-white/[0.04] border border-white/[0.1] rounded-2xl p-3"
                >
                  <input
                    type="text"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    placeholder="أضف موعداً أو حدثاً لهذا اليوم..."
                    className="w-full bg-transparent px-2 py-1.5 text-sm text-white placeholder-zinc-400 focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="time"
                      value={eventTime}
                      onChange={(e) => setEventTime(e.target.value)}
                      aria-label="وقت الموعد"
                      dir="ltr"
                      className="bg-zinc-900/70 border border-white/[0.12] rounded-xl px-2.5 py-1 text-xs text-zinc-200 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!eventTitle.trim()}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة</span>
                    </button>
                  </div>
                </form>

                <div className="flex-1 bg-white/[0.025] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
                  {selectedDateEvents.length === 0 ? (
                    <div className="py-12 px-4 text-center text-xs text-zinc-400">
                      لا توجد مواعيد في هذا اليوم.
                    </div>
                  ) : (
                    selectedDateEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.04] transition-colors group"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onChangeEvents(
                              calendarEvents.map((item) =>
                                item.id === ev.id ? { ...item, completed: !item.completed } : item
                              )
                            )
                          }
                          aria-label={`تبديل حالة ${ev.title}`}
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                            ev.completed
                              ? 'bg-emerald-400 border-emerald-400 text-zinc-950'
                              : 'border-white/25 hover:border-emerald-300'
                          }`}
                        >
                          {ev.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div
                            className={`text-sm font-medium truncate ${
                              ev.completed ? 'line-through text-zinc-500' : 'text-zinc-100'
                            }`}
                          >
                            {ev.title}
                          </div>
                        </div>
                        {ev.time && (
                          <span dir="ltr" className="text-[11px] font-mono text-zinc-400 tabular-nums shrink-0">
                            {ev.time}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onChangeEvents(calendarEvents.filter((item) => item.id !== ev.id))
                          }
                          aria-label={`حذف ${ev.title}`}
                          className="p-1 rounded-lg text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-rose-300 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}

          {/* ===================== 4. FINANCE ===================== */}
          {activeTab === 'finance' && (
            <div className="max-w-4xl mx-auto flex flex-col gap-5">
              {/* Clean Typographic Balance Strip */}
              <div className="grid grid-cols-3 divide-x divide-x-reverse divide-white/[0.08] bg-white/[0.03] border border-white/[0.08] rounded-2xl py-4">
                <div className="px-5">
                  <div className="text-[11px] text-zinc-400">الصافي</div>
                  <div
                    dir="ltr"
                    className={`text-xl font-extrabold tabular-nums text-right mt-1 ${
                      financeSummary.netBalance >= 0 ? 'text-white' : 'text-rose-300'
                    }`}
                  >
                    {financeSummary.netBalance.toLocaleString()}
                  </div>
                </div>
                <div className="px-5">
                  <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                    <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                    <span>الدخل</span>
                  </div>
                  <div dir="ltr" className="text-xl font-bold text-emerald-300 tabular-nums text-right mt-1">
                    +{financeSummary.totalIncome.toLocaleString()}
                  </div>
                </div>
                <div className="px-5">
                  <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                    <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
                    <span>المصروفات</span>
                  </div>
                  <div dir="ltr" className="text-xl font-bold text-rose-300 tabular-nums text-right mt-1">
                    -{financeSummary.totalExpenses.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Simple Single-Row Entry Form */}
              <form
                onSubmit={handleAddFinance}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white/[0.04] border border-white/[0.1] rounded-2xl p-2"
              >
                <div className="flex items-center bg-black/30 rounded-xl p-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setFinanceType('expense')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      financeType === 'expense'
                        ? 'bg-rose-400/90 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    مصروف
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinanceType('income')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      financeType === 'income'
                        ? 'bg-emerald-400/90 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    دخل
                  </button>
                </div>

                <input
                  type="text"
                  value={financeTitle}
                  onChange={(e) => setFinanceTitle(e.target.value)}
                  placeholder="الوصف..."
                  className="flex-1 min-w-[140px] bg-transparent px-3 py-1.5 text-sm text-white placeholder-zinc-400 focus:outline-none"
                />

                <input
                  type="number"
                  min="0"
                  step="any"
                  value={financeAmount}
                  onChange={(e) => setFinanceAmount(e.target.value)}
                  placeholder="المبلغ"
                  dir="ltr"
                  className="w-28 bg-zinc-900/70 border border-white/[0.12] rounded-xl px-3 py-1.5 text-sm text-white placeholder-zinc-500 focus:outline-none tabular-nums"
                />

                <select
                  value={financeCategory}
                  onChange={(e) => setFinanceCategory(e.target.value)}
                  aria-label="فئة العملية المالية"
                  className="bg-zinc-900/80 border border-white/[0.12] rounded-xl px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
                >
                  {FINANCE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={!financeTitle.trim() || !financeAmount}
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-bold cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة</span>
                </button>
              </form>

              {/* Clean Ledger List */}
              <div className="bg-white/[0.025] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
                {financeEntries.length === 0 ? (
                  <div className="py-14 px-6 text-center text-sm text-zinc-400">
                    لا توجد معاملات مسجلة بعد.
                  </div>
                ) : (
                  financeEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-white/[0.04] transition-colors group"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-zinc-100 truncate">{entry.title}</div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">
                          {entry.category} · <span dir="ltr" className="tabular-nums">{entry.date}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          dir="ltr"
                          className={`text-sm font-bold tabular-nums ${
                            entry.type === 'income' ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {entry.type === 'income' ? '+' : '-'}
                          {entry.amount.toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeFinance(financeEntries.filter((f) => f.id !== entry.id))
                          }
                          aria-label={`حذف ${entry.title}`}
                          className="p-1 rounded-lg text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-rose-300 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ===================== 5. PRIORITIES MATRIX ===================== */}
          {activeTab === 'matrix' && (
            <div className="max-w-5xl mx-auto flex flex-col gap-5">
              <form
                onSubmit={handleAddMatrixTask}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white/[0.04] border border-white/[0.1] rounded-2xl p-2"
              >
                <input
                  type="text"
                  value={matrixDraft}
                  onChange={(e) => setMatrixDraft(e.target.value)}
                  placeholder="أضف مهمة وصنّف أولويتها..."
                  className="flex-1 min-w-0 bg-transparent px-3 py-2 text-sm text-white placeholder-zinc-400 focus:outline-none"
                />
                <select
                  value={matrixQuadrant}
                  onChange={(e) =>
                    setMatrixQuadrant(
                      e.target.value as 'do_first' | 'schedule' | 'delegate' | 'eliminate'
                    )
                  }
                  aria-label="تصنيف الأولوية"
                  className="bg-zinc-900/80 border border-white/[0.12] rounded-xl px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
                >
                  <option value="do_first">عاجل ومهم</option>
                  <option value="schedule">مهم وغير عاجل</option>
                  <option value="delegate">عاجل وغير مهم</option>
                  <option value="eliminate">لاحقاً</option>
                </select>
                <button
                  type="submit"
                  disabled={!matrixDraft.trim()}
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-bold cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة</span>
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(
                  [
                    { id: 'do_first', title: 'عاجل ومهم', hint: 'نفّذ الآن', dot: 'bg-rose-400' },
                    { id: 'schedule', title: 'مهم وغير عاجل', hint: 'خطّط له', dot: 'bg-amber-300' },
                    { id: 'delegate', title: 'عاجل وغير مهم', hint: 'اختصره أو فوّضه', dot: 'bg-sky-300' },
                    { id: 'eliminate', title: 'لاحقاً', hint: 'عند الفراغ', dot: 'bg-zinc-400' },
                  ] as const
                ).map((q) => {
                  const list = matrixGroups[q.id];
                  return (
                    <section
                      key={q.id}
                      className="bg-white/[0.025] border border-white/[0.08] rounded-2xl p-4 flex flex-col gap-3 min-h-[200px]"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.07]">
                        <div className="flex items-center gap-2">
                          <span aria-hidden="true" className={`w-2 h-2 rounded-full ${q.dot}`} />
                          <h2 className="text-xs font-bold text-white">{q.title}</h2>
                          <span className="text-[11px] text-zinc-400">· {q.hint}</span>
                        </div>
                        <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                          {list.length}
                        </span>
                      </div>

                      {list.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-xs text-zinc-500">
                          فارغ
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {list.map((task) => (
                            <div
                              key={task.id}
                              className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-white/[0.05] transition-colors group"
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleTask(task.id)}
                                aria-label={`إنجاز ${task.title}`}
                                className="w-4 h-4 rounded border border-white/25 hover:border-emerald-300 flex items-center justify-center shrink-0 cursor-pointer"
                              />
                              <span className="text-xs font-medium text-zinc-100 truncate flex-1">
                                {task.title}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteTask(task.id)}
                                aria-label={`حذف ${task.title}`}
                                className="p-1 rounded-lg text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-rose-300 transition-all cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            </div>
          )}
          </div>
        </div>
      </div>
    );
  }
);
