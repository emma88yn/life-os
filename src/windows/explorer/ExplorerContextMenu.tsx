import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ClipboardPaste,
  Copy,
  Edit3,
  ExternalLink,
  FilePlus2,
  FolderOpen,
  FolderPlus,
  Info,
  Link2,
  Pin,
  PinOff,
  PlusSquare,
  RotateCw,
  Scissors,
  Trash2,
} from 'lucide-react';
import type { ExplorerEntry } from '../../types/nexus.ts';

export interface ExplorerContextMenuState {
  x: number;
  y: number;
  targetEntry: ExplorerEntry | null;
}

interface ExplorerContextMenuProps {
  menu: ExplorerContextMenuState;
  canPaste: boolean;
  canCreateHere: boolean;
  isPinnedTarget: boolean;
  onClose: () => void;
  onOpen: (entry: ExplorerEntry) => void;
  onOpenInNewTab: (entry: ExplorerEntry) => void;
  onOpenExternal: (entry: ExplorerEntry) => void;
  onTogglePin: (entry: ExplorerEntry) => void;
  onCut: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onCopyPath: (path: string) => void;
  onRename: (entry: ExplorerEntry) => void;
  onDelete: () => void;
  onRevealInSystem: (path: string) => void;
  onShowProperties: (path: string) => void;
  onCreateFolder: () => void;
  onCreateTextFile: () => void;
  onRefresh: () => void;
  currentPath: string;
}

