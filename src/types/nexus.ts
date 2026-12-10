export type BlockType =
  | 'p'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet'
  | 'number'
  | 'numbered'
  | 'todo'
  | 'toggle'
  | 'callout'
  | 'quote'
  | 'table'
  | 'code'
  | 'image'
  | 'drawing'
  | 'divider'
  | 'bookmark'
  | 'equation'
  | 'toc'
  | 'database'
  | 'page_link';

export type NotionBlockColor =
  | 'default'
  | 'slate'
  | 'sky'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'indigo';

export type NoteDatabaseColumnType =
  | 'text'
  | 'select'
  | 'status'
  | 'date'
  | 'checkbox'
  | 'url'
  | 'number';

export interface NoteDatabaseColumn {
  id: string;
  name: string;
  type: NoteDatabaseColumnType;
}

export interface NoteDatabaseRow {
  id: string;
  cells: Record<string, string>;
}

export interface NoteDatabaseData {
  title?: string;
  viewMode: 'table' | 'board';
  columns: NoteDatabaseColumn[];
  rows: NoteDatabaseRow[];
}

export type NotePropertyType = 'text' | 'select' | 'date' | 'checkbox' | 'url' | 'number';

export interface NoteProperty {
  id: string;
  name: string;
  type: NotePropertyType;
  value: string;
  checked?: boolean;
}

export interface NoteBlock {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean;
  isOpen?: boolean;
  toggleBody?: string;
  calloutIcon?: string;
  calloutColor?: NotionBlockColor;
  blockColor?: NotionBlockColor;
  codeLang?: string;
  indentLevel?: number;
  bookmarkUrl?: string;
  bookmarkTitle?: string;
  bookmarkDesc?: string;
  linkedPageId?: string;
  imageUrl?: string;
  drawingDataUrl?: string;
  tableData?: string[][];
  databaseData?: NoteDatabaseData;
}

export interface NoteItem {
  id: string;
  title: string;
  subtitle: string;
  icon?: string;
  parentId?: string;
  category: string;
  tags: string[];
  properties?: NoteProperty[];
  coverGradient?: string;
  fullWidth?: boolean;
  smallText?: boolean;
  fontStyle?: 'sans' | 'serif' | 'mono';
  locked?: boolean;
  pinned?: boolean;
  updatedAt: string;
  linkedIds: string[];
  externalSource?: 'notion' | 'markdown' | 'sync';
  externalId?: string;
  blocks: NoteBlock[];
}

export interface MediaItem {
  id: string;
  title: string;
  mediaType: 'image' | 'video';
  dataUrl: string;
  originalPath?: string;
  fileSize: string;
  dateTaken: string;
  year: string;
  place: string;
  virtualAlbums: string[];
  resolution: string;
  tags: string[];
  notes: string;
  palette: string[];
  folder: string;
  favorite?: boolean;
  width?: number;
  height?: number;
  aspectRatio?: number;
  thumbnailUrl?: string;
}

export interface TaskSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface TaskItem {
  id: string;
  title: string;
  day: 'الكل' | 'السبت' | 'الأحد' | 'الإثنين' | 'الثلاثاء' | 'الأربعاء' | 'الخميس' | 'الجمعة';
  scope: 'الأسبوع' | 'اليوم' | 'الشهر';
  completed: boolean;
  status?: 'todo' | 'doing' | 'done';
  priority: 'normal' | 'high' | 'urgent';
  dueDate?: string;
  scheduledTime?: string;
  durationMin?: number;
  recurrence?: TaskRecurrence;
  evening?: boolean;
  sourceNoteId?: string;
  subtasks?: TaskSubtask[];
  createdAt: string;
}

export interface FocusStats {
  date: string;
  sessionsToday: number;
  minutesToday: number;
  totalMinutes: number;
  dailyCapacityMin?: number;
}

export interface AnnualGoal {
  id: string;
  title: string;
  category: string;
  progress: number;
  completed: boolean;
}

export interface BookPage {
  pageNumber: number;
  title: string;
  content: string;
}

export interface BookItem {
  id: string;
  title: string;
  author: string;
  format: 'pdf' | 'txt' | 'md';
  progress: number;
  totalPages: number;
  currentPage: number;
  status: 'Reading' | 'Vault' | 'Completed';
  coverColor: string;
  content: string;
  originalPath?: string;
  fileSize: string;
  fileObjectUrl: string;
  mimeType: string;
  aiExtracted: boolean;
  pageTheme: 'white' | 'sepia' | 'dark';
  pages?: BookPage[];
}

export interface TvEpisode {
  id: string;
  title: string;
  showName: string;
  seasonNumber: number;
  episodeNumber: number;
  fileName: string;
  originalPath?: string;
  fileSize: string;
  objectUrl: string;
  watched: boolean;
  resumeTime?: number;
  durationSec?: number;
  subtitleUrl?: string;
}

