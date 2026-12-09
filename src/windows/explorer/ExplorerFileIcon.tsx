import React, { useEffect, useState } from 'react';
import {
  File,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  HardDrive,
  Terminal,
} from 'lucide-react';
import type { ExplorerEntry, ExplorerFileCategory } from '../../types/nexus.ts';
import {
  buildExplorerFileUrl,
  buildExplorerVideoThumbUrl,
} from '../../utils/nativeBridge.ts';

interface ExplorerFileIconProps {
  entry: Pick<ExplorerEntry, 'path' | 'name' | 'isDirectory' | 'category' | 'extension'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showThumbnail?: boolean;
  className?: string;
}

const ICON_SIZE_CLASSES: Record<NonNullable<ExplorerFileIconProps['size']>, string> = {
  xs: 'w-4 h-4',
  sm: 'w-5 h-5',
  md: 'w-10 h-10',
  lg: 'w-14 h-14',
  xl: 'w-20 h-20',
};

const THUMB_FRAME_CLASSES: Record<NonNullable<ExplorerFileIconProps['size']>, string> = {
  xs: 'w-4 h-4 rounded',
  sm: 'w-5 h-5 rounded',
  md: 'w-14 h-12 rounded-lg',
  lg: 'w-24 h-20 rounded-xl',
  xl: 'w-36 h-28 rounded-xl',
};

export function getCategoryIconColor(category: ExplorerFileCategory, isDirectory: boolean): string {
  if (isDirectory || category === 'folder') return 'text-amber-300/90';
  switch (category) {
    case 'image':
      return 'text-sky-300/90';
    case 'video':
      return 'text-violet-300/90';
    case 'audio':
      return 'text-emerald-300/90';
    case 'pdf':
      return 'text-rose-300/90';
    case 'code':
      return 'text-cyan-300/90';
    case 'archive':
      return 'text-orange-300/90';
    case 'document':
      return 'text-blue-300/90';
    case 'text':
      return 'text-zinc-200/90';
    case 'executable':
      return 'text-teal-300/90';
    default:
      return 'text-zinc-400';
  }
}

export const ExplorerFileIcon: React.FC<ExplorerFileIconProps> = React.memo(
  ({ entry, size = 'sm', showThumbnail = false, className = '' }) => {
    const [thumbFailed, setThumbFailed] = useState(false);

    useEffect(() => {
      setThumbFailed(false);
    }, [entry.path]);

    const canShowThumb =
      showThumbnail &&
      !entry.isDirectory &&
      !thumbFailed &&
      (entry.category === 'image' || entry.category === 'video');

    if (canShowThumb) {
      const thumbUrl =
        entry.category === 'image'
          ? buildExplorerFileUrl(entry.path)
          : buildExplorerVideoThumbUrl(entry.path);
      return (
        <div
          className={`relative overflow-hidden bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0 ${THUMB_FRAME_CLASSES[size]} ${className}`}
        >
          <img
            src={thumbUrl}
            alt={entry.name}
            loading="lazy"
            decoding="async"
            onError={() => setThumbFailed(true)}
            className="w-full h-full object-cover"
          />
          {entry.category === 'video' && (
            <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/70 text-[9px] font-semibold text-zinc-100 leading-none">
              فيديو
            </span>
          )}
        </div>
      );
    }

    const iconClass = `${ICON_SIZE_CLASSES[size]} ${getCategoryIconColor(
      entry.category,
      entry.isDirectory
    )} shrink-0 ${className}`;

    if (entry.isDirectory || entry.category === 'folder') {
      return <Folder className={iconClass} fill="currentColor" fillOpacity={0.22} />;
    }

    switch (entry.category) {
      case 'image':
        return <FileImage className={iconClass} />;
      case 'video':
        return <FileVideo className={iconClass} />;
      case 'audio':
        return <FileAudio className={iconClass} />;
      case 'pdf':
        return <FileText className={iconClass} />;
      case 'code':
        return <FileCode2 className={iconClass} />;
      case 'archive':
        return <FileArchive className={iconClass} />;
      case 'document':
        return entry.extension === '.xlsx' || entry.extension === '.xls' || entry.extension === '.csv' ? (
          <FileSpreadsheet className={iconClass} />
        ) : (
          <FileText className={iconClass} />
        );
      case 'text':
        return <FileText className={iconClass} />;
      case 'executable':
        return <Terminal className={iconClass} />;
      default:
        return <File className={iconClass} />;
    }
  }
);

ExplorerFileIcon.displayName = 'ExplorerFileIcon';

export const ExplorerDriveIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <HardDrive className={`${className} text-zinc-300 shrink-0`} />
);
