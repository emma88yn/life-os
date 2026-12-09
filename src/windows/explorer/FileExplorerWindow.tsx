import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ClipboardPaste,
  Copy,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  FileText,
  Film,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Home,
  Image as ImageIcon,
  Images,
  LayoutGrid,
  LayoutList,
  List,
  Monitor,
  Music,
  PanelLeft,
  Pin,
  PinOff,
  Plus,
  RotateCw,
  Scissors,
  Search,
  TableProperties,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ExplorerClipboardState,
  ExplorerDriveInfo,
  ExplorerEntry,
  ExplorerQuickAccessItem,
  ExplorerSortDirection,
  ExplorerSortField,
  ExplorerTabState,
  ExplorerViewMode,
} from '../../types/nexus.ts';
import {
  computeExplorerSelectionSummary,
  EXPLORER_ALBUM_PATH,
  EXPLORER_THIS_PC_PATH,
  formatExplorerBytes,
  formatExplorerDate,
  getExplorerParentPath,
  getExplorerTabTitle,
  normalizeExplorerPath,
  parseExplorerBreadcrumbs,
  sortExplorerEntries,
  validateExplorerItemName,
} from '../../utils/nexusLogic.ts';
import {
  copyExplorerItems,
  createExplorerItem,
  deleteExplorerItems,
  fetchExplorerDirectory,
  fetchExplorerRoots,
  moveExplorerItems,
  openExplorerExternal,
  renameExplorerItem,
  revealFileInExplorer,
  searchExplorerDirectory,
} from '../../utils/nativeBridge.ts';
import { WindowExitButton } from '../../shared/WindowExitButton.tsx';
import { ExplorerFileIcon } from './ExplorerFileIcon.tsx';
import { ExplorerPreviewPane } from './ExplorerPreviewPane.tsx';
import { ExplorerPropertiesModal } from './ExplorerPropertiesModal.tsx';
import {
  ExplorerContextMenu,
  type ExplorerContextMenuState,
} from './ExplorerContextMenu.tsx';

export interface FileExplorerWindowProps {
  onExitHome: () => void;
  onNotify: (message: string) => void;
  onOpenImageInNexus: (entry: ExplorerEntry, siblingImages: ExplorerEntry[]) => void;
  onOpenVideoInNexus: (entry: ExplorerEntry) => void;
  onOpenAudioInNexus: (entry: ExplorerEntry, siblingAudios: ExplorerEntry[]) => void;
  onOpenPdfInNexus: (entry: ExplorerEntry) => void;
  initialPath?: string;
  externalNavigation?: { path: string; nonce: number } | null;
  albumCount?: number;
  renderAlbumWorkspace?: () => React.ReactNode;
}

const PINNED_STORAGE_KEY = 'NEXUS_EXPLORER_CUSTOM_PINS_V1';
const UNPINNED_DEFAULTS_KEY = 'NEXUS_EXPLORER_UNPINNED_DEFAULTS_V1';
const VIEW_PREFS_STORAGE_KEY = 'NEXUS_EXPLORER_PREFS_V1';

interface ExplorerViewPrefs {
  viewMode: ExplorerViewMode;
  sortField: ExplorerSortField;
  sortDir: ExplorerSortDirection;
  showHidden: boolean;
  showPreviewPane: boolean;
}

