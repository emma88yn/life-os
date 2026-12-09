import React, { useEffect, useState } from 'react';
import {
  X,
  FileArchive,
  FolderOpen,
  FileUp,
  RefreshCw,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Unlink,
  ClipboardPaste,
} from 'lucide-react';
import type { NoteItem } from '../../types/nexus';
import {
  buildNotionPagesFromVirtualFiles,
  mergeNotesForSync,
  normalizeNoteItem,
  parseNotionCsvToNote,
  parseNotionHtmlToNote,
  parseNotionMarkdownToNote,
} from '../../utils/nexusLogic';
import {
  getNotesSyncStatus,
  importNotionPayload,
  pickFilesFromBrowser,
  syncNotesFolderAction,
} from '../../utils/nativeBridge';

interface NotionImportSyncModalProps {
  isOpen: boolean;
  initialTab?: 'import' | 'sync';
  notes: NoteItem[];
  onClose: () => void;
  onApplyNotes: (nextNotes: NoteItem[], focusNoteId?: string) => void;
}

export const NotionImportSyncModal: React.FC<NotionImportSyncModalProps> = ({
  isOpen,
  initialTab = 'import',
  notes,
  onClose,
  onApplyNotes,
}) => {
  const [activeTab, setActiveTab] = useState<'import' | 'sync'>(initialTab);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'ok' | 'err' | 'info';
    text: string;
  } | null>(null);

  // Import state
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteFormat, setPasteFormat] = useState<'markdown' | 'html' | 'csv'>('markdown');
  const [pasteBody, setPasteBody] = useState('');
  const [notionFolderInput, setNotionFolderInput] = useState('');

  // Sync state
  const [syncFolder, setSyncFolder] = useState('');
  const [syncFolderInput, setSyncFolderInput] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setStatusMessage(null);
    getNotesSyncStatus().then((res) => {
      if (res?.syncFolder) {
        setSyncFolder(res.syncFolder);
        setSyncFolderInput(res.syncFolder);
      }
    });
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
      reader.readAsDataURL(file);
    });

  const handleImportZipOrFiles = async () => {
    const picked = await pickFilesFromBrowser('.zip,.md,.markdown,.html,.htm,.csv', true, false);
    if (picked.length === 0) return;
    setBusy(true);
    setStatusMessage(null);
    try {
      const zipFile = picked.find((f) => f.name.toLowerCase().endsWith('.zip'));
      if (zipFile) {
        const zipBase64 = await readFileAsBase64(zipFile);
        const res = await importNotionPayload({
          mode: 'zip',
          zipBase64,
          currentNotes: notes,
        });
        if (res.success && res.notes) {
          onApplyNotes(res.notes, res.importedNotes?.[0]?.id);
          onClose();
        } else {
          setStatusMessage({ kind: 'err', text: res.message });
        }
        return;
      }

      const virtualFiles: { relativePath: string; content: string }[] = [];
      for (const file of picked) {
        const text = await file.text();
        virtualFiles.push({
          relativePath: file.name,
          content: text,
        });
      }
      const imported = buildNotionPagesFromVirtualFiles(virtualFiles);
      if (imported.length === 0) {
        setStatusMessage({
          kind: 'err',
          text: 'لم يتم العثور على ملفات Markdown أو HTML أو CSV صالحة',
        });
        return;
      }
      const merged = mergeNotesForSync(notes, imported);
      onApplyNotes(merged.mergedNotes, imported[0]?.id);
      onClose();
    } catch (err: any) {
      setStatusMessage({
        kind: 'err',
        text: err?.message || 'حدث خطأ أثناء استيراد ملفات نوشن',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImportBrowserDirectory = async () => {
    const picked = await pickFilesFromBrowser('*', true, true);
    if (picked.length === 0) return;
    setBusy(true);
    setStatusMessage(null);
    try {
      const virtualFiles: { relativePath: string; content: string; imageDataUrl?: string }[] = [];
      for (const file of picked) {
        const rel =
          (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        const lower = rel.toLowerCase();
        if (/\.(md|markdown|html|htm|csv)$/i.test(lower)) {
          virtualFiles.push({
            relativePath: rel,
            content: await file.text(),
          });
        } else if (/\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i.test(lower) && file.size <= 4 * 1024 * 1024) {
          virtualFiles.push({
            relativePath: rel,
            content: '',
            imageDataUrl: await readFileAsBase64(file),
          });
        }
      }
      const imported = buildNotionPagesFromVirtualFiles(virtualFiles);
      if (imported.length === 0) {
        setStatusMessage({
          kind: 'err',
          text: 'لم يتم العثور على صفحات نوشن داخل المجلد المحدد',
        });
        return;
      }
      const merged = mergeNotesForSync(notes, imported);
      onApplyNotes(merged.mergedNotes, imported[0]?.id);
      onClose();
    } catch (err: any) {
      setStatusMessage({
        kind: 'err',
        text: err?.message || 'تعذر قراءة مجلد نوشن',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImportServerFolder = async (browse: boolean) => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const res = await importNotionPayload({
        mode: browse ? 'browse_folder' : 'folder',
        folderPath: notionFolderInput.trim(),
        currentNotes: notes,
      });
      if (res.success && res.notes) {
        onApplyNotes(res.notes, res.importedNotes?.[0]?.id);
        onClose();
      } else {
        setStatusMessage({
          kind: res.needsManualPath ? 'info' : 'err',
          text: res.message,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleImportPastedNotion = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = pasteBody.trim();
    if (!raw) {
      setStatusMessage({ kind: 'err', text: 'يرجى لصق محتوى صفحة نوشن أولاً' });
      return;
    }
    const looksLikeFullHtml =
      /^\s*<(?:!DOCTYPE|html|body|article|div|h[1-3]|p|ul|ol|table)\b/i.test(raw) &&
      !/^\s*#{1,3}\s+/m.test(raw);
    let created: NoteItem;
    if (pasteFormat === 'csv') {
      created = parseNotionCsvToNote(raw, `${pasteTitle.trim() || 'قاعدة بيانات نوشن'}.csv`);
    } else if (pasteFormat === 'html' || looksLikeFullHtml) {
      created = parseNotionHtmlToNote(raw, {
        fileName: pasteTitle.trim() ? `${pasteTitle.trim()}.html` : undefined,
      });
    } else {
      created = parseNotionMarkdownToNote(raw, {
        fileName: pasteTitle.trim() ? `${pasteTitle.trim()}.md` : undefined,
      });
    }
    if (pasteTitle.trim()) {
      created.title = pasteTitle.trim();
    }
    const nextNotes = [created, ...notes];
    onApplyNotes(nextNotes, created.id);
    setPasteBody('');
    setPasteTitle('');
    onClose();
  };

  const handleSyncAction = async (
    action: 'set_folder' | 'browse_folder' | 'sync_now' | 'disconnect'
  ) => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const res = await syncNotesFolderAction({
        action,
        folderPath: syncFolderInput.trim() || syncFolder,
        notes,
      });
      if (res.syncFolder !== undefined) {
        setSyncFolder(res.syncFolder);
        if (res.syncFolder) setSyncFolderInput(res.syncFolder);
      }
      if (res.success && Array.isArray(res.notes)) {
        onApplyNotes(res.notes);
      }
      setStatusMessage({
        kind: res.success ? 'ok' : res.needsManualPath ? 'info' : 'err',
        text: res.message || (res.success ? 'تمت العملية بنجاح' : 'تعذر تنفيذ المزامنة'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportSyncSnapshot = () => {
    const payload = JSON.stringify(
      {
        format: 'nexus-notes-sync-v1',
        exportedAt: new Date().toISOString(),
        notes,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-notes-sync-${new Date().toISOString().slice(0, 10)}.nexus-notes.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage({
      kind: 'ok',
      text: `تم تصدير لقطة مزامنة كاملة (${notes.length} ملاحظة)`,
    });
  };

  const handleImportSyncSnapshot = async () => {
    const picked = await pickFilesFromBrowser('.json,.nexus-notes.json', false, false);
    if (picked.length === 0) return;
    setBusy(true);
    try {
      const raw = await picked[0].text();
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.notes)
        ? parsed.notes
        : [];
      const normalized = list.map((n: any, idx: number) => normalizeNoteItem(n, idx));
      if (normalized.length === 0) {
        setStatusMessage({ kind: 'err', text: 'ملف المزامنة لا يحتوي على ملاحظات صالحة' });
        return;
      }
      const merged = mergeNotesForSync(notes, normalized);
      onApplyNotes(merged.mergedNotes);
      setStatusMessage({
        kind: 'ok',
        text: `تم الدمج بنجاح: أُضيف ${merged.added} • حُدّث ${merged.updated} • دون تغيير ${merged.unchanged}`,
      });
    } catch {
      setStatusMessage({ kind: 'err', text: 'تعذر قراءة ملف المزامنة (.json)' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="نقل صفحات نوشن ومزامنة الملاحظات"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      dir="rtl"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/[0.15] bg-zinc-900/72 backdrop-blur-2xl text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.12] bg-white/[0.02]">
          <div className="flex items-center gap-2">
            <span className="text-base">⚡</span>
            <h3 className="text-sm font-extrabold text-white">
              نقل صفحات Notion والمزامنة ثنائية الاتجاه
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الاستيراد والمزامنة"
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-4 pt-3 border-b border-white/[0.12]">
          <button
            type="button"
            onClick={() => setActiveTab('import')}
            className={`px-3 py-2 text-xs font-extrabold border-b-2 transition-colors ${
              activeTab === 'import'
                ? 'border-sky-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            نقل صفحات نوشن (Import)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sync')}
            className={`px-3 py-2 text-xs font-extrabold border-b-2 transition-colors ${
              activeTab === 'sync'
                ? 'border-emerald-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            المزامنة بين الأجهزة والسحابة (Sync)
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {statusMessage && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
                statusMessage.kind === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                  : statusMessage.kind === 'info'
                  ? 'bg-sky-500/15 border-sky-400/30 text-sky-200'
                  : 'bg-rose-500/15 border-rose-400/30 text-rose-200'
              }`}
            >
              {statusMessage.kind === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {activeTab === 'import' ? (
            <div className="space-y-4">
              {/* File / ZIP / Folder buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleImportZipOrFiles}
                  className="flex items-center gap-3 p-3 rounded-xl border border-white/[0.14] bg-white/[0.03] hover:bg-white/[0.07] text-right transition-colors"
                >
                  <div className="p-2 rounded-xl bg-sky-500/15 text-sky-300 shrink-0">
                    <FileArchive className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white">
                      استيراد أرشيف Notion (.zip) أو ملفات
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      يدعم Markdown و CSV و HTML مع الصفحات الفرعية والصور
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleImportBrowserDirectory}
                  className="flex items-center gap-3 p-3 rounded-xl border border-white/[0.14] bg-white/[0.03] hover:bg-white/[0.07] text-right transition-colors"
                >
                  <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-300 shrink-0">
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white">
                      اختيار مجلد تصدير نوشن مستخرج
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      يحافظ على شجرة الصفحات والأبناء والخصائص تلقائياً
                    </div>
                  </div>
                </button>
              </div>

              {/* Direct Disk Path Input */}
              <div className="rounded-xl border border-white/[0.12] bg-black/25 p-3 space-y-2">
                <label className="block text-[11px] font-bold text-slate-300">
                  أو استيراد مباشر من مسار مجلد Notion Export على الجهاز:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={notionFolderInput}
                    onChange={(e) => setNotionFolderInput(e.target.value)}
                    placeholder="C:\Users\...\Downloads\Notion_Export"
                    dir="ltr"
                    className="flex-1 bg-black/32 border border-white/[0.14] rounded-xl px-3 py-1.5 text-xs text-left text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleImportServerFolder(true)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-100 shrink-0"
                  >
                    استعراض
                  </button>
                  <button
                    type="button"
                    disabled={busy || !notionFolderInput.trim()}
                    onClick={() => handleImportServerFolder(false)}
                    className="px-3 py-1.5 rounded-xl bg-zinc-200 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-extrabold shrink-0"
                  >
                    استيراد المسار
                  </button>
                </div>
              </div>

              {/* Direct Paste Notion Content */}
              <form
                onSubmit={handleImportPastedNotion}
                className="rounded-xl border border-white/[0.12] bg-white/[0.02] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                    <ClipboardPaste className="w-4 h-4 text-sky-300" />
                    <span>لصق صفحة من Notion مباشرة</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-bold">
                    {(['markdown', 'html', 'csv'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setPasteFormat(fmt)}
                        className={`px-2 py-0.5 rounded-lg uppercase ${
                          pasteFormat === fmt
                            ? 'bg-zinc-200 text-zinc-950'
                            : 'bg-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="عنوان الصفحة (اختياري — يُستخرج تلقائياً إن وجد)"
                  className="w-full bg-black/32 border border-white/[0.14] rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
                />
                <textarea
                  rows={5}
                  value={pasteBody}
                  onChange={(e) => setPasteBody(e.target.value)}
                  placeholder="الصق هنا محتوى صفحة نوشن (Markdown / HTML / جدول CSV)..."
                  className="w-full bg-black/32 border border-white/[0.14] rounded-xl p-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400 resize-y"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-extrabold"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>تحويل وإضافة إلى الملاحظات</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Two-way Sync Folder */}
              <div className="rounded-xl border border-white/[0.14] bg-white/[0.03] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-extrabold text-white">
                      مجلد المزامنة السحابي / المحلي ثنائي الاتجاه
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      اربط مجلداً من Google Drive أو OneDrive أو Dropbox لمزامنة كل الملاحظات تلقائياً بصيغة Markdown مع حفظ الأحدث زمنياً دون حذف أي ملاحظة.
                    </p>
                  </div>
                  {syncFolder && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSyncAction('disconnect')}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/25 text-[11px] font-bold shrink-0"
                    >
                      <Unlink className="w-3 h-3" />
                      <span>فصل</span>
                    </button>
                  )}
                </div>

                {syncFolder && (
                  <div className="text-[11px] font-mono bg-emerald-500/10 border border-emerald-400/25 text-emerald-200 rounded-lg px-2.5 py-1.5 truncate" dir="ltr">
                    مرتبط حالياً: {syncFolder}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={syncFolderInput}
                    onChange={(e) => setSyncFolderInput(e.target.value)}
                    placeholder="C:\Users\...\OneDrive\NexusNotes"
                    dir="ltr"
                    className="flex-1 bg-black/32 border border-white/[0.14] rounded-xl px-3 py-1.5 text-xs text-left text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSyncAction('browse_folder')}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-100 shrink-0"
                  >
                    استعراض
                  </button>
                  <button
                    type="button"
                    disabled={busy || !syncFolderInput.trim()}
                    onClick={() => handleSyncAction('set_folder')}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 text-xs font-extrabold shrink-0"
                  >
                    ربط ومزامنة
                  </button>
                </div>

                {syncFolder && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSyncAction('sync_now')}
                    className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-extrabold transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                    <span>مزامنة ثنائية الاتجاه الآن</span>
                  </button>
                )}
              </div>

              {/* Portable Snapshot Sync (.nexus-notes.json) */}
              <div className="rounded-xl border border-white/[0.14] bg-white/[0.02] p-3.5 space-y-2.5">
                <h4 className="text-xs font-extrabold text-white">
                  مزامنة عبر ملف لقطة محمول (.nexus-notes.json)
                </h4>
                <p className="text-[11px] text-slate-400">
                  انقل ملاحظاتك أو ادمج التعديلات بين جهازين أو متصفحين بدون فقدان أي صفحة أو قاعدة بيانات.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportSyncSnapshot}
                    className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.14] text-xs font-bold text-slate-100"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-300" />
                    <span>تصدير لقطة مزامنة (.json)</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleImportSyncSnapshot}
                    className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.14] text-xs font-bold text-slate-100"
                  >
                    <Upload className="w-3.5 h-3.5 text-emerald-300" />
                    <span>دمج لقطة مزامنة (.json)</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
