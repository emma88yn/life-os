import React, { useState, useEffect, useMemo } from 'react';
import {
  Palette,
  LayoutGrid,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  X,
  Download,
  Upload,
  RotateCcw,
  FolderOpen,
  Maximize,
  HardDrive,
  CheckCircle2,
  RefreshCw,
  Save,
  Image as ImageIcon,
  BookOpen,
  Film,
  Music,
  Pencil,
  GripVertical,
  Monitor,
  Power,
  Layers,
  Camera,
  SlidersHorizontal,
  FolderPlus,
  ChevronDown,
  ChevronUp,
  Check,
  Images,
  Home,
  FileText,
  CheckSquare,
  Feather,
} from 'lucide-react';
import type {
  AlbumGridDensity,
  CustomWindowType,
  DesignConfig,
  DesktopShellConfig,
  DesktopShellStatus,
  NexusDatabase,
  SettingsTabId,
  WatchedCategory,
  WatchedFoldersConfig,
  WindowConfigItem,
} from '../../types/nexus.ts';
import { NexusLogo } from '../../shared/NexusLogo.tsx';
import {
  applyHomeLayoutPreset,
  CINEMATIC_WALLPAPERS,
  countMediaInCustomVirtualAlbum,
  createCustomVirtualAlbum,
  createCustomWindowConfig,
  DEFAULT_DESIGN_CONFIG,
  DEFAULT_DESKTOP_SHELL_CONFIG,
  DEFAULT_WINDOWS,
  deleteCustomVirtualAlbum,
  mergeDesignWithTheme,
  normalizeAlbumConfig,
  renameCustomVirtualAlbum,
  reorderWindowsByDrag,
  reorderWindowsList,
  resolveSnapshotSaveDir,
  sanitizeExternalHttpUrl,
  THEME_PRESETS,
  toggleAlbumFolderHiddenFromAll,
  toggleAlbumFolderHiddenFromBar,
  toggleCustomVirtualAlbumHidden,
  updateWindowMosaicLayout,
} from '../../utils/nexusLogic.ts';
import {
  applyWindowsSystemFont,
  fetchActiveVaultConfig,
  fetchDesktopShellStatus,
  fetchFileAssociationStatus,
  fetchSnapshotSettings,
  fetchWatchedFolders,
  fetchWindowsSystemFontStatus,
  openVaultFolderOnComputer,
  pickAnyComputerFolder,
  pickComputerVaultFolder,
  pickFilesFromBrowser,
  reapplyDesktopShellBounds,
  registerSystemFileAssociations,
  rescanWatchedFolders,
  revealFileInExplorer,
  saveDesktopShellConfig,
  setComputerVaultPath,
  setWindowsStartupEnabled,
  updateWatchedFolderAction,
  type FileAssociationStatus,
  type WindowsSystemFontStatus,
} from '../../utils/nativeBridge.ts';

export type { SettingsTabId };

interface AdminDesignModalProps {
  isOpen: boolean;
  initialTab?: SettingsTabId;
  db: NexusDatabase;
  onUpdateDb: (updater: (prev: NexusDatabase) => NexusDatabase) => void;
  onClose: () => void;
  onToggleTrueFullscreen: () => void;
  onSyncVault?: () => void;
  onShowToast?: (message: string) => void;
  desktopShellStatus?: DesktopShellStatus;
  onDesktopShellStatusChange?: (status: DesktopShellStatus) => void;
}

const CUSTOM_WINDOW_TEMPLATES: {
  type: CustomWindowType;
  label: string;
  desc: string;
  defaultColor: string;
}[] = [
  {
    type: 'iframe',
    label: 'موقع أو تطبيق ويب مدمج',
    desc: 'دمج أي موقع أو خدمة ويب أو خادم محلي داخل نافذة مستقلة',
    defaultColor: '#e4e4e7',
  },
  {
    type: 'checklist',
    label: 'قائمة مهام أو عادات',
    desc: 'قائمة مراجعة سريعة لمشروع مستقل أو متابعة يومية',
    defaultColor: '#e4e4e7',
  },
  {
    type: 'scratchpad',
    label: 'مفكرة سريعة أو مسودة',
    desc: 'مساحة كتابة حرة لتدوين الأفكار والملاحظات الفورية',
    defaultColor: '#e4e4e7',
  },
  {
    type: 'launchpad',
    label: 'منصة اختصارات وروابط',
    desc: 'أزرار سريعة لفتح مواقعك أو مجلدات جهازك بضغطة واحدة',
    defaultColor: '#e4e4e7',
  },
  {
    type: 'pomodoro',
    label: 'مؤقت تركيز (بومودورو)',
    desc: 'مؤقت عد تنازلي لإدارة جلسات العمل والقراءة العميقة',
    defaultColor: '#e4e4e7',
  },
  {
    type: 'tracker',
    label: 'متتبع مالي أو رقمي',
    desc: 'جدول منظم لتسجيل المصاريف أو الأرقام مع حساب المجموع',
    defaultColor: '#e4e4e7',
  },
  {
    type: 'custom_html',
    label: 'أداة مخصصة (HTML / JS)',
    desc: 'اكتب أو الصق أي كود لبناء أداة خاصة بك داخل النظام',
    defaultColor: '#e4e4e7',
  },
];

const SIMPLE_SIZE_PRESETS: {
  id: 'normal' | 'wide' | 'tall' | 'full';
  label: string;
  cols: 4 | 8 | 12;
  rows: 1 | 2;
}[] = [
  { id: 'normal', label: 'عادي', cols: 4, rows: 1 },
  { id: 'wide', label: 'عريض', cols: 8, rows: 1 },
  { id: 'tall', label: 'طويل', cols: 4, rows: 2 },
  { id: 'full', label: 'كامل العرض', cols: 12, rows: 1 },
];

function getFriendlySizeLabel(cols: number, rows: number): string {
  if (cols >= 12) return 'كامل العرض';
  if (cols >= 7) return rows >= 2 ? 'كبير' : 'عريض';
  if (rows >= 2) return 'طويل';
  return 'عادي';
}

const SwitchToggle: React.FC<{
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  testId?: string;
}> = ({ checked, disabled, onChange, ariaLabel, testId }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    data-testid={testId}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-40 ${
      checked
        ? 'bg-white border-white'
        : 'bg-white/[0.08] border-white/[0.12] hover:bg-white/[0.14]'
    }`}
  >
    <span
      className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
        checked ? '-translate-x-4 bg-zinc-950' : '-translate-x-0.5 bg-zinc-300'
      }`}
    />
  </button>
);

