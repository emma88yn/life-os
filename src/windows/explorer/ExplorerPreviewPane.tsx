import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  ExternalLink,
  FolderOpen,
  Info,
  Play,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import type { ExplorerEntry } from '../../types/nexus.ts';
import {
  computeExplorerSelectionSummary,
  formatExplorerBytes,
  formatExplorerDate,
  isExplorerTextPreviewable,
} from '../../utils/nexusLogic.ts';
import {
  buildExplorerFileUrl,
  buildExplorerVideoThumbUrl,
  fetchExplorerTextPreview,
} from '../../utils/nativeBridge.ts';
import { ExplorerFileIcon } from './ExplorerFileIcon.tsx';

interface ExplorerPreviewPaneProps {
  selectedEntries: ExplorerEntry[];
  currentPath: string;
  currentItemCount: number;
  onClose: () => void;
  onOpenEntry: (entry: ExplorerEntry) => void;
  onOpenExternal: (entry: ExplorerEntry) => void;
  onShowProperties: (entry: ExplorerEntry) => void;
  onCopyPath: (path: string) => void;
  onCopySelected: () => void;
  onCutSelected: () => void;
  onDeleteSelected: () => void;
}

export const ExplorerPreviewPane: React.FC<ExplorerPreviewPaneProps> = ({
  selectedEntries,
  currentPath,
  currentItemCount,
  onClose,
  onOpenEntry,
  onOpenExternal,
  onShowProperties,
  onCopyPath,
  onCopySelected,
  onCutSelected,
  onDeleteSelected,
}) => {
  const singleEntry = selectedEntries.length === 1 ? selectedEntries[0] : null;
  const [textPreview, setTextPreview] = useState<{
    path: string;
    content: string;
    truncated: boolean;
    loading: boolean;
    error: string;
  } | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [singleEntry?.path]);

  useEffect(() => {
    if (
      !singleEntry ||
      singleEntry.isDirectory ||
      !isExplorerTextPreviewable(singleEntry.extension, singleEntry.category)
    ) {
      setTextPreview(null);
      return;
    }
    const controller = new AbortController();
    setTextPreview({
      path: singleEntry.path,
      content: '',
      truncated: false,
      loading: true,
      error: '',
    });
    fetchExplorerTextPreview(singleEntry.path, controller.signal)
      .then((res) => {
        setTextPreview({
          path: singleEntry.path,
          content: res.content,
          truncated: res.truncated,
          loading: false,
          error: '',
        });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setTextPreview({
          path: singleEntry.path,
          content: '',
          truncated: false,
          loading: false,
          error: err instanceof Error ? err.message : 'تعذر قراءة الملف',
        });
      });
    return () => controller.abort();
  }, [singleEntry]);

  const selectionSummary = useMemo(() => {
    const selectedSet = new Set(selectedEntries.map((e) => e.path));
    return computeExplorerSelectionSummary(selectedEntries, selectedSet);
  }, [selectedEntries]);

  return (
    <aside
      data-testid="explorer-preview-pane"
      className="w-[300px] xl:w-[328px] shrink-0 h-full border-r border-white/10 bg-zinc-950/35 backdrop-blur-xl flex flex-col overflow-hidden"
    >
      <div className="h-10 px-3.5 flex items-center justify-between border-b border-white/10 shrink-0">
        <span className="text-[12px] font-semibold text-zinc-200">المعاينة والتفاصيل</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق لوحة المعاينة"
          className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        {selectedEntries.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-10 px-3">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center mb-3">
              <FolderOpen className="w-8 h-8 text-amber-300/85" />
            </div>
            <p className="text-[13px] font-semibold text-zinc-100 mb-1">اختر ملفاً للمعاينة</p>
            <p className="text-[11.5px] text-zinc-400 leading-relaxed">
              انقر على أي صورة أو فيديو أو ملف نصي أو مجلد لعرض معاينة فورية وتفاصيله الكاملة.
            </p>
            <div className="mt-5 w-full rounded-xl bg-white/[0.04] border border-white/10 p-3 text-right space-y-1.5 text-[11.5px]">
              <div className="flex items-center justify-between text-zinc-400">
                <span>العناصر الحالية</span>
                <span className="text-zinc-200 font-semibold tabular-nums">{currentItemCount}</span>
              </div>
              <div className="text-zinc-400 pt-1 border-t border-white/[0.07]">
                <span className="block mb-1">الموقع</span>
                <span
                  dir={currentPath === 'THIS_PC' ? 'rtl' : 'ltr'}
                  className={`block text-[11px] text-zinc-300 break-all ${
                    currentPath === 'THIS_PC' ? 'font-medium' : 'font-mono'
                  }`}
                >
                  {currentPath === 'THIS_PC' ? 'هذا الكمبيوتر' : currentPath}
                </span>
              </div>
            </div>
          </div>
        ) : selectedEntries.length > 1 ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center mb-3">
                <FolderOpen className="w-7 h-7 text-zinc-200" />
              </div>
              <p className="text-[14px] font-bold text-zinc-100 tabular-nums">
                تم تحديد {selectionSummary.selectedCount} عناصر
              </p>
              <p className="text-[12px] text-zinc-400 mt-1 tabular-nums">
                {selectionSummary.selectedFoldersCount > 0
                  ? `${selectionSummary.selectedFoldersCount} مجلدات`
                  : ''}
                {selectionSummary.selectedFoldersCount > 0 &&
                selectionSummary.selectedFilesCount > 0
                  ? ' • '
                  : ''}
                {selectionSummary.selectedFilesCount > 0
                  ? `${selectionSummary.selectedFilesCount} ملفات (${formatExplorerBytes(
                      selectionSummary.selectedBytes
                    )})`
                  : ''}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onCopySelected}
                className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] text-zinc-200 transition-colors cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>نسخ</span>
              </button>
              <button
                type="button"
                onClick={onCutSelected}
                className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] text-zinc-200 transition-colors cursor-pointer"
              >
                <Scissors className="w-4 h-4" />
                <span>قص</span>
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/20 text-[11px] text-rose-200 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>حذف</span>
              </button>
            </div>
          </div>
        ) : singleEntry ? (
          <>
            {/* Live Preview Surface */}
            <div className="rounded-2xl bg-black/30 border border-white/10 overflow-hidden">
              {!singleEntry.isDirectory && singleEntry.category === 'image' && !imgFailed ? (
                <div className="w-full h-52 flex items-center justify-center bg-black/40 p-2">
                  <img
                    src={buildExplorerFileUrl(singleEntry.path)}
                    alt={singleEntry.name}
                    onError={() => setImgFailed(true)}
                    className="max-w-full max-h-full object-contain rounded-lg"
                  />
                </div>
              ) : !singleEntry.isDirectory && singleEntry.category === 'video' ? (
                <div className="w-full bg-black">
                  <video
                    key={singleEntry.path}
                    src={buildExplorerFileUrl(singleEntry.path)}
                    poster={buildExplorerVideoThumbUrl(singleEntry.path)}
                    controls
                    preload="metadata"
                    className="w-full max-h-52 object-contain"
                  />
                </div>
              ) : !singleEntry.isDirectory && singleEntry.category === 'audio' ? (
                <div className="p-4 flex flex-col items-center gap-3">
                  <ExplorerFileIcon entry={singleEntry} size="lg" />
                  <audio
                    key={singleEntry.path}
                    src={buildExplorerFileUrl(singleEntry.path)}
                    controls
                    preload="metadata"
                    className="w-full h-9"
                  />
                </div>
              ) : textPreview ? (
                <div className="p-3 bg-zinc-950/75 max-h-60 overflow-auto">
                  {textPreview.loading ? (
                    <div className="space-y-2 py-4">
                      <div className="h-2.5 w-3/4 rounded bg-white/10 animate-pulse" />
                      <div className="h-2.5 w-full rounded bg-white/10 animate-pulse" />
                      <div className="h-2.5 w-2/3 rounded bg-white/10 animate-pulse" />
                    </div>
                  ) : textPreview.error ? (
                    <p className="text-[11.5px] text-rose-300">{textPreview.error}</p>
                  ) : (
                    <>
                      <pre
                        dir={singleEntry.category === 'code' ? 'ltr' : 'auto'}
                        className={`text-[11.5px] leading-relaxed text-zinc-200 whitespace-pre-wrap break-words ${
                          singleEntry.category === 'code' ? 'font-mono text-[11px]' : 'font-sans'
                        }`}
                      >
                        {textPreview.content || '(ملف فارغ)'}
                      </pre>
                      {textPreview.truncated && (
                        <p className="mt-2 text-[10.5px] text-zinc-400 border-t border-white/10 pt-1.5">
                          تم عرض أول 128 كيلوبايت فقط للمعاينة السريعة.
                        </p>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="py-8 flex flex-col items-center justify-center">
                  <ExplorerFileIcon entry={singleEntry} size="xl" />
                </div>
              )}
            </div>

            {/* File Title & Primary Action */}
            <div className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-zinc-100 break-words leading-snug">
                {singleEntry.name}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenEntry(singleEntry)}
                  className="flex-1 h-8 px-3 rounded-lg bg-zinc-200 hover:bg-white text-zinc-950 text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {singleEntry.isDirectory ? (
                    <FolderOpen className="w-3.5 h-3.5" />
                  ) : singleEntry.category === 'video' || singleEntry.category === 'audio' ? (
                    <Play className="w-3.5 h-3.5" />
                  ) : (
                    <ExternalLink className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {singleEntry.isDirectory
                      ? 'فتح المجلد'
                      : singleEntry.category === 'image' ||
                          singleEntry.category === 'video' ||
                          singleEntry.category === 'audio' ||
                          singleEntry.category === 'pdf'
                        ? 'فتح في NEXUS'
                        : 'فتح الملف'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onShowProperties(singleEntry)}
                  aria-label="الخصائص"
                  className="h-8 w-8 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 flex items-center justify-center text-zinc-200 transition-colors cursor-pointer shrink-0"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
              </div>
              {!singleEntry.isDirectory &&
                (singleEntry.category === 'image' ||
                  singleEntry.category === 'video' ||
                  singleEntry.category === 'audio' ||
                  singleEntry.category === 'pdf') && (
                  <button
                    type="button"
                    onClick={() => onOpenExternal(singleEntry)}
                    className="w-full h-7 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-[11px] text-zinc-300 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>فتح بالتطبيق الافتراضي للنظام</span>
                  </button>
                )}
            </div>

            {/* Metadata Details */}
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 space-y-2 text-[11.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">النوع</span>
                <span className="text-zinc-200 font-medium text-left truncate">
                  {singleEntry.typeLabel}
                </span>
              </div>
              {!singleEntry.isDirectory && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400">الحجم</span>
                  <span dir="ltr" className="text-zinc-200 font-medium tabular-nums">
                    {formatExplorerBytes(singleEntry.size)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">تاريخ التعديل</span>
                <span dir="ltr" className="text-zinc-200 font-medium tabular-nums">
                  {formatExplorerDate(singleEntry.modifiedAt)}
                </span>
              </div>
              {singleEntry.createdAt && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400">تاريخ الإنشاء</span>
                  <span dir="ltr" className="text-zinc-200 font-medium tabular-nums">
                    {formatExplorerDate(singleEntry.createdAt)}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-white/[0.08]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-zinc-400">المسار الكامل</span>
                  <button
                    type="button"
                    onClick={() => onCopyPath(singleEntry.path)}
                    className="text-[10.5px] text-zinc-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>نسخ</span>
                  </button>
                </div>
                <p
                  dir="ltr"
                  className="text-[10.5px] font-mono text-zinc-300 break-all leading-relaxed"
                >
                  {singleEntry.path}
                </p>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </aside>
  );
};
