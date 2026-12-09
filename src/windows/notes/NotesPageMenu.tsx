import React, { useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  Download,
  LayoutTemplate,
  Lock,
  Maximize2,
  RefreshCw,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { NoteItem } from '../../types/nexus';
import { isNoteFullWidthCanvas, NOTE_TEMPLATES, type NoteTemplatePreset } from '../../utils/nexusLogic';

interface NotesPageMenuProps {
  activeNote: NoteItem;
  copiedFeedback: boolean;
  onUpdateNote: (updater: (n: NoteItem) => NoteItem) => void;
  onCopyMarkdown: () => void;
  onExportMarkdown: () => void;
  onOpenDailyNote: () => void;
  onApplyTemplate: (preset: NoteTemplatePreset) => void;
  onOpenImportSync: () => void;
  onDeleteNote: (noteId: string) => void;
  onClose: () => void;
}

export const NotesPageMenu: React.FC<NotesPageMenuProps> = ({
  activeNote,
  copiedFeedback,
  onUpdateNote,
  onCopyMarkdown,
  onExportMarkdown,
  onOpenDailyNote,
  onApplyTemplate,
  onOpenImportSync,
  onDeleteNote,
  onClose,
}) => {
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const fullWidth = isNoteFullWidthCanvas(activeNote);
  const currentFont = activeNote.fontStyle || 'sans';

  return (
    <div
      data-testid="notes-page-menu"
      className="absolute left-0 top-full mt-1.5 w-64 rounded-xl bg-zinc-950/95 backdrop-blur-2xl border border-white/[0.13] shadow-2xl p-2 z-50 text-xs text-zinc-200 space-y-2 select-none"
    >
      {/* Font Style Picker (Authentic Notion 3-card typography row) */}
      <div className="space-y-1">
        <div className="px-1.5 text-[10.5px] font-medium text-zinc-500">نوع الخط</div>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'sans', label: 'افتراضي', sample: 'أب', cls: 'font-sans' },
              { id: 'serif', label: 'كلاسيكي', sample: 'أب', cls: 'font-serif' },
              { id: 'mono', label: 'برمجي', sample: 'أب', cls: 'font-mono' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateNote((n) => ({ ...n, fontStyle: opt.id }))}
              className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg border transition-colors cursor-pointer ${
                currentFont === opt.id
                  ? 'bg-white/[0.12] border-white/25 text-white'
                  : 'bg-white/[0.02] border-transparent hover:bg-white/[0.07] text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <span className={`text-sm font-bold leading-tight ${opt.cls}`}>{opt.sample}</span>
              <span className="text-[10px] mt-0.5">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Layout & Page Switches */}
      <div className="border-t border-white/[0.08] pt-1.5 space-y-0.5">
        <button
          type="button"
          data-testid="notes-toggle-fullwidth"
          onClick={() => onUpdateNote((n) => ({ ...n, fullWidth: !fullWidth }))}
          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-white/[0.07] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-zinc-200">
            <Maximize2 className="w-3.5 h-3.5 text-zinc-400" />
            <span>عرض كامل الشاشة</span>
          </span>
          <span
            className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
              fullWidth ? 'bg-sky-500 justify-start' : 'bg-white/15 justify-end'
            }`}
          >
            <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onUpdateNote((n) => ({ ...n, smallText: !n.smallText }))}
          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-white/[0.07] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-zinc-200">
            <Type className="w-3.5 h-3.5 text-zinc-400" />
            <span>نص مدمج</span>
          </span>
          <span
            className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
              activeNote.smallText ? 'bg-sky-500 justify-start' : 'bg-white/15 justify-end'
            }`}
          >
            <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onUpdateNote((n) => ({ ...n, locked: !n.locked }))}
          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-white/[0.07] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-zinc-200">
            {activeNote.locked ? (
              <Lock className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Unlock className="w-3.5 h-3.5 text-zinc-400" />
            )}
            <span>{activeNote.locked ? 'إلغاء قفل الصفحة' : 'قفل الصفحة'}</span>
          </span>
          <span
            className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
              activeNote.locked ? 'bg-amber-400 justify-start' : 'bg-white/15 justify-end'
            }`}
          >
            <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
          </span>
        </button>
      </div>

      {/* Templates & Daily Note */}
      <div className="border-t border-white/[0.08] pt-1.5 space-y-0.5">
        <button
          type="button"
          onClick={() => setTemplatesOpen((v) => !v)}
          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-white/[0.07] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-zinc-200">
            <LayoutTemplate className="w-3.5 h-3.5 text-zinc-400" />
            <span>إنشاء من قالب جاهز</span>
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
              templatesOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {templatesOpen && (
          <div className="pr-3 space-y-0.5 py-0.5">
            {NOTE_TEMPLATES.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onApplyTemplate(preset);
                  onClose();
                }}
                className="w-full text-right px-2 py-1 rounded-md text-[11.5px] text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer truncate"
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            onOpenDailyNote();
            onClose();
          }}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.07] text-zinc-200 transition-colors cursor-pointer"
        >
          <CalendarDays className="w-3.5 h-3.5 text-zinc-400" />
          <span>ملاحظة اليوم</span>
        </button>
      </div>

      {/* Export & Sync */}
      <div className="border-t border-white/[0.08] pt-1.5 space-y-0.5">
        <button
          type="button"
          onClick={onCopyMarkdown}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.07] text-zinc-200 transition-colors cursor-pointer"
        >
          {copiedFeedback ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-zinc-400" />
          )}
          <span>{copiedFeedback ? 'تم النسخ كـ Markdown' : 'نسخ كـ Markdown'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onExportMarkdown();
            onClose();
          }}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.07] text-zinc-200 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-zinc-400" />
          <span>تصدير ملف .md</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenImportSync();
            onClose();
          }}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.07] text-zinc-200 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
          <span>استيراد ومزامنة نوشن</span>
        </button>
      </div>

      {/* Danger Zone */}
      <div className="border-t border-white/[0.08] pt-1.5">
        <button
          type="button"
          onClick={() => {
            onDeleteNote(activeNote.id);
            onClose();
          }}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-300 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>حذف هذه الصفحة</span>
        </button>
      </div>
    </div>
  );
};