export const AdminDesignModal: React.FC<AdminDesignModalProps> = ({
  isOpen,
  initialTab = 'home',
  db,
  onUpdateDb,
  onClose,
  onToggleTrueFullscreen,
  onSyncVault,
  onShowToast,
  desktopShellStatus,
  onDesktopShellStatusChange,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [newWinTitle, setNewWinTitle] = useState('');
  const [newWinType, setNewWinType] = useState<CustomWindowType>('checklist');
  const [newWinColor, setNewWinColor] = useState('#e4e4e7');
  const [newWinSpan, setNewWinSpan] = useState<1 | 2 | 3>(1);
  const [newWinUrl, setNewWinUrl] = useState('https://ar.wikipedia.org');
  const [showAdvancedLayout, setShowAdvancedLayout] = useState(false);

  const [newVirtualAlbumName, setNewVirtualAlbumName] = useState('');
  const [renamingAlbumId, setRenamingAlbumId] = useState<string | null>(null);
  const [renamingAlbumText, setRenamingAlbumText] = useState('');

  const [customPathInput, setCustomPathInput] = useState<string>(db.vaultPath || '');
  const [vaultStatusMsg, setVaultStatusMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [isUpdatingVault, setIsUpdatingVault] = useState(false);

  const [watchedFolders, setWatchedFolders] = useState<WatchedFoldersConfig>({
    media_folders: [],
    books_folders: [],
    tv_folders: [],
    music_folders: [],
  });
  const [newFolderInputs, setNewFolderInputs] = useState<Record<WatchedCategory, string>>({
    media: '',
    books: '',
    tv: '',
    music: '',
  });
  const [editingFolderTarget, setEditingFolderTarget] = useState<{
    category: WatchedCategory;
    oldPath: string;
    nextPath: string;
  } | null>(null);
  const [foldersStatusMsg, setFoldersStatusMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [isUpdatingFolders, setIsUpdatingFolders] = useState(false);

  const [selectedLayoutWinId, setSelectedLayoutWinId] = useState<string>(
    db.windows[0]?.id || 'win-series'
  );
  const [modalDragSourceId, setModalDragSourceId] = useState<string | null>(null);
  const [showAddWindowForm, setShowAddWindowForm] = useState(false);

  const [shellStatus, setShellStatus] = useState<DesktopShellStatus>(
    desktopShellStatus || {
      config: { ...DEFAULT_DESKTOP_SHELL_CONFIG },
      platform: 'web',
      isNativeDesktop: false,
      isWindows: false,
      startupSupported: false,
      startupRegistered: false,
      wallpaperAvailable: false,
      currentLayer: 'desktop',
    }
  );
  const [shellStatusMsg, setShellStatusMsg] = useState<string | null>(null);
  const [isUpdatingShell, setIsUpdatingShell] = useState(false);
  const [fileAssocStatus, setFileAssocStatus] = useState<FileAssociationStatus | null>(null);
  const [isRegisteringAssoc, setIsRegisteringAssoc] = useState(false);
  const [assocStatusMsg, setAssocStatusMsg] = useState<string | null>(null);
  const [winFontStatus, setWinFontStatus] = useState<WindowsSystemFontStatus | null>(null);
  const [isUpdatingWinFont, setIsUpdatingWinFont] = useState(false);
  const [winFontMsg, setWinFontMsg] = useState<string | null>(null);
  const [defaultSnapshotDir, setDefaultSnapshotDir] = useState<string>('');
  const [snapshotDirInput, setSnapshotDirInput] = useState<string>(db.videoSnapshotDir || '');
  const [isPickingSnapshotDir, setIsPickingSnapshotDir] = useState(false);
  const [snapshotStatusMsg, setSnapshotStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (desktopShellStatus) {
      setShellStatus(desktopShellStatus);
    }
  }, [desktopShellStatus]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (db.vaultPath) {
      setCustomPathInput(db.vaultPath);
    }
  }, [db.vaultPath]);

  useEffect(() => {
    setSnapshotDirInput(db.videoSnapshotDir || '');
  }, [db.videoSnapshotDir]);

  useEffect(() => {
    if (!isOpen) return;
    fetchActiveVaultConfig().then((cfg) => {
      if (cfg?.vaultPath) {
        setCustomPathInput(cfg.vaultPath);
        if (db.vaultPath !== cfg.vaultPath) {
          onUpdateDb((prev) => ({
            ...prev,
            vaultPath: cfg.vaultPath,
            vaultLabel: cfg.rootLabel || prev.vaultLabel || 'Life_OS',
          }));
        }
      }
    });
    fetchSnapshotSettings().then((cfg) => {
      if (cfg?.defaultDir) {
        setDefaultSnapshotDir(cfg.defaultDir);
      }
    });
    fetchWatchedFolders().then((res) => {
      if (res?.watched) {
        setWatchedFolders(res.watched);
      }
    });
    fetchDesktopShellStatus().then((status) => {
      if (status) {
        setShellStatus(status);
        onDesktopShellStatusChange?.(status);
      }
    });
    fetchFileAssociationStatus().then((assoc) => {
      if (assoc) {
        setFileAssocStatus(assoc);
      }
    });
    fetchWindowsSystemFontStatus().then((fontSt) => {
      if (fontSt) {
        setWinFontStatus(fontSt);
      }
    });
  }, [isOpen]);

  const albumConfig = useMemo(() => normalizeAlbumConfig(db.albumConfig), [db.albumConfig]);

  const diskAlbumFolders = useMemo(() => {
    const counts = new Map<string, { total: number; photos: number; videos: number }>();
    for (const item of db.mediaItems || []) {
      const folder = (item.folder || '').trim() || 'عام';
      const entry = counts.get(folder) || { total: 0, photos: 0, videos: 0 };
      entry.total += 1;
      if (item.mediaType === 'video') entry.videos += 1;
      else entry.photos += 1;
      counts.set(folder, entry);
    }
    return Array.from(counts.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'ar'));
  }, [db.mediaItems]);

  const handleRegisterFileAssociations = async (openSettings: boolean) => {
    setIsRegisteringAssoc(true);
    try {
      const res = await registerSystemFileAssociations(openSettings);
      setFileAssocStatus(res);
      const msg = res.message || 'تم تسجيل NEXUS كمُشغّل افتراضي مقترح في ويندوز';
      setAssocStatusMsg(msg);
      onShowToast?.(msg);
    } finally {
      setIsRegisteringAssoc(false);
    }
  };

  const handleWindowsSystemFontAction = async (action: 'apply' | 'restore') => {
    setIsUpdatingWinFont(true);
    try {
      const res = await applyWindowsSystemFont(action);
      setWinFontStatus(res);
      const msg =
        res.message ||
        (action === 'apply'
          ? 'تم تطبيق خط ثمانية على النظام'
          : 'تمت استعادة خط ويندوز الأصلي');
      setWinFontMsg(msg);
      onShowToast?.(msg);
    } finally {
      setIsUpdatingWinFont(false);
    }
  };

  const handleDesktopShellPatch = async (patch: Partial<DesktopShellConfig>) => {
    setIsUpdatingShell(true);
    try {
      const nextStatus = await saveDesktopShellConfig(patch);
      setShellStatus(nextStatus);
      onDesktopShellStatusChange?.(nextStatus);
      onUpdateDb((prev) => ({
        ...prev,
        design: {
          ...prev.design,
          desktopShellMode: nextStatus.config.enabled,
          desktopGlassOpacity: nextStatus.config.widgetOpacity,
          syncWindowsWallpaper: nextStatus.config.syncWindowsWallpaper,
        },
      }));
      if (nextStatus.message) {
        setShellStatusMsg(nextStatus.message);
        onShowToast?.(nextStatus.message);
      }
    } finally {
      setIsUpdatingShell(false);
    }
  };

  const handleToggleWindowsStartup = async (enabled: boolean) => {
    setIsUpdatingShell(true);
    try {
      const nextStatus = await setWindowsStartupEnabled(enabled);
      setShellStatus(nextStatus);
      onDesktopShellStatusChange?.(nextStatus);
      if (nextStatus.message) {
        setShellStatusMsg(nextStatus.message);
        onShowToast?.(nextStatus.message);
      }
    } finally {
      setIsUpdatingShell(false);
    }
  };

  if (!isOpen) return null;

  const { design, windows } = db;

  const applyReconcileResponseToState = (res: {
    success: boolean;
    watched?: WatchedFoldersConfig;
    mediaItems?: NexusDatabase['mediaItems'];
    books?: NexusDatabase['books'];
    tvEpisodes?: NexusDatabase['tvEpisodes'];
    audioTracks?: NexusDatabase['audioTracks'];
    message: string;
  }) => {
    if (res.watched) {
      setWatchedFolders(res.watched);
    }
    if (res.success) {
      onUpdateDb((prev) => ({
        ...prev,
        mediaItems: res.mediaItems ?? prev.mediaItems,
        books: res.books ?? prev.books,
        tvEpisodes: res.tvEpisodes ?? prev.tvEpisodes,
        audioTracks: res.audioTracks ?? prev.audioTracks,
      }));
      setFoldersStatusMsg({ text: res.message, isError: false });
      onShowToast?.(res.message);
    } else if (res.message) {
      setFoldersStatusMsg({ text: res.message, isError: true });
    }
  };

  const handleWatchedFolderAction = async (params: {
    category: WatchedCategory;
    action: 'add' | 'remove' | 'replace' | 'browse_add' | 'browse_replace';
    folderPath?: string;
    oldFolderPath?: string;
  }) => {
    setIsUpdatingFolders(true);
    setFoldersStatusMsg(null);
    try {
      const res = await updateWatchedFolderAction({
        ...params,
        database: db,
      });
      applyReconcileResponseToState(res);
      if (res.success) {
        if (params.action === 'add' || params.action === 'browse_add') {
          setNewFolderInputs((prev) => ({ ...prev, [params.category]: '' }));
        }
        if (params.action === 'replace' || params.action === 'browse_replace') {
          setEditingFolderTarget(null);
        }
      }
    } finally {
      setIsUpdatingFolders(false);
    }
  };

  const handleRescanCategoryNow = async (category: WatchedCategory | 'all') => {
    setIsUpdatingFolders(true);
    setFoldersStatusMsg(null);
    try {
      const res = await rescanWatchedFolders(category, db);
      applyReconcileResponseToState(res);
    } finally {
      setIsUpdatingFolders(false);
    }
  };

  const handleApplyVaultPath = async (mode: 'auto' | 'load' | 'save') => {
    const target = (customPathInput || db.vaultPath || '').trim();
    if (!target) {
      setVaultStatusMsg({ text: 'يرجى كتابة أو لصق مسار المجلد أولاً', isError: true });
      return;
    }
    setIsUpdatingVault(true);
    setVaultStatusMsg(null);
    try {
      const res = await setComputerVaultPath(target, db, mode);
      if (res.success) {
        if (res.database) {
          onUpdateDb(() => res.database!);
        } else {
          onUpdateDb((prev) => ({
            ...prev,
            vaultPath: res.vaultPath,
            vaultLabel: res.rootLabel || 'Life_OS',
          }));
        }
        setCustomPathInput(res.vaultPath);
        setVaultStatusMsg({ text: res.message, isError: false });
      } else {
        setVaultStatusMsg({ text: res.message, isError: true });
      }
    } finally {
      setIsUpdatingVault(false);
    }
  };

  const handleBrowseComputerFolder = async () => {
    setIsUpdatingVault(true);
    setVaultStatusMsg(null);
    try {
      const res = await pickComputerVaultFolder(db, 'auto');
      if (res.success) {
        if (res.database) {
          onUpdateDb(() => res.database!);
        } else {
          onUpdateDb((prev) => ({
            ...prev,
            vaultPath: res.vaultPath,
            vaultLabel: res.rootLabel || 'Life_OS',
          }));
        }
        setCustomPathInput(res.vaultPath);
        setVaultStatusMsg({ text: res.message, isError: false });
      } else if (res.message) {
        setVaultStatusMsg({ text: res.message, isError: true });
      }
    } finally {
      setIsUpdatingVault(false);
    }
  };

  const updateDesign = (patch: Partial<DesignConfig>) => {
    onUpdateDb((prev) => ({
      ...prev,
      design: { ...prev.design, ...patch },
    }));
  };

  const updateWindows = (nextWindows: WindowConfigItem[]) => {
    onUpdateDb((prev) => ({
      ...prev,
      windows: nextWindows,
    }));
  };

  const handleCreateWindow = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createCustomWindowConfig({
      title: newWinTitle.trim() || 'نافذة جديدة',
      customType: newWinType,
      accentColor: newWinColor,
      colSpan: newWinSpan,
      iframeUrl: newWinType === 'iframe' ? sanitizeExternalHttpUrl(newWinUrl) : newWinUrl,
      existingWindowsCount: windows.length,
    });
    updateWindows([...windows, created]);
    setNewWinTitle('');
  };

  const handleCreateVirtualAlbum = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newVirtualAlbumName.trim();
    if (!cleaned) return;
    const { config: nextCfg, created } = createCustomVirtualAlbum(albumConfig, cleaned);
    if (!created) return;
    onUpdateDb((prev) => ({ ...prev, albumConfig: nextCfg }));
    setNewVirtualAlbumName('');
    onShowToast?.(`تم إنشاء الألبوم المخصص «${created.name}»`);
  };

  const handleSaveRenameVirtualAlbum = (albumId: string) => {
    const cleaned = renamingAlbumText.trim();
    if (!cleaned) {
      setRenamingAlbumId(null);
      return;
    }
    const nextCfg = renameCustomVirtualAlbum(albumConfig, albumId, cleaned);
    onUpdateDb((prev) => ({ ...prev, albumConfig: nextCfg }));
    setRenamingAlbumId(null);
    onShowToast?.('تم تحديث اسم الألبوم المخصص');
  };

  const handleDeleteVirtualAlbum = (albumId: string, name: string) => {
    onUpdateDb((prev) => {
      const res = deleteCustomVirtualAlbum(
        normalizeAlbumConfig(prev.albumConfig),
        prev.mediaItems,
        albumId
      );
      return {
        ...prev,
        albumConfig: res.config,
        mediaItems: res.items,
      };
    });
    onShowToast?.(`تم حذف الألبوم «${name}» مع بقاء جميع ملفاتك على الجهاز`);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NEXUS_Life_OS_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async () => {
    const files = await pickFilesFromBrowser('.json', false, false);
    if (!files[0]) return;
    try {
      const text = await files[0].text();
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        onUpdateDb((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // ignore invalid JSON
    }
  };

  const windowNavItems: {
    id: SettingsTabId;
    label: string;
    Icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'home', label: 'الصفحة الرئيسية', Icon: Home },
    { id: 'album', label: 'الألبوم', Icon: Images },
    { id: 'notes', label: 'الملاحظات', Icon: FileText },
    { id: 'library', label: 'المكتبة', Icon: BookOpen },
    { id: 'series', label: 'المسلسلات', Icon: Film },
    { id: 'music', label: 'الموسيقى', Icon: Music },
    { id: 'planner', label: 'التخطيط والمهام', Icon: CheckSquare },
    { id: 'manga', label: 'القصص والمانجا', Icon: Feather },
  ];

  const generalNavItems: {
    id: SettingsTabId;
    label: string;
    Icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'design', label: 'المظهر والخطوط', Icon: Palette },
    { id: 'system', label: 'النظام والتخزين', Icon: Monitor },
  ];

  const allNavItems = [...windowNavItems, ...generalNavItems];

  const renderWatchedFolderCard = (
    cat: WatchedCategory,
    cfgKey: 'media_folders' | 'books_folders' | 'tv_folders' | 'music_folders',
    title: string,
    placeholder: string,
    Icon: React.FC<{ className?: string }>,
    count: number
  ) => {
    const foldersList = watchedFolders[cfgKey] || [];
    return (
      <div
        data-testid={`settings-watched-${cat}`}
        className="rounded-2xl bg-white/[0.04] border border-white/[0.1] overflow-hidden text-xs"
      >
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon className="w-4 h-4 text-zinc-300" />
            <div>
              <h3 className="text-[13px] font-bold text-white">{title}</h3>
              <p className="text-[11px] text-zinc-400 tabular-nums">
                {foldersList.length} مجلد مرتبط · {count} عنصر
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isUpdatingFolders}
            onClick={() => handleRescanCategoryNow(cat)}
            className="h-8 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isUpdatingFolders ? 'animate-spin' : ''}`} />
            <span>مزامنة الآن</span>
          </button>
        </div>

        <div className="p-4 space-y-3">
          {foldersStatusMsg && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                foldersStatusMsg.isError
                  ? 'bg-rose-950/45 border-rose-500/35 text-rose-200'
                  : 'bg-white/[0.06] border-white/[0.14] text-zinc-100'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{foldersStatusMsg.text}</span>
            </div>
          )}

          {foldersList.length > 0 && (
            <div className="space-y-1.5">
              {foldersList.map((folderPath) => {
                const isEditingThis =
                  editingFolderTarget?.category === cat &&
                  editingFolderTarget?.oldPath === folderPath;
                return (
                  <div
                    key={folderPath}
                    className="px-3 py-2 rounded-xl bg-black/25 border border-white/[0.08] space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <code
                        dir="ltr"
                        className="text-zinc-200 font-mono text-[11px] break-all flex-1"
                      >
                        {folderPath}
                      </code>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isUpdatingFolders}
                          onClick={() =>
                            setEditingFolderTarget(
                              isEditingThis
                                ? null
                                : {
                                    category: cat,
                                    oldPath: folderPath,
                                    nextPath: folderPath,
                                  }
                            )
                          }
                          className="h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-white/[0.15] text-zinc-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>تغيير</span>
                        </button>
                        <button
                          type="button"
                          disabled={isUpdatingFolders}
                          onClick={() =>
                            handleWatchedFolderAction({
                              category: cat,
                              action: 'remove',
                              oldFolderPath: folderPath,
                            })
                          }
                          className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-rose-500/20 text-zinc-300 hover:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>إزالة</span>
                        </button>
                      </div>
                    </div>

                    {isEditingThis && editingFolderTarget && (
                      <div className="flex flex-col sm:flex-row gap-1.5 pt-2 border-t border-white/[0.08]">
                        <input
                          type="text"
                          dir="ltr"
                          value={editingFolderTarget.nextPath}
                          onChange={(e) =>
                            setEditingFolderTarget({
                              ...editingFolderTarget,
                              nextPath: e.target.value,
                            })
                          }
                          aria-label={`تعديل مسار ${folderPath}`}
                          className="flex-1 h-8 bg-black/35 border border-white/20 rounded-md px-2.5 text-xs text-white font-mono focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isUpdatingFolders}
                          onClick={() =>
                            handleWatchedFolderAction({
                              category: cat,
                              action: 'replace',
                              oldFolderPath: folderPath,
                              folderPath: editingFolderTarget.nextPath,
                            })
                          }
                          className="h-8 px-3 rounded-md bg-white text-zinc-950 text-[11px] font-bold cursor-pointer"
                        >
                          حفظ
                        </button>
                        <button
                          type="button"
                          disabled={isUpdatingFolders}
                          onClick={() =>
                            handleWatchedFolderAction({
                              category: cat,
                              action: 'browse_replace',
                              oldFolderPath: folderPath,
                            })
                          }
                          className="h-8 px-2.5 rounded-md bg-white/[0.1] text-zinc-100 text-[11px] font-semibold cursor-pointer"
                        >
                          استعراض...
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingFolderTarget(null)}
                          className="h-8 px-2.5 rounded-md bg-white/[0.05] text-zinc-400 text-[11px] cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-1.5">
            <input
              type="text"
              dir="ltr"
              value={newFolderInputs[cat]}
              onChange={(e) =>
                setNewFolderInputs((prev) => ({
                  ...prev,
                  [cat]: e.target.value,
                }))
              }
              placeholder={placeholder}
              aria-label={`إضافة مسار ${title}`}
              className="flex-1 h-8 bg-white/[0.05] border border-white/[0.1] focus:border-white/30 rounded-lg px-3 text-zinc-100 font-mono text-xs focus:outline-none"
            />
            <button
              type="button"
              disabled={isUpdatingFolders || !newFolderInputs[cat].trim()}
              onClick={() =>
                handleWatchedFolderAction({
                  category: cat,
                  action: 'add',
                  folderPath: newFolderInputs[cat],
                })
              }
              className="h-8 px-3 rounded-lg bg-white/[0.1] hover:bg-white/[0.18] disabled:opacity-35 text-white font-bold text-[11px] inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة</span>
            </button>
            <button
              type="button"
              disabled={isUpdatingFolders}
              onClick={() =>
                handleWatchedFolderAction({
                  category: cat,
                  action: 'browse_add',
                })
              }
              className="h-8 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 font-bold text-[11px] inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>استعراض</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderSnapshotDirCard = () => {
    const activeSnapshotDir = resolveSnapshotSaveDir(
      db.videoSnapshotDir,
      defaultSnapshotDir || 'المستندات (Documents)'
    );
    const hasCustomSnapshotDir = Boolean((db.videoSnapshotDir || '').trim());
    return (
      <div
        data-testid="settings-snapshot-dir-card"
        className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-3.5 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Camera className="w-4 h-4 text-zinc-300" />
            <div>
              <h4 className="font-bold text-white text-[13px]">مسار حفظ لقطات شاشة الفيديو</h4>
              <p className="text-[11px] text-zinc-400">
                تُحفظ لقطات مشغّل الفيديو في المستندات افتراضياً أو في أي مجلد تختاره هنا.
              </p>
            </div>
          </div>
        </div>

        <div className="px-3 py-2 rounded-lg bg-black/25 border border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <span className="text-zinc-400">المجلد الفعلي:</span>
          <code
            dir="ltr"
            data-testid="snapshot-dir-active-path"
            className="text-zinc-100 font-mono text-xs break-all"
          >
            {activeSnapshotDir}
          </code>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            dir="ltr"
            data-testid="snapshot-dir-input"
            value={snapshotDirInput}
            onChange={(e) => setSnapshotDirInput(e.target.value)}
            placeholder={defaultSnapshotDir || 'C:\\Users\\User\\Documents'}
            aria-label="مسار حفظ لقطات شاشة الفيديو"
            className="flex-1 h-9 bg-white/[0.05] border border-white/[0.1] focus:border-white/30 rounded-lg px-3 text-zinc-100 font-mono text-xs focus:outline-none"
          />
          <button
            type="button"
            data-testid="snapshot-dir-save-btn"
            onClick={() => {
              const cleaned = snapshotDirInput.trim();
              onUpdateDb((prev) => ({
                ...prev,
                videoSnapshotDir: cleaned || undefined,
              }));
              const msg = cleaned
                ? `تم تحديث مسار لقطات الشاشة إلى: ${cleaned}`
                : 'تمت استعادة مجلد المستندات';
              setSnapshotStatusMsg(msg);
              onShowToast?.(msg);
            }}
            className="h-9 px-3.5 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 font-bold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ</span>
          </button>
          <button
            type="button"
            disabled={isPickingSnapshotDir}
            onClick={async () => {
              setIsPickingSnapshotDir(true);
              try {
                const picked = await pickAnyComputerFolder('اختر مجلد حفظ لقطات شاشة الفيديو');
                if (picked) {
                  setSnapshotDirInput(picked);
                  onUpdateDb((prev) => ({
                    ...prev,
                    videoSnapshotDir: picked,
                  }));
                  const msg = `تم تعيين مجلد لقطات الشاشة: ${picked}`;
                  setSnapshotStatusMsg(msg);
                  onShowToast?.(msg);
                }
              } finally {
                setIsPickingSnapshotDir(false);
              }
            }}
            className="h-9 px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-zinc-100 font-semibold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>استعراض</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (activeSnapshotDir && activeSnapshotDir !== 'المستندات (Documents)') {
                void revealFileInExplorer(activeSnapshotDir, true);
              }
            }}
            className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.09] text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>فتح المجلد</span>
          </button>
          {hasCustomSnapshotDir && (
            <button
              type="button"
              data-testid="snapshot-dir-reset-btn"
              onClick={() => {
                setSnapshotDirInput('');
                onUpdateDb((prev) => ({
                  ...prev,
                  videoSnapshotDir: undefined,
                }));
                const msg = 'تمت استعادة مجلد المستندات الافتراضي';
                setSnapshotStatusMsg(msg);
                onShowToast?.(msg);
              }}
              className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.09] text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة المستندات</span>
            </button>
          )}
          {snapshotStatusMsg && (
            <span className="text-[11px] text-zinc-300 font-semibold">{snapshotStatusMsg}</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 select-none"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="إعدادات NEXUS"
        data-testid="nexus-settings-modal"
        className="w-full max-w-5xl h-[88vh] max-h-[840px] bg-zinc-900/65 backdrop-blur-2xl border border-white/[0.16] rounded-2xl shadow-[0_28px_80px_-16px_rgba(0,0,0,0.75)] flex flex-col md:flex-row overflow-hidden text-zinc-100"
      >
        {/* Sidebar Navigation (RTL Right) — Per-Window Tabs + General/System */}
        <aside className="w-full md:w-56 shrink-0 bg-black/20 border-b md:border-b-0 md:border-l border-white/[0.1] flex flex-col">
          <div className="h-14 px-4 flex items-center justify-between border-b border-white/[0.09]">
            <div className="flex items-center gap-2.5">
              <NexusLogo size={24} className="rounded-[6px]" />
              <span className="text-[13.5px] font-bold text-white">الإعدادات</span>
            </div>
            <div className="flex items-center gap-1.5">
              <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/[0.12] text-[10px] font-mono text-zinc-300">
                Ctrl+S
              </kbd>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق الإعدادات"
                className="md:hidden p-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-zinc-200 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <nav className="flex md:flex-col gap-1 p-2.5 overflow-x-auto md:overflow-y-auto md:overflow-x-visible flex-1 nexus-hide-scrollbar">
            <div className="hidden md:block px-2.5 pt-1 pb-1 text-[10px] font-bold text-zinc-400 tracking-wide">
              إعدادات النوافذ
            </div>
            {windowNavItems.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`settings-tab-${id}`}
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-white text-zinc-950 font-bold shadow-sm'
                      : 'text-zinc-300 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}

            <div className="hidden md:block px-2.5 pt-3 pb-1 mt-1 border-t border-white/[0.08] text-[10px] font-bold text-zinc-400 tracking-wide">
              المظهر والنظام
            </div>
            {generalNavItems.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`settings-tab-${id}`}
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-white text-zinc-950 font-bold shadow-sm'
                      : 'text-zinc-300 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Subtle Vault Sync Footer */}
          <div className="hidden md:flex flex-col gap-1.5 p-3 border-t border-white/[0.09]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('system');
                onSyncVault?.();
              }}
              aria-label={`قاعدة البيانات النشطة: ${db.vaultLabel || 'Life_OS'}`}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] text-zinc-200 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-1.5 truncate">
                <HardDrive className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="font-mono truncate">{db.vaultLabel || 'Life_OS'}</span>
              </span>
              <RefreshCw className="w-3 h-3 text-zinc-400 shrink-0" />
            </button>
          </div>
        </aside>

        {/* Main Settings Canvas */}
        <div className="flex-1 min-w-0 flex flex-col bg-transparent overflow-hidden">
          {/* Clean Canvas Header */}
          <div className="h-14 px-6 border-b border-white/[0.09] bg-white/[0.02] flex items-center justify-between shrink-0">
            <div>
              <h2 className="text-[14.5px] font-bold text-white">
                {allNavItems.find((n) => n.id === activeTab)?.label}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الإعدادات"
              className="hidden md:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.15] border border-white/[0.12] text-zinc-200 hover:text-white text-[11.5px] font-semibold transition-colors cursor-pointer"
            >
              <span>إغلاق</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* ==================== TAB 1: HOME PAGE LAYOUT ==================== */}
            {activeTab === 'home' && (() => {
              const orderedWindows = windows.slice().sort((a, b) => a.order - b.order);
              const selectedWin =
                orderedWindows.find((w) => w.id === selectedLayoutWinId) ||
                orderedWindows[0] ||
                null;
              const visibleOrdered = orderedWindows.filter((w) => w.visible);
              const selectedCols = selectedWin?.mosaicCols ?? 4;
              const selectedRows = selectedWin?.rowSpan ?? 1;
              const maxStartCol = Math.max(1, 13 - selectedCols);

              return (
                <div className="space-y-6" data-testid="settings-home-layout-studio">
                  {/* Quick Layout Presets */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-zinc-400">
                      اضغط على أي نافذة لتعديل حجمها أو اسحبها في المعاينة لتغيير مكانها.
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                      <button
                        type="button"
                        onClick={() => updateWindows(applyHomeLayoutPreset(windows, 'balanced'))}
                        className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.07] text-zinc-200 font-semibold transition-colors cursor-pointer"
                      >
                        متوازن
                      </button>
                      <button
                        type="button"
                        onClick={() => updateWindows(applyHomeLayoutPreset(windows, 'equal_grid'))}
                        className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.07] text-zinc-200 font-semibold transition-colors cursor-pointer"
                      >
                        شبكة متساوية
                      </button>
                      <button
                        type="button"
                        onClick={() => updateWindows(applyHomeLayoutPreset(windows, 'media_focus'))}
                        className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.07] text-zinc-200 font-semibold transition-colors cursor-pointer"
                      >
                        تركيز الوسائط
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateWindows(DEFAULT_WINDOWS.map((w) => ({ ...w })));
                          setSelectedLayoutWinId(DEFAULT_WINDOWS[0].id);
                        }}
                        className="h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.07] text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>الافتراضي</span>
                      </button>
                    </div>
                  </div>

                  {/* Clean Interactive Screen Preview */}
                  <div className="rounded-2xl bg-white/[0.04] border border-white/[0.1] p-4 space-y-3">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-semibold text-zinc-200">معاينة الشاشة الرئيسية</span>
                      <span className="text-zinc-400 tabular-nums">
                        {visibleOrdered.length} ظاهرة من {orderedWindows.length}
                      </span>
                    </div>

                    <div
                      data-testid="settings-layout-preview-grid"
                      className="grid grid-cols-12 auto-rows-[56px] grid-flow-dense gap-2 p-2.5 rounded-xl bg-black/25 border border-white/[0.08] min-h-[196px]"
                    >
                      {visibleOrdered.map((win) => {
                        const cols = win.mosaicCols ?? 4;
                        const rows = win.rowSpan ?? 1;
                        const isSelected = selectedWin?.id === win.id;
                        const gridCol =
                          typeof win.gridColStart === 'number'
                            ? `${Math.max(1, Math.min(13 - cols, win.gridColStart))} / span ${cols}`
                            : `span ${cols} / span ${cols}`;
                        const gridRow =
                          typeof win.gridRowStart === 'number'
                            ? `${Math.max(1, Math.min(6, win.gridRowStart))} / span ${rows}`
                            : `span ${rows} / span ${rows}`;

                        return (
                          <button
                            key={win.id}
                            type="button"
                            draggable={true}
                            data-testid={`preview-tile-${win.id}`}
                            onClick={() => setSelectedLayoutWinId(win.id)}
                            onDragStart={(e) => {
                              setModalDragSourceId(win.id);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', win.id);
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              const srcId =
                                modalDragSourceId || e.dataTransfer.getData('text/plain');
                              if (srcId && srcId !== win.id) {
                                updateWindows(reorderWindowsByDrag(windows, srcId, win.id));
                              }
                              setModalDragSourceId(null);
                            }}
                            onDragEnd={() => setModalDragSourceId(null)}
                            style={{
                              gridColumn: gridCol,
                              gridRow: gridRow,
                            }}
                            className={`rounded-xl border p-2.5 text-right flex flex-col justify-between transition-all cursor-grab active:cursor-grabbing overflow-hidden ${
                              isSelected
                                ? 'bg-white text-zinc-950 border-white shadow-sm'
                                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-zinc-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 w-full">
                              <span className="text-[11.5px] font-bold truncate">{win.title}</span>
                              <GripVertical
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isSelected ? 'text-zinc-600' : 'text-zinc-500'
                                }`}
                              />
                            </div>
                            <span
                              className={`text-[10px] font-medium truncate ${
                                isSelected ? 'text-zinc-700' : 'text-zinc-500'
                              }`}
                            >
                              {getFriendlySizeLabel(cols, rows)}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Window Simple Inspector Strip */}
                    {selectedWin && (
                      <div className="pt-2 border-t border-white/[0.07] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                            <input
                              type="text"
                              value={selectedWin.title}
                              aria-label="اسم النافذة المحددة"
                              onChange={(e) => {
                                const val = e.target.value;
                                updateWindows(
                                  windows.map((w) =>
                                    w.id === selectedWin.id ? { ...w, title: val } : w
                                  )
                                );
                              }}
                              className="h-9 flex-1 max-w-[220px] bg-white/[0.04] border border-white/[0.09] focus:border-white/30 rounded-lg px-3 text-xs font-bold text-white focus:outline-none"
                            />

                            {/* Simple 4-Size Segmented Picker */}
                            <div className="inline-flex items-center p-1 rounded-lg bg-white/[0.04] border border-white/[0.07] gap-0.5">
                              {SIMPLE_SIZE_PRESETS.map((preset) => {
                                const isMatch =
                                  selectedCols === preset.cols && selectedRows === preset.rows;
                                return (
                                  <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() =>
                                      updateWindows(
                                        updateWindowMosaicLayout(windows, selectedWin.id, {
                                          mosaicCols: preset.cols,
                                          rowSpan: preset.rows,
                                        })
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                      isMatch
                                        ? 'bg-white text-zinc-950 font-bold'
                                        : 'text-zinc-400 hover:text-zinc-100'
                                    }`}
                                  >
                                    {preset.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateWindows(reorderWindowsList(windows, selectedWin.id, 'up'))
                              }
                              aria-label="تقديم النافذة في الترتيب"
                              className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.07] text-zinc-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                              <span>أعلى</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateWindows(reorderWindowsList(windows, selectedWin.id, 'down'))
                              }
                              aria-label="تأخير النافذة في الترتيب"
                              className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.07] text-zinc-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                              <span>أسفل</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setShowAdvancedLayout((v) => !v)}
                              className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.07] text-zinc-400 hover:text-zinc-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3 h-3" />
                              <span>متقدم</span>
                              {showAdvancedLayout ? (
                                <ChevronUp className="w-3 h-3" />
                              ) : (
                                <ChevronDown className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Collapsible Fine-Grained Grid Controls */}
                        {showAdvancedLayout && (
                          <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.07] grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                            <div className="space-y-1.5">
                              <span className="block text-[11px] text-zinc-400 font-semibold">
                                العرض الدقيق (من 12 عمود)
                              </span>
                              <div className="grid grid-cols-6 gap-1">
                                {([3, 4, 5, 6, 8, 12] as const).map((colsOpt) => (
                                  <button
                                    key={colsOpt}
                                    type="button"
                                    data-testid={`inspector-cols-${colsOpt}`}
                                    onClick={() =>
                                      updateWindows(
                                        updateWindowMosaicLayout(windows, selectedWin.id, {
                                          mosaicCols: colsOpt,
                                        })
                                      )
                                    }
                                    className={`py-1.5 rounded-md font-bold tabular-nums transition-colors cursor-pointer ${
                                      selectedCols === colsOpt
                                        ? 'bg-white text-zinc-950'
                                        : 'bg-white/[0.04] text-zinc-300 border border-white/[0.07] hover:bg-white/[0.1]'
                                    }`}
                                  >
                                    {colsOpt}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <span className="block text-[11px] text-zinc-400 font-semibold">
                                الارتفاع (عدد الصفوف)
                              </span>
                              <div className="grid grid-cols-2 gap-1.5">
                                {([1, 2] as const).map((rOpt) => (
                                  <button
                                    key={rOpt}
                                    type="button"
                                    data-testid={`inspector-rows-${rOpt}`}
                                    onClick={() =>
                                      updateWindows(
                                        updateWindowMosaicLayout(windows, selectedWin.id, {
                                          rowSpan: rOpt,
                                        })
                                      )
                                    }
                                    className={`py-1.5 rounded-md font-bold transition-colors cursor-pointer ${
                                      selectedRows === rOpt
                                        ? 'bg-white text-zinc-950'
                                        : 'bg-white/[0.04] text-zinc-300 border border-white/[0.07] hover:bg-white/[0.1]'
                                    }`}
                                  >
                                    {rOpt === 1 ? 'صف واحد' : 'صفّان'}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] text-zinc-400 font-semibold">
                                  تثبيت الموقع (اختياري)
                                </span>
                                {(selectedWin.gridColStart || selectedWin.gridRowStart) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateWindows(
                                        updateWindowMosaicLayout(windows, selectedWin.id, {
                                          gridColStart: null,
                                          gridRowStart: null,
                                        })
                                      )
                                    }
                                    className="text-[10.5px] text-zinc-300 underline cursor-pointer"
                                  >
                                    تلقائي
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <select
                                  aria-label="عمود البداية"
                                  value={selectedWin.gridColStart ?? 'auto'}
                                  onChange={(e) =>
                                    updateWindows(
                                      updateWindowMosaicLayout(windows, selectedWin.id, {
                                        gridColStart:
                                          e.target.value === 'auto' ? null : Number(e.target.value),
                                      })
                                    )
                                  }
                                  className="h-8 bg-zinc-900/80 border border-white/[0.14] rounded-md px-2 text-[11px] text-white"
                                >
                                  <option value="auto">عمود تلقائي</option>
                                  {Array.from({ length: maxStartCol }, (_, i) => i + 1).map((c) => (
                                    <option key={c} value={c}>
                                      عمود {c}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  aria-label="صف البداية"
                                  value={selectedWin.gridRowStart ?? 'auto'}
                                  onChange={(e) =>
                                    updateWindows(
                                      updateWindowMosaicLayout(windows, selectedWin.id, {
                                        gridRowStart:
                                          e.target.value === 'auto' ? null : Number(e.target.value),
                                      })
                                    )
                                  }
                                  className="h-8 bg-zinc-900/80 border border-white/[0.14] rounded-md px-2 text-[11px] text-white"
                                >
                                  <option value="auto">صف تلقائي</option>
                                  {[1, 2, 3, 4].map((r) => (
                                    <option key={r} value={r}>
                                      صف {r}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Clean All Windows Visibility & Order List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-zinc-200">
                        إظهار وترتيب النوافذ ({orderedWindows.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowAddWindowForm((v) => !v)}
                        className="h-8 px-3 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-[11.5px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{showAddWindowForm ? 'إلغاء' : 'نافذة مخصصة'}</span>
                      </button>
                    </div>

                    {showAddWindowForm && (
                      <form
                        onSubmit={(e) => {
                          handleCreateWindow(e);
                          setShowAddWindowForm(false);
                        }}
                        className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.1] grid grid-cols-1 md:grid-cols-12 gap-4 text-xs"
                      >
                        <div className="md:col-span-5 space-y-3">
                          <div>
                            <label className="block text-zinc-300 mb-1 font-semibold">
                              عنوان النافذة
                            </label>
                            <input
                              type="text"
                              value={newWinTitle}
                              onChange={(e) => setNewWinTitle(e.target.value)}
                              placeholder="مثال: روابط سريعة، متابعة المشاريع..."
                              className="w-full h-9 bg-white/[0.05] border border-white/[0.12] rounded-lg px-3 text-white focus:outline-none focus:border-white/30"
                            />
                          </div>
                          {newWinType === 'iframe' && (
                            <div>
                              <label className="block text-zinc-300 mb-1 font-semibold">
                                رابط الموقع
                              </label>
                              <input
                                type="text"
                                value={newWinUrl}
                                onChange={(e) => setNewWinUrl(e.target.value)}
                                dir="ltr"
                                className="w-full h-9 bg-white/[0.05] border border-white/[0.12] rounded-lg px-3 text-zinc-200 font-mono"
                              />
                            </div>
                          )}
                          <div>
                            <label className="block text-zinc-300 mb-1 font-semibold">الحجم</label>
                            <div className="grid grid-cols-3 gap-1.5">
                              {([1, 2, 3] as const).map((sp) => (
                                <button
                                  key={sp}
                                  type="button"
                                  onClick={() => setNewWinSpan(sp)}
                                  className={`h-8 rounded-lg font-bold cursor-pointer ${
                                    newWinSpan === sp
                                      ? 'bg-white text-zinc-950'
                                      : 'bg-white/[0.06] text-zinc-300'
                                  }`}
                                >
                                  {sp === 1 ? 'عادي' : sp === 2 ? 'عريض' : 'كامل'}
                                </button>
                              ))}
                            </div>
                          </div>
                          <button
                            type="submit"
                            className="w-full h-9 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-bold cursor-pointer"
                          >
                            إضافة إلى الشاشة الرئيسية
                          </button>
                        </div>

                        <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto">
                          {CUSTOM_WINDOW_TEMPLATES.map((tpl) => (
                            <button
                              key={tpl.type}
                              type="button"
                              onClick={() => {
                                setNewWinType(tpl.type);
                                setNewWinColor(tpl.defaultColor);
                              }}
                              className={`p-3 rounded-xl border text-right cursor-pointer transition-colors ${
                                newWinType === tpl.type
                                  ? 'bg-white text-zinc-950 border-white'
                                  : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/[0.08]'
                              }`}
                            >
                              <div className="font-bold text-[11.5px]">{tpl.label}</div>
                              <div
                                className={`text-[10.5px] mt-0.5 line-clamp-2 ${
                                  newWinType === tpl.type ? 'text-zinc-700' : 'text-zinc-400'
                                }`}
                              >
                                {tpl.desc}
                              </div>
                            </button>
                          ))}
                        </div>
                      </form>
                    )}

                    <div className="rounded-2xl bg-white/[0.04] border border-white/[0.1] divide-y divide-white/[0.08] overflow-hidden">
                      {orderedWindows.map((win, idx) => {
                        const isSelected = selectedWin?.id === win.id;
                        const cols = win.mosaicCols ?? 4;
                        const rows = win.rowSpan ?? 1;
                        return (
                          <div
                            key={win.id}
                            onClick={() => setSelectedLayoutWinId(win.id)}
                            className={`flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                              isSelected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="text-[11px] font-mono text-zinc-500 tabular-nums w-4">
                                {idx + 1}
                              </span>
                              <span
                                className={`text-xs font-semibold truncate ${
                                  win.visible ? 'text-zinc-100' : 'text-zinc-500 line-through'
                                }`}
                              >
                                {win.title}
                              </span>
                              <span className="text-[11px] text-zinc-500">
                                {getFriendlySizeLabel(cols, rows)}
                              </span>
                            </div>

                            <div
                              className="flex items-center gap-2 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  updateWindows(reorderWindowsList(windows, win.id, 'up'))
                                }
                                aria-label={`تقديم ${win.title}`}
                                className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.12] disabled:opacity-25 text-zinc-300 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === orderedWindows.length - 1}
                                onClick={() =>
                                  updateWindows(reorderWindowsList(windows, win.id, 'down'))
                                }
                                aria-label={`تأخير ${win.title}`}
                                className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.12] disabled:opacity-25 text-zinc-300 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>

                              <SwitchToggle
                                checked={win.visible}
                                ariaLabel={win.visible ? `إخفاء ${win.title}` : `إظهار ${win.title}`}
                                onChange={(nextVisible) =>
                                  updateWindows(
                                    updateWindowMosaicLayout(windows, win.id, {
                                      visible: nextVisible,
                                    })
                                  )
                                }
                              />

                              {win.kind === 'custom' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateWindows(windows.filter((w) => w.id !== win.id))
                                  }
                                  aria-label={`حذف ${win.title}`}
                                  className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* ==================== TAB 2: ALBUM SETTINGS ==================== */}
            {activeTab === 'album' && (
              <div className="space-y-6" data-testid="settings-album-panel">
                {/* Section 0: Default Photo Grid Density */}
                <div className="rounded-2xl bg-white/[0.04] border border-white/[0.1] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-[13px] font-bold text-white">حجم عرض الصور الافتراضي</h3>
                    <p className="text-[11.5px] text-zinc-400 mt-0.5">
                      يُطبَّق تلقائياً عند فتح الألبوم ويمكنك تبديله فورياً من أيقونة الحجم داخل المعرض.
                    </p>
                  </div>
                  <div className="inline-flex items-center p-1 rounded-xl bg-black/25 border border-white/[0.1] gap-1">
                    {(
                      [
                        { id: 'large', label: 'كبير' },
                        { id: 'medium', label: 'متوسط' },
                        { id: 'compact', label: 'مدمج' },
                      ] as { id: AlbumGridDensity; label: string }[]
                    ).map((opt) => {
                      const active = (albumConfig.defaultGridDensity || 'large') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`album-default-density-${opt.id}`}
                          onClick={() =>
                            onUpdateDb((prev) => ({
                              ...prev,
                              albumConfig: {
                                ...normalizeAlbumConfig(prev.albumConfig),
                                defaultGridDensity: opt.id,
                              },
                            }))
                          }
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-white text-zinc-950 font-bold'
                              : 'text-zinc-300 hover:text-white hover:bg-white/[0.08]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section 1: Disk Folders Visibility */}
                <div className="rounded-2xl bg-white/[0.04] border border-white/[0.1] overflow-hidden">
                  <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-[13px] font-bold text-white">
                        ظهور مجلدات الجهاز في الألبوم
                      </h3>
                      <p className="text-[11.5px] text-zinc-400 mt-0.5">
                        تحكم بشكل مستقل في المجلدات التي تظهر داخل «كل الصور»، والمجلدات التي تظهر كألبوم مستقل في الشريط.
                      </p>
                    </div>
                    {(albumConfig.hiddenFromAllFolders.length > 0 ||
                      albumConfig.hiddenAlbumFolders.length > 0 ||
                      (albumConfig.hiddenCustomAlbumIds?.length || 0) > 0) && (
                      <button
                        type="button"
                        data-testid="album-reset-visibility-btn"
                        onClick={() => {
                          onUpdateDb((prev) => ({
                            ...prev,
                            albumConfig: {
                              ...normalizeAlbumConfig(prev.albumConfig),
                              hiddenFromAllFolders: [],
                              hiddenAlbumFolders: [],
                              hiddenCustomAlbumIds: [],
                            },
                          }));
                          onShowToast?.('تم إظهار جميع المجلدات والألبومات المخصصة');
                        }}
                        className="h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-zinc-100 text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>إظهار الكل</span>
                      </button>
                    )}
                  </div>

                  {diskAlbumFolders.length === 0 ? (
                    <div className="p-8 text-center text-xs text-zinc-400">
                      لا توجد مجلدات صور أو فيديو مضافة بعد. اربط مجلداتك من القسم أدناه.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.08]">
                      <div className="grid grid-cols-12 px-5 py-2.5 text-[11px] font-semibold text-zinc-400 bg-black/15">
                        <span className="col-span-6">المجلد</span>
                        <span className="col-span-3 text-center">في «كل الصور»</span>
                        <span className="col-span-3 text-center">إظهار كألبوم</span>
                      </div>
                      {diskAlbumFolders.map((folder) => {
                        const shownInAll = !albumConfig.hiddenFromAllFolders.includes(folder.name);
                        const shownInBar = !albumConfig.hiddenAlbumFolders.includes(folder.name);
                        return (
                          <div
                            key={folder.name}
                            data-testid={`album-folder-row-${folder.name}`}
                            className="grid grid-cols-12 items-center px-5 py-3 hover:bg-white/[0.03] transition-colors"
                          >
                            <div className="col-span-6 flex items-center gap-2.5 min-w-0 pl-2">
                              <FolderOpen className="w-4 h-4 text-zinc-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-zinc-100 truncate">
                                  {folder.name}
                                </div>
                                <div className="text-[10.5px] text-zinc-400 tabular-nums">
                                  {folder.total} عنصر
                                  {folder.photos > 0 ? ` · ${folder.photos} صورة` : ''}
                                  {folder.videos > 0 ? ` · ${folder.videos} فيديو` : ''}
                                </div>
                              </div>
                            </div>

                            <div className="col-span-3 flex items-center justify-center">
                              <SwitchToggle
                                checked={shownInAll}
                                testId={`toggle-folder-all-${folder.name}`}
                                ariaLabel={`إظهار مجلد ${folder.name} في كل الصور`}
                                onChange={() =>
                                  onUpdateDb((prev) => ({
                                    ...prev,
                                    albumConfig: toggleAlbumFolderHiddenFromAll(
                                      normalizeAlbumConfig(prev.albumConfig),
                                      folder.name
                                    ),
                                  }))
                                }
                              />
                            </div>

                            <div className="col-span-3 flex items-center justify-center">
                              <SwitchToggle
                                checked={shownInBar}
                                testId={`toggle-folder-bar-${folder.name}`}
                                ariaLabel={`إظهار مجلد ${folder.name} كألبوم مستقل`}
                                onChange={() =>
                                  onUpdateDb((prev) => ({
                                    ...prev,
                                    albumConfig: toggleAlbumFolderHiddenFromBar(
                                      normalizeAlbumConfig(prev.albumConfig),
                                      folder.name
                                    ),
                                  }))
                                }
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section 2: Zero-Duplicate Custom Virtual Albums WITH Show/Hide Toggle */}
                <div
                  data-testid="custom-virtual-albums-section"
                  className="rounded-2xl bg-white/[0.04] border border-white/[0.1] overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-white/[0.08]">
                    <h3 className="text-[13px] font-bold text-white">
                      الألبومات المخصصة داخل التطبيق (بدون تكرار الملفات)
                    </h3>
                    <p className="text-[11.5px] text-zinc-400 mt-0.5">
                      أنشئ ألبومات خاصة وتحكم بإظهارها أو إخفائها في شريط الألبوم تماماً مثل مجلدات الجهاز.
                    </p>
                  </div>

                  <div className="p-5 space-y-4">
                    <form onSubmit={handleCreateVirtualAlbum} className="flex items-center gap-2">
                      <input
                        type="text"
                        data-testid="create-virtual-album-input"
                        value={newVirtualAlbumName}
                        onChange={(e) => setNewVirtualAlbumName(e.target.value)}
                        placeholder="اسم الألبوم الجديد (مثال: سفريات 2026، ذكريات العائلة)..."
                        className="flex-1 h-9 bg-white/[0.05] border border-white/[0.12] focus:border-white/30 rounded-lg px-3 text-xs text-white placeholder:text-zinc-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        data-testid="create-virtual-album-btn"
                        disabled={!newVirtualAlbumName.trim()}
                        className="h-9 px-4 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-35 text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                        <span>إنشاء ألبوم</span>
                      </button>
                    </form>

                    {albumConfig.customAlbums.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-white/[0.12] p-6 text-center text-xs text-zinc-400">
                        لم تنشئ أي ألبوم مخصص بعد. بعد إنشائه هنا يمكنك إضافة أي صورة إليه (أو إلى عدة ألبومات معاً) من نافذة الألبوم أو من عارض الصور مباشرة.
                      </div>
                    ) : (
                      <div className="rounded-xl border border-white/[0.09] divide-y divide-white/[0.08] overflow-hidden">
                        <div className="grid grid-cols-12 px-4 py-2 text-[11px] font-semibold text-zinc-400 bg-black/15">
                          <span className="col-span-6">الألبوم المخصص</span>
                          <span className="col-span-3 text-center">إظهار في الشريط</span>
                          <span className="col-span-3 text-left">إدارة</span>
                        </div>
                        {albumConfig.customAlbums.map((album) => {
                          const count = countMediaInCustomVirtualAlbum(db.mediaItems, album);
                          const isRenaming = renamingAlbumId === album.id;
                          const isShownInBar = !(albumConfig.hiddenCustomAlbumIds || []).includes(
                            album.id
                          );
                          return (
                            <div
                              key={album.id}
                              data-testid={`virtual-album-row-${album.id}`}
                              className="grid grid-cols-12 items-center gap-2 px-4 py-2.5 bg-white/[0.02] hover:bg-white/[0.05] transition-colors"
                            >
                              <div className="col-span-6 flex items-center gap-2.5 min-w-0">
                                <Images className="w-4 h-4 text-zinc-300 shrink-0" />
                                {isRenaming ? (
                                  <input
                                    type="text"
                                    autoFocus
                                    value={renamingAlbumText}
                                    onChange={(e) => setRenamingAlbumText(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveRenameVirtualAlbum(album.id);
                                      if (e.key === 'Escape') setRenamingAlbumId(null);
                                    }}
                                    className="h-7 flex-1 max-w-[220px] bg-black/40 border border-white/25 rounded-md px-2 text-xs text-white focus:outline-none"
                                  />
                                ) : (
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-white truncate">
                                      {album.name}
                                    </div>
                                    <div className="text-[10.5px] text-zinc-400 tabular-nums">
                                      {count} عنصر مرتبط
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className="col-span-3 flex items-center justify-center">
                                <SwitchToggle
                                  checked={isShownInBar}
                                  testId={`toggle-custom-album-bar-${album.id}`}
                                  ariaLabel={`إظهار الألبوم المخصص ${album.name} في شريط الألبوم`}
                                  onChange={() =>
                                    onUpdateDb((prev) => ({
                                      ...prev,
                                      albumConfig: toggleCustomVirtualAlbumHidden(
                                        normalizeAlbumConfig(prev.albumConfig),
                                        album.id
                                      ),
                                    }))
                                  }
                                />
                              </div>

                              <div className="col-span-3 flex items-center justify-end gap-1.5 shrink-0">
                                {isRenaming ? (
                                  <button
                                    type="button"
                                    onClick={() => handleSaveRenameVirtualAlbum(album.id)}
                                    aria-label="حفظ الاسم"
                                    className="h-7 px-2.5 rounded-md bg-white text-zinc-950 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>حفظ</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRenamingAlbumId(album.id);
                                      setRenamingAlbumText(album.name);
                                    }}
                                    aria-label={`تعديل اسم ${album.name}`}
                                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVirtualAlbum(album.id, album.name)}
                                  aria-label={`حذف ألبوم ${album.name}`}
                                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-rose-500/20 text-zinc-300 hover:text-rose-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Section 3: Album Watched Folders */}
                {renderWatchedFolderCard(
                  'media',
                  'media_folders',
                  'مجلدات الصور والفيديو المرتبطة',
                  'مسار مجلد الصور والفيديو...',
                  ImageIcon,
                  db.mediaItems.length
                )}
              </div>
            )}

            {/* ==================== TAB 3: NOTES SETTINGS ==================== */}
            {activeTab === 'notes' && (
              <div className="space-y-5 text-xs" data-testid="settings-notes-panel">
                <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-4">
                  <div>
                    <h3 className="text-[13px] font-bold text-white">تفضيلات مساحة الملاحظات</h3>
                    <p className="text-[11.5px] text-zinc-400 mt-0.5">
                      تحكم بالخط الافتراضي ونمط العرض لجميع صفحاتك داخل نافذة الملاحظات.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-black/20 border border-white/[0.08]">
                      <div className="text-zinc-400 text-[11px]">إجمالي الصفحات</div>
                      <div className="text-lg font-extrabold font-mono text-white mt-1 tabular-nums">
                        {db.notes.length}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-black/20 border border-white/[0.08]">
                      <div className="text-zinc-400 text-[11px]">الصفحات المثبتة</div>
                      <div className="text-lg font-extrabold font-mono text-white mt-1 tabular-nums">
                        {db.notes.filter((n) => n.pinned).length}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-black/20 border border-white/[0.08]">
                      <div className="text-zinc-400 text-[11px]">إجمالي الكتل</div>
                      <div className="text-lg font-extrabold font-mono text-white mt-1 tabular-nums">
                        {db.notes.reduce((sum, n) => sum + (n.blocks?.length || 0), 0)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                    <div>
                      <div className="font-semibold text-zinc-100">تطبيق عرض كامل على كل الصفحات</div>
                      <div className="text-[11px] text-zinc-400">
                        توسيع مساحة الكتابة لجميع الملاحظات الحالية دفعة واحدة.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateDb((prev) => ({
                            ...prev,
                            notes: prev.notes.map((n) => ({ ...n, fullWidth: true })),
                          }));
                          onShowToast?.('تم تفعيل العرض الكامل لجميع الملاحظات');
                        }}
                        className="h-8 px-3 rounded-lg bg-white text-zinc-950 font-bold hover:bg-zinc-200 cursor-pointer"
                      >
                        تفعيل للكل
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateDb((prev) => ({
                            ...prev,
                            notes: prev.notes.map((n) => ({ ...n, fullWidth: false })),
                          }));
                          onShowToast?.('تمت استعادة العرض القياسي لجميع الملاحظات');
                        }}
                        className="h-8 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-zinc-200 font-semibold cursor-pointer"
                      >
                        عرض قياسي
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 4: LIBRARY SETTINGS ==================== */}
            {activeTab === 'library' && (
              <div className="space-y-5 text-xs" data-testid="settings-library-panel">
                {renderWatchedFolderCard(
                  'books',
                  'books_folders',
                  'مجلدات المكتبة والكتب (PDF / TXT / MD)',
                  'مسار مجلد الكتب...',
                  BookOpen,
                  db.books.length
                )}

                <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-3.5">
                  <div>
                    <h3 className="text-[13px] font-bold text-white">مظهر صفحات القراءة</h3>
                    <p className="text-[11.5px] text-zinc-400 mt-0.5">
                      تطبيق نمط صفحة موحد على جميع كتبك المفتوحة في قارئ المكتبة.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'dark', label: 'ليلي داكن' },
                        { id: 'sepia', label: 'ورقي دافئ (Sepia)' },
                        { id: 'white', label: 'أبيض ناصع' },
                      ] as const
                    ).map((themeOpt) => (
                      <button
                        key={themeOpt.id}
                        type="button"
                        onClick={() => {
                          onUpdateDb((prev) => ({
                            ...prev,
                            books: prev.books.map((b) => ({ ...b, pageTheme: themeOpt.id })),
                          }));
                          onShowToast?.(`تم تطبيق المظهر «${themeOpt.label}» على جميع الكتب`);
                        }}
                        className="h-8 px-3.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.15] border border-white/[0.1] text-zinc-100 font-semibold transition-colors cursor-pointer"
                      >
                        {themeOpt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 5: SERIES SETTINGS ==================== */}
            {activeTab === 'series' && (
              <div className="space-y-5 text-xs" data-testid="settings-series-panel">
                {renderWatchedFolderCard(
                  'tv',
                  'tv_folders',
                  'مجلدات المسلسلات والأفلام المحلية',
                  'مسار مجلد المسلسلات...',
                  Film,
                  db.tvEpisodes.length
                )}
                {renderSnapshotDirCard()}
              </div>
            )}

            {/* ==================== TAB 6: MUSIC SETTINGS ==================== */}
            {activeTab === 'music' && (
              <div className="space-y-5 text-xs" data-testid="settings-music-panel">
                {renderWatchedFolderCard(
                  'music',
                  'music_folders',
                  'مجلدات الموسيقى والصوتيات المحلية',
                  'مسار مجلد الموسيقى...',
                  Music,
                  (db.audioTracks || []).length
                )}

                <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.1] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-[13px] font-bold text-white">الترتيب الافتراضي للمقاطع الصوتية</h3>
                    <p className="text-[11.5px] text-zinc-400 mt-0.5">
                      اختر كيف تُعرض مكتبة الموسيقى عند فتحها.
                    </p>
                  </div>
                  <div className="inline-flex items-center p-1 rounded-xl bg-black/25 border border-white/[0.1] gap-1">
                    {(
                      [
                        { id: 'newest', label: 'الأحدث' },
                        { id: 'oldest', label: 'الأقدم' },
                        { id: 'custom', label: 'مخصص' },
                      ] as const
                    ).map((opt) => {
                      const active = (db.audioSortMode || 'newest') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateDb((prev) => ({ ...prev, audioSortMode: opt.id }))
                          }
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-white text-zinc-950 font-bold'
                              : 'text-zinc-300 hover:text-white hover:bg-white/[0.08]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 7: PLANNER & TASKS SETTINGS ==================== */}
            {activeTab === 'planner' && (
              <div className="space-y-5 text-xs" data-testid="settings-planner-panel">
                <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-4">
                  <div>
                    <h3 className="text-[13px] font-bold text-white">إعدادات التخطيط والتركيز اليومي</h3>
                    <p className="text-[11.5px] text-zinc-400 mt-0.5">
                      حدد السعة اليومية لجلسات التركيز ونية اليوم الافتراضية.
                    </p>
                  </div>

                  <div>
                    <div className="flex justify-between mb-1.5">
                      <span className="text-zinc-300 font-semibold">سعة التركيز اليومية (دقيقة)</span>
                      <span className="font-mono text-white font-bold tabular-nums">
                        {db.focusStats?.dailyCapacityMin ?? 240} دقيقة
                      </span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={600}
                      step={30}
                      aria-label="سعة التركيز اليومية"
                      value={db.focusStats?.dailyCapacityMin ?? 240}
                      onChange={(e) => {
                        const mins = Number(e.target.value);
                        onUpdateDb((prev) => ({
                          ...prev,
                          focusStats: {
                            date: prev.focusStats?.date || new Date().toISOString().slice(0, 10),
                            sessionsToday: prev.focusStats?.sessionsToday || 0,
                            minutesToday: prev.focusStats?.minutesToday || 0,
                            totalMinutes: prev.focusStats?.totalMinutes || 0,
                            dailyCapacityMin: mins,
                          },
                        }));
                      }}
                      className="w-full accent-white cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1.5">نية اليوم الرئيسية</label>
                    <input
                      type="text"
                      value={db.dailyIntention || ''}
                      onChange={(e) =>
                        onUpdateDb((prev) => ({ ...prev, dailyIntention: e.target.value }))
                      }
                      placeholder="ما هو أهم هدف تريد إنجازه اليوم؟"
                      className="w-full h-9 bg-white/[0.05] border border-white/[0.12] focus:border-white/30 rounded-lg px-3 text-white placeholder:text-zinc-400 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 8: MANGA & STORIES SETTINGS ==================== */}
            {activeTab === 'manga' && (
              <div className="space-y-5 text-xs" data-testid="settings-manga-panel">
                <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-4">
                  <div>
                    <h3 className="text-[13px] font-bold text-white">استوديو القصص والمانجا</h3>
                    <p className="text-[11.5px] text-zinc-400 mt-0.5">
                      نظرة سريعة على مشاريعك القصصية المحفوظة محلياً داخل قاعدة بيانات NEXUS.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-black/20 border border-white/[0.08]">
                      <div className="text-zinc-400 text-[11px]">المشاريع</div>
                      <div className="text-lg font-extrabold font-mono text-white mt-1 tabular-nums">
                        {(db.mangaProjects || []).length}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-black/20 border border-white/[0.08]">
                      <div className="text-zinc-400 text-[11px]">إجمالي الفصول</div>
                      <div className="text-lg font-extrabold font-mono text-white mt-1 tabular-nums">
                        {(db.mangaProjects || []).reduce((s, p) => s + p.chapters.length, 0)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-black/20 border border-white/[0.08]">
                      <div className="text-zinc-400 text-[11px]">الشخصيات المسجلة</div>
                      <div className="text-lg font-extrabold font-mono text-white mt-1 tabular-nums">
                        {(db.mangaProjects || []).reduce((s, p) => s + p.characters.length, 0)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 3: DESIGN & APPEARANCE ==================== */}
            {activeTab === 'design' && (
              <div className="space-y-6 text-xs">
                {/* Theme Presets */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold text-zinc-300">السمات اللونية</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {Object.values(THEME_PRESETS).map((preset) => {
                      const active = design.themeId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            onUpdateDb((prev) => ({
                              ...prev,
                              design: mergeDesignWithTheme(prev.design, preset.id),
                            }))
                          }
                          className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                            active
                              ? 'border-white bg-white/[0.12] text-white'
                              : 'border-white/[0.1] bg-white/[0.04] hover:border-white/25 text-zinc-200'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-2">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/20"
                              style={{ backgroundColor: preset.bgColor }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/20"
                              style={{ backgroundColor: preset.primaryAccent }}
                            />
                          </div>
                          <div className="text-xs font-bold">{preset.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Grid, Surface & Typography Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-4">
                    <h4 className="font-bold text-zinc-100">الشبكة والمسافات</h4>

                    <div>
                      <label className="block text-zinc-400 mb-1.5">وضع العرض</label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateDesign({ layoutMode: 'grid' })}
                          className={`h-8 rounded-lg font-semibold transition-colors cursor-pointer ${
                            (design.layoutMode ?? 'grid') === 'grid'
                              ? 'bg-white text-zinc-950 font-bold'
                              : 'bg-white/[0.05] text-zinc-200 border border-white/[0.09]'
                          }`}
                        >
                          شبكة متكاملة
                        </button>
                        <button
                          type="button"
                          onClick={() => updateDesign({ layoutMode: 'horizontal' })}
                          className={`h-8 rounded-lg font-semibold transition-colors cursor-pointer ${
                            design.layoutMode === 'horizontal'
                              ? 'bg-white text-zinc-950 font-bold'
                              : 'bg-white/[0.05] text-zinc-200 border border-white/[0.09]'
                          }`}
                        >
                          صف أفقي
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-zinc-400 mb-1.5">عدد الأعمدة</label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {([2, 3, 4, 5] as const).map((cols) => (
                          <button
                            key={cols}
                            type="button"
                            onClick={() => updateDesign({ gridCols: cols, layoutMode: 'grid' })}
                            className={`h-8 rounded-lg font-bold tabular-nums transition-colors cursor-pointer ${
                              design.gridCols === cols
                                ? 'bg-white text-zinc-950'
                                : 'bg-white/[0.05] text-zinc-200 border border-white/[0.09]'
                            }`}
                          >
                            {cols}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between mb-1.5">
                        <span className="text-zinc-400">المسافة بين النوافذ</span>
                        <span className="font-mono text-zinc-200 tabular-nums">
                          {design.gridGapPx}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={24}
                        value={design.gridGapPx}
                        onChange={(e) => updateDesign({ gridGapPx: Number(e.target.value) })}
                        className="w-full accent-white cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-4">
                    <h4 className="font-bold text-zinc-100">الزجاج والسطح</h4>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block cursor-pointer">
                        <span className="block text-zinc-400 mb-1.5">الخلفية</span>
                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.1]">
                          <span
                            className="w-4 h-4 rounded border border-white/20 shrink-0"
                            style={{ backgroundColor: design.bgColor }}
                          />
                          <span className="font-mono text-[10.5px] text-zinc-300 uppercase" dir="ltr">
                            {design.bgColor}
                          </span>
                          <input
                            type="color"
                            aria-label="لون خلفية النظام"
                            value={design.bgColor}
                            onChange={(e) =>
                              updateDesign({ bgColor: e.target.value, themeId: 'custom' })
                            }
                            className="sr-only"
                          />
                        </div>
                      </label>
                      <label className="block cursor-pointer">
                        <span className="block text-zinc-400 mb-1.5">سطح النوافذ</span>
                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.1]">
                          <span
                            className="w-4 h-4 rounded border border-white/20 shrink-0"
                            style={{ backgroundColor: design.surfaceColor }}
                          />
                          <span className="font-mono text-[10.5px] text-zinc-300 uppercase" dir="ltr">
                            {design.surfaceColor}
                          </span>
                          <input
                            type="color"
                            aria-label="لون سطح النوافذ"
                            value={design.surfaceColor}
                            onChange={(e) =>
                              updateDesign({ surfaceColor: e.target.value, themeId: 'custom' })
                            }
                            className="sr-only"
                          />
                        </div>
                      </label>
                    </div>

                    <div>
                      <div className="flex justify-between mb-1.5">
                        <span className="text-zinc-400">الضبابية (Blur)</span>
                        <span className="font-mono text-zinc-200 tabular-nums">
                          {design.cardBlurPx}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={32}
                        value={design.cardBlurPx}
                        onChange={(e) => updateDesign({ cardBlurPx: Number(e.target.value) })}
                        className="w-full accent-white cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between mb-1.5">
                        <span className="text-zinc-400">استدارة الحواف</span>
                        <span className="font-mono text-zinc-200 tabular-nums">
                          {design.cardRadiusPx}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={6}
                        max={28}
                        value={design.cardRadiusPx}
                        onChange={(e) => updateDesign({ cardRadiusPx: Number(e.target.value) })}
                        className="w-full accent-white cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                      <span className="text-zinc-200 font-semibold">تكيف الزجاج مع الخلفية</span>
                      <SwitchToggle
                        checked={Boolean(
                          design.adaptiveGlassTint ?? design.themeId === 'adaptive_glass'
                        )}
                        ariaLabel="تكيف الزجاج مع الخلفية"
                        onChange={(checked) => updateDesign({ adaptiveGlassTint: checked })}
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-4">
                    <h4 className="font-bold text-zinc-100">الخط والخلفية</h4>

                    <div>
                      <label className="block text-zinc-400 mb-1.5">الخط العربي</label>
                      <select
                        value={design.fontFamily}
                        onChange={(e) => updateDesign({ fontFamily: e.target.value })}
                        className="w-full h-9 bg-zinc-900/80 border border-white/[0.14] rounded-lg px-2.5 text-white"
                      >
                        <option value="'Thmanyah Sans', 'IBM Plex Sans Arabic', 'Cairo', sans-serif">
                          خط ثمانية الرسمي (Thmanyah Sans)
                        </option>
                        <option value="'Thmanyah Serif Text', 'Thmanyah Sans', serif">
                          خط ثمانية للمقالات (Thmanyah Serif)
                        </option>
                        <option value="'Thmanyah Serif Display', 'Thmanyah Sans', serif">
                          خط ثمانية للعناوين (Thmanyah Display)
                        </option>
                        <option value="'IBM Plex Sans Arabic', sans-serif">
                          IBM Plex Sans Arabic
                        </option>
                        <option value="'Readex Pro', sans-serif">Readex Pro</option>
                        <option value="'Cairo', sans-serif">Cairo</option>
                        <option value="'Tajawal', sans-serif">Tajawal</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-zinc-400 mb-1.5">الخلفيات الجاهزة</label>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {CINEMATIC_WALLPAPERS.map((wp) => (
                          <button
                            key={wp.id}
                            type="button"
                            onClick={() => updateDesign({ wallpaperUrl: wp.url })}
                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border transition-colors cursor-pointer ${
                              design.wallpaperUrl === wp.url
                                ? 'bg-white text-zinc-950 border-white font-bold'
                                : 'bg-white/[0.04] border-white/[0.07] text-zinc-300 hover:bg-white/[0.08]'
                            }`}
                          >
                            {wp.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={
                            CINEMATIC_WALLPAPERS.some(
                              (wp) => wp.url && wp.url === design.wallpaperUrl
                            )
                              ? ''
                              : design.wallpaperUrl
                          }
                          onChange={(e) => updateDesign({ wallpaperUrl: e.target.value })}
                          placeholder="أو الصق رابط صورة..."
                          dir="ltr"
                          className="flex-1 min-w-0 h-8 bg-white/[0.04] border border-white/[0.08] rounded-lg px-2.5 text-zinc-200 placeholder:text-zinc-500"
                        />
                        {design.wallpaperUrl && (
                          <button
                            type="button"
                            onClick={() => updateDesign({ wallpaperUrl: '' })}
                            className="px-2.5 h-8 rounded-lg bg-white/[0.06] hover:bg-rose-500/20 text-zinc-300 hover:text-rose-300 shrink-0 cursor-pointer"
                          >
                            إزالة
                          </button>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => updateDesign({ ...DEFAULT_DESIGN_CONFIG })}
                      className="w-full h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.07] text-zinc-300 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إعادة ضبط التصميم</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 10: SYSTEM & STORAGE ==================== */}
            {activeTab === 'system' && (
              <div className="space-y-5 text-xs">
                {/* Vault DB Path & Backup */}
                <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <HardDrive className="w-4 h-4 text-zinc-300" />
                      <div>
                        <h4 className="font-bold text-white text-[13px]">
                          مسار قاعدة البيانات والنسخ الاحتياطي
                        </h4>
                        <p className="text-[11px] text-zinc-400">
                          تُحفظ بياناتك محلياً في المسار الخارجي المحدد على جهازك فقط.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="px-3 py-2 rounded-lg bg-black/25 border border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-zinc-400">المسار النشط:</span>
                    <code dir="ltr" className="text-zinc-100 font-mono text-xs break-all">
                      {db.vaultPath || customPathInput || 'Life_OS'}
                    </code>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      value={customPathInput}
                      onChange={(e) => setCustomPathInput(e.target.value)}
                      placeholder="C:/Users/Name/Documents/Life_OS"
                      aria-label="مسار مجلد قاعدة البيانات على الكمبيوتر"
                      className="flex-1 h-9 bg-white/[0.05] border border-white/[0.1] focus:border-white/30 rounded-lg px-3 text-zinc-100 font-mono text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isUpdatingVault}
                      onClick={() => handleApplyVaultPath('auto')}
                      className="h-9 px-4 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 font-bold whitespace-nowrap cursor-pointer"
                    >
                      اعتماد المسار
                    </button>
                    <button
                      type="button"
                      disabled={isUpdatingVault}
                      onClick={handleBrowseComputerFolder}
                      className="h-9 px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-zinc-100 font-semibold whitespace-nowrap cursor-pointer"
                    >
                      استعراض
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isUpdatingVault}
                      onClick={() => handleApplyVaultPath('load')}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.09] text-zinc-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>تحميل من المسار</span>
                    </button>
                    <button
                      type="button"
                      disabled={isUpdatingVault}
                      onClick={() => handleApplyVaultPath('save')}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.09] text-zinc-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>حفظ الآن</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await openVaultFolderOnComputer(customPathInput || db.vaultPath);
                        setVaultStatusMsg({ text: res.message, isError: !res.success });
                      }}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.09] text-zinc-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>فتح المجلد</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.09] text-zinc-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تصدير JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleImportBackup}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.09] text-zinc-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>استيراد JSON</span>
                    </button>
                    <button
                      type="button"
                      disabled={isUpdatingFolders}
                      onClick={() => handleRescanCategoryNow('all')}
                      className="h-8 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isUpdatingFolders ? 'animate-spin' : ''}`} />
                      <span>مزامنة كل المجلدات</span>
                    </button>
                  </div>

                  {vaultStatusMsg && (
                    <div
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
                        vaultStatusMsg.isError
                          ? 'bg-rose-950/45 border-rose-500/35 text-rose-200'
                          : 'bg-white/[0.06] border-white/[0.14] text-zinc-100'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{vaultStatusMsg.text}</span>
                    </div>
                  )}
                </div>

                {/* Desktop Shell Card */}
                <div
                  data-testid="desktop-shell-settings-card"
                  className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Monitor className="w-4 h-4 text-zinc-300" />
                      <div>
                        <h4 className="font-bold text-white text-[13px]">
                          وضع سطح المكتب في ويندوز (Desktop OS)
                        </h4>
                        <p className="text-[11px] text-zinc-400">
                          يعمل النظام كطبقة شفافة فوق خلفية جهازك وفوق شريط المهام بدون إطار.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] overflow-hidden">
                    <div className="flex items-center justify-between gap-4 px-4 py-3 bg-white/[0.015]">
                      <div>
                        <div className="font-semibold text-zinc-100">تفعيل وضع سطح المكتب الشفاف</div>
                        <div className="text-[11px] text-zinc-500">
                          محاذاة فوق شريط المهام بدون إطار علوي
                        </div>
                      </div>
                      <SwitchToggle
                        checked={shellStatus.config.enabled}
                        disabled={isUpdatingShell}
                        ariaLabel="تفعيل وضع نظام سطح المكتب"
                        onChange={(enabled) => handleDesktopShellPatch({ enabled })}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4 px-4 py-3 bg-white/[0.015]">
                      <div className="flex items-center gap-2">
                        <Power className="w-3.5 h-3.5 text-zinc-400" />
                        <div>
                          <div className="font-semibold text-zinc-100">
                            التشغيل التلقائي مع بدء ويندوز
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            يفتح النظام فور تشغيل الكمبيوتر
                          </div>
                        </div>
                      </div>
                      <SwitchToggle
                        checked={shellStatus.config.launchOnStartup}
                        disabled={isUpdatingShell}
                        ariaLabel="التشغيل التلقائي مع ويندوز"
                        onChange={(checked) => handleToggleWindowsStartup(checked)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4 px-4 py-3 bg-white/[0.015]">
                      <div>
                        <div className="font-semibold text-zinc-100">
                          إخفاء من شريط المهام و Alt+Tab
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          تثبيت النوافذ خلف البرامج المفتوحة كجزء من سطح المكتب
                        </div>
                      </div>
                      <SwitchToggle
                        checked={shellStatus.config.hideFromTaskbar}
                        disabled={isUpdatingShell || !shellStatus.config.enabled}
                        ariaLabel="إخفاء من شريط المهام"
                        onChange={(hideFromTaskbar) => handleDesktopShellPatch({ hideFromTaskbar })}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4 px-4 py-3 bg-white/[0.015]">
                      <div>
                        <div className="font-semibold text-zinc-100">مزامنة خلفية ويندوز الحقيقية</div>
                        <div className="text-[11px] text-zinc-500">
                          عرض ضبابي متناسق فوق خلفية جهازك الحالية
                        </div>
                      </div>
                      <SwitchToggle
                        checked={shellStatus.config.syncWindowsWallpaper}
                        disabled={isUpdatingShell || !shellStatus.config.enabled}
                        ariaLabel="مزامنة خلفية ويندوز"
                        onChange={(syncWindowsWallpaper) =>
                          handleDesktopShellPatch({ syncWindowsWallpaper })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4 px-4 py-3 bg-white/[0.015]">
                      <div>
                        <div className="font-semibold text-zinc-100">نافذة شفافة بالكامل</div>
                        <div className="text-[11px] text-zinc-500">
                          شفافية مباشرة للبطاقات فوق الخلفيات المتحركة
                        </div>
                      </div>
                      <SwitchToggle
                        checked={shellStatus.config.transparentWidgets}
                        disabled={isUpdatingShell || !shellStatus.config.enabled}
                        ariaLabel="تفعيل نافذة شفافة بالكامل"
                        onChange={(transparentWidgets) =>
                          handleDesktopShellPatch({ transparentWidgets })
                        }
                      />
                    </div>
                  </div>

                  {/* Opacity Slider */}
                  <div className="px-4 py-3 rounded-xl bg-white/[0.02] border border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <label
                      htmlFor="desktop-widget-opacity-slider"
                      className="flex items-center gap-2 font-semibold text-zinc-200"
                    >
                      <Layers className="w-3.5 h-3.5 text-zinc-400" />
                      <span>شفافية بطاقات سطح المكتب</span>
                    </label>
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <input
                        id="desktop-widget-opacity-slider"
                        type="range"
                        min={0.14}
                        max={0.78}
                        step={0.02}
                        value={shellStatus.config.widgetOpacity}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setShellStatus((prev) => ({
                            ...prev,
                            config: { ...prev.config, widgetOpacity: val },
                          }));
                          onDesktopShellStatusChange?.({
                            ...shellStatus,
                            config: { ...shellStatus.config, widgetOpacity: val },
                          });
                        }}
                        onMouseUp={(e) =>
                          handleDesktopShellPatch({
                            widgetOpacity: Number((e.target as HTMLInputElement).value),
                          })
                        }
                        onTouchEnd={(e) =>
                          handleDesktopShellPatch({
                            widgetOpacity: Number((e.target as HTMLInputElement).value),
                          })
                        }
                        onKeyUp={(e) =>
                          handleDesktopShellPatch({
                            widgetOpacity: Number((e.target as HTMLInputElement).value),
                          })
                        }
                        className="flex-1 accent-white cursor-pointer"
                      />
                      <span className="font-mono text-xs font-bold text-zinc-200 w-10 text-left tabular-nums">
                        {Math.round(shellStatus.config.widgetOpacity * 100)}%
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await reapplyDesktopShellBounds();
                        const msg = ok
                          ? 'تمت إعادة محاذاة النوافذ فوق شريط المهام بدقة'
                          : 'تعمل المحاذاة الفورية عند تشغيل تطبيق NEXUS على ويندوز';
                        setShellStatusMsg(msg);
                        onShowToast?.(msg);
                      }}
                      className="h-9 px-4 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Monitor className="w-3.5 h-3.5" />
                      <span>تثبيت فوق شريط المهام</span>
                    </button>
                    <button
                      type="button"
                      onClick={onToggleTrueFullscreen}
                      className="h-9 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.09] text-zinc-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Maximize className="w-3.5 h-3.5" />
                      <span>ملء الشاشة (F11)</span>
                    </button>
                  </div>

                  {shellStatusMsg && (
                    <div className="px-3 py-2 rounded-lg bg-white/[0.05] border border-white/[0.1] text-zinc-200 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{shellStatusMsg}</span>
                    </div>
                  )}
                </div>

                {/* File Associations Card */}
                <div
                  data-testid="system-file-associations-card"
                  className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Film className="w-4 h-4 text-zinc-300" />
                      <div>
                        <h4 className="font-bold text-white text-[13px]">
                          المشغّل الافتراضي لملفات النظام
                        </h4>
                        <p className="text-[11px] text-zinc-400">
                          افتح الصور والفيديوهات والصوتيات مباشرة داخل NEXUS بنقرة مزدوجة من ويندوز.
                        </p>
                      </div>
                    </div>
                    {fileAssocStatus && (
                      <span className="text-[11px] font-mono text-zinc-300 tabular-nums">
                        {fileAssocStatus.defaultActiveCounts.total} / {fileAssocStatus.counts.total} صيغة
                      </span>
                    )}
                  </div>

                  {fileAssocStatus && (
                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                      <div className="px-3 py-2 rounded-lg bg-black/20 border border-white/[0.08] flex items-center justify-between">
                        <span className="text-zinc-400 font-semibold">الصور</span>
                        <span className="font-mono text-zinc-200 tabular-nums">
                          {fileAssocStatus.defaultActiveCounts.images}/{fileAssocStatus.counts.images}
                        </span>
                      </div>
                      <div className="px-3 py-2 rounded-lg bg-black/20 border border-white/[0.08] flex items-center justify-between">
                        <span className="text-zinc-400 font-semibold">الفيديو</span>
                        <span className="font-mono text-zinc-200 tabular-nums">
                          {fileAssocStatus.defaultActiveCounts.videos}/{fileAssocStatus.counts.videos}
                        </span>
                      </div>
                      <div className="px-3 py-2 rounded-lg bg-black/20 border border-white/[0.08] flex items-center justify-between">
                        <span className="text-zinc-400 font-semibold">الصوتيات</span>
                        <span className="font-mono text-zinc-200 tabular-nums">
                          {fileAssocStatus.defaultActiveCounts.audio}/{fileAssocStatus.counts.audio}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isRegisteringAssoc}
                      onClick={() => handleRegisterFileAssociations(true)}
                      className="h-9 px-4 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 font-bold cursor-pointer"
                    >
                      تفعيل وفتح إعدادات ويندوز
                    </button>
                    <button
                      type="button"
                      disabled={isRegisteringAssoc}
                      onClick={() => handleRegisterFileAssociations(false)}
                      className="h-9 px-3.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.15] disabled:opacity-50 border border-white/[0.1] text-zinc-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>تحديث الصيغ</span>
                    </button>
                  </div>

                  {assocStatusMsg && (
                    <div className="px-3 py-2 rounded-lg bg-white/[0.06] border border-white/[0.12] text-zinc-200 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{assocStatusMsg}</span>
                    </div>
                  )}
                </div>

                {/* Windows System Font Card */}
                <div
                  data-testid="system-windows-font-card"
                  className="p-5 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-white/[0.07] border border-white/[0.1] text-zinc-100 font-bold text-xs flex items-center justify-center">
                        ع
                      </span>
                      <div>
                        <h4 className="font-bold text-white text-[13px]">
                          خط ثمانية الافتراضي لويندوز (Thmanyah Sans)
                        </h4>
                        <p className="text-[11px] text-zinc-400">
                          استبدال خط القوائم والنوافذ في ويندوز مع الحفاظ على خطوط الأيقونات.
                        </p>
                      </div>
                    </div>
                    {winFontStatus && (
                      <span className="text-[11px] text-zinc-400">
                        {winFontStatus.systemDefaultActive
                          ? 'مفعّل'
                          : winFontStatus.currentSubstitute || 'Segoe UI'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isUpdatingWinFont}
                      onClick={() => handleWindowsSystemFontAction('apply')}
                      className="h-9 px-4 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 font-bold cursor-pointer"
                    >
                      تطبيق خط ثمانية على النظام
                    </button>
                    <button
                      type="button"
                      disabled={isUpdatingWinFont}
                      onClick={() => handleWindowsSystemFontAction('restore')}
                      className="h-9 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-50 border border-white/[0.09] text-zinc-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة خط ويندوز</span>
                    </button>
                  </div>

                  {winFontMsg && (
                    <div className="px-3 py-2 rounded-lg bg-white/[0.05] border border-white/[0.1] text-zinc-200 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{winFontMsg}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
