import React, { Suspense, lazy, useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  FolderPlus,
  Upload,
  Plus,
  Maximize2,
  ChevronRight,
  ChevronLeft,
  X,
  Volume2,
  VolumeX,
  Search,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  FolderCog,
} from 'lucide-react';
import type { BookItem, BookPage } from '../../types/nexus.ts';
import {
  convertFilesToBookItems,
  isPyWebview,
  pickFilesFromBrowser,
} from '../../utils/nativeBridge.ts';
import { extractLocalPathFromMediaUrl, hasRealFilesystemPath } from '../../utils/nexusLogic.ts';
import { WindowExitButton } from '../../shared/WindowExitButton.tsx';

const PdfReaderView = lazy(() =>
  import('./PdfReaderView.tsx').then((m) => ({ default: m.PdfReaderView }))
);

function isPdfBook(book: BookItem): boolean {
  const raw = book as BookItem & { fileType?: string };
  if (String(raw.format || '').toLowerCase() === 'pdf') return true;
  if (String(raw.fileType || '').toLowerCase() === 'pdf') return true;
  if (String(raw.mimeType || '').toLowerCase().includes('pdf')) return true;
  const pathCandidate = String(raw.originalPath || raw.fileObjectUrl || '')
    .split('?')[0]
    .split('#')[0]
    .trim()
    .toLowerCase();
  return pathCandidate.endsWith('.pdf');
}

function paginatePlainText(title: string, rawText: string, charsPerPage = 1600): BookPage[] {
  const clean = (rawText || '').replace(/\r\n/g, '\n').trim();
  if (!clean) {
    return [{ pageNumber: 1, title, content: '' }];
  }
  const paragraphs = clean.split(/\n{2,}/);
  const pages: BookPage[] = [];
  let buffer = '';
  for (const para of paragraphs) {
    const piece = para.trim();
    if (!piece) continue;
    if (buffer && buffer.length + piece.length + 2 > charsPerPage) {
      pages.push({
        pageNumber: pages.length + 1,
        title: `${title} — جزء ${pages.length + 1}`,
        content: buffer,
      });
      buffer = piece;
    } else {
      buffer = buffer ? `${buffer}\n\n${piece}` : piece;
    }
  }
  if (buffer) {
    pages.push({
      pageNumber: pages.length + 1,
      title: pages.length === 0 ? title : `${title} — جزء ${pages.length + 1}`,
      content: buffer,
    });
  }
  return pages.length > 0 ? pages : [{ pageNumber: 1, title, content: clean }];
}

interface LibraryWindowProps {
  books: BookItem[];
  onChangeBooks: (books: BookItem[]) => void;
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
  onRescanWatched?: () => Promise<unknown>;
  onOpenFolderManager?: () => void;
  externalOpenBook?: { id: string; nonce: number } | null;
  onActiveBookChange?: (bookId: string | null) => void;
}