export type BuiltInWindowId =
  | 'notes'
  | 'album'
  | 'tasks'
  | 'library'
  | 'series'
  | 'clock'
  | 'manga'
  | 'music';

export interface AudioTrackItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  folder: string;
  fileName: string;
  originalPath?: string;
  objectUrl: string;
  fileSize: string;
  durationSec?: number;
  format: string;
  dateAdded: string;
  favorite?: boolean;
  playCount?: number;
  resumeTime?: number;
  coverUrl?: string;
  customOrder?: number;
  mediaKind?: 'audio' | 'video';
}

export interface PlayedVideoEntry {
  id: string;
  title: string;
  sourceType: 'series' | 'album' | 'custom';
  showName?: string;
  url: string;
  originalPath?: string;
  coverUrl?: string;
  playedAt: string;
  resumeTime?: number;
  durationSec?: number;
  favorite?: boolean;
}

export interface LastAudioSession {
  id: string;
  kind: 'music' | 'video';
  title: string;
  artist: string;
  subtitle?: string;
  url: string;
  originalPath?: string;
  coverUrl?: string;
  format?: string;
  resumeTime: number;
  durationSec?: number;
  favorite?: boolean;
  updatedAt: string;
}

export type MangaBubbleKind = 'speech' | 'thought' | 'shout' | 'narration' | 'sfx';

export interface MangaDialogueLine {
  id: string;
  character: string;
  kind: MangaBubbleKind;
  text: string;
}

export interface MangaPanel {
  id: string;
  title: string;
  scene: string;
  dialogues: MangaDialogueLine[];
}

export interface MangaPage {
  id: string;
  title: string;
  imageUrl?: string;
  originalPath?: string;
  notes?: string;
  panels: MangaPanel[];
}

export interface MangaChapter {
  id: string;
  number: number;
  title: string;
  summary: string;
  storyText?: string;
  location?: string;
  wordGoal?: number;
  status: 'draft' | 'sketch' | 'ink' | 'done';
  pages: MangaPage[];
  updatedAt: string;
}

export interface MangaCharacter {
  id: string;
  name: string;
  role: string;
  notes: string;
  avatarUrl?: string;
  age?: string;
  archetype?: 'protagonist' | 'antagonist' | 'supporting' | 'minor';
  appearance?: string;
  traits?: string;
  backstory?: string;
  relationships?: string;
}

export interface StoryWorldEntry {
  id: string;
  title: string;
  category: 'location' | 'faction' | 'power' | 'item' | 'lore';
  description: string;
  imageUrl?: string;
}

export interface StoryTimelineEvent {
  id: string;
  title: string;
  phase: 'setup' | 'rising' | 'climax' | 'resolution';
  chapterId?: string;
  summary: string;
  order: number;
}

export interface StoryNoteEntry {
  id: string;
  title: string;
  content: string;
  pinned?: boolean;
  updatedAt: string;
}

export interface MangaProject {
  id: string;
  title: string;
  synopsis: string;
  genre?: string;
  status?: 'planning' | 'writing' | 'editing' | 'completed';
  accentColor?: string;
  coverUrl?: string;
  characters: MangaCharacter[];
  chapters: MangaChapter[];
  worldEntries?: StoryWorldEntry[];
  timelineEvents?: StoryTimelineEvent[];
  storyNotes?: StoryNoteEntry[];
  updatedAt: string;
}

export type CustomWindowType =
  | 'iframe'
  | 'checklist'
  | 'scratchpad'
  | 'launchpad'
  | 'pomodoro'
  | 'tracker'
  | 'custom_html';

export interface CustomChecklistEntry {
  id: string;
  text: string;
  done: boolean;
}

export interface CustomShortcutEntry {
  id: string;
  label: string;
  target: string;
  icon: string;
  color: string;
}

export interface CustomTrackerEntry {
  id: string;
  label: string;
  amount: number;
  category: string;
  date: string;
}

export interface CustomWindowData {
  iframeUrl?: string;
  scratchpadText?: string;
  checklistItems?: CustomChecklistEntry[];
  shortcuts?: CustomShortcutEntry[];
  pomodoroMinutes?: number;
  pomodoroSessionsCompleted?: number;
  trackerUnit?: string;
  trackerEntries?: CustomTrackerEntry[];
  customHtml?: string;
}

export interface WindowConfigItem {
  id: string;
  title: string;
  kind: 'builtin' | 'custom';
  builtinId?: BuiltInWindowId;
  customType?: CustomWindowType;
  accentColor: string;
  borderColor: string;
  iconName: string;
  visible: boolean;
  order: number;
  colSpan: 1 | 2 | 3;
  mosaicCols?: 3 | 4 | 5 | 6 | 8 | 12;
  rowSpan?: 1 | 2;
  gridColStart?: number;
  gridRowStart?: number;
  heightPreset: 'compact' | 'normal' | 'tall';
  customData?: CustomWindowData;
}

