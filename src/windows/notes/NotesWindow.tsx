import React, { Suspense, lazy, useState, useRef, useEffect, useLayoutEffect } from 'react';
import {
  Plus,
  Search,
  Trash2,
  CheckSquare,
  Square,
  Image as ImageIcon,
  Table as TableIcon,
  Type,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Minus,
  FileText,
  PanelRightClose,
  PanelRightOpen,
  Pin,
  Copy,
  Download,
  Check,
  Maximize2,
  CalendarDays,
  Network,
  Link2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Code2,
  MoreHorizontal,
  Undo2,
  Redo2,
  GripVertical,
  SlidersHorizontal,
  Bookmark,
  Sigma,
  ListTree,
  Database,
  FilePlus2,
  ExternalLink,
  Lock,
  Palette,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Bold,
  Italic,
  Strikethrough,
  Smile,
  Star,
} from 'lucide-react';
import {
  AnnualGoal,
  NoteItem,
  NoteBlock,
  BlockType,
  NotionBlockColor,
  NoteProperty,
  NotePropertyType,
  TaskItem,
} from '../../types/nexus';
import { WindowExitButton } from '../../shared/WindowExitButton.tsx';
const TasksWindow = lazy(() =>
  import('../planner/TasksWindow.tsx').then((m) => ({ default: m.TasksWindow }))
);
import { NotionSimpleTableBlock } from './NotionSimpleTableBlock.tsx';
import { NotesSidebar } from './NotesSidebar.tsx';
import { NotesPageMenu } from './NotesPageMenu.tsx';
import {
  createNewNote,
  createSubpageInNote,
  deleteNoteAndCleanupLinks,
  getTodayIsoDate,
  getUnlinkedDirectSubpages,
  countNestedSubpages,
  matchesSlashCommandQuery,
  exportNoteToMarkdown,
  handleNoteBlockEnterKey,
  handleNoteBlockBackspaceKey,
  applyMarkdownBlockShortcut,
  extractWikiLinks,
  computeNoteBacklinks,
  computeNoteWordStats,
  buildKnowledgeGraphData,
  shouldDockNotesSidebar,
  parseNotionPastePayload,
  type NoteTemplatePreset,
  type NoteHistoryStack,
  createNoteHistoryState,
  cloneNoteSnapshot,
  areNoteSnapshotsEqual,
  pushNoteHistorySnapshot,
  undoNoteHistory,
  redoNoteHistory,
  createNoteNavHistory,
  pushNoteNavHistory,
  stepNoteNavHistory,
  pruneNoteNavHistory,
  buildNoteBreadcrumbTrail,
  getAncestorNoteIds,
  computeNumberedListOrder,
  isNoteFullWidthCanvas,
  type NoteNavHistoryState,
} from '../../utils/nexusLogic';
import { pickFilesFromBrowser } from '../../utils/nativeBridge';
import { NotionDatabaseBlock } from './NotionDatabaseBlock';

const NotionImportSyncModal = lazy(() =>
  import('./NotionImportSyncModal').then((m) => ({ default: m.NotionImportSyncModal }))
);

interface NotesWindowProps {
  notes: NoteItem[];
  onChange?: (notes: NoteItem[]) => void;
  onChangeNotes?: (notes: NoteItem[]) => void;
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
  externalCreateTrigger?: number;
  externalSelectNote?: { id: string; nonce: number } | null;
  booksCount?: number;
  onOpenLibrary?: () => void;
  onSendTodoToTask?: (title: string, noteId: string) => void;
  tasks?: TaskItem[];
  annualGoals?: AnnualGoal[];
  onChangeTasks?: (tasks: TaskItem[]) => void;
  onChangeGoals?: (goals: AnnualGoal[]) => void;
  habitsDoneToday?: number;
  habitsTotal?: number;
  bestStreak?: number;
  todayEventsCount?: number;
  netBalance?: number;
  onOpenPlanner?: (tab: 'today' | 'habits' | 'calendar' | 'finance') => void;
  onOpenFocusMode?: (taskId?: string) => void;
  externalTasksOpenTrigger?: number;
}

const SLASH_COMMANDS: {
  type: BlockType;
  label: string;
  desc: string;
  shortcut: string;
  keywords?: string[];
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    type: 'page_link',
    label: 'صفحة فرعية (نوشن)',
    desc: 'إنشاء صفحة مستقلة داخل الملاحظة لتقسيمها وتنظيمها',
    shortcut: 'صفحة / page',
    keywords: ['صفحة', 'صفحه', 'فرعية', 'فرعيه', 'نوشن', 'قسم', 'تقسيم', 'page', 'subpage', 'nested'],
    icon: FilePlus2,
  },
  { type: 'p', label: 'فقرة نصية', desc: 'نص عادي للملاحظات والكتابة المسترسلة', shortcut: 'نص', keywords: ['text', 'paragraph', 'فقرة'], icon: Type },
  { type: 'h1', label: 'عنوان رئيسي 1', desc: 'عنوان كبير لقسم أساسي', shortcut: '# مسافة', keywords: ['heading', 'title', 'عنوان'], icon: Heading1 },
  { type: 'h2', label: 'عنوان فرعي 2', desc: 'عنوان متوسط لتنظيم الأفكار', shortcut: '## مسافة', keywords: ['heading', 'عنوان'], icon: Heading2 },
  { type: 'h3', label: 'عنوان صغير 3', desc: 'عنوان فرعي دقيق', shortcut: '### مسافة', keywords: ['heading', 'عنوان'], icon: Heading3 },
  { type: 'todo', label: 'عنصر مهمة', desc: 'مهمة قابلة للتأشير والإنجاز', shortcut: '[] مسافة', keywords: ['task', 'check', 'مهمة'], icon: CheckSquare },
  { type: 'bullet', label: 'قائمة نقطية', desc: 'تعداد نقطي مرتب', shortcut: '- مسافة', keywords: ['list', 'قائمة'], icon: List },
  { type: 'numbered', label: 'قائمة رقمية', desc: 'تعداد رقمي متسلسل', shortcut: '1. مسافة', keywords: ['list', 'number', 'رقم'], icon: ListOrdered },
  { type: 'table', label: 'جدول متعدد الأسطر Table', desc: 'جدول صفوف وأعمدة يتمدد تلقائياً مع الكلام', shortcut: 'جدول', keywords: ['table', 'grid', 'جدول', 'صف', 'عمود'], icon: TableIcon },
  { type: 'database', label: 'قاعدة بيانات Notion', desc: 'جدول + لوحة كانبان بأعمدة مخصصة', shortcut: 'db', keywords: ['database', 'kanban', 'قاعدة'], icon: Database },
  { type: 'callout', label: 'صندوق تنبيه Callout', desc: 'بطاقة مميزة بأيقونة ولون', shortcut: '! مسافة', keywords: ['callout', 'تنبيه', 'ملحوظة'], icon: AlertCircle },
  { type: 'toggle', label: 'قسم قابل للطي Toggle', desc: 'عنوان بمحتوى داخلي قابل للفتح والطي', shortcut: 'طي', keywords: ['toggle', 'collapse', 'طي'], icon: ChevronDown },
  { type: 'quote', label: 'اقتباس بارز', desc: 'إبراز فكرة أو اقتباس مهم', shortcut: '> مسافة', keywords: ['quote', 'اقتباس'], icon: Quote },
  { type: 'code', label: 'كتلة برمجية Code', desc: 'كود مع اختيار اللغة وزر نسخ', shortcut: '```', keywords: ['code', 'كود'], icon: Code2 },
  { type: 'bookmark', label: 'إشارة مرجعية Bookmark', desc: 'بطاقة رابط ويب بعنوان ووصف', shortcut: 'link', keywords: ['bookmark', 'url', 'رابط'], icon: Bookmark },
  { type: 'equation', label: 'معادلة رياضية Equation', desc: 'صيغة أو معادلة منسقة', shortcut: '$$', keywords: ['math', 'equation', 'معادلة'], icon: Sigma },
  { type: 'toc', label: 'جدول المحتويات TOC', desc: 'فهرس تلقائي يربط بعناوين الصفحة', shortcut: 'toc', keywords: ['toc', 'فهرس'], icon: ListTree },
  { type: 'image', label: 'صورة مرفقة', desc: 'إدراج صورة من جهازك أو رابط', shortcut: 'صورة', keywords: ['image', 'photo', 'صورة'], icon: ImageIcon },
  { type: 'divider', label: 'فاصل أفقي', desc: 'خط فاصل بين الأقسام', shortcut: '---', keywords: ['divider', 'line', 'فاصل'], icon: Minus },
];

const PAGE_ICONS = ['📝', '🚀', '📚', '💡', '✅', '🎯', '🔥', '🧠', '📌', '🗂️', '⚡', '🌟', '📊', '🛠️', '💎'];
const CALLOUT_ICONS = ['💡', '⚠️', '📌', '🔥', '✅', 'ℹ️', '🚀', '📝'];

const COVER_PRESETS: { label: string; gradient: string }[] = [
  { label: 'أزرق ليلي', gradient: 'from-slate-800 via-sky-950 to-indigo-950' },
  { label: 'شفق زمردي', gradient: 'from-emerald-950 via-teal-900 to-slate-900' },
  { label: 'سماوي عميق', gradient: 'from-sky-900 via-blue-950 to-slate-950' },
  { label: 'عنبر دافئ', gradient: 'from-amber-950 via-stone-900 to-slate-950' },
  { label: 'كوزميك بنفسي', gradient: 'from-indigo-950 via-purple-950 to-slate-950' },
];

const BLOCK_COLOR_CLASSES: Record<NotionBlockColor, string> = {
  default: '',
  slate: 'bg-white/[0.05] border border-white/[0.14]',
  sky: 'bg-sky-500/10 border border-sky-400/25',
  emerald: 'bg-emerald-500/10 border border-emerald-400/25',
  amber: 'bg-amber-500/10 border border-amber-400/25',
  rose: 'bg-rose-500/10 border border-rose-400/25',
  indigo: 'bg-indigo-500/10 border border-indigo-400/25',
};

const BLOCK_COLOR_SWATCHES: { id: NotionBlockColor; label: string; dot: string }[] = [
  { id: 'default', label: 'افتراضي', dot: 'bg-slate-700' },
  { id: 'slate', label: 'رمادي', dot: 'bg-slate-400' },
  { id: 'sky', label: 'أزرق', dot: 'bg-sky-400' },
  { id: 'emerald', label: 'أخضر', dot: 'bg-emerald-400' },
  { id: 'amber', label: 'ذهبي', dot: 'bg-amber-400' },
  { id: 'rose', label: 'وردي', dot: 'bg-rose-400' },
  { id: 'indigo', label: 'نيلي', dot: 'bg-indigo-400' },
];

const CODE_LANGUAGES = ['text', 'typescript', 'javascript', 'python', 'html', 'css', 'json', 'sql', 'bash'];

