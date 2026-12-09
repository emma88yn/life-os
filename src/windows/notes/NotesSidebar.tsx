import React from 'react';
import {
  ChevronDown,
  ChevronLeft,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { NoteItem } from '../../types/nexus';

interface NotesSidebarProps {
  sidebarRef: React.RefObject<HTMLDivElement | null>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  isDocked: boolean;
  isMaximized: boolean;
  notesCount: number;
  pinnedNotes: NoteItem[];
  displayedRootNotes: NoteItem[];
  childrenByParent: Map<string, NoteItem[]>;
  useFlatFilterList: boolean;
  activeNoteId?: string;
  collapsedParents: Record<string, boolean>;
  searchQuery: string;
  allTags: string[];
  selectedTag: string;
  onSearchChange: (value: string) => void;
  onSelectTag: (tag: string) => void;
  onSelectNote: (noteId: string) => void;
  onToggleCollapse: (noteId: string) => void;
  onCreateRootNote: () => void;
  onCreateSubpage: (parentId: string) => void;
  onTogglePin: (noteId: string, e?: React.MouseEvent) => void;
  onDeleteNote: (noteId: string) => void;
  onOpenImportSync: () => void;
}

export const NotesSidebar: React.FC<NotesSidebarProps> = ({
  sidebarRef,
  searchInputRef,
  isDocked,
  isMaximized,
  notesCount,
  pinnedNotes,
  displayedRootNotes,
  childrenByParent,
  useFlatFilterList,
  activeNoteId,
  collapsedParents,
  searchQuery,
  allTags,
  selectedTag,
  onSearchChange,
  onSelectTag,
  onSelectNote,
  onToggleCollapse,
  onCreateRootNote,
  onCreateSubpage,
  onTogglePin,
  onDeleteNote,
  onOpenImportSync,
}) => {
  const renderTreeRow = (note: NoteItem, depth = 0, keyPrefix = 'tree'): React.ReactNode => {
    const children = useFlatFilterList ? [] : childrenByParent.get(note.id) || [];
    const hasChildren = children.length > 0;
    const isCollapsed = Boolean(collapsedParents[note.id]);
    const isSelected = activeNoteId === note.id;
    const firstPreview = note.blocks.find((b) => b.content.trim().length > 0)?.content || '';
    const displayLabel =
      note.title.trim() ||
      firstPreview.slice(0, 40) ||
      (note.parentId ? 'صفحة فرعية بدون عنوان' : 'بدون عنوان');

    return (
      <div key={`${keyPrefix}-${note.id}`} className="space-y-0.5">
        <div
          style={{ paddingInlineStart: `${8 + Math.min(depth, 5) * 14}px` }}
          className={`group flex items-center justify-between gap-1 py-1.5 pl-1.5 rounded-lg transition-colors ${
            isSelected
              ? 'bg-white/[0.10] text-white'
              : 'text-zinc-300 hover:bg-white/[0.05] hover:text-white'
          }`}
        >
          <div className="flex items-center gap-1 min-w-0 flex-1">
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCollapse(note.id);
                }}
                aria-label={isCollapsed ? `توسيع ${displayLabel}` : `طي ${displayLabel}`}
                aria-expanded={!isCollapsed}
                className="w-5 h-5 inline-flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.08] shrink-0 cursor-pointer transition-colors"
              >
                {isCollapsed ? (
                  <ChevronLeft className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            ) : (
              <span className="w-5 h-5 shrink-0 inline-flex items-center justify-center text-zinc-500">
                {note.icon ? (
                  <span className="text-[13px] leading-none">{note.icon}</span>
                ) : (
                  <FileText className="w-3.5 h-3.5 opacity-55" />
                )}
              </span>
            )}

            <button
              type="button"
              onClick={() => onSelectNote(note.id)}
              className="flex items-center gap-1.5 min-w-0 flex-1 text-right py-0.5 cursor-pointer focus:outline-none"
            >
              {hasChildren && note.icon && (
                <span className="text-[13px] leading-none shrink-0">{note.icon}</span>
              )}
              <span
                className={`text-[13px] truncate flex-1 leading-snug ${
                  isSelected ? 'font-semibold text-white' : 'font-normal text-zinc-300 group-hover:text-zinc-100'
                }`}
              >
                {displayLabel}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCreateSubpage(note.id);
              }}
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-6 h-6 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.1] transition-opacity cursor-pointer"
              aria-label={`إضافة صفحة فرعية داخل ${displayLabel}`}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => onTogglePin(note.id, e)}
              className={`w-6 h-6 inline-flex items-center justify-center rounded-md transition-opacity cursor-pointer ${
                note.pinned
                  ? 'text-amber-300 opacity-100'
                  : 'opacity-0 group-hover:opacity-100 focus:opacity-100 text-zinc-400 hover:text-amber-300 hover:bg-white/[0.1]'
              }`}
              aria-label={note.pinned ? `إزالة ${displayLabel} من المفضلة` : `إضافة ${displayLabel} إلى المفضلة`}
            >
              <Star className={`w-3 h-3 ${note.pinned ? 'fill-amber-300' : ''}`} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteNote(note.id);
              }}
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-6 h-6 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-rose-400 hover:bg-white/[0.1] transition-opacity cursor-pointer"
              aria-label={`حذف ${displayLabel}`}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div className="relative space-y-0.5">
            <div
              aria-hidden="true"
              style={{ insetInlineStart: `${17 + Math.min(depth, 5) * 14}px` }}
              className="pointer-events-none absolute top-0 bottom-1 w-px bg-white/[0.07]"
            />
            {children.map((child) => renderTreeRow(child, depth + 1, keyPrefix))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      ref={sidebarRef}
      aria-label="قائمة الصفحات الجانبية"
      data-testid="notes-sidebar"
      className={
        isDocked
          ? `${
              isMaximized ? 'w-[256px] xl:w-[272px]' : 'w-52'
            } shrink-0 flex flex-col border-l border-white/[0.08] bg-black/[0.18] select-none`
          : 'absolute inset-y-2 right-2 z-30 w-64 rounded-xl bg-zinc-950/95 backdrop-blur-2xl border border-white/[0.14] shrink-0 flex flex-col shadow-2xl select-none'
      }
    >
      {/* Top Search & Quick New Page */}
      <div className="p-3 space-y-2 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="بحث سريع (Ctrl+K)..."
            aria-label="بحث في الملاحظات والصفحات"
            className="w-full h-8 bg-white/[0.045] hover:bg-white/[0.07] focus:bg-white/[0.08] border border-white/[0.08] focus:border-white/25 rounded-lg pr-8 pl-7 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="مسح البحث"
              className="absolute left-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {allTags.length > 0 && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => onSelectTag('ALL')}
              className={`px-2 py-0.5 rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                selectedTag === 'ALL'
                  ? 'bg-white/[0.12] text-white font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
              }`}
            >
              الكل
            </button>
            {allTags.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onSelectTag(t)}
                className={`px-2 py-0.5 rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  selectedTag === t
                    ? 'bg-white/[0.12] text-white font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
                }`}
              >
                #{t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Notion Page Tree */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-3 space-y-4">
        {!useFlatFilterList && pinnedNotes.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-2 py-1 text-[11px] font-medium text-zinc-500 flex items-center justify-between">
              <span>المفضلة</span>
              <span className="font-mono tabular-nums text-[10px] opacity-70">{pinnedNotes.length}</span>
            </div>
            {pinnedNotes.map((note) => {
              const isSelected = activeNoteId === note.id;
              const label = note.title.trim() || 'بدون عنوان';
              return (
                <button
                  key={`fav-${note.id}`}
                  type="button"
                  onClick={() => onSelectNote(note.id)}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-right transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white/[0.10] text-white font-semibold'
                      : 'text-zinc-300 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <span className="w-4 text-center text-[13px] shrink-0">
                    {note.icon || <FileText className="w-3.5 h-3.5 text-zinc-500 inline" />}
                  </span>
                  <span className="text-[13px] truncate flex-1">{label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="space-y-0.5">
          <div className="px-2 py-1 flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>{useFlatFilterList ? 'نتائج البحث' : 'الصفحات'}</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono tabular-nums text-[10px] opacity-70">
                {useFlatFilterList ? displayedRootNotes.length : notesCount}
              </span>
              <button
                type="button"
                data-testid="notes-sidebar-new-btn"
                onClick={onCreateRootNote}
                aria-label="إضافة صفحة جديدة"
                className="w-5 h-5 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {displayedRootNotes.map((note) => renderTreeRow(note, 0, 'page'))}

          {displayedRootNotes.length === 0 && (
            <div className="text-center py-8 px-3">
              <p className="text-xs text-zinc-500 mb-3">
                {notesCount === 0 ? 'لا توجد صفحات بعد' : 'لا توجد نتائج مطابقة'}
              </p>
              <button
                type="button"
                onClick={onCreateRootNote}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-zinc-100 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>صفحة جديدة</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Quiet Notion Sidebar Footer */}
      <div className="p-2.5 border-t border-white/[0.07] flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onCreateRootNote}
          className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-zinc-100 text-xs font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>صفحة جديدة</span>
        </button>
        <button
          type="button"
          onClick={onOpenImportSync}
          aria-label="استيراد أو مزامنة من نوشن"
          className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