export interface HabitItem {
  id: string;
  title: string;
  category: string;
  color: string;
  targetDaysPerWeek: number;
  completedDates: string[];
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string;
  category: 'عمل' | 'شخصي' | 'موعد' | 'مهمة';
  color: string;
  notes?: string;
  completed?: boolean;
}

export interface FinanceEntry {
  id: string;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  date: string; // YYYY-MM-DD
}

export interface DesignConfig {
  themeId:
    | 'adaptive_glass'
    | 'navy_slate'
    | 'obsidian_gold'
    | 'cosmic_aurora'
    | 'oled_midnight'
    | 'royal_emerald'
    | 'amber_cyber'
    | 'nebula_violet'
    | 'deep_ocean'
    | 'custom';
  themeLabel: string;
  bgColor: string;
  surfaceColor: string;
  surfaceOpacity: number;
  cardBlurPx: number;
  cardRadiusPx: number;
  layoutMode?: 'horizontal' | 'grid';
  gridCols: 2 | 3 | 4 | 5;
  gridGapPx: number;
  windowWidthPx?: number;
  windowHeightPx: number;
  fontFamily: string;
  fontScale: number;
  primaryAccent: string;
  wallpaperUrl: string;
  wallpaperDim: number;
  autoHideTopBarInFullscreen: boolean;
  borderGlowIntensity: number;
  adaptiveGlassTint?: boolean;
  desktopShellMode?: boolean;
  desktopGlassOpacity?: number;
  syncWindowsWallpaper?: boolean;
}

export interface DesktopShellConfig {
  enabled: boolean;
  transparentWidgets: boolean;
  stayAboveTaskbar: boolean;
  hideFromTaskbar: boolean;
  syncWindowsWallpaper: boolean;
  launchOnStartup: boolean;
  widgetOpacity: number;
}

export interface DesktopShellWorkArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface DesktopShellStatus {
  config: DesktopShellConfig;
  platform: string;
  isNativeDesktop: boolean;
  isWindows: boolean;
  startupSupported: boolean;
  startupRegistered: boolean;
  wallpaperAvailable: boolean;
  currentLayer: 'desktop' | 'foreground';
  workArea?: DesktopShellWorkArea;
  monitorRect?: DesktopShellWorkArea;
  taskbarAutoHide?: boolean;
  taskbarThickness?: number;
  requiresRestart?: boolean;
  message?: string;
}

export interface CustomVirtualAlbum {
  id: string;
  name: string;
  createdAt?: string;
}

export type AlbumGridDensity = 'large' | 'medium' | 'compact';

export interface AlbumConfig {
  hiddenFromAllFolders: string[];
  hiddenAlbumFolders: string[];
  hiddenCustomAlbumIds?: string[];
  defaultGridDensity?: AlbumGridDensity;
  customAlbums: CustomVirtualAlbum[];
}

export type SettingsTabId =
  | 'home'
  | 'album'
  | 'notes'
  | 'library'
  | 'series'
  | 'music'
  | 'planner'
  | 'manga'
  | 'design'
  | 'system';

export interface NexusDatabase {
  notes: NoteItem[];
  mediaItems: MediaItem[];
  tasks: TaskItem[];
  annualGoals: AnnualGoal[];
  books: BookItem[];
  tvEpisodes: TvEpisode[];
  audioTracks?: AudioTrackItem[];
  playedVideoHistory?: PlayedVideoEntry[];
  mangaProjects?: MangaProject[];
  habits?: HabitItem[];
  calendarEvents?: CalendarEvent[];
  financeEntries?: FinanceEntry[];
  focusStats?: FocusStats;
  windows: WindowConfigItem[];
  design: DesignConfig;
  albumConfig?: AlbumConfig;
  vaultLabel: string;
  vaultPath?: string;
  videoSnapshotDir?: string;
  dailyIntention?: string;
  quickScratchpad?: string;
  lastBookId?: string;
  lastEpisodeId?: string;
  lastMangaProjectId?: string;
  lastAudioTrackId?: string;
  lastAudioSession?: LastAudioSession;
  audioSortMode?: 'newest' | 'oldest' | 'custom';
  audioCustomOrder?: string[];
}

export type AudioSortMode = 'newest' | 'oldest' | 'custom';

export type WatchedCategory = 'media' | 'books' | 'tv' | 'music';

export interface WatchedFoldersConfig {
  vault_dir?: string;
  media_folders: string[];
  books_folders: string[];
  tv_folders: string[];
  music_folders: string[];
  notes_sync_folder?: string;
}