export const NotesWindow: React.FC<NotesWindowProps> = React.memo(({
  notes,
  onChange,
  onChangeNotes,
  isMaximized = false,
  onToggleMaximize,
  externalCreateTrigger,
  externalSelectNote,
  booksCount = 0,
  onOpenLibrary,
  onSendTodoToTask,
  tasks = [],
  annualGoals = [],
  onChangeTasks,
  onChangeGoals,
  habitsDoneToday = 0,
  habitsTotal = 0,
  bestStreak = 0,
  todayEventsCount = 0,
  netBalance = 0,
  onOpenPlanner,
  onOpenFocusMode,
  externalTasksOpenTrigger,
}) => {
  const emitNotesChange = (nextNotes: NoteItem[]) => {
    onChangeNotes?.(nextNotes);
    onChange?.(nextNotes);
  };

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (externalSelectNote?.id && notes.some((n) => n.id === externalSelectNote.id)) {
      return externalSelectNote.id;
    }
    return notes[0]?.id || '';
  });
  const [navHistory, setNavHistory] = useState<NoteNavHistoryState>(() => {
    const initialId =
      externalSelectNote?.id && notes.some((n) => n.id === externalSelectNote.id)
        ? externalSelectNote.id
        : notes[0]?.id || '';
    return createNoteNavHistory(initialId);
  });
  const lastExternalSelectNonceRef = useRef<number | null>(
    externalSelectNote?.id && notes.some((n) => n.id === externalSelectNote.id)
      ? externalSelectNote.nonce
      : null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [newTagInput, setNewTagInput] = useState('');
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const isDockedSidebar = shouldDockNotesSidebar(Boolean(isMaximized), containerWidth);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [tasksPanelOpen] = useState<boolean>(false);
  const [copiedFeedback, setCopiedFeedback] = useState<boolean>(false);
  const [copiedCodeBlockId, setCopiedCodeBlockId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'editor' | 'tasks' | 'graph'>('editor');
  const [hoveredGraphNodeId, setHoveredGraphNodeId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState<boolean>(false);
  const [iconPickerOpen, setIconPickerOpen] = useState<boolean>(false);
  const [propsExpanded, setPropsExpanded] = useState<boolean>(false);
  const [addingPropOpen, setAddingPropOpen] = useState<boolean>(false);
  const [tagInputVisible, setTagInputVisible] = useState<boolean>(false);
  const [newPropName, setNewPropName] = useState('');
  const [newPropType, setNewPropType] = useState<NotePropertyType>('text');
  const [activeBlockActionId, setActiveBlockActionId] = useState<string | null>(null);
  const [quickInsertTarget, setQuickInsertTarget] = useState<string | null>(null);
  const [selectionBubble, setSelectionBubble] = useState<{
    blockId: string;
    top: number;
    left: number;
  } | null>(null);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
  const [dragOverBlockId, setDragOverBlockId] = useState<string | null>(null);
  const [collapsedParents, setCollapsedParents] = useState<Record<string, boolean>>({});
  const [importSyncModal, setImportSyncModal] = useState<{
    open: boolean;
    tab: 'import' | 'sync';
  }>({ open: false, tab: 'import' });

  const [slashMenuState, setSlashMenuState] = useState<{
    blockId: string;
    filter: string;
    selectedIndex: number;
  } | null>(null);
  const [wikiMenuState, setWikiMenuState] = useState<{
    blockId: string;
    query: string;
    selectedIndex: number;
  } | null>(null);

  // Per-note Ctrl+Z / Ctrl+Y Undo & Redo engine
  const historyMapRef = useRef<Record<string, NoteHistoryStack>>({});
  const typingCheckpointRef = useRef<{
    noteId: string;
    snapshot: NoteItem;
    latest: NoteItem;
    timer: number | null;
  } | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);

  const rootContainerRef = useRef<HTMLDivElement | null>(null);
  const prevDockedRef = useRef<boolean>(true);
  const blockRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});
  const toggleBodyRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const tableCellRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const iconPickerRef = useRef<HTMLDivElement | null>(null);
  const notesSidebarRef = useRef<HTMLDivElement | null>(null);
  const editorCanvasRef = useRef<HTMLDivElement | null>(null);
  const editorScrollRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusRef = useRef<{
    blockId: string;
    cursorPos?: number;
    focusTitle?: boolean;
    tableCellKey?: string;
  } | null>(
    (() => {
      if (!externalSelectNote?.id) return null;
      const matched = notes.find((n) => n.id === externalSelectNote.id);
      if (matched && !matched.title.trim()) {
        return { blockId: matched.blocks[0]?.id || '', focusTitle: true };
      }
      return null;
    })()
  );
  const lastTriggerRef = useRef<number | undefined>(externalCreateTrigger);

  // Track NotesWindow container width so desktop grid cards keep the right sidebar docked cleanly
  useEffect(() => {
    const el = rootContainerRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setContainerWidth(w);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        if (w > 0) setContainerWidth(w);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (prevDockedRef.current !== isDockedSidebar) {
      prevDockedRef.current = isDockedSidebar;
      setSidebarOpen(isDockedSidebar);
    }
  }, [isDockedSidebar]);

  const lastTasksTriggerRef = useRef<number | undefined>(externalTasksOpenTrigger);
  useEffect(() => {
    if (
      externalTasksOpenTrigger !== undefined &&
      externalTasksOpenTrigger !== lastTasksTriggerRef.current &&
      externalTasksOpenTrigger > 0
    ) {
      lastTasksTriggerRef.current = externalTasksOpenTrigger;
      setViewMode('tasks');
    }
  }, [externalTasksOpenTrigger]);

  useEffect(() => {
    if (isMaximized) {
      setSidebarOpen(true);
    }
  }, [isMaximized]);

  useEffect(() => {
    return () => {
      if (typingCheckpointRef.current?.timer) {
        window.clearTimeout(typingCheckpointRef.current.timer);
      }
    };
  }, []);

  // Floating selection formatting bubble (Notion / Craft style)
  const syncSelectionBubble = () => {
    const active = document.activeElement;
    if (
      !active ||
      !(active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) ||
      !editorCanvasRef.current
    ) {
      setSelectionBubble(null);
      return;
    }
    const matchedEntry = Object.entries(blockRefs.current).find(([, el]) => el === active);
    if (!matchedEntry) {
      setSelectionBubble(null);
      return;
    }
    const [matchedBlockId] = matchedEntry;
    const start = active.selectionStart ?? 0;
    const end = active.selectionEnd ?? 0;
    if (start === end) {
      setSelectionBubble(null);
      return;
    }
    const canvasRect = editorCanvasRef.current.getBoundingClientRect();
    const elRect = active.getBoundingClientRect();
    const top = Math.max(8, elRect.top - canvasRect.top - 44);
    const centerLeft = Math.max(
      92,
      Math.min(canvasRect.width - 92, elRect.left - canvasRect.left + elRect.width / 2)
    );
    setSelectionBubble({ blockId: matchedBlockId, top, left: centerLeft });
  };

  useEffect(() => {
    document.addEventListener('selectionchange', syncSelectionBubble);
    return () => {
      document.removeEventListener('selectionchange', syncSelectionBubble);
    };
  }, []);

  // Dismiss any open dropdown, slash/wiki popover, block action menu, or floating compact notes drawer
  useEffect(() => {
    const hasOpenOverlay =
      moreMenuOpen ||
      iconPickerOpen ||
      Boolean(activeBlockActionId) ||
      Boolean(quickInsertTarget) ||
      Boolean(slashMenuState) ||
      Boolean(wikiMenuState) ||
      (!isDockedSidebar && sidebarOpen);
    if (!hasOpenOverlay) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (moreMenuOpen && moreMenuRef.current && !moreMenuRef.current.contains(target)) {
        setMoreMenuOpen(false);
      }
      if (iconPickerOpen && iconPickerRef.current && !iconPickerRef.current.contains(target)) {
        setIconPickerOpen(false);
      }
      if (activeBlockActionId) {
        const insideActionMenu = (target as HTMLElement)?.closest?.('[data-block-action-menu="true"]');
        if (!insideActionMenu) setActiveBlockActionId(null);
      }
      if (quickInsertTarget) {
        const insideQuickInsert = (target as HTMLElement)?.closest?.('[data-quick-insert-menu="true"]');
        if (!insideQuickInsert) setQuickInsertTarget(null);
      }
      if (
        !isDockedSidebar &&
        sidebarOpen &&
        notesSidebarRef.current &&
        !notesSidebarRef.current.contains(target)
      ) {
        const toggleBtn = (target as HTMLElement)?.closest?.('[data-notes-sidebar-toggle="true"]');
        if (!toggleBtn) {
          setSidebarOpen(false);
        }
      }
      if (slashMenuState || wikiMenuState) {
        const insideEditorMenu = (target as HTMLElement)?.closest?.('[data-notes-inline-popover="true"]');
        if (!insideEditorMenu) {
          setSlashMenuState(null);
          setWikiMenuState(null);
        }
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const hadOpenLayer = Boolean(
          moreMenuOpen ||
            iconPickerOpen ||
            activeBlockActionId ||
            quickInsertTarget ||
            slashMenuState ||
            wikiMenuState ||
            (!isDockedSidebar && sidebarOpen)
        );
        if (!hadOpenLayer) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        setMoreMenuOpen(false);
        setIconPickerOpen(false);
        setActiveBlockActionId(null);
        setQuickInsertTarget(null);
        setSlashMenuState(null);
        setWikiMenuState(null);
        if (!isDockedSidebar && sidebarOpen) {
          setSidebarOpen(false);
        }
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [
    moreMenuOpen,
    iconPickerOpen,
    activeBlockActionId,
    quickInsertTarget,
    slashMenuState,
    wikiMenuState,
    isDockedSidebar,
    sidebarOpen,
  ]);

  // Unified Notion page navigation helper: updates active page, records Back/Forward history, and expands ancestor folders in sidebar
  const navigateToNote = (
    noteId: string,
    opts?: { skipHistory?: boolean; noteList?: NoteItem[] }
  ) => {
    if (!noteId) return;
    flushTypingCheckpoint();
    const pool = opts?.noteList || notes;
    setSelectedId(noteId);
    setViewMode('editor');
    setMoreMenuOpen(false);
    setIconPickerOpen(false);
    setSlashMenuState(null);
    setWikiMenuState(null);
    setActiveBlockActionId(null);
    setQuickInsertTarget(null);
    setSelectionBubble(null);
    if (!opts?.skipHistory) {
      setNavHistory((prev) => pushNoteNavHistory(prev, noteId));
    }
    const ancestors = getAncestorNoteIds(pool, noteId);
    if (ancestors.length > 0) {
      setCollapsedParents((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const ancId of ancestors) {
          if (next[ancId]) {
            next[ancId] = false;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
    if (!isDockedSidebar) {
      setSidebarOpen(false);
    }
    if (editorScrollRef.current) {
      editorScrollRef.current.scrollTop = 0;
    }
  };

  // Sync selectedId & navHistory when notes change
  useEffect(() => {
    const surviving = new Set(notes.map((n) => n.id));
    if (notes.length > 0 && !surviving.has(selectedId)) {
      const fallbackId = notes[0].id;
      setSelectedId(fallbackId);
      setNavHistory((prev) => pruneNoteNavHistory(prev, surviving, fallbackId));
    } else if (notes.length === 0 && selectedId !== '') {
      setSelectedId('');
      setNavHistory({ stack: [], index: -1 });
    } else if (notes.length > 0) {
      setNavHistory((prev) => {
        const needsPrune = prev.stack.some((id) => !surviving.has(id));
        if (!needsPrune && prev.stack.length > 0) return prev;
        return pruneNoteNavHistory(prev, surviving, selectedId || notes[0].id);
      });
    }
  }, [notes, selectedId]);

  useEffect(() => {
    if (
      externalCreateTrigger !== undefined &&
      externalCreateTrigger !== lastTriggerRef.current &&
      externalCreateTrigger > 0
    ) {
      lastTriggerRef.current = externalCreateTrigger;
      handleCreateNote(true);
    }
  }, [externalCreateTrigger]);

  useEffect(() => {
    if (!externalSelectNote?.id) return;
    if (lastExternalSelectNonceRef.current === externalSelectNote.nonce) return;
    const matched = notes.find((n) => n.id === externalSelectNote.id);
    if (matched) {
      lastExternalSelectNonceRef.current = externalSelectNote.nonce;
      setSearchQuery('');
      setSelectedTag('ALL');
      navigateToNote(externalSelectNote.id, { noteList: notes });
      if (!matched.title.trim()) {
        pendingFocusRef.current = { blockId: matched.blocks[0]?.id || '', focusTitle: true };
      }
    }
  }, [externalSelectNote?.id, externalSelectNote?.nonce, notes]);

  useLayoutEffect(() => {
    if (!pendingFocusRef.current) return;
    const { blockId, cursorPos, focusTitle, tableCellKey } = pendingFocusRef.current;
    pendingFocusRef.current = null;

    if (tableCellKey) {
      const cellEl = tableCellRefs.current[tableCellKey];
      if (cellEl) {
        cellEl.focus();
        try {
          const end = cellEl.value.length;
          cellEl.setSelectionRange(end, end);
        } catch {
          // ignore
        }
        return;
      }
    }

    if (focusTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
      return;
    }
    const el = blockRefs.current[blockId];
    if (el) {
      el.focus();
      if (typeof cursorPos === 'number') {
        try {
          el.setSelectionRange(cursorPos, cursorPos);
        } catch {
          // ignore
        }
      }
    }
  });

  // Sort pinned notes first, then by updatedAt
  const sortedNotes = [...notes].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return new Date(b.updatedAt || '').getTime() - new Date(a.updatedAt || '').getTime();
  });

  const activeNote = sortedNotes.find((n) => n.id === selectedId) || sortedNotes[0];

  useLayoutEffect(() => {
    Object.values(blockRefs.current).forEach((el) => {
      if (el instanceof HTMLTextAreaElement) {
        el.style.height = 'auto';
        el.style.height = `${Math.max(28, el.scrollHeight)}px`;
      }
    });
    Object.values(toggleBodyRefs.current).forEach((el) => {
      if (el instanceof HTMLTextAreaElement) {
        el.style.height = 'auto';
        el.style.height = `${Math.max(26, el.scrollHeight)}px`;
      }
    });
  }, [
    activeNote?.id,
    activeNote?.blocks,
    containerWidth,
    sidebarOpen,
    viewMode,
    isMaximized,
    activeNote?.fullWidth,
    activeNote?.smallText,
  ]);

  // Flush any debounced typing checkpoint into undo history stack
  const flushTypingCheckpoint = (targetNoteId?: string) => {
    const cp = typingCheckpointRef.current;
    if (!cp) return;
    if (targetNoteId && cp.noteId !== targetNoteId) return;
    if (cp.timer) {
      window.clearTimeout(cp.timer);
    }
    typingCheckpointRef.current = null;
    const prevStack = historyMapRef.current[cp.noteId] || createNoteHistoryState();
    const nextStack = pushNoteHistorySnapshot(prevStack, cp.snapshot, cp.latest);
    if (nextStack !== prevStack) {
      historyMapRef.current[cp.noteId] = nextStack;
      setHistoryVersion((v) => v + 1);
    }
  };

  const recordNoteTransition = (
    prevNote: NoteItem,
    nextNote: NoteItem,
    mode: 'immediate' | 'typing' = 'immediate'
  ) => {
    if (areNoteSnapshotsEqual(prevNote, nextNote)) return;

    if (mode === 'typing') {
      const existing = typingCheckpointRef.current;
      if (existing && existing.noteId === prevNote.id) {
        if (existing.timer) window.clearTimeout(existing.timer);
        existing.latest = cloneNoteSnapshot(nextNote);
        existing.timer = window.setTimeout(() => flushTypingCheckpoint(prevNote.id), 650);
      } else {
        if (existing) flushTypingCheckpoint();
        const timer = window.setTimeout(() => flushTypingCheckpoint(prevNote.id), 650);
        typingCheckpointRef.current = {
          noteId: prevNote.id,
          snapshot: cloneNoteSnapshot(prevNote),
          latest: cloneNoteSnapshot(nextNote),
          timer,
        };
      }
      setHistoryVersion((v) => v + 1);
      return;
    }

    flushTypingCheckpoint(prevNote.id);
    const stack = historyMapRef.current[prevNote.id] || createNoteHistoryState();
    historyMapRef.current[prevNote.id] = pushNoteHistorySnapshot(stack, prevNote, nextNote);
    setHistoryVersion((v) => v + 1);
  };

  const handleUndo = () => {
    if (!activeNote) return;
    if (typingCheckpointRef.current && typingCheckpointRef.current.noteId === activeNote.id) {
      const cp = typingCheckpointRef.current;
      if (cp.timer) window.clearTimeout(cp.timer);
      typingCheckpointRef.current = null;
      const curStack = historyMapRef.current[activeNote.id] || createNoteHistoryState();
      historyMapRef.current[activeNote.id] = pushNoteHistorySnapshot(
        curStack,
        cp.snapshot,
        activeNote
      );
    }
    const stack = historyMapRef.current[activeNote.id] || createNoteHistoryState();
    const res = undoNoteHistory(stack, activeNote);
    if (!res.restoredNote) return;
    historyMapRef.current[activeNote.id] = res.stack;
    setHistoryVersion((v) => v + 1);
    const nextNotes = notes.map((n) => (n.id === activeNote.id ? res.restoredNote! : n));
    emitNotesChange(nextNotes);
  };

  const handleRedo = () => {
    if (!activeNote) return;
    flushTypingCheckpoint(activeNote.id);
    const stack = historyMapRef.current[activeNote.id] || createNoteHistoryState();
    const res = redoNoteHistory(stack, activeNote);
    if (!res.restoredNote) return;
    historyMapRef.current[activeNote.id] = res.stack;
    setHistoryVersion((v) => v + 1);
    const nextNotes = notes.map((n) => (n.id === activeNote.id ? res.restoredNote! : n));
    emitNotesChange(nextNotes);
  };

  const activeNoteHistoryStack = activeNote ? historyMapRef.current[activeNote.id] : undefined;
  const hasPendingTypingUndo =
    Boolean(activeNote) &&
    typingCheckpointRef.current?.noteId === activeNote?.id &&
    !areNoteSnapshotsEqual(typingCheckpointRef.current.snapshot, activeNote!);
  const canUndo = Boolean(
    activeNote && ((activeNoteHistoryStack?.past.length || 0) > 0 || hasPendingTypingUndo)
  );
  const canRedo = Boolean(activeNote && (activeNoteHistoryStack?.future.length || 0) > 0);
  void historyVersion;

  // Global editor container capture handler for Ctrl+Z / Ctrl+Y / Ctrl+K / Ctrl+B / Ctrl+I / Alt+Arrow Back-Forward
  const handleEditorKeyDownCapture = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (importSyncModal.open || viewMode !== 'editor') return;

    // Alt+ArrowRight (Back in RTL) / Alt+ArrowLeft (Forward in RTL)
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      if (e.key === 'ArrowRight') {
        if (canNavigateBack) {
          e.preventDefault();
          e.stopPropagation();
          handleNavigateBack();
        }
        return;
      }
      if (e.key === 'ArrowLeft') {
        if (canNavigateForward) {
          e.preventDefault();
          e.stopPropagation();
          handleNavigateForward();
        }
        return;
      }
    }

    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;

    const keyLower = (e.key || '').toLowerCase();
    const isKKey = e.code === 'KeyK' || keyLower === 'k' || e.key === 'ن';
    if (isKKey) {
      e.preventDefault();
      e.stopPropagation();
      setSidebarOpen(true);
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
      return;
    }

    if (!activeNote) return;

    const isBKey = e.code === 'KeyB' || keyLower === 'b';
    const isIKey = e.code === 'KeyI' || keyLower === 'i';
    if ((isBKey || isIKey) && focusedBlockId && !activeNote.locked) {
      const el = blockRefs.current[focusedBlockId];
      if (el && document.activeElement === el) {
        e.preventDefault();
        e.stopPropagation();
        handleApplyInlineFormat(isBKey ? '**' : '*', isBKey ? '**' : '*');
        return;
      }
    }

    const isZKey = e.code === 'KeyZ' || keyLower === 'z' || e.key === 'ئ';
    const isYKey = e.code === 'KeyY' || keyLower === 'y' || e.key === 'غ';

    if (isZKey && !e.shiftKey) {
      if (canUndo) {
        e.preventDefault();
        e.stopPropagation();
        handleUndo();
      }
      return;
    }

    if (isYKey || (isZKey && e.shiftKey)) {
      if (canRedo) {
        e.preventDefault();
        e.stopPropagation();
        handleRedo();
      }
    }
  };

  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags || [])));

  const filteredNotes = sortedNotes.filter((n) => {
    const matchesSearch =
      (n.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.blocks.some((b) =>
        (b.content || '').toLowerCase().includes(searchQuery.toLowerCase())
      );
    const matchesTag = selectedTag === 'ALL' || (n.tags || []).includes(selectedTag);
    return matchesSearch && matchesTag;
  });

  // Note tree map for hierarchical Notion subpages
  const noteIdSet = new Set(notes.map((n) => n.id));
  const childrenByParent = new Map<string, NoteItem[]>();
  const rootNotes: NoteItem[] = [];
  for (const n of filteredNotes) {
    if (n.parentId && noteIdSet.has(n.parentId) && n.parentId !== n.id) {
      const list = childrenByParent.get(n.parentId) || [];
      list.push(n);
      childrenByParent.set(n.parentId, list);
    } else {
      rootNotes.push(n);
    }
  }
  const useFlatFilterList = searchQuery.trim().length > 0 || selectedTag !== 'ALL';
  const pinnedNotes = sortedNotes.filter((n) => n.pinned);

  const breadcrumbs = buildNoteBreadcrumbTrail(notes, activeNote?.id);
  const parentNote = breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : undefined;

  const canStepHistoryBack = navHistory.index > 0;
  const canNavigateBack = canStepHistoryBack || Boolean(parentNote);
  const canNavigateForward = navHistory.index >= 0 && navHistory.index < navHistory.stack.length - 1;

  const handleNavigateBack = () => {
    if (canStepHistoryBack) {
      const stepped = stepNoteNavHistory(navHistory, -1);
      if (stepped.targetNoteId && notes.some((n) => n.id === stepped.targetNoteId)) {
        setNavHistory(stepped.state);
        navigateToNote(stepped.targetNoteId, { skipHistory: true });
        return;
      }
    }
    if (parentNote) {
      navigateToNote(parentNote.id);
    }
  };

  const handleNavigateForward = () => {
    if (!canNavigateForward) return;
    const stepped = stepNoteNavHistory(navHistory, 1);
    if (stepped.targetNoteId && notes.some((n) => n.id === stepped.targetNoteId)) {
      setNavHistory(stepped.state);
      navigateToNote(stepped.targetNoteId, { skipHistory: true });
    }
  };

  const handleCreateNote = (focusFirstBlock = true, initialText = '', parentId?: string) => {
    flushTypingCheckpoint();
    const created = createNewNote('', []);
    if (parentId) created.parentId = parentId;
    if (initialText) created.blocks[0].content = initialText;
    const nextNotes = [created, ...notes];
    emitNotesChange(nextNotes);
    navigateToNote(created.id, { noteList: nextNotes });
    if (parentId) {
      setCollapsedParents((prev) => ({ ...prev, [parentId]: false }));
    }
    pendingFocusRef.current = focusFirstBlock
      ? { blockId: created.blocks[0].id, cursorPos: initialText.length }
      : { blockId: created.blocks[0].id, focusTitle: true };
  };

  const handleCreateSubpageBlock = (options?: {
    parentId?: string;
    replaceBlockId?: string;
    afterBlockId?: string;
    openAfterCreate?: boolean;
    title?: string;
  }) => {
    const targetParentId = options?.parentId || activeNote?.id;
    if (!targetParentId) return;
    const targetParent = notes.find((n) => n.id === targetParentId);
    if (!targetParent || targetParent.locked) return;

    flushTypingCheckpoint(targetParentId);
    const res = createSubpageInNote(notes, targetParentId, {
      title: options?.title ?? '',
      replaceBlockId: options?.replaceBlockId,
      afterBlockId: options?.afterBlockId,
    });
    if (!res.subpage || !res.updatedParent) return;

    recordNoteTransition(targetParent, res.updatedParent, 'immediate');
    emitNotesChange(res.notes);
    setCollapsedParents((prev) => ({ ...prev, [targetParentId]: false }));

    const shouldOpen = options?.openAfterCreate !== false;
    if (shouldOpen) {
      navigateToNote(res.subpage.id, { noteList: res.notes });
      pendingFocusRef.current = {
        blockId: res.subpage.blocks[0]?.id || '',
        focusTitle: true,
      };
    }
  };

  const handleOpenOrCreateDailyNote = () => {
    const todayIso = getTodayIsoDate();
    const dailyTitle = `ملاحظة ${todayIso}`;
    const existing = notes.find(
      (n) => n.title.trim() === dailyTitle || n.title.trim() === todayIso
    );
    if (existing) {
      navigateToNote(existing.id);
      if (existing.blocks[0]) {
        pendingFocusRef.current = {
          blockId: existing.blocks[0].id,
          cursorPos: existing.blocks[0].content.length,
        };
      }
      return;
    }
    const created = createNewNote(dailyTitle, ['يومي']);
    created.icon = '📅';
    const nextNotes = [created, ...notes];
    emitNotesChange(nextNotes);
    navigateToNote(created.id, { noteList: nextNotes });
    pendingFocusRef.current = { blockId: created.blocks[0].id, cursorPos: 0 };
  };

  const handleApplyNoteTemplate = (preset: NoteTemplatePreset) => {
    const created = createNewNote(preset.title, preset.tags);
    const stamp = Date.now();
    created.blocks = preset.blocks.map((b, idx) => ({
      id: `b-${stamp}-${idx}`,
      ...b,
      isOpen: true,
    }));
    const nextNotes = [created, ...notes];
    emitNotesChange(nextNotes);
    navigateToNote(created.id, { noteList: nextNotes });
    if (created.blocks[0]) {
      pendingFocusRef.current = {
        blockId: created.blocks[0].id,
        cursorPos: created.blocks[0].content.length,
      };
    }
  };

  const handleJumpToWikiNote = (targetTitle: string) => {
    const clean = targetTitle.trim();
    if (!clean) return;
    const existing = notes.find(
      (n) => n.title.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      navigateToNote(existing.id);
      return;
    }
    const created = createNewNote(clean, []);
    const nextNotes = [created, ...notes];
    emitNotesChange(nextNotes);
    navigateToNote(created.id, { noteList: nextNotes });
    pendingFocusRef.current = { blockId: created.blocks[0].id, cursorPos: 0 };
  };

  const handleDeleteNote = (id: string) => {
    const target = notes.find((n) => n.id === id);
    const updated = deleteNoteAndCleanupLinks(notes, id);
    const survivingIds = new Set(updated.map((n) => n.id));
    for (const histId of Object.keys(historyMapRef.current)) {
      if (!survivingIds.has(histId)) {
        delete historyMapRef.current[histId];
      }
    }
    emitNotesChange(updated);
    let nextActive = selectedId;
    if (selectedId === id || !survivingIds.has(selectedId)) {
      if (target?.parentId && survivingIds.has(target.parentId)) {
        nextActive = target.parentId;
      } else if (updated.length > 0) {
        nextActive = updated[0].id;
      } else {
        nextActive = '';
      }
      setSelectedId(nextActive);
    }
    setNavHistory((prev) => pruneNoteNavHistory(prev, survivingIds, nextActive || null));
  };

  const handleTogglePin = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = notes.map((n) =>
      n.id === id ? { ...n, pinned: !n.pinned } : n
    );
    emitNotesChange(updated);
  };

  const updateActiveNote = (
    updater: (note: NoteItem) => NoteItem,
    historyMode: 'immediate' | 'typing' | 'none' = 'immediate'
  ) => {
    if (!activeNote) return;
    const prevSnapshot = cloneNoteSnapshot(activeNote);
    const modified = updater({ ...activeNote, updatedAt: new Date().toISOString() });
    const firstText =
      modified.blocks.find((b) => b.content.trim().length > 0)?.content || '';
    const finalized: NoteItem = {
      ...modified,
      subtitle: firstText.slice(0, 80),
    };

    if (historyMode !== 'none') {
      recordNoteTransition(prevSnapshot, finalized, historyMode);
    }

    const updated = notes.map((n) => (n.id === activeNote.id ? finalized : n));
    emitNotesChange(updated);
  };

  const buildDefaultDatabaseData = () => ({
    title: 'قاعدة بيانات جديدة',
    viewMode: 'table' as const,
    columns: [
      { id: 'col-name', name: 'الاسم', type: 'text' as const },
      { id: 'col-status', name: 'الحالة', type: 'status' as const },
      { id: 'col-date', name: 'التاريخ', type: 'date' as const },
    ],
    rows: [
      {
        id: `row-${Date.now()}-1`,
        cells: { 'col-name': 'مهمة أولى', 'col-status': 'قيد التنفيذ', 'col-date': '' },
      },
    ],
  });

  const handleAddBlock = (type: BlockType, afterBlockId?: string) => {
    if (activeNote?.locked) return;
    if (!activeNote) {
      const created = createNewNote('', []);
      created.blocks[0].type = type;
      if (type === 'table') {
        created.blocks[0].tableData = [
          ['', '', ''],
          ['', '', ''],
        ];
      }
      if (type === 'database') {
        created.blocks[0].databaseData = buildDefaultDatabaseData();
      }
      emitNotesChange([created]);
      setSelectedId(created.id);
      pendingFocusRef.current =
        type === 'table'
          ? { blockId: created.blocks[0].id, tableCellKey: `${created.blocks[0].id}:0:0` }
          : { blockId: created.blocks[0].id, cursorPos: 0 };
      return;
    }

    if (type === 'page_link') {
      handleCreateSubpageBlock({ afterBlockId, openAfterCreate: true });
      return;
    }

    const lastBlock = activeNote.blocks[activeNote.blocks.length - 1];
    if (
      !afterBlockId &&
      lastBlock &&
      lastBlock.type === 'p' &&
      lastBlock.content === '' &&
      type !== 'divider'
    ) {
      handleUpdateBlock(lastBlock.id, {
        type,
        content: '',
        checked: type === 'todo' ? false : undefined,
        isOpen: type === 'toggle' ? true : undefined,
        calloutIcon: type === 'callout' ? '💡' : undefined,
        calloutColor: type === 'callout' ? 'sky' : undefined,
        codeLang: type === 'code' ? 'text' : undefined,
        tableData:
          type === 'table'
            ? [
                ['', '', ''],
                ['', '', ''],
              ]
            : undefined,
        databaseData: type === 'database' ? buildDefaultDatabaseData() : undefined,
      });
      pendingFocusRef.current =
        type === 'table'
          ? { blockId: lastBlock.id, tableCellKey: `${lastBlock.id}:0:0` }
          : { blockId: lastBlock.id, cursorPos: 0 };
      return;
    }

    const newBlock: NoteBlock = {
      id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      content: '',
      checked: type === 'todo' ? false : undefined,
      isOpen: type === 'toggle' ? true : undefined,
      calloutIcon: type === 'callout' ? '💡' : undefined,
      calloutColor: type === 'callout' ? 'sky' : undefined,
      codeLang: type === 'code' ? 'text' : undefined,
      tableData:
        type === 'table'
          ? [
              ['', '', ''],
              ['', '', ''],
            ]
          : undefined,
      databaseData: type === 'database' ? buildDefaultDatabaseData() : undefined,
    };

    updateActiveNote((n) => {
      if (!afterBlockId) {
        return { ...n, blocks: [...n.blocks, newBlock] };
      }
      const idx = n.blocks.findIndex((b) => b.id === afterBlockId);
      if (idx === -1) return { ...n, blocks: [...n.blocks, newBlock] };
      const nextBlocks = [...n.blocks];
      nextBlocks.splice(idx + 1, 0, newBlock);
      return { ...n, blocks: nextBlocks };
    }, 'immediate');

    pendingFocusRef.current =
      type === 'table'
        ? { blockId: newBlock.id, tableCellKey: `${newBlock.id}:0:0` }
        : { blockId: newBlock.id, cursorPos: 0 };
  };

  const handleUpdateBlock = (
    blockId: string,
    patch: Partial<NoteBlock>,
    historyMode: 'immediate' | 'typing' | 'none' = 'immediate'
  ) => {
    if (activeNote?.locked) return;
    updateActiveNote(
      (n) => ({
        ...n,
        blocks: n.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
      }),
      historyMode
    );
  };

  const handleRemoveBlock = (blockId: string) => {
    if (!activeNote || activeNote.locked) return;
    if (activeNote.blocks.length <= 1) {
      handleUpdateBlock(blockId, { type: 'p', content: '', blockColor: 'default', indentLevel: 0 });
      pendingFocusRef.current = { blockId, cursorPos: 0 };
      return;
    }
    const idx = activeNote.blocks.findIndex((b) => b.id === blockId);
    const focusTarget =
      activeNote.blocks[idx - 1] || activeNote.blocks[idx + 1];
    updateActiveNote((n) => ({
      ...n,
      blocks: n.blocks.filter((b) => b.id !== blockId),
    }), 'immediate');
    if (focusTarget) {
      pendingFocusRef.current = {
        blockId: focusTarget.id,
        cursorPos: focusTarget.content.length,
      };
    }
  };

  const handleDuplicateBlock = (blockId: string) => {
    if (!activeNote || activeNote.locked) return;
    const idx = activeNote.blocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return;
    const source = activeNote.blocks[idx];
    const cloned: NoteBlock = {
      ...source,
      id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tableData: source.tableData ? source.tableData.map((r) => [...r]) : undefined,
      databaseData: source.databaseData
        ? {
            ...source.databaseData,
            columns: source.databaseData.columns.map((c) => ({ ...c })),
            rows: source.databaseData.rows.map((r) => ({
              ...r,
              id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              cells: { ...r.cells },
            })),
          }
        : undefined,
    };
    updateActiveNote((n) => {
      const nextBlocks = [...n.blocks];
      nextBlocks.splice(idx + 1, 0, cloned);
      return { ...n, blocks: nextBlocks };
    }, 'immediate');
    pendingFocusRef.current = {
      blockId: cloned.id,
      cursorPos: cloned.content.length,
    };
  };

  const handleMoveBlock = (blockId: string, direction: -1 | 1) => {
    if (!activeNote || activeNote.locked) return;
    const idx = activeNote.blocks.findIndex((b) => b.id === blockId);
    const targetIdx = idx + direction;
    if (idx === -1 || targetIdx < 0 || targetIdx >= activeNote.blocks.length) return;
    updateActiveNote((n) => {
      const nextBlocks = [...n.blocks];
      const [moved] = nextBlocks.splice(idx, 1);
      nextBlocks.splice(targetIdx, 0, moved);
      return { ...n, blocks: nextBlocks };
    }, 'immediate');
    pendingFocusRef.current = { blockId };
  };

  const handleReorderBlocksById = (sourceId: string, targetId: string) => {
    if (!activeNote || activeNote.locked || sourceId === targetId) return;
    const fromIdx = activeNote.blocks.findIndex((b) => b.id === sourceId);
    const toIdx = activeNote.blocks.findIndex((b) => b.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    updateActiveNote((n) => {
      const next = [...n.blocks];
      const [item] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, item);
      return { ...n, blocks: next };
    }, 'immediate');
  };

  const handlePickImageBlock = async (blockId: string) => {
    if (activeNote?.locked) return;
    const files = await pickFilesFromBrowser('image/*', false, false);
    if (files.length > 0) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          handleUpdateBlock(blockId, { content: reader.result, imageUrl: reader.result });
        }
      };
      reader.readAsDataURL(files[0]);
    }
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeNote?.locked) return;
    const trimmed = newTagInput.trim();
    if (!trimmed || !activeNote) return;
    if (!activeNote.tags.includes(trimmed)) {
      updateActiveNote((n) => ({ ...n, tags: [...n.tags, trimmed] }), 'immediate');
    }
    setNewTagInput('');
  };

  const handleAddProperty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote || activeNote.locked) return;
    const clean = newPropName.trim();
    if (!clean) return;
    const newProp: NoteProperty = {
      id: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: clean,
      type: newPropType,
      value: newPropType === 'date' ? getTodayIsoDate() : '',
      checked: newPropType === 'checkbox' ? false : undefined,
    };
    updateActiveNote((n) => ({
      ...n,
      properties: [...(n.properties || []), newProp],
    }), 'immediate');
    setNewPropName('');
    setNewPropType('text');
    setAddingPropOpen(false);
    setPropsExpanded(true);
  };

  const handleUpdateProperty = (propId: string, patch: Partial<NoteProperty>) => {
    if (!activeNote || activeNote.locked) return;
    updateActiveNote((n) => ({
      ...n,
      properties: (n.properties || []).map((p) =>
        p.id === propId ? { ...p, ...patch } : p
      ),
    }), 'immediate');
  };

  const handleRemoveProperty = (propId: string) => {
    if (!activeNote || activeNote.locked) return;
    updateActiveNote((n) => ({
      ...n,
      properties: (n.properties || []).filter((p) => p.id !== propId),
    }), 'immediate');
  };

  const handleApplyInlineFormat = (prefix: string, suffix: string) => {
    if (!activeNote || activeNote.locked || !focusedBlockId) return;
    const el = blockRefs.current[focusedBlockId];
    const block = activeNote.blocks.find((b) => b.id === focusedBlockId);
    if (!el || !block) return;
    const start = el.selectionStart ?? block.content.length;
    const end = el.selectionEnd ?? start;
    const selected = block.content.slice(start, end);
    const wrapped = `${prefix}${selected || 'نص'}${suffix}`;
    const nextContent =
      block.content.slice(0, start) + wrapped + block.content.slice(end);
    handleUpdateBlock(block.id, { content: nextContent }, 'immediate');
    pendingFocusRef.current = {
      blockId: block.id,
      cursorPos: start + prefix.length + (selected || 'نص').length,
    };
  };

  const filteredSlashCommands = slashMenuState
    ? SLASH_COMMANDS.filter((cmd) => matchesSlashCommandQuery(cmd, slashMenuState.filter))
    : [];

  const applySlashCommand = (blockId: string, type: BlockType) => {
    setSlashMenuState(null);
    if (activeNote?.locked) return;
    if (type === 'page_link') {
      handleCreateSubpageBlock({ replaceBlockId: blockId, openAfterCreate: true });
      return;
    }
    if (type === 'database') {
      handleUpdateBlock(blockId, {
        type: 'database',
        content: 'قاعدة بيانات',
        databaseData: buildDefaultDatabaseData(),
      });
      return;
    }
    if (type === 'table') {
      handleUpdateBlock(blockId, {
        type: 'table',
        content: '',
        tableData: [
          ['', '', ''],
          ['', '', ''],
        ],
      });
      pendingFocusRef.current = { blockId, tableCellKey: `${blockId}:0:0` };
      return;
    }
    if (type === 'image') {
      handleUpdateBlock(blockId, { type: 'image', content: '' });
      return;
    }
    if (type === 'divider') {
      handleUpdateBlock(blockId, { type: 'divider', content: '' });
      handleAddBlock('p', blockId);
      return;
    }
    handleUpdateBlock(blockId, {
      type,
      content: '',
      checked: type === 'todo' ? false : undefined,
      isOpen: type === 'toggle' ? true : undefined,
      calloutIcon: type === 'callout' ? '💡' : undefined,
      calloutColor: type === 'callout' ? 'sky' : undefined,
      codeLang: type === 'code' ? 'text' : undefined,
    });
    pendingFocusRef.current = { blockId, cursorPos: 0 };
  };

  const wikiSuggestions = wikiMenuState
    ? notes.filter((n) => {
        if (!activeNote || n.id === activeNote.id) return false;
        const title = n.title.trim();
        if (!title) return false;
        return title.toLowerCase().includes(wikiMenuState.query.toLowerCase());
      })
    : [];

  const applyWikiSuggestion = (block: NoteBlock, targetNote: NoteItem) => {
    const targetTitle = targetNote.title.trim() || 'بدون عنوان';
    const lastOpen = block.content.lastIndexOf('[[');
    const nextContent =
      lastOpen !== -1
        ? `${block.content.slice(0, lastOpen)}[[${targetTitle}]] `
        : `${block.content}[[${targetTitle}]] `;
    setWikiMenuState(null);
    updateActiveNote((n) => ({
      ...n,
      linkedIds: n.linkedIds.includes(targetNote.id)
        ? n.linkedIds
        : [...n.linkedIds, targetNote.id],
      blocks: n.blocks.map((b) =>
        b.id === block.id ? { ...b, content: nextContent } : b
      ),
    }), 'immediate');
    pendingFocusRef.current = { blockId: block.id, cursorPos: nextContent.length };
  };

  const handleBlockTextChange = (block: NoteBlock, rawValue: string) => {
    if (activeNote?.locked) return;

    const lastWikiOpen = rawValue.lastIndexOf('[[');
    const lastWikiClose = rawValue.lastIndexOf(']]');
    if (lastWikiOpen !== -1 && lastWikiOpen > lastWikiClose) {
      const query = rawValue.slice(lastWikiOpen + 2);
      setWikiMenuState({ blockId: block.id, query, selectedIndex: 0 });
    } else if (wikiMenuState?.blockId === block.id) {
      setWikiMenuState(null);
    }

    if (rawValue.startsWith('/')) {
      const filterText = rawValue.slice(1).trim();
      setSlashMenuState({
        blockId: block.id,
        filter: filterText,
        selectedIndex: 0,
      });
      handleUpdateBlock(block.id, { content: rawValue }, 'typing');
      return;
    } else if (slashMenuState?.blockId === block.id) {
      setSlashMenuState(null);
    }

    const mdShortcut = applyMarkdownBlockShortcut(block, rawValue);
    if (mdShortcut.matched) {
      if (mdShortcut.updatedBlock.type === 'divider') {
        updateActiveNote((n) => {
          const idx = n.blocks.findIndex((b) => b.id === block.id);
          const followUp: NoteBlock = {
            id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'p',
            content: '',
          };
          const nextBlocks = [...n.blocks];
          nextBlocks[idx] = mdShortcut.updatedBlock;
          nextBlocks.splice(idx + 1, 0, followUp);
          pendingFocusRef.current = { blockId: followUp.id, cursorPos: 0 };
          return { ...n, blocks: nextBlocks };
        }, 'immediate');
      } else {
        handleUpdateBlock(block.id, mdShortcut.updatedBlock, 'immediate');
        pendingFocusRef.current = {
          blockId: block.id,
          cursorPos: mdShortcut.updatedBlock.content.length,
        };
      }
      return;
    }

    handleUpdateBlock(block.id, { content: rawValue }, 'typing');
  };

  const handleBlockKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    block: NoteBlock,
    blockIndex: number
  ) => {
    if (!activeNote) return;

    // 1. Slash menu keyboard navigation
    if (
      slashMenuState &&
      slashMenuState.blockId === block.id &&
      filteredSlashCommands.length > 0
    ) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashMenuState((prev) =>
          prev
            ? {
                ...prev,
                selectedIndex:
                  (prev.selectedIndex + 1) % filteredSlashCommands.length,
              }
            : null
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashMenuState((prev) =>
          prev
            ? {
                ...prev,
                selectedIndex:
                  (prev.selectedIndex - 1 + filteredSlashCommands.length) %
                  filteredSlashCommands.length,
              }
            : null
        );
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const chosen =
          filteredSlashCommands[slashMenuState.selectedIndex] ||
          filteredSlashCommands[0];
        if (chosen) applySlashCommand(block.id, chosen.type);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashMenuState(null);
        return;
      }
    }

    // 1a. Wiki-Link [[ autocomplete keyboard navigation
    if (
      wikiMenuState &&
      wikiMenuState.blockId === block.id &&
      wikiSuggestions.length > 0
    ) {
      const maxLen = Math.min(6, wikiSuggestions.length);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setWikiMenuState((prev) =>
          prev ? { ...prev, selectedIndex: (prev.selectedIndex + 1) % maxLen } : null
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setWikiMenuState((prev) =>
          prev ? { ...prev, selectedIndex: (prev.selectedIndex - 1 + maxLen) % maxLen } : null
        );
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const chosen = wikiSuggestions[wikiMenuState.selectedIndex] || wikiSuggestions[0];
        if (chosen) applyWikiSuggestion(block, chosen);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setWikiMenuState(null);
        return;
      }
    }

    if (activeNote.locked) return;

    // 1b. Tab / Shift+Tab -> Indent / Outdent Notion block
    if (e.key === 'Tab' && block.type !== 'code') {
      e.preventDefault();
      const cur = block.indentLevel || 0;
      const nextIndent = e.shiftKey ? Math.max(0, cur - 1) : Math.min(3, cur + 1);
      if (nextIndent !== cur) {
        handleUpdateBlock(block.id, { indentLevel: nextIndent }, 'immediate');
      }
      return;
    }

    // 2. Enter -> Split block
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const target = e.currentTarget;
      const cursorPos =
        typeof target.selectionStart === 'number'
          ? target.selectionStart
          : block.content.length;

      const result = handleNoteBlockEnterKey(
        activeNote.blocks,
        block.id,
        cursorPos
      );
      updateActiveNote((n) => ({ ...n, blocks: result.blocks }), 'immediate');
      pendingFocusRef.current = {
        blockId: result.focusBlockId,
        cursorPos: result.focusCursorPos,
      };
      return;
    }

    // 3. Backspace at start -> Merge or reset type (or reduce indent first)
    if (e.key === 'Backspace') {
      const target = e.currentTarget;
      const start = target.selectionStart ?? 0;
      const end = target.selectionEnd ?? 0;
      if (start === 0 && end === 0) {
        if ((block.indentLevel || 0) > 0) {
          e.preventDefault();
          handleUpdateBlock(
            block.id,
            { indentLevel: (block.indentLevel || 0) - 1 },
            'immediate'
          );
          return;
        }
        const result = handleNoteBlockBackspaceKey(activeNote.blocks, block.id);
        if (result.handled) {
          e.preventDefault();
          updateActiveNote((n) => ({ ...n, blocks: result.blocks }), 'immediate');
          pendingFocusRef.current = {
            blockId: result.focusBlockId,
            cursorPos: result.focusCursorPos,
          };
          return;
        }
      }
    }

    // 4. Alt + ArrowUp/ArrowDown -> Move block
    if (e.altKey && e.key === 'ArrowUp') {
      e.preventDefault();
      handleMoveBlock(block.id, -1);
      return;
    }
    if (e.altKey && e.key === 'ArrowDown') {
      e.preventDefault();
      handleMoveBlock(block.id, 1);
      return;
    }

    // 5. Ctrl/Cmd + D -> Duplicate block
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      handleDuplicateBlock(block.id);
      return;
    }

    // 6. Ctrl/Cmd + Enter on todo -> Toggle check
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && block.type === 'todo') {
      e.preventDefault();
      handleUpdateBlock(block.id, { checked: !block.checked }, 'immediate');
      return;
    }

    // 7. ArrowUp / ArrowDown navigation between blocks
    if (e.key === 'ArrowUp' && !e.altKey && !e.shiftKey) {
      const target = e.currentTarget;
      const start = target.selectionStart ?? 0;
      const firstNewline = block.content.indexOf('\n');
      const isOnFirstLine = firstNewline === -1 || start <= firstNewline;
      if (isOnFirstLine) {
        for (let i = blockIndex - 1; i >= 0; i--) {
          const prev = activeNote.blocks[i];
          if (
            prev &&
            prev.type !== 'divider' &&
            prev.type !== 'image' &&
            prev.type !== 'table' &&
            prev.type !== 'database' &&
            prev.type !== 'toc' &&
            prev.type !== 'page_link'
          ) {
            e.preventDefault();
            const prevEl = blockRefs.current[prev.id];
            if (prevEl) {
              prevEl.focus();
              try {
                prevEl.setSelectionRange(prev.content.length, prev.content.length);
              } catch {}
            }
            return;
          }
        }
        if (blockIndex === 0 && titleInputRef.current) {
          e.preventDefault();
          titleInputRef.current.focus();
        }
      }
    }

    if (e.key === 'ArrowDown' && !e.altKey && !e.shiftKey) {
      const target = e.currentTarget;
      const start = target.selectionStart ?? block.content.length;
      const lastNewline = block.content.lastIndexOf('\n');
      const isOnLastLine = lastNewline === -1 || start > lastNewline;
      if (isOnLastLine) {
        for (let i = blockIndex + 1; i < activeNote.blocks.length; i++) {
          const next = activeNote.blocks[i];
          if (
            next &&
            next.type !== 'divider' &&
            next.type !== 'image' &&
            next.type !== 'table' &&
            next.type !== 'database' &&
            next.type !== 'toc' &&
            next.type !== 'page_link'
          ) {
            e.preventDefault();
            const nextEl = blockRefs.current[next.id];
            if (nextEl) {
              nextEl.focus();
              try {
                nextEl.setSelectionRange(0, 0);
              } catch {}
            }
            return;
          }
        }
      }
    }
  };

  const adjustTextareaHeight = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(28, el.scrollHeight)}px`;
  };

  const handleBlockPaste = (
    e: React.ClipboardEvent<HTMLTextAreaElement | HTMLInputElement>,
    block: NoteBlock,
    blockIndex: number
  ) => {
    if (!activeNote || activeNote.locked) return;
    const raw = e.clipboardData?.getData('text/plain') || '';
    const htmlRaw = e.clipboardData?.getData('text/html') || '';
    if (!raw && !htmlRaw) return;

    const target = e.currentTarget;
    if (block.type === 'code') {
      if (target instanceof HTMLTextAreaElement) {
        window.requestAnimationFrame(() => adjustTextareaHeight(target));
      }
      return;
    }

    const isNotionRichHtml =
      htmlRaw && /notion|class="[^"]*(?:callout|to-do|toggle)|<details|<aside|<table|<h[1-3]>/i.test(htmlRaw);
    const hasLineBreaks = raw.includes('\n') || raw.includes('\r');
    if (!hasLineBreaks && !isNotionRichHtml) {
      if (target instanceof HTMLTextAreaElement) {
        window.requestAnimationFrame(() => adjustTextareaHeight(target));
      }
      return;
    }

    const parsed = parseNotionPastePayload(raw, htmlRaw);
    if (parsed.length === 0) return;

    e.preventDefault();
    const start = target.selectionStart ?? block.content.length;
    const end = target.selectionEnd ?? start;
    const beforeText = block.content.slice(0, start);
    const afterText = block.content.slice(end);
    const adoptFirstType = block.type === 'p' && beforeText.trim() === '';
    const stamp = Date.now();

    if (parsed.length === 1) {
      const only = parsed[0];
      const nextContent = `${beforeText}${only.content}${afterText}`;
      const cursorPos = beforeText.length + only.content.length;
      handleUpdateBlock(block.id, {
        type: adoptFirstType ? only.type : block.type,
        content: nextContent,
        checked:
          adoptFirstType && only.type === 'todo'
            ? Boolean(only.checked)
            : block.checked,
      }, 'immediate');
      pendingFocusRef.current = { blockId: block.id, cursorPos };
      return;
    }

    const firstUpdated: NoteBlock = {
      ...block,
      type: adoptFirstType ? parsed[0].type : block.type,
      content: `${beforeText}${parsed[0].content}`,
      checked:
        adoptFirstType && parsed[0].type === 'todo'
          ? Boolean(parsed[0].checked)
          : block.checked,
    };

    const restBlocks: NoteBlock[] = parsed.slice(1).map((item, idx) => {
      const isLast = idx === parsed.length - 2;
      return {
        id: `b-${stamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        type: item.type,
        content: isLast ? `${item.content}${afterText}` : item.content,
        checked: item.type === 'todo' ? Boolean(item.checked) : undefined,
        isOpen: item.type === 'toggle' ? true : undefined,
        calloutIcon: item.type === 'callout' ? '💡' : undefined,
        calloutColor: item.type === 'callout' ? 'sky' : undefined,
      };
    });

    const lastInserted = restBlocks[restBlocks.length - 1];
    const lastCursorPos = parsed[parsed.length - 1].content.length;

    updateActiveNote((n) => {
      const nextBlocks = [...n.blocks];
      nextBlocks.splice(blockIndex, 1, firstUpdated, ...restBlocks);
      return { ...n, blocks: nextBlocks };
    }, 'immediate');

    pendingFocusRef.current = {
      blockId: lastInserted.id,
      cursorPos: lastCursorPos,
    };
  };

  const getNumberedOrder = (index: number): number => {
    if (!activeNote) return 1;
    return computeNumberedListOrder(activeNote.blocks, index);
  };

  const noteStats = activeNote
    ? computeNoteWordStats(activeNote)
    : { wordCount: 0, charCount: 0, readingMinutes: 0, taskTotal: 0, taskDone: 0 };
  const wordCount = noteStats.wordCount;
  const activeOutgoingLinks = activeNote ? extractWikiLinks(activeNote) : [];
  const activeBacklinks = activeNote ? computeNoteBacklinks(activeNote, notes) : [];
  const knowledgeGraph = buildKnowledgeGraphData(notes);
  const totalWikiLinksCount = notes.reduce(
    (acc, n) => acc + extractWikiLinks(n).length + (n.linkedIds?.length || 0),
    0
  );

  const headingBlocks = activeNote
    ? activeNote.blocks.filter(
        (b) => (b.type === 'h1' || b.type === 'h2' || b.type === 'h3') && b.content.trim()
      )
    : [];

  const handleCopyActiveNote = async () => {
    if (!activeNote) return;
    const md = exportNoteToMarkdown(activeNote);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedFeedback(true);
      window.setTimeout(() => setCopiedFeedback(false), 1800);
    } catch {}
  };

  const handleExportActiveNote = () => {
    if (!activeNote) return;
    const md = exportNoteToMarkdown(activeNote);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeNote.title || 'note').replace(/[\\/:*?"<>|]/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fontStyleClass =
    activeNote?.fontStyle === 'serif'
      ? 'font-serif'
      : activeNote?.fontStyle === 'mono'
      ? 'font-mono'
      : '';

  const isFullWidth = isNoteFullWidthCanvas(activeNote);

  const handleBottomCanvasClick = () => {
    if (!activeNote || activeNote.locked) return;
    if (window.getSelection()?.toString()) return;
    const lastBlock = activeNote.blocks[activeNote.blocks.length - 1];
    if (lastBlock && lastBlock.type === 'p') {
      const el = blockRefs.current[lastBlock.id];
      if (el) {
        el.focus();
        try {
          const end = lastBlock.content.length;
          el.setSelectionRange(end, end);
        } catch {
          // ignore
        }
        return;
      }
    }
    handleAddBlock('p');
  };

  const notesToolbarControls = (
    <>
      {/* Zone 1 (Right in RTL): Sidebar Toggle + Back/Forward History + Clickable Multi-Level Breadcrumbs */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        {viewMode === 'editor' && (
          <button
            type="button"
            data-notes-sidebar-toggle="true"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label={sidebarOpen ? 'إخفاء القائمة الجانبية للملاحظات' : 'إظهار القائمة الجانبية للملاحظات'}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer shrink-0"
          >
            {sidebarOpen ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <PanelRightOpen className="w-4 h-4" />
            )}
          </button>
        )}

        {viewMode === 'editor' && (
          <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="التنقل بين الصفحات">
            <button
              type="button"
              data-testid="notes-nav-back-btn"
              disabled={!canNavigateBack}
              onClick={handleNavigateBack}
              aria-label={
                parentNote
                  ? `رجوع إلى ${parentNote.title.trim() || 'الصفحة السابقة'}`
                  : 'رجوع للصفحة السابقة'
              }
              className="w-7 h-7 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="notes-nav-forward-btn"
              disabled={!canNavigateForward}
              onClick={handleNavigateForward}
              aria-label="التقدم للصفحة التالية"
              className="w-7 h-7 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}

        {viewMode === 'editor' && activeNote ? (
          <nav
            aria-label="مسار الصفحة"
            data-testid="notes-subpage-breadcrumbs"
            className="flex items-center gap-0.5 min-w-0 text-xs overflow-hidden"
          >
            {(() => {
              const displayCrumbs: Array<NoteItem | 'ellipsis'> =
                breadcrumbs.length > 3
                  ? [breadcrumbs[0], 'ellipsis', breadcrumbs[breadcrumbs.length - 2], breadcrumbs[breadcrumbs.length - 1]]
                  : breadcrumbs;
              return displayCrumbs.map((item, idx) => {
                if (item === 'ellipsis') {
                  const prevAncestor = breadcrumbs[breadcrumbs.length - 3];
                  return (
                    <React.Fragment key="crumb-ellipsis">
                      <span aria-hidden="true" className="text-zinc-600 shrink-0 select-none px-0.5">
                        /
                      </span>
                      <button
                        type="button"
                        onClick={() => prevAncestor && navigateToNote(prevAncestor.id)}
                        aria-label="الانتقال للمستوى الأعلى"
                        className="px-1.5 py-0.5 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.07] transition-colors cursor-pointer shrink-0"
                      >
                        …
                      </button>
                    </React.Fragment>
                  );
                }
                const isCurrent = item.id === activeNote.id;
                const crumbLabel =
                  item.title.trim() || (item.parentId ? 'صفحة فرعية' : 'بدون عنوان');
                return (
                  <React.Fragment key={item.id}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-zinc-600 shrink-0 select-none px-0.5">
                        /
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!isCurrent) navigateToNote(item.id);
                      }}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-md truncate max-w-[140px] transition-colors whitespace-nowrap shrink-0 ${
                        isCurrent
                          ? 'text-zinc-100 font-semibold cursor-default'
                          : 'text-zinc-400 hover:text-white hover:bg-white/[0.07] cursor-pointer'
                      }`}
                    >
                      {item.icon && <span className="text-[13px] leading-none shrink-0">{item.icon}</span>}
                      <span className="truncate">{crumbLabel}</span>
                    </button>
                  </React.Fragment>
                );
              });
            })()}
          </nav>
        ) : isMaximized ? (
          <span className="text-[11.5px] text-zinc-500 truncate">
            {viewMode === 'tasks' ? 'إدارة المهام' : viewMode === 'graph' ? 'خريطة الروابط' : 'لا توجد صفحة محددة'}
          </span>
        ) : (
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <FileText className="w-4 h-4 text-zinc-400 shrink-0" />
            <span className="text-zinc-100 font-semibold whitespace-nowrap">الملاحظات</span>
            <span className="text-zinc-500 font-mono tabular-nums text-[11px] whitespace-nowrap">
              {notes.length}
            </span>
          </div>
        )}
      </div>

      {/* Zone 2 (Center): Calm Segmented View Switcher (when maximized) */}
      {isMaximized && (
        <div className="flex items-center bg-white/[0.04] border border-white/[0.07] rounded-lg p-0.5 text-[11.5px] font-medium shrink-0">
          <button
            type="button"
            data-testid="notes-tab-editor"
            onClick={() => setViewMode('editor')}
            className={`px-3 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'editor'
                ? 'bg-white text-zinc-950 font-semibold'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            المحرر
          </button>
          {onChangeTasks && (
            <button
              type="button"
              data-testid="notes-tab-tasks"
              onClick={() => setViewMode('tasks')}
              aria-label="إدارة المهام الكاملة"
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'tasks'
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <span>المهام</span>
              {tasks.filter((t) => !t.completed).length > 0 && (
                <span className="font-mono text-[10px] opacity-75 tabular-nums">
                  {tasks.filter((t) => !t.completed).length}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            data-testid="notes-tab-graph"
            onClick={() => setViewMode('graph')}
            aria-label="خريطة المعرفة والروابط"
            className={`px-3 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'graph'
                ? 'bg-white text-zinc-950 font-semibold'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            الخريطة
          </button>
        </div>
      )}

      {/* Zone 3 (Left in RTL): Quiet Notion Page Actions */}
      <div className="flex items-center justify-end gap-1 shrink-0 flex-1 relative">
        {viewMode === 'editor' && activeNote && (
          <>
            {isMaximized && (
              <div className="hidden sm:flex items-center gap-0.5 ml-1">
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={handleUndo}
                  aria-label="تراجع (Ctrl+Z)"
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={handleRedo}
                  aria-label="إعادة (Ctrl+Y)"
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleTogglePin(activeNote.id)}
              aria-label={activeNote.pinned ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                activeNote.pinned
                  ? 'text-amber-300 hover:bg-white/[0.07]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.07]'
              }`}
            >
              <Star className={`w-4 h-4 ${activeNote.pinned ? 'fill-amber-300' : ''}`} />
            </button>

            <div className="relative" ref={moreMenuRef}>
              <button
                type="button"
                data-testid="notes-page-menu-btn"
                onClick={() => setMoreMenuOpen((v) => !v)}
                aria-label="إعدادات وخيارات الصفحة"
                aria-expanded={moreMenuOpen}
                className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  moreMenuOpen
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.07]'
                }`}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {moreMenuOpen && (
                <NotesPageMenu
                  activeNote={activeNote}
                  copiedFeedback={copiedFeedback}
                  onUpdateNote={(updater) => updateActiveNote(updater, 'immediate')}
                  onCopyMarkdown={handleCopyActiveNote}
                  onExportMarkdown={handleExportActiveNote}
                  onOpenDailyNote={handleOpenOrCreateDailyNote}
                  onApplyTemplate={handleApplyNoteTemplate}
                  onOpenImportSync={() => setImportSyncModal({ open: true, tab: 'import' })}
                  onDeleteNote={handleDeleteNote}
                  onClose={() => setMoreMenuOpen(false)}
                />
              )}
            </div>
          </>
        )}

        {!isMaximized && (
          <>
            <button
              type="button"
              onClick={() => handleCreateNote(true)}
              aria-label="إنشاء ملاحظة جديدة"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white hover:bg-zinc-100 text-zinc-950 text-[11.5px] font-bold transition-colors whitespace-nowrap cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>جديدة</span>
            </button>
            {onToggleMaximize && (
              <button
                type="button"
                onClick={onToggleMaximize}
                aria-label="تكبير الملاحظات"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        )}
      </div>
    </>
  );

  return (
    <div
      ref={rootContainerRef}
      onKeyDownCapture={handleEditorKeyDownCapture}
      className={`flex flex-col h-full text-zinc-100 select-text ${isMaximized ? 'bg-[#090a0d]' : ''}`}
      dir="rtl"
    >
      {isMaximized ? (
        <>
          {/* Pure Minimal Top Bar — ZERO other buttons beside WindowExitButton */}
          <header
            data-testid="notes-top-bar"
            className="h-12 px-5 border-b border-white/[0.07] bg-[#0c0d11]/95 backdrop-blur-2xl flex items-center justify-between shrink-0 z-30"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="text-[14px] font-bold tracking-tight text-white truncate">الملاحظات</h1>
              <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                {notes.length} صفحة
              </span>
            </div>
            {onToggleMaximize && <WindowExitButton onExit={onToggleMaximize} />}
          </header>

          {/* Dedicated Workspace Toolbar below the Top Bar */}
          <div
            data-testid="notes-workspace-toolbar"
            className="flex items-center justify-between gap-3 px-3 sm:px-4 h-11 border-b border-white/[0.07] bg-[#0b0c10] shrink-0 z-20"
          >
            {notesToolbarControls}
          </div>
        </>
      ) : (
        <header className="flex items-center justify-between gap-3 px-3 sm:px-4 h-12 border-b border-white/[0.08] bg-white/[0.015] shrink-0">
          {notesToolbarControls}
        </header>
      )}

      {/* Main Workspace: Full Tasks Workspace, Interactive Knowledge Graph, OR Notion Split Editor */}
      {viewMode === 'tasks' && onChangeTasks ? (
        <div
          data-testid="notes-full-tasks-workspace"
          className="flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          <Suspense fallback={null}>
            <TasksWindow
              tasks={tasks}
              annualGoals={annualGoals}
              onChangeTasks={onChangeTasks}
              onChangeGoals={onChangeGoals || (() => {})}
              isMaximized={true}
              embeddedInNotes={true}
              compactPanel={false}
              externalFocusTrigger={externalTasksOpenTrigger}
              habitsDoneToday={habitsDoneToday}
              habitsTotal={habitsTotal}
              bestStreak={bestStreak}
              todayEventsCount={todayEventsCount}
              netBalance={netBalance}
              onOpenPlanner={onOpenPlanner}
              onOpenFocusMode={onOpenFocusMode}
            />
          </Suspense>
        </div>
      ) : viewMode === 'graph' ? (
        <div className="flex-1 min-h-0 flex flex-col p-4 gap-3">
          <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
            <span>
              شبكة المعرفة التفاعلية ({knowledgeGraph.nodes.length} صفحة · {knowledgeGraph.edges.length} رابط)
            </span>
            <span>انقر على أي عقدة لفتح الصفحة</span>
          </div>

          {knowledgeGraph.nodes.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-black/20 p-6 gap-3 text-center">
              <Network className="w-8 h-8 text-zinc-400" />
              <p className="text-xs text-zinc-400 font-medium">
                أضف صفحات واربط بينها عبر [[عنوان الصفحة]] أو الوسوم لعرض خريطة المعرفة
              </p>
              <button
                type="button"
                onClick={() => handleCreateNote(true)}
                className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold cursor-pointer"
              >
                + صفحة جديدة
              </button>
            </div>
          ) : (
            <div className="flex-1 min-h-0 rounded-xl border border-white/[0.08] bg-black/25 relative overflow-hidden flex items-center justify-center">
              <svg viewBox="0 0 640 380" className="w-full h-full select-none">
                <defs>
                  <radialGradient id="navyNodeGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#18181b" stopOpacity="0" />
                  </radialGradient>
                </defs>
                {knowledgeGraph.edges.map((edge, idx) => {
                  const s = knowledgeGraph.nodes.find((n) => n.id === edge.source);
                  const t = knowledgeGraph.nodes.find((n) => n.id === edge.target);
                  if (!s || !t) return null;
                  const isHighlighted =
                    hoveredGraphNodeId === s.id || hoveredGraphNodeId === t.id;
                  return (
                    <line
                      key={`${edge.source}-${edge.target}-${idx}`}
                      x1={s.x}
                      y1={s.y}
                      x2={t.x}
                      y2={t.y}
                      stroke={
                        isHighlighted
                          ? '#e4e4e7'
                          : edge.kind === 'link'
                          ? '#38bdf8'
                          : '#52525b'
                      }
                      strokeWidth={isHighlighted ? 2.2 : edge.kind === 'link' ? 1.5 : 1}
                      strokeDasharray={edge.kind === 'tag' ? '4 4' : undefined}
                      opacity={hoveredGraphNodeId && !isHighlighted ? 0.25 : 0.8}
                    />
                  );
                })}
                {knowledgeGraph.nodes.map((node) => {
                  const isActive = activeNote?.id === node.id;
                  const isHovered = hoveredGraphNodeId === node.id;
                  const radius = Math.min(18, 8 + node.degree * 2.5);
                  return (
                    <g
                      key={node.id}
                      onClick={() => navigateToNote(node.id)}
                      onMouseEnter={() => setHoveredGraphNodeId(node.id)}
                      onMouseLeave={() => setHoveredGraphNodeId(null)}
                      className="cursor-pointer"
                    >
                      {(isActive || isHovered) && (
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={radius + 10}
                          fill="url(#navyNodeGlow)"
                        />
                      )}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={radius}
                        fill={isActive ? '#e4e4e7' : isHovered ? '#38bdf8' : '#27272a'}
                        stroke={isActive || isHovered ? '#ffffff' : '#a1a1aa'}
                        strokeWidth={isActive ? 2.5 : 1.5}
                      />
                      <text
                        x={node.x}
                        y={node.y + radius + 14}
                        textAnchor="middle"
                        fill={isActive || isHovered ? '#fafafa' : '#a1a1aa'}
                        fontSize="11"
                        fontWeight={isActive || isHovered ? 'bold' : 'normal'}
                      >
                        {node.title.length > 20 ? `${node.title.slice(0, 18)}…` : node.title}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          {/* Modern Collapsible Notion Sidebar */}
          {sidebarOpen && (
            <NotesSidebar
              sidebarRef={notesSidebarRef}
              searchInputRef={searchInputRef}
              isDocked={isDockedSidebar}
              isMaximized={Boolean(isMaximized)}
              notesCount={notes.length}
              pinnedNotes={pinnedNotes}
              displayedRootNotes={useFlatFilterList ? filteredNotes : rootNotes}
              childrenByParent={childrenByParent}
              useFlatFilterList={useFlatFilterList}
              activeNoteId={activeNote?.id}
              collapsedParents={collapsedParents}
              searchQuery={searchQuery}
              allTags={allTags}
              selectedTag={selectedTag}
              onSearchChange={setSearchQuery}
              onSelectTag={setSelectedTag}
              onSelectNote={(id) => navigateToNote(id)}
              onToggleCollapse={(id) =>
                setCollapsedParents((prev) => ({ ...prev, [id]: !prev[id] }))
              }
              onCreateRootNote={() => handleCreateNote(true)}
              onCreateSubpage={(parentId) =>
                handleCreateSubpageBlock({ parentId, openAfterCreate: true })
              }
              onTogglePin={handleTogglePin}
              onDeleteNote={handleDeleteNote}
              onOpenImportSync={() => setImportSyncModal({ open: true, tab: 'import' })}
            />
          )}

          {/* Main Full-Canvas Unified-Scroll Notion Editor */}
          <div
            ref={editorCanvasRef}
            onSelectCapture={syncSelectionBubble}
            onMouseUpCapture={syncSelectionBubble}
            onKeyUpCapture={syncSelectionBubble}
            className={`flex-1 flex flex-col min-w-0 overflow-hidden relative ${fontStyleClass}`}
          >
            {/* Floating Selection Formatting Bubble (Notion Style) */}
            {selectionBubble && activeNote && !activeNote.locked && (
              <div
                data-testid="notes-bubble-menu"
                style={{
                  top: `${selectionBubble.top}px`,
                  left: `${selectionBubble.left}px`,
                  transform: 'translateX(-50%)',
                }}
                className="absolute z-40 flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-zinc-950/95 backdrop-blur-xl border border-white/[0.15] shadow-2xl"
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleApplyInlineFormat('**', '**')}
                  aria-label="تغليظ النص (Ctrl+B)"
                  className="p-1.5 rounded-md text-zinc-200 hover:bg-white/[0.12] transition-colors cursor-pointer"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleApplyInlineFormat('*', '*')}
                  aria-label="إمالة النص (Ctrl+I)"
                  className="p-1.5 rounded-md text-zinc-200 hover:bg-white/[0.12] transition-colors cursor-pointer"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleApplyInlineFormat('~~', '~~')}
                  aria-label="يتوسطه خط"
                  className="p-1.5 rounded-md text-zinc-200 hover:bg-white/[0.12] transition-colors cursor-pointer"
                >
                  <Strikethrough className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleApplyInlineFormat('`', '`')}
                  aria-label="كود مضمّن"
                  className="p-1.5 rounded-md text-zinc-200 hover:bg-white/[0.12] transition-colors cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {activeNote ? (
              <div
                ref={editorScrollRef}
                data-testid="notes-editor-scroll"
                className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
              >
                {/* Edge-to-Edge Notion Cover Banner */}
                {activeNote.coverGradient && (
                  <div
                    className={`w-full h-28 sm:h-40 bg-gradient-to-r ${activeNote.coverGradient} border-b border-white/[0.08] relative group shrink-0`}
                  >
                    {!activeNote.locked && (
                      <div className="opacity-0 group-hover:opacity-100 absolute left-6 bottom-3 flex items-center gap-1.5 transition-opacity">
                        <button
                          type="button"
                          onClick={() => {
                            const nextIdx =
                              (COVER_PRESETS.findIndex(
                                (p) => p.gradient === activeNote.coverGradient
                              ) +
                                1) %
                              COVER_PRESETS.length;
                            updateActiveNote(
                              (n) => ({
                                ...n,
                                coverGradient: COVER_PRESETS[nextIdx].gradient,
                              }),
                              'immediate'
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-black/65 hover:bg-black/85 border border-white/15 text-[11px] text-white font-medium cursor-pointer"
                        >
                          تغيير الغلاف
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveNote(
                              (n) => ({ ...n, coverGradient: undefined }),
                              'immediate'
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-black/65 hover:bg-rose-950/90 border border-white/15 text-[11px] text-rose-200 font-medium cursor-pointer"
                        >
                          إزالة
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Spacious Full-Width Document Container (fills almost the full screen by default) */}
                <div
                  data-testid="notes-editor-canvas"
                  data-full-width={isFullWidth ? 'true' : 'false'}
                  className={`flex flex-col min-h-full pb-12 ${
                    isFullWidth
                      ? 'w-full px-4 sm:px-7 lg:px-9'
                      : 'w-full max-w-[880px] mx-auto px-5 sm:px-10'
                  }`}
                >
                  {/* Overlapping Notion Cover Icon sits strictly on the cover seam — never collides with parent return bar */}
                  {activeNote.coverGradient && activeNote.icon && (
                    <div className="-mt-8 pr-8 relative z-10 w-fit">
                      <button
                        type="button"
                        disabled={activeNote.locked}
                        onClick={() => setIconPickerOpen((v) => !v)}
                        aria-label="تغيير أيقونة الصفحة"
                        className="w-16 h-16 rounded-2xl bg-zinc-950/90 border border-white/15 shadow-lg flex items-center justify-center text-4xl leading-none select-none cursor-pointer hover:scale-105 transition-transform"
                      >
                        {activeNote.icon}
                      </button>
                    </div>
                  )}

                  {/* In-Page Parent Navigation Bar (Instant return up any nested subpage level) */}
                  {parentNote && (
                    <div
                      data-testid="notes-parent-return-bar"
                      className="pt-4 pr-8 flex items-center gap-2 flex-wrap text-xs relative z-10"
                    >
                      <button
                        type="button"
                        data-testid="notes-back-to-parent-btn"
                        onClick={() => navigateToNote(parentNote.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.09] text-zinc-200 hover:text-white font-medium transition-colors cursor-pointer"
                      >
                        <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                        <span>العودة إلى</span>
                        {parentNote.icon && <span className="leading-none">{parentNote.icon}</span>}
                        <span className="font-semibold max-w-[220px] truncate">
                          {parentNote.title.trim() || 'الصفحة الأم'}
                        </span>
                      </button>

                      {breadcrumbs.length > 2 && (
                        <div className="flex items-center gap-1 text-[11.5px] text-zinc-500 min-w-0 flex-wrap">
                          {breadcrumbs.slice(0, -1).map((anc, idx) => (
                            <React.Fragment key={`anc-${anc.id}`}>
                              {idx > 0 && <span aria-hidden="true">/</span>}
                              <button
                                type="button"
                                onClick={() => navigateToNote(anc.id)}
                                className="hover:text-zinc-200 transition-colors cursor-pointer truncate max-w-[140px]"
                              >
                                {anc.title.trim() || 'بدون عنوان'}
                              </button>
                            </React.Fragment>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Notion Editorial Page Header */}
                  <div
                    className={`group/pagehead ${
                      activeNote.coverGradient
                        ? activeNote.icon || parentNote
                          ? 'pt-3'
                          : 'pt-6'
                        : parentNote
                        ? 'pt-3.5'
                        : 'pt-6 sm:pt-8'
                    } pb-4 pr-8 flex flex-col gap-2.5`}
                  >

                    {/* Subtle Notion Hover Controls */}
                    {!activeNote.locked ? (
                      <div
                        className="flex items-center gap-1 flex-wrap text-xs text-zinc-500 opacity-65 group-hover/pagehead:opacity-100 focus-within:opacity-100 transition-opacity relative"
                        ref={iconPickerRef}
                      >
                        <button
                          type="button"
                          onClick={() => setIconPickerOpen((v) => !v)}
                          aria-label="اختيار أيقونة الصفحة"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-white/[0.06] hover:text-zinc-200 transition-colors cursor-pointer"
                        >
                          <Smile className="w-3.5 h-3.5 opacity-80" />
                          <span>{activeNote.icon ? 'تغيير الأيقونة' : 'أيقونة'}</span>
                        </button>

                        {!activeNote.coverGradient && (
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveNote(
                                (n) => ({ ...n, coverGradient: COVER_PRESETS[0].gradient }),
                                'immediate'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-white/[0.06] hover:text-zinc-200 transition-colors cursor-pointer"
                          >
                            <Palette className="w-3.5 h-3.5 opacity-80" />
                            <span>إضافة غلاف</span>
                          </button>
                        )}

                        <button
                          type="button"
                          data-testid="notes-add-subpage-btn"
                          onClick={() => handleCreateSubpageBlock({ openAfterCreate: true })}
                          aria-label="إضافة صفحة فرعية داخل الملاحظة"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-white/[0.06] hover:text-zinc-200 transition-colors cursor-pointer"
                        >
                          <FilePlus2 className="w-3.5 h-3.5 opacity-80" />
                          <span>صفحة فرعية</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPropsExpanded((v) => !v)}
                          aria-label="خصائص الصفحة"
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-white/[0.06] transition-colors cursor-pointer ${
                            propsExpanded || (activeNote.properties && activeNote.properties.length > 0)
                              ? 'text-zinc-200'
                              : 'hover:text-zinc-200'
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 opacity-80" />
                          <span>
                            خصائص
                            {activeNote.properties?.length ? ` (${activeNote.properties.length})` : ''}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setTagInputVisible((v) => !v)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-white/[0.06] hover:text-zinc-200 transition-colors cursor-pointer"
                        >
                          <span>+ وسم</span>
                        </button>

                        {iconPickerOpen && (
                          <div className="absolute right-0 top-full mt-1.5 w-60 rounded-xl bg-zinc-950/95 backdrop-blur-2xl border border-white/[0.14] shadow-2xl p-2.5 z-50 space-y-2">
                            <div className="grid grid-cols-5 gap-1">
                              {PAGE_ICONS.map((ic) => (
                                <button
                                  key={ic}
                                  type="button"
                                  onClick={() => {
                                    updateActiveNote((n) => ({ ...n, icon: ic }), 'immediate');
                                    setIconPickerOpen(false);
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-lg text-center cursor-pointer"
                                >
                                  {ic}
                                </button>
                              ))}
                            </div>
                            {activeNote.icon && (
                              <div className="pt-1.5 border-t border-white/10 text-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateActiveNote((n) => ({ ...n, icon: undefined }), 'immediate');
                                    setIconPickerOpen(false);
                                  }}
                                  className="text-[11px] text-rose-300 hover:underline cursor-pointer"
                                >
                                  إزالة الأيقونة
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 text-xs text-amber-300/90">
                        <Lock className="w-3.5 h-3.5" />
                        <span>هذه الصفحة مقفلة للقراءة فقط</span>
                      </div>
                    )}

                    {/* Bold Modern Notion Title */}
                    <div className="flex items-center gap-3 min-w-0">
                      {!activeNote.coverGradient && activeNote.icon && (
                        <button
                          type="button"
                          disabled={activeNote.locked}
                          onClick={() => setIconPickerOpen((v) => !v)}
                          aria-label="تغيير أيقونة الصفحة"
                          className="text-3xl sm:text-4xl leading-none shrink-0 select-none cursor-pointer hover:scale-105 transition-transform"
                        >
                          {activeNote.icon}
                        </button>
                      )}
                      <input
                        ref={titleInputRef}
                        type="text"
                        data-testid="notes-title-input"
                        disabled={activeNote.locked}
                        value={activeNote.title}
                        onChange={(e) =>
                          updateActiveNote((n) => ({ ...n, title: e.target.value }), 'typing')
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === 'ArrowDown') {
                            e.preventDefault();
                            const firstBlock = activeNote.blocks[0];
                            if (firstBlock) {
                              const el = blockRefs.current[firstBlock.id];
                              if (el) {
                                el.focus();
                                try {
                                  el.setSelectionRange(
                                    firstBlock.content.length,
                                    firstBlock.content.length
                                  );
                                } catch {
                                  // ignore
                                }
                              }
                            } else {
                              handleAddBlock('p');
                            }
                          }
                        }}
                        placeholder={activeNote.parentId ? 'عنوان الصفحة الفرعية' : 'بدون عنوان'}
                        className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white placeholder-zinc-600 bg-transparent border-none focus:outline-none w-full select-text leading-tight"
                      />
                    </div>

                    {/* Quiet Unboxed Tags Row */}
                    {((activeNote.tags && activeNote.tags.length > 0) || tagInputVisible) && (
                      <div className="flex items-center gap-2.5 flex-wrap text-xs text-zinc-400">
                        {(activeNote.tags || []).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() =>
                              !activeNote.locked &&
                              updateActiveNote(
                                (n) => ({
                                  ...n,
                                  tags: n.tags.filter((tag) => tag !== t),
                                }),
                                'immediate'
                              )
                            }
                            className="text-xs text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer"
                            aria-label={`إزالة الوسم ${t}`}
                          >
                            #{t}
                          </button>
                        ))}
                        {!activeNote.locked && tagInputVisible && (
                          <form
                            onSubmit={(e) => {
                              handleAddTag(e);
                              setTagInputVisible(false);
                            }}
                            className="inline-flex"
                          >
                            <input
                              type="text"
                              autoFocus
                              value={newTagInput}
                              onChange={(e) => setNewTagInput(e.target.value)}
                              onBlur={() => {
                                if (!newTagInput.trim()) setTagInputVisible(false);
                              }}
                              placeholder="اكتب وسماً ثم Enter..."
                              className="text-xs bg-transparent border-b border-white/25 px-1 py-0.5 text-zinc-200 placeholder-zinc-500 w-36 focus:outline-none focus:border-white/50"
                            />
                          </form>
                        )}
                      </div>
                    )}

                    {/* Collapsible Notion Page Properties Panel */}
                    {propsExpanded && (
                      <div className="mt-1 py-2.5 border-y border-white/[0.08] space-y-2 text-xs">
                        {(activeNote.properties || []).map((prop) => (
                          <div key={prop.id} className="flex items-center gap-3">
                            <span className="w-32 text-xs font-medium text-zinc-400 truncate shrink-0">
                              {prop.name}
                            </span>
                            <div className="flex-1 min-w-0 flex items-center gap-1.5">
                              {prop.type === 'checkbox' ? (
                                <button
                                  type="button"
                                  disabled={activeNote.locked}
                                  onClick={() =>
                                    handleUpdateProperty(prop.id, {
                                      checked: !prop.checked,
                                      value: !prop.checked ? 'Yes' : 'No',
                                    })
                                  }
                                  className="text-zinc-200 cursor-pointer"
                                  aria-label={`تبديل ${prop.name}`}
                                >
                                  {prop.checked ? (
                                    <CheckSquare className="w-4 h-4 text-emerald-400" />
                                  ) : (
                                    <Square className="w-4 h-4 text-zinc-500" />
                                  )}
                                </button>
                              ) : prop.type === 'date' ? (
                                <input
                                  type="date"
                                  value={prop.value}
                                  disabled={activeNote.locked}
                                  onChange={(e) =>
                                    handleUpdateProperty(prop.id, { value: e.target.value })
                                  }
                                  className="bg-white/[0.04] border border-white/10 rounded-md px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                                />
                              ) : (
                                <input
                                  type={prop.type === 'number' ? 'number' : 'text'}
                                  value={prop.value}
                                  disabled={activeNote.locked}
                                  onChange={(e) =>
                                    handleUpdateProperty(prop.id, { value: e.target.value })
                                  }
                                  placeholder="فارغ"
                                  className="w-full bg-transparent hover:bg-white/[0.04] focus:bg-white/[0.06] rounded-md px-2 py-1 text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none"
                                />
                              )}
                              {!activeNote.locked && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveProperty(prop.id)}
                                  aria-label={`حذف خاصية ${prop.name}`}
                                  className="p-1 text-zinc-500 hover:text-rose-400 shrink-0 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}

                        {!activeNote.locked &&
                          (addingPropOpen ? (
                            <form
                              onSubmit={handleAddProperty}
                              className="flex items-center gap-2 flex-wrap pt-1"
                            >
                              <input
                                type="text"
                                value={newPropName}
                                onChange={(e) => setNewPropName(e.target.value)}
                                placeholder="اسم الخاصية..."
                                autoFocus
                                className="bg-white/[0.05] border border-white/15 rounded-md px-2.5 py-1 text-xs text-white focus:outline-none focus:border-white/35"
                              />
                              <select
                                value={newPropType}
                                onChange={(e) => setNewPropType(e.target.value as NotePropertyType)}
                                aria-label="نوع الخاصية"
                                className="bg-zinc-900 border border-white/15 rounded-md px-2 py-1 text-xs text-zinc-200"
                              >
                                <option value="text">نص</option>
                                <option value="select">تحديد</option>
                                <option value="date">تاريخ</option>
                                <option value="checkbox">تأشير</option>
                                <option value="number">رقم</option>
                                <option value="url">رابط</option>
                              </select>
                              <button
                                type="submit"
                                className="px-3 py-1 rounded-md bg-zinc-100 text-zinc-950 text-xs font-bold cursor-pointer"
                              >
                                حفظ
                              </button>
                              <button
                                type="button"
                                onClick={() => setAddingPropOpen(false)}
                                className="px-2 py-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setAddingPropOpen(true)}
                              className="text-xs text-zinc-400 hover:text-white font-medium cursor-pointer"
                            >
                              + إضافة خاصية
                            </button>
                          ))}
                      </div>
                    )}
                  </div>

                  {/* Clean Blocks Stream — Authentic Notion Rhythm */}
                  <div
                    className={`space-y-1.5 min-w-0 max-w-full select-text ${
                      activeNote.smallText ? 'text-[13.5px] leading-relaxed' : 'text-[15.5px] leading-[1.75]'
                    }`}
                  >
                    {activeNote.blocks.map((block, index) => {
                      const colorClass = block.blockColor
                        ? BLOCK_COLOR_CLASSES[block.blockColor]
                        : '';
                      const indentPx = (block.indentLevel || 0) * 24;
                      const isDragOver = dragOverBlockId === block.id && draggedBlockId !== block.id;

                      return (
                        <div
                          key={block.id}
                          data-note-block-row="true"
                          onDragOver={(e) => {
                            if (draggedBlockId && draggedBlockId !== block.id) {
                              e.preventDefault();
                              if (dragOverBlockId !== block.id) setDragOverBlockId(block.id);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverBlockId === block.id) setDragOverBlockId(null);
                          }}
                          onDrop={() => {
                            if (draggedBlockId) {
                              handleReorderBlocksById(draggedBlockId, block.id);
                              setDraggedBlockId(null);
                              setDragOverBlockId(null);
                            }
                          }}
                          style={indentPx > 0 ? { paddingInlineStart: `${indentPx}px` } : undefined}
                          className={`group relative flex items-start gap-1.5 rounded-lg py-0.5 transition-colors min-w-0 max-w-full select-text ${colorClass} ${
                            draggedBlockId === block.id ? 'opacity-45' : ''
                          } ${isDragOver ? 'ring-1 ring-sky-400/60 bg-sky-400/[0.06]' : ''}`}
                        >
                          {/* Notion Hover Gutter (+ Quick Insert & ⋮⋮ Drag / Block Menu) */}
                          {!activeNote.locked && (
                            <div
                              className="relative shrink-0 pt-1 flex items-center gap-0.5 w-8 justify-end"
                              data-block-action-menu="true"
                            >
                              <button
                                type="button"
                                data-quick-insert-menu="true"
                                onClick={() =>
                                  setQuickInsertTarget((cur) =>
                                    cur === block.id ? null : block.id
                                  )
                                }
                                aria-label="إدراج كتلة أسفل هذا السطر"
                                className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded text-zinc-500 hover:text-white hover:bg-white/[0.08] transition-opacity cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                draggable={!activeNote.locked}
                                onDragStart={(e) => {
                                  setDraggedBlockId(block.id);
                                  e.dataTransfer.effectAllowed = 'move';
                                  e.dataTransfer.setData('text/plain', block.id);
                                  const rowEl = (e.currentTarget as HTMLElement).closest(
                                    '[data-note-block-row="true"]'
                                  );
                                  if (rowEl && e.dataTransfer.setDragImage) {
                                    e.dataTransfer.setDragImage(rowEl, 24, 16);
                                  }
                                }}
                                onDragEnd={() => {
                                  setDraggedBlockId(null);
                                  setDragOverBlockId(null);
                                }}
                                onClick={() =>
                                  setActiveBlockActionId((cur) =>
                                    cur === block.id ? null : block.id
                                  )
                                }
                                aria-label="خيارات الكتلة"
                                className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded text-zinc-500 hover:text-white hover:bg-white/[0.08] cursor-grab active:cursor-grabbing transition-opacity"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </button>

                              {quickInsertTarget === block.id && (
                                <div
                                  data-quick-insert-menu="true"
                                  className="absolute right-0 top-full mt-1 w-64 max-h-72 overflow-y-auto rounded-xl bg-zinc-950/95 backdrop-blur-2xl border border-white/[0.14] shadow-2xl p-1.5 z-50 text-xs space-y-0.5"
                                >
                                  <div className="px-2 py-1 text-[10.5px] text-zinc-500 font-semibold">
                                    إدراج كتلة
                                  </div>
                                  {SLASH_COMMANDS.map((cmd) => {
                                    const Icon = cmd.icon;
                                    return (
                                      <button
                                        key={cmd.type}
                                        type="button"
                                        onClick={() => {
                                          handleAddBlock(cmd.type, block.id);
                                          setQuickInsertTarget(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-200 text-right transition-colors cursor-pointer"
                                      >
                                        <Icon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                        <div className="min-w-0 flex-1">
                                          <div className="text-xs font-medium text-zinc-100 truncate">
                                            {cmd.label}
                                          </div>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}

                              {activeBlockActionId === block.id && (
                                <div className="absolute right-0 top-full mt-1 w-56 rounded-xl bg-zinc-950/95 backdrop-blur-2xl border border-white/[0.14] shadow-2xl p-2 z-50 text-xs space-y-2.5">
                                  <div>
                                    <div className="text-[10.5px] text-zinc-500 font-medium mb-1.5 px-1">
                                      تحويل إلى
                                    </div>
                                    <div className="grid grid-cols-2 gap-1">
                                      {(
                                        [
                                          { t: 'p', l: 'نص' },
                                          { t: 'h1', l: 'عنوان 1' },
                                          { t: 'h2', l: 'عنوان 2' },
                                          { t: 'todo', l: 'مهمة' },
                                          { t: 'bullet', l: 'نقطي' },
                                          { t: 'numbered', l: 'مرقم' },
                                          { t: 'toggle', l: 'قابل للطي' },
                                          { t: 'callout', l: 'تنبيه' },
                                          { t: 'quote', l: 'اقتباس' },
                                          { t: 'code', l: 'كود' },
                                        ] as { t: BlockType; l: string }[]
                                      ).map((opt) => (
                                        <button
                                          key={opt.t}
                                          type="button"
                                          onClick={() => {
                                            handleUpdateBlock(block.id, {
                                              type: opt.t,
                                              isOpen: opt.t === 'toggle' ? true : block.isOpen,
                                              calloutIcon:
                                                opt.t === 'callout'
                                                  ? block.calloutIcon || '💡'
                                                  : block.calloutIcon,
                                            });
                                            setActiveBlockActionId(null);
                                          }}
                                          className={`px-2 py-1 rounded-md text-right text-[11.5px] font-medium transition-colors cursor-pointer ${
                                            block.type === opt.t
                                              ? 'bg-zinc-100 text-zinc-950 font-semibold'
                                              : 'hover:bg-white/[0.08] text-zinc-300'
                                          }`}
                                        >
                                          {opt.l}
                                        </button>
                                      ))}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-[10.5px] text-zinc-500 font-medium mb-1.5 px-1">
                                      لون الخلفية
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-wrap px-1">
                                      {BLOCK_COLOR_SWATCHES.map((sw) => (
                                        <button
                                          key={sw.id}
                                          type="button"
                                          aria-label={sw.label}
                                          onClick={() => {
                                            handleUpdateBlock(block.id, { blockColor: sw.id });
                                            setActiveBlockActionId(null);
                                          }}
                                          className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${sw.dot} ${
                                            (block.blockColor || 'default') === sw.id
                                              ? 'border-white scale-115'
                                              : 'border-white/20 hover:scale-110'
                                          }`}
                                        />
                                      ))}
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.08]">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleMoveBlock(block.id, -1);
                                        setActiveBlockActionId(null);
                                      }}
                                      className="p-1.5 rounded-md hover:bg-white/[0.08] text-zinc-300 cursor-pointer"
                                      aria-label="تحريك لأعلى"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleMoveBlock(block.id, 1);
                                        setActiveBlockActionId(null);
                                      }}
                                      className="p-1.5 rounded-md hover:bg-white/[0.08] text-zinc-300 cursor-pointer"
                                      aria-label="تحريك لأسفل"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleDuplicateBlock(block.id);
                                        setActiveBlockActionId(null);
                                      }}
                                      className="p-1.5 rounded-md hover:bg-white/[0.08] text-zinc-300 cursor-pointer"
                                      aria-label="تكرار الكتلة"
                                    >
                                      <Copy className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleRemoveBlock(block.id);
                                        setActiveBlockActionId(null);
                                      }}
                                      className="p-1.5 rounded-md hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                                      aria-label="حذف الكتلة"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          <div className="flex-1 min-w-0 max-w-full relative">
                            {block.type === 'h1' && (
                              <textarea
                                ref={(el) => {
                                  blockRefs.current[block.id] = el;
                                  adjustTextareaHeight(el);
                                }}
                                rows={1}
                                wrap="soft"
                                readOnly={activeNote.locked}
                                value={block.content}
                                onFocus={() => setFocusedBlockId(block.id)}
                                onChange={(e) => {
                                  handleBlockTextChange(block, e.target.value);
                                  adjustTextareaHeight(e.currentTarget);
                                }}
                                onPaste={(e) => handleBlockPaste(e, block, index)}
                                onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                placeholder="عنوان رئيسي 1"
                                className="w-full min-w-0 max-w-full bg-transparent text-2xl font-bold text-white placeholder-zinc-600 pt-3 pb-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none"
                              />
                            )}

                            {block.type === 'h2' && (
                              <textarea
                                ref={(el) => {
                                  blockRefs.current[block.id] = el;
                                  adjustTextareaHeight(el);
                                }}
                                rows={1}
                                wrap="soft"
                                readOnly={activeNote.locked}
                                value={block.content}
                                onFocus={() => setFocusedBlockId(block.id)}
                                onChange={(e) => {
                                  handleBlockTextChange(block, e.target.value);
                                  adjustTextareaHeight(e.currentTarget);
                                }}
                                onPaste={(e) => handleBlockPaste(e, block, index)}
                                onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                placeholder="عنوان فرعي 2"
                                className="w-full min-w-0 max-w-full bg-transparent text-xl font-bold text-zinc-100 placeholder-zinc-600 pt-2 pb-0.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none"
                              />
                            )}

                            {block.type === 'h3' && (
                              <textarea
                                ref={(el) => {
                                  blockRefs.current[block.id] = el;
                                  adjustTextareaHeight(el);
                                }}
                                rows={1}
                                wrap="soft"
                                readOnly={activeNote.locked}
                                value={block.content}
                                onFocus={() => setFocusedBlockId(block.id)}
                                onChange={(e) => {
                                  handleBlockTextChange(block, e.target.value);
                                  adjustTextareaHeight(e.currentTarget);
                                }}
                                onPaste={(e) => handleBlockPaste(e, block, index)}
                                onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                placeholder="عنوان صغير 3"
                                className="w-full min-w-0 max-w-full bg-transparent text-base font-semibold text-zinc-200 placeholder-zinc-600 pt-1.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none"
                              />
                            )}

                            {block.type === 'p' && (
                              <textarea
                                ref={(el) => {
                                  blockRefs.current[block.id] = el;
                                  adjustTextareaHeight(el);
                                }}
                                rows={1}
                                wrap="soft"
                                readOnly={activeNote.locked}
                                value={block.content}
                                onFocus={() => setFocusedBlockId(block.id)}
                                onChange={(e) => {
                                  handleBlockTextChange(block, e.target.value);
                                  adjustTextareaHeight(e.currentTarget);
                                }}
                                onPaste={(e) => handleBlockPaste(e, block, index)}
                                onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                placeholder={
                                  index === 0 || focusedBlockId === block.id
                                    ? 'اكتب هنا، أو اكتب / لإدراج كتل نوشن...'
                                    : ''
                                }
                                className="w-full min-w-0 max-w-full bg-transparent text-zinc-100 placeholder-zinc-600 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none"
                              />
                            )}

                            {block.type === 'todo' && (
                              <div className="flex items-start gap-2.5 pt-0.5 min-w-0 max-w-full">
                                <button
                                  type="button"
                                  disabled={activeNote.locked}
                                  onClick={() =>
                                    handleUpdateBlock(block.id, { checked: !block.checked })
                                  }
                                  className="text-zinc-400 hover:text-white transition-colors mt-1 shrink-0 cursor-pointer"
                                  aria-label="تأشير المهمة"
                                >
                                  {block.checked ? (
                                    <CheckSquare className="w-4 h-4 text-emerald-400" />
                                  ) : (
                                    <Square className="w-4 h-4" />
                                  )}
                                </button>
                                <textarea
                                  ref={(el) => {
                                    blockRefs.current[block.id] = el;
                                    adjustTextareaHeight(el);
                                  }}
                                  rows={1}
                                  wrap="soft"
                                  readOnly={activeNote.locked}
                                  value={block.content}
                                  onFocus={() => setFocusedBlockId(block.id)}
                                  onChange={(e) => {
                                    handleBlockTextChange(block, e.target.value);
                                    adjustTextareaHeight(e.currentTarget);
                                  }}
                                  onPaste={(e) => handleBlockPaste(e, block, index)}
                                  onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                  placeholder="مهمة..."
                                  className={`flex-1 min-w-0 max-w-full bg-transparent placeholder-zinc-600 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none ${
                                    block.checked ? 'line-through text-zinc-500' : 'text-zinc-100'
                                  }`}
                                />
                                {onSendTodoToTask && block.content.trim().length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onSendTodoToTask(block.content.trim(), activeNote.id)
                                    }
                                    aria-label="تحويل إلى مهمة أسبوعية"
                                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 px-2 py-0.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 hover:text-white text-[11px] font-medium shrink-0 transition-opacity cursor-pointer"
                                  >
                                    + للمهام
                                  </button>
                                )}
                              </div>
                            )}

                            {block.type === 'bullet' && (
                              <div className="flex items-start gap-2.5 min-w-0 max-w-full">
                                <span className="text-zinc-400 font-bold mt-0.5 select-none shrink-0">
                                  •
                                </span>
                                <textarea
                                  ref={(el) => {
                                    blockRefs.current[block.id] = el;
                                    adjustTextareaHeight(el);
                                  }}
                                  rows={1}
                                  wrap="soft"
                                  readOnly={activeNote.locked}
                                  value={block.content}
                                  onFocus={() => setFocusedBlockId(block.id)}
                                  onChange={(e) => {
                                    handleBlockTextChange(block, e.target.value);
                                    adjustTextareaHeight(e.currentTarget);
                                  }}
                                  onPaste={(e) => handleBlockPaste(e, block, index)}
                                  onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                  placeholder="عنصر قائمة..."
                                  className="flex-1 min-w-0 max-w-full bg-transparent text-zinc-100 placeholder-zinc-600 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none"
                                />
                              </div>
                            )}

                            {(block.type === 'numbered' || block.type === 'number') && (
                              <div className="flex items-start gap-2 min-w-0 max-w-full">
                                <span className="text-zinc-400 text-xs font-mono mt-1.5 select-none min-w-[1.25rem] tabular-nums shrink-0">
                                  {getNumberedOrder(index)}.
                                </span>
                                <textarea
                                  ref={(el) => {
                                    blockRefs.current[block.id] = el;
                                    adjustTextareaHeight(el);
                                  }}
                                  rows={1}
                                  wrap="soft"
                                  readOnly={activeNote.locked}
                                  value={block.content}
                                  onFocus={() => setFocusedBlockId(block.id)}
                                  onChange={(e) => {
                                    handleBlockTextChange(block, e.target.value);
                                    adjustTextareaHeight(e.currentTarget);
                                  }}
                                  onPaste={(e) => handleBlockPaste(e, block, index)}
                                  onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                  placeholder="عنصر مرقم..."
                                  className="flex-1 min-w-0 max-w-full bg-transparent text-zinc-100 placeholder-zinc-600 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none"
                                />
                              </div>
                            )}

                            {block.type === 'quote' && (
                              <div className="border-r border-white/25 pr-4 py-1 min-w-0 max-w-full">
                                <textarea
                                  ref={(el) => {
                                    blockRefs.current[block.id] = el;
                                    adjustTextareaHeight(el);
                                  }}
                                  rows={1}
                                  wrap="soft"
                                  readOnly={activeNote.locked}
                                  value={block.content}
                                  onFocus={() => setFocusedBlockId(block.id)}
                                  onChange={(e) => {
                                    handleBlockTextChange(block, e.target.value);
                                    adjustTextareaHeight(e.currentTarget);
                                  }}
                                  onPaste={(e) => handleBlockPaste(e, block, index)}
                                  onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                  placeholder="اقتباس..."
                                  className="w-full min-w-0 max-w-full bg-transparent italic text-zinc-300 placeholder-zinc-600 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none"
                                />
                              </div>
                            )}

                            {block.type === 'callout' && (
                              <div
                                className={`flex items-start gap-3 p-3.5 rounded-xl min-w-0 max-w-full ${
                                  block.calloutColor && block.calloutColor !== 'default'
                                    ? BLOCK_COLOR_CLASSES[block.calloutColor]
                                    : 'bg-white/[0.045] border border-white/[0.10]'
                                }`}
                              >
                                <button
                                  type="button"
                                  disabled={activeNote.locked}
                                  onClick={() => {
                                    const nextIcon =
                                      CALLOUT_ICONS[
                                        (CALLOUT_ICONS.indexOf(block.calloutIcon || '💡') + 1) %
                                          CALLOUT_ICONS.length
                                      ];
                                    handleUpdateBlock(block.id, { calloutIcon: nextIcon });
                                  }}
                                  aria-label="تغيير أيقونة التنبيه"
                                  className="text-lg leading-none mt-0.5 shrink-0 hover:scale-110 transition-transform cursor-pointer"
                                >
                                  {block.calloutIcon || '💡'}
                                </button>
                                <textarea
                                  ref={(el) => {
                                    blockRefs.current[block.id] = el;
                                    adjustTextareaHeight(el);
                                  }}
                                  rows={1}
                                  wrap="soft"
                                  readOnly={activeNote.locked}
                                  value={block.content}
                                  onFocus={() => setFocusedBlockId(block.id)}
                                  onChange={(e) => {
                                    handleBlockTextChange(block, e.target.value);
                                    adjustTextareaHeight(e.currentTarget);
                                  }}
                                  onPaste={(e) => handleBlockPaste(e, block, index)}
                                  onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                  placeholder="ملخص أو تنبيه..."
                                  className="flex-1 min-w-0 max-w-full bg-transparent font-medium text-zinc-100 placeholder-zinc-500 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none"
                                />
                              </div>
                            )}

                            {block.type === 'toggle' && (
                              <div className="py-0.5 min-w-0 max-w-full space-y-1">
                                <div className="flex items-start gap-2 min-w-0 max-w-full">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateBlock(
                                        block.id,
                                        { isOpen: block.isOpen === false },
                                        'none'
                                      )
                                    }
                                    className="p-0.5 mt-1 text-zinc-400 hover:text-white transition-colors shrink-0 cursor-pointer"
                                    aria-label={block.isOpen === false ? 'فتح القسم' : 'طي القسم'}
                                    aria-expanded={block.isOpen !== false}
                                  >
                                    {block.isOpen === false ? (
                                      <ChevronLeft className="w-4 h-4" />
                                    ) : (
                                      <ChevronDown className="w-4 h-4" />
                                    )}
                                  </button>
                                  <textarea
                                    ref={(el) => {
                                      blockRefs.current[block.id] = el;
                                      adjustTextareaHeight(el);
                                    }}
                                    rows={1}
                                    wrap="soft"
                                    readOnly={activeNote.locked}
                                    value={block.content}
                                    onFocus={() => setFocusedBlockId(block.id)}
                                    onChange={(e) => {
                                      handleBlockTextChange(block, e.target.value);
                                      adjustTextareaHeight(e.currentTarget);
                                    }}
                                    onPaste={(e) => handleBlockPaste(e, block, index)}
                                    onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                    placeholder="عنوان القسم القابل للطي..."
                                    className="flex-1 min-w-0 max-w-full bg-transparent font-semibold text-zinc-100 placeholder-zinc-600 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none"
                                  />
                                </div>
                                {block.isOpen !== false && (
                                  <div className="mr-6 pr-3 border-r border-white/[0.12]">
                                    <textarea
                                      ref={(el) => {
                                        toggleBodyRefs.current[block.id] = el;
                                        adjustTextareaHeight(el);
                                      }}
                                      rows={1}
                                      wrap="soft"
                                      readOnly={activeNote.locked}
                                      value={block.toggleBody || ''}
                                      onChange={(e) => {
                                        handleUpdateBlock(
                                          block.id,
                                          { toggleBody: e.target.value },
                                          'typing'
                                        );
                                        adjustTextareaHeight(e.currentTarget);
                                      }}
                                      placeholder="اكتب المحتوى الداخلي هنا..."
                                      className="w-full bg-transparent text-sm text-zinc-300 placeholder-zinc-600 whitespace-pre-wrap break-words resize-none overflow-hidden focus:outline-none"
                                    />
                                  </div>
                                )}
                              </div>
                            )}

                            {block.type === 'code' && (
                              <div
                                className="p-3 rounded-xl bg-black/45 border border-white/[0.10] font-mono min-w-0 max-w-full space-y-2"
                                dir="ltr"
                              >
                                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                                  <select
                                    value={block.codeLang || 'text'}
                                    disabled={activeNote.locked}
                                    onChange={(e) =>
                                      handleUpdateBlock(block.id, { codeLang: e.target.value })
                                    }
                                    aria-label="لغة البرمجة"
                                    className="bg-white/[0.06] border border-white/10 rounded-md px-2 py-0.5 text-[11px] text-zinc-300 focus:outline-none"
                                  >
                                    {CODE_LANGUAGES.map((lang) => (
                                      <option key={lang} value={lang}>
                                        {lang}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(block.content || '').catch(() => {});
                                      setCopiedCodeBlockId(block.id);
                                      window.setTimeout(() => setCopiedCodeBlockId(null), 1500);
                                    }}
                                    className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 cursor-pointer"
                                  >
                                    {copiedCodeBlockId === block.id ? (
                                      <Check className="w-3 h-3 text-emerald-400" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                    <span>{copiedCodeBlockId === block.id ? 'Copied' : 'Copy'}</span>
                                  </button>
                                </div>
                                <textarea
                                  ref={(el) => {
                                    blockRefs.current[block.id] = el;
                                    adjustTextareaHeight(el);
                                  }}
                                  rows={2}
                                  wrap="soft"
                                  readOnly={activeNote.locked}
                                  value={block.content}
                                  onFocus={() => setFocusedBlockId(block.id)}
                                  onChange={(e) => {
                                    handleBlockTextChange(block, e.target.value);
                                    adjustTextareaHeight(e.currentTarget);
                                  }}
                                  onPaste={(e) => handleBlockPaste(e, block, index)}
                                  onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                  placeholder="اكتب الكود هنا..."
                                  className="w-full min-w-0 max-w-full bg-transparent text-xs font-mono text-sky-200 placeholder-zinc-600 whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden focus:outline-none"
                                />
                              </div>
                            )}

                            {block.type === 'equation' && (
                              <div
                                className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.09] text-center space-y-1"
                                dir="ltr"
                              >
                                <textarea
                                  ref={(el) => {
                                    blockRefs.current[block.id] = el;
                                    adjustTextareaHeight(el);
                                  }}
                                  rows={1}
                                  readOnly={activeNote.locked}
                                  value={block.content}
                                  onFocus={() => setFocusedBlockId(block.id)}
                                  onChange={(e) => {
                                    handleUpdateBlock(block.id, { content: e.target.value }, 'typing');
                                    adjustTextareaHeight(e.currentTarget);
                                  }}
                                  onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                  placeholder="E = mc^2"
                                  className="w-full bg-transparent text-center font-serif italic text-base text-zinc-100 placeholder-zinc-600 resize-none overflow-hidden focus:outline-none"
                                />
                              </div>
                            )}

                            {block.type === 'bookmark' && (
                              <div className="rounded-xl border border-white/[0.10] bg-white/[0.025] p-3 flex items-center justify-between gap-3 flex-wrap">
                                <div className="flex-1 min-w-[180px] space-y-1">
                                  <input
                                    type="text"
                                    readOnly={activeNote.locked}
                                    value={block.bookmarkTitle || ''}
                                    onChange={(e) =>
                                      handleUpdateBlock(
                                        block.id,
                                        { bookmarkTitle: e.target.value },
                                        'typing'
                                      )
                                    }
                                    placeholder="عنوان الموقع أو المرجع..."
                                    className="w-full bg-transparent text-sm font-semibold text-white placeholder-zinc-500 focus:outline-none"
                                  />
                                  <input
                                    type="url"
                                    dir="ltr"
                                    readOnly={activeNote.locked}
                                    value={block.bookmarkUrl || block.content}
                                    onChange={(e) =>
                                      handleUpdateBlock(
                                        block.id,
                                        {
                                          bookmarkUrl: e.target.value,
                                          content: e.target.value,
                                        },
                                        'typing'
                                      )
                                    }
                                    placeholder="https://..."
                                    className="w-full bg-transparent text-xs font-mono text-sky-300 placeholder-zinc-600 focus:outline-none"
                                  />
                                </div>
                                {/^https?:\/\//i.test(block.bookmarkUrl || block.content) && (
                                  <a
                                    href={block.bookmarkUrl || block.content}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-zinc-100 text-xs font-medium shrink-0 transition-colors"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>فتح</span>
                                  </a>
                                )}
                              </div>
                            )}

                            {block.type === 'toc' && (
                              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-1.5">
                                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                                  <ListTree className="w-3.5 h-3.5 text-zinc-400" />
                                  <span>جدول المحتويات</span>
                                </div>
                                {headingBlocks.length > 0 ? (
                                  <div className="space-y-0.5 pt-0.5">
                                    {headingBlocks.map((hb) => (
                                      <button
                                        key={hb.id}
                                        type="button"
                                        onClick={() => {
                                          const el = blockRefs.current[hb.id];
                                          if (el) {
                                            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                            el.focus();
                                          }
                                        }}
                                        style={{
                                          paddingInlineStart:
                                            hb.type === 'h1'
                                              ? '0px'
                                              : hb.type === 'h2'
                                              ? '14px'
                                              : '28px',
                                        }}
                                        className="block w-full text-right text-xs text-zinc-300 hover:text-white hover:underline py-0.5 truncate cursor-pointer"
                                      >
                                        {hb.content}
                                      </button>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="text-xs text-zinc-500">
                                    أضف عناوين (H1 / H2 / H3) ليظهر الفهرس تلقائياً
                                  </div>
                                )}
                              </div>
                            )}

                            {block.type === 'page_link' && (() => {
                              const linkedNote = block.linkedPageId
                                ? notes.find((n) => n.id === block.linkedPageId)
                                : undefined;
                              const displayTitle =
                                linkedNote?.title?.trim() ||
                                block.content?.trim() ||
                                'صفحة فرعية بدون عنوان';
                              const nestedCount = linkedNote
                                ? countNestedSubpages(notes, linkedNote.id)
                                : 0;
                              const previewText =
                                linkedNote?.blocks
                                  .find((b) => b.type !== 'page_link' && b.content.trim().length > 0)
                                  ?.content?.trim() || '';

                              return (
                                <div
                                  data-testid="note-subpage-card"
                                  className="group/subpage w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/[0.025] hover:bg-white/[0.065] border border-white/[0.06] hover:border-white/[0.12] transition-colors"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (linkedNote) {
                                        navigateToNote(linkedNote.id);
                                      } else {
                                        handleJumpToWikiNote(displayTitle);
                                      }
                                    }}
                                    className="flex-1 min-w-0 flex items-center gap-2.5 text-right cursor-pointer"
                                  >
                                    <span className="w-6 h-6 rounded-md bg-white/[0.06] flex items-center justify-center text-sm shrink-0">
                                      {linkedNote?.icon || (
                                        <FileText className="w-3.5 h-3.5 text-zinc-400" />
                                      )}
                                    </span>
                                    <div className="min-w-0 flex-1 flex items-baseline gap-2">
                                      <span className="text-sm font-semibold text-zinc-100 group-hover/subpage:text-white underline decoration-white/25 underline-offset-4 truncate">
                                        {displayTitle}
                                      </span>
                                      {nestedCount > 0 && (
                                        <span className="text-[11px] text-zinc-500 font-mono tabular-nums shrink-0">
                                          · {nestedCount} فرعية
                                        </span>
                                      )}
                                      {previewText && (
                                        <span className="hidden md:inline text-xs text-zinc-500 truncate">
                                          — {previewText}
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {linkedNote && !activeNote.locked && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleCreateSubpageBlock({
                                            parentId: linkedNote.id,
                                            openAfterCreate: true,
                                          });
                                        }}
                                        aria-label={`إنشاء صفحة فرعية داخل ${displayTitle}`}
                                        className="opacity-0 group-hover/subpage:opacity-100 focus:opacity-100 p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.1] transition-opacity cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    <ChevronLeft className="w-3.5 h-3.5 text-zinc-500 group-hover/subpage:text-zinc-200 transition-colors" />
                                  </div>
                                </div>
                              );
                            })()}

                            {block.type === 'database' && block.databaseData && (
                              <NotionDatabaseBlock
                                data={block.databaseData}
                                locked={activeNote.locked}
                                onChange={(nextDb) =>
                                  handleUpdateBlock(block.id, { databaseData: nextDb }, 'immediate')
                                }
                              />
                            )}

                            {block.type === 'divider' && (
                              <div className="py-3 flex items-center gap-2 group/div">
                                <hr className="border-white/[0.12] flex-1" />
                                {!activeNote.locked && (
                                  <button
                                    type="button"
                                    onClick={() => handleAddBlock('p', block.id)}
                                    className="opacity-0 group-hover/div:opacity-100 focus:opacity-100 text-[11px] text-zinc-400 hover:text-white px-2 py-0.5 rounded-md hover:bg-white/[0.06] transition-opacity cursor-pointer"
                                  >
                                    + سطر جديد
                                  </button>
                                )}
                              </div>
                            )}

                            {block.type === 'image' && (
                              <div className="space-y-2.5 bg-white/[0.025] p-3 rounded-xl border border-white/[0.08]">
                                {!activeNote.locked && (
                                  <div className="flex items-center gap-2">
                                    <input
                                      ref={(el) => {
                                        blockRefs.current[block.id] = el;
                                      }}
                                      type="text"
                                      value={block.imageUrl || block.content}
                                      onChange={(e) =>
                                        handleUpdateBlock(block.id, {
                                          content: e.target.value,
                                          imageUrl: e.target.value,
                                        })
                                      }
                                      onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                                      placeholder="أدخل رابط الصورة أو اختر من جهازك..."
                                      className="flex-1 bg-black/30 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-white/30"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handlePickImageBlock(block.id)}
                                      className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-zinc-100 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors"
                                    >
                                      من الجهاز
                                    </button>
                                  </div>
                                )}
                                {(block.imageUrl || block.content) && (
                                  <img
                                    src={block.imageUrl || block.content}
                                    alt="صورة مرفقة بالملاحظة"
                                    referrerPolicy="no-referrer"
                                    className="max-h-96 rounded-lg object-contain border border-white/10"
                                  />
                                )}
                              </div>
                            )}

                            {block.type === 'table' && block.tableData && (
                              <NotionSimpleTableBlock
                                blockId={block.id}
                                tableData={block.tableData}
                                locked={activeNote.locked}
                                cellRefs={tableCellRefs}
                                onFocusBlock={() => setFocusedBlockId(block.id)}
                                onUpdateTable={(nextTable, mode) =>
                                  handleUpdateBlock(
                                    block.id,
                                    { tableData: nextTable },
                                    mode || 'immediate'
                                  )
                                }
                                onScheduleCellFocus={(row, col) => {
                                  pendingFocusRef.current = {
                                    blockId: block.id,
                                    tableCellKey: `${block.id}:${row}:${col}`,
                                  };
                                }}
                                onExitTableDown={(cleanedTableData) => {
                                  if (activeNote.locked) return;
                                  const nextBlock = activeNote.blocks[index + 1];
                                  const nextFocusable =
                                    nextBlock &&
                                    nextBlock.type !== 'divider' &&
                                    nextBlock.type !== 'image' &&
                                    nextBlock.type !== 'toc' &&
                                    nextBlock.type !== 'page_link' &&
                                    nextBlock.type !== 'table' &&
                                    nextBlock.type !== 'database'
                                      ? nextBlock
                                      : null;

                                  if (nextFocusable) {
                                    if (cleanedTableData) {
                                      handleUpdateBlock(
                                        block.id,
                                        { tableData: cleanedTableData },
                                        'immediate'
                                      );
                                      pendingFocusRef.current = {
                                        blockId: nextFocusable.id,
                                        cursorPos: 0,
                                      };
                                    } else {
                                      const nextEl = blockRefs.current[nextFocusable.id];
                                      if (nextEl) {
                                        nextEl.focus();
                                        try {
                                          nextEl.setSelectionRange(0, 0);
                                        } catch {
                                          // ignore
                                        }
                                      }
                                    }
                                    return;
                                  }

                                  const newParagraph: NoteBlock = {
                                    id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                    type: 'p',
                                    content: '',
                                  };
                                  updateActiveNote((n) => {
                                    const mapped = cleanedTableData
                                      ? n.blocks.map((b) =>
                                          b.id === block.id
                                            ? { ...b, tableData: cleanedTableData }
                                            : b
                                        )
                                      : [...n.blocks];
                                    const curIdx = mapped.findIndex((b) => b.id === block.id);
                                    if (curIdx === -1) {
                                      mapped.push(newParagraph);
                                    } else {
                                      mapped.splice(curIdx + 1, 0, newParagraph);
                                    }
                                    return { ...n, blocks: mapped };
                                  }, 'immediate');
                                  pendingFocusRef.current = {
                                    blockId: newParagraph.id,
                                    cursorPos: 0,
                                  };
                                }}
                                onExitTableUp={() => {
                                  for (let prevIdx = index - 1; prevIdx >= 0; prevIdx--) {
                                    const prev = activeNote.blocks[prevIdx];
                                    const prevEl = blockRefs.current[prev.id];
                                    if (prevEl) {
                                      prevEl.focus();
                                      try {
                                        const end = prevEl.value.length;
                                        prevEl.setSelectionRange(end, end);
                                      } catch {
                                        // ignore
                                      }
                                      return;
                                    }
                                  }
                                  titleInputRef.current?.focus();
                                }}
                              />
                            )}

                            {/* Floating Slash Command Menu (/) — Never shifts page content */}
                            {slashMenuState && slashMenuState.blockId === block.id && (
                              <div
                                data-notes-inline-popover="true"
                                data-testid="notes-slash-menu"
                                className="absolute right-0 top-full mt-1 w-80 rounded-xl bg-zinc-950/95 backdrop-blur-2xl border border-white/[0.14] shadow-2xl p-1.5 z-50"
                              >
                                <div className="flex items-center justify-between px-2.5 py-1 text-[10.5px] text-zinc-500 border-b border-white/[0.08] mb-1">
                                  <span>إدراج كتلة نوشن</span>
                                  <span className="font-mono">↑↓ · Enter</span>
                                </div>
                                {filteredSlashCommands.length > 0 ? (
                                  <div className="max-h-64 overflow-y-auto space-y-0.5">
                                    {filteredSlashCommands.map((cmd, cmdIdx) => {
                                      const Icon = cmd.icon;
                                      const active = cmdIdx === slashMenuState.selectedIndex;
                                      return (
                                        <button
                                          key={cmd.type}
                                          type="button"
                                          onClick={() => applySlashCommand(block.id, cmd.type)}
                                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-right transition-colors cursor-pointer ${
                                            active
                                              ? 'bg-white/[0.12] text-white'
                                              : 'text-zinc-300 hover:bg-white/[0.06]'
                                          }`}
                                        >
                                          <div className="flex items-center gap-2.5 min-w-0">
                                            <span className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/[0.08] flex items-center justify-center shrink-0">
                                              <Icon className="w-3.5 h-3.5 text-zinc-200" />
                                            </span>
                                            <div className="min-w-0">
                                              <div className="text-xs font-semibold text-zinc-100 truncate">
                                                {cmd.label}
                                              </div>
                                              <div className="text-[10.5px] text-zinc-500 truncate">
                                                {cmd.desc}
                                              </div>
                                            </div>
                                          </div>
                                          <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                                            {cmd.shortcut}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <div className="text-center py-4 text-xs text-zinc-500">
                                    لا يوجد أمر مطابق
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Floating [[ Wiki-Link Autocomplete Menu */}
                            {wikiMenuState && wikiMenuState.blockId === block.id && (
                              <div
                                data-notes-inline-popover="true"
                                className="absolute right-0 top-full mt-1 w-64 rounded-xl bg-zinc-950/95 backdrop-blur-2xl border border-white/[0.14] shadow-2xl p-1.5 z-50"
                              >
                                <div className="px-2 py-1 text-[10.5px] text-zinc-500 border-b border-white/[0.08] mb-1 flex items-center gap-1.5">
                                  <Link2 className="w-3 h-3 text-sky-400" />
                                  <span>ربط بصفحة أخرى</span>
                                </div>
                                {wikiSuggestions.length > 0 ? (
                                  <div className="max-h-40 overflow-y-auto space-y-0.5">
                                    {wikiSuggestions.slice(0, 6).map((targetNote, sIdx) => (
                                      <button
                                        key={targetNote.id}
                                        type="button"
                                        onClick={() => applyWikiSuggestion(block, targetNote)}
                                        className={`w-full text-right px-2.5 py-1.5 rounded-lg text-xs font-medium truncate cursor-pointer transition-colors ${
                                          sIdx === wikiMenuState.selectedIndex
                                            ? 'bg-white/[0.12] text-white'
                                            : 'text-zinc-200 hover:bg-white/[0.06]'
                                        }`}
                                      >
                                        {targetNote.icon ? `${targetNote.icon} ` : ''}
                                        {targetNote.title}
                                      </button>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="px-2 py-2 text-[11px] text-zinc-500">
                                    أكمل الاسم وأغلق بـ ]] للربط
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Quiet Notion-style Bottom Quick-Insert Trigger */}
                  {!activeNote.locked && (
                    <div className="pt-3 pr-10 relative" data-quick-insert-menu="true">
                      <button
                        type="button"
                        data-testid="notes-quick-insert-btn"
                        onClick={() =>
                          setQuickInsertTarget((cur) => (cur === '__bottom__' ? null : '__bottom__'))
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إدراج كتلة أو اكتب /</span>
                      </button>

                      {quickInsertTarget === '__bottom__' && (
                        <div className="mt-1.5 w-72 max-h-72 overflow-y-auto rounded-xl bg-zinc-950/95 backdrop-blur-2xl border border-white/[0.14] shadow-2xl p-1.5 z-40 text-xs space-y-0.5">
                          <div className="px-2 py-1 text-[10.5px] text-zinc-500 font-semibold">
                            إدراج كتلة جديدة
                          </div>
                          {SLASH_COMMANDS.map((cmd) => {
                            const Icon = cmd.icon;
                            return (
                              <button
                                key={cmd.type}
                                type="button"
                                data-testid={`quick-insert-${cmd.type}`}
                                onClick={() => {
                                  handleAddBlock(cmd.type);
                                  setQuickInsertTarget(null);
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-200 text-right transition-colors cursor-pointer"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <Icon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                  <span className="font-medium text-zinc-100 truncate">
                                    {cmd.label}
                                  </span>
                                </span>
                                <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                                  /{cmd.shortcut.split('/')[0].trim()}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Any child subpages linked via parentId that aren't already embedded as page_link blocks */}
                  {(() => {
                    const unlinkedChildren = getUnlinkedDirectSubpages(notes, activeNote);
                    if (unlinkedChildren.length === 0) return null;
                    return (
                      <div className="mt-8 pt-4 border-t border-white/[0.08] space-y-2 pr-8">
                        <div className="text-xs font-medium text-zinc-500">
                          صفحات فرعية · {unlinkedChildren.length}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                          {unlinkedChildren.map((child) => (
                            <button
                              key={child.id}
                              type="button"
                              onClick={() => navigateToNote(child.id)}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] text-right transition-colors cursor-pointer"
                            >
                              <span className="flex items-center gap-2 min-w-0 text-xs font-medium text-zinc-100">
                                <span className="shrink-0">{child.icon || '📄'}</span>
                                <span className="truncate">
                                  {child.title.trim() || 'صفحة فرعية بدون عنوان'}
                                </span>
                              </span>
                              <ChevronLeft className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Generous Notion Bottom Click-to-Type Area */}
                  <div
                    onClick={handleBottomCanvasClick}
                    className={`flex-1 min-h-[22vh] ${activeNote.locked ? '' : 'cursor-text'}`}
                  />

                  {/* Quiet Unboxed Editorial Footer */}
                  <div className="pt-3 pr-8 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-zinc-500">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-mono tabular-nums">
                        {wordCount} كلمة · {noteStats.readingMinutes || 1} د قراءة
                      </span>
                      {noteStats.taskTotal > 0 && (
                        <span className="font-mono tabular-nums text-emerald-400/90">
                          · {noteStats.taskDone}/{noteStats.taskTotal} مهام
                        </span>
                      )}
                      {activeOutgoingLinks.map((linkTitle) => (
                        <button
                          key={`out-${linkTitle}`}
                          type="button"
                          onClick={() => handleJumpToWikiNote(linkTitle)}
                          className="inline-flex items-center gap-1 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                        >
                          <Link2 className="w-3 h-3 opacity-70" />
                          <span>{linkTitle}</span>
                        </button>
                      ))}
                      {activeBacklinks.map((srcNote) => (
                        <button
                          key={`in-${srcNote.id}`}
                          type="button"
                          onClick={() => navigateToNote(srcNote.id)}
                          aria-label={`فتح الصفحة المرتبطة ${srcNote.title || 'بدون عنوان'}`}
                          className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
                        >
                          ← {srcNote.title || 'بدون عنوان'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.10] flex items-center justify-center text-zinc-300">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-zinc-200">مساحة ملاحظاتك جاهزة</p>
                  <p className="text-xs text-zinc-500">أنشئ صفحتك الأولى أو استورد صفحاتك من نوشن</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  <button
                    type="button"
                    onClick={() => handleCreateNote(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>صفحة جديدة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportSyncModal({ open: true, tab: 'import' })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border border-white/[0.10] text-xs font-medium transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>استيراد من نوشن</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Integrated Harmonized Tasks Side Feature */}
          {tasksPanelOpen && onChangeTasks && (
            <aside
              data-testid="notes-integrated-tasks-panel"
              aria-label="المهام الجانبية داخل الملاحظات"
              className="w-full lg:w-[340px] xl:w-[375px] shrink-0 border-r border-white/[0.08] bg-black/25 backdrop-blur-xl flex flex-col overflow-hidden"
            >
              <Suspense fallback={null}>
                <TasksWindow
                  tasks={tasks}
                  annualGoals={annualGoals}
                  onChangeTasks={onChangeTasks}
                  onChangeGoals={onChangeGoals || (() => {})}
                  isMaximized={true}
                  embeddedInNotes={true}
                  compactPanel={true}
                  externalFocusTrigger={externalTasksOpenTrigger}
                  habitsDoneToday={habitsDoneToday}
                  habitsTotal={habitsTotal}
                  bestStreak={bestStreak}
                  todayEventsCount={todayEventsCount}
                  netBalance={netBalance}
                  onOpenPlanner={onOpenPlanner}
                  onOpenFocusMode={onOpenFocusMode}
                />
              </Suspense>
            </aside>
          )}
        </div>
      )}

      {/* Notion Import & Two-Way Sync Modal */}
      {importSyncModal.open && (
        <Suspense fallback={null}>
          <NotionImportSyncModal
            isOpen={importSyncModal.open}
            initialTab={importSyncModal.tab}
            notes={notes}
            onClose={() => setImportSyncModal((prev) => ({ ...prev, open: false }))}
            onApplyNotes={(nextNotes, focusId) => {
              emitNotesChange(nextNotes);
              if (focusId) {
                navigateToNote(focusId, { noteList: nextNotes });
              }
            }}
          />
        </Suspense>
      )}
    </div>
  );
});

NotesWindow.displayName = 'NotesWindow';