export const ExplorerContextMenu: React.FC<ExplorerContextMenuProps> = ({
  menu,
  canPaste,
  canCreateHere,
  isPinnedTarget,
  onClose,
  onOpen,
  onOpenInNewTab,
  onOpenExternal,
  onTogglePin,
  onCut,
  onCopy,
  onPaste,
  onCopyPath,
  onRename,
  onDelete,
  onRevealInSystem,
  onShowProperties,
  onCreateFolder,
  onCreateTextFile,
  onRefresh,
  currentPath,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ left: menu.x, top: menu.y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 12;
    const left = Math.min(menu.x, Math.max(pad, window.innerWidth - rect.width - pad));
    const top = Math.min(menu.y, Math.max(pad, window.innerHeight - rect.height - pad));
    setPos({ left, top });
  }, [menu.x, menu.y]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('mousedown', onPointerDown, true);
    return () => window.removeEventListener('mousedown', onPointerDown, true);
  }, [onClose]);

  const entry = menu.targetEntry;
  const runAndClose = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <div
      ref={ref}
      data-testid="explorer-context-menu"
      style={{ left: pos.left, top: pos.top }}
      className="fixed z-[110] w-60 rounded-xl bg-zinc-900/94 backdrop-blur-2xl border border-white/15 shadow-2xl p-1.5 text-[12px] text-zinc-100 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {entry ? (
        <>
          {/* Windows 11 Quick Action Icon Row */}
          <div className="flex items-center justify-around gap-1 pb-1.5 mb-1 border-b border-white/10">
            <button
              type="button"
              onClick={() => runAndClose(onCut)}
              aria-label="قص (Ctrl+X)"
              className="flex-1 h-8 rounded-lg flex items-center justify-center hover:bg-white/12 text-zinc-200 transition-colors cursor-pointer"
            >
              <Scissors className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => runAndClose(onCopy)}
              aria-label="نسخ (Ctrl+C)"
              className="flex-1 h-8 rounded-lg flex items-center justify-center hover:bg-white/12 text-zinc-200 transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => runAndClose(() => onRename(entry))}
              aria-label="إعادة تسمية (F2)"
              className="flex-1 h-8 rounded-lg flex items-center justify-center hover:bg-white/12 text-zinc-200 transition-colors cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => runAndClose(onDelete)}
              aria-label="حذف (Delete)"
              className="flex-1 h-8 rounded-lg flex items-center justify-center hover:bg-rose-500/20 text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <MenuItem
            icon={<FolderOpen className="w-4 h-4 text-zinc-300" />}
            label="فتح"
            shortcut="Enter"
            bold
            onClick={() => runAndClose(() => onOpen(entry))}
          />

          {entry.isDirectory && (
            <MenuItem
              icon={<PlusSquare className="w-4 h-4 text-zinc-300" />}
              label="فتح في تبويب جديد"
              onClick={() => runAndClose(() => onOpenInNewTab(entry))}
            />
          )}

          {!entry.isDirectory && (
            <MenuItem
              icon={<ExternalLink className="w-4 h-4 text-zinc-300" />}
              label="فتح بالتطبيق الافتراضي"
              onClick={() => runAndClose(() => onOpenExternal(entry))}
            />
          )}

          {entry.isDirectory && (
            <MenuItem
              icon={
                isPinnedTarget ? (
                  <PinOff className="w-4 h-4 text-zinc-300" />
                ) : (
                  <Pin className="w-4 h-4 text-zinc-300" />
                )
              }
              label={isPinnedTarget ? 'إلغاء التثبيت من الوصول السريع' : 'تثبيت في الوصول السريع'}
              onClick={() => runAndClose(() => onTogglePin(entry))}
            />
          )}

          <div className="my-1 border-t border-white/10" />

          {canPaste && entry.isDirectory && (
            <MenuItem
              icon={<ClipboardPaste className="w-4 h-4 text-zinc-300" />}
              label="لصق داخل هذا المجلد"
              onClick={() => runAndClose(onPaste)}
            />
          )}

          <MenuItem
            icon={<Link2 className="w-4 h-4 text-zinc-300" />}
            label="نسخ كمسار"
            onClick={() => runAndClose(() => onCopyPath(entry.path))}
          />

          <MenuItem
            icon={<FolderOpen className="w-4 h-4 text-zinc-300" />}
            label="إظهار في مستكشف النظام"
            onClick={() => runAndClose(() => onRevealInSystem(entry.path))}
          />

          <div className="my-1 border-t border-white/10" />

          <MenuItem
            icon={<Info className="w-4 h-4 text-zinc-300" />}
            label="الخصائص"
            shortcut="Alt+Enter"
            onClick={() => runAndClose(() => onShowProperties(entry.path))}
          />
        </>
      ) : (
        <>
          <MenuItem
            icon={<RotateCw className="w-4 h-4 text-zinc-300" />}
            label="تحديث"
            shortcut="F5"
            onClick={() => runAndClose(onRefresh)}
          />
          {canCreateHere && (
            <>
              <div className="my-1 border-t border-white/10" />
              <MenuItem
                icon={<FolderPlus className="w-4 h-4 text-amber-300/90" />}
                label="مجلد جديد"
                onClick={() => runAndClose(onCreateFolder)}
              />
              <MenuItem
                icon={<FilePlus2 className="w-4 h-4 text-zinc-300" />}
                label="ملف نصي جديد"
                onClick={() => runAndClose(onCreateTextFile)}
              />
            </>
          )}
          {canCreateHere && (
            <>
              <div className="my-1 border-t border-white/10" />
              <MenuItem
                icon={<ClipboardPaste className="w-4 h-4 text-zinc-300" />}
                label="لصق"
                shortcut="Ctrl+V"
                disabled={!canPaste}
                onClick={() => runAndClose(onPaste)}
              />
            </>
          )}
          {currentPath !== 'THIS_PC' && (
            <>
              <div className="my-1 border-t border-white/10" />
              <MenuItem
                icon={<FolderOpen className="w-4 h-4 text-zinc-300" />}
                label="إظهار المجلد في مستكشف النظام"
                onClick={() => runAndClose(() => onRevealInSystem(currentPath))}
              />
              <MenuItem
                icon={<Info className="w-4 h-4 text-zinc-300" />}
                label="خصائص المجلد"
                onClick={() => runAndClose(() => onShowProperties(currentPath))}
              />
            </>
          )}
        </>
      )}
    </div>
  );
};

const MenuItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  bold?: boolean;
  disabled?: boolean;
  onClick: () => void;
}> = ({ icon, label, shortcut, bold, disabled, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`w-full h-8 px-2.5 rounded-lg flex items-center justify-between gap-2 text-right transition-colors ${
      disabled
        ? 'opacity-40 cursor-not-allowed'
        : 'hover:bg-white/12 cursor-pointer'
    }`}
  >
    <span className="flex items-center gap-2.5 min-w-0">
      <span className="shrink-0">{icon}</span>
      <span className={`truncate ${bold ? 'font-semibold text-white' : 'text-zinc-200'}`}>
        {label}
      </span>
    </span>
    {shortcut && (
      <span className="text-[10px] text-zinc-400 font-mono shrink-0" dir="ltr">
        {shortcut}
      </span>
    )}
  </button>
);