const DEFAULT_VIEW_PREFS: ExplorerViewPrefs = {
  viewMode: 'details',
  sortField: 'name',
  sortDir: 'asc',
  showHidden: false,
  showPreviewPane: true,
};

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function createTab(initialPath: string): ExplorerTabState {
  const safePath = normalizeExplorerPath(initialPath || EXPLORER_THIS_PC_PATH);
  return {
    id: `exp-tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    path: safePath,
    title: getExplorerTabTitle(safePath),
    history: [safePath],
    historyIndex: 0,
    searchQuery: '',
  };
}

function renderQuickAccessIcon(key?: ExplorerQuickAccessItem['key']) {
  const cls = 'w-4 h-4 shrink-0';
  switch (key) {
    case 'desktop':
      return <Monitor className={`${cls} text-sky-300/90`} />;
    case 'downloads':
      return <Download className={`${cls} text-emerald-300/90`} />;
    case 'documents':
      return <FileText className={`${cls} text-blue-300/90`} />;
    case 'pictures':
      return <ImageIcon className={`${cls} text-cyan-300/90`} />;
    case 'music':
      return <Music className={`${cls} text-violet-300/90`} />;
    case 'videos':
      return <Film className={`${cls} text-rose-300/90`} />;
    case 'home':
      return <Home className={`${cls} text-zinc-200`} />;
    default:
      return <Folder className={`${cls} text-amber-300/90`} fill="currentColor" fillOpacity={0.22} />;
  }
}

interface TreeNodeProps {
  path: string;
  label: string;
  depth: number;
  icon: 'drive' | 'folder';
  activePath: string;
  expandedPaths: Record<string, boolean>;
  treeChildrenMap: Record<string, ExplorerEntry[]>;
  loadingTreePaths: Record<string, boolean>;
  onToggleExpand: (path: string) => void;
  onNavigate: (path: string) => void;
}

const NavTreeNode: React.FC<TreeNodeProps> = React.memo(
  ({
    path,
    label,
    depth,
    icon,
    activePath,
    expandedPaths,
    treeChildrenMap,
    loadingTreePaths,
    onToggleExpand,
    onNavigate,
  }) => {
    const isExpanded = !!expandedPaths[path];
    const isActive = activePath === path;
    const isLoading = !!loadingTreePaths[path];
    const children = treeChildrenMap[path] || [];

    return (
      <div>
        <div
          className={`group flex items-center gap-1 h-7 rounded-lg text-[12px] transition-colors cursor-pointer select-none ${
            isActive
              ? 'bg-white/14 text-white font-semibold'
              : 'text-zinc-300 hover:bg-white/[0.07] hover:text-zinc-100'
          }`}
          style={{ paddingRight: `${8 + depth * 14}px`, paddingLeft: '6px' }}
          onClick={() => onNavigate(path)}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(path);
            }}
            aria-label={isExpanded ? 'طي المجلد' : 'توسيع المجلد'}
            className="w-5 h-5 rounded flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
          >
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>
          {icon === 'drive' ? (
            <HardDrive className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
          ) : (
            <Folder
              className="w-3.5 h-3.5 text-amber-300/90 shrink-0"
              fill="currentColor"
              fillOpacity={0.22}
            />
          )}
          <span className="truncate flex-1 text-right">{label}</span>
        </div>
        {isExpanded && (
          <div>
            {isLoading && children.length === 0 ? (
              <div
                className="py-1 text-[11px] text-zinc-500"
                style={{ paddingRight: `${32 + depth * 14}px` }}
              >
                جاري التحميل...
              </div>
            ) : children.length === 0 ? (
              <div
                className="py-1 text-[11px] text-zinc-500"
                style={{ paddingRight: `${32 + depth * 14}px` }}
              >
                (فارغ)
              </div>
            ) : (
              children.map((child) => (
                <NavTreeNode
                  key={child.path}
                  path={child.path}
                  label={child.name}
                  depth={depth + 1}
                  icon="folder"
                  activePath={activePath}
                  expandedPaths={expandedPaths}
                  treeChildrenMap={treeChildrenMap}
                  loadingTreePaths={loadingTreePaths}
                  onToggleExpand={onToggleExpand}
                  onNavigate={onNavigate}
                />
              ))
            )}
          </div>
        )}
      </div>
    );
  }
);

NavTreeNode.displayName = 'NavTreeNode';

export const FileExplorerWindow: React.FC<FileExplorerWindowProps> = ({
  onExitHome,
  onNotify,
  onOpenImageInNexus,
  onOpenVideoInNexus,
  onOpenAudioInNexus,
  onOpenPdfInNexus,
  initialPath,
  externalNavigation,
  albumCount = 0,
  renderAlbumWorkspace,
}) => {
  // Preferences
  const [prefs, setPrefs] = useState<ExplorerViewPrefs>(() => ({
    ...DEFAULT_VIEW_PREFS,
    ...readStoredJson<Partial<ExplorerViewPrefs>>(VIEW_PREFS_STORAGE_KEY, {}),
  }));

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage quota
    }
  }, [prefs]);

  // Tabs state
  const [tabs, setTabs] = useState<ExplorerTabState[]>(() => [
    createTab(externalNavigation?.path || initialPath || EXPLORER_THIS_PC_PATH),
  ]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);
  const lastExternalNavNonceRef = useRef<number>(externalNavigation?.nonce ?? 0);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  // Roots (Quick Access + Drives)
  const [defaultQuickAccess, setDefaultQuickAccess] = useState<ExplorerQuickAccessItem[]>([]);
  const [drives, setDrives] = useState<ExplorerDriveInfo[]>([]);
  const [platform, setPlatform] = useState<string>('linux');
  const [rootsLoading, setRootsLoading] = useState(true);

  const [customPins, setCustomPins] = useState<ExplorerQuickAccessItem[]>(() =>
    readStoredJson<ExplorerQuickAccessItem[]>(PINNED_STORAGE_KEY, [])
  );
  const [unpinnedDefaults, setUnpinnedDefaults] = useState<string[]>(() =>
    readStoredJson<string[]>(UNPINNED_DEFAULTS_KEY, [])
  );

  // Sidebar expand states
  const [quickAccessExpanded, setQuickAccessExpanded] = useState(true);
  const [thisPcExpanded, setThisPcExpanded] = useState(true);
  const [expandedTreePaths, setExpandedTreePaths] = useState<Record<string, boolean>>({});
  const [treeChildrenMap, setTreeChildrenMap] = useState<Record<string, ExplorerEntry[]>>({});
  const [loadingTreePaths, setLoadingTreePaths] = useState<Record<string, boolean>>({});

  // Current directory entries & search results
  const [entries, setEntries] = useState<ExplorerEntry[]>([]);
  const [dirLoading, setDirLoading] = useState(false);
  const [dirError, setDirError] = useState('');
  const [searchResults, setSearchResults] = useState<ExplorerEntry[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchTruncated, setSearchTruncated] = useState(false);

  // Selection, clipboard, rename, modals, menus
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [selectionAnchorPath, setSelectionAnchorPath] = useState<string | null>(null);
  const [clipboard, setClipboard] = useState<ExplorerClipboardState | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [contextMenu, setContextMenu] = useState<ExplorerContextMenuState | null>(null);
  const [propertiesPath, setPropertiesPath] = useState<string | null>(null);
  const [permanentDeletePaths, setPermanentDeletePaths] = useState<string[] | null>(null);

  // Address bar editing
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [addressInput, setAddressInput] = useState('');
  const addressInputRef = useRef<HTMLInputElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Command bar dropdowns
  const [openDropdown, setOpenDropdown] = useState<'new' | 'sort' | 'view' | null>(null);
  const commandBarRef = useRef<HTMLDivElement | null>(null);

  // Marquee drag selection
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  // Persist custom pins & unpinned defaults
  useEffect(() => {
    try {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(customPins));
    } catch {}
  }, [customPins]);

  useEffect(() => {
    try {
      localStorage.setItem(UNPINNED_DEFAULTS_KEY, JSON.stringify(unpinnedDefaults));
    } catch {}
  }, [unpinnedDefaults]);

  // Load roots on mount
  const loadRoots = useCallback(async () => {
    setRootsLoading(true);
    try {
      const res = await fetchExplorerRoots();
      setDefaultQuickAccess((res.quickAccess || []).filter((item) => item.exists !== false));
      setDrives(res.drives || []);
      setPlatform(res.platform || 'linux');
    } catch {
      onNotify('تعذر قراءة محركات الأقراص من النظام');
    } finally {
      setRootsLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadRoots();
  }, [loadRoots]);

  // Combined Quick Access items
  const quickAccessItems = useMemo(() => {
    const visibleDefaults = defaultQuickAccess.filter(
      (item) => !unpinnedDefaults.includes(item.path)
    );
    const defaultPathSet = new Set(visibleDefaults.map((i) => i.path));
    const extras = customPins.filter((p) => !defaultPathSet.has(p.path));
    return [...visibleDefaults, ...extras];
  }, [defaultQuickAccess, unpinnedDefaults, customPins]);

  const pinnedPathSet = useMemo(
    () => new Set(quickAccessItems.map((i) => i.path)),
    [quickAccessItems]
  );

  // Directory loader
  const loadDirectory = useCallback(
    async (targetPath: string, includeHidden: boolean) => {
      if (targetPath === EXPLORER_THIS_PC_PATH || targetPath === EXPLORER_ALBUM_PATH) {
        setEntries([]);
        setDirError('');
        setDirLoading(false);
        return;
      }
      setDirLoading(true);
      setDirError('');
      try {
        const res = await fetchExplorerDirectory(targetPath, includeHidden);
        setEntries(res.entries || []);
        if (res.path && res.path !== targetPath) {
          setTabs((prev) =>
            prev.map((t) =>
              t.id === activeTabId && t.path === targetPath
                ? {
                    ...t,
                    path: res.path,
                    title: getExplorerTabTitle(res.path),
                    history: t.history.map((h, idx) => (idx === t.historyIndex ? res.path : h)),
                  }
                : t
            )
          );
        }
      } catch (err) {
        setEntries([]);
        setDirError(err instanceof Error ? err.message : 'تعذر فتح المجلد');
      } finally {
        setDirLoading(false);
      }
    },
    [activeTabId]
  );

  useEffect(() => {
    setSelectedPaths([]);
    setSelectionAnchorPath(null);
    setRenamingPath(null);
    setContextMenu(null);
    void loadDirectory(activeTab.path, prefs.showHidden);
  }, [activeTab.id, activeTab.path, prefs.showHidden, loadDirectory]);

  // Debounced live search within active tab folder
  useEffect(() => {
    const q = activeTab.searchQuery.trim();
    if (!q || activeTab.path === EXPLORER_THIS_PC_PATH || activeTab.path === EXPLORER_ALBUM_PATH) {
      setSearchResults(null);
      setSearchLoading(false);
      setSearchTruncated(false);
      return;
    }
    const controller = new AbortController();
    setSearchLoading(true);
    const timer = window.setTimeout(() => {
      searchExplorerDirectory(activeTab.path, q, prefs.showHidden, controller.signal)
        .then((res) => {
          setSearchResults(res.entries || []);
          setSearchTruncated(!!res.truncated);
          setSearchLoading(false);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setSearchResults([]);
          setSearchLoading(false);
        });
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeTab.path, activeTab.searchQuery, prefs.showHidden]);

  // Close command bar dropdowns on outside click
  useEffect(() => {
    if (!openDropdown) return;
    const onDown = (e: MouseEvent) => {
      if (commandBarRef.current && !commandBarRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [openDropdown]);

  // Displayed sorted entries
  const rawDisplayedEntries = searchResults !== null ? searchResults : entries;
  const displayedEntries = useMemo(
    () => sortExplorerEntries(rawDisplayedEntries, prefs.sortField, prefs.sortDir),
    [rawDisplayedEntries, prefs.sortField, prefs.sortDir]
  );

  const entryByPath = useMemo(() => {
    const map = new Map<string, ExplorerEntry>();
    for (const item of displayedEntries) {
      map.set(item.path, item);
    }
    return map;
  }, [displayedEntries]);

  const selectedEntries = useMemo(
    () =>
      selectedPaths
        .map((p) => entryByPath.get(p))
        .filter((e): e is ExplorerEntry => Boolean(e)),
    [selectedPaths, entryByPath]
  );

  const selectedPathSet = useMemo(() => new Set(selectedPaths), [selectedPaths]);
  const cutPathSet = useMemo(
    () => new Set(clipboard?.mode === 'cut' ? clipboard.paths : []),
    [clipboard]
  );

  // Navigation helpers
  const navigateTo = useCallback(
    (rawPath: string) => {
      const normalized = normalizeExplorerPath(rawPath || EXPLORER_THIS_PC_PATH);
      setIsEditingAddress(false);
      setOpenDropdown(null);
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== activeTabId) return t;
          if (t.path === normalized && !t.searchQuery) return t;
          const nextHistory = t.history.slice(0, t.historyIndex + 1);
          if (nextHistory[nextHistory.length - 1] !== normalized) {
            nextHistory.push(normalized);
          }
          return {
            ...t,
            path: normalized,
            title: getExplorerTabTitle(normalized),
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
            searchQuery: '',
          };
        })
      );
    },
    [activeTabId]
  );

  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.history.length - 1;
  const canGoUp = activeTab.path !== EXPLORER_THIS_PC_PATH;
  const parentPath = canGoUp ? getExplorerParentPath(activeTab.path) : null;

  const goBack = useCallback(() => {
    if (!canGoBack) return;
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTabId || t.historyIndex <= 0) return t;
        const nextIdx = t.historyIndex - 1;
        const nextPath = t.history[nextIdx];
        return {
          ...t,
          historyIndex: nextIdx,
          path: nextPath,
          title: getExplorerTabTitle(nextPath),
          searchQuery: '',
        };
      })
    );
  }, [activeTabId, canGoBack]);

  const goForward = useCallback(() => {
    if (!canGoForward) return;
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTabId || t.historyIndex >= t.history.length - 1) return t;
        const nextIdx = t.historyIndex + 1;
        const nextPath = t.history[nextIdx];
        return {
          ...t,
          historyIndex: nextIdx,
          path: nextPath,
          title: getExplorerTabTitle(nextPath),
          searchQuery: '',
        };
      })
    );
  }, [activeTabId, canGoForward]);

  const goUp = useCallback(() => {
    if (parentPath) navigateTo(parentPath);
  }, [parentPath, navigateTo]);

  const refreshCurrent = useCallback(async () => {
    if (activeTab.path === EXPLORER_THIS_PC_PATH) {
      await loadRoots();
    } else {
      await loadDirectory(activeTab.path, prefs.showHidden);
      if (expandedTreePaths[activeTab.path]) {
        fetchExplorerDirectory(activeTab.path, prefs.showHidden)
          .then((res) => {
            setTreeChildrenMap((prev) => ({
              ...prev,
              [activeTab.path]: (res.entries || []).filter((i) => i.isDirectory),
            }));
          })
          .catch(() => {});
      }
    }
  }, [activeTab.path, prefs.showHidden, loadRoots, loadDirectory, expandedTreePaths]);

  // Tab operations
  const openNewTab = useCallback((path = EXPLORER_THIS_PC_PATH) => {
    const newTab = createTab(path);
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
  }, []);

  const closeTab = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) {
          const fresh = createTab(EXPLORER_THIS_PC_PATH);
          setActiveTabId(fresh.id);
          return [fresh];
        }
        const idx = prev.findIndex((t) => t.id === tabId);
        const next = prev.filter((t) => t.id !== tabId);
        if (tabId === activeTabId) {
          const fallback = next[Math.max(0, idx - 1)] || next[0];
          setActiveTabId(fallback.id);
        }
        return next;
      });
    },
    [activeTabId]
  );

  // Tree node expansion
  const handleToggleTreeExpand = useCallback(
    async (nodePath: string) => {
      const willExpand = !expandedTreePaths[nodePath];
      setExpandedTreePaths((prev) => ({ ...prev, [nodePath]: willExpand }));
      if (willExpand && !treeChildrenMap[nodePath]) {
        setLoadingTreePaths((prev) => ({ ...prev, [nodePath]: true }));
        try {
          const res = await fetchExplorerDirectory(nodePath, prefs.showHidden);
          const subDirs = (res.entries || []).filter((i) => i.isDirectory);
          setTreeChildrenMap((prev) => ({ ...prev, [nodePath]: subDirs }));
        } catch {
          setTreeChildrenMap((prev) => ({ ...prev, [nodePath]: [] }));
        } finally {
          setLoadingTreePaths((prev) => ({ ...prev, [nodePath]: false }));
        }
      }
    },
    [expandedTreePaths, treeChildrenMap, prefs.showHidden]
  );

  // Pin / Unpin Quick Access
  const handleTogglePin = useCallback(
    (entry: ExplorerEntry) => {
      if (!entry.isDirectory) return;
      const isDefault = defaultQuickAccess.some((d) => d.path === entry.path);
      if (pinnedPathSet.has(entry.path)) {
        if (isDefault) {
          setUnpinnedDefaults((prev) =>
            prev.includes(entry.path) ? prev : [...prev, entry.path]
          );
        } else {
          setCustomPins((prev) => prev.filter((p) => p.path !== entry.path));
        }
        onNotify(`تم إلغاء تثبيت "${entry.name}" من الوصول السريع`);
      } else {
        if (isDefault) {
          setUnpinnedDefaults((prev) => prev.filter((p) => p !== entry.path));
        } else {
          setCustomPins((prev) => [
            ...prev,
            {
              id: `pin-${Date.now()}`,
              key: 'custom',
              label: entry.name,
              path: entry.path,
              pinned: true,
              exists: true,
            },
          ]);
        }
        onNotify(`تم تثبيت "${entry.name}" في الوصول السريع`);
      }
    },
    [defaultQuickAccess, pinnedPathSet, onNotify]
  );

  const handleUnpinPath = useCallback(
    (item: ExplorerQuickAccessItem) => {
      const isDefault = defaultQuickAccess.some((d) => d.path === item.path);
      if (isDefault) {
        setUnpinnedDefaults((prev) => (prev.includes(item.path) ? prev : [...prev, item.path]));
      } else {
        setCustomPins((prev) => prev.filter((p) => p.path !== item.path));
      }
      onNotify(`تم إزالة "${item.label}" من الوصول السريع`);
    },
    [defaultQuickAccess, onNotify]
  );

  // Open entry (folder, NEXUS media viewers, or OS default app)
  const handleOpenEntry = useCallback(
    async (entry: ExplorerEntry) => {
      if (entry.isDirectory) {
        navigateTo(entry.path);
        return;
      }
      if (entry.category === 'image') {
        const siblingImages = displayedEntries.filter((e) => !e.isDirectory && e.category === 'image');
        onOpenImageInNexus(entry, siblingImages);
        return;
      }
      if (entry.category === 'video') {
        onOpenVideoInNexus(entry);
        return;
      }
      if (entry.category === 'audio') {
        const siblingAudios = displayedEntries.filter((e) => !e.isDirectory && e.category === 'audio');
        onOpenAudioInNexus(entry, siblingAudios);
        return;
      }
      if (entry.category === 'pdf') {
        onOpenPdfInNexus(entry);
        return;
      }
      const res = await openExplorerExternal(entry.path);
      if (!res.success) {
        onNotify(res.message || 'تعذر فتح الملف بالتطبيق الافتراضي');
      } else {
        onNotify(`تم فتح "${entry.name}"`);
      }
    },
    [
      navigateTo,
      displayedEntries,
      onOpenImageInNexus,
      onOpenVideoInNexus,
      onOpenAudioInNexus,
      onOpenPdfInNexus,
      onNotify,
    ]
  );

  const handleOpenExternal = useCallback(
    async (entry: ExplorerEntry) => {
      const res = await openExplorerExternal(entry.path);
      if (!res.success) {
        onNotify(res.message || 'تعذر فتح الملف بالنظام');
      } else {
        onNotify(`تم فتح "${entry.name}" بالتطبيق الافتراضي`);
      }
    },
    [onNotify]
  );

  // Copy path to system clipboard
  const handleCopyPath = useCallback(
    async (targetPath: string) => {
      try {
        await navigator.clipboard.writeText(targetPath);
        onNotify('تم نسخ المسار إلى الحافظة');
      } catch {
        onNotify('تعذر النسخ إلى الحافظة');
      }
    },
    [onNotify]
  );

  // Inline Rename
  const beginInlineRename = useCallback((entry: ExplorerEntry) => {
    setRenamingPath(entry.path);
    setRenameDraft(entry.name);
    window.setTimeout(() => {
      const input = renameInputRef.current;
      if (!input) return;
      input.focus();
      if (!entry.isDirectory && entry.name.includes('.')) {
        const lastDot = entry.name.lastIndexOf('.');
        if (lastDot > 0) {
          input.setSelectionRange(0, lastDot);
          return;
        }
      }
      input.select();
    }, 10);
  }, []);

  const commitInlineRename = useCallback(async () => {
    if (!renamingPath) return;
    const original = entryByPath.get(renamingPath);
    const trimmed = renameDraft.trim();
    setRenamingPath(null);
    if (!original || !trimmed || trimmed === original.name) return;
    const validation = validateExplorerItemName(trimmed);
    if (!validation.valid) {
      onNotify(validation.reason || 'الاسم غير صالح');
      return;
    }
    const res = await renameExplorerItem(original.path, trimmed);
    if (!res.success) {
      onNotify(res.message || 'تعذر إعادة التسمية');
      return;
    }
    await refreshCurrent();
    if (res.entry?.path) {
      setSelectedPaths([res.entry.path]);
      setSelectionAnchorPath(res.entry.path);
    }
    onNotify(`تم تغيير الاسم إلى "${trimmed}"`);
  }, [renamingPath, renameDraft, entryByPath, onNotify, refreshCurrent]);

  // Create Folder or Text File (Windows 11 immediate inline create + F2 rename)
  const handleCreateItem = useCallback(
    async (kind: 'folder' | 'file') => {
      setOpenDropdown(null);
      if (activeTab.path === EXPLORER_THIS_PC_PATH) {
        onNotify('اختر قرصاً أو مجلداً أولاً للإنشاء بداخله');
        return;
      }
      const existingNames = new Set(entries.map((e) => e.name.toLowerCase()));
      const base = kind === 'folder' ? 'مجلد جديد' : 'مستند نصي جديد';
      const ext = kind === 'file' ? '.txt' : '';
      let candidate = `${base}${ext}`;
      let counter = 2;
      while (existingNames.has(candidate.toLowerCase())) {
        candidate = `${base} (${counter})${ext}`;
        counter += 1;
      }
      const res = await createExplorerItem(activeTab.path, candidate, kind, '', true);
      if (!res.success || !res.entry) {
        onNotify(res.message || 'تعذر إنشاء العنصر');
        return;
      }
      const created = res.entry;
      await refreshCurrent();
      setSelectedPaths([created.path]);
      setSelectionAnchorPath(created.path);
      beginInlineRename(created);
    },
    [activeTab.path, entries, onNotify, refreshCurrent, beginInlineRename]
  );

  // Clipboard Cut / Copy / Paste
  const handleCopySelected = useCallback(() => {
    if (selectedPaths.length === 0) return;
    setClipboard({ mode: 'copy', paths: [...selectedPaths] });
    onNotify(`تم نسخ ${selectedPaths.length} عنصر إلى الحافظة`);
  }, [selectedPaths, onNotify]);

  const handleCutSelected = useCallback(() => {
    if (selectedPaths.length === 0) return;
    setClipboard({ mode: 'cut', paths: [...selectedPaths] });
    onNotify(`تم قص ${selectedPaths.length} عنصر`);
  }, [selectedPaths, onNotify]);

  const handlePaste = useCallback(
    async (overrideDestDir?: string) => {
      const destDir = overrideDestDir || activeTab.path;
      if (!clipboard || clipboard.paths.length === 0 || destDir === EXPLORER_THIS_PC_PATH) return;
      if (clipboard.mode === 'copy') {
        const res = await copyExplorerItems(clipboard.paths, destDir);
        if (!res.success) {
          onNotify(res.message || 'تعذر إتمام عملية النسخ');
          return;
        }
        await refreshCurrent();
        if (!overrideDestDir && res.copied && res.copied.length > 0) {
          setSelectedPaths(res.copied);
        }
        onNotify(res.message || `تم نسخ ${(res.copied || []).length} عنصر بنجاح`);
      } else {
        const res = await moveExplorerItems(clipboard.paths, destDir);
        if (!res.success) {
          onNotify(res.message || 'تعذر إتمام عملية النقل');
          return;
        }
        if (res.moved && res.moved.length > 0) {
          setClipboard(null);
        }
        await refreshCurrent();
        if (!overrideDestDir && res.moved && res.moved.length > 0) {
          setSelectedPaths(res.moved);
        }
        onNotify(res.message || `تم نقل ${(res.moved || []).length} عنصر بنجاح`);
      }
    },
    [clipboard, activeTab.path, onNotify, refreshCurrent]
  );

  // Delete (Recycle Bin by default, or permanent when confirmed)
  const executeDelete = useCallback(
    async (pathsToDelete: string[], permanent: boolean) => {
      if (pathsToDelete.length === 0) return;
      const res = await deleteExplorerItems(pathsToDelete, permanent);
      if (!res.success) {
        onNotify(res.message || 'تعذر حذف العناصر المحددة');
        return;
      }
      setSelectedPaths([]);
      setSelectionAnchorPath(null);
      await refreshCurrent();
      onNotify(
        res.message ||
          (permanent ? 'تم الحذف النهائي بنجاح' : 'تم نقل العناصر المحددة إلى سلة المحذوفات')
      );
    },
    [onNotify, refreshCurrent]
  );

  const handleDeleteSelected = useCallback(
    (permanent = false) => {
      if (selectedPaths.length === 0) return;
      if (permanent) {
        setPermanentDeletePaths([...selectedPaths]);
      } else {
        void executeDelete(selectedPaths, false);
      }
    },
    [selectedPaths, executeDelete]
  );

  // Item click selection (Single, Ctrl, Shift)
  const handleItemClick = useCallback(
    (e: React.MouseEvent, entry: ExplorerEntry) => {
      e.stopPropagation();
      setContextMenu(null);
      setOpenDropdown(null);

      if (e.shiftKey && selectionAnchorPath) {
        const anchorIdx = displayedEntries.findIndex((i) => i.path === selectionAnchorPath);
        const targetIdx = displayedEntries.findIndex((i) => i.path === entry.path);
        if (anchorIdx !== -1 && targetIdx !== -1) {
          const [start, end] =
            anchorIdx < targetIdx ? [anchorIdx, targetIdx] : [targetIdx, anchorIdx];
          const range = displayedEntries.slice(start, end + 1).map((i) => i.path);
          setSelectedPaths(range);
          return;
        }
      }

      if (e.ctrlKey || e.metaKey) {
        setSelectedPaths((prev) =>
          prev.includes(entry.path)
            ? prev.filter((p) => p !== entry.path)
            : [...prev, entry.path]
        );
        setSelectionAnchorPath(entry.path);
        return;
      }

      setSelectedPaths([entry.path]);
      setSelectionAnchorPath(entry.path);
    },
    [displayedEntries, selectionAnchorPath]
  );

  // Address bar editing activation
  const startEditingAddress = useCallback(() => {
    setAddressInput(activeTab.path === EXPLORER_THIS_PC_PATH ? '' : activeTab.path);
    setIsEditingAddress(true);
    window.setTimeout(() => {
      addressInputRef.current?.focus();
      addressInputRef.current?.select();
    }, 10);
  }, [activeTab.path]);

  // Marquee Drag Selection Handlers
  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0 || activeTab.path === EXPLORER_THIS_PC_PATH) return;
      const target = e.target as HTMLElement;
      if (
        target.closest('[data-explorer-item-path]') ||
        target.closest('button') ||
        target.closest('input')
      ) {
        return;
      }
      setContextMenu(null);
      setOpenDropdown(null);
      if (!e.ctrlKey && !e.metaKey) {
        setSelectedPaths([]);
        setSelectionAnchorPath(null);
      }
      setMarquee({
        startX: e.clientX,
        startY: e.clientY,
        curX: e.clientX,
        curY: e.clientY,
      });
    },
    [activeTab.path]
  );

  useEffect(() => {
    if (!marquee) return;
    const onMove = (e: MouseEvent) => {
      setMarquee((prev) => (prev ? { ...prev, curX: e.clientX, curY: e.clientY } : null));
      const container = mainScrollRef.current;
      if (!container) return;
      const left = Math.min(marquee.startX, e.clientX);
      const right = Math.max(marquee.startX, e.clientX);
      const top = Math.min(marquee.startY, e.clientY);
      const bottom = Math.max(marquee.startY, e.clientY);
      if (right - left < 4 && bottom - top < 4) return;
      const nodes = container.querySelectorAll<HTMLElement>('[data-explorer-item-path]');
      const hits: string[] = [];
      nodes.forEach((node) => {
        const rect = node.getBoundingClientRect();
        const intersects = !(
          rect.right < left ||
          rect.left > right ||
          rect.bottom < top ||
          rect.top > bottom
        );
        if (intersects) {
          const itemPath = node.getAttribute('data-explorer-item-path');
          if (itemPath) hits.push(itemPath);
        }
      });
      setSelectedPaths(hits);
    };
    const onUp = () => setMarquee(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [marquee]);

  // Windows 11 Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      // When viewing the embedded Album sub-window, delegate media/search/Escape keys to AlbumWindow
      if (activeTab.path === EXPLORER_ALBUM_PATH) {
        if (!isTyping && (e.ctrlKey || e.metaKey)) {
          const key = e.key.toLowerCase();
          if (key === 't') {
            e.preventDefault();
            openNewTab(EXPLORER_THIS_PC_PATH);
          } else if (key === 'w') {
            e.preventDefault();
            closeTab(activeTab.id);
          }
        }
        return;
      }

      if (e.key === 'Escape') {
        if (permanentDeletePaths) {
          e.preventDefault();
          e.stopImmediatePropagation();
          setPermanentDeletePaths(null);
          return;
        }
        if (propertiesPath) {
          e.preventDefault();
          e.stopImmediatePropagation();
          setPropertiesPath(null);
          return;
        }
        if (contextMenu) {
          e.preventDefault();
          e.stopImmediatePropagation();
          setContextMenu(null);
          return;
        }
        if (openDropdown) {
          e.preventDefault();
          e.stopImmediatePropagation();
          setOpenDropdown(null);
          return;
        }
        if (renamingPath) {
          e.preventDefault();
          e.stopImmediatePropagation();
          setRenamingPath(null);
          return;
        }
        if (isEditingAddress) {
          e.preventDefault();
          e.stopImmediatePropagation();
          setIsEditingAddress(false);
          return;
        }
        return;
      }

      if ((e.ctrlKey && e.key.toLowerCase() === 'l') || (e.altKey && e.key.toLowerCase() === 'd')) {
        e.preventDefault();
        startEditingAddress();
        return;
      }

      if (e.ctrlKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (isTyping) return;

      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        goBack();
        return;
      }
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        goForward();
        return;
      }
      if (e.altKey && e.key === 'ArrowUp') {
        e.preventDefault();
        goUp();
        return;
      }
      if (e.altKey && e.key === 'Enter' && selectedEntries.length === 1) {
        e.preventDefault();
        setPropertiesPath(selectedEntries[0].path);
        return;
      }

      if (e.key === 'F5') {
        e.preventDefault();
        void refreshCurrent();
        return;
      }
      if (e.key === 'F2' && selectedEntries.length === 1) {
        e.preventDefault();
        beginInlineRename(selectedEntries[0]);
        return;
      }
      if (e.key === 'Delete' && selectedPaths.length > 0) {
        e.preventDefault();
        handleDeleteSelected(e.shiftKey);
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (canGoUp) goUp();
        else if (canGoBack) goBack();
        return;
      }
      if (e.key === 'Enter' && selectedEntries.length === 1) {
        e.preventDefault();
        void handleOpenEntry(selectedEntries[0]);
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === 'a' && activeTab.path !== EXPLORER_THIS_PC_PATH) {
          e.preventDefault();
          setSelectedPaths(displayedEntries.map((i) => i.path));
          return;
        }
        if (key === 'c' && selectedPaths.length > 0) {
          e.preventDefault();
          handleCopySelected();
          return;
        }
        if (key === 'x' && selectedPaths.length > 0) {
          e.preventDefault();
          handleCutSelected();
          return;
        }
        if (key === 'v' && clipboard && activeTab.path !== EXPLORER_THIS_PC_PATH) {
          e.preventDefault();
          void handlePaste();
          return;
        }
        if (key === 't') {
          e.preventDefault();
          openNewTab(EXPLORER_THIS_PC_PATH);
          return;
        }
        if (key === 'w') {
          e.preventDefault();
          closeTab(activeTab.id);
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    permanentDeletePaths,
    propertiesPath,
    contextMenu,
    openDropdown,
    renamingPath,
    isEditingAddress,
    startEditingAddress,
    goBack,
    goForward,
    goUp,
    canGoUp,
    canGoBack,
    refreshCurrent,
    selectedEntries,
    selectedPaths,
    beginInlineRename,
    handleDeleteSelected,
    handleOpenEntry,
    activeTab.id,
    activeTab.path,
    displayedEntries,
    handleCopySelected,
    handleCutSelected,
    clipboard,
    handlePaste,
    openNewTab,
    closeTab,
  ]);

  const toggleSort = (field: ExplorerSortField) => {
    setPrefs((prev) => ({
      ...prev,
      sortField: field,
      sortDir: prev.sortField === field && prev.sortDir === 'asc' ? 'desc' : 'asc',
    }));
  };

  const breadcrumbs = useMemo(() => parseExplorerBreadcrumbs(activeTab.path), [activeTab.path]);
  const selectionSummary = useMemo(
    () => computeExplorerSelectionSummary(displayedEntries, selectedPathSet),
    [displayedEntries, selectedPathSet]
  );

  const isThisPc = activeTab.path === EXPLORER_THIS_PC_PATH;
  const isAlbumView = activeTab.path === EXPLORER_ALBUM_PATH && Boolean(renderAlbumWorkspace);
  const canCreateHere = !isThisPc && !isAlbumView && searchResults === null;
  const canPasteHere = Boolean(clipboard && clipboard.paths.length > 0 && canCreateHere);

  // Sync external navigation requests (e.g., clicking a Drive, Quick Access folder, or Album from Home/Palette)
  useEffect(() => {
    if (!externalNavigation || externalNavigation.nonce === lastExternalNavNonceRef.current) {
      return;
    }
    lastExternalNavNonceRef.current = externalNavigation.nonce;
    const target = normalizeExplorerPath(externalNavigation.path || EXPLORER_THIS_PC_PATH);
    if (target === EXPLORER_ALBUM_PATH) {
      const existingAlbumTab = tabs.find((t) => t.path === EXPLORER_ALBUM_PATH);
      if (existingAlbumTab) {
        setActiveTabId(existingAlbumTab.id);
      } else {
        openNewTab(EXPLORER_ALBUM_PATH);
      }
      return;
    }
    navigateTo(target);
  }, [externalNavigation, tabs, openNewTab, navigateTo]);

  const handleOpenAlbumInsideExplorer = useCallback(
    (asNewTab = false) => {
      const existingAlbumTab = tabs.find((t) => t.path === EXPLORER_ALBUM_PATH);
      if (existingAlbumTab) {
        setActiveTabId(existingAlbumTab.id);
        return;
      }
      if (asNewTab) {
        openNewTab(EXPLORER_ALBUM_PATH);
      } else {
        navigateTo(EXPLORER_ALBUM_PATH);
      }
    },
    [tabs, openNewTab, navigateTo]
  );

  const renderEntryLabel = (entry: ExplorerEntry, center = false) => {
    if (renamingPath === entry.path) {
      return (
        <input
          ref={renameInputRef}
          type="text"
          value={renameDraft}
          data-testid="explorer-inline-rename-input"
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onChange={(e) => setRenameDraft(e.target.value)}
          onBlur={() => void commitInlineRename()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void commitInlineRename();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              setRenamingPath(null);
            }
          }}
          className={`w-full px-1.5 py-0.5 rounded bg-zinc-950/90 border border-white/40 text-[12px] text-white outline-none ${
            center ? 'text-center' : 'text-right'
          }`}
        />
      );
    }
    return (
      <span
        dir="auto"
        className={`text-[12.5px] leading-snug text-zinc-100 ${
          center
            ? 'line-clamp-2 text-center break-words [overflow-wrap:anywhere] w-full'
            : 'block truncate'
        }`}
      >
        {entry.name}
      </span>
    );
  };

  return (
    <div
      dir="rtl"
      data-testid="file-explorer-window"
      className="w-full h-full flex flex-col rounded-2xl bg-zinc-900/72 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden text-zinc-100 select-none"
    >
      {/* ROW 1: Windows 11 Tabs Bar */}
      <header className="h-11 px-2.5 pt-1.5 flex items-end justify-between gap-2 bg-black/25 border-b border-white/10 shrink-0">
        <div className="flex items-end gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            const tabTitle = getExplorerTabTitle(tab.path);
            return (
              <div
                key={tab.id}
                data-testid={`explorer-tab-${tab.id}`}
                onClick={() => setActiveTabId(tab.id)}
                onMouseDown={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    closeTab(tab.id);
                  }
                }}
                className={`group relative h-9 min-w-[140px] max-w-[220px] px-3 rounded-t-xl flex items-center justify-between gap-2 text-[12px] border border-b-0 transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-zinc-800/80 border-white/15 text-white font-semibold'
                    : 'bg-transparent border-transparent text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {tab.path === EXPLORER_ALBUM_PATH ? (
                    <Images className="w-3.5 h-3.5 text-fuchsia-300/90 shrink-0" />
                  ) : tab.path === EXPLORER_THIS_PC_PATH ? (
                    <Monitor className="w-3.5 h-3.5 text-sky-300/90 shrink-0" />
                  ) : (
                    <Folder
                      className="w-3.5 h-3.5 text-amber-300/90 shrink-0"
                      fill="currentColor"
                      fillOpacity={0.22}
                    />
                  )}
                  <span className="truncate">{tabTitle}</span>
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                  aria-label="إغلاق التبويب"
                  className="w-5 h-5 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/12 transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            data-testid="explorer-new-tab-btn"
            onClick={() => openNewTab(EXPLORER_THIS_PC_PATH)}
            aria-label="تبويب جديد (Ctrl+T)"
            className="h-8 w-8 mb-0.5 rounded-lg flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="pb-1 flex items-center gap-1.5 shrink-0">
          {renderAlbumWorkspace && (
            <button
              type="button"
              data-testid="explorer-top-album-btn"
              onClick={() =>
                isAlbumView ? navigateTo(EXPLORER_THIS_PC_PATH) : handleOpenAlbumInsideExplorer(true)
              }
              aria-label={isAlbumView ? 'العودة إلى ملفات الكمبيوتر' : 'فتح نافذة الألبوم'}
              className={`h-8 px-2.5 rounded-lg border text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                isAlbumView
                  ? 'bg-zinc-200 text-zinc-950 border-white/30'
                  : 'bg-white/[0.06] hover:bg-white/[0.13] border-white/12 text-zinc-200 hover:text-white'
              }`}
            >
              <Images className="w-3.5 h-3.5" />
              <span>الألبوم</span>
              {albumCount > 0 && (
                <span
                  className={`text-[10.5px] tabular-nums ${
                    isAlbumView ? 'text-zinc-700' : 'text-zinc-400'
                  }`}
                >
                  {albumCount.toLocaleString('en-US')}
                </span>
              )}
            </button>
          )}
          <WindowExitButton onExit={onExitHome} />
        </div>
      </header>

      {/* ROW 2: Navigation, Breadcrumb/Path Input & Live Search Bar */}
      {!isAlbumView && (
      <>
      <div className="h-12 px-3 flex items-center gap-2 bg-zinc-800/45 border-b border-white/10 shrink-0">
        {/* Nav Buttons (Back, Forward, Up, Refresh) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="explorer-back-btn"
            disabled={!canGoBack}
            onClick={goBack}
            aria-label="رجوع (Alt+Right)"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-200 hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            data-testid="explorer-forward-btn"
            disabled={!canGoForward}
            onClick={goForward}
            aria-label="للأمام (Alt+Left)"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-200 hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            data-testid="explorer-up-btn"
            disabled={!canGoUp}
            onClick={goUp}
            aria-label="للمجلد الأعلى (Alt+Up)"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-200 hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            data-testid="explorer-refresh-btn"
            onClick={() => void refreshCurrent()}
            aria-label="تحديث (F5)"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-200 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RotateCw
              className={`w-3.5 h-3.5 ${dirLoading || rootsLoading ? 'animate-spin' : ''}`}
            />
          </button>
        </div>

        {/* Interactive Breadcrumbs / Editable Address Input */}
        <div
          data-testid="explorer-address-bar"
          onClick={(e) => {
            if (isEditingAddress) return;
            const target = e.target as HTMLElement;
            if (!target.closest('button')) {
              startEditingAddress();
            }
          }}
          className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-black/30 hover:bg-black/40 border border-white/12 focus-within:border-white/35 flex items-center gap-1 overflow-hidden transition-colors cursor-text"
        >
          {isEditingAddress ? (
            <form
              className="w-full flex items-center"
              onSubmit={(e) => {
                e.preventDefault();
                const val = addressInput.trim();
                navigateTo(val || EXPLORER_THIS_PC_PATH);
              }}
            >
              <input
                ref={addressInputRef}
                data-testid="explorer-address-input"
                type="text"
                dir="ltr"
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                onBlur={() => setIsEditingAddress(false)}
                placeholder="أدخل المسار واضغط Enter (مثال: C:\Users أو /home)"
                className="w-full bg-transparent text-[12px] font-mono text-white outline-none"
              />
            </form>
          ) : (
            <div className="flex items-center gap-0.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
              {breadcrumbs.map((seg, idx) => (
                <React.Fragment key={`${seg.path}-${idx}`}>
                  {idx > 0 && <ChevronLeft className="w-3.5 h-3.5 text-zinc-500 shrink-0" />}
                  <button
                    type="button"
                    onClick={() => navigateTo(seg.path)}
                    className="h-6 px-1.5 rounded-md text-[12px] text-zinc-200 hover:text-white hover:bg-white/10 transition-colors truncate max-w-[180px] shrink-0 cursor-pointer flex items-center gap-1.5"
                  >
                    {idx === 0 && <Monitor className="w-3.5 h-3.5 text-sky-300/90 shrink-0" />}
                    <span className="truncate">{seg.label}</span>
                  </button>
                </React.Fragment>
              ))}
              <div className="flex-1 min-w-[28px] h-full" />
            </div>
          )}
        </div>

        {/* Live Search Box */}
        <div className="w-56 lg:w-72 h-8 px-2.5 rounded-lg bg-black/30 border border-white/12 focus-within:border-white/35 flex items-center gap-2 shrink-0 transition-colors">
          <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <input
            ref={searchInputRef}
            data-testid="explorer-search-input"
            type="text"
            disabled={isThisPc}
            value={activeTab.searchQuery}
            onChange={(e) => {
              const val = e.target.value;
              setTabs((prev) =>
                prev.map((t) => (t.id === activeTab.id ? { ...t, searchQuery: val } : t))
              );
            }}
            placeholder={
              isThisPc
                ? 'افتح قرصاً للبحث بداخله'
                : `بحث في ${getExplorerTabTitle(activeTab.path)}...`
            }
            className="w-full bg-transparent text-[12px] text-zinc-100 placeholder:text-zinc-500 outline-none disabled:opacity-50"
          />
          {activeTab.searchQuery && (
            <button
              type="button"
              onClick={() =>
                setTabs((prev) =>
                  prev.map((t) => (t.id === activeTab.id ? { ...t, searchQuery: '' } : t))
                )
              }
              aria-label="مسح البحث"
              className="text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ROW 3: Windows 11 Command Bar */}
      <div
        ref={commandBarRef}
        className="h-11 px-3 flex items-center justify-between gap-2 bg-zinc-900/45 border-b border-white/10 shrink-0"
      >
        <div className="flex items-center gap-1 flex-wrap">
          {/* New Dropdown */}
          <div className="relative">
            <button
              type="button"
              data-testid="explorer-new-btn"
              disabled={!canCreateHere}
              onClick={() => setOpenDropdown((p) => (p === 'new' ? null : 'new'))}
              className="h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-35 disabled:pointer-events-none border border-white/10 inline-flex items-center gap-1.5 text-[12px] font-semibold text-zinc-100 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-zinc-200" />
              <span>جديد</span>
              <ChevronDown className="w-3 h-3 text-zinc-400" />
            </button>
            {openDropdown === 'new' && (
              <div className="absolute right-0 top-10 z-50 w-48 rounded-xl bg-zinc-900/95 backdrop-blur-2xl border border-white/15 shadow-2xl p-1.5 text-[12px]">
                <button
                  type="button"
                  data-testid="explorer-new-folder-option"
                  onClick={() => void handleCreateItem('folder')}
                  className="w-full h-8 px-2.5 rounded-lg hover:bg-white/12 flex items-center gap-2.5 text-right cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4 text-amber-300/90" />
                  <span>مجلد جديد</span>
                </button>
                <button
                  type="button"
                  data-testid="explorer-new-file-option"
                  onClick={() => void handleCreateItem('file')}
                  className="w-full h-8 px-2.5 rounded-lg hover:bg-white/12 flex items-center gap-2.5 text-right cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4 text-zinc-300" />
                  <span>ملف نصي جديد</span>
                </button>
              </div>
            )}
          </div>

          <div className="w-px h-5 bg-white/10 mx-1" />

          {/* Clipboard & Item Actions */}
          <CmdIconButton
            icon={<Scissors className="w-4 h-4" />}
            ariaLabel="قص (Ctrl+X)"
            disabled={selectedPaths.length === 0}
            onClick={handleCutSelected}
          />
          <CmdIconButton
            icon={<Copy className="w-4 h-4" />}
            ariaLabel="نسخ (Ctrl+C)"
            disabled={selectedPaths.length === 0}
            onClick={handleCopySelected}
          />
          <CmdIconButton
            icon={<ClipboardPaste className="w-4 h-4" />}
            ariaLabel="لصق (Ctrl+V)"
            disabled={!canPasteHere}
            onClick={() => void handlePaste()}
          />
          <CmdIconButton
            icon={<Edit3 className="w-4 h-4" />}
            ariaLabel="إعادة تسمية (F2)"
            disabled={selectedEntries.length !== 1}
            onClick={() => {
              if (selectedEntries.length === 1) beginInlineRename(selectedEntries[0]);
            }}
          />
          <CmdIconButton
            icon={<Trash2 className="w-4 h-4" />}
            ariaLabel="حذف إلى سلة المحذوفات (Delete)"
            disabled={selectedPaths.length === 0}
            danger
            onClick={() => handleDeleteSelected(false)}
          />

          <div className="w-px h-5 bg-white/10 mx-1" />

          {/* Sort Dropdown */}
          <div className="relative">
            <button
              type="button"
              data-testid="explorer-sort-btn"
              onClick={() => setOpenDropdown((p) => (p === 'sort' ? null : 'sort'))}
              className="h-8 px-2.5 rounded-lg hover:bg-white/10 inline-flex items-center gap-1.5 text-[12px] text-zinc-200 transition-colors cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-zinc-300" />
              <span>فرز</span>
              <ChevronDown className="w-3 h-3 text-zinc-400" />
            </button>
            {openDropdown === 'sort' && (
              <div className="absolute right-0 top-10 z-50 w-48 rounded-xl bg-zinc-900/95 backdrop-blur-2xl border border-white/15 shadow-2xl p-1.5 text-[12px]">
                {(
                  [
                    ['name', 'الاسم'],
                    ['modifiedAt', 'تاريخ التعديل'],
                    ['type', 'النوع'],
                    ['size', 'الحجم'],
                  ] as [ExplorerSortField, string][]
                ).map(([field, label]) => (
                  <button
                    key={field}
                    type="button"
                    onClick={() => {
                      setPrefs((p) => ({ ...p, sortField: field }));
                      setOpenDropdown(null);
                    }}
                    className="w-full h-8 px-2.5 rounded-lg hover:bg-white/12 flex items-center justify-between text-right cursor-pointer"
                  >
                    <span>{label}</span>
                    {prefs.sortField === field && <Check className="w-3.5 h-3.5 text-zinc-100" />}
                  </button>
                ))}
                <div className="my-1 border-t border-white/10" />
                <button
                  type="button"
                  onClick={() => {
                    setPrefs((p) => ({ ...p, sortDir: 'asc' }));
                    setOpenDropdown(null);
                  }}
                  className="w-full h-8 px-2.5 rounded-lg hover:bg-white/12 flex items-center justify-between cursor-pointer"
                >
                  <span>تصاعدي</span>
                  {prefs.sortDir === 'asc' && <Check className="w-3.5 h-3.5 text-zinc-100" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrefs((p) => ({ ...p, sortDir: 'desc' }));
                    setOpenDropdown(null);
                  }}
                  className="w-full h-8 px-2.5 rounded-lg hover:bg-white/12 flex items-center justify-between cursor-pointer"
                >
                  <span>تنازلي</span>
                  {prefs.sortDir === 'desc' && <Check className="w-3.5 h-3.5 text-zinc-100" />}
                </button>
              </div>
            )}
          </div>

          {/* View Dropdown */}
          <div className="relative">
            <button
              type="button"
              data-testid="explorer-view-btn"
              onClick={() => setOpenDropdown((p) => (p === 'view' ? null : 'view'))}
              className="h-8 px-2.5 rounded-lg hover:bg-white/10 inline-flex items-center gap-1.5 text-[12px] text-zinc-200 transition-colors cursor-pointer"
            >
              <LayoutList className="w-3.5 h-3.5 text-zinc-300" />
              <span>عرض</span>
              <ChevronDown className="w-3 h-3 text-zinc-400" />
            </button>
            {openDropdown === 'view' && (
              <div className="absolute right-0 top-10 z-50 w-52 rounded-xl bg-zinc-900/95 backdrop-blur-2xl border border-white/15 shadow-2xl p-1.5 text-[12px]">
                {(
                  [
                    ['extra-large', 'أيقونات كبيرة جداً'],
                    ['large', 'أيقونات كبيرة'],
                    ['medium', 'أيقونات متوسطة'],
                    ['list', 'قائمة'],
                    ['details', 'تفاصيل (Details)'],
                  ] as [ExplorerViewMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`explorer-view-mode-${mode}`}
                    onClick={() => {
                      setPrefs((p) => ({ ...p, viewMode: mode }));
                      setOpenDropdown(null);
                    }}
                    className="w-full h-8 px-2.5 rounded-lg hover:bg-white/12 flex items-center justify-between text-right cursor-pointer"
                  >
                    <span>{label}</span>
                    {prefs.viewMode === mode && <Check className="w-3.5 h-3.5 text-zinc-100" />}
                  </button>
                ))}
                <div className="my-1 border-t border-white/10" />
                <button
                  type="button"
                  onClick={() => {
                    setPrefs((p) => ({ ...p, showHidden: !p.showHidden }));
                    setOpenDropdown(null);
                  }}
                  className="w-full h-8 px-2.5 rounded-lg hover:bg-white/12 flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Eye className="w-3.5 h-3.5 text-zinc-400" />
                    <span>العناصر المخفية</span>
                  </span>
                  {prefs.showHidden && <Check className="w-3.5 h-3.5 text-zinc-100" />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Preview Pane Toggle */}
        <button
          type="button"
          data-testid="explorer-toggle-preview-btn"
          onClick={() => setPrefs((p) => ({ ...p, showPreviewPane: !p.showPreviewPane }))}
          className={`h-8 px-3 rounded-lg border inline-flex items-center gap-1.5 text-[12px] font-medium transition-colors cursor-pointer shrink-0 ${
            prefs.showPreviewPane
              ? 'bg-white/14 border-white/20 text-white'
              : 'bg-transparent border-transparent text-zinc-300 hover:bg-white/10'
          }`}
        >
          <PanelLeft className="w-3.5 h-3.5" />
          <span>المعاينة</span>
        </button>
      </div>
      </>
      )}

      {/* MAIN 3-PANE BODY */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* PANE 1 (Right in RTL): Navigation Sidebar */}
        <nav
          data-testid="explorer-nav-pane"
          aria-label="لوحة التنقل"
          className="w-[230px] lg:w-[248px] shrink-0 h-full border-l border-white/10 bg-zinc-950/30 overflow-y-auto p-2 space-y-3"
        >
          {/* Embedded Album Sub-Window Entry (just like Windows 11 Gallery in Explorer Sidebar) */}
          {renderAlbumWorkspace && (
            <>
              <button
                type="button"
                data-testid="explorer-nav-album-btn"
                onClick={() => handleOpenAlbumInsideExplorer(false)}
                className={`w-full h-9 px-2.5 rounded-lg flex items-center justify-between gap-2 text-[12.5px] font-bold transition-colors cursor-pointer ${
                  isAlbumView
                    ? 'bg-white/16 text-white border border-white/15'
                    : 'text-zinc-200 hover:bg-white/[0.07] hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Images className="w-4 h-4 text-fuchsia-300/90 shrink-0" />
                  <span className="truncate">الألبوم</span>
                </span>
                {albumCount > 0 && (
                  <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                    {albumCount.toLocaleString('en-US')}
                  </span>
                )}
              </button>
              <div className="border-t border-white/10" />
            </>
          )}

          {/* Quick Access / Pinned */}
          <div>
            <button
              type="button"
              onClick={() => setQuickAccessExpanded((v) => !v)}
              className="w-full h-7 px-2 rounded-lg flex items-center gap-1.5 text-[11.5px] font-bold text-zinc-300 hover:bg-white/[0.06] cursor-pointer"
            >
              {quickAccessExpanded ? (
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5 text-zinc-400" />
              )}
              <Pin className="w-3.5 h-3.5 text-zinc-400" />
              <span>الوصول السريع</span>
            </button>

            {quickAccessExpanded && (
              <div className="mt-1 space-y-0.5">
                {quickAccessItems.map((item) => {
                  const isActive = activeTab.path === item.path;
                  return (
                    <div
                      key={item.path}
                      onClick={() => navigateTo(item.path)}
                      className={`group flex items-center justify-between gap-2 h-8 px-2.5 rounded-lg text-[12px] transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white/14 text-white font-semibold'
                          : 'text-zinc-300 hover:bg-white/[0.07] hover:text-zinc-100'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {renderQuickAccessIcon(item.key)}
                        <span className="truncate">{item.label}</span>
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUnpinPath(item);
                        }}
                        aria-label={`إلغاء تثبيت ${item.label}`}
                        className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/12 transition-opacity shrink-0 cursor-pointer"
                      >
                        <PinOff className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-white/10" />

          {/* This PC & Drives Tree */}
          <div>
            <div
              onClick={() => navigateTo(EXPLORER_THIS_PC_PATH)}
              className={`h-8 px-2 rounded-lg flex items-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                isThisPc ? 'bg-white/14 text-white' : 'text-zinc-200 hover:bg-white/[0.07]'
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setThisPcExpanded((v) => !v);
                }}
                aria-label="توسيع هذا الكمبيوتر"
                className="w-5 h-5 rounded flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                {thisPcExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronLeft className="w-3.5 h-3.5" />
                )}
              </button>
              <Monitor className="w-4 h-4 text-sky-300/90 shrink-0" />
              <span>هذا الكمبيوتر</span>
            </div>

            {thisPcExpanded && (
              <div className="mt-1 space-y-0.5">
                {drives.map((drive) => (
                  <NavTreeNode
                    key={drive.path}
                    path={drive.path}
                    label={drive.label}
                    depth={1}
                    icon="drive"
                    activePath={activeTab.path}
                    expandedPaths={expandedTreePaths}
                    treeChildrenMap={treeChildrenMap}
                    loadingTreePaths={loadingTreePaths}
                    onToggleExpand={(p) => void handleToggleTreeExpand(p)}
                    onNavigate={navigateTo}
                  />
                ))}
              </div>
            )}
          </div>
        </nav>

        {isAlbumView && renderAlbumWorkspace ? (
          <div
            data-testid="explorer-embedded-album-pane"
            className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-black/20"
          >
            {renderAlbumWorkspace()}
          </div>
        ) : (
        <>
        {/* PANE 2 (Center): Main Content View */}
        <main
          ref={mainScrollRef}
          data-testid="explorer-main-view"
          onMouseDown={handleCanvasMouseDown}
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu({ x: e.clientX, y: e.clientY, targetEntry: null });
          }}
          className="relative flex-1 min-w-0 h-full overflow-y-auto bg-black/15"
        >
          {/* Search Status Banner */}
          {searchResults !== null && (
            <div className="sticky top-0 z-20 px-4 py-2 bg-zinc-900/85 backdrop-blur-xl border-b border-white/10 flex items-center justify-between gap-2 text-[12px]">
              <span className="text-zinc-300">
                {searchLoading
                  ? 'جاري البحث داخل المجلدات...'
                  : `نتائج البحث عن "${activeTab.searchQuery}": ${displayedEntries.length} عنصر${
                      searchTruncated ? ' (نتائج جزئية)' : ''
                    }`}
              </span>
              <button
                type="button"
                onClick={() =>
                  setTabs((prev) =>
                    prev.map((t) => (t.id === activeTab.id ? { ...t, searchQuery: '' } : t))
                  )
                }
                className="text-zinc-300 hover:text-white underline cursor-pointer"
              >
                العودة للمجلد
              </button>
            </div>
          )}

          {isThisPc ? (
            /* THIS PC VIEW — Drives with Storage Capacity Bars + Quick Access */
            <div data-testid="explorer-this-pc-view" className="p-5 space-y-6">
              <section className="space-y-3">
                <h2 className="text-[12.5px] font-bold text-zinc-300 flex items-center gap-2">
                  <span>الأجهزة ومحركات الأقراص</span>
                  <span className="text-zinc-500 font-normal tabular-nums">({drives.length})</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {drives.map((drive) => {
                    const pct =
                      drive.totalBytes > 0
                        ? Math.min(100, Math.round((drive.usedBytes / drive.totalBytes) * 100))
                        : 0;
                    const barColor =
                      pct >= 90
                        ? 'bg-rose-400'
                        : pct >= 75
                          ? 'bg-amber-300'
                          : 'bg-zinc-200/85';
                    return (
                      <button
                        key={drive.path}
                        type="button"
                        data-testid={`explorer-drive-card-${drive.name}`}
                        onDoubleClick={() => navigateTo(drive.path)}
                        onClick={() => navigateTo(drive.path)}
                        className="p-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-white/20 flex items-center gap-3.5 text-right transition-all cursor-pointer"
                      >
                        <div className="w-11 h-11 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                          <HardDrive className="w-6 h-6 text-zinc-200" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-zinc-100 truncate">
                              {drive.label}
                            </span>
                            {drive.totalBytes > 0 && (
                              <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                                {pct}%
                              </span>
                            )}
                          </div>
                          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${barColor}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-zinc-400 tabular-nums">
                            {drive.totalBytes > 0
                              ? `${formatExplorerBytes(drive.freeBytes)} حرة من ${formatExplorerBytes(
                                  drive.totalBytes
                                )}`
                              : platform === 'win32'
                                ? 'محرك أقراص محلي'
                                : drive.path}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {quickAccessItems.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-[12.5px] font-bold text-zinc-300 flex items-center gap-2">
                    <span>المجلدات السريعة</span>
                    <span className="text-zinc-500 font-normal tabular-nums">
                      ({quickAccessItems.length})
                    </span>
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
                    {quickAccessItems.map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => navigateTo(item.path)}
                        className="p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-white/20 flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-xl bg-white/[0.06] flex items-center justify-center">
                          {renderQuickAccessIcon(item.key)}
                        </div>
                        <span className="text-[12px] font-medium text-zinc-200 truncate w-full">
                          {item.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : dirError ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center">
              <AlertTriangle className="w-10 h-10 text-amber-300/80 mb-3" />
              <p className="text-[14px] font-bold text-zinc-100 mb-1">تعذر الوصول إلى هذا المسار</p>
              <p className="text-[12px] text-zinc-400 max-w-md mb-4">{dirError}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshCurrent()}
                  className="h-8 px-4 rounded-lg bg-zinc-200 hover:bg-white text-zinc-950 text-[12px] font-semibold cursor-pointer"
                >
                  إعادة المحاولة
                </button>
                {canGoUp && (
                  <button
                    type="button"
                    onClick={goUp}
                    className="h-8 px-4 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-200 text-[12px] cursor-pointer"
                  >
                    العودة للمجلد الأعلى
                  </button>
                )}
              </div>
            </div>
          ) : dirLoading && displayedEntries.length === 0 ? (
            <div className="p-5 space-y-2.5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-9 rounded-lg bg-white/[0.04] animate-pulse" />
              ))}
            </div>
          ) : displayedEntries.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center">
              <FolderOpen className="w-12 h-12 text-zinc-500 mb-3" />
              <p className="text-[14px] font-semibold text-zinc-200">
                {searchResults !== null ? 'لا توجد نتائج مطابقة للبحث' : 'هذا المجلد فارغ'}
              </p>
              <p className="text-[12px] text-zinc-400 mt-1">
                {searchResults !== null
                  ? 'جرّب كلمات بحث أخرى أو ارجع للمجلد.'
                  : 'استخدم زر "جديد" أو انقر بالزر الأيمن لإنشاء مجلد أو ملف نصي.'}
              </p>
            </div>
          ) : prefs.viewMode === 'details' ? (
            /* DETAILS TABLE VIEW */
            <div className="min-w-full">
              <div className="sticky top-0 z-10 grid grid-cols-[minmax(220px,1.8fr)_140px_130px_96px] gap-2 px-4 h-9 items-center bg-zinc-900/85 backdrop-blur-xl border-b border-white/10 text-[11.5px] font-semibold text-zinc-400">
                <SortHeaderCell
                  label="الاسم"
                  active={prefs.sortField === 'name'}
                  dir={prefs.sortDir}
                  onClick={() => toggleSort('name')}
                />
                <SortHeaderCell
                  label="تاريخ التعديل"
                  active={prefs.sortField === 'modifiedAt'}
                  dir={prefs.sortDir}
                  onClick={() => toggleSort('modifiedAt')}
                />
                <SortHeaderCell
                  label="النوع"
                  active={prefs.sortField === 'type'}
                  dir={prefs.sortDir}
                  onClick={() => toggleSort('type')}
                />
                <SortHeaderCell
                  label="الحجم"
                  active={prefs.sortField === 'size'}
                  dir={prefs.sortDir}
                  onClick={() => toggleSort('size')}
                  alignEnd
                />
              </div>

              <div className="p-1.5 space-y-0.5">
                {displayedEntries.map((entry) => {
                  const isSelected = selectedPathSet.has(entry.path);
                  const isCut = cutPathSet.has(entry.path);
                  return (
                    <div
                      key={entry.path}
                      data-explorer-item-path={entry.path}
                      data-testid="explorer-entry-row"
                      onClick={(e) => handleItemClick(e, entry)}
                      onDoubleClick={() => void handleOpenEntry(entry)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!selectedPathSet.has(entry.path)) {
                          setSelectedPaths([entry.path]);
                          setSelectionAnchorPath(entry.path);
                        }
                        setContextMenu({ x: e.clientX, y: e.clientY, targetEntry: entry });
                      }}
                      className={`grid grid-cols-[minmax(220px,1.8fr)_140px_130px_96px] gap-2 px-3 h-9 items-center rounded-lg border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-white/15 border-white/25'
                          : 'border-transparent hover:bg-white/[0.06]'
                      } ${isCut ? 'opacity-45' : ''}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ExplorerFileIcon entry={entry} size="sm" />
                        <div className="min-w-0 flex-1">{renderEntryLabel(entry, false)}</div>
                      </div>
                      <span dir="ltr" className="text-[11.5px] text-zinc-400 tabular-nums truncate text-right">
                        {formatExplorerDate(entry.modifiedAt)}
                      </span>
                      <span className="text-[11.5px] text-zinc-400 truncate">
                        {entry.typeLabel}
                      </span>
                      <span dir="ltr" className="text-[11.5px] text-zinc-300 tabular-nums text-left truncate">
                        {entry.isDirectory ? '' : formatExplorerBytes(entry.size)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : prefs.viewMode === 'list' ? (
            /* COMPACT LIST VIEW */
            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1">
              {displayedEntries.map((entry) => {
                const isSelected = selectedPathSet.has(entry.path);
                const isCut = cutPathSet.has(entry.path);
                return (
                  <div
                    key={entry.path}
                    data-explorer-item-path={entry.path}
                    data-testid="explorer-entry-row"
                    onClick={(e) => handleItemClick(e, entry)}
                    onDoubleClick={() => void handleOpenEntry(entry)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!selectedPathSet.has(entry.path)) {
                        setSelectedPaths([entry.path]);
                        setSelectionAnchorPath(entry.path);
                      }
                      setContextMenu({ x: e.clientX, y: e.clientY, targetEntry: entry });
                    }}
                    className={`h-8 px-2.5 rounded-lg border flex items-center gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white/15 border-white/25'
                        : 'border-transparent hover:bg-white/[0.06]'
                    } ${isCut ? 'opacity-45' : ''}`}
                  >
                    <ExplorerFileIcon entry={entry} size="sm" />
                    <div className="min-w-0 flex-1">{renderEntryLabel(entry, false)}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ICON GRID VIEWS (Medium / Large / Extra Large with Real Thumbnails) */
            <div
              className={`p-4 grid gap-2.5 ${
                prefs.viewMode === 'extra-large'
                  ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
                  : prefs.viewMode === 'large'
                    ? 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
                    : 'grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8'
              }`}
            >
              {displayedEntries.map((entry) => {
                const isSelected = selectedPathSet.has(entry.path);
                const isCut = cutPathSet.has(entry.path);
                const iconSize =
                  prefs.viewMode === 'extra-large'
                    ? 'xl'
                    : prefs.viewMode === 'large'
                      ? 'lg'
                      : 'md';
                return (
                  <div
                    key={entry.path}
                    data-explorer-item-path={entry.path}
                    data-testid="explorer-entry-card"
                    onClick={(e) => handleItemClick(e, entry)}
                    onDoubleClick={() => void handleOpenEntry(entry)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!selectedPathSet.has(entry.path)) {
                        setSelectedPaths([entry.path]);
                        setSelectionAnchorPath(entry.path);
                      }
                      setContextMenu({ x: e.clientX, y: e.clientY, targetEntry: entry });
                    }}
                    className={`p-2.5 rounded-xl border flex flex-col items-center justify-start gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white/15 border-white/25'
                        : 'border-transparent hover:bg-white/[0.06]'
                    } ${isCut ? 'opacity-45' : ''}`}
                  >
                    <ExplorerFileIcon entry={entry} size={iconSize} showThumbnail />
                    {renderEntryLabel(entry, true)}
                  </div>
                );
              })}
            </div>
          )}

          {/* Marquee Drag Selection Overlay */}
          {marquee &&
            Math.abs(marquee.curX - marquee.startX) > 4 &&
            Math.abs(marquee.curY - marquee.startY) > 4 && (
              <div
                className="fixed z-40 pointer-events-none rounded bg-white/12 border border-white/45"
                style={{
                  left: Math.min(marquee.startX, marquee.curX),
                  top: Math.min(marquee.startY, marquee.curY),
                  width: Math.abs(marquee.curX - marquee.startX),
                  height: Math.abs(marquee.curY - marquee.startY),
                }}
              />
            )}
        </main>

        {/* PANE 3 (Left in RTL): Collapsible Preview & Details Pane */}
        {prefs.showPreviewPane && (
          <ExplorerPreviewPane
            selectedEntries={selectedEntries}
            currentPath={activeTab.path}
            currentItemCount={isThisPc ? drives.length : displayedEntries.length}
            onClose={() => setPrefs((p) => ({ ...p, showPreviewPane: false }))}
            onOpenEntry={(entry) => void handleOpenEntry(entry)}
            onOpenExternal={(entry) => void handleOpenExternal(entry)}
            onShowProperties={(entry) => setPropertiesPath(entry.path)}
            onCopyPath={(p) => void handleCopyPath(p)}
            onCopySelected={handleCopySelected}
            onCutSelected={handleCutSelected}
            onDeleteSelected={() => handleDeleteSelected(false)}
          />
        )}
        </>
        )}
      </div>

      {/* BOTTOM STATUS BAR */}
      {!isAlbumView && (
      <footer
        data-testid="explorer-status-bar"
        className="h-8 px-3.5 flex items-center justify-between gap-3 bg-black/30 border-t border-white/10 text-[11.5px] text-zinc-400 shrink-0"
      >
        <div className="flex items-center gap-3 min-w-0 truncate tabular-nums">
          <span>
            {isThisPc
              ? `${drives.length} محرك أقراص`
              : `${displayedEntries.length} عنصر`}
          </span>
          {selectionSummary.selectedCount > 0 && (
            <>
              <span className="text-white/20">|</span>
              <span className="text-zinc-200 inline-flex items-center gap-1">
                <span>تم تحديد {selectionSummary.selectedCount} عنصر</span>
                {selectionSummary.selectedBytes > 0 && (
                  <span dir="ltr">({formatExplorerBytes(selectionSummary.selectedBytes)})</span>
                )}
              </span>
            </>
          )}
          {clipboard && clipboard.paths.length > 0 && (
            <>
              <span className="text-white/20">|</span>
              <span className="text-zinc-300">
                الحافظة: {clipboard.paths.length} عنصر ({clipboard.mode === 'cut' ? 'قص' : 'نسخ'})
              </span>
            </>
          )}
        </div>

        {/* Quick View Switcher (Windows 11 bottom corner) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="عرض تفاصيل (Details)"
            onClick={() => setPrefs((p) => ({ ...p, viewMode: 'details' }))}
            className={`w-6 h-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
              prefs.viewMode === 'details'
                ? 'bg-white/16 text-white'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/10'
            }`}
          >
            <TableProperties className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="عرض قائمة"
            onClick={() => setPrefs((p) => ({ ...p, viewMode: 'list' }))}
            className={`w-6 h-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
              prefs.viewMode === 'list'
                ? 'bg-white/16 text-white'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/10'
            }`}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="عرض أيقونات كبيرة"
            onClick={() => setPrefs((p) => ({ ...p, viewMode: 'large' }))}
            className={`w-6 h-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
              prefs.viewMode === 'large' ||
              prefs.viewMode === 'extra-large' ||
              prefs.viewMode === 'medium'
                ? 'bg-white/16 text-white'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/10'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
        </div>
      </footer>
      )}

      {/* RIGHT-CLICK CONTEXT MENU */}
      {contextMenu && (
        <ExplorerContextMenu
          menu={contextMenu}
          canPaste={canPasteHere}
          canCreateHere={canCreateHere}
          isPinnedTarget={
            contextMenu.targetEntry ? pinnedPathSet.has(contextMenu.targetEntry.path) : false
          }
          currentPath={activeTab.path}
          onClose={() => setContextMenu(null)}
          onOpen={(entry) => void handleOpenEntry(entry)}
          onOpenInNewTab={(entry) => openNewTab(entry.path)}
          onOpenExternal={(entry) => void handleOpenExternal(entry)}
          onTogglePin={handleTogglePin}
          onCut={handleCutSelected}
          onCopy={handleCopySelected}
          onPaste={() => {
            const targetDir = contextMenu.targetEntry?.isDirectory
              ? contextMenu.targetEntry.path
              : undefined;
            void handlePaste(targetDir);
          }}
          onCopyPath={(p) => void handleCopyPath(p)}
          onRename={beginInlineRename}
          onDelete={() => handleDeleteSelected(false)}
          onRevealInSystem={(p) => {
            void revealFileInExplorer(p);
          }}
          onShowProperties={(p) => setPropertiesPath(p)}
          onCreateFolder={() => void handleCreateItem('folder')}
          onCreateTextFile={() => void handleCreateItem('file')}
          onRefresh={() => void refreshCurrent()}
        />
      )}

      {/* PROPERTIES MODAL */}
      {propertiesPath && (
        <ExplorerPropertiesModal
          targetPath={propertiesPath}
          onClose={() => setPropertiesPath(null)}
          onCopyPath={(p) => void handleCopyPath(p)}
        />
      )}

      {/* PERMANENT DELETE CONFIRMATION MODAL (Shift+Delete) */}
      {permanentDeletePaths && (
        <div
          className="fixed inset-0 z-[130] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPermanentDeletePaths(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-zinc-900/95 backdrop-blur-2xl border border-white/15 shadow-2xl p-5 space-y-4 text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-400/25 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-300" />
              </div>
              <div>
                <h3 className="text-[14px] font-bold text-white">حذف نهائي؟</h3>
                <p className="text-[12px] text-zinc-400 mt-1 leading-relaxed">
                  هل تريد حذف {permanentDeletePaths.length} عنصر نهائياً بدون نقلها إلى سلة المحذوفات؟ لا يمكن التراجع عن هذا الإجراء.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPermanentDeletePaths(null)}
                className="h-8 px-4 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-[12px] text-zinc-200 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const targets = permanentDeletePaths;
                  setPermanentDeletePaths(null);
                  void executeDelete(targets, true);
                }}
                className="h-8 px-4 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[12px] font-semibold cursor-pointer"
              >
                حذف نهائي
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const CmdIconButton: React.FC<{
  icon: React.ReactNode;
  ariaLabel: string;
  disabled?: boolean;
  danger?: boolean;
  onClick: () => void;
}> = ({ icon, ariaLabel, disabled, danger, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    aria-label={ariaLabel}
    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer ${
      danger
        ? 'text-zinc-200 hover:bg-rose-500/20 hover:text-rose-200'
        : 'text-zinc-200 hover:bg-white/10 hover:text-white'
    }`}
  >
    {icon}
  </button>
);

const SortHeaderCell: React.FC<{
  label: string;
  active: boolean;
  dir: ExplorerSortDirection;
  alignEnd?: boolean;
  onClick: () => void;
}> = ({ label, active, dir, alignEnd, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`h-full flex items-center gap-1 hover:text-zinc-100 transition-colors cursor-pointer ${
      alignEnd ? 'justify-end' : 'justify-start'
    } ${active ? 'text-zinc-100' : ''}`}
  >
    <span>{label}</span>
    {active &&
      (dir === 'asc' ? (
        <ArrowUp className="w-3 h-3 shrink-0" />
      ) : (
        <ArrowDown className="w-3 h-3 shrink-0" />
      ))}
  </button>
);