export const LibraryWindow: React.FC<LibraryWindowProps> = React.memo(({
  books,
  onChangeBooks,
  isMaximized = false,
  onToggleMaximize,
  onRescanWatched,
  onOpenFolderManager,
  externalOpenBook,
  onActiveBookChange,
}) => {
  const [activeBookId, setActiveBookId] = useState<string | null>(
    () => externalOpenBook?.id || null
  );
  const lastExternalBookNonceRef = useRef<number | null>(externalOpenBook?.nonce ?? null);
  const [bookSearchQuery, setBookSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'reading' | 'completed'>('all');
  const [readerFontSize, setReaderFontSize] = useState<number>(14);
  const [isSpeakingTts, setIsSpeakingTts] = useState<boolean>(false);
  const [addMenuOpen, setAddMenuOpen] = useState<boolean>(false);
  const [isRescanning, setIsRescanning] = useState<boolean>(false);
  const addMenuRef = useRef<HTMLDivElement | null>(null);

  const handleRescanClick = async () => {
    if (!onRescanWatched || isRescanning) return;
    setIsRescanning(true);
    try {
      await onRescanWatched();
    } finally {
      setIsRescanning(false);
    }
  };

  useEffect(() => {
    if (externalOpenBook?.id && externalOpenBook.nonce !== lastExternalBookNonceRef.current) {
      lastExternalBookNonceRef.current = externalOpenBook.nonce;
      setActiveBookId(externalOpenBook.id);
    }
  }, [externalOpenBook]);

  useEffect(() => {
    if (activeBookId) {
      onActiveBookChange?.(activeBookId);
    }
  }, [activeBookId, onActiveBookChange]);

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

  const activeBook = books.find((b) => b.id === activeBookId) || null;

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [activeBookId]);

  const filteredBooks = useMemo(() => {
    const q = bookSearchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (statusFilter === 'completed' && b.status !== 'Completed' && (b.progress || 0) < 100) {
        return false;
      }
      if (statusFilter === 'reading' && (b.status === 'Completed' || (b.progress || 0) >= 100)) {
        return false;
      }
      if (!q) return true;
      return (
        (b.title || '').toLowerCase().includes(q) ||
        (b.author || '').toLowerCase().includes(q)
      );
    });
  }, [books, bookSearchQuery, statusFilter]);

  const updateBook = (id: string, updater: (b: BookItem) => BookItem) => {
    onChangeBooks(books.map((b) => (b.id === id ? updater(b) : b)));
  };

  // القارئ الصوتي الذكي (TTS) لقراءة الصفحة الحالية باللغة العربية
  const handleToggleSpeechReader = (textToSpeak: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeakingTts) {
      window.speechSynthesis.cancel();
      setIsSpeakingTts(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = 'ar-SA';
    utterance.rate = 1.0;
    utterance.onend = () => setIsSpeakingTts(false);
    utterance.onerror = () => setIsSpeakingTts(false);
    setIsSpeakingTts(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleLinkBooksFolder = async () => {
    if (isPyWebview() && window.pywebview?.api.scan_books_folder) {
      const res = await window.pywebview.api.scan_books_folder();
      if (res?.folderName && onRescanWatched) {
        await onRescanWatched();
        return;
      }
      if (res?.books?.length) {
        const existingPaths = new Set(books.map((b) => b.originalPath).filter(Boolean));
        const fresh = res.books.filter((b) => !b.originalPath || !existingPaths.has(b.originalPath));
        if (fresh.length > 0) onChangeBooks([...fresh, ...books]);
      }
      return;
    }
    const files = await pickFilesFromBrowser('.pdf,.txt,.md', true, true);
    if (files.length > 0) {
      const added = convertFilesToBookItems(files);
      onChangeBooks([...added, ...books]);
    }
  };

  const handlePickSingleBook = async () => {
    if (isPyWebview() && window.pywebview?.api.pick_single_book) {
      const book = await window.pywebview.api.pick_single_book();
      if (book) {
        onChangeBooks([book, ...books]);
      }
      return;
    }
    const files = await pickFilesFromBrowser('.pdf,.txt,.md', false, false);
    if (files.length > 0) {
      const added = convertFilesToBookItems(files);
      onChangeBooks([...added, ...books]);
    }
  };

  const handleCreateCustomBook = () => {
    const newBook: BookItem = {
      id: `bk-custom-${Date.now()}`,
      title: `كتاب أو ملخص جديد ${books.length + 1}`,
      author: 'مكتبتي الخاصة',
      format: 'md',
      progress: 0,
      totalPages: 2,
      currentPage: 1,
      status: 'Reading',
      coverColor: 'from-amber-600 to-orange-900',
      content: 'محتوى الكتاب أو الملخص القابل للقراءة والتعديل.',
      fileSize: '1.20 MB',
      fileObjectUrl: '',
      mimeType: 'text/plain',
      aiExtracted: false,
      pageTheme: 'white',
      pages: [
        {
          pageNumber: 1,
          title: 'الصفحة الأولى',
          content:
            'مساحة نظيفة لقراءة الملخصات والمستندات النصية بخط ثمانية المريح مع دعم القراءة الصوتية وتغيير مظهر الورقة.',
        },
        {
          pageNumber: 2,
          title: 'الصفحة الثانية',
          content: 'تتم مزامنة تقدم القراءة والصفحة الحالية تلقائياً في ملف النظام الدائم.',
        },
      ],
    };
    onChangeBooks([newBook, ...books]);
    setActiveBookId(newBook.id);
  };

  const handleOpenBook = async (book: BookItem) => {
    setActiveBookId(book.id);
    if (isPdfBook(book)) return;
    if (book.pages && book.pages.length > 0) return;

    let rawText = book.content || '';
    if (!rawText) {
      const localPath = extractLocalPathFromMediaUrl(book.fileObjectUrl, book.originalPath);
      const sourceUrl =
        book.fileObjectUrl && !book.fileObjectUrl.startsWith('blob:')
          ? book.fileObjectUrl
          : hasRealFilesystemPath(book.originalPath) && localPath
          ? `/api/local-file?path=${encodeURIComponent(localPath)}`
          : book.fileObjectUrl;
      if (sourceUrl) {
        try {
          const resp = await fetch(sourceUrl);
          if (resp.ok) rawText = await resp.text();
        } catch {
          // ignore read error
        }
      }
    }

    const pages = paginatePlainText(book.title, rawText || 'لا يوجد محتوى نصي في هذا الملف.');
    updateBook(book.id, (b) => ({
      ...b,
      pages,
      totalPages: pages.length,
      currentPage: Math.min(Math.max(1, b.currentPage || 1), pages.length),
    }));
  };

  const avgProgress = useMemo(() => {
    if (books.length === 0) return 0;
    const sum = books.reduce((acc, b) => acc + (Number(b.progress) || 0), 0);
    return Math.round(sum / books.length);
  }, [books]);

  return (
    <div
      className={`flex flex-col h-full text-zinc-100 select-none relative ${
        isMaximized ? 'bg-[#090a0d]' : ''
      }`}
    >
      {/* Pure Minimal Top Bar (ZERO extra buttons beside WindowExitButton when maximized) */}
      <header
        data-testid="library-top-bar"
        className={`flex items-center justify-between gap-2 shrink-0 z-30 ${
          isMaximized
            ? 'h-12 px-5 border-b border-white/[0.07] bg-[#0c0d11]/95 backdrop-blur-2xl'
            : 'px-3 py-2 border-b border-white/[0.08] bg-white/[0.02]'
        }`}
      >
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h1
            className={`font-bold text-white tracking-tight whitespace-nowrap ${
              isMaximized ? 'text-[14.5px]' : 'text-xs'
            }`}
          >
            المكتبة
          </h1>
          <span className="text-[11px] font-mono tabular-nums text-zinc-400 truncate">
            {isMaximized ? `${books.length} كتاب · متوسط ${avgProgress}%` : `${books.length} · ${avgProgress}%`}
          </span>
        </div>

        {onToggleMaximize &&
          (isMaximized ? (
            <WindowExitButton onExit={onToggleMaximize} />
          ) : (
            <button
              type="button"
              onClick={onToggleMaximize}
              aria-label="تكبير نافذة المكتبة"
              className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.08] text-zinc-200 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          ))}
      </header>

      {/* Workspace Toolbar: Status Filter, Search & Add/Sync Menu */}
      <div
        data-testid="library-workspace-toolbar"
        className="shrink-0 px-4 py-2.5 border-b border-white/[0.07] bg-[#0b0c10] flex flex-wrap items-center justify-between gap-2.5 z-20"
      >
        <div className="flex items-center gap-1.5">
          {([
            { id: 'all', label: `الكل (${books.length})` },
            {
              id: 'reading',
              label: `قيد القراءة (${books.filter((b) => b.status !== 'Completed' && (b.progress || 0) < 100).length})`,
            },
            {
              id: 'completed',
              label: `مكتملة (${books.filter((b) => b.status === 'Completed' || (b.progress || 0) >= 100).length})`,
            },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`h-8 px-3 rounded-lg text-[11.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                statusFilter === tab.id
                  ? 'bg-white text-zinc-950'
                  : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white border border-white/[0.06]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {books.length > 0 && (
            <div className="relative w-44 sm:w-60">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={bookSearchQuery}
                onChange={(e) => setBookSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم أو المؤلف..."
                aria-label="ابحث في الكتب"
                className="w-full h-8 bg-[#111216] border border-white/[0.08] rounded-lg pr-8 pl-2.5 text-[11.5px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
              />
            </div>
          )}

          <div className="relative" ref={addMenuRef}>
            <button
              type="button"
              onClick={() => setAddMenuOpen((v) => !v)}
              aria-label="إضافة أو مزامنة الكتب"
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
                    handleLinkBooksFolder();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-zinc-100 font-medium text-right cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                  <span>ربط مجلد الكتب</span>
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
                    handlePickSingleBook();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-zinc-200 text-right cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                  <span>إضافة ملف كتاب</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddMenuOpen(false);
                    handleCreateCustomBook();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/[0.08] text-zinc-200 text-right border-t border-white/[0.07] mt-1 pt-2 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                  <span>كتاب أو ملخص جديد</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Books Grid */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col">
        {filteredBooks.length === 0 ? (
          <div className="max-w-lg mx-auto w-full my-auto border border-white/[0.07] bg-[#111216] rounded-2xl px-8 py-12 flex flex-col items-center justify-center text-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-white/[0.06] border border-white/[0.09] flex items-center justify-center text-zinc-300">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-white">
                {books.length === 0 ? 'مكتبتك فارغة حالياً' : 'لا توجد كتب مطابقة'}
              </h2>
              <p className="text-xs text-zinc-400">
                {books.length === 0
                  ? 'اربط مجلد الكتب المحلي لقراءة ملفات PDF والنصوص مع حفظ تلقائي لصفحة التوقف.'
                  : 'جرّب تغيير الفلتر أو البحث بكلمة مختلفة.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleLinkBooksFolder}
                className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                <span>ربط مجلد الكتب</span>
              </button>
              <button
                type="button"
                onClick={handlePickSingleBook}
                className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>إضافة ملف</span>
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
          <div
            className={`max-w-6xl w-full mx-auto grid gap-3 ${
              isMaximized ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {filteredBooks.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => handleOpenBook(book)}
                className="group text-right bg-[#111216] hover:bg-[#16181e] border border-white/[0.07] hover:border-white/[0.16] rounded-2xl p-4 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3 w-full">
                  <div className="min-w-0 flex-1">
                    <h4 className="text-[13.5px] font-bold text-white leading-snug line-clamp-2">
                      {book.title}
                    </h4>
                    <p className="text-[11.5px] text-zinc-400 mt-1 truncate">
                      {book.author}
                      {book.fileSize ? ` · ${book.fileSize}` : ''}
                    </p>
                  </div>

                  <div className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-400 group-hover:text-white group-hover:bg-white/[0.1] transition-colors shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                </div>

                <div className="space-y-2 w-full">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-zinc-500 uppercase">
                      {book.format}
                      {book.totalPages > 0 ? ` · ${book.currentPage || 1}/${book.totalPages}` : ''}
                    </span>
                    <span className="text-zinc-200 font-semibold">{book.progress}%</span>
                  </div>
                  <div className="w-full h-1 bg-white/[0.08] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-white/85 rounded-full transition-all"
                      style={{ width: `${Math.max(book.progress > 0 ? 4 : 0, book.progress)}%` }}
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Dedicated PDF Player (Full Viewport Portal) */}
      {activeBook &&
        isPdfBook(activeBook) &&
        createPortal(
          <div
            data-testid="pdf-reader-fullscreen-portal"
            className="fixed inset-0 z-[120] w-screen h-screen overflow-hidden bg-[#090a0d] flex flex-col"
          >
            <Suspense fallback={null}>
              <PdfReaderView
                fileUrl={activeBook.fileObjectUrl}
                originalPath={activeBook.originalPath}
                title={activeBook.title}
                initialPage={activeBook.currentPage || 1}
                pageTheme={activeBook.pageTheme || 'white'}
                onProgressChange={(page, totalPages) => {
                  const prog = totalPages > 0 ? Math.round((page / totalPages) * 100) : 0;
                  updateBook(activeBook.id, (b) => ({
                    ...b,
                    currentPage: page,
                    totalPages,
                    progress: prog,
                    status: prog >= 100 ? 'Completed' : 'Reading',
                  }));
                }}
                onThemeChange={(theme) => {
                  updateBook(activeBook.id, (b) => ({ ...b, pageTheme: theme }));
                }}
                onClose={() => setActiveBookId(null)}
              />
            </Suspense>
          </div>,
          document.body
        )}

      {/* Clean Text Reader Overlay */}
      {activeBook && !isPdfBook(activeBook) && (
        <div className="absolute inset-0 z-30 bg-[#090a0d]/95 backdrop-blur-2xl flex flex-col">
          <div className="h-12 px-5 border-b border-white/[0.07] bg-[#0c0d11] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 text-zinc-400 shrink-0" />
              <span className="text-[13.5px] font-bold text-white truncate">{activeBook.title}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setReaderFontSize((s) => Math.min(22, s + 2))}
                aria-label="تكبير خط القراءة"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setReaderFontSize((s) => Math.max(11, s - 2))}
                aria-label="تصغير خط القراءة"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                  setIsSpeakingTts(false);
                  setActiveBookId(null);
                }}
                aria-label="إغلاق الكتاب"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white hover:text-zinc-950 text-zinc-200 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col">
            <div
              className={`flex-1 max-w-3xl w-full mx-auto rounded-2xl p-6 sm:p-8 flex flex-col justify-between transition-colors ${
                activeBook.pageTheme === 'white'
                  ? 'bg-[#fafafa] text-zinc-900'
                  : activeBook.pageTheme === 'sepia'
                  ? 'bg-[#f4ecd8] text-amber-950'
                  : 'bg-[#111216] text-zinc-100 border border-white/[0.08]'
              }`}
            >
              {(() => {
                const pages = activeBook.pages || [
                  {
                    pageNumber: 1,
                    title: activeBook.title,
                    content: activeBook.content || 'لا يوجد محتوى نصي لهذا الكتاب.',
                  },
                ];
                const currIdx = Math.min(
                  Math.max(0, (activeBook.currentPage || 1) - 1),
                  pages.length - 1
                );
                const currentPageObj = pages[currIdx];

                return (
                  <>
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/10 pb-3">
                        <h3 className="text-sm font-bold">{currentPageObj.title}</h3>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleSpeechReader(`${currentPageObj.title}. ${currentPageObj.content}`)
                            }
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                              isSpeakingTts
                                ? 'bg-rose-600 text-white'
                                : 'bg-zinc-900 text-white hover:bg-zinc-800'
                            }`}
                          >
                            {isSpeakingTts ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                            <span>{isSpeakingTts ? 'إيقاف القراءة' : 'استماع صوتي'}</span>
                          </button>

                          {(['white', 'sepia', 'dark'] as const).map((th) => (
                            <button
                              key={th}
                              type="button"
                              onClick={() => updateBook(activeBook.id, (b) => ({ ...b, pageTheme: th }))}
                              className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer transition-all ${
                                activeBook.pageTheme === th ? 'ring-2 ring-zinc-400 font-bold' : 'opacity-80'
                              } ${
                                th === 'white'
                                  ? 'bg-white text-zinc-900 border-zinc-300'
                                  : th === 'sepia'
                                  ? 'bg-[#f4ecd8] text-amber-950 border-amber-300'
                                  : 'bg-[#111216] text-white border-white/20'
                              }`}
                            >
                              {th === 'white' ? 'أبيض' : th === 'sepia' ? 'ورقي' : 'ليلي'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <p
                        style={{
                          fontSize: `${readerFontSize}px`,
                          fontFamily: "'Thmanyah Serif Text', 'Thmanyah Sans', serif",
                        }}
                        className="leading-8 whitespace-pre-line"
                      >
                        {currentPageObj.content}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-4 mt-6 border-t border-current/10 text-xs">
                      <button
                        type="button"
                        disabled={currIdx === 0}
                        onClick={() => {
                          const nextP = Math.max(1, currIdx);
                          const prog = Math.round((nextP / pages.length) * 100);
                          updateBook(activeBook.id, (b) => ({
                            ...b,
                            currentPage: nextP,
                            progress: prog,
                          }));
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-black/10 disabled:opacity-35 font-semibold cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                        <span>السابق</span>
                      </button>

                      <span className="font-mono tabular-nums font-semibold">
                        صفحة {currIdx + 1} من {pages.length}
                      </span>

                      <button
                        type="button"
                        disabled={currIdx >= pages.length - 1}
                        onClick={() => {
                          const nextP = Math.min(pages.length, currIdx + 2);
                          const prog = Math.round((nextP / pages.length) * 100);
                          updateBook(activeBook.id, (b) => ({
                            ...b,
                            currentPage: nextP,
                            progress: prog,
                          }));
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 text-white disabled:opacity-35 font-semibold cursor-pointer"
                      >
                        <span>التالي</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

LibraryWindow.displayName = 'LibraryWindow';
