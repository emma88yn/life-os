import React, { useEffect, useState } from 'react';
import { Copy, FolderOpen, X } from 'lucide-react';
import type { ExplorerPropertiesInfo } from '../../types/nexus.ts';
import {
  formatExplorerBytes,
  formatExplorerDate,
} from '../../utils/nexusLogic.ts';
import { fetchExplorerProperties, revealFileInExplorer } from '../../utils/nativeBridge.ts';
import { ExplorerFileIcon } from './ExplorerFileIcon.tsx';

interface ExplorerPropertiesModalProps {
  targetPath: string;
  onClose: () => void;
  onCopyPath: (path: string) => void;
}

export const ExplorerPropertiesModal: React.FC<ExplorerPropertiesModalProps> = ({
  targetPath,
  onClose,
  onCopyPath,
}) => {
  const [info, setInfo] = useState<ExplorerPropertiesInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchExplorerProperties(targetPath)
      .then((res) => {
        if (!active) return;
        setInfo(res);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل الخصائص');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [targetPath]);

  return (
    <div
      data-testid="explorer-properties-modal"
      className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] rounded-2xl bg-zinc-900/92 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-11 px-4 flex items-center justify-between border-b border-white/10">
          <h2 className="text-[13px] font-bold truncate">
            خصائص: {info?.name || targetPath.split(/[\\/]/).filter(Boolean).pop() || targetPath}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الخصائص"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {loading ? (
            <div className="py-10 space-y-3">
              <div className="h-4 w-2/3 rounded bg-white/10 animate-pulse" />
              <div className="h-3 w-full rounded bg-white/10 animate-pulse" />
              <div className="h-3 w-5/6 rounded bg-white/10 animate-pulse" />
            </div>
          ) : error ? (
            <p className="text-[12.5px] text-rose-300 py-6 text-center">{error}</p>
          ) : info ? (
            <>
              <div className="flex items-center gap-3.5 pb-4 border-b border-white/10">
                <div className="w-14 h-14 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                  <ExplorerFileIcon entry={info} size="md" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-bold text-zinc-100 break-words">{info.name}</p>
                  <p className="text-[11.5px] text-zinc-400 mt-0.5">{info.typeLabel}</p>
                </div>
              </div>

              <div className="space-y-2.5 text-[12px]">
                <div className="grid grid-cols-[110px_1fr] gap-2 items-start">
                  <span className="text-zinc-400">نوع العنصر:</span>
                  <span className="text-zinc-200">{info.typeLabel}</span>
                </div>
                <div className="grid grid-cols-[110px_1fr] gap-2 items-start">
                  <span className="text-zinc-400">الموقع:</span>
                  <div className="flex items-start gap-1.5 min-w-0">
                    <span dir="ltr" className="text-[11px] font-mono text-zinc-200 break-all flex-1">
                      {info.parentPath || info.path}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopyPath(info.path)}
                      aria-label="نسخ المسار"
                      className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-[110px_1fr] gap-2 items-start">
                  <span className="text-zinc-400">الحجم:</span>
                  <span className="text-zinc-200 tabular-nums inline-flex items-center gap-1.5 flex-wrap">
                    <span dir="ltr">{formatExplorerBytes(info.size)}</span>
                    <span className="text-zinc-400">({info.size.toLocaleString('en-US')} بايت)</span>
                  </span>
                </div>
                {info.isDirectory && (
                  <div className="grid grid-cols-[110px_1fr] gap-2 items-start">
                    <span className="text-zinc-400">المحتويات:</span>
                    <span className="text-zinc-200 tabular-nums">
                      {(info.containsFiles ?? 0).toLocaleString('en-US')} ملف،{' '}
                      {(info.containsFolders ?? 0).toLocaleString('en-US')} مجلد
                      {info.truncated ? ' (+)' : ''}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-white/10 space-y-2 text-[12px]">
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <span className="text-zinc-400">تاريخ الإنشاء:</span>
                  <span dir="ltr" className="text-zinc-200 tabular-nums text-right">
                    {formatExplorerDate(info.createdAt)}
                  </span>
                </div>
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <span className="text-zinc-400">تاريخ التعديل:</span>
                  <span dir="ltr" className="text-zinc-200 tabular-nums text-right">
                    {formatExplorerDate(info.modifiedAt)}
                  </span>
                </div>
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <span className="text-zinc-400">آخر وصول:</span>
                  <span dir="ltr" className="text-zinc-200 tabular-nums text-right">
                    {formatExplorerDate(info.accessedAt)}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 grid grid-cols-[110px_1fr] gap-2 text-[12px]">
                <span className="text-zinc-400">السمات:</span>
                <div className="flex items-center gap-4 text-zinc-300">
                  <span>{info.readonly ? '☑ للقراءة فقط' : '☐ للقراءة فقط'}</span>
                  <span>{info.hidden ? '☑ مخفي' : '☐ مخفي'}</span>
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="px-4 py-3 border-t border-white/10 bg-black/20 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              void revealFileInExplorer(targetPath);
            }}
            className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11.5px] text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>إظهار في مستكشف النظام</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-5 rounded-lg bg-zinc-200 hover:bg-white text-zinc-950 text-[12px] font-semibold transition-colors cursor-pointer"
          >
            موافق
          </button>
        </div>
      </div>
    </div>
  );
};
