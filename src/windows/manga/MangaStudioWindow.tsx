import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Compass,
  Download,
  FileText,
  GitBranch,
  ImagePlus,
  Layers,
  MapPin,
  PenTool,
  Pin,
  Plus,
  Sparkles,
  Square,
  StickyNote,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type {
  MangaBubbleKind,
  MangaChapter,
  MangaCharacter,
  MangaDialogueLine,
  MangaPage,
  MangaPanel,
  MangaProject,
  StoryNoteEntry,
  StoryTimelineEvent,
  StoryWorldEntry,
} from '../../types/nexus.ts';
import {
  countStoryWords,
  createMangaChapter,
  createMangaDialogueLine,
  createMangaPage,
  createMangaPanel,
  createMangaProject,
  exportMangaChapterToMarkdown,
  reorderArrayItem,
} from '../../utils/nexusLogic.ts';
import { uploadMangaPageImage } from '../../utils/nativeBridge.ts';
import { WindowExitButton } from '../../shared/WindowExitButton.tsx';

interface MangaStudioWindowProps {
  projects: MangaProject[];
  activeProjectId?: string;
  onChangeProjects: (projects: MangaProject[]) => void;
  onSelectProjectId?: (projectId: string) => void;
  onBackHome?: () => void;
  onShowToast?: (message: string) => void;
}

type StoryWorkspaceTab = 'prose' | 'characters' | 'manga' | 'world' | 'timeline';

const STORY_GENRES = [
  'خيال',
  'دراما',
  'غموض',
  'مغامرة',
  'تاريخي',
  'خيال علمي',
  'تشويق',
  'رومانسي',
  'أكشن',
];

const STORY_STATUSES: { value: NonNullable<MangaProject['status']>; label: string }[] = [
  { value: 'planning', label: 'تخطيط' },
  { value: 'writing', label: 'قيد الكتابة' },
  { value: 'editing', label: 'مراجعة وتحرير' },
  { value: 'completed', label: 'مكتملة' },
];

const STORY_ACCENTS = ['#6366f1', '#f59e0b', '#10b981', '#ec4899', '#06b6d4', '#ef4444'];

const CHAPTER_STATUSES: { value: MangaChapter['status']; label: string }[] = [
  { value: 'draft', label: 'مسودة' },
  { value: 'sketch', label: 'مراجعة' },
  { value: 'ink', label: 'تحرير نهائي' },
  { value: 'done', label: 'مكتمل' },
];

const BUBBLE_KINDS: { value: MangaBubbleKind; label: string }[] = [
  { value: 'speech', label: 'حوار' },
  { value: 'thought', label: 'تفكير' },
  { value: 'shout', label: 'صراخ' },
  { value: 'narration', label: 'سرد' },
  { value: 'sfx', label: 'مؤثر صوتي' },
];

const WORLD_CATEGORIES: { value: StoryWorldEntry['category']; label: string }[] = [
  { value: 'location', label: 'مكان / مدينة' },
  { value: 'faction', label: 'فصيل / منظمة' },
  { value: 'power', label: 'قوة / نظام' },
  { value: 'item', label: 'أداة / أثر' },
  { value: 'lore', label: 'تاريخ / أسطورة' },
];

const TIMELINE_STAGES: { value: StoryTimelineEvent['phase']; label: string }[] = [
  { value: 'setup', label: 'بداية وتمهيد' },
  { value: 'rising', label: 'تصاعد الأحداث' },
  { value: 'climax', label: 'الذروة' },
  { value: 'resolution', label: 'النهاية' },
];

export const MangaStudioWindow: React.FC<MangaStudioWindowProps> = ({
  projects,
  activeProjectId,
  onChangeProjects,
  onSelectProjectId,
  onBackHome,
  onShowToast,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    activeProjectId || projects[0]?.id || ''
  );
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
  const [selectedPageId, setSelectedPageId] = useState<string>('');
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<StoryWorkspaceTab>('prose');

  // Prose editor controls
  const [proseFontSize, setProseFontSize] = useState<'sm' | 'md' | 'lg'>('md');

  // Manga reader modal inside Manga tab
  const [mangaViewMode, setMangaViewMode] = useState<'editor' | 'reader'>('editor');
  const [readerLayout, setReaderLayout] = useState<'single' | 'spread'>('single');
  const [showReaderScript, setShowReaderScript] = useState<boolean>(true);
  const [readerIndex, setReaderIndex] = useState<number>(0);

  // Forms & filters
  const [newStoryTitle, setNewStoryTitle] = useState('');
  const [newStoryGenre, setNewStoryGenre] = useState('خيال');
  const [confirmDeleteStoryId, setConfirmDeleteStoryId] = useState<string | null>(null);
  const [newCharName, setNewCharName] = useState('');
  const [newCharRole, setNewCharRole] = useState('');
  const [worldFilter, setWorldFilter] = useState<'all' | StoryWorldEntry['category']>('all');
  const [newWorldTitle, setNewWorldTitle] = useState('');
  const [newWorldCategory, setNewWorldCategory] = useState<StoryWorldEntry['category']>('location');
  const [newTimelineTitle, setNewTimelineTitle] = useState('');
  const [newTimelineStage, setNewTimelineStage] =
    useState<StoryTimelineEvent['phase']>('rising');
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteBody, setNewNoteBody] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [draggingPageIdx, setDraggingPageIdx] = useState<number | null>(null);

  const batchUploadRef = useRef<HTMLInputElement | null>(null);
  const singlePageUploadRef = useRef<HTMLInputElement | null>(null);
  const coverUploadRef = useRef<HTMLInputElement | null>(null);
  const charAvatarUploadRef = useRef<HTMLInputElement | null>(null);

  const currentProject = useMemo(() => {
    if (!projects.length) return null;
    return (
      projects.find((p) => p.id === selectedProjectId) ||
      projects.find((p) => p.id === activeProjectId) ||
      projects[0]
    );
  }, [projects, selectedProjectId, activeProjectId]);

  const currentChapter = useMemo(() => {
    if (!currentProject || !currentProject.chapters.length) return null;
    return (
      currentProject.chapters.find((c) => c.id === selectedChapterId) ||
      currentProject.chapters[0]
    );
  }, [currentProject, selectedChapterId]);

  const currentPageIndex = useMemo(() => {
    if (!currentChapter || !currentChapter.pages.length) return -1;
    const idx = currentChapter.pages.findIndex((p) => p.id === selectedPageId);
    return idx >= 0 ? idx : 0;
  }, [currentChapter, selectedPageId]);

  const currentPage =
    currentChapter && currentPageIndex >= 0 ? currentChapter.pages[currentPageIndex] : null;

  const currentCharacter = useMemo(() => {
    if (!currentProject || !currentProject.characters.length) return null;
    return (
      currentProject.characters.find((c) => c.id === selectedCharacterId) ||
      currentProject.characters[0]
    );
  }, [currentProject, selectedCharacterId]);

  const storyStats = useMemo(() => {
    if (!currentProject) return { totalWords: 0, totalMangaPages: 0 };
    let totalWords = 0;
    let totalMangaPages = 0;
    for (const ch of currentProject.chapters) {
      totalWords += countStoryWords(ch.storyText);
      totalMangaPages += ch.pages.filter((p) => Boolean(p.imageUrl)).length;
    }
    return { totalWords, totalMangaPages };
  }, [currentProject]);

  const updateCurrentProject = (updater: (proj: MangaProject) => MangaProject) => {
    if (!currentProject) return;
    const now = new Date().toISOString();
    const next = projects.map((p) =>
      p.id === currentProject.id ? { ...updater(p), updatedAt: now } : p
    );
    onChangeProjects(next);
  };

  const updateCurrentChapter = (updater: (ch: MangaChapter) => MangaChapter) => {
    if (!currentChapter) return;
    const now = new Date().toISOString();
    updateCurrentProject((proj) => ({
      ...proj,
      chapters: proj.chapters.map((ch) =>
        ch.id === currentChapter.id ? { ...updater(ch), updatedAt: now } : ch
      ),
    }));
  };

  const updateCurrentPage = (updater: (pg: MangaPage) => MangaPage) => {
    if (!currentPage) return;
    updateCurrentChapter((ch) => ({
      ...ch,
      pages: ch.pages.map((pg) => (pg.id === currentPage.id ? updater(pg) : pg)),
    }));
  };

  const handleSelectStory = (proj: MangaProject) => {
    setSelectedProjectId(proj.id);
    setSelectedChapterId(proj.chapters[0]?.id || '');
    setSelectedPageId(proj.chapters[0]?.pages[0]?.id || '');
    setSelectedCharacterId(proj.characters[0]?.id || '');
    setConfirmDeleteStoryId(null);
    onSelectProjectId?.(proj.id);
  };

  const handleCreateStory = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const title = newStoryTitle.trim() || `قصة جديدة ${projects.length + 1}`;
    const accent = STORY_ACCENTS[projects.length % STORY_ACCENTS.length];
    const created = createMangaProject(title, {
      genre: newStoryGenre,
      status: 'writing',
      accentColor: accent,
    });
    onChangeProjects([created, ...projects]);
    setSelectedProjectId(created.id);
    setSelectedChapterId(created.chapters[0].id);
    setSelectedPageId(created.chapters[0].pages[0].id);
    setSelectedCharacterId('');
    setActiveTab('prose');
    onSelectProjectId?.(created.id);
    setNewStoryTitle('');
    onShowToast?.(`تم إنشاء القصة «${title}»`);
  };

  const handleDeleteStory = (projId: string) => {
    const next = projects.filter((p) => p.id !== projId);
    onChangeProjects(next);
    setConfirmDeleteStoryId(null);
    if (next[0]) {
      handleSelectStory(next[0]);
    } else {
      setSelectedProjectId('');
      setSelectedChapterId('');
      setSelectedPageId('');
      setSelectedCharacterId('');
    }
    onShowToast?.('تم حذف القصة');
  };

  const handleUploadStoryCover = async (files: FileList | null) => {
    if (!files || !files[0] || !currentProject) return;
    setIsUploading(true);
    try {
      const res = await uploadMangaPageImage(currentProject.id, files[0]);
      if (res.success && res.imageUrl) {
        updateCurrentProject((p) => ({ ...p, coverUrl: res.imageUrl }));
        onShowToast?.('تم تحديث غلاف القصة');
      }
    } finally {
      setIsUploading(false);
      if (coverUploadRef.current) coverUploadRef.current.value = '';
    }
  };

  const handleAddChapter = () => {
    if (!currentProject) return;
    const nextNum =
      currentProject.chapters.reduce((max, c) => Math.max(max, c.number), 0) + 1;
    const ch = createMangaChapter(nextNum, `الفصل ${nextNum}`);
    updateCurrentProject((proj) => ({
      ...proj,
      chapters: [...proj.chapters, ch],
    }));
    setSelectedChapterId(ch.id);
    setSelectedPageId(ch.pages[0].id);
  };

  const handleDeleteChapter = (chapterId: string) => {
    if (!currentProject || currentProject.chapters.length <= 1) return;
    const remaining = currentProject.chapters.filter((c) => c.id !== chapterId);
    updateCurrentProject((proj) => ({ ...proj, chapters: remaining }));
    if (currentChapter?.id === chapterId && remaining[0]) {
      setSelectedChapterId(remaining[0].id);
      setSelectedPageId(remaining[0].pages[0]?.id || '');
    }
  };

  // Characters
  const handleAddCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCharName.trim();
    if (!name || !currentProject) return;
    const char: MangaCharacter = {
      id: `mchar-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name,
      role: newCharRole.trim() || 'شخصية رئيسية',
      age: '',
      archetype: 'supporting',
      appearance: '',
      traits: '',
      backstory: '',
      relationships: '',
      notes: '',
    };
    updateCurrentProject((proj) => ({
      ...proj,
      characters: [...proj.characters, char],
    }));
    setSelectedCharacterId(char.id);
    setNewCharName('');
    setNewCharRole('');
    onShowToast?.(`تمت إضافة الشخصية «${name}»`);
  };

  const handleUpdateCharacter = (charId: string, patch: Partial<MangaCharacter>) => {
    updateCurrentProject((proj) => ({
      ...proj,
      characters: proj.characters.map((c) => (c.id === charId ? { ...c, ...patch } : c)),
    }));
  };

  const handleDeleteCharacter = (charId: string) => {
    if (!currentProject) return;
    const next = currentProject.characters.filter((c) => c.id !== charId);
    updateCurrentProject((proj) => ({ ...proj, characters: next }));
    if (selectedCharacterId === charId) {
      setSelectedCharacterId(next[0]?.id || '');
    }
  };

  const handleUploadCharacterAvatar = async (files: FileList | null) => {
    if (!files || !files[0] || !currentProject || !currentCharacter) return;
    setIsUploading(true);
    try {
      const res = await uploadMangaPageImage(currentProject.id, files[0]);
      if (res.success && res.imageUrl) {
        handleUpdateCharacter(currentCharacter.id, { avatarUrl: res.imageUrl });
        onShowToast?.('تم حفظ صورة الشخصية');
      }
    } finally {
      setIsUploading(false);
      if (charAvatarUploadRef.current) charAvatarUploadRef.current.value = '';
    }
  };

  // Manga Pages per chapter
  const handleAddBlankPage = () => {
    if (!currentChapter) return;
    const pg = createMangaPage({ pageNumber: currentChapter.pages.length + 1 });
    updateCurrentChapter((ch) => ({ ...ch, pages: [...ch.pages, pg] }));
    setSelectedPageId(pg.id);
  };

  const handleBatchUploadPages = async (files: FileList | null) => {
    if (!files || files.length === 0 || !currentProject || !currentChapter) return;
    setIsUploading(true);
    try {
      const sortedFiles = Array.from(files).sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true })
      );
      const uploadedPages: MangaPage[] = [];
      for (let i = 0; i < sortedFiles.length; i++) {
        const file = sortedFiles[i];
        const res = await uploadMangaPageImage(currentProject.id, file);
        if (res.success && res.imageUrl) {
          const baseTitle = file.name.replace(/\.[^.]+$/, '');
          uploadedPages.push(
            createMangaPage({
              pageNumber: currentChapter.pages.length + uploadedPages.length + 1,
              title:
                baseTitle || `صفحة ${currentChapter.pages.length + uploadedPages.length + 1}`,
              imageUrl: res.imageUrl,
              originalPath: res.originalPath,
            })
          );
        }
      }
      if (uploadedPages.length > 0) {
        updateCurrentChapter((ch) => ({
          ...ch,
          pages: [...ch.pages, ...uploadedPages],
        }));
        setSelectedPageId(uploadedPages[0].id);
        onShowToast?.(`تمت إضافة ${uploadedPages.length} صفحة مانجا للفصل ${currentChapter.number}`);
      }
    } finally {
      setIsUploading(false);
      if (batchUploadRef.current) batchUploadRef.current.value = '';
    }
  };

  const handleReplaceCurrentPageImage = async (files: FileList | null) => {
    if (!files || !files[0] || !currentProject || !currentPage) return;
    setIsUploading(true);
    try {
      const res = await uploadMangaPageImage(currentProject.id, files[0]);
      if (res.success && res.imageUrl) {
        updateCurrentPage((pg) => ({
          ...pg,
          imageUrl: res.imageUrl,
          originalPath: res.originalPath,
        }));
        onShowToast?.('تم حفظ رسمة الصفحة');
      }
    } finally {
      setIsUploading(false);
      if (singlePageUploadRef.current) singlePageUploadRef.current.value = '';
    }
  };

  const handleReorderPages = (fromIdx: number, toIdx: number) => {
    if (!currentChapter) return;
    if (toIdx < 0 || toIdx >= currentChapter.pages.length || fromIdx === toIdx) return;
    updateCurrentChapter((ch) => ({
      ...ch,
      pages: reorderArrayItem(ch.pages, fromIdx, toIdx),
    }));
  };

  const handleDeletePage = (pageId: string) => {
    if (!currentChapter || currentChapter.pages.length <= 1) return;
    const nextPages = currentChapter.pages.filter((p) => p.id !== pageId);
    updateCurrentChapter((ch) => ({ ...ch, pages: nextPages }));
    if (currentPage?.id === pageId && nextPages[0]) {
      setSelectedPageId(nextPages[0].id);
    }
  };

  const handleAddPanel = () => {
    if (!currentPage) return;
    const panel = createMangaPanel(currentPage.panels.length + 1);
    updateCurrentPage((pg) => ({ ...pg, panels: [...pg.panels, panel] }));
  };

  const handleUpdatePanel = (panelId: string, updater: (p: MangaPanel) => MangaPanel) => {
    updateCurrentPage((pg) => ({
      ...pg,
      panels: pg.panels.map((p) => (p.id === panelId ? updater(p) : p)),
    }));
  };

  const handleMovePanel = (idx: number, delta: number) => {
    if (!currentPage) return;
    const target = idx + delta;
    if (target < 0 || target >= currentPage.panels.length) return;
    updateCurrentPage((pg) => ({
      ...pg,
      panels: reorderArrayItem(pg.panels, idx, target),
    }));
  };

  const handleDeletePanel = (panelId: string) => {
    updateCurrentPage((pg) => ({
      ...pg,
      panels: pg.panels.filter((p) => p.id !== panelId),
    }));
  };

  const handleAddDialogue = (panelId: string) => {
    const defaultChar = currentProject?.characters[0]?.name || '';
    const line = createMangaDialogueLine(defaultChar, '', 'speech');
    handleUpdatePanel(panelId, (p) => ({ ...p, dialogues: [...p.dialogues, line] }));
  };

  const handleUpdateDialogue = (
    panelId: string,
    dialogueId: string,
    patch: Partial<MangaDialogueLine>
  ) => {
    handleUpdatePanel(panelId, (p) => ({
      ...p,
      dialogues: p.dialogues.map((d) => (d.id === dialogueId ? { ...d, ...patch } : d)),
    }));
  };

  const handleDeleteDialogue = (panelId: string, dialogueId: string) => {
    handleUpdatePanel(panelId, (p) => ({
      ...p,
      dialogues: p.dialogues.filter((d) => d.id !== dialogueId),
    }));
  };

  // Worldbuilding entries
  const handleAddWorldEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newWorldTitle.trim();
    if (!title || !currentProject) return;
    const entry: StoryWorldEntry = {
      id: `world-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      category: newWorldCategory,
      description: '',
    };
    updateCurrentProject((p) => ({
      ...p,
      worldEntries: [entry, ...(p.worldEntries || [])],
    }));
    setNewWorldTitle('');
  };

  const handleUpdateWorldEntry = (id: string, patch: Partial<StoryWorldEntry>) => {
    updateCurrentProject((p) => ({
      ...p,
      worldEntries: (p.worldEntries || []).map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
  };

  const handleDeleteWorldEntry = (id: string) => {
    updateCurrentProject((p) => ({
      ...p,
      worldEntries: (p.worldEntries || []).filter((w) => w.id !== id),
    }));
  };

  // Timeline events
  const handleAddTimelineEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTimelineTitle.trim();
    if (!title || !currentProject) return;
    const ev: StoryTimelineEvent = {
      id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      summary: '',
      chapterId: currentChapter?.id,
      phase: newTimelineStage,
      order: (currentProject.timelineEvents || []).length + 1,
    };
    updateCurrentProject((p) => ({
      ...p,
      timelineEvents: [...(p.timelineEvents || []), ev],
    }));
    setNewTimelineTitle('');
  };

  const handleUpdateTimelineEvent = (id: string, patch: Partial<StoryTimelineEvent>) => {
    updateCurrentProject((p) => ({
      ...p,
      timelineEvents: (p.timelineEvents || []).map((ev) =>
        ev.id === id ? { ...ev, ...patch } : ev
      ),
    }));
  };

  const handleMoveTimelineEvent = (idx: number, delta: number) => {
    if (!currentProject) return;
    const list = currentProject.timelineEvents || [];
    const target = idx + delta;
    if (target < 0 || target >= list.length) return;
    updateCurrentProject((p) => ({
      ...p,
      timelineEvents: reorderArrayItem(list, idx, target),
    }));
  };

  const handleDeleteTimelineEvent = (id: string) => {
    updateCurrentProject((p) => ({
      ...p,
      timelineEvents: (p.timelineEvents || []).filter((ev) => ev.id !== id),
    }));
  };

  // Story quick notes / ideas
  const handleAddStoryNote = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newNoteTitle.trim() || 'فكرة جديدة';
    const content = newNoteBody.trim();
    if (!content && !newNoteTitle.trim()) return;
    const note: StoryNoteEntry = {
      id: `snote-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      content,
      pinned: false,
      updatedAt: new Date().toISOString(),
    };
    updateCurrentProject((p) => ({
      ...p,
      storyNotes: [note, ...(p.storyNotes || [])],
    }));
    setNewNoteTitle('');
    setNewNoteBody('');
  };

  const handleTogglePinStoryNote = (id: string) => {
    updateCurrentProject((p) => ({
      ...p,
      storyNotes: (p.storyNotes || []).map((n) =>
        n.id === id ? { ...n, pinned: !n.pinned } : n
      ),
    }));
  };

  const handleDeleteStoryNote = (id: string) => {
    updateCurrentProject((p) => ({
      ...p,
      storyNotes: (p.storyNotes || []).filter((n) => n.id !== id),
    }));
  };

  const handleExportChapterMarkdown = () => {
    if (!currentProject || !currentChapter) return;
    const md = exportMangaChapterToMarkdown(currentProject, currentChapter);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentProject.title}_Ch${currentChapter.number}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onShowToast?.('تم تصدير الفصل بصيغة Markdown');
  };

  // Empty State — First Story Creation
  if (!currentProject) {
    return (
      <div className="h-full w-full flex flex-col bg-[#090a0d] text-zinc-100">
        <header
          data-testid="manga-top-bar"
          className="h-12 px-5 border-b border-white/[0.07] bg-[#0c0d11]/95 backdrop-blur-2xl flex items-center justify-between shrink-0 z-30"
        >
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="text-[14.5px] font-bold text-white tracking-tight whitespace-nowrap">
              القصص والمانجا
            </h1>
            <span className="text-[11px] font-mono tabular-nums text-zinc-400">0</span>
          </div>
          {onBackHome && <WindowExitButton onExit={onBackHome} />}
        </header>

        <div className="flex-1 flex items-center justify-center p-8">
          <form
            onSubmit={handleCreateStory}
            className="w-full max-w-lg rounded-2xl p-7 bg-[#111216] border border-white/[0.08] flex flex-col gap-4"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-white/[0.06] border border-white/[0.09] flex items-center justify-center text-zinc-200">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">ابدأ قصتك الأولى</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  اكتب نص القصة وفصولها، صمّم الشخصيات والعالم، وأرفق صفحات المانجا لكل فصل
                </p>
              </div>
            </div>

            <input
              type="text"
              value={newStoryTitle}
              onChange={(e) => setNewStoryTitle(e.target.value)}
              placeholder="عنوان القصة..."
              aria-label="عنوان القصة الجديدة"
              className="w-full h-10 px-3.5 rounded-xl bg-[#0b0c10] border border-white/[0.1] focus:border-white/30 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none"
              autoFocus
            />

            <div className="flex flex-wrap gap-1.5">
              {STORY_GENRES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setNewStoryGenre(g)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    newStoryGenre === g
                      ? 'bg-white text-zinc-950'
                      : 'bg-white/[0.06] text-zinc-300 hover:bg-white/14'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="h-11 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-sm font-extrabold transition-colors cursor-pointer mt-1"
            >
              إنشاء القصة والبدء بالكتابة
            </button>
          </form>
        </div>
      </div>
    );
  }

  const chapterWords = countStoryWords(currentChapter?.storyText);
  const chapterGoal = currentChapter?.wordGoal || 1000;
  const chapterGoalPct = Math.min(100, Math.round((chapterWords / Math.max(1, chapterGoal)) * 100));
  const estReadMinutes = Math.max(1, Math.ceil(chapterWords / 180));
  const pages = currentChapter?.pages || [];
  const safeReaderIdx = Math.max(0, Math.min(pages.length - 1, readerIndex));
  const readerPages =
    readerLayout === 'spread'
      ? pages.slice(safeReaderIdx, safeReaderIdx + 2)
      : pages.slice(safeReaderIdx, safeReaderIdx + 1);

  const worldEntries = (currentProject.worldEntries || []).filter(
    (w) => worldFilter === 'all' || w.category === worldFilter
  );
  const timelineEvents = currentProject.timelineEvents || [];
  const storyNotes = [...(currentProject.storyNotes || [])].sort(
    (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
  );

  const proseSizeClass =
    proseFontSize === 'sm'
      ? 'text-[14px] leading-8'
      : proseFontSize === 'lg'
      ? 'text-[19px] leading-10'
      : 'text-[16px] leading-9';

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-[#090a0d] text-zinc-100">
      {/* Hidden File Inputs */}
      <input
        ref={batchUploadRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleBatchUploadPages(e.target.files)}
      />
      <input
        ref={singlePageUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleReplaceCurrentPageImage(e.target.files)}
      />
      <input
        ref={coverUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleUploadStoryCover(e.target.files)}
      />
      <input
        ref={charAvatarUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleUploadCharacterAvatar(e.target.files)}
      />

      {/* Pure Minimal Top Bar (ZERO extra buttons or inputs beside WindowExitButton) */}
      <header
        data-testid="manga-top-bar"
        className="h-12 px-5 border-b border-white/[0.07] bg-[#0c0d11]/95 backdrop-blur-2xl flex items-center justify-between shrink-0 z-30"
      >
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h1 className="text-[14.5px] font-bold text-white tracking-tight whitespace-nowrap">
            القصص والمانجا
          </h1>
          <span className="text-[11px] font-mono tabular-nums text-zinc-400 truncate">
            {currentProject.chapters.length} فصول · {storyStats.totalWords.toLocaleString()} كلمة ·{' '}
            {currentProject.characters.length} شخصيات
            {storyStats.totalMangaPages > 0 ? ` · ${storyStats.totalMangaPages} صفحة مانجا` : ''}
          </span>
        </div>

        {onBackHome && <WindowExitButton onExit={onBackHome} />}
      </header>

      {/* Workspace Bar: Story Title + Section Tabs */}
      <div
        data-testid="manga-workspace-toolbar"
        className="shrink-0 px-5 py-2.5 border-b border-white/[0.07] bg-[#0b0c10] flex flex-wrap items-center justify-between gap-3 z-20"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="w-2 h-5 rounded-full shrink-0"
            style={{ backgroundColor: currentProject.accentColor || '#e4e4e7' }}
          />
          <input
            type="text"
            value={currentProject.title}
            onChange={(e) =>
              updateCurrentProject((p) => ({ ...p, title: e.target.value }))
            }
            aria-label="عنوان القصة"
            className="bg-transparent text-sm font-bold text-white outline-none border-b border-transparent focus:border-white/30 max-w-[240px] truncate"
          />
          {currentProject.genre && (
            <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.08] text-[10.5px] font-medium text-zinc-300 shrink-0">
              {currentProject.genre}
            </span>
          )}
        </div>

        <nav
          aria-label="أقسام القصة"
          data-testid="story-workspace-tabs"
          className="flex items-center gap-1 rounded-xl bg-[#111216] border border-white/[0.08] p-1 overflow-x-auto no-scrollbar"
        >
          {(
            [
              { id: 'prose', label: 'نص القصة', Icon: FileText },
              {
                id: 'characters',
                label: `الشخصيات (${currentProject.characters.length})`,
                Icon: Users,
              },
              {
                id: 'manga',
                label: `صفحات المانجا (${currentChapter?.pages.length || 0})`,
                Icon: PenTool,
              },
              {
                id: 'world',
                label: `بناء العالم (${(currentProject.worldEntries || []).length})`,
                Icon: Compass,
              },
              { id: 'timeline', label: 'الأحداث والأفكار', Icon: GitBranch },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3 py-1 rounded-lg text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === id
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Main Split Layout: Stories Shelf + Active Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Right Sidebar: Multi-Story Shelf & Current Story Meta */}
        <aside className="w-64 border-l border-white/[0.07] bg-[#0b0c10] flex flex-col shrink-0 overflow-hidden">
          {/* Add New Story Form */}
          <form onSubmit={handleCreateStory} className="p-3 border-b border-white/10 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-zinc-400">
              <span>قصصي ({projects.length})</span>
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newStoryTitle}
                onChange={(e) => setNewStoryTitle(e.target.value)}
                placeholder="اسم قصة جديدة..."
                aria-label="اسم قصة جديدة"
                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-black/35 border border-white/12 focus:border-white/35 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none"
              />
              <button
                type="submit"
                aria-label="إضافة قصة جديدة"
                className="w-8 h-8 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Stories List */}
          <div
            data-testid="stories-list"
            className="max-h-52 overflow-y-auto p-2.5 space-y-1.5 border-b border-white/10"
          >
            {projects.map((proj) => {
              const isSelected = proj.id === currentProject.id;
              const pWords = proj.chapters.reduce((s, c) => s + countStoryWords(c.storyText), 0);
              return (
                <div
                  key={proj.id}
                  className={`rounded-xl p-2 border transition-colors ${
                    isSelected
                      ? 'bg-white/12 border-white/25'
                      : 'bg-white/[0.025] border-white/6 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectStory(proj)}
                      className="flex-1 min-w-0 flex items-center gap-2 text-right cursor-pointer"
                    >
                      <span
                        className="w-2.5 h-8 rounded-full shrink-0"
                        style={{ backgroundColor: proj.accentColor || '#6366f1' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">{proj.title}</div>
                        <div className="text-[10.5px] text-zinc-400 tabular-nums truncate">
                          {proj.chapters.length} فصول · {pWords} كلمة
                        </div>
                      </div>
                    </button>
                    {projects.length > 1 && (
                      confirmDeleteStoryId === proj.id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteStory(proj.id)}
                          className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          تأكيد
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteStoryId(proj.id)}
                          aria-label={`حذف قصة ${proj.title}`}
                          className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Current Story Info & Chapters Quick List */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="p-3 border-b border-white/10 space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => coverUploadRef.current?.click()}
                  aria-label="تغيير غلاف القصة"
                  className="w-11 h-14 rounded-lg overflow-hidden bg-black/35 border border-white/12 flex items-center justify-center shrink-0 hover:border-white/35 cursor-pointer"
                >
                  {currentProject.coverUrl ? (
                    <img
                      src={currentProject.coverUrl}
                      alt={currentProject.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImagePlus className="w-4 h-4 text-zinc-400" />
                  )}
                </button>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex gap-1">
                    <select
                      value={currentProject.genre || 'خيال'}
                      onChange={(e) =>
                        updateCurrentProject((p) => ({ ...p, genre: e.target.value }))
                      }
                      aria-label="تصنيف القصة"
                      className="flex-1 min-w-0 h-7 px-1.5 rounded-lg bg-black/35 border border-white/10 text-[11px] text-zinc-200 outline-none"
                    >
                      {STORY_GENRES.map((g) => (
                        <option key={g} value={g} className="bg-zinc-900">
                          {g}
                        </option>
                      ))}
                    </select>
                    <select
                      value={currentProject.status || 'ongoing'}
                      onChange={(e) =>
                        updateCurrentProject((p) => ({
                          ...p,
                          status: e.target.value as MangaProject['status'],
                        }))
                      }
                      aria-label="حالة القصة"
                      className="flex-1 min-w-0 h-7 px-1.5 rounded-lg bg-black/35 border border-white/10 text-[11px] text-zinc-200 outline-none"
                    >
                      {STORY_STATUSES.map((s) => (
                        <option key={s.value} value={s.value} className="bg-zinc-900">
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {STORY_ACCENTS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateCurrentProject((p) => ({ ...p, accentColor: hex }))}
                        aria-label={`لون ${hex}`}
                        className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                          (currentProject.accentColor || '#6366f1') === hex
                            ? 'ring-2 ring-white scale-110'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <textarea
                value={currentProject.synopsis}
                onChange={(e) =>
                  updateCurrentProject((p) => ({ ...p, synopsis: e.target.value }))
                }
                rows={2}
                placeholder="ملخص القصة والفكرة الأساسية..."
                aria-label="ملخص القصة"
                className="w-full resize-none rounded-lg bg-black/25 border border-white/8 focus:border-white/25 p-2 text-[11px] text-zinc-300 placeholder:text-zinc-500 outline-none leading-relaxed"
              />
            </div>

            {/* Chapters List (Shared across Story Text & Manga Pages) */}
            <div className="flex-1 min-h-0 flex flex-col p-3 overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-zinc-400 inline-flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" />
                  <span>فصول القصة ({currentProject.chapters.length})</span>
                </span>
                <button
                  type="button"
                  onClick={handleAddChapter}
                  className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>فصل</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5">
                {currentProject.chapters.map((ch) => {
                  const isActive = ch.id === currentChapter?.id;
                  const chWords = countStoryWords(ch.storyText);
                  const chArtPages = ch.pages.filter((p) => Boolean(p.imageUrl)).length;
                  return (
                    <div
                      key={ch.id}
                      className={`rounded-xl p-2 border transition-colors ${
                        isActive
                          ? 'bg-white/12 border-white/25'
                          : 'bg-white/[0.025] border-white/6 hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedChapterId(ch.id);
                            setSelectedPageId(ch.pages[0]?.id || '');
                            setReaderIndex(0);
                          }}
                          className="flex-1 min-w-0 text-right cursor-pointer"
                        >
                          <div className="text-xs font-bold text-zinc-100 truncate">{ch.title}</div>
                          <div className="text-[10.5px] text-zinc-400 mt-0.5 tabular-nums">
                            {chWords} كلمة
                            {chArtPages > 0 ? ` · ${chArtPages} مانجا` : ''}
                          </div>
                        </button>
                        {currentProject.chapters.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteChapter(ch.id)}
                            aria-label={`حذف ${ch.title}`}
                            className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>

        {/* Active Workspace Column */}
        <main className="flex-1 min-w-0 flex flex-col overflow-hidden bg-black/10">
          {/* ================================================================
           * TAB 1: STORY PROSE & CHAPTERS (نص القصة)
           * ================================================================ */}
          {activeTab === 'prose' && currentChapter && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {/* Chapter Meta & Writing Tools Bar */}
              <div className="shrink-0 px-6 py-3.5 border-b border-white/10 bg-black/15 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
                  <span className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-extrabold text-white tabular-nums shrink-0">
                    الفصل {currentChapter.number}
                  </span>
                  <input
                    type="text"
                    value={currentChapter.title}
                    onChange={(e) =>
                      updateCurrentChapter((c) => ({ ...c, title: e.target.value }))
                    }
                    aria-label="عنوان الفصل"
                    placeholder="عنوان الفصل..."
                    className="flex-1 min-w-[160px] bg-transparent text-base font-extrabold text-white outline-none border-b border-transparent focus:border-white/30"
                  />
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/25 border border-white/10">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <input
                      type="text"
                      value={currentChapter.location || ''}
                      onChange={(e) =>
                        updateCurrentChapter((c) => ({ ...c, location: e.target.value }))
                      }
                      placeholder="المكان / الزمان..."
                      aria-label="مكان وزمان الفصل"
                      className="w-32 bg-transparent text-xs text-zinc-200 placeholder:text-zinc-500 outline-none"
                    />
                  </div>
                  <select
                    value={currentChapter.status}
                    onChange={(e) =>
                      updateCurrentChapter((c) => ({
                        ...c,
                        status: e.target.value as MangaChapter['status'],
                      }))
                    }
                    aria-label="حالة الفصل"
                    className="h-8 px-2.5 rounded-lg bg-black/30 border border-white/10 text-xs text-zinc-200 outline-none"
                  >
                    {CHAPTER_STATUSES.map((st) => (
                      <option key={st.value} value={st.value} className="bg-zinc-900">
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Font size + quick jump to this chapter's Manga pages */}
                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center rounded-lg bg-black/30 border border-white/10 p-0.5 text-[11px]">
                    {(
                      [
                        { id: 'sm', label: 'أ-' },
                        { id: 'md', label: 'أ' },
                        { id: 'lg', label: 'أ+' },
                      ] as const
                    ).map((sz) => (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => setProseFontSize(sz.id)}
                        className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                          proseFontSize === sz.id
                            ? 'bg-white text-zinc-950'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {sz.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('manga')}
                    className="h-8 px-3 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>مانجا هذا الفصل ({currentChapter.pages.length})</span>
                  </button>
                </div>
              </div>

              {/* Writing Surface */}
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
                <div className="max-w-4xl mx-auto flex flex-col gap-4 h-full min-h-[420px]">
                  <input
                    type="text"
                    value={currentChapter.summary || ''}
                    onChange={(e) =>
                      updateCurrentChapter((c) => ({ ...c, summary: e.target.value }))
                    }
                    placeholder="ملخص سريع لأحداث هذا الفصل (اختياري)..."
                    aria-label="ملخص الفصل"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/10 focus:border-white/25 text-xs text-zinc-300 placeholder:text-zinc-500 outline-none"
                  />

                  <textarea
                    data-testid="story-prose-editor"
                    value={currentChapter.storyText || ''}
                    onChange={(e) =>
                      updateCurrentChapter((c) => ({ ...c, storyText: e.target.value }))
                    }
                    placeholder="ابدأ بكتابة نص القصة هنا... دَع المشهد يتنفس بحرية."
                    aria-label="نص الفصل"
                    className={`flex-1 w-full min-h-[340px] resize-none rounded-2xl bg-black/25 border border-white/10 focus:border-white/25 p-6 text-zinc-100 placeholder:text-zinc-500 outline-none ${proseSizeClass}`}
                  />

                  {/* Live Word Count & Goal Bar */}
                  <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/8 text-xs">
                    <div className="flex items-center gap-4 tabular-nums">
                      <span className="font-bold text-white" data-testid="story-word-count">
                        {chapterWords.toLocaleString()} كلمة
                      </span>
                      <span className="text-zinc-400">وقت القراءة: ~{estReadMinutes} د</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-zinc-400">هدف الفصل:</span>
                      <input
                        type="number"
                        min={100}
                        step={100}
                        value={chapterGoal}
                        onChange={(e) =>
                          updateCurrentChapter((c) => ({
                            ...c,
                            wordGoal: Math.max(100, Number(e.target.value) || 1000),
                          }))
                        }
                        aria-label="هدف كلمات الفصل"
                        className="w-20 h-7 px-2 rounded-lg bg-black/35 border border-white/12 text-xs text-zinc-100 tabular-nums outline-none"
                      />
                      <div className="w-28 h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${chapterGoalPct}%`,
                            backgroundColor: currentProject.accentColor || '#6366f1',
                          }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-zinc-300 tabular-nums">
                        {chapterGoalPct}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
           * TAB 2: CHARACTERS (الشخصيات)
           * ================================================================ */}
          {activeTab === 'characters' && (
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* Characters List + Add Form */}
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-l border-white/10 p-4 flex flex-col gap-3 min-h-0 overflow-hidden">
                <form onSubmit={handleAddCharacter} className="space-y-2 shrink-0">
                  <input
                    type="text"
                    value={newCharName}
                    onChange={(e) => setNewCharName(e.target.value)}
                    placeholder="اسم الشخصية الجديدة..."
                    aria-label="اسم الشخصية الجديدة"
                    className="w-full h-9 px-3 rounded-xl bg-black/30 border border-white/12 focus:border-white/35 text-xs text-white placeholder:text-zinc-500 outline-none"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newCharRole}
                      onChange={(e) => setNewCharRole(e.target.value)}
                      placeholder="الدور (بطل، خصم، مرشد...)"
                      aria-label="دور الشخصية"
                      className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-black/30 border border-white/12 text-xs text-white placeholder:text-zinc-500 outline-none"
                    />
                    <button
                      type="submit"
                      className="px-4 h-9 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      إضافة
                    </button>
                  </div>
                </form>

                <div className="flex-1 overflow-y-auto space-y-2">
                  {currentProject.characters.length === 0 ? (
                    <div className="text-center py-10 text-xs text-zinc-400">
                      أضف شخصيات قصتك لتبني ملفاً متكاملاً لكل شخصية
                    </div>
                  ) : (
                    currentProject.characters.map((ch) => {
                      const isSel = ch.id === currentCharacter?.id;
                      return (
                        <div
                          key={ch.id}
                          className={`rounded-2xl p-2.5 border flex items-center gap-3 transition-colors ${
                            isSel
                              ? 'bg-white/12 border-white/30'
                              : 'bg-white/[0.03] border-white/8 hover:bg-white/[0.07]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedCharacterId(ch.id)}
                            className="flex-1 min-w-0 flex items-center gap-3 text-right cursor-pointer"
                          >
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-black/35 border border-white/12 flex items-center justify-center shrink-0">
                              {ch.avatarUrl ? (
                                <img
                                  src={ch.avatarUrl}
                                  alt={ch.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Users className="w-5 h-5 text-zinc-400" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-white truncate">{ch.name}</div>
                              <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                                {ch.role || 'شخصية'}
                                {ch.age ? ` · ${ch.age}` : ''}
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCharacter(ch.id)}
                            aria-label={`حذف شخصية ${ch.name}`}
                            className="p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Character Detail Sheet */}
              <div className="lg:col-span-8 p-6 overflow-y-auto">
                {currentCharacter ? (
                  <div className="max-w-3xl mx-auto space-y-5">
                    <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-white/10">
                      <button
                        type="button"
                        onClick={() => charAvatarUploadRef.current?.click()}
                        aria-label="رفع صورة الشخصية"
                        className="w-20 h-20 rounded-2xl overflow-hidden bg-black/35 border border-white/15 hover:border-white/40 flex flex-col items-center justify-center gap-1 shrink-0 cursor-pointer"
                      >
                        {currentCharacter.avatarUrl ? (
                          <img
                            src={currentCharacter.avatarUrl}
                            alt={currentCharacter.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <>
                            <ImagePlus className="w-5 h-5 text-zinc-400" />
                            <span className="text-[10px] text-zinc-400">صورة</span>
                          </>
                        )}
                      </button>

                      <div className="flex-1 min-w-[200px] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={currentCharacter.name}
                          onChange={(e) =>
                            handleUpdateCharacter(currentCharacter.id, { name: e.target.value })
                          }
                          placeholder="اسم الشخصية"
                          aria-label="تعديل اسم الشخصية"
                          className="h-9 px-3 rounded-xl bg-black/30 border border-white/12 text-sm font-bold text-white outline-none"
                        />
                        <input
                          type="text"
                          value={currentCharacter.role}
                          onChange={(e) =>
                            handleUpdateCharacter(currentCharacter.id, { role: e.target.value })
                          }
                          placeholder="الدور في القصة"
                          aria-label="تعديل دور الشخصية"
                          className="h-9 px-3 rounded-xl bg-black/30 border border-white/12 text-xs text-zinc-200 outline-none"
                        />
                        <input
                          type="text"
                          value={currentCharacter.age || ''}
                          onChange={(e) =>
                            handleUpdateCharacter(currentCharacter.id, { age: e.target.value })
                          }
                          placeholder="العمر / اللقب"
                          aria-label="عمر الشخصية"
                          className="h-9 px-3 rounded-xl bg-black/30 border border-white/12 text-xs text-zinc-200 outline-none"
                        />
                        <select
                          value={currentCharacter.archetype || 'supporting'}
                          onChange={(e) =>
                            handleUpdateCharacter(currentCharacter.id, {
                              archetype: e.target.value as NonNullable<MangaCharacter['archetype']>,
                            })
                          }
                          aria-label="النمط الشخصي"
                          className="h-9 px-3 rounded-xl bg-black/30 border border-white/12 text-xs text-zinc-200 outline-none"
                        >
                          <option value="protagonist" className="bg-zinc-900">بطل رئيسي</option>
                          <option value="antagonist" className="bg-zinc-900">خصم / مضاد</option>
                          <option value="supporting" className="bg-zinc-900">شخصية مساعدة</option>
                          <option value="minor" className="bg-zinc-900">شخصية ثانوية</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <label className="space-y-1.5 block">
                        <span className="text-xs font-bold text-zinc-300">المظهر والوصف الخارجي</span>
                        <textarea
                          rows={3}
                          value={currentCharacter.appearance || ''}
                          onChange={(e) =>
                            handleUpdateCharacter(currentCharacter.id, {
                              appearance: e.target.value,
                            })
                          }
                          placeholder="ملامح الوجه، الملابس، العلامات المميزة..."
                          className="w-full rounded-xl bg-black/25 border border-white/10 focus:border-white/30 p-3 text-xs text-zinc-200 leading-relaxed outline-none resize-none"
                        />
                      </label>
                      <label className="space-y-1.5 block">
                        <span className="text-xs font-bold text-zinc-300">الطباع والقدرات</span>
                        <textarea
                          rows={3}
                          value={currentCharacter.traits || ''}
                          onChange={(e) =>
                            handleUpdateCharacter(currentCharacter.id, { traits: e.target.value })
                          }
                          placeholder="نقاط القوة، نقاط الضعف، أسلوب الحديث..."
                          className="w-full rounded-xl bg-black/25 border border-white/10 focus:border-white/30 p-3 text-xs text-zinc-200 leading-relaxed outline-none resize-none"
                        />
                      </label>
                    </div>

                    <label className="space-y-1.5 block">
                      <span className="text-xs font-bold text-zinc-300">الخلفية والماضي (Backstory)</span>
                      <textarea
                        rows={4}
                        value={currentCharacter.backstory || ''}
                        onChange={(e) =>
                          handleUpdateCharacter(currentCharacter.id, { backstory: e.target.value })
                        }
                        placeholder="ماضي الشخصية، الأحداث التي شكّلتها، وأسرارها..."
                        className="w-full rounded-xl bg-black/25 border border-white/10 focus:border-white/30 p-3 text-xs text-zinc-200 leading-relaxed outline-none resize-y"
                      />
                    </label>

                    <label className="space-y-1.5 block">
                      <span className="text-xs font-bold text-zinc-300">العلاقات والملاحظات</span>
                      <textarea
                        rows={3}
                        value={currentCharacter.relationships || ''}
                        onChange={(e) =>
                          handleUpdateCharacter(currentCharacter.id, {
                            relationships: e.target.value,
                          })
                        }
                        placeholder="علاقته بباقي الشخصيات وتطوره خلال الفصول..."
                        className="w-full rounded-xl bg-black/25 border border-white/10 focus:border-white/30 p-3 text-xs text-zinc-200 leading-relaxed outline-none resize-y"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center text-zinc-400 gap-2">
                    <Users className="w-8 h-8 opacity-60" />
                    <p className="text-sm font-bold text-zinc-200">اختر شخصية أو أضف شخصية جديدة</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================================
           * TAB 3: PER-CHAPTER MANGA PAGES (صفحات المانجا حسب كل فصل)
           * ================================================================ */}
          {activeTab === 'manga' && currentChapter && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {/* Chapter Manga Toolbar */}
              <div className="shrink-0 px-4 py-2.5 border-b border-white/10 bg-black/15 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-extrabold text-amber-300">
                    صفحات مانجا — {currentChapter.title}
                  </span>
                  <span className="text-zinc-400 tabular-nums">({pages.length} صفحة)</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-xl bg-black/30 border border-white/10 p-0.5">
                    <button
                      type="button"
                      onClick={() => setMangaViewMode('editor')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        mangaViewMode === 'editor'
                          ? 'bg-white text-zinc-950'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      التحرير
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReaderIndex(Math.max(0, currentPageIndex));
                        setMangaViewMode('reader');
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        mangaViewMode === 'reader'
                          ? 'bg-white text-zinc-950'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      وضع القراءة
                    </button>
                  </div>
                </div>
              </div>

              {mangaViewMode === 'editor' ? (
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                  {/* Page Strip */}
                  <div className="px-4 py-3 border-b border-white/10 bg-black/10 flex items-center gap-2.5 overflow-x-auto shrink-0">
                    <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-white/10">
                      <button
                        type="button"
                        onClick={() => batchUploadRef.current?.click()}
                        disabled={isUploading}
                        className="h-9 px-3 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isUploading ? 'جارٍ الحفظ...' : 'رفع صفحات'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleAddBlankPage}
                        className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/18 text-zinc-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>صفحة جديدة</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {pages.map((pg, idx) => {
                        const isSelected = pg.id === currentPage?.id;
                        return (
                          <div
                            key={pg.id}
                            draggable
                            onDragStart={() => setDraggingPageIdx(idx)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                              if (draggingPageIdx !== null) {
                                handleReorderPages(draggingPageIdx, idx);
                              }
                              setDraggingPageIdx(null);
                            }}
                            onDragEnd={() => setDraggingPageIdx(null)}
                            className={`group relative w-20 rounded-xl border p-1 transition-all shrink-0 ${
                              isSelected
                                ? 'bg-white/16 border-white/45'
                                : 'bg-white/[0.04] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedPageId(pg.id)}
                              className="w-full text-center cursor-pointer block"
                            >
                              <div className="w-full h-16 rounded-lg overflow-hidden bg-black/35 flex items-center justify-center mb-1">
                                {pg.imageUrl ? (
                                  <img
                                    src={pg.imageUrl}
                                    alt={pg.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <FileText className="w-4 h-4 text-zinc-500" />
                                )}
                              </div>
                              <div className="text-[10.5px] font-semibold text-zinc-200 truncate tabular-nums">
                                {idx + 1} · {pg.title}
                              </div>
                            </button>
                            <div className="mt-1 flex items-center justify-between gap-0.5 opacity-70 group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => handleReorderPages(idx, idx - 1)}
                                disabled={idx === 0}
                                aria-label="تحريك لليمين"
                                className="p-0.5 rounded hover:bg-white/15 text-zinc-300 disabled:opacity-25 cursor-pointer"
                              >
                                <ChevronRight className="w-3 h-3" />
                              </button>
                              {pages.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleDeletePage(pg.id)}
                                  aria-label="حذف الصفحة"
                                  className="p-0.5 rounded hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleReorderPages(idx, idx + 1)}
                                disabled={idx === pages.length - 1}
                                aria-label="تحريك لليسار"
                                className="p-0.5 rounded hover:bg-white/15 text-zinc-300 disabled:opacity-25 cursor-pointer"
                              >
                                <ChevronLeft className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Page Artwork + Panels Editor */}
                  {currentPage && (
                    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
                      <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-l border-white/10 p-4 flex flex-col gap-3 min-h-0 overflow-hidden bg-black/15">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={currentPage.title}
                            onChange={(e) =>
                              updateCurrentPage((pg) => ({ ...pg, title: e.target.value }))
                            }
                            aria-label="عنوان صفحة المانجا"
                            className="flex-1 min-w-0 bg-transparent text-sm font-bold text-zinc-50 outline-none border-b border-transparent focus:border-white/25 pb-0.5"
                          />
                          <button
                            type="button"
                            onClick={() => singlePageUploadRef.current?.click()}
                            className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/18 text-zinc-100 text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <ImagePlus className="w-3.5 h-3.5" />
                            <span>{currentPage.imageUrl ? 'تغيير الرسمة' : 'إرفاق رسمة'}</span>
                          </button>
                        </div>

                        <div className="flex-1 min-h-[220px] rounded-2xl bg-black/35 border border-white/10 overflow-hidden flex items-center justify-center relative">
                          {currentPage.imageUrl ? (
                            <img
                              src={currentPage.imageUrl}
                              alt={currentPage.title}
                              className="max-w-full max-h-full object-contain"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => singlePageUploadRef.current?.click()}
                              className="flex flex-col items-center gap-2 text-zinc-400 hover:text-zinc-200 transition-colors p-6 cursor-pointer"
                            >
                              <ImagePlus className="w-8 h-8" />
                              <span className="text-xs font-medium">ارفع رسمة هذه الصفحة</span>
                            </button>
                          )}
                        </div>

                        <input
                          type="text"
                          value={currentPage.notes || ''}
                          onChange={(e) =>
                            updateCurrentPage((pg) => ({ ...pg, notes: e.target.value }))
                          }
                          placeholder="ملاحظة إخراجية للصفحة..."
                          className="h-9 px-3 rounded-xl bg-black/25 border border-white/10 text-xs text-zinc-200 placeholder:text-zinc-500 outline-none"
                        />
                      </div>

                      <div className="lg:col-span-7 p-4 flex flex-col min-h-0 overflow-hidden">
                        <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
                          <div className="text-xs font-bold text-zinc-100 tabular-nums">
                            البانلز والحوارات · {currentPage.panels.length}
                          </div>
                          <button
                            type="button"
                            onClick={handleAddPanel}
                            className="h-8 px-3 rounded-xl bg-white/12 hover:bg-white/20 text-zinc-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>بانل جديد</span>
                          </button>
                        </div>

                        <datalist id="story-cast-list">
                          {currentProject.characters.map((c) => (
                            <option key={c.id} value={c.name} />
                          ))}
                        </datalist>

                        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pl-1">
                          {currentPage.panels.map((panel, pIdx) => (
                            <div
                              key={panel.id}
                              className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10 space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <span className="text-[11px] font-bold text-zinc-400 tabular-nums">
                                    #{pIdx + 1}
                                  </span>
                                  <input
                                    type="text"
                                    value={panel.title}
                                    onChange={(e) =>
                                      handleUpdatePanel(panel.id, (p) => ({
                                        ...p,
                                        title: e.target.value,
                                      }))
                                    }
                                    className="flex-1 min-w-0 bg-transparent text-xs font-bold text-zinc-100 outline-none"
                                  />
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleMovePanel(pIdx, -1)}
                                    disabled={pIdx === 0}
                                    className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 disabled:opacity-25 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMovePanel(pIdx, 1)}
                                    disabled={pIdx === currentPage.panels.length - 1}
                                    className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 disabled:opacity-25 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePanel(panel.id)}
                                    className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <textarea
                                value={panel.scene}
                                onChange={(e) =>
                                  handleUpdatePanel(panel.id, (p) => ({
                                    ...p,
                                    scene: e.target.value,
                                  }))
                                }
                                rows={2}
                                placeholder="وصف المشهد وزاوية الكاميرا..."
                                className="w-full resize-none rounded-xl bg-black/25 border border-white/8 px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 outline-none"
                              />

                              <div className="space-y-2">
                                {panel.dialogues.map((dlg) => (
                                  <div
                                    key={dlg.id}
                                    className="rounded-xl p-2.5 bg-black/25 border border-white/8 space-y-2"
                                  >
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <input
                                        type="text"
                                        list="story-cast-list"
                                        value={dlg.character}
                                        onChange={(e) =>
                                          handleUpdateDialogue(panel.id, dlg.id, {
                                            character: e.target.value,
                                          })
                                        }
                                        placeholder="الشخصية..."
                                        className="w-32 h-7 px-2 rounded-lg bg-black/40 border border-white/10 text-xs text-zinc-100 outline-none"
                                      />
                                      <select
                                        value={dlg.kind}
                                        onChange={(e) =>
                                          handleUpdateDialogue(panel.id, dlg.id, {
                                            kind: e.target.value as MangaBubbleKind,
                                          })
                                        }
                                        className="h-7 px-2 rounded-lg bg-black/40 border border-white/10 text-xs text-zinc-200 outline-none"
                                      >
                                        {BUBBLE_KINDS.map((bk) => (
                                          <option key={bk.value} value={bk.value} className="bg-zinc-900">
                                            {bk.label}
                                          </option>
                                        ))}
                                      </select>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteDialogue(panel.id, dlg.id)}
                                        className="mr-auto p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                    <input
                                      type="text"
                                      value={dlg.text}
                                      onChange={(e) =>
                                        handleUpdateDialogue(panel.id, dlg.id, {
                                          text: e.target.value,
                                        })
                                      }
                                      placeholder="نص الحوار أو الفقاعة..."
                                      className="w-full h-8 px-2.5 rounded-lg bg-black/35 border border-white/10 text-xs text-zinc-100 outline-none"
                                    />
                                  </div>
                                ))}

                                <button
                                  type="button"
                                  onClick={() => handleAddDialogue(panel.id)}
                                  className="text-[11px] font-bold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>إضافة حوار</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* RTL Manga Reader View */
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-black/40">
                  <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReaderLayout('single')}
                        className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 cursor-pointer ${
                          readerLayout === 'single' ? 'bg-white text-zinc-950 font-bold' : 'bg-white/8 text-zinc-300'
                        }`}
                      >
                        <Square className="w-3 h-3" />
                        <span>صفحة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setReaderLayout('spread')}
                        className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 cursor-pointer ${
                          readerLayout === 'spread' ? 'bg-white text-zinc-950 font-bold' : 'bg-white/8 text-zinc-300'
                        }`}
                      >
                        <Columns2 className="w-3 h-3" />
                        <span>صفحتين</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowReaderScript((v) => !v)}
                        className="px-2.5 py-1 rounded-lg bg-white/8 text-zinc-200 cursor-pointer"
                      >
                        {showReaderScript ? 'إخفاء الحوار' : 'إظهار الحوار'}
                      </button>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <button
                        type="button"
                        disabled={safeReaderIdx <= 0}
                        onClick={() => setReaderIndex((i) => Math.max(0, i - (readerLayout === 'spread' ? 2 : 1)))}
                        className="p-1.5 rounded-lg bg-white/10 disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <span>
                        {safeReaderIdx + 1} / {pages.length}
                      </span>
                      <button
                        type="button"
                        disabled={safeReaderIdx >= pages.length - 1}
                        onClick={() =>
                          setReaderIndex((i) =>
                            Math.min(pages.length - 1, i + (readerLayout === 'spread' ? 2 : 1))
                          )
                        }
                        className="p-1.5 rounded-lg bg-white/10 disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 min-h-0 flex items-center justify-center gap-4 p-4 overflow-auto">
                    {readerPages.map((pg) => (
                      <div key={pg.id} className="h-full flex flex-col items-center justify-center gap-2">
                        {pg.imageUrl ? (
                          <img
                            src={pg.imageUrl}
                            alt={pg.title}
                            className="max-h-[70vh] max-w-full object-contain rounded-xl border border-white/15"
                          />
                        ) : (
                          <div className="w-64 h-80 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-xs text-zinc-400">
                            {pg.title} (بدون صورة)
                          </div>
                        )}
                        {showReaderScript && pg.panels.length > 0 && (
                          <div className="max-w-md w-full rounded-xl bg-black/60 border border-white/10 p-2.5 text-xs space-y-1">
                            {pg.panels.map((pn) =>
                              pn.dialogues.map((d) => (
                                <div key={d.id} className="text-zinc-200">
                                  {d.character && <strong className="text-amber-300">{d.character}: </strong>}
                                  <span>{d.text}</span>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================
           * TAB 4: WORLDBUILDING & LORE (بناء العالم)
           * ================================================================ */}
          {activeTab === 'world' && (
            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              <div className="max-w-5xl mx-auto space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                      <Compass className="w-4 h-4 text-amber-300" />
                      <span>بناء العالم والموسوعة</span>
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      وثّق الأماكن، الفصائل، أنظمة القوى، الأدوات، والتاريخ الخاص بقصتك
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setWorldFilter('all')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        worldFilter === 'all'
                          ? 'bg-white text-zinc-950'
                          : 'bg-white/[0.06] text-zinc-300 hover:bg-white/14'
                      }`}
                    >
                      الكل
                    </button>
                    {WORLD_CATEGORIES.map((cat) => (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => setWorldFilter(cat.value)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          worldFilter === cat.value
                            ? 'bg-white text-zinc-950'
                            : 'bg-white/[0.06] text-zinc-300 hover:bg-white/14'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Add World Entry Form */}
                <form
                  onSubmit={handleAddWorldEntry}
                  className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    value={newWorldTitle}
                    onChange={(e) => setNewWorldTitle(e.target.value)}
                    placeholder="اسم المكان، الفصيل، القوة، أو الأسطورة..."
                    aria-label="عنوان عنصر العالم"
                    className="flex-1 min-w-[200px] h-9 px-3 rounded-xl bg-black/35 border border-white/12 text-xs text-white placeholder:text-zinc-500 outline-none"
                  />
                  <select
                    value={newWorldCategory}
                    onChange={(e) =>
                      setNewWorldCategory(e.target.value as StoryWorldEntry['category'])
                    }
                    aria-label="تصنيف عنصر العالم"
                    className="h-9 px-3 rounded-xl bg-black/35 border border-white/12 text-xs text-zinc-200 outline-none"
                  >
                    {WORLD_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value} className="bg-zinc-900">
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-extrabold cursor-pointer"
                  >
                    إضافة للموسوعة
                  </button>
                </form>

                {worldEntries.length === 0 ? (
                  <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-10 text-center text-xs text-zinc-400">
                    لا توجد عناصر في بناء العالم بعد — أضف أول مدينة أو نظام قوى أو فصيل بالأعلى.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {worldEntries.map((entry) => {
                      const catLabel =
                        WORLD_CATEGORIES.find((c) => c.value === entry.category)?.label ||
                        entry.category;
                      return (
                        <div
                          key={entry.id}
                          className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={entry.title}
                              onChange={(e) =>
                                handleUpdateWorldEntry(entry.id, { title: e.target.value })
                              }
                              className="flex-1 min-w-0 bg-transparent text-sm font-bold text-white outline-none"
                            />
                            <span className="px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-200 text-[10.5px] font-bold shrink-0">
                              {catLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteWorldEntry(entry.id)}
                              aria-label={`حذف ${entry.title}`}
                              className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={3}
                            value={entry.description}
                            onChange={(e) =>
                              handleUpdateWorldEntry(entry.id, { description: e.target.value })
                            }
                            placeholder="اكتب التفاصيل، القواعد، التاريخ، والارتباط بالقصة..."
                            className="w-full rounded-xl bg-black/25 border border-white/8 p-2.5 text-xs text-zinc-200 leading-relaxed outline-none resize-y"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================================
           * TAB 5: PLOT TIMELINE & AUTHOR NOTES (الأحداث والأفكار)
           * ================================================================ */}
          {activeTab === 'timeline' && (
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* Plot Timeline */}
              <div className="lg:col-span-7 border-b lg:border-b-0 lg:border-l border-white/10 p-5 flex flex-col gap-4 overflow-y-auto">
                <div>
                  <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                    <GitBranch className="w-4 h-4 text-amber-300" />
                    <span>خط الأحداث والحبكة</span>
                  </h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    رتّب نقاط التحول الكبرى واربطها بالفصول
                  </p>
                </div>

                <form onSubmit={handleAddTimelineEvent} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newTimelineTitle}
                    onChange={(e) => setNewTimelineTitle(e.target.value)}
                    placeholder="حدث رئيسي أو نقطة تحوّل..."
                    aria-label="عنوان الحدث"
                    className="flex-1 min-w-[180px] h-9 px-3 rounded-xl bg-black/35 border border-white/12 text-xs text-white placeholder:text-zinc-500 outline-none"
                  />
                  <select
                    value={newTimelineStage}
                    onChange={(e) =>
                      setNewTimelineStage(e.target.value as StoryTimelineEvent['phase'])
                    }
                    className="h-9 px-2.5 rounded-xl bg-black/35 border border-white/12 text-xs text-zinc-200 outline-none"
                  >
                    {TIMELINE_STAGES.map((st) => (
                      <option key={st.value} value={st.value} className="bg-zinc-900">
                        {st.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-extrabold cursor-pointer"
                  >
                    إضافة حدث
                  </button>
                </form>

                {timelineEvents.length === 0 ? (
                  <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-8 text-center text-xs text-zinc-400">
                    ابدأ برسم خط الأحداث الرئيسي لقصتك بالأعلى.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {timelineEvents.map((ev, idx) => {
                      const stageLabel =
                        TIMELINE_STAGES.find((s) => s.value === ev.phase)?.label || 'حدث';
                      return (
                        <div
                          key={ev.id}
                          className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10 space-y-2"
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-white/10 text-[11px] font-extrabold text-zinc-200 flex items-center justify-center tabular-nums shrink-0">
                              {idx + 1}
                            </span>
                            <input
                              type="text"
                              value={ev.title}
                              onChange={(e) =>
                                handleUpdateTimelineEvent(ev.id, { title: e.target.value })
                              }
                              className="flex-1 min-w-0 bg-transparent text-xs font-bold text-white outline-none"
                            />
                            <span className="px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-bold text-zinc-300 shrink-0">
                              {stageLabel}
                            </span>
                            <select
                              value={ev.chapterId || ''}
                              onChange={(e) =>
                                handleUpdateTimelineEvent(ev.id, {
                                  chapterId: e.target.value || undefined,
                                })
                              }
                              aria-label="ربط الحدث بفصل"
                              className="h-6 px-1.5 rounded bg-black/35 border border-white/10 text-[10.5px] text-zinc-300 outline-none"
                            >
                              <option value="" className="bg-zinc-900">
                                بدون فصل
                              </option>
                              {currentProject.chapters.map((c) => (
                                <option key={c.id} value={c.id} className="bg-zinc-900">
                                  فصل {c.number}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveTimelineEvent(idx, -1)}
                              className="p-1 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === timelineEvents.length - 1}
                              onClick={() => handleMoveTimelineEvent(idx, 1)}
                              className="p-1 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTimelineEvent(ev.id)}
                              className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={ev.summary}
                            onChange={(e) =>
                              handleUpdateTimelineEvent(ev.id, { summary: e.target.value })
                            }
                            placeholder="تفاصيل الحدث ونتائجه على الشخصيات..."
                            className="w-full rounded-xl bg-black/25 border border-white/8 p-2 text-xs text-zinc-300 outline-none resize-none"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Author Quick Notes & Ideas Board */}
              <div className="lg:col-span-5 p-5 flex flex-col gap-4 overflow-y-auto">
                <div>
                  <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>مفكرة الأفكار والخواطر</span>
                  </h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    اقتباسات، حبكات فرعية، أو حوارات عابرة لا تريد نسيانها
                  </p>
                </div>

                <form
                  onSubmit={handleAddStoryNote}
                  className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2"
                >
                  <input
                    type="text"
                    value={newNoteTitle}
                    onChange={(e) => setNewNoteTitle(e.target.value)}
                    placeholder="عنوان الفكرة..."
                    className="w-full h-8 px-2.5 rounded-lg bg-black/35 border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none"
                  />
                  <textarea
                    rows={3}
                    value={newNoteBody}
                    onChange={(e) => setNewNoteBody(e.target.value)}
                    placeholder="دوّن فكرتك هنا..."
                    className="w-full rounded-lg bg-black/35 border border-white/10 p-2.5 text-xs text-zinc-200 placeholder:text-zinc-500 outline-none resize-none"
                  />
                  <button
                    type="submit"
                    className="w-full h-8 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-extrabold cursor-pointer"
                  >
                    حفظ الفكرة
                  </button>
                </form>

                <div className="space-y-2">
                  {storyNotes.length === 0 ? (
                    <div className="text-center py-6 text-xs text-zinc-500">
                      <StickyNote className="w-6 h-6 mx-auto mb-1 opacity-50" />
                      <span>لا توجد أفكار محفوظة بعد</span>
                    </div>
                  ) : (
                    storyNotes.map((note) => (
                      <div
                        key={note.id}
                        className={`rounded-2xl p-3 border space-y-1.5 ${
                          note.pinned
                            ? 'bg-amber-400/10 border-amber-400/35'
                            : 'bg-white/[0.03] border-white/8'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            {note.title}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleTogglePinStoryNote(note.id)}
                              aria-label="تثبيت الفكرة"
                              className={`p-1 rounded cursor-pointer ${
                                note.pinned
                                  ? 'text-amber-300'
                                  : 'text-zinc-500 hover:text-zinc-200'
                              }`}
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStoryNote(note.id)}
                              aria-label="حذف الفكرة"
                              className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {note.content && (
                          <p className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
                            {note.content}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
