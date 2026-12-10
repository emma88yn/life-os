import type {
  AlbumConfig,
  AlbumGridDensity,
  AnnualGoal,
  AudioTrackItem,
  BlockType,
  BookItem,
  CalendarEvent,
  CustomVirtualAlbum,
  CustomWindowType,
  DesignConfig,
  DesktopShellConfig,
  DesktopShellWorkArea,
  FinanceEntry,
  FocusStats,
  HabitItem,
  LastAudioSession,
  PlayedVideoEntry,
  MangaBubbleKind,
  MangaChapter,
  MangaCharacter,
  MangaDialogueLine,
  MangaPage,
  MangaPanel,
  MangaProject,
  MediaItem,
  NexusDatabase,
  NoteBlock,
  NoteDatabaseColumn,
  NoteDatabaseColumnType,
  NoteDatabaseData,
  NoteDatabaseRow,
  NoteItem,
  NoteProperty,
  NotePropertyType,
  NotionBlockColor,
  SettingsTabId,
  TaskItem,
  TaskRecurrence,
  TvEpisode,
  WindowConfigItem,
} from '../types/nexus.ts';

export const CINEMATIC_WALLPAPERS: { id: string; label: string; url: string }[] = [
  {
    id: 'pure_aurora',
    label: 'كحلي صافٍ (أداء فائق)',
    url: '',
  },
  {
    id: 'navy_silver',
    label: 'كحلي ليلي وحرير فضي',
    url: '/src/assets/images/wallpaper_navy_silver_1794653700398.jpg',
  },
  {
    id: 'midnight_horizon',
    label: 'أفق منتصف الليل الهادئ',
    url: '/src/assets/images/wallpaper_midnight_horizon_1794652513342.jpg',
  },
  {
    id: 'obsidian_silk',
    label: 'حرير الأوبسيديان والذهب',
    url: '/src/assets/images/wallpaper_obsidian_silk_1794652512757.jpg',
  },
];

export const THEME_PRESETS: Record<string, Partial<DesignConfig> & { id: DesignConfig['themeId']; label: string }> = {
  adaptive_glass: {
    id: 'adaptive_glass',
    label: 'زجاج رمادي متكيف',
    bgColor: '#0e1116',
    surfaceColor: '#363a42',
    surfaceOpacity: 0.48,
    cardBlurPx: 22,
    cardRadiusPx: 22,
    primaryAccent: '#e2e8f0',
    borderGlowIntensity: 0.24,
    adaptiveGlassTint: true,
  },
  navy_slate: {
    id: 'navy_slate',
    label: 'كحلي ورمادي فضي',
    bgColor: '#070d1b',
    surfaceColor: '#0f1b30',
    surfaceOpacity: 0.86,
    primaryAccent: '#94a3b8',
    borderGlowIntensity: 0.35,
    adaptiveGlassTint: false,
  },
  obsidian_gold: {
    id: 'obsidian_gold',
    label: 'أوبسيديان وذهب',
    bgColor: '#06070a',
    surfaceColor: '#0e1118',
    surfaceOpacity: 0.84,
    primaryAccent: '#d4af37',
    borderGlowIntensity: 0.35,
    adaptiveGlassTint: false,
  },
  cosmic_aurora: {
    id: 'cosmic_aurora',
    label: 'شفق كوني',
    bgColor: '#060913',
    surfaceColor: '#0d1220',
    surfaceOpacity: 0.82,
    primaryAccent: '#6366f1',
    borderGlowIntensity: 0.4,
    adaptiveGlassTint: false,
  },
  oled_midnight: {
    id: 'oled_midnight',
    label: 'الليل العميق OLED',
    bgColor: '#030508',
    surfaceColor: '#090d16',
    surfaceOpacity: 0.86,
    primaryAccent: '#38bdf8',
    borderGlowIntensity: 0.35,
    adaptiveGlassTint: false,
  },
  royal_emerald: {
    id: 'royal_emerald',
    label: 'زمردي ملكي',
    bgColor: '#040a08',
    surfaceColor: '#091612',
    surfaceOpacity: 0.84,
    primaryAccent: '#10b981',
    borderGlowIntensity: 0.38,
    adaptiveGlassTint: false,
  },
  amber_cyber: {
    id: 'amber_cyber',
    label: 'عنبر دافئ',
    bgColor: '#0b0805',
    surfaceColor: '#15100a',
    surfaceOpacity: 0.84,
    primaryAccent: '#f59e0b',
    borderGlowIntensity: 0.38,
    adaptiveGlassTint: false,
  },
  nebula_violet: {
    id: 'nebula_violet',
    label: 'بنفسجي مخملي',
    bgColor: '#08060e',
    surfaceColor: '#120d1f',
    surfaceOpacity: 0.84,
    primaryAccent: '#a855f7',
    borderGlowIntensity: 0.4,
    adaptiveGlassTint: false,
  },
  deep_ocean: {
    id: 'deep_ocean',
    label: 'محيط هادئ',
    bgColor: '#040911',
    surfaceColor: '#0a1422',
    surfaceOpacity: 0.84,
    primaryAccent: '#06b6d4',
    borderGlowIntensity: 0.38,
    adaptiveGlassTint: false,
  },
};

export const DEFAULT_DESIGN_CONFIG: DesignConfig = {
  themeId: 'adaptive_glass',
  themeLabel: 'زجاج رمادي متكيف',
  bgColor: '#0c0f14',
  surfaceColor: '#22262e',
  surfaceOpacity: 0.56,
  cardBlurPx: 20,
  cardRadiusPx: 22,
  layoutMode: 'grid',
  gridCols: 3,
  gridGapPx: 16,
  windowWidthPx: 350,
  windowHeightPx: 540,
  fontFamily: "'Thmanyah Sans', 'IBM Plex Sans Arabic', 'Cairo', sans-serif",
  fontScale: 1,
  primaryAccent: '#e2e8f0',
  wallpaperUrl: '/src/assets/images/wallpaper_navy_silver_1794653700398.jpg',
  wallpaperDim: 0.44,
  autoHideTopBarInFullscreen: false,
  borderGlowIntensity: 0.24,
  adaptiveGlassTint: true,
  desktopShellMode: true,
  desktopGlassOpacity: 0.34,
  syncWindowsWallpaper: true,
};

export function computeHorizontalWindowWidth(
  colSpan: 1 | 2 | 3 = 1,
  baseWidthPx = 350
): number {
  const safeBase = Math.max(240, Math.min(600, Math.round(baseWidthPx || 350)));
  if (colSpan === 2) return Math.round(safeBase * 1.55);
  if (colSpan === 3) return Math.round(safeBase * 2.1);
  return safeBase;
}

/**
 * شبكة فضائية متوازنة (3 أعمدة RTL × 3 صفوف = 6 بطاقات رئيسية ظاهرة بتوسعة الملاحظات + المهام المدمجة)
 * العمود الأيمن (1..4): الساعة (صف 1) + إكمال القراءة (صفان 2..3)
 * العمود الأوسط (5..8): الملاحظات والمهام (صفان 1..2) + إكمال المشاهدة (صف 3)
 * العمود الأيسر (9..12): آخر الصور (صفان 1..2) + الموسيقى (صف 3)
 */
export const DEFAULT_WINDOWS: WindowConfigItem[] = [
  {
    id: 'win-clock',
    title: 'الساعة واليوم',
    kind: 'builtin',
    builtinId: 'clock',
    accentColor: '#e2e8f0',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    iconName: 'Clock',
    visible: true,
    order: 1,
    colSpan: 1,
    mosaicCols: 4,
    rowSpan: 1,
    gridColStart: 1,
    gridRowStart: 1,
    heightPreset: 'normal',
  },
  {
    id: 'win-notes',
    title: 'الملاحظات',
    kind: 'builtin',
    builtinId: 'notes',
    accentColor: '#e2e8f0',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    iconName: 'FileText',
    visible: true,
    order: 2,
    colSpan: 1,
    mosaicCols: 4,
    rowSpan: 2,
    gridColStart: 5,
    gridRowStart: 1,
    heightPreset: 'tall',
  },
  {
    id: 'win-album',
    title: 'آخر الصور',
    kind: 'builtin',
    builtinId: 'album',
    accentColor: '#cbd5e1',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    iconName: 'Image',
    visible: true,
    order: 3,
    colSpan: 1,
    mosaicCols: 4,
    rowSpan: 2,
    gridColStart: 9,
    gridRowStart: 1,
    heightPreset: 'tall',
  },
  {
    id: 'win-library',
    title: 'إكمال القراءة',
    kind: 'builtin',
    builtinId: 'library',
    accentColor: '#cbd5e1',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    iconName: 'BookOpen',
    visible: true,
    order: 4,
    colSpan: 1,
    mosaicCols: 4,
    rowSpan: 2,
    gridColStart: 1,
    gridRowStart: 2,
    heightPreset: 'tall',
  },
  {
    id: 'win-series',
    title: 'إكمال المشاهدة',
    kind: 'builtin',
    builtinId: 'series',
    accentColor: '#cbd5e1',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    iconName: 'Film',
    visible: true,
    order: 5,
    colSpan: 1,
    mosaicCols: 4,
    rowSpan: 1,
    gridColStart: 5,
    gridRowStart: 3,
    heightPreset: 'normal',
  },
  {
    id: 'win-music',
    title: 'الموسيقى',
    kind: 'builtin',
    builtinId: 'music',
    accentColor: '#cbd5e1',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    iconName: 'Music',
    visible: true,
    order: 6,
    colSpan: 1,
    mosaicCols: 4,
    rowSpan: 1,
    gridColStart: 9,
    gridRowStart: 3,
    heightPreset: 'normal',
  },
  {
    id: 'win-manga',
    title: 'القصص',
    kind: 'builtin',
    builtinId: 'manga',
    accentColor: '#e2e8f0',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    iconName: 'BookOpen',
    visible: false,
    order: 7,
    colSpan: 1,
    mosaicCols: 4,
    rowSpan: 1,
    heightPreset: 'normal',
  },
];

export function parseSeasonEpisode(filename: string, fallbackIndex = 0): { season: number; episode: number } {
  const sMatch = filename.match(/S(\d{1,2})\s*E(\d{1,3})/i);
  if (sMatch) {
    return {
      season: parseInt(sMatch[1], 10),
      episode: parseInt(sMatch[2], 10),
    };
  }
  const eMatch = filename.match(/(?:Episode|Ep|الحلقة|حلقة|\bE|^|\s|-|_)(\d{1,3})(?:\b|_|\.)/i);
  if (eMatch) {
    return {
      season: 1,
      episode: parseInt(eMatch[1], 10),
    };
  }
  return {
    season: 1,
    episode: fallbackIndex + 1,
  };
}

export function createCustomWindowConfig(params: {
  title: string;
  customType: CustomWindowType;
  accentColor?: string;
  colSpan?: 1 | 2 | 3;
  iframeUrl?: string;
  existingWindowsCount?: number;
}): WindowConfigItem {
  const accent = params.accentColor || '#38bdf8';
  const order = (params.existingWindowsCount ?? DEFAULT_WINDOWS.length) + 1;
  const id = `win-custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  const iconByType: Record<CustomWindowType, string> = {
    iframe: 'Globe',
    checklist: 'ListChecks',
    scratchpad: 'StickyNote',
    launchpad: 'Rocket',
    pomodoro: 'Timer',
    tracker: 'Wallet',
    custom_html: 'Code',
  };

  return {
    id,
    title: params.title.trim() || 'نافذة مخصصة',
    kind: 'custom',
    customType: params.customType,
    accentColor: accent,
    borderColor: `${accent}73`,
    iconName: iconByType[params.customType] || 'LayoutGrid',
    visible: true,
    order,
    colSpan: params.colSpan || 1,
    heightPreset: 'normal',
    customData: {
      iframeUrl: params.iframeUrl || 'https://ar.wikipedia.org',
      scratchpadText: '',
      checklistItems: [],
      shortcuts: [],
      pomodoroMinutes: 25,
      pomodoroSessionsCompleted: 0,
      trackerUnit: '',
      trackerEntries: [],
      customHtml: '',
    },
  };
}

export function reorderWindowsList(
  windows: WindowConfigItem[],
  windowId: string,
  direction: 'up' | 'down'
): WindowConfigItem[] {
  const sorted = [...windows].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex((w) => w.id === windowId);
  if (idx === -1) return sorted;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= sorted.length) return sorted;
  const temp = sorted[idx];
  sorted[idx] = sorted[targetIdx];
  sorted[targetIdx] = temp;
  return sorted.map((w, i) => ({ ...w, order: i + 1 }));
}

export function mergeDesignWithTheme(
  current: DesignConfig,
  themeId: DesignConfig['themeId']
): DesignConfig {
  const preset = THEME_PRESETS[themeId];
  if (!preset) return current;
  return {
    ...current,
    themeId: preset.id,
    themeLabel: preset.label,
    bgColor: preset.bgColor ?? current.bgColor,
    surfaceColor: preset.surfaceColor ?? current.surfaceColor,
    surfaceOpacity: preset.surfaceOpacity ?? current.surfaceOpacity,
    cardBlurPx: preset.cardBlurPx ?? current.cardBlurPx,
    cardRadiusPx: preset.cardRadiusPx ?? current.cardRadiusPx,
    primaryAccent: preset.primaryAccent ?? current.primaryAccent,
    borderGlowIntensity: preset.borderGlowIntensity ?? current.borderGlowIntensity,
    adaptiveGlassTint: preset.adaptiveGlassTint ?? (preset.id === 'adaptive_glass'),
  };
}

/**
 * إنشاء قاعدة بيانات فارغة ونظيفة 100% بدون أي ملفات أو صور أو كتب أو حلقات افتراضية.
 * جميع الملفات والوسائط والكتب والمسلسلات يتم جلبها من جهاز المستخدم فقط.
 */
export function createDefaultFocusStats(todayIso?: string): FocusStats {
  const date = todayIso || getTodayIsoDate();
  return {
    date,
    sessionsToday: 0,
    minutesToday: 0,
    totalMinutes: 0,
    dailyCapacityMin: 480,
  };
}

export function normalizeFocusStats(raw: unknown, todayIso?: string): FocusStats {
  const date = todayIso || getTodayIsoDate();
  if (!raw || typeof raw !== 'object') {
    return createDefaultFocusStats(date);
  }
  const r = raw as Record<string, unknown>;
  const savedDate = typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : date;
  const isSameDay = savedDate === date;
  return {
    date,
    sessionsToday: isSameDay ? Math.max(0, Math.floor(Number(r.sessionsToday) || 0)) : 0,
    minutesToday: isSameDay ? Math.max(0, Math.floor(Number(r.minutesToday) || 0)) : 0,
    totalMinutes: Math.max(0, Math.floor(Number(r.totalMinutes) || 0)),
    dailyCapacityMin: Math.max(
      120,
      Math.min(960, Math.floor(Number(r.dailyCapacityMin) || 480))
    ),
  };
}

export function createInitialDatabase(): NexusDatabase {
  return {
    vaultLabel: 'Life_OS',
    vaultPath: '',
    design: { ...DEFAULT_DESIGN_CONFIG },
    albumConfig: {
      hiddenFromAllFolders: [],
      hiddenAlbumFolders: [],
      customAlbums: [],
    },
    windows: DEFAULT_WINDOWS.map((w) => ({ ...w })),
    notes: [],
    mediaItems: [],
    tasks: [],
    annualGoals: [],
    books: [],
    tvEpisodes: [],
    audioTracks: [],
    playedVideoHistory: [],
    mangaProjects: [],
    habits: [],
    calendarEvents: [],
    financeEntries: [],
    focusStats: createDefaultFocusStats(),
    dailyIntention: '',
    quickScratchpad: '',
  };
}

export function createNewNote(title = '', tags: string[] = []): NoteItem {
  const now = new Date().toISOString();
  return {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    subtitle: '',
    category: tags[0] || '',
    tags,
    pinned: false,
    updatedAt: now,
    linkedIds: [],
    blocks: [
      {
        id: `b-${Date.now()}-0`,
        type: 'p',
        content: '',
      },
    ],
  };
}

/**
 * معالجة ضغط مفتاح Enter داخل محرر الملاحظات:
 * - إذا كان السطر الحالي قائمة (نقاط / ترقيم / مهمة) وكان فارغاً تماماً: يتحول لفقرة عادية (p) في مكانه.
 * - غير ذلك: يقسم النص عند موضع المؤشر (أو في نهاية السطر) وينشئ سطراً جديداً تحته مباشرة وينقل التركيز إليه.
 */
export function handleNoteBlockEnterKey(
  blocks: NoteBlock[],
  blockId: string,
  cursorOffset?: number,
  newIdPrefix = `b-${Date.now()}`
): {
  blocks: NoteBlock[];
  focusBlockId: string;
  focusCursorPos: number;
} {
  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx === -1) {
    const fallbackId = `${newIdPrefix}-new`;
    return {
      blocks: [...blocks, { id: fallbackId, type: 'p', content: '' }],
      focusBlockId: fallbackId,
      focusCursorPos: 0,
    };
  }

  const current = blocks[idx];
  const isListType =
    current.type === 'bullet' ||
    current.type === 'number' ||
    current.type === 'numbered' ||
    current.type === 'todo';

  // Pressing Enter on an empty list item exits the list into a normal paragraph
  if (isListType && current.content.trim() === '') {
    const updatedBlocks = blocks.map((b, i) =>
      i === idx ? { ...b, type: 'p' as const, checked: undefined } : b
    );
    return {
      blocks: updatedBlocks,
      focusBlockId: current.id,
      focusCursorPos: 0,
    };
  }

  const splitAt =
    typeof cursorOffset === 'number' && cursorOffset >= 0 && cursorOffset <= current.content.length
      ? cursorOffset
      : current.content.length;

  const beforeText = current.content.slice(0, splitAt);
  const afterText = current.content.slice(splitAt);

  const nextType: NoteBlock['type'] = isListType ? current.type : 'p';
  const newBlockId = `${newIdPrefix}-${idx + 1}-${Math.floor(Math.random() * 10000)}`;

  const newBlock: NoteBlock = {
    id: newBlockId,
    type: nextType,
    content: afterText,
    checked: nextType === 'todo' ? false : undefined,
    isOpen: true,
  };

  const nextBlocks = [...blocks];
  nextBlocks[idx] = { ...current, content: beforeText };
  nextBlocks.splice(idx + 1, 0, newBlock);

  return {
    blocks: nextBlocks,
    focusBlockId: newBlockId,
    focusCursorPos: 0,
  };
}

/**
 * معالجة ضغط مفتاح Backspace في بداية السطر (cursorOffset === 0):
 * - إذا كان السطر عنواناً أو قائمة أو اقتباساً: يعيده إلى فقرة عادية (p).
 * - إذا كان السطر فقرة عادية (p) ويوجد سطر قبله: يحذف السطر الفارغ أو يدمج محتواه مع السطر السابق وينقل المؤشر لنهاية السطر السابق.
 */
export function handleNoteBlockBackspaceKey(
  blocks: NoteBlock[],
  blockId: string,
  cursorOffset = 0,
  selectionLength = 0
): {
  handled: boolean;
  blocks: NoteBlock[];
  focusBlockId: string;
  focusCursorPos: number;
} {
  if (cursorOffset > 0 || selectionLength > 0) {
    return { handled: false, blocks, focusBlockId: blockId, focusCursorPos: cursorOffset };
  }

  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx === -1) {
    return { handled: false, blocks, focusBlockId: blockId, focusCursorPos: 0 };
  }

  const current = blocks[idx];

  // If block has a special formatting type, convert it to plain paragraph 'p' first
  if (current.type !== 'p') {
    const converted = blocks.map((b, i) =>
      i === idx ? { ...b, type: 'p' as const, checked: undefined } : b
    );
    return {
      handled: true,
      blocks: converted,
      focusBlockId: current.id,
      focusCursorPos: 0,
    };
  }

  // If it's the very first block and already 'p', only delete if it's empty and there are other blocks after it
  if (idx === 0) {
    if (current.content === '' && blocks.length > 1) {
      const remaining = blocks.slice(1);
      return {
        handled: true,
        blocks: remaining,
        focusBlockId: remaining[0].id,
        focusCursorPos: 0,
      };
    }
    return { handled: false, blocks, focusBlockId: blockId, focusCursorPos: 0 };
  }

  const prevBlock = blocks[idx - 1];
  const mergeableTypes = new Set<NoteBlock['type']>([
    'p',
    'h1',
    'h2',
    'h3',
    'bullet',
    'number',
    'numbered',
    'todo',
    'quote',
    'callout',
    'toggle',
  ]);

  if (current.content === '') {
    const nextBlocks = blocks.filter((_, i) => i !== idx);
    return {
      handled: true,
      blocks: nextBlocks,
      focusBlockId: prevBlock.id,
      focusCursorPos: prevBlock.content.length,
    };
  }

  if (mergeableTypes.has(prevBlock.type)) {
    const mergePos = prevBlock.content.length;
    const mergedPrev: NoteBlock = {
      ...prevBlock,
      content: prevBlock.content + current.content,
    };
    const nextBlocks = [...blocks];
    nextBlocks[idx - 1] = mergedPrev;
    nextBlocks.splice(idx, 1);
    return {
      handled: true,
      blocks: nextBlocks,
      focusBlockId: prevBlock.id,
      focusCursorPos: mergePos,
    };
  }

  return { handled: false, blocks, focusBlockId: blockId, focusCursorPos: 0 };
}

/**
 * تحويل الاختصارات النصية التلقائية (Markdown Shortcuts) في بداية السطر داخل الملاحظات:
 * مثل: "# " -> H1, "## " -> H2, "- " -> قائمة نقاط, "1. " -> قائمة مرقمة, "[] " -> مهمة Todo, "> " -> اقتباس
 */
export function applyMarkdownBlockShortcut(
  block: NoteBlock,
  rawText: string
): {
  matched: boolean;
  shortcutTriggered: boolean;
  updatedBlock: NoteBlock;
  block: NoteBlock;
} {
  const buildResult = (updated: NoteBlock, triggered: boolean) => ({
    matched: triggered,
    shortcutTriggered: triggered,
    updatedBlock: updated,
    block: updated,
  });

  if (block.type !== 'p') {
    return buildResult({ ...block, content: rawText }, false);
  }

  if (rawText.startsWith('### ')) {
    return buildResult({ ...block, type: 'h3', content: rawText.slice(4) }, true);
  }
  if (rawText.startsWith('## ')) {
    return buildResult({ ...block, type: 'h2', content: rawText.slice(3) }, true);
  }
  if (rawText.startsWith('# ')) {
    return buildResult({ ...block, type: 'h1', content: rawText.slice(2) }, true);
  }
  if (rawText.startsWith('- ') || rawText.startsWith('* ') || rawText.startsWith('• ')) {
    return buildResult({ ...block, type: 'bullet', content: rawText.slice(2) }, true);
  }
  if (rawText.startsWith('1. ') || rawText.startsWith('١. ')) {
    return buildResult({ ...block, type: 'numbered', content: rawText.slice(3) }, true);
  }
  if (rawText.startsWith('[] ') || rawText.startsWith('[ ] ')) {
    const sliceLen = rawText.startsWith('[ ] ') ? 4 : 3;
    return buildResult(
      { ...block, type: 'todo', checked: false, content: rawText.slice(sliceLen) },
      true
    );
  }
  if (rawText.toLowerCase().startsWith('[x] ')) {
    return buildResult(
      { ...block, type: 'todo', checked: true, content: rawText.slice(4) },
      true
    );
  }
  if (rawText.startsWith('> ')) {
    return buildResult({ ...block, type: 'quote', content: rawText.slice(2) }, true);
  }
  if (rawText.startsWith('! ')) {
    return buildResult({ ...block, type: 'callout', content: rawText.slice(2) }, true);
  }
  if (rawText === '```') {
    return buildResult({ ...block, type: 'code', content: '' }, true);
  }
  if (rawText === '---') {
    return buildResult({ ...block, type: 'divider', content: '' }, true);
  }

  return buildResult({ ...block, content: rawText }, false);
}

/**
 * تنظيف وتوحيد مسار مجلد قاعدة البيانات الذي يدخله أو يختاره المستخدم على الكمبيوتر
 */
export function normalizeVaultPathInput(rawPath: string): string {
  if (!rawPath || typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim().replace(/^["']+|["']+$/g, '');
  if (!trimmed) return '';
  const unified = trimmed.replace(/\\/g, '/');
  if (/^[a-zA-Z]:\/?$/.test(unified)) {
    return `${unified[0].toUpperCase()}:/`;
  }
  return unified.replace(/\/+$/, '');
}

/**
 * استخراج اسم المجلد المختصر للعرض مع الاحتفاظ بالمسار الكامل للكمبيوتر
 */
export function extractFolderDisplayName(fullPath: string): string {
  const norm = normalizeVaultPathInput(fullPath);
  if (!norm) return 'Life_OS';
  const parts = norm.split('/').filter(Boolean);
  return parts[parts.length - 1] || norm;
}

/**
 * توحيد بنية الملاحظات المحملة من أي إصدار سابق من database.json لمنع أي خطأ عند البحث أو العرض
 */
export function normalizeNoteItem(raw: Record<string, unknown>, idx = 0): NoteItem {
  const validTypes = new Set<NoteBlock['type']>([
    'p',
    'h1',
    'h2',
    'h3',
    'bullet',
    'number',
    'numbered',
    'todo',
    'toggle',
    'callout',
    'quote',
    'table',
    'code',
    'image',
    'drawing',
    'divider',
    'bookmark',
    'equation',
    'toc',
    'database',
    'page_link',
  ]);
  const validColors = new Set<NotionBlockColor>([
    'default',
    'slate',
    'sky',
    'emerald',
    'amber',
    'rose',
    'indigo',
  ]);

  const rawBlocks = Array.isArray(raw.blocks) ? raw.blocks : [];
  const blocks: NoteBlock[] =
    rawBlocks.length > 0
      ? rawBlocks.map((b: any, bIdx: number) => {
          const rawType = String(b?.type || 'p');
          const mappedType: NoteBlock['type'] =
            rawType === 'text'
              ? 'p'
              : rawType === 'number'
              ? 'numbered'
              : validTypes.has(rawType as NoteBlock['type'])
              ? (rawType as NoteBlock['type'])
              : 'p';
          const block: NoteBlock = {
            id: String(b?.id || `b-${idx}-${bIdx}`),
            type: mappedType,
            content: String(b?.content ?? ''),
            checked: Boolean(b?.checked),
            isOpen: b?.isOpen !== undefined ? Boolean(b.isOpen) : true,
            imageUrl:
              typeof b?.imageUrl === 'string'
                ? b.imageUrl
                : typeof b?.originalImagePath === 'string'
                ? b.originalImagePath
                : undefined,
            drawingDataUrl: typeof b?.drawingDataUrl === 'string' ? b.drawingDataUrl : undefined,
            tableData: Array.isArray(b?.tableData)
              ? b.tableData
              : Array.isArray(b?.tableRows)
              ? b.tableRows
              : undefined,
          };
          if (typeof b?.toggleBody === 'string') block.toggleBody = b.toggleBody;
          if (typeof b?.calloutIcon === 'string' && b.calloutIcon) block.calloutIcon = b.calloutIcon;
          if (validColors.has(b?.calloutColor)) block.calloutColor = b.calloutColor;
          if (validColors.has(b?.blockColor)) block.blockColor = b.blockColor;
          if (typeof b?.codeLang === 'string' && b.codeLang) block.codeLang = b.codeLang;
          if (typeof b?.indentLevel === 'number' && b.indentLevel > 0) {
            block.indentLevel = Math.min(3, Math.max(0, Math.floor(b.indentLevel)));
          }
          if (typeof b?.bookmarkUrl === 'string') block.bookmarkUrl = b.bookmarkUrl;
          if (typeof b?.bookmarkTitle === 'string') block.bookmarkTitle = b.bookmarkTitle;
          if (typeof b?.bookmarkDesc === 'string') block.bookmarkDesc = b.bookmarkDesc;
          if (typeof b?.linkedPageId === 'string') block.linkedPageId = b.linkedPageId;
          if (b?.databaseData && typeof b.databaseData === 'object' && Array.isArray(b.databaseData.columns)) {
            block.databaseData = {
              title: typeof b.databaseData.title === 'string' ? b.databaseData.title : undefined,
              viewMode: b.databaseData.viewMode === 'board' ? 'board' : 'table',
              columns: b.databaseData.columns.map((c: any, cIdx: number) => ({
                id: String(c?.id || `col-${cIdx}`),
                name: String(c?.name || `عمود ${cIdx + 1}`),
                type: (['text', 'select', 'status', 'date', 'checkbox', 'url', 'number'].includes(c?.type)
                  ? c.type
                  : 'text') as NoteDatabaseColumnType,
              })),
              rows: Array.isArray(b.databaseData.rows)
                ? b.databaseData.rows.map((r: any, rIdx: number) => ({
                    id: String(r?.id || `row-${rIdx}`),
                    cells: r?.cells && typeof r.cells === 'object' ? { ...r.cells } : {},
                  }))
                : [],
            };
          }
          return block;
        })
      : [
          {
            id: `b-${idx}-0`,
            type: 'p',
            content: String(raw.content ?? ''),
          },
        ];

  const firstHeading = blocks.find((b) => b.type === 'h1' || b.type === 'h2')?.content;
  const rawCategory = String(raw.category || raw.folder || '');
  const category = rawCategory === 'عام' && !raw.folder ? '' : rawCategory;
  const subtitle = String(raw.subtitle || firstHeading || category || '');
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map(String).filter((t) => t && t !== 'عام')
    : category
    ? [category]
    : [];
  const linkedIds = Array.isArray(raw.linkedIds)
    ? raw.linkedIds.map(String)
    : Array.isArray(raw.linkedNoteTitles)
    ? raw.linkedNoteTitles.map(String)
    : [];

  const rawTitle = typeof raw.title === 'string' ? raw.title : '';
  const cleanTitle =
    rawTitle === 'ملاحظة جديدة' || /^note-\d+/i.test(rawTitle) ? '' : rawTitle;
  const cleanedBlocks = blocks.map((b) =>
    /^note-\d+/i.test(b.content.trim()) ? { ...b, content: '' } : b
  );

  const properties: NoteProperty[] | undefined = Array.isArray(raw.properties)
    ? raw.properties
        .filter((p: any) => p && typeof p.name === 'string')
        .map((p: any, pIdx: number) => ({
          id: String(p.id || `prop-${idx}-${pIdx}`),
          name: String(p.name),
          type: (['text', 'select', 'date', 'checkbox', 'url', 'number'].includes(p.type)
            ? p.type
            : 'text') as NotePropertyType,
          value: String(p.value ?? ''),
          checked: typeof p.checked === 'boolean' ? p.checked : undefined,
        }))
    : undefined;

  return {
    id: String(raw.id || `note-${Date.now()}-${idx}`),
    title: cleanTitle,
    subtitle: /^note-\d+/i.test(subtitle) ? '' : subtitle,
    icon: typeof raw.icon === 'string' && raw.icon ? raw.icon : undefined,
    parentId: typeof raw.parentId === 'string' && raw.parentId ? raw.parentId : undefined,
    category,
    tags,
    properties: properties && properties.length > 0 ? properties : undefined,
    coverGradient: typeof raw.coverGradient === 'string' ? raw.coverGradient : undefined,
    fullWidth: typeof raw.fullWidth === 'boolean' ? raw.fullWidth : undefined,
    smallText: typeof raw.smallText === 'boolean' ? raw.smallText : undefined,
    fontStyle:
      raw.fontStyle === 'serif' || raw.fontStyle === 'mono' || raw.fontStyle === 'sans'
        ? raw.fontStyle
        : undefined,
    locked: typeof raw.locked === 'boolean' ? raw.locked : undefined,
    pinned: Boolean(raw.pinned),
    updatedAt: String(raw.updatedAt || getTodayIsoDate()),
    linkedIds,
    externalSource:
      raw.externalSource === 'notion' || raw.externalSource === 'markdown' || raw.externalSource === 'sync'
        ? raw.externalSource
        : undefined,
    externalId: typeof raw.externalId === 'string' && raw.externalId ? raw.externalId : undefined,
    blocks: cleanedBlocks,
  };
}

export function normalizeTaskItem(raw: Record<string, unknown>, idx = 0): TaskItem {
  const validDays = new Set<TaskItem['day']>([
    'الكل',
    'السبت',
    'الأحد',
    'الإثنين',
    'الثلاثاء',
    'الأربعاء',
    'الخميس',
    'الجمعة',
  ]);
  const rawDay = String(raw.day || raw.dayOfWeek || 'السبت') as TaskItem['day'];
  const day: TaskItem['day'] = validDays.has(rawDay) ? rawDay : 'السبت';
  const completed =
    typeof raw.completed === 'boolean'
      ? raw.completed
      : String(raw.status || '').toLowerCase() === 'done';

  const rawPriority = String(raw.priority || 'normal').toLowerCase();
  const priority: TaskItem['priority'] =
    rawPriority === 'urgent' ? 'urgent' : rawPriority === 'high' ? 'high' : 'normal';

  const rawStatus = String(raw.status || '').toLowerCase();
  const status: TaskItem['status'] = completed
    ? 'done'
    : rawStatus === 'doing' || rawStatus === 'in_progress'
    ? 'doing'
    : 'todo';

  const subtasks = Array.isArray(raw.subtasks)
    ? raw.subtasks
        .filter((s: any) => s && typeof s.title === 'string')
        .map((s: any, sIdx: number) => ({
          id: String(s.id || `sub-${idx}-${sIdx}`),
          title: String(s.title),
          completed: Boolean(s.completed),
        }))
    : undefined;

  const validRecurrence = new Set<TaskRecurrence>(['none', 'daily', 'weekly', 'monthly']);
  const rawRecurrence = String(raw.recurrence || 'none') as TaskRecurrence;
  const recurrence: TaskRecurrence = validRecurrence.has(rawRecurrence) ? rawRecurrence : 'none';

  const rawDuration = Number(raw.durationMin);
  const durationMin =
    Number.isFinite(rawDuration) && rawDuration >= 5 && rawDuration <= 480
      ? Math.round(rawDuration)
      : undefined;

  const rawTime = typeof raw.scheduledTime === 'string' ? raw.scheduledTime.trim() : '';
  const scheduledTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(rawTime) ? rawTime : undefined;

  return {
    id: String(raw.id || `task-${Date.now()}-${idx}`),
    title: String(raw.title || 'مهمة'),
    day,
    scope: (raw.scope === 'اليوم' || raw.scope === 'الشهر' ? raw.scope : 'الأسبوع') as TaskItem['scope'],
    completed,
    status,
    priority,
    dueDate: typeof raw.dueDate === 'string' && raw.dueDate ? raw.dueDate : undefined,
    scheduledTime,
    durationMin,
    recurrence: recurrence !== 'none' ? recurrence : undefined,
    evening: typeof raw.evening === 'boolean' ? raw.evening : undefined,
    sourceNoteId: typeof raw.sourceNoteId === 'string' && raw.sourceNoteId ? raw.sourceNoteId : undefined,
    subtasks,
    createdAt: String(raw.createdAt || raw.dueDate || getTodayIsoDate()),
  };
}

export function normalizeGoalItem(raw: Record<string, unknown>, idx = 0): AnnualGoal {
  const progress = Math.max(0, Math.min(100, Number(raw.progress ?? 0) || 0));
  return {
    id: String(raw.id || `goal-${Date.now()}-${idx}`),
    title: String(raw.title || 'هدف سنوي'),
    category: String(raw.category || 'هدف سنوي'),
    progress,
    completed: typeof raw.completed === 'boolean' ? raw.completed : progress === 100,
  };
}

/**
 * التحقق مما إذا كانت قاعدة البيانات تحتوي على بيانات حقيقية للمستخدم
 */
export function isDatabasePopulated(raw: Record<string, unknown> | null | undefined): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const listKeys = [
    'notes',
    'mediaItems',
    'gallery',
    'mediaGallery',
    'tasks',
    'annualGoals',
    'yearlyGoals',
    'books',
    'bookItems',
    'tvEpisodes',
    'localTvEpisodes',
    'audioTracks',
    'playedVideoHistory',
    'mangaProjects',
    'habits',
    'calendarEvents',
    'financeEntries',
  ];
  for (const k of listKeys) {
    const val = raw[k];
    if (Array.isArray(val) && val.length > 0) return true;
  }
  if (Array.isArray(raw.windows) && raw.windows.some((w: any) => w?.kind === 'custom')) {
    return true;
  }
  return false;
}

export const DEFAULT_MEDIA_BATCH_SIZE = 48;
export const HOME_MINI_PREVIEW_LIMIT = 12;

export interface SubtitleCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}

/**
 * اختيار أحدث العناصر (مثلاً أحدث 12 صورة/فيديو) للعرض المصغر في الصفحة الرئيسية
 * بمرور خطي واحد O(N) فائق السرعة دون فرز آلاف العناصر بالكامل
 */
export function selectLatestMediaItems<
  T extends { dateTaken?: string; title?: string; mediaType?: 'image' | 'video' }
>(
  items: T[],
  limit = HOME_MINI_PREVIEW_LIMIT,
  typeFilter: 'all' | 'image' | 'video' | 'fav' = 'all',
  folderFilter = 'ALL'
): T[] {
  if (!Array.isArray(items) || items.length === 0 || limit <= 0) return [];
  const top: T[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i] as T & { favorite?: boolean; folder?: string; virtualAlbums?: string[] };
    if (!item) continue;
    if (typeFilter === 'image' && item.mediaType !== 'image') continue;
    if (typeFilter === 'video' && item.mediaType !== 'video') continue;
    if (typeFilter === 'fav' && !item.favorite) continue;
    if (folderFilter === 'FAV' && !item.favorite) continue;
    if (folderFilter === 'MEMORIES' && !item.virtualAlbums?.includes('الذكريات')) continue;
    if (folderFilter === 'PICKS' && !item.virtualAlbums?.includes('مختارات')) continue;
    if (
      folderFilter !== 'ALL' &&
      folderFilter !== 'FAV' &&
      folderFilter !== 'MEMORIES' &&
      folderFilter !== 'PICKS' &&
      item.folder !== folderFilter
    ) {
      continue;
    }

    const d = item.dateTaken || '';
    if (top.length < limit) {
      let insertAt = top.length;
      while (insertAt > 0 && (top[insertAt - 1].dateTaken || '') < d) {
        insertAt--;
      }
      top.splice(insertAt, 0, item);
    } else if (d > (top[top.length - 1]?.dateTaken || '')) {
      let insertAt = top.length - 1;
      while (insertAt > 0 && (top[insertAt - 1].dateTaken || '') < d) {
        insertAt--;
      }
      top.splice(insertAt, 0, item);
      top.pop();
    }
  }
  return top;
}

/**
 * التحكم في تحميل الصور والفيديوهات:
 * - في الشاشة الرئيسية المصغرة (!isMediaActive): يعرض أحدث 12 عنصر فقط حتى لا يبدو الألبوم فارغاً ودون التسبب بكراش
 * - عند الدخول لنافذة الألبوم (isMediaActive): يعرض الدفعات الكاملة (48 عنصر لكل دفعة)
 */
export function sliceMediaBatch<T>(
  items: T[],
  visibleLimit: number,
  isMediaActive: boolean,
  homePreviewLimit = HOME_MINI_PREVIEW_LIMIT
): {
  visibleItems: T[];
  hasMore: boolean;
  totalCount: number;
  remainingCount: number;
} {
  const totalCount = Array.isArray(items) ? items.length : 0;
  if (totalCount === 0) {
    return {
      visibleItems: [],
      hasMore: false,
      totalCount: 0,
      remainingCount: 0,
    };
  }
  const targetLimit = isMediaActive
    ? Math.max(1, Math.min(totalCount, Math.floor(visibleLimit || DEFAULT_MEDIA_BATCH_SIZE)))
    : Math.max(0, Math.min(totalCount, Math.floor(homePreviewLimit)));
  const visibleItems = items.slice(0, targetLimit);
  const remainingCount = Math.max(0, totalCount - visibleItems.length);
  return {
    visibleItems,
    hasMore: remainingCount > 0,
    totalCount,
    remainingCount,
  };
}

export function computeNextMediaBatchLimit(
  currentLimit: number,
  totalCount: number,
  batchSize = DEFAULT_MEDIA_BATCH_SIZE
): number {
  const step = Math.max(12, batchSize);
  return Math.min(Math.max(step, totalCount), Math.max(0, currentLimit) + step);
}

/**
 * إضافة #t=0.8 لرابط الفيديو ليقوم المتصفح بعرض لقطة مصغرة حقيقية للفيديو فوراً
 */
export function buildVideoFramePreviewUrl(rawUrl: string, seekSec = 0.8): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (rawUrl.startsWith('data:')) return rawUrl;
  if (rawUrl.includes('#t=')) return rawUrl;
  const hashIndex = rawUrl.indexOf('#');
  if (hashIndex !== -1) return rawUrl;
  return `${rawUrl}#t=${seekSec}`;
}

export const ALL_IMAGE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.avif',
  '.bmp',
  '.svg',
  '.ico',
  '.jfif',
  '.jpe',
  '.apng',
  '.tif',
  '.tiff',
  '.heic',
  '.heif',
  '.dng',
  '.raw',
  '.cr2',
  '.nef',
] as const;

export const SERVER_CONVERT_IMAGE_EXTENSIONS = new Set([
  '.tif',
  '.tiff',
  '.heic',
  '.heif',
  '.dng',
  '.raw',
  '.cr2',
  '.nef',
]);

export const ALL_VIDEO_EXTENSIONS = [
  '.mp4',
  '.webm',
  '.mkv',
  '.mov',
  '.avi',
  '.m4v',
  '.ogv',
  '.wmv',
  '.flv',
  '.ts',
  '.mts',
  '.m2ts',
  '.3gp',
  '.3g2',
  '.mpg',
  '.mpeg',
  '.vob',
  '.rmvb',
  '.rm',
  '.divx',
  '.f4v',
  '.asf',
  '.mxf',
] as const;

export const TRANSCODE_FIRST_VIDEO_EXTENSIONS = new Set([
  '.avi',
  '.wmv',
  '.flv',
  '.ts',
  '.mts',
  '.m2ts',
  '.3gp',
  '.3g2',
  '.mpg',
  '.mpeg',
  '.vob',
  '.rmvb',
  '.rm',
  '.divx',
  '.f4v',
  '.asf',
  '.mxf',
]);

export function getLowerExtension(nameOrPath?: string): string {
  if (!nameOrPath || typeof nameOrPath !== 'string') return '';
  const cleaned = nameOrPath.split('?')[0].split('#')[0].trim().toLowerCase();
  const dotIdx = cleaned.lastIndexOf('.');
  if (dotIdx <= cleaned.lastIndexOf('/')) return '';
  if (dotIdx <= cleaned.lastIndexOf('\\')) return '';
  return dotIdx !== -1 ? cleaned.slice(dotIdx) : '';
}

export function isSupportedImageFile(nameOrPath: string, mimeType = ''): boolean {
  const ext = getLowerExtension(nameOrPath);
  if ((ALL_IMAGE_EXTENSIONS as readonly string[]).includes(ext)) return true;
  return mimeType.toLowerCase().startsWith('image/');
}

export const ALL_AUDIO_EXTENSIONS = [
  '.mp3',
  '.wav',
  '.flac',
  '.m4a',
  '.aac',
  '.ogg',
  '.opus',
  '.wma',
  '.aiff',
  '.aif',
  '.alac',
  '.oga',
  '.mka',
  '.amr',
] as const;

export function isSupportedAudioFile(nameOrPath: string, mimeType = ''): boolean {
  const ext = getLowerExtension(nameOrPath);
  if ((ALL_AUDIO_EXTENSIONS as readonly string[]).includes(ext)) return true;
  return mimeType.toLowerCase().startsWith('audio/');
}

export function isSupportedVideoFile(nameOrPath: string, mimeType = ''): boolean {
  const ext = getLowerExtension(nameOrPath);
  if ((ALL_VIDEO_EXTENSIONS as readonly string[]).includes(ext)) return true;
  const m = mimeType.toLowerCase();
  return m.startsWith('video/') || m === 'application/x-matroska';
}

export function needsImageServerConvert(nameOrPath?: string): boolean {
  const ext = getLowerExtension(nameOrPath);
  return SERVER_CONVERT_IMAGE_EXTENSIONS.has(ext);
}

export function isTranscodePreferredVideo(nameOrPath?: string): boolean {
  const ext = getLowerExtension(nameOrPath);
  return TRANSCODE_FIRST_VIDEO_EXTENSIONS.has(ext);
}

export function hasRealFilesystemPath(pathOrUrl?: string): boolean {
  if (!pathOrUrl || typeof pathOrUrl !== 'string') return false;
  const trimmed = pathOrUrl.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return false;
  if (trimmed.startsWith('/api/local-file')) return true;
  if (trimmed.startsWith('file://')) return true;
  if (/^[a-zA-Z]:[\\/]/.test(trimmed)) return true;
  if (trimmed.startsWith('/') || trimmed.startsWith('\\\\')) return true;
  return false;
}

/**
 * استخراج المسار المحلي للملف من رابط البث /api/local-file?path=...
 */
export function extractLocalPathFromMediaUrl(mediaUrl?: string, originalPath?: string): string {
  if (originalPath && originalPath.trim()) {
    return originalPath.trim();
  }
  if (!mediaUrl || typeof mediaUrl !== 'string') return '';
  try {
    const cleanUrl = mediaUrl.split('#')[0];
    const qIdx = cleanUrl.indexOf('?');
    if (qIdx !== -1) {
      const params = new URLSearchParams(cleanUrl.slice(qIdx + 1));
      const p = params.get('path');
      if (p) return p;
    }
  } catch {
    // ignore URL parse error
  }
  return '';
}

export function resolveDisplayImageUrl(
  rawUrl?: string,
  originalPath?: string,
  forceConvert = false
): string {
  const localPath = extractLocalPathFromMediaUrl(rawUrl, originalPath);
  const canUseServer = hasRealFilesystemPath(originalPath) || (rawUrl || '').includes('/api/local-file');
  if (canUseServer && localPath && (forceConvert || needsImageServerConvert(localPath))) {
    return `/api/image-convert?path=${encodeURIComponent(localPath)}`;
  }
  if (canUseServer && localPath) {
    return `/api/local-file?path=${encodeURIComponent(localPath)}`;
  }
  if (rawUrl && !rawUrl.startsWith('blob:')) {
    return rawUrl;
  }
  return rawUrl || '';
}

export function resolvePlayableVideoUrl(
  rawUrl?: string,
  originalPath?: string,
  mode: 'direct' | 'remux' | 'transcode' = 'direct',
  startSec = 0
): string {
  const localPath = extractLocalPathFromMediaUrl(rawUrl, originalPath);
  const canUseServer = hasRealFilesystemPath(originalPath) || (rawUrl || '').includes('/api/local-file');

  if (canUseServer && localPath) {
    if (mode === 'remux' || mode === 'transcode') {
      const startPart = startSec > 0 ? `&start=${startSec.toFixed(2)}` : '';
      return `/api/stream-video-transcode?path=${encodeURIComponent(localPath)}&mode=${mode}${startPart}`;
    }
    if (!rawUrl || rawUrl.startsWith('blob:') || rawUrl.includes('/api/local-file')) {
      return `/api/local-file?path=${encodeURIComponent(localPath)}`;
    }
  }
  return rawUrl || '';
}

/**
 * تحويل توقيت الترجمة (SRT / VTT / ASS) إلى ثوانٍ بدقة
 */
export function parseSubtitleTimestamp(raw: string): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    if (Number.isFinite(h) && Number.isFinite(m) && Number.isFinite(s)) {
      return h * 3600 + m * 60 + s;
    }
  } else if (parts.length === 2) {
    const m = Number(parts[0]);
    const s = Number(parts[1]);
    if (Number.isFinite(m) && Number.isFinite(s)) {
      return m * 60 + s;
    }
  }
  return null;
}

/**
 * محلل شامل لملفات ومسارات الترجمة (SRT, WebVTT, ASS/SSA)
 */
export function parseSubtitleContent(rawContent: string): SubtitleCue[] {
  if (!rawContent || typeof rawContent !== 'string') return [];
  const normalized = rawContent
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
  if (!normalized) return [];

  const cues: SubtitleCue[] = [];

  // 1. Check ASS / SSA Dialogue lines first if present
  if (/^Dialogue:/im.test(normalized)) {
    const lines = normalized.split('\n');
    const seenAssCues = new Set<string>();
    const playerWarningRe =
      /your media player does not support the subtitle format|please use one of the recommended video players|subtitles will likely not function properly/i;

    for (const line of lines) {
      if (!line.startsWith('Dialogue:')) continue;
      const rest = line.slice('Dialogue:'.length).trim();
      const parts = rest.split(',');
      if (parts.length >= 10) {
        const startSec = parseSubtitleTimestamp(parts[1]);
        const endSec = parseSubtitleTimestamp(parts[2]);
        const style = (parts[3] || '').trim();
        const effect = (parts[8] || '').trim();
        const rawText = parts.slice(9).join(',');

        // تجاهل أسطر التحذيرات المخفية في ASS (مثل رسائل مشغل mpv التي تُخفى عبر fscx0/fscy0 أو clip صفر) والرسوم المتجهة ومؤثرات الكاريوكي المكررة
        if (/^(?:warning|anti|unsupported)$/i.test(style)) continue;
        if (/^fx$/i.test(effect)) continue;
        const tagBlocks = (rawText.match(/\{[^}]*\}/g) || []).join('');
        if (
          /\\fsc[xy]?0(?:\.0+)?(?=[\\}]|$)/i.test(tagBlocks) ||
          /\\clip\(\s*0+(?:\.0+)?\s*,\s*0+(?:\.0+)?\s*,\s*0+(?:\.0+)?\s*,\s*0+(?:\.0+)?\s*\)/i.test(
            tagBlocks
          ) ||
          /\\p[1-9]\d*(?=[\\}]|$)/i.test(tagBlocks) ||
          (/\\alpha&HFF&/i.test(tagBlocks) && !/\\t\(/i.test(tagBlocks))
        ) {
          continue;
        }

        const cleanText = rawText
          .replace(/\{[^}]*\}/g, '')
          .replace(/\\N/gi, '\n')
          .replace(/\\h/g, ' ')
          .trim();
        if (!cleanText || playerWarningRe.test(cleanText)) continue;

        if (startSec !== null && endSec !== null) {
          const safeEnd = Math.max(startSec + 0.5, endSec);
          const dedupeKey = `${Math.round(startSec * 20)}|${Math.round(safeEnd * 20)}|${cleanText}`;
          if (seenAssCues.has(dedupeKey)) continue;
          seenAssCues.add(dedupeKey);

          cues.push({
            index: cues.length + 1,
            startSec,
            endSec: safeEnd,
            text: cleanText,
          });
        }
      }
    }
    if (cues.length > 0) {
      return cues.sort((a, b) => a.startSec - b.startSec);
    }
  }

  // 2. Standard SRT / WebVTT blocks containing -->
  const blocks = normalized.split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;
    if (lines[0].startsWith('WEBVTT') || lines[0].startsWith('NOTE')) continue;

    const arrowIdx = lines.findIndex((l) => l.includes('-->'));
    if (arrowIdx === -1) continue;

    const timingLine = lines[arrowIdx];
    const [rawStart, rawEndWithSettings] = timingLine.split('-->');
    if (!rawStart || !rawEndWithSettings) continue;

    const rawEnd = rawEndWithSettings.trim().split(/\s+/)[0];
    const startSec = parseSubtitleTimestamp(rawStart);
    const endSec = parseSubtitleTimestamp(rawEnd);
    if (startSec === null || endSec === null) continue;

    const textLines = lines
      .slice(arrowIdx + 1)
      .map((l) =>
        l
          .replace(/\{[^}]*\}/g, '')
          .replace(/<\/?[^>]+(>|$)/g, '')
          .trim()
      )
      .filter(Boolean);

    if (textLines.length === 0) continue;

    cues.push({
      index: cues.length + 1,
      startSec,
      endSec: Math.max(startSec + 0.4, endSec),
      text: textLines.join('\n'),
    });
  }

  return cues.sort((a, b) => a.startSec - b.startSec);
}

/**
 * إرجاع سطور الترجمة النشطة في الثانية الحالية مع دعم تقديم/تأخير تزامن الترجمة (offsetSec)
 */
export function findActiveSubtitleCues(
  cues: SubtitleCue[],
  currentTimeSec: number,
  offsetSec = 0
): SubtitleCue[] {
  if (!Array.isArray(cues) || cues.length === 0) return [];
  const effectiveTime = currentTimeSec - offsetSec;
  return cues.filter((c) => effectiveTime >= c.startSec && effectiveTime <= c.endSec);
}

/**
 * تطبيع بيانات العادات والتقويم والمالية من أي نسخة سابقة من قاعدة البيانات
 */
export function normalizeHabitItem(raw: Record<string, unknown>, idx = 0): HabitItem {
  const dates = Array.isArray(raw.completedDates)
    ? Array.from(new Set(raw.completedDates.map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))))
    : [];
  return {
    id: String(raw.id || `habit-${Date.now()}-${idx}`),
    title: String(raw.title || 'عادة يومية'),
    category: String(raw.category || 'تطوير'),
    color: String(raw.color || '#10b981'),
    targetDaysPerWeek: Math.max(1, Math.min(7, Number(raw.targetDaysPerWeek ?? 7) || 7)),
    completedDates: dates,
    createdAt: String(raw.createdAt || getTodayIsoDate()),
  };
}

export function normalizeCalendarEvent(raw: Record<string, unknown>, idx = 0): CalendarEvent {
  const cat = String(raw.category || 'عمل');
  const validCat = (['عمل', 'شخصي', 'موعد', 'مهمة'].includes(cat) ? cat : 'عمل') as CalendarEvent['category'];
  return {
    id: String(raw.id || `evt-${Date.now()}-${idx}`),
    title: String(raw.title || 'موعد'),
    date: String(raw.date || getTodayIsoDate()),
    time: typeof raw.time === 'string' ? raw.time : undefined,
    category: validCat,
    color: String(raw.color || '#60a5fa'),
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    completed: Boolean(raw.completed),
  };
}

export function normalizeFinanceEntry(raw: Record<string, unknown>, idx = 0): FinanceEntry {
  const amount = Math.max(0, Number(raw.amount ?? 0) || 0);
  return {
    id: String(raw.id || `fin-${Date.now()}-${idx}`),
    title: String(raw.title || 'عملية'),
    amount,
    type: raw.type === 'income' ? 'income' : 'expense',
    category: String(raw.category || 'عام'),
    date: String(raw.date || getTodayIsoDate()),
  };
}

/**
 * تبديل حالة إنجاز العادة ليوم محدد (YYYY-MM-DD)
 */
export function toggleHabitDate(habit: HabitItem, dateIso: string): HabitItem {
  const exists = habit.completedDates.includes(dateIso);
  const completedDates = exists
    ? habit.completedDates.filter((d) => d !== dateIso)
    : [...habit.completedDates, dateIso].sort();
  return { ...habit, completedDates };
}

/**
 * حساب سلسلة الأيام المتتالية لإنجاز العادة (Streak) بدقة
 */
export function calculateHabitStreak(completedDates: string[], referenceDateIso?: string): number {
  if (!Array.isArray(completedDates) || completedDates.length === 0) return 0;
  const dateSet = new Set(completedDates);
  const baseIso = referenceDateIso || getTodayIsoDate();
  const ref = new Date(`${baseIso}T12:00:00Z`);
  const toIso = (d: Date) => d.toISOString().slice(0, 10);

  let streak = 0;
  const cursor = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate()));
  // If today isn't checked yet, start counting streak from yesterday if yesterday was checked
  if (!dateSet.has(toIso(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (dateSet.has(toIso(cursor))) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

/**
 * إرجاع تاريخ اليوم بصيغة YYYY-MM-DD بالتوقيت المحلي
 */
export function getTodayIsoDate(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * إرجاع قائمة آخر N أيام بصيغة YYYY-MM-DD لعرض جدول العادات الأسبوعي
 */
export function getLastNDaysIso(
  count = 7,
  referenceDateIso?: string
): { iso: string; dayLabel: string; shortNum: string }[] {
  const arabicDays = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  const baseIso = referenceDateIso || getTodayIsoDate();
  const ref = new Date(`${baseIso}T12:00:00Z`);
  const result: { iso: string; dayLabel: string; shortNum: string }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate() - i));
    const iso = d.toISOString().slice(0, 10);
    result.push({
      iso,
      dayLabel: arabicDays[d.getUTCDay()],
      shortNum: String(d.getUTCDate()),
    });
  }
  return result;
}

/**
 * بناء شبكة التقويم الشهري الكاملة (42 خلية = 6 أسابيع تبدأ من السبت)
 */
export function buildMonthCalendarGrid(
  year: number,
  monthIndex0: number
): { iso: string; dayNumber: number; inCurrentMonth: boolean }[] {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1));
  // Saturday = 6 in JS getUTCDay() -> offset so Saturday is index 0
  const startOffset = (firstDay.getUTCDay() + 1) % 7;
  const grid: { iso: string; dayNumber: number; inCurrentMonth: boolean }[] = [];

  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(Date.UTC(year, monthIndex0, 1 - startOffset + i));
    grid.push({
      iso: cellDate.toISOString().slice(0, 10),
      dayNumber: cellDate.getUTCDate(),
      inCurrentMonth: cellDate.getUTCMonth() === monthIndex0,
    });
  }
  return grid;
}

/**
 * حساب ملخص الميزانية (الدخل والمصاريف والصافي)
 */
export function computeFinanceSummary(entries: FinanceEntry[]): {
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
} {
  let totalIncome = 0;
  let totalExpenses = 0;
  for (const e of entries) {
    const amt = Number(e.amount) || 0;
    if (e.type === 'income') totalIncome += amt;
    else totalExpenses += amt;
  }
  return {
    totalIncome,
    totalExpenses,
    netBalance: totalIncome - totalExpenses,
  };
}

/**
 * تحويل الملاحظة الكاملة إلى نص Markdown أنيق للنسخ أو التصدير
 */
export function exportNoteToMarkdown(note: NoteItem): string {
  const lines: string[] = [];
  const hasRichNotionMeta =
    Boolean(note.icon) ||
    (Array.isArray(note.properties) && note.properties.length > 0);
  if (hasRichNotionMeta) {
    lines.push('---');
    if (note.icon) lines.push(`icon: ${note.icon}`);
    if (note.tags && note.tags.length > 0) lines.push(`tags: [${note.tags.join(', ')}]`);
    for (const prop of note.properties || []) {
      const val = prop.type === 'checkbox' ? (prop.checked ? 'Yes' : 'No') : prop.value;
      if (prop.name.trim()) {
        lines.push(`${prop.name.trim()}: ${val}`);
      }
    }
    lines.push('---', '');
  }
  if (note.title.trim()) {
    lines.push(`# ${note.title.trim()}`, '');
  }
  for (const b of note.blocks) {
    const indent = b.indentLevel && b.indentLevel > 0 ? '  '.repeat(b.indentLevel) : '';
    if (b.type === 'h1') lines.push(`# ${b.content}`);
    else if (b.type === 'h2') lines.push(`## ${b.content}`);
    else if (b.type === 'h3') lines.push(`### ${b.content}`);
    else if (b.type === 'todo') lines.push(`${indent}- [${b.checked ? 'x' : ' '}] ${b.content}`);
    else if (b.type === 'bullet') lines.push(`${indent}- ${b.content}`);
    else if (b.type === 'numbered') lines.push(`${indent}1. ${b.content}`);
    else if (b.type === 'quote') lines.push(`> ${b.content}`);
    else if (b.type === 'callout') {
      const icon = b.calloutIcon || '💡';
      lines.push(`> ${icon} ${b.content}`);
    } else if (b.type === 'toggle') {
      lines.push(`<details>\n<summary>${b.content}</summary>\n${b.toggleBody || ''}\n</details>`);
    } else if (b.type === 'code') {
      lines.push(`\`\`\`${b.codeLang || ''}\n${b.content}\n\`\`\``);
    } else if (b.type === 'equation') {
      lines.push(`$$\n${b.content}\n$$`);
    } else if (b.type === 'bookmark') {
      const url = b.bookmarkUrl || b.content;
      const label = b.bookmarkTitle || url;
      if (url) lines.push(`[${label}](${url})`);
    } else if (b.type === 'image') {
      const src = b.imageUrl || b.content;
      if (src) lines.push(`![image](${src})`);
    } else if (b.type === 'toc') {
      lines.push('[TOC]');
    } else if (b.type === 'divider') lines.push(`---`);
    else if (b.type === 'table' && b.tableData) {
      b.tableData.forEach((row, rIdx) => {
        const formatted = row.map((cell) =>
          String(cell ?? '')
            .replace(/\|/g, '\\|')
            .replace(/\r?\n/g, '<br>')
        );
        lines.push(`| ${formatted.join(' | ')} |`);
        if (rIdx === 0) lines.push(`| ${row.map(() => '---').join(' | ')} |`);
      });
    } else if (b.type === 'database' && b.databaseData) {
      const cols = b.databaseData.columns;
      if (cols.length > 0) {
        lines.push(`| ${cols.map((c) => c.name).join(' | ')} |`);
        lines.push(`| ${cols.map(() => '---').join(' | ')} |`);
        for (const row of b.databaseData.rows) {
          lines.push(
            `| ${cols
              .map((c) =>
                String(row.cells[c.id] ?? '')
                  .replace(/\|/g, '\\|')
                  .replace(/\r?\n/g, '<br>')
              )
              .join(' | ')} |`
          );
        }
      }
    } else if (b.type === 'page_link') {
      lines.push(`[[${b.content}]]`);
    } else if (b.content.trim()) {
      lines.push(`${indent}${b.content}`);
    }
  }
  return lines.join('\n').trim();
}

/**
 * استخراج روابط الويكي ثنائية الاتجاه [[اسم الملاحظة]] بأسلوب Obsidian
 */
export function extractWikiLinks(note: NoteItem): string[] {
  if (!note || !Array.isArray(note.blocks)) return [];
  const found = new Set<string>();
  const regex = /\[\[([^[\]]+)\]\]/g;
  for (const b of note.blocks) {
    if (!b.content) continue;
    let match: RegExpExecArray | null;
    regex.lastIndex = 0;
    while ((match = regex.exec(b.content)) !== null) {
      const target = match[1].trim();
      if (target) found.add(target);
    }
  }
  return Array.from(found);
}

/**
 * حساب الروابط الخلفية الواردة (Backlinks) لملاحظة محددة من بقية الملاحظات
 */
export function computeNoteBacklinks(targetNote: NoteItem, allNotes: NoteItem[]): NoteItem[] {
  if (!targetNote || !Array.isArray(allNotes)) return [];
  const targetTitleLower = targetNote.title.trim().toLowerCase();
  return allNotes.filter((other) => {
    if (other.id === targetNote.id) return false;
    if (Array.isArray(other.linkedIds) && other.linkedIds.includes(targetNote.id)) {
      return true;
    }
    if (!targetTitleLower) return false;
    const wikiLinks = extractWikiLinks(other);
    return wikiLinks.some((w) => w.toLowerCase() === targetTitleLower);
  });
}

/**
 * حساب إحصائيات القراءة والكتابة للملاحظة (عدد الكلمات، وقت القراءة، المهام المضمنة)
 */
export function computeNoteWordStats(note: NoteItem): {
  wordCount: number;
  charCount: number;
  readingMinutes: number;
  taskTotal: number;
  taskDone: number;
} {
  if (!note) {
    return { wordCount: 0, charCount: 0, readingMinutes: 0, taskTotal: 0, taskDone: 0 };
  }
  let text = note.title ? `${note.title} ` : '';
  let taskTotal = 0;
  let taskDone = 0;
  for (const b of note.blocks || []) {
    if (b.content) text += `${b.content} `;
    if (b.type === 'todo') {
      taskTotal += 1;
      if (b.checked) taskDone += 1;
    }
  }
  const clean = text.trim();
  const wordCount = clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  const charCount = clean.length;
  const readingMinutes = wordCount > 0 ? Math.max(1, Math.ceil(wordCount / 180)) : 0;
  return { wordCount, charCount, readingMinutes, taskTotal, taskDone };
}

export interface KnowledgeGraphNode {
  id: string;
  title: string;
  x: number;
  y: number;
  degree: number;
  tags: string[];
  pinned: boolean;
}

export interface KnowledgeGraphEdge {
  source: string;
  target: string;
  kind: 'link' | 'tag';
}

/**
 * توليد شبكة المعرفة (Knowledge Graph) لتمثيل الملاحظات والروابط والوسوم المشتركة
 */
export function buildKnowledgeGraphData(
  notes: NoteItem[],
  width = 640,
  height = 380
): {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
} {
  if (!Array.isArray(notes) || notes.length === 0) {
    return { nodes: [], edges: [] };
  }

  const edgeMap = new Map<string, KnowledgeGraphEdge>();
  const degreeMap = new Map<string, number>();
  notes.forEach((n) => degreeMap.set(n.id, 0));

  const titleIndex = new Map<string, string>();
  notes.forEach((n) => {
    const t = n.title.trim().toLowerCase();
    if (t) titleIndex.set(t, n.id);
  });

  const addEdge = (a: string, b: string, kind: 'link' | 'tag') => {
    if (a === b) return;
    const key = a < b ? `${a}::${b}` : `${b}::${a}`;
    const existing = edgeMap.get(key);
    if (!existing || (existing.kind === 'tag' && kind === 'link')) {
      edgeMap.set(key, { source: a, target: b, kind });
    }
  };

  for (const note of notes) {
    for (const targetId of note.linkedIds || []) {
      if (notes.some((n) => n.id === targetId)) {
        addEdge(note.id, targetId, 'link');
      }
    }
    for (const wikiTitle of extractWikiLinks(note)) {
      const targetId = titleIndex.get(wikiTitle.toLowerCase());
      if (targetId) addEdge(note.id, targetId, 'link');
    }
  }

  // Connect notes sharing the same tag (up to light chain so graph stays clean)
  const tagGroups = new Map<string, string[]>();
  for (const note of notes) {
    for (const tag of note.tags || []) {
      const norm = tag.trim().toLowerCase();
      if (!norm) continue;
      const list = tagGroups.get(norm) || [];
      list.push(note.id);
      tagGroups.set(norm, list);
    }
  }
  for (const ids of tagGroups.values()) {
    for (let i = 0; i < ids.length - 1; i++) {
      addEdge(ids[i], ids[i + 1], 'tag');
    }
  }

  const edges = Array.from(edgeMap.values());
  for (const e of edges) {
    degreeMap.set(e.source, (degreeMap.get(e.source) || 0) + 1);
    degreeMap.set(e.target, (degreeMap.get(e.target) || 0) + 1);
  }

  const cx = width / 2;
  const cy = height / 2;
  const rx = Math.max(90, width * 0.34);
  const ry = Math.max(70, height * 0.34);

  const nodes: KnowledgeGraphNode[] = notes.map((note, idx) => {
    const angle = (idx / Math.max(1, notes.length)) * Math.PI * 2 - Math.PI / 2;
    const deg = degreeMap.get(note.id) || 0;
    const pull = deg > 0 ? 0.72 : 1.0;
    return {
      id: note.id,
      title: note.title.trim() || `ملاحظة ${idx + 1}`,
      x: Math.round(cx + Math.cos(angle) * rx * pull),
      y: Math.round(cy + Math.sin(angle) * ry * pull),
      degree: deg,
      tags: note.tags || [],
      pinned: Boolean(note.pinned),
    };
  });

  return { nodes, edges };
}

export interface NoteTemplatePreset {
  id: string;
  label: string;
  title: string;
  tags: string[];
  blocks: Omit<NoteBlock, 'id'>[];
}

export const NOTE_TEMPLATES: NoteTemplatePreset[] = [
  {
    id: 'meeting',
    label: 'محضر اجتماع',
    title: 'اجتماع جديد',
    tags: ['عمل', 'اجتماع'],
    blocks: [
      { type: 'h2', content: 'الأهداف والمحاور' },
      { type: 'bullet', content: '' },
      { type: 'h2', content: 'القرارات والخطوات التالية' },
      { type: 'todo', content: '', checked: false },
    ],
  },
  {
    id: 'weekly_review',
    label: 'مراجعة أسبوعية',
    title: 'مراجعة الأسبوع',
    tags: ['مراجعة'],
    blocks: [
      { type: 'callout', content: 'أبرز إنجازات هذا الأسبوع' },
      { type: 'bullet', content: '' },
      { type: 'h2', content: 'أولويات الأسبوع القادم' },
      { type: 'todo', content: '', checked: false },
    ],
  },
  {
    id: 'project_brief',
    label: 'خطة مشروع',
    title: 'مشروع جديد',
    tags: ['مشاريع'],
    blocks: [
      { type: 'h2', content: 'الرؤية والنطاق' },
      { type: 'p', content: '' },
      { type: 'h2', content: 'المراحل الرئيسية' },
      { type: 'numbered', content: '' },
      { type: 'todo', content: '', checked: false },
    ],
  },
  {
    id: 'book_notes',
    label: 'تلخيص قراءة',
    title: 'ملخص قراءة',
    tags: ['قراءة'],
    blocks: [
      { type: 'quote', content: '' },
      { type: 'h2', content: 'الأفكار الجوهرية' },
      { type: 'bullet', content: '' },
    ],
  },
];

/**
 * حساب إحصائيات المهام ولوحة كانبان
 */
export function computeTaskMetrics(tasks: TaskItem[], todayIso?: string): {
  total: number;
  todoCount: number;
  doingCount: number;
  doneCount: number;
  rate: number;
  overdueCount: number;
} {
  if (!Array.isArray(tasks) || tasks.length === 0) {
    return { total: 0, todoCount: 0, doingCount: 0, doneCount: 0, rate: 0, overdueCount: 0 };
  }
  const refToday = todayIso || getTodayIsoDate();
  let todoCount = 0;
  let doingCount = 0;
  let doneCount = 0;
  let overdueCount = 0;

  for (const t of tasks) {
    const status = t.completed ? 'done' : t.status || 'todo';
    if (status === 'done') doneCount++;
    else if (status === 'doing') doingCount++;
    else todoCount++;

    if (!t.completed && t.dueDate && t.dueDate < refToday) {
      overdueCount++;
    }
  }

  return {
    total: tasks.length,
    todoCount,
    doingCount,
    doneCount,
    rate: Math.round((doneCount / tasks.length) * 100),
    overdueCount,
  };
}

/**
 * تصنيف المهام حسب مصفوفة أيزنهاور للإنتاجية
 */
export function classifyEisenhowerQuadrant(
  task: TaskItem
): 'do_first' | 'schedule' | 'delegate' | 'eliminate' {
  if (task.priority === 'urgent') {
    return task.scope === 'اليوم' || task.scope === 'الأسبوع' ? 'do_first' : 'delegate';
  }
  if (task.priority === 'high') {
    return 'schedule';
  }
  return task.scope === 'اليوم' ? 'delegate' : 'eliminate';
}

/**
 * تحديد ما إذا كان يجب تثبيت القائمة الجانبية للملاحظات بجانب المحرر
 * تبقى ظاهرة ومثبتة في وضع التكبير أو عندما يكون عرض البطاقة كافياً (>= 460px)
 */
export function shouldDockNotesSidebar(
  isMaximized: boolean,
  containerWidth: number
): boolean {
  if (isMaximized) return true;
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return true;
  return containerWidth >= 460;
}

/**
 * إنشاء كائن مهمة أسبوعية جديدة بمعرف فريد وبيانات موحدة
 */
export function buildTaskItem(params: {
  title: string;
  selectedDay?: TaskItem['day'];
  scope?: TaskItem['scope'];
  priority?: TaskItem['priority'];
  dueDate?: string;
  scheduledTime?: string;
  durationMin?: number;
  recurrence?: TaskRecurrence;
  evening?: boolean;
  sourceNoteId?: string;
}): TaskItem | null {
  const cleanTitle = params.title.trim();
  if (!cleanTitle) return null;
  const resolvedDay: TaskItem['day'] =
    !params.selectedDay || params.selectedDay === 'الكل' ? 'السبت' : params.selectedDay;
  return {
    id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    day: resolvedDay,
    scope: params.scope || 'الأسبوع',
    completed: false,
    status: 'todo',
    priority: params.priority || 'normal',
    dueDate: params.dueDate || undefined,
    scheduledTime: params.scheduledTime || undefined,
    durationMin:
      typeof params.durationMin === 'number' && params.durationMin >= 5
        ? Math.round(params.durationMin)
        : undefined,
    recurrence:
      params.recurrence && params.recurrence !== 'none' ? params.recurrence : undefined,
    evening: params.evening || undefined,
    sourceNoteId: params.sourceNoteId || undefined,
    subtasks: [],
    createdAt: getTodayIsoDate(),
  };
}

/**
 * تحديد سلوك النقر في منتصف شاشة الفيديو:
 * يخفي أو يُظهر القوائم والأشرطة فقط دون إيقاف أو تشغيل الفيديو
 */
export function resolveVideoSurfaceTap(
  showControls: boolean,
  hasActivePopover: boolean
): {
  nextShowControls: boolean;
  shouldClosePopover: boolean;
  suppressMouseMoveMs: number;
} {
  if (hasActivePopover || showControls) {
    return {
      nextShowControls: false,
      shouldClosePopover: hasActivePopover,
      suppressMouseMoveMs: 450,
    };
  }
  return {
    nextShowControls: true,
    shouldClosePopover: false,
    suppressMouseMoveMs: 0,
  };
}

const ARABIC_JS_WEEKDAYS: Exclude<TaskItem['day'], 'الكل'>[] = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

export function getArabicDayName(
  offsetDays = 0,
  refDateIso?: string
): Exclude<TaskItem['day'], 'الكل'> {
  const base = refDateIso ? new Date(`${refDateIso}T12:00:00Z`) : new Date();
  const d = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + offsetDays)
  );
  return ARABIC_JS_WEEKDAYS[d.getUTCDay()];
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const base = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return base.toISOString().slice(0, 10);
}

export function addMonthsIso(isoDate: string, deltaMonths: number): string {
  const base = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setUTCMonth(base.getUTCMonth() + deltaMonths);
  return base.toISOString().slice(0, 10);
}

export interface ParsedNaturalTask {
  title: string;
  day?: Exclude<TaskItem['day'], 'الكل'>;
  scope?: TaskItem['scope'];
  priority?: TaskItem['priority'];
  recurrence?: TaskRecurrence;
  durationMin?: number;
  scheduledTime?: string;
  dueDate?: string;
  evening?: boolean;
  detectedHints: string[];
}

/**
 * تحليل ذكي فوري لنص المهمة الطبيعية (بأسلوب Todoist / TickTick / Linear) دون ذكاء اصطناعي:
 * يستخرج اليوم (غداً، اليوم، السبت..الجمعة)، الأولوية (!1/!2/عاجل/مهم)، التكرار (يومياً/أسبوعياً/شهرياً)،
 * المدة (45د، 1س)، التوقيت (@14:30)، ووضع المساء (مساءً).
 */
export function parseNaturalTaskInput(rawText: string, refDateIso?: string): ParsedNaturalTask {
  const today = refDateIso || getTodayIsoDate();
  let text = ` ${rawText.trim()} `;
  let day: ParsedNaturalTask['day'];
  let scope: ParsedNaturalTask['scope'];
  let priority: ParsedNaturalTask['priority'];
  let recurrence: TaskRecurrence | undefined;
  let durationMin: number | undefined;
  let scheduledTime: string | undefined;
  let dueDate: string | undefined;
  let evening: boolean | undefined;
  const detectedHints: string[] = [];

  // 1. Time cue: @14:30, @9, الساعة 18:00, or bare 18:00 / 9:30
  text = text.replace(/(?:^|\s)@(\d{1,2})(?::(\d{2}))?(?=\s|$)/, (_m, hhRaw, mmRaw) => {
    const hh = parseInt(hhRaw, 10);
    const mm = mmRaw ? parseInt(mmRaw, 10) : 0;
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      scheduledTime = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      detectedHints.push(scheduledTime);
      return ' ';
    }
    return _m;
  });
  if (!scheduledTime) {
    text = text.replace(
      /(?:^|\s)(?:(?:الساعة|الساعه|ساعة)\s+)?(\d{1,2}):(\d{2})(?=\s|$)/,
      (_m, hhRaw, mmRaw) => {
        const hh = parseInt(hhRaw, 10);
        const mm = parseInt(mmRaw, 10);
        if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
          scheduledTime = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
          detectedHints.push(scheduledTime);
          return ' ';
        }
        return _m;
      }
    );
  }

  // 2. Duration cue: 30د, 45دقيقة, 1س, 2ساعات, 30m, 1h
  text = text.replace(
    /(?:^|\s)(\d+)\s*(دقيقة|دقائق|د|ساعة|ساعات|س|min|m|hr|h)(?=\s|$)/i,
    (_m, numRaw, unitRaw) => {
      const val = parseInt(numRaw, 10);
      const unit = String(unitRaw).toLowerCase();
      if (val > 0) {
        const isHours = unit === 'س' || unit === 'ساعة' || unit === 'ساعات' || unit === 'h' || unit === 'hr';
        const mins = Math.max(5, Math.min(480, isHours ? val * 60 : val));
        durationMin = mins;
        detectedHints.push(`${mins}د`);
        return ' ';
      }
      return _m;
    }
  );

  // 3. Priority cues: !1, !!, !, عاجل, #عاجل, !2, مهم, #مهم, هام, #هام
  text = text.replace(/(?:^|\s)(!!|!1|!|#?عاجل)(?=\s|$)/, () => {
    priority = 'urgent';
    detectedHints.push('عاجل');
    return ' ';
  });
  if (!priority) {
    text = text.replace(/(?:^|\s)(!2|#?مهم|#?هام)(?=\s|$)/, () => {
      priority = 'high';
      detectedHints.push('مهم');
      return ' ';
    });
  }

  // 4. Recurrence cues
  if (/(?:^|\s)(كل يوم|يومياً|يوميا)(?=\s|$)/.test(text)) {
    text = text.replace(/(?:^|\s)(كل يوم|يومياً|يوميا)(?=\s|$)/, ' ');
    recurrence = 'daily';
    detectedHints.push('يومياً');
  } else if (/(?:^|\s)(كل أسبوع|كل اسبوع|أسبوعياً|اسبوعيا)(?=\s|$)/.test(text)) {
    text = text.replace(/(?:^|\s)(كل أسبوع|كل اسبوع|أسبوعياً|اسبوعيا)(?=\s|$)/, ' ');
    recurrence = 'weekly';
    detectedHints.push('أسبوعياً');
  } else if (/(?:^|\s)(كل شهر|شهرياً|شهريا)(?=\s|$)/.test(text)) {
    text = text.replace(/(?:^|\s)(كل شهر|شهرياً|شهريا)(?=\s|$)/, ' ');
    recurrence = 'monthly';
    detectedHints.push('شهرياً');
  }

  // 5. Evening cue (Things 3)
  if (/(?:^|\s)(هذا المساء|مساءً|مساء)(?=\s|$)/.test(text)) {
    text = text.replace(/(?:^|\s)(هذا المساء|مساءً|مساء)(?=\s|$)/, ' ');
    evening = true;
    detectedHints.push('هذا المساء');
  }

  // 6. Relative & explicit weekday cues
  if (/(?:^|\s)(غداً|غدا)(?=\s|$)/.test(text)) {
    text = text.replace(/(?:^|\s)(غداً|غدا)(?=\s|$)/, ' ');
    day = getArabicDayName(1, today);
    dueDate = addDaysIso(today, 1);
    scope = 'الأسبوع';
    detectedHints.push(`غداً (${day})`);
  } else if (/(?:^|\s)اليوم(?=\s|$)/.test(text)) {
    text = text.replace(/(?:^|\s)اليوم(?=\s|$)/, ' ');
    day = getArabicDayName(0, today);
    dueDate = today;
    scope = 'اليوم';
    detectedHints.push(`اليوم (${day})`);
  } else {
    const dayMap: [RegExp, Exclude<TaskItem['day'], 'الكل'>][] = [
      [/(?:^|\s)السبت(?=\s|$)/, 'السبت'],
      [/(?:^|\s)(?:الأحد|الاحد)(?=\s|$)/, 'الأحد'],
      [/(?:^|\s)(?:الإثنين|الاثنين)(?=\s|$)/, 'الإثنين'],
      [/(?:^|\s)الثلاثاء(?=\s|$)/, 'الثلاثاء'],
      [/(?:^|\s)(?:الأربعاء|الاربعاء)(?=\s|$)/, 'الأربعاء'],
      [/(?:^|\s)الخميس(?=\s|$)/, 'الخميس'],
      [/(?:^|\s)الجمعة(?=\s|$)/, 'الجمعة'],
    ];
    for (const [rx, dName] of dayMap) {
      if (rx.test(text)) {
        text = text.replace(rx, ' ');
        day = dName;
        detectedHints.push(dName);
        break;
      }
    }
  }

  const cleanedTitle = text.replace(/\s+/g, ' ').trim();
  return {
    title: cleanedTitle || rawText.trim(),
    day,
    scope,
    priority,
    recurrence,
    durationMin,
    scheduledTime,
    dueDate,
    evening,
    detectedHints,
  };
}

/**
 * تبديل حالة إنجاز المهمة مع جدولة التكرار التلقائي للمهام الدورية (يومياً / أسبوعياً / شهرياً)
 */
export function toggleTaskWithRecurrence(
  tasks: TaskItem[],
  id: string,
  todayIso?: string
): {
  nextTasks: TaskItem[];
  clonedNextTask: TaskItem | null;
} {
  const today = todayIso || getTodayIsoDate();
  const target = tasks.find((t) => t.id === id);
  if (!target) return { nextTasks: tasks, clonedNextTask: null };

  const nextCompleted = !target.completed;
  const updatedList = tasks.map((t) =>
    t.id === id
      ? {
          ...t,
          completed: nextCompleted,
          status: (nextCompleted ? 'done' : 'todo') as TaskItem['status'],
        }
      : t
  );

  if (nextCompleted && target.recurrence && target.recurrence !== 'none') {
    const baseDue = target.dueDate || today;
    let nextDue = baseDue;
    let nextDay = target.day;

    if (target.recurrence === 'daily') {
      nextDue = addDaysIso(baseDue, 1);
      const curIdx = ARABIC_JS_WEEKDAYS.indexOf(target.day as Exclude<TaskItem['day'], 'الكل'>);
      nextDay =
        curIdx !== -1
          ? ARABIC_JS_WEEKDAYS[(curIdx + 1) % 7]
          : getArabicDayName(1, today);
    } else if (target.recurrence === 'weekly') {
      nextDue = addDaysIso(baseDue, 7);
    } else if (target.recurrence === 'monthly') {
      nextDue = addMonthsIso(baseDue, 1);
    }

    const clonedNextTask: TaskItem = {
      ...target,
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      completed: false,
      status: 'todo',
      day: nextDay,
      dueDate: nextDue,
      createdAt: today,
    };
    return {
      nextTasks: [clonedNextTask, ...updatedList],
      clonedNextTask,
    };
  }

  return { nextTasks: updatedList, clonedNextTask: null };
}

/**
 * حاسبة سريعة آمنة كلياً بدون eval() لشريط الأوامر Ctrl+K (بأسلوب Raycast)
 */
export function evaluateQuickMath(query: string): string | null {
  if (!query || typeof query !== 'string') return null;
  const normalized = query
    .trim()
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/،|,/g, '');

  if (!normalized || !/[+\-*/%^()]/.test(normalized)) return null;
  if (!/^[0-9+\-*/%^().\s]+$/.test(normalized)) return null;
  // Require at least two numbers or an operator with digits so "-" alone returns null
  if (!/\d/.test(normalized)) return null;

  let pos = 0;
  const skipWs = () => {
    while (pos < normalized.length && normalized[pos] === ' ') pos++;
  };

  const parseExpression = (): number => {
    let val = parseTerm();
    while (true) {
      skipWs();
      const ch = normalized[pos];
      if (ch === '+' || ch === '-') {
        pos++;
        const rhs = parseTerm();
        val = ch === '+' ? val + rhs : val - rhs;
      } else {
        break;
      }
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (true) {
      skipWs();
      const ch = normalized[pos];
      if (ch === '*' || ch === '/' || ch === '%') {
        pos++;
        const rhs = parsePower();
        if (ch === '*') val *= rhs;
        else if (ch === '/') {
          if (rhs === 0) return NaN;
          val /= rhs;
        } else {
          if (rhs === 0) return NaN;
          val %= rhs;
        }
      } else {
        break;
      }
    }
    return val;
  };

  const parsePower = (): number => {
    const base = parseFactor();
    skipWs();
    if (normalized[pos] === '^') {
      pos++;
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseFactor = (): number => {
    skipWs();
    const ch = normalized[pos];
    if (ch === '+') {
      pos++;
      return parseFactor();
    }
    if (ch === '-') {
      pos++;
      return -parseFactor();
    }
    if (ch === '(') {
      pos++;
      const inner = parseExpression();
      skipWs();
      if (normalized[pos] !== ')') return NaN;
      pos++;
      return inner;
    }
    const start = pos;
    let seenDot = false;
    while (
      pos < normalized.length &&
      ((normalized[pos] >= '0' && normalized[pos] <= '9') ||
        (normalized[pos] === '.' && !seenDot))
    ) {
      if (normalized[pos] === '.') seenDot = true;
      pos++;
    }
    if (pos === start) return NaN;
    return parseFloat(normalized.slice(start, pos));
  };

  const result = parseExpression();
  skipWs();
  if (pos !== normalized.length || !Number.isFinite(result)) return null;

  const rounded = Math.round(result * 10000) / 10000;
  return Number.isInteger(rounded)
    ? rounded.toLocaleString('en-US')
    : rounded.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

/**
 * حساب عبء العمل اليومي ومقارنته بالسعة المتاحة (Sunsama / Akiflow Capacity Planning)
 */
export function computeDailyWorkloadStats(
  tasks: TaskItem[],
  events: CalendarEvent[],
  focusStats?: FocusStats,
  todayIso?: string
): {
  todayIso: string;
  todayDayName: Exclude<TaskItem['day'], 'الكل'>;
  plannedMinutes: number;
  capacityMinutes: number;
  loadPercent: number;
  isOverloaded: boolean;
  scheduledCount: number;
  unscheduledTodayCount: number;
  eveningCount: number;
} {
  const refIso = todayIso || getTodayIsoDate();
  const todayDayName = getArabicDayName(0, refIso);

  const activeTodayTasks = tasks.filter(
    (t) =>
      !t.completed &&
      (t.scope === 'اليوم' ||
        t.day === todayDayName ||
        t.dueDate === refIso ||
        Boolean(t.scheduledTime) ||
        Boolean(t.evening))
  );

  const taskMinutes = activeTodayTasks.reduce((sum, t) => sum + (t.durationMin || 30), 0);
  const pendingTodayEvents = events.filter((ev) => ev.date === refIso && !ev.completed);
  const eventMinutes = pendingTodayEvents.length * 45;
  const plannedMinutes = taskMinutes + eventMinutes;
  const capacityMinutes = Math.max(120, focusStats?.dailyCapacityMin || 480);
  const loadPercent = Math.min(200, Math.round((plannedMinutes / capacityMinutes) * 100));

  return {
    todayIso: refIso,
    todayDayName,
    plannedMinutes,
    capacityMinutes,
    loadPercent,
    isOverloaded: plannedMinutes > capacityMinutes,
    scheduledCount: activeTodayTasks.filter((t) => Boolean(t.scheduledTime)).length,
    unscheduledTodayCount: activeTodayTasks.filter((t) => !t.scheduledTime && !t.evening).length,
    eveningCount: activeTodayTasks.filter((t) => Boolean(t.evening)).length,
  };
}

export interface ParsedPastedBlock {
  type: BlockType;
  content: string;
  checked?: boolean;
}

/**
 * تحليل النص المنسوخ الطويل ومتعدد الأسطر إلى فقرات وكتل متكاملة تمتد عمودياً للأسفل
 * بدلاً من دمجها في سطر أفقي واحد.
 */
export function parsePastedNoteText(rawText: string): ParsedPastedBlock[] {
  if (!rawText || typeof rawText !== 'string') return [];
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!normalized.trim()) return [];

  // Split into paragraph groups separated by one or more blank lines
  const rawParagraphs = normalized.split(/\n[ \t]*\n+/);
  const result: ParsedPastedBlock[] = [];

  const classifySingleLinePrefix = (line: string): ParsedPastedBlock | null => {
    const trimmed = line.trimStart();
    if (/^###\s+/.test(trimmed)) {
      return { type: 'h3', content: trimmed.replace(/^###\s+/, '') };
    }
    if (/^##\s+/.test(trimmed)) {
      return { type: 'h2', content: trimmed.replace(/^##\s+/, '') };
    }
    if (/^#\s+/.test(trimmed)) {
      return { type: 'h1', content: trimmed.replace(/^#\s+/, '') };
    }
    const todoChecked = trimmed.match(/^(?:-\s*)?\[(x|X)\]\s+(.*)$/);
    if (todoChecked) {
      return { type: 'todo', content: todoChecked[2], checked: true };
    }
    const todoUnchecked = trimmed.match(/^(?:-\s*)?\[\s*\]\s+(.*)$/);
    if (todoUnchecked) {
      return { type: 'todo', content: todoUnchecked[1], checked: false };
    }
    if (/^(?:[-*•]\s+)/.test(trimmed)) {
      return { type: 'bullet', content: trimmed.replace(/^[-*•]\s+/, '') };
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      return { type: 'numbered', content: trimmed.replace(/^\d+\.\s+/, '') };
    }
    if (/^>\s+/.test(trimmed)) {
      return { type: 'quote', content: trimmed.replace(/^>\s+/, '') };
    }
    return null;
  };

  for (const rawPara of rawParagraphs) {
    const cleanedPara = rawPara.replace(/^\n+|\n+$/g, '');
    if (!cleanedPara.trim()) continue;

    // Check for fenced code block
    if (cleanedPara.trimStart().startsWith('```')) {
      const codeBody = cleanedPara
        .trimStart()
        .replace(/^```[^\n]*\n?/, '')
        .replace(/\n?```\s*$/, '');
      result.push({ type: 'code', content: codeBody });
      continue;
    }

    const lines = cleanedPara.split('\n');
    // If paragraph consists of list/heading/quote lines mixed in, emit cleanly line-by-line preserving order
    const hasStructuredLines = lines.some((l) => classifySingleLinePrefix(l) !== null);

    if (hasStructuredLines) {
      let plainBuffer: string[] = [];
      const flushPlain = () => {
        const joined = plainBuffer.join('\n').trim();
        if (joined) {
          result.push({ type: 'p', content: joined });
        }
        plainBuffer = [];
      };

      for (const line of lines) {
        const match = classifySingleLinePrefix(line);
        if (match) {
          flushPlain();
          result.push(match);
        } else {
          plainBuffer.push(line);
        }
      }
      flushPlain();
    } else {
      // Keep the entire multi-line paragraph intact as one cohesive wrapping paragraph block
      result.push({ type: 'p', content: cleanedPara.trimEnd() });
    }
  }

  return result;
}

export function normalizeFsPath(rawPath?: string): string {
  if (!rawPath || typeof rawPath !== 'string') return '';
  let trimmed = rawPath.trim().replace(/^["']+|["']+$/g, '');
  if (!trimmed) return '';
  const isUnc = trimmed.startsWith('\\\\') || trimmed.startsWith('//');
  trimmed = trimmed.replace(/\\+/g, '/');
  if (isUnc) {
    trimmed = '//' + trimmed.replace(/^\/+/, '').replace(/\/+/g, '/');
  } else {
    trimmed = trimmed.replace(/\/+/g, '/');
  }
  // Strip trailing slash unless root '/' or 'C:/'
  if (trimmed.length > 1 && trimmed.endsWith('/') && !/^[a-zA-Z]:\/$/.test(trimmed)) {
    trimmed = trimmed.replace(/\/+$/, '');
  }
  return trimmed;
}

export function toComparableFsPath(rawPath?: string): string {
  const norm = normalizeFsPath(rawPath);
  if (!norm) return '';
  if (/^[a-zA-Z]:\//.test(norm) || /^[a-zA-Z]:$/.test(norm) || norm.startsWith('//')) {
    return norm.toLowerCase();
  }
  return norm;
}

export function isPathInsideRoot(filePath?: string, rootFolder?: string): boolean {
  const compFile = toComparableFsPath(filePath);
  const compRoot = toComparableFsPath(rootFolder);
  if (!compFile || !compRoot) return false;
  if (compFile === compRoot) return true;
  const prefix = compRoot.endsWith('/') ? compRoot : `${compRoot}/`;
  return compFile.startsWith(prefix);
}

export function isPathInsideAnyRoot(filePath: string | undefined, roots: string[]): boolean {
  if (!filePath || !Array.isArray(roots) || roots.length === 0) return false;
  return roots.some((root) => isPathInsideRoot(filePath, root));
}

function getFileBasenameLower(rawPath?: string): string {
  const norm = normalizeFsPath(rawPath);
  if (!norm) return '';
  const parts = norm.split('/').filter(Boolean);
  return (parts[parts.length - 1] || '').toLowerCase();
}

export interface ReconcileStats {
  added: number;
  removed: number;
  moved: number;
  kept: number;
  total: number;
  changed: boolean;
}

export interface ReconcileCollectionOptions<T> {
  existingItems: T[];
  scannedItems: T[];
  watchedFolders: string[];
  removedFolders?: string[];
  doesFileExistOnDisk: (originalPath: string) => boolean;
  getPath: (item: T) => string | undefined;
  getSizeKey?: (item: T) => string;
  mergeExisting: (freshScanned: T, previousItem: T) => T;
  transferMovedMetadata: (freshScanned: T, movedFromItem: T) => T;
}

/**
 * مطابقة ومزامنة عناصر الألبوم أو الكتب أو المسلسلات مع الملفات الموجودة فعلياً على القرص:
 * - إزالة أي ملف لم يعد موجوداً أو نُقل من مساره القديم أو حُذف مجلده من قائمة المراقبة
 * - نقل التفضيلات والتقدم والصفحات للملفات المنقولة إلى مجلد فرعي جديد تلقائياً
 * - إضافة الملفات الجديدة الموجودة الآن فقط دون إبقاء أي مسارات مكسورة
 */
export function reconcileCollectionWithDisk<T>(
  options: ReconcileCollectionOptions<T>
): { items: T[]; stats: ReconcileStats } {
  const {
    existingItems,
    scannedItems,
    watchedFolders,
    removedFolders = [],
    doesFileExistOnDisk,
    getPath,
    getSizeKey,
    mergeExisting,
    transferMovedMetadata,
  } = options;

  const normWatched = watchedFolders.map((f) => normalizeFsPath(f)).filter(Boolean);
  const normRemoved = removedFolders.map((f) => normalizeFsPath(f)).filter(Boolean);

  const scannedByCompPath = new Map<string, T>();
  for (const item of scannedItems) {
    const comp = toComparableFsPath(getPath(item));
    if (comp && !scannedByCompPath.has(comp)) {
      scannedByCompPath.set(comp, item);
    }
  }

  const existingByCompPath = new Map<string, T>();
  const nonDiskOrManualSurvivors: T[] = [];
  const missingDonorsByNameSize = new Map<string, T>();
  const missingDonorsByNameOnly = new Map<string, T>();

  let removedCount = 0;

  for (const prev of existingItems) {
    if (!prev) continue;
    const rawPath = getPath(prev);
    const normPath = normalizeFsPath(rawPath);

    // Non-filesystem items (e.g., custom notes/books created inside app or browser-relative blobs)
    if (!normPath || !hasRealFilesystemPath(normPath)) {
      nonDiskOrManualSurvivors.push(prev);
      continue;
    }

    const compPath = toComparableFsPath(normPath);

    // Item is explicitly part of removed watched folder and not covered by any active watched folder
    const inRemovedFolder =
      isPathInsideAnyRoot(normPath, normRemoved) && !isPathInsideAnyRoot(normPath, normWatched);

    if (inRemovedFolder) {
      removedCount++;
      const bName = getFileBasenameLower(normPath);
      const sizeKey = getSizeKey ? getSizeKey(prev) : '';
      if (bName) {
        if (sizeKey) missingDonorsByNameSize.set(`${bName}::${sizeKey}`, prev);
        if (!missingDonorsByNameOnly.has(bName)) missingDonorsByNameOnly.set(bName, prev);
      }
      continue;
    }

    // If path matches one of the freshly scanned files, keep for merge in scanned pass
    if (scannedByCompPath.has(compPath)) {
      existingByCompPath.set(compPath, prev);
      continue;
    }

    // If inside an active watched folder yet absent from scannedItems, it was deleted/moved
    const inWatched = isPathInsideAnyRoot(normPath, normWatched);
    const stillExistsOnDisk = !inWatched && doesFileExistOnDisk(normPath);

    if (stillExistsOnDisk) {
      nonDiskOrManualSurvivors.push(prev);
    } else {
      removedCount++;
      const bName = getFileBasenameLower(normPath);
      const sizeKey = getSizeKey ? getSizeKey(prev) : '';
      if (bName) {
        if (sizeKey) missingDonorsByNameSize.set(`${bName}::${sizeKey}`, prev);
        if (!missingDonorsByNameOnly.has(bName)) missingDonorsByNameOnly.set(bName, prev);
      }
    }
  }

  let addedCount = 0;
  let movedCount = 0;
  let keptCount = 0;
  const usedDonors = new Set<T>();
  const finalScanned: T[] = [];

  for (const scanned of scannedItems) {
    const compPath = toComparableFsPath(getPath(scanned));
    const exactPrev = compPath ? existingByCompPath.get(compPath) : undefined;
    if (exactPrev) {
      finalScanned.push(mergeExisting(scanned, exactPrev));
      keptCount++;
      continue;
    }

    const bName = getFileBasenameLower(getPath(scanned));
    const sizeKey = getSizeKey ? getSizeKey(scanned) : '';
    let donor =
      (bName && sizeKey ? missingDonorsByNameSize.get(`${bName}::${sizeKey}`) : undefined) ||
      (bName ? missingDonorsByNameOnly.get(bName) : undefined);

    if (donor && !usedDonors.has(donor)) {
      usedDonors.add(donor);
      movedCount++;
      finalScanned.push(transferMovedMetadata(scanned, donor));
    } else {
      addedCount++;
      finalScanned.push(scanned);
    }
  }

  const dedupedManual: T[] = [];
  const seenComp = new Set<string>(
    finalScanned.map((it) => toComparableFsPath(getPath(it))).filter(Boolean)
  );

  for (const item of nonDiskOrManualSurvivors) {
    const comp = toComparableFsPath(getPath(item));
    if (comp) {
      if (seenComp.has(comp)) continue;
      seenComp.add(comp);
    }
    dedupedManual.push(item);
    keptCount++;
  }

  const nextItems = [...finalScanned, ...dedupedManual];
  const changed =
    removedCount > 0 ||
    addedCount > 0 ||
    movedCount > 0 ||
    nextItems.length !== existingItems.length ||
    JSON.stringify(nextItems) !== JSON.stringify(existingItems);

  return {
    items: nextItems,
    stats: {
      added: addedCount,
      removed: removedCount,
      moved: movedCount,
      kept: keptCount,
      total: nextItems.length,
      changed,
    },
  };
}

export function reconcileMediaItemsWithDisk(params: {
  existingItems: MediaItem[];
  scannedItems: MediaItem[];
  watchedFolders: string[];
  removedFolders?: string[];
  doesFileExistOnDisk: (originalPath: string) => boolean;
}): { items: MediaItem[]; stats: ReconcileStats } {
  return reconcileCollectionWithDisk<MediaItem>({
    existingItems: params.existingItems,
    scannedItems: params.scannedItems,
    watchedFolders: params.watchedFolders,
    removedFolders: params.removedFolders,
    doesFileExistOnDisk: params.doesFileExistOnDisk,
    getPath: (m) => m.originalPath || extractLocalPathFromMediaUrl(m.dataUrl, m.originalPath),
    getSizeKey: (m) => String(m.fileSize || ''),
    mergeExisting: (fresh, prev) => ({
      ...fresh,
      id: prev.id || fresh.id,
      favorite: Boolean(prev.favorite),
      virtualAlbums: Array.isArray(prev.virtualAlbums) ? prev.virtualAlbums : [],
      notes: prev.notes && !prev.notes.startsWith('مرتبط مباشرة من القرص') ? prev.notes : fresh.notes,
      tags: Array.from(new Set([...(fresh.tags || []), ...(prev.tags || [])])),
      width: fresh.width || prev.width,
      height: fresh.height || prev.height,
      aspectRatio: fresh.aspectRatio || prev.aspectRatio,
      thumbnailUrl: fresh.thumbnailUrl || prev.thumbnailUrl,
    }),
    transferMovedMetadata: (fresh, movedFrom) => ({
      ...fresh,
      favorite: Boolean(movedFrom.favorite),
      virtualAlbums: Array.isArray(movedFrom.virtualAlbums) ? movedFrom.virtualAlbums : [],
      notes:
        movedFrom.notes && !movedFrom.notes.startsWith('مرتبط مباشرة من القرص')
          ? movedFrom.notes
          : fresh.notes,
      width: fresh.width || movedFrom.width,
      height: fresh.height || movedFrom.height,
      aspectRatio: fresh.aspectRatio || movedFrom.aspectRatio,
    }),
  });
}

export function reconcileBooksWithDisk(params: {
  existingItems: BookItem[];
  scannedItems: BookItem[];
  watchedFolders: string[];
  removedFolders?: string[];
  doesFileExistOnDisk: (originalPath: string) => boolean;
}): { items: BookItem[]; stats: ReconcileStats } {
  return reconcileCollectionWithDisk<BookItem>({
    existingItems: params.existingItems,
    scannedItems: params.scannedItems,
    watchedFolders: params.watchedFolders,
    removedFolders: params.removedFolders,
    doesFileExistOnDisk: params.doesFileExistOnDisk,
    getPath: (b) => b.originalPath || extractLocalPathFromMediaUrl(b.fileObjectUrl, b.originalPath),
    getSizeKey: (b) => String(b.fileSize || ''),
    mergeExisting: (fresh, prev) => ({
      ...fresh,
      id: prev.id || fresh.id,
      progress: Number(prev.progress) || 0,
      totalPages: Math.max(Number(prev.totalPages) || 0, Number(fresh.totalPages) || 0),
      currentPage: Math.max(1, Number(prev.currentPage) || 1),
      status: prev.status || fresh.status,
      pageTheme: prev.pageTheme || fresh.pageTheme,
      pages: prev.pages,
      content: prev.content || fresh.content,
    }),
    transferMovedMetadata: (fresh, movedFrom) => ({
      ...fresh,
      progress: Number(movedFrom.progress) || 0,
      totalPages: Math.max(Number(movedFrom.totalPages) || 0, Number(fresh.totalPages) || 0),
      currentPage: Math.max(1, Number(movedFrom.currentPage) || 1),
      status: movedFrom.status || fresh.status,
      pageTheme: movedFrom.pageTheme || fresh.pageTheme,
      pages: movedFrom.pages,
    }),
  });
}

export function reconcileTvEpisodesWithDisk(params: {
  existingItems: TvEpisode[];
  scannedItems: TvEpisode[];
  watchedFolders: string[];
  removedFolders?: string[];
  doesFileExistOnDisk: (originalPath: string) => boolean;
}): { items: TvEpisode[]; stats: ReconcileStats } {
  return reconcileCollectionWithDisk<TvEpisode>({
    existingItems: params.existingItems,
    scannedItems: params.scannedItems,
    watchedFolders: params.watchedFolders,
    removedFolders: params.removedFolders,
    doesFileExistOnDisk: params.doesFileExistOnDisk,
    getPath: (ep) => ep.originalPath || extractLocalPathFromMediaUrl(ep.objectUrl, ep.originalPath),
    getSizeKey: (ep) => String(ep.fileSize || ''),
    mergeExisting: (fresh, prev) => ({
      ...fresh,
      id: prev.id || fresh.id,
      watched: Boolean(prev.watched),
      resumeTime: prev.resumeTime ?? fresh.resumeTime,
      durationSec: prev.durationSec ?? fresh.durationSec,
      subtitleUrl: prev.subtitleUrl || fresh.subtitleUrl,
    }),
    transferMovedMetadata: (fresh, movedFrom) => ({
      ...fresh,
      watched: Boolean(movedFrom.watched),
      resumeTime: movedFrom.resumeTime,
      durationSec: movedFrom.durationSec ?? fresh.durationSec,
      subtitleUrl: movedFrom.subtitleUrl,
    }),
  });
}

export function reconcileAudioTracksWithDisk(params: {
  existingItems: AudioTrackItem[];
  scannedItems: AudioTrackItem[];
  watchedFolders: string[];
  removedFolders?: string[];
  doesFileExistOnDisk: (originalPath: string) => boolean;
}): { items: AudioTrackItem[]; stats: ReconcileStats } {
  return reconcileCollectionWithDisk<AudioTrackItem>({
    existingItems: params.existingItems,
    scannedItems: params.scannedItems,
    watchedFolders: params.watchedFolders,
    removedFolders: params.removedFolders,
    doesFileExistOnDisk: params.doesFileExistOnDisk,
    getPath: (tr) => tr.originalPath || extractLocalPathFromMediaUrl(tr.objectUrl, tr.originalPath),
    getSizeKey: (tr) => String(tr.fileSize || ''),
    mergeExisting: (fresh, prev) => ({
      ...fresh,
      id: prev.id || fresh.id,
      favorite: Boolean(prev.favorite),
      playCount: Number(prev.playCount) || 0,
      resumeTime: prev.resumeTime ?? fresh.resumeTime,
      durationSec: prev.durationSec ?? fresh.durationSec,
      coverUrl: fresh.coverUrl || prev.coverUrl,
      customOrder: typeof prev.customOrder === 'number' ? prev.customOrder : fresh.customOrder,
      mediaKind: fresh.mediaKind || prev.mediaKind,
    }),
    transferMovedMetadata: (fresh, movedFrom) => ({
      ...fresh,
      favorite: Boolean(movedFrom.favorite),
      playCount: Number(movedFrom.playCount) || 0,
      resumeTime: movedFrom.resumeTime,
      durationSec: movedFrom.durationSec,
      coverUrl: fresh.coverUrl || movedFrom.coverUrl,
      customOrder: movedFrom.customOrder,
      mediaKind: fresh.mediaKind || movedFrom.mediaKind,
    }),
  });
}

// ============================================================================
// محرك التراجع والإعادة (Ctrl+Z / Ctrl+Y) + استيراد صفحات Notion ومزامنة الملاحظات
// ============================================================================

export interface NoteHistoryStack {
  past: NoteItem[];
  future: NoteItem[];
}

export function createNoteHistoryState(): NoteHistoryStack {
  return { past: [], future: [] };
}

export function cloneNoteSnapshot(note: NoteItem): NoteItem {
  return {
    ...note,
    tags: [...(note.tags || [])],
    linkedIds: [...(note.linkedIds || [])],
    properties: note.properties ? note.properties.map((p) => ({ ...p })) : undefined,
    blocks: (note.blocks || []).map((b) => ({
      ...b,
      tableData: b.tableData ? b.tableData.map((r) => [...r]) : undefined,
      databaseData: b.databaseData
        ? {
            ...b.databaseData,
            columns: b.databaseData.columns.map((c) => ({ ...c })),
            rows: b.databaseData.rows.map((r) => ({ ...r, cells: { ...r.cells } })),
          }
        : undefined,
    })),
  };
}

function noteComparableSignature(note: NoteItem): string {
  return JSON.stringify({
    title: note.title,
    icon: note.icon || '',
    parentId: note.parentId || '',
    tags: note.tags || [],
    properties: note.properties || [],
    coverGradient: note.coverGradient || '',
    fullWidth: isNoteFullWidthCanvas(note),
    smallText: Boolean(note.smallText),
    fontStyle: note.fontStyle || 'sans',
    locked: Boolean(note.locked),
    linkedIds: note.linkedIds || [],
    blocks: note.blocks || [],
  });
}

export function areNoteSnapshotsEqual(a: NoteItem, b: NoteItem): boolean {
  return noteComparableSignature(a) === noteComparableSignature(b);
}

export function pushNoteHistorySnapshot(
  stack: NoteHistoryStack | undefined,
  previousNote: NoteItem,
  nextNote: NoteItem,
  maxEntries = 60
): NoteHistoryStack {
  const safe = stack || createNoteHistoryState();
  if (areNoteSnapshotsEqual(previousNote, nextNote)) {
    return safe;
  }
  const snap = cloneNoteSnapshot(previousNote);
  const last = safe.past[safe.past.length - 1];
  if (last && areNoteSnapshotsEqual(last, snap)) {
    return safe.future.length > 0 ? { past: safe.past, future: [] } : safe;
  }
  const nextPast = [...safe.past, snap];
  if (nextPast.length > maxEntries) {
    nextPast.splice(0, nextPast.length - maxEntries);
  }
  return {
    past: nextPast,
    future: [],
  };
}

export function undoNoteHistory(
  stack: NoteHistoryStack | undefined,
  currentNote: NoteItem
): { stack: NoteHistoryStack; restoredNote: NoteItem | null } {
  const safe = stack || createNoteHistoryState();
  if (safe.past.length === 0) {
    return { stack: safe, restoredNote: null };
  }
  const target = cloneNoteSnapshot(safe.past[safe.past.length - 1]);
  target.updatedAt = new Date().toISOString();
  return {
    stack: {
      past: safe.past.slice(0, -1),
      future: [cloneNoteSnapshot(currentNote), ...safe.future].slice(0, 60),
    },
    restoredNote: target,
  };
}

export function redoNoteHistory(
  stack: NoteHistoryStack | undefined,
  currentNote: NoteItem
): { stack: NoteHistoryStack; restoredNote: NoteItem | null } {
  const safe = stack || createNoteHistoryState();
  if (safe.future.length === 0) {
    return { stack: safe, restoredNote: null };
  }
  const target = cloneNoteSnapshot(safe.future[0]);
  target.updatedAt = new Date().toISOString();
  return {
    stack: {
      past: [...safe.past, cloneNoteSnapshot(currentNote)].slice(-60),
      future: safe.future.slice(1),
    },
    restoredNote: target,
  };
}

/**
 * إزالة معرف نوشن العشوائي (32 حرفاً سداسي عشر) من أسماء الصفحات والروابط والملفات
 */
export function stripNotionIdSuffix(rawName: string): string {
  if (!rawName || typeof rawName !== 'string') return '';
  let clean = rawName
    .replace(/\.(md|markdown|html|htm|csv)$/i, '')
    .replace(/[_\s-]+[0-9a-f]{32}(?=$|[/\\])/gi, '')
    .replace(/\s+[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, '')
    .trim();
  if (!clean) clean = rawName.replace(/\.(md|markdown|html|htm|csv)$/i, '').trim();
  return clean;
}

export function extractNotionIdSuffix(rawName: string): string | undefined {
  const m = rawName.match(/(?:^|[\s_-])([0-9a-f]{32})(?:\.(?:md|html|csv))?$/i);
  return m ? m[1].toLowerCase() : undefined;
}

function cleanNotionRelativeLinks(text: string): string {
  if (!text) return '';
  // Convert Notion internal markdown page links [Page Title](Page%20Title%20<32hex>.md) -> [[Page Title]]
  return text.replace(
    /\[([^\]]+)\]\(([^)]+?\.md(?:#[^)]*)?)\)/gi,
    (_m, label, href) => {
      if (/^https?:\/\//i.test(href)) return `[${label}](${href})`;
      let decoded = href;
      try {
        decoded = decodeURIComponent(href.split('#')[0]);
      } catch {
        // ignore decode error
      }
      const cleanLabel = stripNotionIdSuffix(label.trim() || decoded.split('/').pop() || '');
      return cleanLabel ? `[[${cleanLabel}]]` : label;
    }
  );
}

/**
 * محلل CSV متوافق مع RFC-4180 لقواعد بيانات Notion المصدرة
 */
export function parseCsvRows(csvText: string): string[][] {
  const input = (csvText || '').replace(/^\uFEFF/, '');
  if (!input.trim()) return [];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.length > 0));
}

export function inferDatabaseColumnsFromRows(
  headers: string[],
  dataRows: string[][]
): NoteDatabaseColumn[] {
  return headers.map((header, idx) => {
    const colName = (header || `عمود ${idx + 1}`).trim();
    const samples = dataRows
      .map((r) => (r[idx] || '').trim())
      .filter(Boolean)
      .slice(0, 25);

    let type: NoteDatabaseColumnType = 'text';
    if (samples.length > 0) {
      if (samples.every((s) => /^(yes|no|true|false|نعم|لا|✓|✗)$/i.test(s))) {
        type = 'checkbox';
      } else if (samples.every((s) => /^https?:\/\//i.test(s))) {
        type = 'url';
      } else if (samples.every((s) => /^\d{4}-\d{2}-\d{2}/.test(s))) {
        type = 'date';
      } else if (samples.every((s) => /^-?\d+(?:\.\d+)?$/.test(s))) {
        type = 'number';
      } else if (/status|الحالة|state/i.test(colName)) {
        type = 'status';
      } else if (
        /tag|category|type|priority|تصنيف|وسم|أولوية|نوع/i.test(colName) ||
        (samples.length >= 3 && new Set(samples).size <= Math.max(2, Math.floor(samples.length / 2)))
      ) {
        type = 'select';
      }
    } else if (/status|الحالة/i.test(colName)) {
      type = 'status';
    } else if (/date|تاريخ/i.test(colName)) {
      type = 'date';
    }

    return {
      id: `col-${idx}-${colName.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '_') || idx}`,
      name: colName,
      type,
    };
  });
}

export function parseNotionCsvToNote(
  csvText: string,
  fileName = 'قاعدة بيانات نوشن.csv',
  parentId?: string
): NoteItem {
  const rows = parseCsvRows(csvText);
  const stamp = Date.now();
  const cleanTitle = stripNotionIdSuffix(fileName) || 'قاعدة بيانات نوشن';
  const extId = extractNotionIdSuffix(fileName);

  if (rows.length === 0) {
    return createNewNote(cleanTitle, ['قاعدة بيانات', 'Notion']);
  }

  const headers = rows[0];
  const bodyRows = rows.slice(1);
  const columns = inferDatabaseColumnsFromRows(headers, bodyRows);
  const dbRows: NoteDatabaseRow[] = bodyRows.map((rawRow, rIdx) => {
    const cells: Record<string, string> = {};
    columns.forEach((col, cIdx) => {
      let val = rawRow[cIdx] ?? '';
      if (col.type === 'checkbox') {
        val = /^(yes|true|نعم|✓|1)$/i.test(val.trim()) ? 'true' : 'false';
      }
      cells[col.id] = val;
    });
    return { id: `row-${stamp}-${rIdx}`, cells };
  });

  const databaseData: NoteDatabaseData = {
    title: cleanTitle,
    viewMode: columns.some((c) => c.type === 'status') ? 'board' : 'table',
    columns,
    rows: dbRows,
  };

  return {
    id: `note-notion-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    subtitle: `قاعدة بيانات (${dbRows.length} سجل · ${columns.length} حقل)`,
    icon: '🗃️',
    parentId,
    category: 'Notion',
    tags: ['Notion', 'قاعدة بيانات'],
    fullWidth: true,
    pinned: false,
    updatedAt: new Date().toISOString(),
    linkedIds: [],
    externalSource: 'notion',
    externalId: extId || cleanTitle,
    blocks: [
      {
        id: `b-${stamp}-db`,
        type: 'database',
        content: cleanTitle,
        databaseData,
      },
    ],
  };
}

function decodeHtmlEntitiesLite(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function stripTagsClean(html: string): string {
  return decodeHtmlEntitiesLite(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  ).trim();
}

/**
 * تحويل صفحة Markdown (صادرة من Notion أو Obsidian أو محلية) إلى NoteItem متكامل بكل المزايا
 */
export function parseNotionMarkdownToNote(
  markdown: string,
  options?: {
    fileName?: string;
    externalId?: string;
    parentId?: string;
    resolveImageSrc?: (src: string) => string;
  }
): NoteItem {
  const stamp = Date.now();
  const normalized = (markdown || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  let cursor = 0;

  let icon: string | undefined;
  let title = options?.fileName ? stripNotionIdSuffix(options.fileName) : '';
  const tags: string[] = [];
  const properties: NoteProperty[] = [];

  const addPropertyFromKv = (key: string, val: string) => {
    const k = key.trim();
    const v = val.trim();
    if (!k) return;
    if (/^icon$/i.test(k) && v) {
      icon = v;
      return;
    }
    if (/^tags?$/i.test(k)) {
      const parsedTags = v
        .replace(/^\[|\]$/g, '')
        .split(/[,،]/)
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean);
      for (const tg of parsedTags) {
        if (!tags.includes(tg)) tags.push(tg);
      }
      return;
    }
    const lowerK = k.toLowerCase();
    let propType: NotePropertyType = 'text';
    let checked: boolean | undefined;
    if (/^(yes|no|true|false)$/i.test(v)) {
      propType = 'checkbox';
      checked = /^(yes|true)$/i.test(v);
    } else if (/^https?:\/\//i.test(v)) {
      propType = 'url';
    } else if (/^\d{4}-\d{2}-\d{2}/.test(v) || /date|created|تاريخ/i.test(lowerK)) {
      propType = 'date';
    } else if (/status|category|priority|type|حالة|تصنيف|أولوية/i.test(lowerK)) {
      propType = 'select';
    }
    properties.push({
      id: `prop-${stamp}-${properties.length}`,
      name: k,
      type: propType,
      value: v,
      checked,
    });
  };

  // 1. Parse optional YAML frontmatter
  if (lines[0]?.trim() === '---') {
    let endIdx = -1;
    for (let i = 1; i < Math.min(lines.length, 40); i++) {
      if (lines[i].trim() === '---') {
        endIdx = i;
        break;
      }
    }
    if (endIdx !== -1) {
      for (let i = 1; i < endIdx; i++) {
        const kv = lines[i].match(/^([^:]+):\s*(.*)$/);
        if (kv) {
          if (/^title$/i.test(kv[1].trim()) && kv[2].trim()) {
            title = kv[2].trim().replace(/^["']|["']$/g, '');
          } else {
            addPropertyFromKv(kv[1], kv[2]);
          }
        }
      }
      cursor = endIdx + 1;
    }
  }

  // Skip leading blank lines
  while (cursor < lines.length && !lines[cursor].trim()) cursor++;

  // 2. If first content line is "# Title", adopt it as page title (classic Notion export format)
  if (cursor < lines.length && /^#\s+/.test(lines[cursor])) {
    const h1Title = lines[cursor].replace(/^#\s+/, '').trim();
    if (h1Title) {
      // Extract leading emoji as page icon if present
      const emojiMatch = h1Title.match(/^([\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]+)\s+(.*)$/u);
      if (emojiMatch) {
        if (!icon) icon = emojiMatch[1];
        title = emojiMatch[2].trim();
      } else if (!title || (options?.fileName && title.toLowerCase() === stripNotionIdSuffix(options.fileName).toLowerCase())) {
        title = h1Title;
      }
    }
    cursor++;
    while (cursor < lines.length && !lines[cursor].trim()) cursor++;
  }

  // 3. Parse Notion top-of-page "Key: Value" properties block right after the H1 title
  const notionPropScanLimit = Math.min(lines.length, cursor + 14);
  let propCursor = cursor;
  while (propCursor < notionPropScanLimit) {
    const line = lines[propCursor].trim();
    if (!line) {
      propCursor++;
      if (properties.length > 0 || tags.length > 0) break;
      continue;
    }
    const propMatch = line.match(/^([A-Za-z0-9\u0600-\u06FF _-]{2,28}):\s+(.+)$/);
    if (propMatch && !/^https?$/i.test(propMatch[1])) {
      addPropertyFromKv(propMatch[1], propMatch[2]);
      propCursor++;
      cursor = propCursor;
    } else {
      break;
    }
  }

  // 4. Parse Body into rich Notion blocks
  const blocks: NoteBlock[] = [];
  const makeId = (suffix: number) => `b-${stamp}-${suffix}-${Math.random().toString(36).slice(2, 5)}`;

  while (cursor < lines.length) {
    const rawLine = lines[cursor];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      cursor++;
      continue;
    }

    // Fenced Code Block
    if (trimmed.startsWith('```')) {
      const codeLang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      cursor++;
      while (cursor < lines.length && !lines[cursor].trim().startsWith('```')) {
        codeLines.push(lines[cursor]);
        cursor++;
      }
      if (cursor < lines.length) cursor++;
      blocks.push({
        id: makeId(blocks.length),
        type: 'code',
        content: codeLines.join('\n'),
        codeLang: codeLang || 'text',
      });
      continue;
    }

    // Equation Block $$ ... $$
    if (trimmed.startsWith('$$')) {
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        blocks.push({
          id: makeId(blocks.length),
          type: 'equation',
          content: trimmed.slice(2, -2).trim(),
        });
        cursor++;
        continue;
      }
      const eqLines: string[] = [];
      cursor++;
      while (cursor < lines.length && !lines[cursor].trim().endsWith('$$')) {
        eqLines.push(lines[cursor]);
        cursor++;
      }
      if (cursor < lines.length) cursor++;
      blocks.push({
        id: makeId(blocks.length),
        type: 'equation',
        content: eqLines.join('\n').trim(),
      });
      continue;
    }

    // HTML <details><summary>...</summary>...</details> -> Notion Toggle Block
    if (/^<details\b/i.test(trimmed)) {
      const detailLines: string[] = [rawLine];
      if (!/<\/details>/i.test(rawLine)) {
        cursor++;
        while (cursor < lines.length && !/<\/details>/i.test(lines[cursor])) {
          detailLines.push(lines[cursor]);
          cursor++;
        }
        if (cursor < lines.length) {
          detailLines.push(lines[cursor]);
        }
      }
      cursor++;
      const joined = detailLines.join('\n');
      const sumMatch = joined.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i);
      const summaryText = sumMatch ? stripTagsClean(sumMatch[1]) : 'قسم قابل للطي';
      const bodyRaw = joined
        .replace(/<details[^>]*>/i, '')
        .replace(/<\/details>/i, '')
        .replace(/<summary[^>]*>[\s\S]*?<\/summary>/i, '')
        .trim();
      blocks.push({
        id: makeId(blocks.length),
        type: 'toggle',
        content: cleanNotionRelativeLinks(summaryText),
        toggleBody: cleanNotionRelativeLinks(stripTagsClean(bodyRaw)),
        isOpen: true,
      });
      continue;
    }

    // HTML <aside>...</aside> -> Notion Callout Block
    if (/^<aside\b/i.test(trimmed)) {
      const asideLines: string[] = [rawLine];
      if (!/<\/aside>/i.test(rawLine)) {
        cursor++;
        while (cursor < lines.length && !/<\/aside>/i.test(lines[cursor])) {
          asideLines.push(lines[cursor]);
          cursor++;
        }
        if (cursor < lines.length) asideLines.push(lines[cursor]);
      }
      cursor++;
      const text = cleanNotionRelativeLinks(stripTagsClean(asideLines.join('\n')));
      const emojiMatch = text.match(/^([\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]+)\s*(.*)$/u);
      blocks.push({
        id: makeId(blocks.length),
        type: 'callout',
        calloutIcon: emojiMatch ? emojiMatch[1] : '💡',
        calloutColor: 'sky',
        content: emojiMatch ? emojiMatch[2] : text,
      });
      continue;
    }

    // Markdown Table
    if (
      trimmed.startsWith('|') &&
      cursor + 1 < lines.length &&
      /^\|?\s*[:\-| ]+\|?\s*$/.test(lines[cursor + 1].trim())
    ) {
      const parseTableRow = (rowStr: string) =>
        rowStr
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => cleanNotionRelativeLinks(c.trim()));

      const tableRows: string[][] = [parseTableRow(trimmed)];
      cursor += 2; // skip header + separator
      while (cursor < lines.length && lines[cursor].trim().startsWith('|')) {
        tableRows.push(parseTableRow(lines[cursor]));
        cursor++;
      }
      blocks.push({
        id: makeId(blocks.length),
        type: 'table',
        content: '',
        tableData: tableRows,
      });
      continue;
    }

    // Table of Contents token [TOC]
    if (/^\[TOC\]$/i.test(trimmed)) {
      blocks.push({ id: makeId(blocks.length), type: 'toc', content: '' });
      cursor++;
      continue;
    }

    // Horizontal Divider
    if (/^(?:---|\*\*\*|___)\s*$/.test(trimmed)) {
      blocks.push({ id: makeId(blocks.length), type: 'divider', content: '' });
      cursor++;
      continue;
    }

    // Headings
    if (/^###\s+/.test(trimmed)) {
      blocks.push({
        id: makeId(blocks.length),
        type: 'h3',
        content: cleanNotionRelativeLinks(trimmed.replace(/^###\s+/, '')),
      });
      cursor++;
      continue;
    }
    if (/^##\s+/.test(trimmed)) {
      blocks.push({
        id: makeId(blocks.length),
        type: 'h2',
        content: cleanNotionRelativeLinks(trimmed.replace(/^##\s+/, '')),
      });
      cursor++;
      continue;
    }
    if (/^#\s+/.test(trimmed)) {
      blocks.push({
        id: makeId(blocks.length),
        type: 'h1',
        content: cleanNotionRelativeLinks(trimmed.replace(/^#\s+/, '')),
      });
      cursor++;
      continue;
    }

    // Image ![alt](src)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const rawSrc = imgMatch[2].trim();
      const resolvedSrc = options?.resolveImageSrc ? options.resolveImageSrc(rawSrc) : rawSrc;
      blocks.push({
        id: makeId(blocks.length),
        type: 'image',
        content: resolvedSrc,
        imageUrl: resolvedSrc,
      });
      cursor++;
      continue;
    }

    // Standalone Bookmark Link [label](https://...) or [bookmark](https://...)
    const bmkMatch = trimmed.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (bmkMatch) {
      blocks.push({
        id: makeId(blocks.length),
        type: 'bookmark',
        content: bmkMatch[2],
        bookmarkUrl: bmkMatch[2],
        bookmarkTitle: bmkMatch[1] === 'bookmark' ? bmkMatch[2] : bmkMatch[1],
      });
      cursor++;
      continue;
    }

    // Indent level (2 spaces or 1 tab per level)
    const leadingSpaces = (rawLine.match(/^([ \t]*)/)?.[1] || '').replace(/\t/g, '  ').length;
    const indentLevel = Math.min(3, Math.floor(leadingSpaces / 2));

    // Todo Checkbox
    const todoMatch = trimmed.match(/^(?:[-*]\s*)?\[(x|X|\s)\]\s+(.*)$/);
    if (todoMatch) {
      blocks.push({
        id: makeId(blocks.length),
        type: 'todo',
        checked: todoMatch[1].toLowerCase() === 'x',
        content: cleanNotionRelativeLinks(todoMatch[2]),
        indentLevel: indentLevel > 0 ? indentLevel : undefined,
      });
      cursor++;
      continue;
    }

    // Bullet List
    if (/^[-*•]\s+/.test(trimmed)) {
      blocks.push({
        id: makeId(blocks.length),
        type: 'bullet',
        content: cleanNotionRelativeLinks(trimmed.replace(/^[-*•]\s+/, '')),
        indentLevel: indentLevel > 0 ? indentLevel : undefined,
      });
      cursor++;
      continue;
    }

    // Numbered List
    if (/^\d+[.)]\s+/.test(trimmed)) {
      blocks.push({
        id: makeId(blocks.length),
        type: 'numbered',
        content: cleanNotionRelativeLinks(trimmed.replace(/^\d+[.)]\s+/, '')),
        indentLevel: indentLevel > 0 ? indentLevel : undefined,
      });
      cursor++;
      continue;
    }

    // Blockquote or Notion Callout (> 💡 ...)
    if (/^>\s*/.test(trimmed)) {
      const qLines: string[] = [];
      while (cursor < lines.length && /^>\s*/.test(lines[cursor].trim())) {
        qLines.push(lines[cursor].trim().replace(/^>\s*/, ''));
        cursor++;
      }
      const qText = cleanNotionRelativeLinks(qLines.join('\n').trim());
      const emojiCallout = qText.match(/^([\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]+)\s+(.*)$/su);
      if (emojiCallout) {
        blocks.push({
          id: makeId(blocks.length),
          type: 'callout',
          calloutIcon: emojiCallout[1],
          calloutColor: 'sky',
          content: emojiCallout[2],
        });
      } else {
        blocks.push({
          id: makeId(blocks.length),
          type: 'quote',
          content: qText,
        });
      }
      continue;
    }

    // Cohesive multi-line paragraph until blank line or structural line
    const paraLines: string[] = [cleanNotionRelativeLinks(rawLine)];
    cursor++;
    while (cursor < lines.length) {
      const nextRaw = lines[cursor];
      const nextTrim = nextRaw.trim();
      if (
        !nextTrim ||
        /^(?:#{1,3}\s+|[-*•]\s+|\d+[.)]\s+|>\s*|```|\$\$|---|<details\b|<aside\b|\||!\[)/.test(nextTrim)
      ) {
        break;
      }
      paraLines.push(cleanNotionRelativeLinks(nextRaw));
      cursor++;
    }
    blocks.push({
      id: makeId(blocks.length),
      type: 'p',
      content: paraLines.join('\n').trimEnd(),
    });
  }

  if (blocks.length === 0) {
    blocks.push({ id: makeId(0), type: 'p', content: '' });
  }

  const extId =
    options?.externalId ||
    (options?.fileName ? extractNotionIdSuffix(options.fileName) : undefined) ||
    title;

  return {
    id: `note-notion-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
    title: title || 'صفحة مستوردة',
    subtitle: blocks.find((b) => b.content.trim())?.content.slice(0, 80) || '',
    icon,
    parentId: options?.parentId,
    category: 'Notion',
    tags: tags.length > 0 ? tags : ['Notion'],
    properties: properties.length > 0 ? properties : undefined,
    pinned: false,
    updatedAt: new Date().toISOString(),
    linkedIds: [],
    externalSource: 'notion',
    externalId: extId,
    blocks,
  };
}

/**
 * تحويل HTML (صفحة نوشن مصدرة بصيغة HTML أو محتوى منسوخ مباشرة من الحافظة في Notion) إلى NoteItem
 */
export function parseNotionHtmlToNote(
  html: string,
  options?: { fileName?: string; externalId?: string; parentId?: string }
): NoteItem {
  const stamp = Date.now();
  const rawHtml = html || '';
  const blocks: NoteBlock[] = [];
  const makeId = (idx: number) => `b-${stamp}-${idx}-${Math.random().toString(36).slice(2, 5)}`;

  let title = options?.fileName ? stripNotionIdSuffix(options.fileName) : '';
  const titleMatch =
    rawHtml.match(/<h1[^>]*class="[^"]*page-title[^"]*"[^>]*>([\s\S]*?)<\/h1>/i) ||
    rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) {
    const t = stripTagsClean(titleMatch[1]);
    if (t) title = t;
  }

  // Extract Notion icon if present
  let icon: string | undefined;
  const iconMatch = rawHtml.match(/<span[^>]*class="[^"]*icon[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
  if (iconMatch) {
    const ic = stripTagsClean(iconMatch[1]);
    if (ic && ic.length <= 4) icon = ic;
  }

  // Extract Notion properties table if present
  const properties: NoteProperty[] = [];
  const propRowsRegex = /<tr[^>]*class="[^"]*property-row[^"]*"[^>]*>[\s\S]*?<th[^>]*>([\s\S]*?)<\/th>[\s\S]*?<td[^>]*>([\s\S]*?)<\/td>[\s\S]*?<\/tr>/gi;
  let propMatch: RegExpExecArray | null;
  while ((propMatch = propRowsRegex.exec(rawHtml)) !== null) {
    const pName = stripTagsClean(propMatch[1]);
    const pVal = stripTagsClean(propMatch[2]);
    if (pName) {
      properties.push({
        id: `prop-${stamp}-${properties.length}`,
        name: pName,
        type: /^https?:\/\//i.test(pVal) ? 'url' : 'text',
        value: pVal,
      });
    }
  }

  // Strip <head>, <header>, <style>, <script> before walking body tokens
  let body = rawHtml
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<table[^>]*class="[^"]*properties[^"]*"[^>]*>[\s\S]*?<\/table>/gi, '');

  const bodyMatch = body.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) body = bodyMatch[1];

  // Tokenize top-level Notion semantic elements in document order
  const tokenRegex =
    /<(h[1-3]|p|blockquote|pre|aside|details|ul|ol|table|hr|figure)\b[^>]*>([\s\S]*?)<\/\1>|<hr\b[^>]*\/?>|<img\b[^>]*src=["']([^"']+)["'][^>]*\/?>/gi;

  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(body)) !== null) {
    const full = m[0];
    if (/^<hr\b/i.test(full)) {
      blocks.push({ id: makeId(blocks.length), type: 'divider', content: '' });
      continue;
    }
    if (/^<img\b/i.test(full) && m[3]) {
      blocks.push({
        id: makeId(blocks.length),
        type: 'image',
        content: decodeHtmlEntitiesLite(m[3]),
        imageUrl: decodeHtmlEntitiesLite(m[3]),
      });
      continue;
    }

    const tag = (m[1] || '').toLowerCase();
    const inner = m[2] || '';

    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const txt = stripTagsClean(inner);
      if (txt) {
        if (tag === 'h1' && full.includes('page-title')) {
          if (!title) title = txt;
        } else {
          blocks.push({ id: makeId(blocks.length), type: tag, content: txt });
        }
      }
    } else if (tag === 'pre') {
      const langM = inner.match(/class="[^"]*language-([a-z0-9_-]+)/i);
      blocks.push({
        id: makeId(blocks.length),
        type: 'code',
        codeLang: langM ? langM[1] : 'text',
        content: decodeHtmlEntitiesLite(inner.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).trim(),
      });
    } else if (tag === 'aside') {
      const txt = stripTagsClean(inner);
      const em = txt.match(/^([\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]+)\s*(.*)$/su);
      blocks.push({
        id: makeId(blocks.length),
        type: 'callout',
        calloutIcon: em ? em[1] : '💡',
        calloutColor: 'sky',
        content: em ? em[2] : txt,
      });
    } else if (tag === 'details') {
      const sumM = inner.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i);
      const summary = sumM ? stripTagsClean(sumM[1]) : 'قسم قابل للطي';
      const rest = stripTagsClean(inner.replace(/<summary[^>]*>[\s\S]*?<\/summary>/i, ''));
      blocks.push({
        id: makeId(blocks.length),
        type: 'toggle',
        content: summary,
        toggleBody: rest,
        isOpen: true,
      });
    } else if (tag === 'blockquote') {
      const txt = stripTagsClean(inner);
      if (txt) blocks.push({ id: makeId(blocks.length), type: 'quote', content: txt });
    } else if (tag === 'ul' || tag === 'ol') {
      const isTodoList = /to-do-list|checkbox/i.test(full);
      const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let liM: RegExpExecArray | null;
      while ((liM = liRegex.exec(inner)) !== null) {
        const liHtml = liM[1];
        const hasCheckbox = /type=["']checkbox["']|checkbox-on|checkbox-off/i.test(liHtml);
        if (isTodoList || hasCheckbox) {
          const checked = /checked|checkbox-on/i.test(liHtml);
          const txt = stripTagsClean(liHtml);
          if (txt) {
            blocks.push({ id: makeId(blocks.length), type: 'todo', checked, content: txt });
          }
        } else {
          const txt = stripTagsClean(liHtml);
          if (txt) {
            blocks.push({
              id: makeId(blocks.length),
              type: tag === 'ol' ? 'numbered' : 'bullet',
              content: txt,
            });
          }
        }
      }
    } else if (tag === 'table') {
      const tableData: string[][] = [];
      const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
      let trM: RegExpExecArray | null;
      while ((trM = trRegex.exec(inner)) !== null) {
        const rowCells: string[] = [];
        const cellRegex = /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi;
        let cM: RegExpExecArray | null;
        while ((cM = cellRegex.exec(trM[1])) !== null) {
          rowCells.push(stripTagsClean(cM[1]));
        }
        if (rowCells.length > 0) tableData.push(rowCells);
      }
      if (tableData.length > 0) {
        blocks.push({ id: makeId(blocks.length), type: 'table', content: '', tableData });
      }
    } else if (tag === 'figure') {
      const imgM = inner.match(/<img\b[^>]*src=["']([^"']+)["']/i);
      const bmkM = inner.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
      if (imgM) {
        blocks.push({
          id: makeId(blocks.length),
          type: 'image',
          content: decodeHtmlEntitiesLite(imgM[1]),
          imageUrl: decodeHtmlEntitiesLite(imgM[1]),
        });
      } else if (bmkM) {
        blocks.push({
          id: makeId(blocks.length),
          type: 'bookmark',
          content: decodeHtmlEntitiesLite(bmkM[1]),
          bookmarkUrl: decodeHtmlEntitiesLite(bmkM[1]),
          bookmarkTitle: stripTagsClean(bmkM[2]) || decodeHtmlEntitiesLite(bmkM[1]),
        });
      } else {
        const txt = stripTagsClean(inner);
        if (txt) blocks.push({ id: makeId(blocks.length), type: 'p', content: txt });
      }
    } else if (tag === 'p') {
      const txt = stripTagsClean(inner);
      if (txt) blocks.push({ id: makeId(blocks.length), type: 'p', content: txt });
    }
  }

  if (blocks.length === 0) {
    const fallback = parseNotionMarkdownToNote(stripTagsClean(body), options);
    return fallback;
  }

  return {
    id: `note-notion-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
    title: title || 'صفحة نوشن',
    subtitle: blocks.find((b) => b.content.trim())?.content.slice(0, 80) || '',
    icon,
    parentId: options?.parentId,
    category: 'Notion',
    tags: ['Notion'],
    properties: properties.length > 0 ? properties : undefined,
    pinned: false,
    updatedAt: new Date().toISOString(),
    linkedIds: [],
    externalSource: 'notion',
    externalId: options?.externalId || title,
    blocks,
  };
}

/**
 * تحويل محتوى اللصق من Notion (يدعم HTML و Markdown والنصوص متعددة الفقرات) إلى كتل NoteBlock جاهزة للإدراج
 */
export function parseNotionPastePayload(
  plainText: string,
  htmlText?: string
): ParsedPastedBlock[] {
  if (htmlText && /notion|class="[^"]*(?:callout|to-do|toggle)|<details|<aside|<table|<h[1-3]>/i.test(htmlText)) {
    const parsedHtmlNote = parseNotionHtmlToNote(htmlText);
    const out: ParsedPastedBlock[] = parsedHtmlNote.blocks
      .filter((b) => b.type === 'divider' || b.content.trim().length > 0 || (b.tableData && b.tableData.length > 0))
      .map((b) => ({
        type: b.type,
        content: b.content,
        checked: b.checked,
      }));
    if (out.length > 0) return out;
  }
  // If plainText contains Notion-specific Markdown constructs (code/callout/toggle/table), use full Notion parser
  if (
    plainText &&
    (/(?:^|\n)```/.test(plainText) ||
      /(?:^|\n)<(?:details|aside)/i.test(plainText) ||
      /(?:^|\n)\|[^\n]+\|\s*\n\|?\s*[:\-| ]+/.test(plainText))
  ) {
    const parsedMd = parseNotionMarkdownToNote(plainText);
    return parsedMd.blocks.map((b) => ({
      type: b.type,
      content: b.content,
      checked: b.checked,
    }));
  }
  return parsePastedNoteText(plainText);
}

/**
 * بناء هرمية صفحات نوشن كاملة من مجموعة ملفات مصدرة (.md / .csv / .html / صور مرفقة)
 * يربط كل صفحة فرعية بالصفحة الأب تلقائياً حسب بنية مجلدات Notion Export
 */
export function buildNotionPagesFromVirtualFiles(
  files: { relativePath: string; content: string; imageDataUrl?: string }[]
): NoteItem[] {
  const normalizedInputs = files
    .map((f) => ({
      ...f,
      normRel: normalizeFsPath(f.relativePath).replace(/^\/+/, ''),
    }))
    .filter((f) => Boolean(f.normRel));

  // If every imported file shares a single root wrapper directory (e.g., browser webkitdirectory or Notion Export-<uuid>/),
  // unwrap that root folder so top-level pages inside it become top-level notes rather than an extra synthetic folder note.
  if (normalizedInputs.length > 0) {
    const firstParts = normalizedInputs[0].normRel.split('/').filter(Boolean);
    if (firstParts.length >= 2) {
      const candidateRoot = firstParts[0].toLowerCase();
      const allShareRoot = normalizedInputs.every((f) => {
        const parts = f.normRel.split('/').filter(Boolean);
        return parts.length >= 2 && parts[0].toLowerCase() === candidateRoot;
      });
      if (allShareRoot) {
        const stripLen = firstParts[0].length + 1;
        for (const item of normalizedInputs) {
          item.normRel = item.normRel.slice(stripLen);
        }
      }
    }
  }

  const imageLookup = new Map<string, string>();
  const docFiles: { normRel: string; ext: string; content: string }[] = [];

  for (const f of normalizedInputs) {
    const normRel = f.normRel;
    const ext = getLowerExtension(normRel);
    if (f.imageDataUrl) {
      imageLookup.set(normRel.toLowerCase(), f.imageDataUrl);
      const base = (normRel.split('/').pop() || '').toLowerCase();
      if (base) imageLookup.set(base, f.imageDataUrl);
    } else if (ext === '.md' || ext === '.markdown' || ext === '.csv' || ext === '.html' || ext === '.htm') {
      docFiles.push({ normRel, ext, content: f.content });
    }
  }

  // Sort shallower paths first so parents are always created before children
  docFiles.sort((a, b) => a.normRel.split('/').length - b.normRel.split('/').length);

  const createdNotes: NoteItem[] = [];
  const folderKeyToNoteId = new Map<string, string>();

  for (const doc of docFiles) {
    const parts = doc.normRel.split('/').filter(Boolean);
    const fileName = parts[parts.length - 1] || doc.normRel;
    const parentParts = parts.slice(0, -1);

    let parentId: string | undefined;
    if (parentParts.length > 0) {
      const parentKey = parentParts.join('/').toLowerCase();
      const parentCleanKey = parentParts.map(stripNotionIdSuffix).join('/').toLowerCase();
      parentId = folderKeyToNoteId.get(parentKey) || folderKeyToNoteId.get(parentCleanKey);
      // If folder had no matching .md file, create a clean container parent page so hierarchy isn't lost
      if (!parentId && parentParts.length > 0) {
        const folderTitle = stripNotionIdSuffix(parentParts[parentParts.length - 1]);
        if (folderTitle) {
          const grandParentKey = parentParts.slice(0, -1).map(stripNotionIdSuffix).join('/').toLowerCase();
          const grandParentId = grandParentKey ? folderKeyToNoteId.get(grandParentKey) : undefined;
          const folderNote = createNewNote(folderTitle, ['Notion']);
          folderNote.icon = '📁';
          folderNote.parentId = grandParentId;
          folderNote.externalSource = 'notion';
          folderNote.externalId = extractNotionIdSuffix(parentParts[parentParts.length - 1]) || parentKey;
          createdNotes.push(folderNote);
          folderKeyToNoteId.set(parentKey, folderNote.id);
          folderKeyToNoteId.set(parentCleanKey, folderNote.id);
          parentId = folderNote.id;
        }
      }
    }

    const resolveImageSrc = (rawSrc: string): string => {
      if (/^(https?:|data:|\/api\/)/i.test(rawSrc)) return rawSrc;
      let decoded = rawSrc;
      try {
        decoded = decodeURIComponent(rawSrc);
      } catch {}
      const joined = normalizeFsPath([...parentParts, decoded].join('/')).toLowerCase();
      const base = (decoded.split('/').pop() || '').toLowerCase();
      return imageLookup.get(joined) || imageLookup.get(base) || rawSrc;
    };

    let note: NoteItem;
    if (doc.ext === '.csv') {
      note = parseNotionCsvToNote(doc.content, fileName, parentId);
    } else if (doc.ext === '.html' || doc.ext === '.htm') {
      note = parseNotionHtmlToNote(doc.content, {
        fileName,
        externalId: extractNotionIdSuffix(fileName) || doc.normRel,
        parentId,
      });
    } else {
      note = parseNotionMarkdownToNote(doc.content, {
        fileName,
        externalId: extractNotionIdSuffix(fileName) || doc.normRel,
        parentId,
        resolveImageSrc,
      });
    }

    createdNotes.push(note);

    // Register this note as the parent for any subfolder sharing its name (Notion's exact export convention)
    const dirMatchKey = [...parentParts, fileName.replace(/\.(md|markdown|html|htm|csv)$/i, '')]
      .join('/')
      .toLowerCase();
    const dirCleanKey = [...parentParts.map(stripNotionIdSuffix), stripNotionIdSuffix(fileName)]
      .join('/')
      .toLowerCase();
    folderKeyToNoteId.set(dirMatchKey, note.id);
    folderKeyToNoteId.set(dirCleanKey, note.id);
  }

  return createdNotes;
}

/**
 * دمج الملاحظات ثنائي الاتجاه للمزامنة (يحفظ الأحدث زمنياً ولا يحذف أي ملاحظة محلية)
 */
export function mergeNotesForSync(
  localNotes: NoteItem[],
  incomingNotes: NoteItem[]
): {
  mergedNotes: NoteItem[];
  added: number;
  updated: number;
  unchanged: number;
} {
  const result = localNotes.map((n) => cloneNoteSnapshot(n));
  const idIndex = new Map<string, number>();
  const extIndex = new Map<string, number>();
  const titleIndex = new Map<string, number>();

  result.forEach((n, idx) => {
    idIndex.set(n.id, idx);
    if (n.externalId) extIndex.set(n.externalId.toLowerCase(), idx);
    const tKey = `${(n.parentId || '').trim()}::${n.title.trim().toLowerCase()}`;
    if (n.title.trim()) titleIndex.set(tKey, idx);
  });

  let added = 0;
  let updated = 0;
  let unchanged = 0;

  for (const rawInc of incomingNotes) {
    const inc = normalizeNoteItem(rawInc as unknown as Record<string, unknown>);
    const tKey = `${(inc.parentId || '').trim()}::${inc.title.trim().toLowerCase()}`;
    const existingIdx =
      idIndex.get(inc.id) ??
      (inc.externalId ? extIndex.get(inc.externalId.toLowerCase()) : undefined) ??
      (inc.title.trim() ? titleIndex.get(tKey) : undefined);

    if (existingIdx === undefined) {
      const nextIdx = result.length;
      result.push(inc);
      idIndex.set(inc.id, nextIdx);
      if (inc.externalId) extIndex.set(inc.externalId.toLowerCase(), nextIdx);
      if (inc.title.trim()) titleIndex.set(tKey, nextIdx);
      added++;
      continue;
    }

    const existing = result[existingIdx];
    if (areNoteSnapshotsEqual(existing, inc)) {
      unchanged++;
      continue;
    }

    const existingTime = new Date(existing.updatedAt || 0).getTime() || 0;
    const incomingTime = new Date(inc.updatedAt || 0).getTime() || 0;
    if (incomingTime >= existingTime) {
      result[existingIdx] = {
        ...inc,
        id: existing.id,
        pinned: existing.pinned || inc.pinned,
      };
      updated++;
    } else {
      unchanged++;
    }
  }

  return {
    mergedNotes: result,
    added,
    updated,
    unchanged,
  };
}

/**
 * التحقق من سلامة الروابط الخارجية المخصصة للإطارات أو الاختصارات بحيث تسمح فقط بـ http/https.
 */
export function sanitizeExternalHttpUrl(
  rawUrl: string | undefined | null,
  fallback = 'https://ar.wikipedia.org'
): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return fallback;
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return fallback;
}

const EPISODE_NAME_COLLATOR = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

function extractSortableEpisodeLabel(
  ep: Pick<TvEpisode, 'title' | 'fileName' | 'originalPath'>,
  preferFileName = false
): string {
  const primary = preferFileName
    ? ep.fileName || ep.title || ep.originalPath || ''
    : ep.title || ep.fileName || ep.originalPath || '';
  return String(primary).replace(/\.[^/.]+$/, '').trim();
}

/**
 * ترتيب الحلقات طبيعياً حسب الاسم والأرقام من 1 إلى آخر حلقة (1، 2، ...، 10، ...، 25).
 */
export function compareEpisodesByName(
  a: Pick<TvEpisode, 'title' | 'fileName' | 'originalPath'>,
  b: Pick<TvEpisode, 'title' | 'fileName' | 'originalPath'>,
  asc = true
): number {
  const dir = asc ? 1 : -1;
  const labelA = extractSortableEpisodeLabel(a, false);
  const labelB = extractSortableEpisodeLabel(b, false);
  const cmp = EPISODE_NAME_COLLATOR.compare(labelA, labelB);
  if (cmp !== 0) return cmp * dir;
  const fileA = extractSortableEpisodeLabel(a, true);
  const fileB = extractSortableEpisodeLabel(b, true);
  return EPISODE_NAME_COLLATOR.compare(fileA, fileB) * dir;
}

/**
 * تحديد الحلقة السابقة أو التالية ضمن نفس المسلسل فقط ومرتبة طبيعياً حسب الاسم والأرقام.
 */
export function resolveAdjacentEpisode(
  episodes: TvEpisode[],
  current: { episodeId?: string; url?: string; originalPath?: string; title?: string } | null | undefined,
  offset: number
): TvEpisode | null {
  if (!current || !Array.isArray(episodes) || episodes.length === 0) return null;
  const normCurrentPath = current.originalPath ? toComparableFsPath(current.originalPath) : '';

  const matched = episodes.find((ep) => {
    if (current.episodeId && ep.id === current.episodeId) {
      return true;
    }
    if (normCurrentPath && ep.originalPath && toComparableFsPath(ep.originalPath) === normCurrentPath) {
      return true;
    }
    if (current.url && ep.objectUrl && ep.objectUrl === current.url) {
      return true;
    }
    if (current.title && (ep.title === current.title || ep.fileName === current.title)) {
      return true;
    }
    return false;
  });

  if (!matched) return null;

  const sameShowEpisodes = episodes
    .filter((ep) => (ep.showName || '').trim().toLowerCase() === (matched.showName || '').trim().toLowerCase())
    .sort((a, b) => {
      const fileA = extractSortableEpisodeLabel(a, true);
      const fileB = extractSortableEpisodeLabel(b, true);
      const fileCmp = EPISODE_NAME_COLLATOR.compare(fileA, fileB);
      if (fileCmp !== 0) return fileCmp;
      return compareEpisodesByName(a, b, true);
    });

  const idx = sameShowEpisodes.findIndex((ep) => ep.id === matched.id);
  if (idx < 0) return null;
  return sameShowEpisodes[idx + offset] || null;
}

/* ============================================================================
 * SPATIAL MOSAIC, ADAPTIVE FROSTED-GREY GLASS & MANGA STUDIO PURE HELPERS
 * ============================================================================ */

export function reorderWindowsByDrag(
  windows: WindowConfigItem[],
  sourceId: string,
  targetId: string
): WindowConfigItem[] {
  if (!Array.isArray(windows) || !sourceId || !targetId || sourceId === targetId) {
    return windows;
  }
  const sorted = [...windows].sort((a, b) => a.order - b.order);
  const srcIdx = sorted.findIndex((w) => w.id === sourceId);
  const dstIdx = sorted.findIndex((w) => w.id === targetId);
  if (srcIdx === -1 || dstIdx === -1) return sorted;

  const [moved] = sorted.splice(srcIdx, 1);
  sorted.splice(dstIdx, 0, moved);
  return sorted.map((w, idx) => ({ ...w, order: idx + 1 }));
}

export const MOSAIC_SIZE_PRESETS: ReadonlyArray<{
  mosaicCols: 3 | 4 | 5 | 6 | 8 | 12;
  rowSpan: 1 | 2;
  label: string;
}> = [
  { mosaicCols: 3, rowSpan: 1, label: 'مضغوط' },
  { mosaicCols: 4, rowSpan: 1, label: 'متوسط' },
  { mosaicCols: 5, rowSpan: 1, label: 'متوازن' },
  { mosaicCols: 6, rowSpan: 1, label: 'نصف الشاشة' },
  { mosaicCols: 8, rowSpan: 1, label: 'عريض' },
  { mosaicCols: 4, rowSpan: 2, label: 'طويل' },
  { mosaicCols: 12, rowSpan: 1, label: 'شريط كامل' },
];

export function cycleWindowMosaicSize(win: WindowConfigItem): WindowConfigItem {
  const curCols = win.mosaicCols ?? (win.colSpan === 2 ? 8 : win.colSpan === 3 ? 12 : 4);
  const curRows = win.rowSpan ?? (win.heightPreset === 'tall' ? 2 : 1);
  const currentIdx = MOSAIC_SIZE_PRESETS.findIndex(
    (p) => p.mosaicCols === curCols && p.rowSpan === curRows
  );
  const next = MOSAIC_SIZE_PRESETS[(currentIdx + 1) % MOSAIC_SIZE_PRESETS.length];
  return {
    ...win,
    mosaicCols: next.mosaicCols,
    rowSpan: next.rowSpan,
    colSpan: next.mosaicCols >= 10 ? 3 : next.mosaicCols >= 6 ? 2 : 1,
    heightPreset: next.rowSpan === 2 ? 'tall' : next.mosaicCols <= 3 ? 'compact' : 'normal',
  };
}

const INTERACTIVE_DBLCLICK_TAGS = new Set([
  'INPUT',
  'TEXTAREA',
  'BUTTON',
  'SELECT',
  'OPTION',
  'A',
  'LABEL',
  'VIDEO',
  'AUDIO',
]);

export function shouldTriggerWidgetDoubleClick(
  tagName: string | undefined | null,
  hasInteractiveAncestor = false
): boolean {
  if (hasInteractiveAncestor) return false;
  const upper = String(tagName || '').trim().toUpperCase();
  if (!upper) return true;
  return !INTERACTIVE_DBLCLICK_TAGS.has(upper);
}

export function selectContinueWatchingEpisode(
  episodes: TvEpisode[],
  lastEpisodeId?: string
): TvEpisode | null {
  if (!Array.isArray(episodes) || episodes.length === 0) return null;
  if (lastEpisodeId) {
    const exact = episodes.find((ep) => ep.id === lastEpisodeId);
    if (exact) return exact;
  }
  const inProgress = episodes.find((ep) => !ep.watched && (ep.resumeTime || 0) > 10);
  if (inProgress) return inProgress;

  const sorted = [...episodes].sort((a, b) => {
    const showCmp = EPISODE_NAME_COLLATOR.compare(a.showName || '', b.showName || '');
    if (showCmp !== 0) return showCmp;
    return compareEpisodesByName(a, b, true);
  });
  const firstUnwatched = sorted.find((ep) => !ep.watched);
  return firstUnwatched || episodes[0] || null;
}

export function selectContinueReadingBook(
  books: BookItem[],
  lastBookId?: string
): BookItem | null {
  if (!Array.isArray(books) || books.length === 0) return null;
  if (lastBookId) {
    const exact = books.find((b) => b.id === lastBookId);
    if (exact) return exact;
  }
  const activeReading = books.find(
    (b) => b.status === 'Reading' && (b.progress > 0 || b.currentPage > 1)
  );
  if (activeReading) return activeReading;
  const anyReading = books.find((b) => b.status === 'Reading');
  if (anyReading) return anyReading;
  return books[0] || null;
}

export interface AdaptiveGlassTokens {
  glassBg: string;
  glassHoverBg: string;
  glassBorder: string;
  glassHighlight: string;
  innerBg: string;
  tintedRgb: [number, number, number];
}

/**
 * مزج لون الخلفية المستخرج (بنسبة هادئة 16%) مع رمادي زجاجي محايد
 * لضمان تكيف الزجاج مع خلفية الشاشة والحفاظ على تباين WCAG AA ممتاز للنصوص الفاتحة
 */
export function computeAdaptiveGlassTokens(
  rgb: [number, number, number] | null | undefined,
  opacity = 0.48
): AdaptiveGlassTokens {
  const safeAlpha = Math.max(0.36, Math.min(0.84, Number(opacity) || 0.48));
  const hoverAlpha = Math.min(0.9, safeAlpha + 0.1);
  const innerAlpha = Math.max(0.24, safeAlpha - 0.14);

  const baseR = 52;
  const baseG = 55;
  const baseB = 62;

  let r = baseR;
  let g = baseG;
  let b = baseB;

  if (Array.isArray(rgb) && rgb.length === 3 && rgb.every((v) => Number.isFinite(v))) {
    const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
    // Blend 18% of wallpaper ambient color with 82% neutral frosted grey, then cap brightness for AA white text contrast
    r = clamp(baseR * 0.82 + clamp(rgb[0]) * 0.18);
    g = clamp(baseG * 0.82 + clamp(rgb[1]) * 0.18);
    b = clamp(baseB * 0.82 + clamp(rgb[2]) * 0.18);

    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum > 76) {
      const scale = 76 / lum;
      r = clamp(r * scale);
      g = clamp(g * scale);
      b = clamp(b * scale);
    }
  }

  const hiR = Math.min(255, r + 165);
  const hiG = Math.min(255, g + 165);
  const hiB = Math.min(255, b + 165);

  return {
    glassBg: `rgba(${r}, ${g}, ${b}, ${safeAlpha.toFixed(2)})`,
    glassHoverBg: `rgba(${Math.min(255, r + 10)}, ${Math.min(255, g + 10)}, ${Math.min(255, b + 10)}, ${hoverAlpha.toFixed(2)})`,
    glassBorder: `rgba(${hiR}, ${hiG}, ${hiB}, 0.18)`,
    glassHighlight: `rgba(${hiR}, ${hiG}, ${hiB}, 0.32)`,
    innerBg: `rgba(${Math.max(18, r - 12)}, ${Math.max(20, g - 12)}, ${Math.max(24, b - 12)}, ${innerAlpha.toFixed(2)})`,
    tintedRgb: [r, g, b],
  };
}

export function reorderArrayItem<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (!Array.isArray(list)) return [];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return [...list];
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function createMangaDialogueLine(
  character = '',
  text = '',
  kind: MangaBubbleKind = 'speech'
): MangaDialogueLine {
  return {
    id: `mdlg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    character,
    kind,
    text,
  };
}

export function createMangaPanel(index = 1, scene = ''): MangaPanel {
  return {
    id: `mpnl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: `بانل ${index}`,
    scene,
    dialogues: [],
  };
}

export function createMangaPage(params?: {
  pageNumber?: number;
  title?: string;
  imageUrl?: string;
  originalPath?: string;
}): MangaPage {
  const num = params?.pageNumber ?? 1;
  return {
    id: `mpage-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: params?.title?.trim() || `صفحة ${num}`,
    imageUrl: params?.imageUrl,
    originalPath: params?.originalPath,
    notes: '',
    panels: [createMangaPanel(1)],
  };
}

export function createMangaChapter(number = 1, title = ''): MangaChapter {
  return {
    id: `mch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    number,
    title: title.trim() || `الفصل ${number}`,
    summary: '',
    storyText: '',
    location: '',
    wordGoal: 1500,
    status: 'draft',
    pages: [createMangaPage({ pageNumber: 1 })],
    updatedAt: new Date().toISOString(),
  };
}

export function createMangaProject(
  title = '',
  synopsisOrOptions:
    | string
    | {
        synopsis?: string;
        genre?: string;
        status?: MangaProject['status'];
        accentColor?: string;
      } = ''
): MangaProject {
  const now = new Date().toISOString();
  const opts =
    typeof synopsisOrOptions === 'string'
      ? { synopsis: synopsisOrOptions }
      : synopsisOrOptions || {};
  return {
    id: `story-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim() || 'قصة جديدة',
    synopsis: (opts.synopsis || '').trim(),
    genre: opts.genre?.trim() || 'دراما / خيال',
    status: opts.status || 'writing',
    accentColor: opts.accentColor || '#38bdf8',
    characters: [],
    chapters: [createMangaChapter(1, 'الفصل الأول')],
    worldEntries: [],
    timelineEvents: [],
    storyNotes: [],
    updatedAt: now,
  };
}

const VALID_BUBBLE_KINDS = new Set<MangaBubbleKind>([
  'speech',
  'thought',
  'shout',
  'narration',
  'sfx',
]);

const VALID_CHAPTER_STATUSES = new Set<MangaChapter['status']>([
  'draft',
  'sketch',
  'ink',
  'done',
]);

const VALID_STORY_STATUSES = new Set(['planning', 'writing', 'editing', 'completed']);
const VALID_ARCHETYPES = new Set(['protagonist', 'antagonist', 'supporting', 'minor']);
const VALID_WORLD_CATS = new Set(['location', 'faction', 'power', 'item', 'lore']);
const VALID_TIMELINE_PHASES = new Set(['setup', 'rising', 'climax', 'resolution']);

export function normalizeMangaProject(raw: Record<string, unknown>, idx = 0): MangaProject {
  const rawChars = Array.isArray(raw.characters) ? raw.characters : [];
  const characters: MangaCharacter[] = rawChars
    .filter((c: any) => c && typeof c === 'object')
    .map((c: any, cIdx: number) => ({
      id: String(c.id || `mchar-${idx}-${cIdx}`),
      name: String(c.name || `شخصية ${cIdx + 1}`),
      role: String(c.role || ''),
      notes: String(c.notes || ''),
      avatarUrl: typeof c.avatarUrl === 'string' && c.avatarUrl ? c.avatarUrl : undefined,
      age: typeof c.age === 'string' ? c.age : '',
      archetype: VALID_ARCHETYPES.has(c.archetype) ? c.archetype : 'supporting',
      appearance: typeof c.appearance === 'string' ? c.appearance : '',
      traits: typeof c.traits === 'string' ? c.traits : '',
      backstory: typeof c.backstory === 'string' ? c.backstory : '',
      relationships: typeof c.relationships === 'string' ? c.relationships : '',
    }));

  const rawChapters = Array.isArray(raw.chapters) ? raw.chapters : [];
  const chapters: MangaChapter[] = rawChapters
    .filter((ch: any) => ch && typeof ch === 'object')
    .map((ch: any, chIdx: number) => {
      const rawPages = Array.isArray(ch.pages) ? ch.pages : [];
      const pages: MangaPage[] = rawPages
        .filter((pg: any) => pg && typeof pg === 'object')
        .map((pg: any, pIdx: number) => {
          const rawPanels = Array.isArray(pg.panels) ? pg.panels : [];
          const panels: MangaPanel[] = rawPanels
            .filter((pn: any) => pn && typeof pn === 'object')
            .map((pn: any, pnIdx: number) => {
              const rawDialogues = Array.isArray(pn.dialogues) ? pn.dialogues : [];
              const dialogues: MangaDialogueLine[] = rawDialogues
                .filter((d: any) => d && typeof d === 'object')
                .map((d: any, dIdx: number) => ({
                  id: String(d.id || `mdlg-${chIdx}-${pIdx}-${pnIdx}-${dIdx}`),
                  character: String(d.character || ''),
                  kind: VALID_BUBBLE_KINDS.has(d.kind) ? d.kind : 'speech',
                  text: String(d.text || ''),
                }));
              return {
                id: String(pn.id || `mpnl-${chIdx}-${pIdx}-${pnIdx}`),
                title: String(pn.title || `بانل ${pnIdx + 1}`),
                scene: String(pn.scene || ''),
                dialogues,
              };
            });
          return {
            id: String(pg.id || `mpage-${chIdx}-${pIdx}`),
            title: String(pg.title || `صفحة ${pIdx + 1}`),
            imageUrl: typeof pg.imageUrl === 'string' && pg.imageUrl ? pg.imageUrl : undefined,
            originalPath:
              typeof pg.originalPath === 'string' && pg.originalPath ? pg.originalPath : undefined,
            notes: typeof pg.notes === 'string' ? pg.notes : '',
            panels,
          };
        });

      const status = VALID_CHAPTER_STATUSES.has(ch.status) ? ch.status : 'draft';
      return {
        id: String(ch.id || `mch-${idx}-${chIdx}`),
        number: Math.max(1, Math.floor(Number(ch.number) || chIdx + 1)),
        title: String(ch.title || `الفصل ${chIdx + 1}`),
        summary: String(ch.summary || ''),
        storyText: typeof ch.storyText === 'string' ? ch.storyText : '',
        location: typeof ch.location === 'string' ? ch.location : '',
        wordGoal: Number.isFinite(Number(ch.wordGoal)) && Number(ch.wordGoal) > 0 ? Math.floor(Number(ch.wordGoal)) : 1500,
        status,
        pages: pages.length > 0 ? pages : [createMangaPage({ pageNumber: 1 })],
        updatedAt: String(ch.updatedAt || new Date().toISOString()),
      };
    });

  const rawWorld = Array.isArray(raw.worldEntries) ? raw.worldEntries : [];
  const worldEntries = rawWorld
    .filter((w: any) => w && typeof w === 'object')
    .map((w: any, wIdx: number) => ({
      id: String(w.id || `sworld-${idx}-${wIdx}`),
      title: String(w.title || `عنصر ${wIdx + 1}`),
      category: (VALID_WORLD_CATS.has(w.category) ? w.category : 'location') as 'location' | 'faction' | 'power' | 'item' | 'lore',
      description: String(w.description || ''),
      imageUrl: typeof w.imageUrl === 'string' && w.imageUrl ? w.imageUrl : undefined,
    }));

  const rawTimeline = Array.isArray(raw.timelineEvents) ? raw.timelineEvents : [];
  const timelineEvents = rawTimeline
    .filter((ev: any) => ev && typeof ev === 'object')
    .map((ev: any, eIdx: number) => ({
      id: String(ev.id || `stimeline-${idx}-${eIdx}`),
      title: String(ev.title || `حدث ${eIdx + 1}`),
      phase: (VALID_TIMELINE_PHASES.has(ev.phase) ? ev.phase : 'rising') as 'setup' | 'rising' | 'climax' | 'resolution',
      chapterId: typeof ev.chapterId === 'string' && ev.chapterId ? ev.chapterId : undefined,
      summary: String(ev.summary || ''),
      order: Number.isFinite(Number(ev.order)) ? Number(ev.order) : eIdx + 1,
    }));

  const rawNotes = Array.isArray(raw.storyNotes) ? raw.storyNotes : [];
  const storyNotes = rawNotes
    .filter((n: any) => n && typeof n === 'object')
    .map((n: any, nIdx: number) => ({
      id: String(n.id || `snote-${idx}-${nIdx}`),
      title: String(n.title || `فكرة ${nIdx + 1}`),
      content: String(n.content || ''),
      pinned: Boolean(n.pinned),
      updatedAt: String(n.updatedAt || new Date().toISOString()),
    }));

  return {
    id: String(raw.id || `story-${Date.now()}-${idx}`),
    title: String(raw.title || `قصة ${idx + 1}`),
    synopsis: String(raw.synopsis || ''),
    genre: typeof raw.genre === 'string' ? raw.genre : '',
    status: (VALID_STORY_STATUSES.has(raw.status as string) ? raw.status : 'writing') as MangaProject['status'],
    accentColor: typeof raw.accentColor === 'string' && raw.accentColor ? raw.accentColor : '#38bdf8',
    coverUrl: typeof raw.coverUrl === 'string' && raw.coverUrl ? raw.coverUrl : undefined,
    characters,
    chapters: chapters.length > 0 ? chapters : [createMangaChapter(1)],
    worldEntries,
    timelineEvents,
    storyNotes,
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
  };
}

const BUBBLE_KIND_AR: Record<MangaBubbleKind, string> = {
  speech: 'حوار',
  thought: 'تفكير',
  shout: 'صراخ',
  narration: 'سرد',
  sfx: 'مؤثر صوتي',
};

export function exportMangaChapterToMarkdown(
  project: MangaProject,
  chapter: MangaChapter
): string {
  const lines: string[] = [];
  lines.push(`# ${project.title} — الفصل ${chapter.number}: ${chapter.title}`);
  if (chapter.summary.trim()) {
    lines.push('', `> ${chapter.summary.trim()}`);
  }
  if (chapter.storyText && chapter.storyText.trim()) {
    lines.push('', chapter.storyText.trim());
  }
  lines.push('');

  chapter.pages.forEach((page, pageIdx) => {
    lines.push(`## صفحة ${pageIdx + 1}: ${page.title}`);
    if (page.originalPath) {
      lines.push(`- ملف الرسم: ${page.originalPath}`);
    }
    if (page.notes?.trim()) {
      lines.push(`- ملاحظات: ${page.notes.trim()}`);
    }
    lines.push('');

    page.panels.forEach((panel, panelIdx) => {
      lines.push(`### ${panel.title || `بانل ${panelIdx + 1}`}`);
      if (panel.scene.trim()) {
        lines.push(`*المشهد:* ${panel.scene.trim()}`);
      }
      for (const dlg of panel.dialogues) {
        const speaker = dlg.character.trim() || BUBBLE_KIND_AR[dlg.kind] || 'حوار';
        const kindTag = dlg.kind !== 'speech' ? ` (${BUBBLE_KIND_AR[dlg.kind]})` : '';
        lines.push(`- **${speaker}${kindTag}:** ${dlg.text}`);
      }
      lines.push('');
    });
  });

  return lines.join('\n').trim() + '\n';
}

/**
 * بناء رابط لقطة حقيقية من الفيديو عند الثانية التي وصل إليها المستخدم (لخلفية نافذة إكمال المشاهدة)
 */
export function buildVideoResumeFrameUrl(
  rawUrl?: string,
  originalPath?: string,
  timeSec = 0
): string {
  const localPath = extractLocalPathFromMediaUrl(rawUrl, originalPath);
  const canUseServer =
    hasRealFilesystemPath(originalPath) || (rawUrl || '').includes('/api/local-file');
  if (!canUseServer || !localPath) return '';
  const safeSec = Math.max(0, Math.floor(Number(timeSec) || 0));
  return `/api/video-frame?path=${encodeURIComponent(localPath)}&time=${safeSec}`;
}

export interface JustifiedGalleryTile<T> {
  item: T;
  width: number;
  height: number;
  aspectRatio: number;
}

export interface JustifiedGalleryRow<T> {
  height: number;
  items: JustifiedGalleryTile<T>[];
}

/**
 * خوارزمية صفوف معرض الصور المتساوية الارتفاع (Windows 11 Gallery Justified Layout):
 * - كل صورة/فيديو يظهر بإطار يطابق أبعاده الأصلية تماماً بدون قص وبدون فراغات سوداء.
 * - كل صف ممتلئ يتساوى ارتفاعه ويمتد بسلاسة من الحافة للحافة.
 * - الصف الأخير غير المكتمل يحتفظ بالارتفاع المستهدف حتى لا تتمدد الصورة الوحيدة بشكل مبالغ فيه.
 */
export function computeJustifiedGalleryRows<T extends { id: string }>(
  items: T[],
  aspectRatios: Record<string, number>,
  containerWidth: number,
  targetRowHeight = 215,
  gap = 10
): JustifiedGalleryRow<T>[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const safeContainer = Math.max(180, Math.floor(containerWidth || 1000));
  const safeTargetH = Math.max(64, Math.min(420, Math.round(targetRowHeight || 215)));
  const safeGap = Math.max(0, Math.round(gap));
  const maxRowH = Math.round(safeTargetH * 1.48);
  const minRowH = Math.round(safeTargetH * 0.62);

  const clampRatio = (raw: number | undefined): number => {
    if (!Number.isFinite(raw) || !raw || raw <= 0) return 1.333;
    return Math.max(0.32, Math.min(3.8, raw));
  };

  const rows: JustifiedGalleryRow<T>[] = [];
  let currentItems: { item: T; ratio: number }[] = [];
  let ratioSum = 0;

  const pushRow = (entries: { item: T; ratio: number }[], isLastRow: boolean) => {
    if (entries.length === 0) return;
    const totalGap = Math.max(0, entries.length - 1) * safeGap;
    const availableW = Math.max(120, safeContainer - totalGap);
    const sumR = entries.reduce((acc, e) => acc + e.ratio, 0);

    let rowHeight: number;
    if (isLastRow) {
      const naturalW = sumR * safeTargetH;
      if (naturalW > availableW) {
        rowHeight = Math.max(minRowH, availableW / sumR);
      } else {
        rowHeight = safeTargetH;
      }
    } else {
      rowHeight = Math.max(minRowH, Math.min(maxRowH, availableW / sumR));
    }

    const minTileW = safeTargetH < 100 ? 36 : 48;
    const tiles: JustifiedGalleryTile<T>[] = entries.map(({ item, ratio }) => ({
      item,
      width: Math.max(minTileW, Math.round(rowHeight * ratio * 10) / 10),
      height: Math.round(rowHeight * 10) / 10,
      aspectRatio: ratio,
    }));

    if (!isLastRow && tiles.length > 0 && rowHeight < maxRowH) {
      const computedSumW = tiles.reduce((acc, t) => acc + t.width, 0) + totalGap;
      const diff = safeContainer - computedSumW;
      if (Math.abs(diff) <= tiles.length * 1.5) {
        const lastTile = tiles[tiles.length - 1];
        lastTile.width = Math.max(minTileW, Math.round((lastTile.width + diff) * 10) / 10);
      }
    }

    rows.push({
      height: Math.round(rowHeight * 10) / 10,
      items: tiles,
    });
  };

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const ratio = clampRatio(aspectRatios[item.id]);
    currentItems.push({ item, ratio });
    ratioSum += ratio;

    const totalGap = Math.max(0, currentItems.length - 1) * safeGap;
    const estimatedWidth = ratioSum * safeTargetH + totalGap;

    if (estimatedWidth >= safeContainer * 0.94) {
      pushRow(currentItems, false);
      currentItems = [];
      ratioSum = 0;
    }
  }

  if (currentItems.length > 0) {
    pushRow(currentItems, true);
  }

  return rows;
}

export interface GalleryTimelineRow<T> extends JustifiedGalleryRow<T> {
  top: number;
  rowIndex: number;
}

export interface GalleryMonthHeader {
  monthKey: string;
  monthLabel: string;
  top: number;
  height: number;
}

export interface GalleryYearSection<T> {
  year: string;
  count: number;
  top: number;
  height: number;
  headerHeight: number;
  months?: GalleryMonthHeader[];
  rows: GalleryTimelineRow<T>[];
}

export interface GalleryTimelineLayout<T> {
  sections: GalleryYearSection<T>[];
  totalHeight: number;
}

export interface GalleryTimelineLayoutOptions {
  targetRowHeight?: number;
  gap?: number;
  headerHeight?: number;
  sectionGap?: number;
  groupByYear?: boolean;
  groupByMonth?: boolean;
  monthHeaderHeight?: number;
  monthGap?: number;
  sortDirection?: 'desc' | 'asc';
}

export function extractMediaYearLabel(item: { year?: string; dateTaken?: string } | null | undefined): string {
  const candidates = [item?.year, item?.dateTaken?.slice(0, 4)];
  for (const candidate of candidates) {
    const clean = String(candidate || '').trim();
    if (/^(19\d{2}|20\d{2})$/.test(clean)) {
      return clean;
    }
  }
  return 'أخرى';
}

export function extractMediaMonthKey(item: { year?: string; dateTaken?: string } | null | undefined): string {
  const dateStr = String(item?.dateTaken || '').trim();
  const match = dateStr.match(/^((?:19|20)\d{2})-(\d{1,2})/);
  if (match) {
    const monthNum = Number(match[2]);
    if (monthNum >= 1 && monthNum <= 12) {
      return `${match[1]}-${String(monthNum).padStart(2, '0')}`;
    }
  }
  return 'unknown';
}

export function extractArabicMonthName(item: { year?: string; dateTaken?: string } | null | undefined): string {
  const dateStr = String(item?.dateTaken || '').trim();
  const match = dateStr.match(/^((?:19|20)\d{2})-(\d{1,2})/);
  if (match) {
    const monthNum = Number(match[2]);
    if (monthNum >= 1 && monthNum <= 12) {
      return ARABIC_GREGORIAN_MONTHS[monthNum - 1];
    }
  }
  return '';
}

/**
 * تبني تخطيط المعرض المجمّع حسب السنوات (والأشهر اختيارياً) مع إحداثيات عمودية دقيقة للقفز الفوري (Virtualized Year Timeline Layout)
 * على غرار معرض صور ويندوز، بحيث يدعم آلاف الصور والفيديوهات بدون تعليق أو انتظار تحميل دفعات.
 */
export function computeGalleryTimelineLayout<T extends { id: string; year?: string; dateTaken?: string }>(
  items: T[],
  aspectRatios: Record<string, number>,
  containerWidth: number,
  options: GalleryTimelineLayoutOptions = {}
): GalleryTimelineLayout<T> {
  if (!Array.isArray(items) || items.length === 0) {
    return { sections: [], totalHeight: 0 };
  }

  const targetRowHeight = options.targetRowHeight ?? 215;
  const safeGap = Math.max(0, Math.round(options.gap ?? 10));
  const groupByYear = options.groupByYear !== false;
  const groupByMonth = Boolean(groupByYear && options.groupByMonth);
  const safeHeaderHeight = groupByYear ? Math.max(0, Math.round(options.headerHeight ?? 42)) : 0;
  const safeMonthHeaderHeight = groupByMonth ? Math.max(0, Math.round(options.monthHeaderHeight ?? 32)) : 0;
  const safeMonthGap = groupByMonth ? Math.max(0, Math.round(options.monthGap ?? 14)) : 0;
  const safeSectionGap = Math.max(0, Math.round(options.sectionGap ?? 18));
  const sortDirection = options.sortDirection === 'asc' ? 'asc' : 'desc';

  const groups: Array<{ year: string; items: T[] }> = [];
  if (!groupByYear) {
    groups.push({ year: 'الكل', items });
  } else {
    const groupMap = new Map<string, T[]>();
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const yearLabel = extractMediaYearLabel(item);
      let bucket = groupMap.get(yearLabel);
      if (!bucket) {
        bucket = [];
        groupMap.set(yearLabel, bucket);
      }
      bucket.push(item);
    }

    const sortedKeys = Array.from(groupMap.keys()).sort((a, b) => {
      const numA = /^\d{4}$/.test(a) ? Number(a) : null;
      const numB = /^\d{4}$/.test(b) ? Number(b) : null;
      if (numA !== null && numB !== null) {
        return sortDirection === 'asc' ? numA - numB : numB - numA;
      }
      if (numA !== null) return -1;
      if (numB !== null) return 1;
      return a.localeCompare(b);
    });

    for (const key of sortedKeys) {
      groups.push({ year: key, items: groupMap.get(key) || [] });
    }
  }

  const sections: GalleryYearSection<T>[] = [];
  let cursorY = 0;

  for (let sIdx = 0; sIdx < groups.length; sIdx++) {
    const group = groups[sIdx];
    const sectionTop = Math.round(cursorY * 10) / 10;
    let rowY = sectionTop + safeHeaderHeight;
    const timelineRows: GalleryTimelineRow<T>[] = [];
    const monthHeaders: GalleryMonthHeader[] = [];

    if (!groupByMonth) {
      const rawRows = computeJustifiedGalleryRows(
        group.items,
        aspectRatios,
        containerWidth,
        targetRowHeight,
        safeGap
      );
      for (let rIdx = 0; rIdx < rawRows.length; rIdx++) {
        const rawRow = rawRows[rIdx];
        timelineRows.push({
          ...rawRow,
          top: Math.round(rowY * 10) / 10,
          rowIndex: rIdx,
        });
        rowY += rawRow.height + safeGap;
      }
      if (rawRows.length > 0) {
        rowY -= safeGap;
      }
    } else {
      const monthMap = new Map<string, T[]>();
      for (let i = 0; i < group.items.length; i++) {
        const item = group.items[i];
        const mKey = extractMediaMonthKey(item);
        let mBucket = monthMap.get(mKey);
        if (!mBucket) {
          mBucket = [];
          monthMap.set(mKey, mBucket);
        }
        mBucket.push(item);
      }

      const sortedMonthKeys = Array.from(monthMap.keys()).sort((a, b) => {
        if (a === 'unknown' && b === 'unknown') return 0;
        if (a === 'unknown') return 1;
        if (b === 'unknown') return -1;
        return sortDirection === 'asc' ? (a < b ? -1 : a > b ? 1 : 0) : (b < a ? -1 : b > a ? 1 : 0);
      });

      let runningRowIndex = 0;
      for (let mIdx = 0; mIdx < sortedMonthKeys.length; mIdx++) {
        const mKey = sortedMonthKeys[mIdx];
        const mItems = monthMap.get(mKey) || [];
        if (mItems.length === 0) continue;

        const mLabel = extractArabicMonthName(mItems[0]);
        if (mLabel && safeMonthHeaderHeight > 0) {
          monthHeaders.push({
            monthKey: mKey,
            monthLabel: mLabel,
            top: Math.round(rowY * 10) / 10,
            height: safeMonthHeaderHeight,
          });
          rowY += safeMonthHeaderHeight;
        }

        const rawRows = computeJustifiedGalleryRows(
          mItems,
          aspectRatios,
          containerWidth,
          targetRowHeight,
          safeGap
        );
        for (let rIdx = 0; rIdx < rawRows.length; rIdx++) {
          const rawRow = rawRows[rIdx];
          timelineRows.push({
            ...rawRow,
            top: Math.round(rowY * 10) / 10,
            rowIndex: runningRowIndex++,
          });
          rowY += rawRow.height + safeGap;
        }
        if (rawRows.length > 0) {
          rowY -= safeGap;
        }
        if (mIdx < sortedMonthKeys.length - 1) {
          rowY += safeMonthGap;
        }
      }
    }

    const contentEndY = Math.max(sectionTop + safeHeaderHeight, rowY);
    const sectionHeight = Math.max(safeHeaderHeight, Math.round((contentEndY - sectionTop) * 10) / 10);

    sections.push({
      year: group.year,
      count: group.items.length,
      top: sectionTop,
      height: sectionHeight,
      headerHeight: safeHeaderHeight,
      months: monthHeaders,
      rows: timelineRows,
    });

    cursorY = sectionTop + sectionHeight + (sIdx < groups.length - 1 ? safeSectionGap : 0);
  }

  return {
    sections,
    totalHeight: Math.max(0, Math.ceil(cursorY)),
  };
}

/**
 * يحدد السنة النشطة حالياً بناءً على موضع التمرير العمودي في شريط خط الزمن.
 */
export function findActiveGalleryYear<T>(
  sections: GalleryYearSection<T>[],
  scrollTop: number,
  stickyOffset = 64
): string | null {
  if (!Array.isArray(sections) || sections.length === 0) return null;
  const threshold = Math.max(0, scrollTop) + stickyOffset;
  let activeYear = sections[0].year;
  for (let i = 0; i < sections.length; i++) {
    if (sections[i].top <= threshold) {
      activeYear = sections[i].year;
    } else {
      break;
    }
  }
  return activeYear;
}

export interface ProportionalYearMarker {
  year: string;
  count: number;
  sectionTop: number;
  ratio: number;
  isActive: boolean;
}

const ARABIC_GREGORIAN_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

/**
 * ينسّق الشهر والسنة بالعربية لرأس المعرض اللاصق مثل "نوفمبر 2026" على غرار معرض ويندوز 11.
 */
export function formatArabicGalleryMonthYear(
  item: { year?: string; dateTaken?: string } | null | undefined
): string {
  const dateStr = String(item?.dateTaken || '').trim();
  const match = dateStr.match(/^((?:19|20)\d{2})-(\d{1,2})/);
  if (match) {
    const year = match[1];
    const monthNum = Number(match[2]);
    if (monthNum >= 1 && monthNum <= 12) {
      return `${ARABIC_GREGORIAN_MONTHS[monthNum - 1]} ${year}`;
    }
  }
  return extractMediaYearLabel(item);
}

/**
 * يحسب المواضع النسبية للسنوات على شريط التمرير بحيث تتناسب المسافة بين كل سنة وأخرى مع عدد عناصرها الحقيقي
 * ويُخفي السنوات المتزاحمة تلقائياً مع ضمان إبقاء أول سنة وآخر سنة مرئيتين دائماً (مطابق لمعرض ويندوز 11).
 */
export function computeProportionalYearMarkers<T>(
  sections: GalleryYearSection<T>[],
  totalHeight: number,
  trackHeightPx: number,
  activeYear?: string | null,
  minSpacingPx = 18,
  anchorMode: 'section-top' | 'year-start' = 'section-top'
): ProportionalYearMarker[] {
  if (!Array.isArray(sections) || sections.length === 0) return [];

  const safeTotal = Math.max(1, totalHeight);
  const safeTrack = Math.max(80, trackHeightPx);
  const minGap = Math.max(10, minSpacingPx);

  const resolveAnchorTop = (sec: GalleryYearSection<T>): number => {
    if (anchorMode === 'year-start' && Array.isArray(sec.months) && sec.months.length > 0) {
      let earliest = sec.months[0];
      for (let i = 1; i < sec.months.length; i++) {
        const cur = sec.months[i];
        if (cur.monthKey !== 'unknown' && (earliest.monthKey === 'unknown' || cur.monthKey < earliest.monthKey)) {
          earliest = cur;
        }
      }
      return earliest.top;
    }
    return sec.top;
  };

  if (sections.length === 1) {
    const anchorTop = resolveAnchorTop(sections[0]);
    const ratio = anchorMode === 'year-start' ? Math.max(0, Math.min(1, anchorTop / safeTotal)) : 0;
    return [
      {
        year: sections[0].year,
        count: sections[0].count,
        sectionTop: anchorTop,
        ratio,
        isActive: sections[0].year === activeYear,
      },
    ];
  }

  const candidates = sections.map((sec) => {
    const anchorTop = resolveAnchorTop(sec);
    const ratio = Math.max(0, Math.min(1, anchorTop / safeTotal));
    return {
      year: sec.year,
      count: sec.count,
      sectionTop: anchorTop,
      ratio,
      pixelY: ratio * safeTrack,
      isActive: sec.year === activeYear,
    };
  });

  const lastIdx = candidates.length - 1;
  const lastPixelY = candidates[lastIdx].pixelY;
  const keptIndices: number[] = [0];

  for (let i = 1; i < lastIdx; i++) {
    const prevPixelY = candidates[keptIndices[keptIndices.length - 1]].pixelY;
    if (candidates[i].pixelY - prevPixelY >= minGap && lastPixelY - candidates[i].pixelY >= minGap) {
      keptIndices.push(i);
    }
  }

  // Always retain the oldest/bottom year marker cleanly without overlapping prior markers
  if (keptIndices[keptIndices.length - 1] !== lastIdx) {
    while (
      keptIndices.length > 1 &&
      lastPixelY - candidates[keptIndices[keptIndices.length - 1]].pixelY < minGap
    ) {
      keptIndices.pop();
    }
    if (lastPixelY - candidates[keptIndices[keptIndices.length - 1]].pixelY >= minGap * 0.75) {
      keptIndices.push(lastIdx);
    }
  }

  return keptIndices.map((idx) => ({
    year: candidates[idx].year,
    count: candidates[idx].count,
    sectionTop: candidates[idx].sectionTop,
    ratio: candidates[idx].ratio,
    isActive: candidates[idx].isActive,
  }));
}

/**
 * تحويل نسبة الموضع على الشريط العمودي إلى إحداثي عمودي مطابق تماماً لبدايات السنوات في التخطيط (1:1 Alignment).
 */
export function resolveTimelineContentYFromRatio(
  ratio: number,
  totalHeight: number
): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  return Math.max(0, clamped * Math.max(0, totalHeight));
}

/**
 * يحسب موضع مؤشر التمرير النشط على الشريط بنفس المقياس الموحد لعلامات السنوات (sec.top / totalHeight)
 * بحيث يقف المؤشر على بداية كل سنة بالضبط عند الوصول إليها.
 */
export function resolveTimelineIndicatorRatio(
  scrollTop: number,
  totalHeight: number
): number {
  if (!Number.isFinite(totalHeight) || totalHeight <= 1) return 0;
  const safeScroll = Math.max(0, Number.isFinite(scrollTop) ? scrollTop : 0);
  return Math.max(0, Math.min(1, safeScroll / totalHeight));
}

/**
 * يستخرج السنة والشهر المطابقين بدقة لإحداثي عمودي محدد في التخطيط (لمعاينة المؤشر الأفقي عند التمرير على الشريط).
 */
export function resolveTimelinePeriodAtContentY<T extends { year?: string; dateTaken?: string }>(
  sections: GalleryYearSection<T>[],
  contentY: number
): { year: string; monthLabel: string; fullLabel: string } | null {
  if (!Array.isArray(sections) || sections.length === 0) return null;
  const y = Math.max(0, Number.isFinite(contentY) ? contentY : 0);

  let matchedSec = sections[0];
  for (let i = 0; i < sections.length; i++) {
    if (sections[i].top <= y + 1) {
      matchedSec = sections[i];
    } else {
      break;
    }
  }

  if (Array.isArray(matchedSec.months) && matchedSec.months.length > 0) {
    let matchedMonth = matchedSec.months[0];
    for (let m = 0; m < matchedSec.months.length; m++) {
      if (matchedSec.months[m].top <= y + 1) {
        matchedMonth = matchedSec.months[m];
      } else {
        break;
      }
    }
    const label = matchedMonth.monthLabel
      ? `${matchedMonth.monthLabel} ${matchedSec.year}`
      : matchedSec.year;
    return {
      year: matchedSec.year,
      monthLabel: matchedMonth.monthLabel,
      fullLabel: label,
    };
  }

  let matchedRow = matchedSec.rows[0];
  for (let r = 0; r < matchedSec.rows.length; r++) {
    if (matchedSec.rows[r].top <= y + 1) {
      matchedRow = matchedSec.rows[r];
    } else {
      break;
    }
  }
  const sampleItem = matchedRow?.items?.[0]?.item;
  const fullLabel = sampleItem ? formatArabicGalleryMonthYear(sampleItem) : matchedSec.year;
  const monthLabel = sampleItem ? extractArabicMonthName(sampleItem) : '';
  return {
    year: matchedSec.year,
    monthLabel,
    fullLabel,
  };
}

/**
 * يحسب ارتفاع الصف المستهدف لبطاقة "آخر الصور" في الصفحة الرئيسية بحيث تملأ 3 صفوف كامل ارتفاع النافذة بتناسق.
 */
export function computeHomePhotosTargetRowHeight(
  containerHeight: number,
  targetRows = 3,
  gap = 7
): number {
  const safeRows = Math.max(1, Math.min(6, Math.round(targetRows || 3)));
  const safeGap = Math.max(0, Math.round(gap));
  const safeH = Number.isFinite(containerHeight) && containerHeight > 120 ? containerHeight : 420;
  const raw = Math.floor((safeH - Math.max(0, safeRows - 1) * safeGap) / safeRows);
  return Math.max(92, Math.min(220, raw));
}

const CORE_PROPORTIONAL_HOME_IDS = [
  'win-clock',
  'win-notes',
  'win-series',
  'win-library',
  'win-album',
  'win-music',
] as const;

/**
 * يحدد ما إذا كان يجب تفعيل تخطيط الرئيسية النسبي (16:9 للمسلسلات، 1:1 للموسيقى، A4 عمودي للقراءة، و3 صفوف كبيرة للصور).
 */
export function shouldUseProportionalHomeLayout(
  visibleWindows: Pick<WindowConfigItem, 'id' | 'kind'>[]
): boolean {
  if (!Array.isArray(visibleWindows) || visibleWindows.length !== CORE_PROPORTIONAL_HOME_IDS.length) {
    return false;
  }
  const idSet = new Set(visibleWindows.map((w) => w.id));
  return CORE_PROPORTIONAL_HOME_IDS.every((id) => idSet.has(id));
}

/* ============================================================================
 * 24-HOUR CLOCK, HOME LAYOUT SETTINGS & AUDIO/VIDEO LISTENING HELPERS
 * ============================================================================ */

/**
 * تنسيق الساعة بنظام 24 ساعة بدقة (00:00 إلى 23:59) بدون ص/م أو AM/PM
 */
export function format24HourClockParts(now: Date): {
  hours: string;
  weekday: string;
  dayMonth: string;
} {
  const safeDate = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const hh = String(safeDate.getHours()).padStart(2, '0');
  const mm = String(safeDate.getMinutes()).padStart(2, '0');
  const hours = `${hh}:${mm}`;
  const weekday = safeDate.toLocaleDateString('ar-SA', { weekday: 'long' });
  const dayMonth = safeDate.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long' });
  return { hours, weekday, dayMonth };
}

export function formatAudioTimecode(sec?: number): string {
  const safe = Number.isFinite(sec) && (sec || 0) > 0 ? Math.floor(sec || 0) : 0;
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const rem = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function updateWindowMosaicLayout(
  windows: WindowConfigItem[],
  windowId: string,
  patch: {
    mosaicCols?: 3 | 4 | 5 | 6 | 8 | 12;
    rowSpan?: 1 | 2;
    gridColStart?: number | null;
    gridRowStart?: number | null;
    visible?: boolean;
  }
): WindowConfigItem[] {
  return windows.map((w) => {
    if (w.id !== windowId) return w;
    const nextCols = patch.mosaicCols ?? w.mosaicCols ?? 4;
    const nextRows = patch.rowSpan ?? w.rowSpan ?? 1;

    let nextColStart: number | undefined = w.gridColStart;
    if (patch.gridColStart === null) {
      nextColStart = undefined;
    } else if (typeof patch.gridColStart === 'number') {
      const maxStart = Math.max(1, 13 - nextCols);
      nextColStart = Math.max(1, Math.min(maxStart, Math.floor(patch.gridColStart)));
    } else if (typeof nextColStart === 'number') {
      const maxStart = Math.max(1, 13 - nextCols);
      nextColStart = Math.max(1, Math.min(maxStart, nextColStart));
    }

    let nextRowStart: number | undefined = w.gridRowStart;
    if (patch.gridRowStart === null) {
      nextRowStart = undefined;
    } else if (typeof patch.gridRowStart === 'number') {
      nextRowStart = Math.max(1, Math.min(6, Math.floor(patch.gridRowStart)));
    }

    return {
      ...w,
      mosaicCols: nextCols,
      rowSpan: nextRows,
      colSpan: nextCols >= 10 ? 3 : nextCols >= 6 ? 2 : 1,
      heightPreset: nextRows === 2 ? 'tall' : nextCols <= 3 ? 'compact' : 'normal',
      gridColStart: nextColStart,
      gridRowStart: nextRowStart,
      visible: typeof patch.visible === 'boolean' ? patch.visible : w.visible,
    };
  });
}

export function applyHomeLayoutPreset(
  windows: WindowConfigItem[],
  preset: 'balanced' | 'equal_grid' | 'media_focus'
): WindowConfigItem[] {
  const defaultById = new Map(DEFAULT_WINDOWS.map((w) => [w.id, w]));

  if (preset === 'balanced') {
    return windows
      .map((w, idx) => {
        const def = defaultById.get(w.id);
        if (!def) {
          return {
            ...w,
            gridColStart: undefined,
            gridRowStart: undefined,
            order: DEFAULT_WINDOWS.length + idx + 1,
          };
        }
        return {
          ...w,
          order: def.order,
          mosaicCols: def.mosaicCols,
          rowSpan: def.rowSpan,
          colSpan: def.colSpan,
          heightPreset: def.heightPreset,
          gridColStart: def.gridColStart,
          gridRowStart: def.gridRowStart,
          visible: def.visible,
        };
      })
      .sort((a, b) => a.order - b.order)
      .map((w, i) => ({ ...w, order: i + 1 }));
  }

  if (preset === 'equal_grid') {
    return windows
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((w, idx) => ({
        ...w,
        order: idx + 1,
        mosaicCols: 3 as const,
        rowSpan: 1 as const,
        colSpan: 1 as const,
        heightPreset: 'normal' as const,
        gridColStart: undefined,
        gridRowStart: undefined,
      }));
  }

  const mediaOrder = [
    'win-series',
    'win-music',
    'win-clock',
    'win-album',
    'win-library',
    'win-notes',
    'win-manga',
  ];
  const mediaSizes: Record<string, { mosaicCols: 3 | 4 | 5 | 6 | 8 | 12; rowSpan: 1 | 2 }> = {
    'win-series': { mosaicCols: 5, rowSpan: 1 },
    'win-music': { mosaicCols: 4, rowSpan: 1 },
    'win-clock': { mosaicCols: 3, rowSpan: 1 },
    'win-album': { mosaicCols: 8, rowSpan: 1 },
    'win-library': { mosaicCols: 4, rowSpan: 1 },
    'win-notes': { mosaicCols: 4, rowSpan: 2 },
    'win-manga': { mosaicCols: 4, rowSpan: 1 },
  };
  return windows
    .map((w) => {
      const rank = mediaOrder.indexOf(w.id);
      const spec = mediaSizes[w.id];
      const nextCols = spec?.mosaicCols ?? w.mosaicCols ?? 4;
      const nextRows = spec?.rowSpan ?? 1;
      return {
        ...w,
        order: rank === -1 ? 50 + w.order : rank + 1,
        mosaicCols: nextCols,
        rowSpan: nextRows,
        colSpan: (nextCols >= 10 ? 3 : nextCols >= 6 ? 2 : 1) as 1 | 2 | 3,
        heightPreset: (nextRows === 2 ? 'tall' : 'normal') as 'compact' | 'normal' | 'tall',
        gridColStart: undefined,
        gridRowStart: undefined,
      };
    })
    .sort((a, b) => a.order - b.order)
    .map((w, i) => ({ ...w, order: i + 1 }));
}

export function recordPlayedVideoHistory(
  existing: PlayedVideoEntry[],
  entry: Omit<PlayedVideoEntry, 'id' | 'playedAt'> & { id?: string; playedAt?: string },
  maxItems = 60
): PlayedVideoEntry[] {
  const cleanUrl = String(entry.url || '').trim();
  const cleanPath = String(entry.originalPath || '').trim();
  if (!cleanUrl && !cleanPath) return Array.isArray(existing) ? existing : [];

  const compKey = (cleanPath || cleanUrl).toLowerCase();
  const safeList = Array.isArray(existing) ? existing : [];
  const prevMatch = safeList.find((item) => {
    const k = String(item.originalPath || item.url || '').trim().toLowerCase();
    return k && k === compKey;
  });

  const nextRecord: PlayedVideoEntry = {
    id: prevMatch?.id || entry.id || `pv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: String(entry.title || prevMatch?.title || 'فيديو'),
    sourceType: entry.sourceType || prevMatch?.sourceType || 'custom',
    showName: entry.showName ?? prevMatch?.showName,
    url: cleanUrl || prevMatch?.url || '',
    originalPath: cleanPath || prevMatch?.originalPath,
    playedAt: entry.playedAt || new Date().toISOString(),
    resumeTime:
      typeof entry.resumeTime === 'number' && entry.resumeTime >= 0
        ? entry.resumeTime
        : prevMatch?.resumeTime,
    durationSec: entry.durationSec ?? prevMatch?.durationSec,
    favorite: typeof entry.favorite === 'boolean' ? entry.favorite : Boolean(prevMatch?.favorite),
  };

  const filtered = safeList.filter((item) => {
    const k = String(item.originalPath || item.url || '').trim().toLowerCase();
    return k !== compKey && item.id !== nextRecord.id;
  });

  return [nextRecord, ...filtered].slice(0, Math.max(10, maxItems));
}

/**
 * رابط استخراج الصورة المصغرة المضمنة (Album Art) لملفات الموسيقى المحلية
 */
export function buildAudioCoverUrl(objectUrl?: string, originalPath?: string): string {
  const localPath = extractLocalPathFromMediaUrl(objectUrl, originalPath);
  const canUseServer =
    hasRealFilesystemPath(originalPath) || (objectUrl || '').includes('/api/local-file');
  if (!canUseServer || !localPath) return '';
  return `/api/audio-cover?path=${encodeURIComponent(localPath)}`;
}

/**
 * رابط صورة مصغرة خفيفة ومخزّنة للفيديوهات داخل شبكة الألبوم بدون تحميل عنصر <video> ثقيل
 */
export function buildAlbumVideoThumbUrl(
  dataUrl?: string,
  originalPath?: string,
  maxWidth = 420
): string {
  const localPath = extractLocalPathFromMediaUrl(dataUrl, originalPath);
  const canUseServer =
    hasRealFilesystemPath(originalPath) || (dataUrl || '').includes('/api/local-file');
  if (!canUseServer || !localPath) return '';
  const safeW = Math.max(180, Math.min(960, Math.floor(maxWidth || 420)));
  let vParam = '';
  if (dataUrl && dataUrl.includes('v=')) {
    const match = dataUrl.match(/[?&]v=([^&]+)/);
    if (match?.[1]) vParam = `&v=${encodeURIComponent(match[1])}`;
  }
  return `/api/video-frame?path=${encodeURIComponent(localPath)}&time=1&w=${safeW}${vParam}`;
}

/**
 * رابط صورة مصغرة خفيفة (~22KB) للشبكة بدلاً من تحميل الصورة الأصلية كاملة الحجم،
 * مع تجاوز GIF/SVG للاحتفاظ بالحركة أو الدقة المتجهة.
 */
export function buildAlbumImageThumbUrl(
  dataUrl?: string,
  originalPath?: string,
  maxWidth = 420
): string {
  const localPath = extractLocalPathFromMediaUrl(dataUrl, originalPath);
  const canUseServer =
    hasRealFilesystemPath(originalPath) || (dataUrl || '').includes('/api/local-file');
  if (!canUseServer || !localPath) return '';
  const ext = getLowerExtension(localPath);
  if (ext === '.gif' || ext === '.svg') return '';
  const safeW = Math.max(180, Math.min(960, Math.floor(maxWidth || 420)));
  return `/api/image-thumb?path=${encodeURIComponent(localPath)}&w=${safeW}`;
}

export interface MediaSessionMetadataPayload {
  title: string;
  artist: string;
  album: string;
  artworkSrc: string;
}

/**
 * تجهيز بيانات المسار والصورة المصغرة لعرضها في شريط وسائط ويندوز 11 (SMTC / MediaSession).
 */
export function buildMediaSessionMetadataPayload(
  item: {
    title?: string;
    artist?: string;
    subtitle?: string;
    kind?: 'music' | 'video';
    url?: string;
    originalPath?: string;
    coverUrl?: string;
  } | null | undefined,
  originUrl?: string
): MediaSessionMetadataPayload | null {
  if (!item) return null;
  const title = String(item.title || '').trim() || 'NEXUS';
  const artist = String(item.artist || item.subtitle || '').trim() || 'الموسيقى';
  const rawAlbum = String(item.subtitle || '').trim();
  const album = rawAlbum && rawAlbum !== artist ? rawAlbum : 'NEXUS';

  const candidateCover =
    String(item.coverUrl || '').trim() ||
    (item.kind === 'video'
      ? buildAlbumVideoThumbUrl(item.url, item.originalPath, 512)
      : buildAudioCoverUrl(item.url, item.originalPath));

  let artworkSrc = '';
  if (candidateCover && !candidateCover.startsWith('blob:')) {
    if (
      candidateCover.startsWith('http://') ||
      candidateCover.startsWith('https://') ||
      candidateCover.startsWith('data:')
    ) {
      artworkSrc = candidateCover;
    } else if (originUrl) {
      try {
        artworkSrc = new URL(candidateCover, originUrl).href;
      } catch {
        artworkSrc = candidateCover;
      }
    } else {
      artworkSrc = candidateCover;
    }
  }

  return { title, artist, album, artworkSrc };
}

/**
 * حساب ثانية الاستئناف الآمنة عند فتح حلقة أو فيديو من زر «متابعة»
 */
export function resolveResumeSeekTime(initialTime?: number, duration?: number): number {
  const start = Number(initialTime);
  if (!Number.isFinite(start) || start <= 0.5) return 0;
  const dur = Number(duration);
  if (Number.isFinite(dur) && dur > 8) {
    if (start >= dur - 3) return Math.max(0, dur - 5);
    return start;
  }
  return start;
}

/**
 * تحديد متى يجب حفظ موضع المشاهدة (لتجنب الكتابة المتكررة أو تصفير الموضع بالخطأ)
 */
export function shouldPersistPlaybackProgress(
  currentTime: number,
  lastSavedSec: number,
  minDeltaSec = 3
): boolean {
  if (!Number.isFinite(currentTime) || currentTime < 2) return false;
  const rounded = Math.floor(currentTime);
  if (rounded <= 1) return false;
  if (!Number.isFinite(lastSavedSec) || lastSavedSec < 0) return true;
  return Math.abs(rounded - Math.floor(lastSavedSec)) >= Math.max(1, minDeltaSec);
}

/**
 * ترتيب المقاطع الصوتية حسب التاريخ (الأحدث / الأقدم) أو الترتيب المخصص المحفوظ للمستخدم
 */
export function sortAudioTracksByMode(
  tracks: AudioTrackItem[],
  mode: 'newest' | 'oldest' | 'custom',
  customOrder?: string[]
): AudioTrackItem[] {
  const list = Array.isArray(tracks) ? [...tracks] : [];
  if (mode === 'newest') {
    return list.sort((a, b) => {
      const diff = (b.dateAdded || '').localeCompare(a.dateAdded || '');
      if (diff !== 0) return diff;
      return (a.title || '').localeCompare(b.title || '', 'ar');
    });
  }
  if (mode === 'oldest') {
    return list.sort((a, b) => {
      const diff = (a.dateAdded || '').localeCompare(b.dateAdded || '');
      if (diff !== 0) return diff;
      return (a.title || '').localeCompare(b.title || '', 'ar');
    });
  }
  const orderMap = new Map<string, number>();
  (customOrder || []).forEach((id, idx) => {
    if (id && !orderMap.has(id)) orderMap.set(id, idx);
  });
  return list.sort((a, b) => {
    const idxA = orderMap.has(a.id)
      ? orderMap.get(a.id)!
      : typeof a.customOrder === 'number'
      ? 100000 + a.customOrder
      : 999999;
    const idxB = orderMap.has(b.id)
      ? orderMap.get(b.id)!
      : typeof b.customOrder === 'number'
      ? 100000 + b.customOrder
      : 999999;
    if (idxA !== idxB) return idxA - idxB;
    return (b.dateAdded || '').localeCompare(a.dateAdded || '');
  });
}

/**
 * إعادة ترتيب قائمة المعرفات المخصصة للمقاطع الصوتية عند السحب أو التقديم/التأخير
 */
export function reorderAudioTrackCustomOrder(
  currentOrderedIds: string[],
  fromIndex: number,
  toIndex: number
): string[] {
  return reorderArrayItem(currentOrderedIds, fromIndex, toIndex);
}

/**
 * عدّ كلمات نص القصة بدقة للعربية والإنجليزية
 */
export function countStoryWords(text?: string): number {
  const cleaned = String(text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

const TRANSCODE_PREFERRED_AUDIO_EXTS = new Set([
  '.wma',
  '.mka',
  '.aiff',
  '.aif',
  '.alac',
  '.ape',
  '.wv',
  '.ac3',
  '.dts',
  '.ra',
  '.rm',
]);

/**
 * تحديد ما إذا كان الملف الصوتي بصيغة لا يدعمها المتصفح/WebView2 مباشرة ويُفضّل تحويله عبر ffmpeg
 */
export function isTranscodePreferredAudio(filePath?: string): boolean {
  if (!filePath) return false;
  const clean = filePath.split('?')[0].split('#')[0].trim().toLowerCase();
  const dot = clean.lastIndexOf('.');
  if (dot < 0) return false;
  return TRANSCODE_PREFERRED_AUDIO_EXTS.has(clean.slice(dot));
}

/**
 * رابط بث صوتي محوّل عبر ffmpeg لتشغيل الصيغ غير المدعومة أو الملفات ذات الترويسة المعطوبة
 */
export function buildAudioTranscodeUrl(
  objectUrl?: string,
  originalPath?: string,
  startSec = 0
): string {
  const localPath = extractLocalPathFromMediaUrl(objectUrl, originalPath);
  const canUseServer =
    hasRealFilesystemPath(originalPath) || (objectUrl || '').includes('/api/local-file');
  if (!canUseServer || !localPath) return '';
  const safeStart =
    Number.isFinite(startSec) && startSec > 0.5 ? `&start=${startSec.toFixed(2)}` : '';
  return `/api/stream-audio-transcode?path=${encodeURIComponent(localPath)}${safeStart}`;
}

/**
 * بناء قائمة روابط التشغيل المرتّبة مع بديل التحويل التلقائي (Fallback) وكشف روابط blob المنتهية
 */
export function resolveAcousticPlaybackCandidates(
  item: { kind: 'music' | 'video'; url?: string; originalPath?: string },
  isLiveBlobUrl?: (url: string) => boolean
): { candidates: string[]; isExpiredBlob: boolean } {
  const rawUrl = (item.url || '').trim();
  const localPath = extractLocalPathFromMediaUrl(rawUrl, item.originalPath);
  const hasRealPath =
    hasRealFilesystemPath(item.originalPath) || rawUrl.includes('/api/local-file');

  if (hasRealPath && localPath) {
    const directUrl = `/api/local-file?path=${encodeURIComponent(localPath)}`;
    if (item.kind === 'video') {
      const audioOnlyTranscode = buildAudioTranscodeUrl(rawUrl, localPath);
      const videoTranscode = resolvePlayableVideoUrl(rawUrl, localPath, 'remux');
      const preferTranscode = isTranscodePreferredVideo(localPath);
      const list = preferTranscode
        ? [audioOnlyTranscode, videoTranscode, directUrl]
        : [directUrl, audioOnlyTranscode, videoTranscode];
      return {
        candidates: Array.from(new Set(list.filter(Boolean))),
        isExpiredBlob: false,
      };
    }

    const audioTranscode = buildAudioTranscodeUrl(rawUrl, localPath);
    const preferTranscode = isTranscodePreferredAudio(localPath);
    const list = preferTranscode ? [audioTranscode, directUrl] : [directUrl, audioTranscode];
    return {
      candidates: Array.from(new Set(list.filter(Boolean))),
      isExpiredBlob: false,
    };
  }

  if (rawUrl.startsWith('blob:')) {
    if (isLiveBlobUrl && !isLiveBlobUrl(rawUrl)) {
      return { candidates: [], isExpiredBlob: true };
    }
    return { candidates: [rawUrl], isExpiredBlob: false };
  }

  if (rawUrl) {
    return { candidates: [rawUrl], isExpiredBlob: false };
  }

  return { candidates: [], isExpiredBlob: false };
}

export interface SubtitleTrackCandidate {
  id: string;
  label: string;
  lang: string;
  source: 'embedded' | 'companion' | 'manual';
  content: string;
  isDefault?: boolean;
  isForced?: boolean;
}

function scoreSubtitleTrackPriority(track: SubtitleTrackCandidate): number {
  const isNative = track.id.startsWith('native-html5-');
  const isEmbedded = track.source === 'embedded';
  const isCompanion = track.source === 'companion';
  const isArabic =
    /(^|[\s._(-])(ar|ara|arabic)([\s._)-]|$)/i.test(track.lang || '') ||
    /عرب/i.test(track.label || '') ||
    /[\u0600-\u06FF]/.test((track.content || '').slice(0, 600));
  const hasRealContent = Boolean(track.content && track.content.trim().length > 0);

  let score = 0;
  if (isEmbedded && !isNative) score += 1000;
  else if (isEmbedded && isNative) score += 700;
  else if (isCompanion) score += 500;
  else score += 300;

  if (isArabic) score += 200;
  if (track.isDefault) score += 50;
  if (track.isForced) score += 20;
  if (hasRealContent) score += 40;
  return score;
}

/**
 * ترتيب مسارات الترجمة بأولوية حتمية: المدمجة العربية ← المدمجة الافتراضية ← أي مدمجة ← المصاحبة العربية ← بقية المسارات
 */
export function sortSubtitleTracksByPriority<T extends SubtitleTrackCandidate>(tracks: T[]): T[] {
  if (!Array.isArray(tracks) || tracks.length <= 1) return Array.isArray(tracks) ? [...tracks] : [];
  return [...tracks].sort((a, b) => scoreSubtitleTrackPriority(b) - scoreSubtitleTrackPriority(a));
}

/**
 * اختيار أفضل مسار ترجمة للتفعيل التلقائي الفوري عند تشغيل الفيديو بدون تدخل المستخدم
 */
export function selectPreferredSubtitleTrack<T extends SubtitleTrackCandidate>(
  tracks: T[]
): T | null {
  if (!Array.isArray(tracks) || tracks.length === 0) return null;
  const sorted = sortSubtitleTracksByPriority(tracks);
  return sorted[0] || null;
}

/**
 * حساب نافذة الصفحات النشطة في وضع التمرير المستمر لملفات PDF الضخمة (500+ صفحة) لمنع استنزاف ذاكرة الـ Canvas
 */
export function computeVirtualPdfPageRange(
  totalPages: number,
  anchorPage: number,
  buffer = 3
): { startPage: number; endPage: number } {
  const safeTotal = Math.max(0, Math.floor(Number(totalPages) || 0));
  if (safeTotal === 0) return { startPage: 1, endPage: 0 };
  const safeAnchor = Math.max(1, Math.min(safeTotal, Math.floor(Number(anchorPage) || 1)));
  const safeBuffer = Math.max(1, Math.min(12, Math.floor(Number(buffer) || 3)));
  return {
    startPage: Math.max(1, safeAnchor - safeBuffer),
    endPage: Math.min(safeTotal, safeAnchor + safeBuffer),
  };
}

export interface PdfPageViewportBox {
  pageNumber: number;
  top: number;
  bottom: number;
}

export interface PdfViewportSyncResult {
  activePage: number;
  visibleStartPage: number;
  visibleEndPage: number;
}

/**
 * تحديد الصفحة النشطة ونطاق الصفحات الظاهرة/المجاورة بناءً على التداخل العمودي بالبكسل
 * بدلاً من نسبة تقاطع IntersectionObserver التي تتوقف عن التحديث مع الصفحات المكبّرة (fitWidth) أو التمرير السريع
 */
export function selectVisiblePdfPageFromRects(
  viewportTop: number,
  viewportBottom: number,
  rects: PdfPageViewportBox[],
  preloadMarginPx = 600
): PdfViewportSyncResult | null {
  if (!Array.isArray(rects) || rects.length === 0) return null;
  const vpTop = Number(viewportTop);
  const vpBottom = Number(viewportBottom);
  if (!Number.isFinite(vpTop) || !Number.isFinite(vpBottom) || vpBottom <= vpTop) {
    return null;
  }

  const vpCenter = (vpTop + vpBottom) / 2;
  const margin = Math.max(0, Number(preloadMarginPx) || 0);
  const expandedTop = vpTop - margin;
  const expandedBottom = vpBottom + margin;

  let bestOverlap = 0;
  let bestOverlapDist = Infinity;
  let bestOverlapPage: number | null = null;
  let nearestPage = Math.max(1, Math.floor(Number(rects[0]?.pageNumber) || 1));
  let nearestDist = Infinity;

  let visibleMin = Infinity;
  let visibleMax = -Infinity;

  for (const box of rects) {
    const pageNum = Math.floor(Number(box.pageNumber) || 0);
    if (pageNum <= 0) continue;

    if (box.bottom >= expandedTop && box.top <= expandedBottom) {
      if (pageNum < visibleMin) visibleMin = pageNum;
      if (pageNum > visibleMax) visibleMax = pageNum;
    }

    const overlap = Math.max(0, Math.min(box.bottom, vpBottom) - Math.max(box.top, vpTop));
    const center = (box.top + box.bottom) / 2;
    const dist = Math.abs(center - vpCenter);

    if (
      overlap > bestOverlap + 1 ||
      (overlap > 0 && Math.abs(overlap - bestOverlap) <= 1 && dist < bestOverlapDist)
    ) {
      bestOverlap = overlap;
      bestOverlapDist = dist;
      bestOverlapPage = pageNum;
    }

    if (dist < nearestDist) {
      nearestDist = dist;
      nearestPage = pageNum;
    }
  }

  const activePage = bestOverlapPage ?? nearestPage;
  const visibleStartPage = Number.isFinite(visibleMin) ? visibleMin : activePage;
  const visibleEndPage = Number.isFinite(visibleMax)
    ? Math.max(visibleStartPage, visibleMax)
    : activePage;

  return {
    activePage,
    visibleStartPage,
    visibleEndPage,
  };
}

/**
 * دمج نافذة الصفحات الافتراضية حول الصفحة النشطة مع الصفحات الظاهرة فعلياً داخل مجال الرؤية
 * لضمان عدم بقاء أي صفحة ظاهرة على الشاشة كعنصر نائب فارغ أبداً مع ضبط استهلاك الذاكرة
 */
export function mergePdfRenderWindow(
  totalPages: number,
  activePage: number,
  visibleRange: { startPage: number; endPage: number } | null | undefined,
  buffer = 4,
  maxWindowPages = 18
): { startPage: number; endPage: number } {
  const virtualRange = computeVirtualPdfPageRange(totalPages, activePage, buffer);
  if (virtualRange.endPage < virtualRange.startPage) return virtualRange;

  const safeTotal = Math.max(1, Math.floor(Number(totalPages) || 0));
  const visStart = visibleRange
    ? Math.max(1, Math.min(safeTotal, Math.floor(Number(visibleRange.startPage) || activePage)))
    : virtualRange.startPage;
  const visEnd = visibleRange
    ? Math.max(visStart, Math.min(safeTotal, Math.floor(Number(visibleRange.endPage) || activePage)))
    : virtualRange.endPage;

  let startPage = Math.min(virtualRange.startPage, visStart);
  let endPage = Math.max(virtualRange.endPage, visEnd);

  const safeCap = Math.max(5, Math.floor(Number(maxWindowPages) || 18));
  if (endPage - startPage + 1 > safeCap) {
    const center = Math.max(
      1,
      Math.min(safeTotal, Math.floor(Number(activePage) || Math.round((visStart + visEnd) / 2)))
    );
    const half = Math.floor(safeCap / 2);
    startPage = Math.max(1, center - half);
    endPage = Math.min(safeTotal, startPage + safeCap - 1);
    startPage = Math.max(1, endPage - safeCap + 1);
  }

  return { startPage, endPage };
}

/**
 * توحيد بيانات آخر مقطع صوتي/قصيدة مشغّلة مع موضع التوقف الدقيق عند تحميل قاعدة البيانات
 */
export function normalizeLastAudioSession(raw: unknown): LastAudioSession | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id.trim() : '';
  const url = typeof r.url === 'string' ? r.url.trim() : '';
  const originalPath = typeof r.originalPath === 'string' ? r.originalPath.trim() : '';
  if (!id && !url && !originalPath) return undefined;

  const kind: 'music' | 'video' = r.kind === 'video' ? 'video' : 'music';
  const rawResume = Number(r.resumeTime);
  const resumeTime = Number.isFinite(rawResume) && rawResume > 0 ? Math.floor(rawResume) : 0;
  const rawDur = Number(r.durationSec);
  const durationSec = Number.isFinite(rawDur) && rawDur > 0 ? Math.floor(rawDur) : undefined;

  return {
    id: id || `audio-session-${Date.now()}`,
    kind,
    title: typeof r.title === 'string' && r.title.trim() ? r.title.trim() : 'مقطع صوتي',
    artist: typeof r.artist === 'string' && r.artist.trim() ? r.artist.trim() : 'مجلد الموسيقى',
    subtitle: typeof r.subtitle === 'string' && r.subtitle.trim() ? r.subtitle.trim() : undefined,
    url,
    originalPath: originalPath || undefined,
    coverUrl: typeof r.coverUrl === 'string' && r.coverUrl.trim() ? r.coverUrl.trim() : undefined,
    format: typeof r.format === 'string' && r.format.trim() ? r.format.trim() : undefined,
    resumeTime,
    durationSec,
    favorite: typeof r.favorite === 'boolean' ? r.favorite : undefined,
    updatedAt: typeof r.updatedAt === 'string' && r.updatedAt ? r.updatedAt : new Date().toISOString(),
  };
}

/**
 * تحديد ما إذا كان الملف داخل مجلد الموسيقى هو ملف فيديو (للاستماع الصوتي) أو ملف صوتي
 */
export function isAudioTrackVideoItem(
  track: Pick<AudioTrackItem, 'mediaKind' | 'fileName' | 'format'>
): boolean {
  if (track.mediaKind === 'video') return true;
  if (track.mediaKind === 'audio') return false;
  if (track.fileName && isSupportedVideoFile(track.fileName)) return true;
  const fmt = String(track.format || '').trim().toLowerCase();
  return fmt ? isSupportedVideoFile(`file.${fmt}`) : false;
}

/**
 * اختيار آخر مقطع استمع إليه المستخدم حصراً من مكتبة مجلد الموسيقى المختار (دون سحب أي فيديوهات من المسلسلات أو الألبوم)
 */
export function selectMusicLibraryContinueListeningItem(
  audioTracks: AudioTrackItem[],
  lastAudioTrackId?: string,
  lastAudioSession?: LastAudioSession
): {
  item: LastAudioSession;
  source: 'session' | 'lastTrack' | 'firstTrack';
} | null {
  const tracks = Array.isArray(audioTracks) ? audioTracks : [];
  if (tracks.length === 0) return null;

  const toSession = (
    track: AudioTrackItem,
    override?: { resumeTime?: number; durationSec?: number; updatedAt?: string }
  ): LastAudioSession => {
    const isVid = isAudioTrackVideoItem(track);
    const resumeTime = Math.max(
      0,
      Math.floor(
        override?.resumeTime && override.resumeTime > 0
          ? override.resumeTime
          : track.resumeTime || 0
      )
    );
    const durationSec =
      (override?.durationSec && override.durationSec > 0
        ? override.durationSec
        : track.durationSec) || undefined;
    return {
      id: track.id,
      kind: isVid ? 'video' : 'music',
      title: track.title,
      artist: track.artist || track.folder || 'مجلد الموسيقى',
      subtitle: track.folder,
      url: track.objectUrl,
      originalPath: track.originalPath,
      coverUrl:
        track.coverUrl ||
        (isVid
          ? buildAlbumVideoThumbUrl(track.objectUrl, track.originalPath, 420)
          : buildAudioCoverUrl(track.objectUrl, track.originalPath)) ||
        undefined,
      format: track.format,
      resumeTime,
      durationSec,
      favorite: track.favorite,
      updatedAt: override?.updatedAt || track.dateAdded || new Date().toISOString(),
    };
  };

  if (lastAudioSession) {
    const normPath = (lastAudioSession.originalPath || '').trim().toLowerCase();
    const normUrl = (lastAudioSession.url || '').trim();
    const matched = tracks.find(
      (t) =>
        (lastAudioSession.id && t.id === lastAudioSession.id) ||
        (normPath && (t.originalPath || '').trim().toLowerCase() === normPath) ||
        (normUrl && t.objectUrl === normUrl)
    );
    if (matched) {
      return {
        source: 'session',
        item: toSession(matched, {
          resumeTime: lastAudioSession.resumeTime,
          durationSec: lastAudioSession.durationSec,
          updatedAt: lastAudioSession.updatedAt,
        }),
      };
    }
  }

  if (lastAudioTrackId) {
    const byId = tracks.find((t) => t.id === lastAudioTrackId);
    if (byId) {
      return {
        source: 'lastTrack',
        item: toSession(byId),
      };
    }
  }

  const withResume = tracks.find((t) => (t.resumeTime || 0) > 0);
  const chosen = withResume || tracks[0];
  return {
    source: 'firstTrack',
    item: toSession(chosen),
  };
}

/**
 * اختيار آخر قصيدة/مقطع صوتي استمع إليه المستخدم مع موضع الاستئناف المحفوظ لعرضه فور فتح التطبيق
 */
export function selectContinueListeningItem(
  audioTracks: AudioTrackItem[],
  playedVideos: PlayedVideoEntry[],
  lastAudioTrackId?: string,
  lastAudioSession?: LastAudioSession
): {
  item: LastAudioSession;
  source: 'session' | 'lastTrack' | 'firstTrack' | 'firstVideo';
} | null {
  const tracks = Array.isArray(audioTracks) ? audioTracks : [];
  const videos = Array.isArray(playedVideos) ? playedVideos : [];

  const matchTrack = (id?: string, originalPath?: string, url?: string) => {
    const normPath = (originalPath || '').trim().toLowerCase();
    const normUrl = (url || '').trim();
    return tracks.find(
      (t) =>
        (id && t.id === id) ||
        (normPath && (t.originalPath || '').trim().toLowerCase() === normPath) ||
        (normUrl && t.objectUrl === normUrl)
    );
  };

  const matchVideo = (id?: string, originalPath?: string, url?: string) => {
    const normPath = (originalPath || '').trim().toLowerCase();
    const normUrl = (url || '').trim();
    return videos.find(
      (v) =>
        (id && v.id === id) ||
        (normPath && (v.originalPath || '').trim().toLowerCase() === normPath) ||
        (normUrl && v.url === normUrl)
    );
  };

  if (lastAudioSession) {
    if (lastAudioSession.kind === 'music') {
      const matched = matchTrack(
        lastAudioSession.id,
        lastAudioSession.originalPath,
        lastAudioSession.url
      );
      if (matched) {
        const resumeTime = Math.max(
          0,
          Math.floor(
            lastAudioSession.resumeTime > 0
              ? lastAudioSession.resumeTime
              : matched.resumeTime || 0
          )
        );
        const durationSec =
          (lastAudioSession.durationSec && lastAudioSession.durationSec > 0
            ? lastAudioSession.durationSec
            : matched.durationSec) || undefined;
        return {
          source: 'session',
          item: {
            id: matched.id,
            kind: 'music',
            title: matched.title,
            artist: matched.artist || matched.folder || lastAudioSession.artist || 'مجلد الموسيقى',
            subtitle: matched.folder || lastAudioSession.subtitle,
            url: matched.objectUrl || lastAudioSession.url,
            originalPath: matched.originalPath || lastAudioSession.originalPath,
            coverUrl:
              matched.coverUrl ||
              lastAudioSession.coverUrl ||
              buildAudioCoverUrl(matched.objectUrl, matched.originalPath) ||
              undefined,
            format: matched.format || lastAudioSession.format,
            resumeTime,
            durationSec,
            favorite: matched.favorite,
            updatedAt: lastAudioSession.updatedAt,
          },
        };
      }
    } else {
      const matchedVid = matchVideo(
        lastAudioSession.id,
        lastAudioSession.originalPath,
        lastAudioSession.url
      );
      if (matchedVid) {
        const resumeTime = Math.max(
          0,
          Math.floor(
            lastAudioSession.resumeTime > 0
              ? lastAudioSession.resumeTime
              : matchedVid.resumeTime || 0
          )
        );
        const durationSec =
          (lastAudioSession.durationSec && lastAudioSession.durationSec > 0
            ? lastAudioSession.durationSec
            : matchedVid.durationSec) || undefined;
        return {
          source: 'session',
          item: {
            id: matchedVid.id,
            kind: 'video',
            title: matchedVid.title,
            artist:
              lastAudioSession.artist ||
              (matchedVid.sourceType === 'series' ? 'استماع من المسلسلات' : 'فيديو مشغّل'),
            subtitle: matchedVid.showName || lastAudioSession.subtitle,
            url: matchedVid.url || lastAudioSession.url,
            originalPath: matchedVid.originalPath || lastAudioSession.originalPath,
            coverUrl:
              matchedVid.coverUrl ||
              lastAudioSession.coverUrl ||
              buildAlbumVideoThumbUrl(matchedVid.url, matchedVid.originalPath, 420) ||
              undefined,
            format: lastAudioSession.format || 'صوت فيديو',
            resumeTime,
            durationSec,
            favorite: matchedVid.favorite,
            updatedAt: lastAudioSession.updatedAt,
          },
        };
      }
    }

    if (lastAudioSession.url || lastAudioSession.originalPath) {
      return {
        source: 'session',
        item: lastAudioSession,
      };
    }
  }

  if (lastAudioTrackId) {
    const byId = tracks.find((t) => t.id === lastAudioTrackId);
    if (byId) {
      return {
        source: 'lastTrack',
        item: {
          id: byId.id,
          kind: 'music',
          title: byId.title,
          artist: byId.artist || byId.folder || 'مجلد الموسيقى',
          subtitle: byId.folder,
          url: byId.objectUrl,
          originalPath: byId.originalPath,
          coverUrl:
            byId.coverUrl || buildAudioCoverUrl(byId.objectUrl, byId.originalPath) || undefined,
          format: byId.format,
          resumeTime: Math.max(0, Math.floor(byId.resumeTime || 0)),
          durationSec: byId.durationSec,
          favorite: byId.favorite,
          updatedAt: byId.dateAdded || new Date().toISOString(),
        },
      };
    }
  }

  if (tracks.length > 0) {
    const withResume = tracks.find((t) => (t.resumeTime || 0) > 0);
    const chosen = withResume || tracks[0];
    return {
      source: 'firstTrack',
      item: {
        id: chosen.id,
        kind: 'music',
        title: chosen.title,
        artist: chosen.artist || chosen.folder || 'مجلد الموسيقى',
        subtitle: chosen.folder,
        url: chosen.objectUrl,
        originalPath: chosen.originalPath,
        coverUrl:
          chosen.coverUrl || buildAudioCoverUrl(chosen.objectUrl, chosen.originalPath) || undefined,
        format: chosen.format,
        resumeTime: Math.max(0, Math.floor(chosen.resumeTime || 0)),
        durationSec: chosen.durationSec,
        favorite: chosen.favorite,
        updatedAt: chosen.dateAdded || new Date().toISOString(),
      },
    };
  }

  if (videos.length > 0) {
    const firstVid = videos[0];
    return {
      source: 'firstVideo',
      item: {
        id: firstVid.id,
        kind: 'video',
        title: firstVid.title,
        artist: firstVid.sourceType === 'series' ? 'استماع من المسلسلات' : 'فيديو مشغّل',
        subtitle: firstVid.showName,
        url: firstVid.url,
        originalPath: firstVid.originalPath,
        coverUrl:
          firstVid.coverUrl ||
          buildAlbumVideoThumbUrl(firstVid.url, firstVid.originalPath, 420) ||
          undefined,
        format: 'صوت فيديو',
        resumeTime: Math.max(0, Math.floor(firstVid.resumeTime || 0)),
        durationSec: firstVid.durationSec,
        favorite: firstVid.favorite,
        updatedAt: firstVid.playedAt || new Date().toISOString(),
      },
    };
  }

  return null;
}

/**
 * تحديث قاعدة البيانات بآخر مقطع صوتي مشغّل وموضع الاستماع بدقة (مع تحديث العنصر المطابق داخل القائمة)
 */
export function applyAudioProgressToDatabase(
  db: NexusDatabase,
  payload: {
    item: {
      id: string;
      kind: 'music' | 'video';
      title: string;
      artist: string;
      subtitle?: string;
      url: string;
      originalPath?: string;
      coverUrl?: string;
      format?: string;
      durationSec?: number;
      favorite?: boolean;
    };
    currentTime: number;
    durationSec?: number;
    updatedAt?: string;
  }
): NexusDatabase {
  const { item } = payload;
  const safeSec =
    Number.isFinite(payload.currentTime) && payload.currentTime >= 0
      ? Math.floor(payload.currentTime)
      : 0;
  const rawDur =
    Number.isFinite(payload.durationSec) && (payload.durationSec || 0) > 0
      ? Math.floor(payload.durationSec || 0)
      : Number.isFinite(item.durationSec) && (item.durationSec || 0) > 0
      ? Math.floor(item.durationSec || 0)
      : db.lastAudioSession?.id === item.id
      ? db.lastAudioSession.durationSec
      : undefined;

  const normPath = (item.originalPath || '').trim().toLowerCase();
  const normUrl = (item.url || '').trim();

  const nextSession: LastAudioSession = {
    id: item.id,
    kind: item.kind,
    title: item.title,
    artist: item.artist,
    subtitle: item.subtitle,
    url: item.url,
    originalPath: item.originalPath,
    coverUrl: item.coverUrl,
    format: item.format,
    resumeTime: safeSec,
    durationSec: rawDur,
    favorite: item.favorite,
    updatedAt: payload.updatedAt || new Date().toISOString(),
  };

  let tracksChanged = false;
  let matchedLibraryTrackId: string | undefined;
  const nextTracks = Array.isArray(db.audioTracks)
    ? db.audioTracks.map((tr) => {
        const matches =
          tr.id === item.id ||
          (normPath && (tr.originalPath || '').trim().toLowerCase() === normPath) ||
          (normUrl && tr.objectUrl === normUrl);
        if (!matches) return tr;
        matchedLibraryTrackId = tr.id;
        const nextDur = rawDur && rawDur > 0 ? rawDur : tr.durationSec;
        if ((tr.resumeTime || 0) === safeSec && tr.durationSec === nextDur) {
          return tr;
        }
        tracksChanged = true;
        return {
          ...tr,
          resumeTime: safeSec,
          durationSec: nextDur,
        };
      })
    : db.audioTracks;

  let videosChanged = false;
  const nextVideos =
    item.kind === 'video' && Array.isArray(db.playedVideoHistory)
      ? db.playedVideoHistory.map((pv) => {
          const matches =
            pv.id === item.id ||
            (normPath && (pv.originalPath || '').trim().toLowerCase() === normPath) ||
            (normUrl && pv.url === normUrl);
          if (!matches) return pv;
          const nextDur = rawDur && rawDur > 0 ? rawDur : pv.durationSec;
          if ((pv.resumeTime || 0) === safeSec && pv.durationSec === nextDur) {
            return pv;
          }
          videosChanged = true;
          return {
            ...pv,
            resumeTime: safeSec,
            durationSec: nextDur,
          };
        })
      : db.playedVideoHistory;

  const prevSession = db.lastAudioSession;
  const sessionUnchanged =
    prevSession &&
    prevSession.id === nextSession.id &&
    prevSession.kind === nextSession.kind &&
    prevSession.resumeTime === nextSession.resumeTime &&
    prevSession.durationSec === nextSession.durationSec &&
    prevSession.title === nextSession.title &&
    prevSession.coverUrl === nextSession.coverUrl;

  const nextLastTrackId =
    item.kind === 'music'
      ? item.id
      : matchedLibraryTrackId || db.lastAudioTrackId;
  if (
    sessionUnchanged &&
    !tracksChanged &&
    !videosChanged &&
    db.lastAudioTrackId === nextLastTrackId
  ) {
    return db;
  }

  return {
    ...db,
    lastAudioTrackId: nextLastTrackId,
    lastAudioSession: nextSession,
    audioTracks: tracksChanged ? nextTracks : db.audioTracks,
    playedVideoHistory: videosChanged ? nextVideos : db.playedVideoHistory,
  };
}

/**
 * تنسيق الوقت للمشغّل السينمائي بصيغة MM:SS أو H:MM:SS
 */
export function formatPlayerTimecode(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * تنسيق المدة في أقصى يمين شريط الفيديو: إما المدة الكلية أو الوقت المتبقي مسبوقاً بإشارة (-)
 */
export function formatPlayerDurationLabel(
  currentSec: number,
  durationSec: number,
  showRemaining: boolean
): string {
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  const safeCurrent = Number.isFinite(currentSec) && currentSec > 0 ? currentSec : 0;
  if (!showRemaining) {
    return formatPlayerTimecode(safeDuration);
  }
  const remaining = Math.max(0, safeDuration - safeCurrent);
  return `-${formatPlayerTimecode(remaining)}`;
}

/**
 * تحديد منطقة الإيماءة العمودية (أسلوب MX Player): النصف الأيمن للصوت والنصف الأيسر للإضاءة
 */
export function resolvePlayerSideZone(
  clientX: number,
  rectLeft: number,
  rectWidth: number
): 'brightness' | 'volume' {
  if (!Number.isFinite(rectWidth) || rectWidth <= 0) return 'volume';
  const ratio = (clientX - rectLeft) / rectWidth;
  return ratio < 0.5 ? 'brightness' : 'volume';
}

/**
 * حساب قيمة الصوت (0..100) أو السطوع (15..100 بحد أقصى 100%) بعد حركة التمرير أو السحب العمودي
 */
export function computePlayerGestureAdjustment(
  zone: 'volume' | 'brightness',
  currentValue: number,
  deltaSteps: number
): number {
  const stepSize = 5;
  const raw = Math.round(currentValue + deltaSteps * stepSize);
  if (zone === 'volume') {
    return Math.max(0, Math.min(100, raw));
  }
  return Math.max(15, Math.min(100, raw));
}

export type PlayerKeyboardAction =
  | 'toggle-play'
  | 'seek-forward'
  | 'seek-backward'
  | 'next-episode'
  | 'prev-episode'
  | 'volume-up'
  | 'volume-down'
  | 'toggle-fullscreen'
  | 'toggle-mute'
  | 'speed-up'
  | 'speed-down'
  | 'toggle-subtitles'
  | 'delete-media'
  | 'none';

/**
 * تحليل اختصارات لوحة المفاتيح للمشغّل السينمائي (بما فيها Ctrl+سهم للحلقات والأسهم للتقديم والصوت وزر Delete لحذف فيديوهات الألبوم)
 */
export function resolvePlayerKeyboardAction(params: {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  hasNext?: boolean;
  hasPrev?: boolean;
  canDeleteMedia?: boolean;
  galleryNavMode?: boolean;
}): PlayerKeyboardAction {
  const keyLower = (params.key || '').toLowerCase();
  const code = params.code || '';
  const hasCtrl = Boolean(params.ctrlKey || params.metaKey);

  if (
    params.canDeleteMedia &&
    !hasCtrl &&
    !params.shiftKey &&
    !params.altKey &&
    (params.key === 'Delete' || code === 'Delete')
  ) {
    return 'delete-media';
  }

  // In Album gallery mode, plain ArrowRight / ArrowLeft steps cleanly between adjacent photos & videos (RTL order)
  if (params.galleryNavMode && !hasCtrl && !params.shiftKey && !params.altKey) {
    if (params.key === 'ArrowRight') {
      return params.hasPrev ? 'prev-episode' : 'none';
    }
    if (params.key === 'ArrowLeft') {
      return params.hasNext ? 'next-episode' : 'none';
    }
  }

  if (hasCtrl && params.key === 'ArrowRight') {
    return params.hasNext ? 'next-episode' : 'none';
  }
  if (hasCtrl && params.key === 'ArrowLeft') {
    return params.hasPrev ? 'prev-episode' : 'none';
  }

  if (params.key === ' ' || code === 'Space' || keyLower === 'k' || code === 'KeyK') {
    return 'toggle-play';
  }
  if (params.key === 'ArrowRight' || keyLower === 'l' || code === 'KeyL') {
    return 'seek-forward';
  }
  if (params.key === 'ArrowLeft' || keyLower === 'j' || code === 'KeyJ') {
    return 'seek-backward';
  }
  if (params.key === 'ArrowUp') {
    return 'volume-up';
  }
  if (params.key === 'ArrowDown') {
    return 'volume-down';
  }
  if (keyLower === 'f' || code === 'KeyF') {
    return 'toggle-fullscreen';
  }
  if (keyLower === 'm' || code === 'KeyM') {
    return 'toggle-mute';
  }
  if (params.key === ']' || code === 'BracketRight') {
    return 'speed-up';
  }
  if (params.key === '[' || code === 'BracketLeft') {
    return 'speed-down';
  }
  if (keyLower === 'c' || code === 'KeyC') {
    return 'toggle-subtitles';
  }
  return 'none';
}

export const PLAYER_SEEK_STEP_SECONDS = 5;

/**
 * تحديد نتيجة تبديل التشغيل/الإيقاف المؤقت (Space أو زر التشغيل):
 * - بدون أي نص "إيقاف مؤقت" أو "تشغيل" (أيقونة فقط في المنتصف)
 * - الضغط على Space لا يُظهر شريط التحكم أبداً (ولا يظهر الشريط إلا بتحريك الماوس)
 */
export function resolvePlayerPlayToggleOutcome(params: {
  isPaused: boolean;
  source: 'keyboard' | 'button';
  currentShowControls: boolean;
  hasActivePopover: boolean;
}): {
  nextAction: 'play' | 'pause';
  flashType: 'play' | 'pause';
  flashLabel: string;
  nextShowControls: boolean;
} {
  const nextAction = params.isPaused ? 'play' : 'pause';
  const nextShowControls =
    params.source === 'keyboard'
      ? params.hasActivePopover
        ? params.currentShowControls
        : false
      : params.currentShowControls;

  return {
    nextAction,
    flashType: nextAction,
    flashLabel: '',
    nextShowControls,
  };
}

/**
 * تنسيق نص وميض التقديم والتأخير السريع بالثواني
 */
export function formatSeekFlashLabel(deltaSeconds: number): string {
  const abs = Math.abs(Math.round(deltaSeconds));
  const unit = abs >= 3 && abs <= 10 ? 'ثوانٍ' : 'ثانية';
  return deltaSeconds > 0 ? `+${abs} ${unit}` : `-${abs} ${unit}`;
}


/* ============================================================================
 * PRO PHOTO VIEWER, CURSOR-TARGETED PIXEL ZOOM, INFO & EDITOR PURE HELPERS
 * ============================================================================ */

export interface PhotoZoomState {
  scale: number;
  panX: number;
  panY: number;
}

/**
 * تكبير وتصغير الصورة باتجاه موضع مؤشّر الماوس بدقة رياضية حتى مستوى البكسلات (1x..32x)
 * حيث تبقى النقطة الواقعة تحت المؤشر ثابتة تماماً أثناء التمرير.
 */
export function computeCursorZoomTransform(
  current: PhotoZoomState,
  cursorOffsetX: number,
  cursorOffsetY: number,
  zoomFactor: number,
  minScale = 1,
  maxScale = 32
): PhotoZoomState {
  const safeScale = Number.isFinite(current.scale) && current.scale > 0 ? current.scale : 1;
  const safePanX = Number.isFinite(current.panX) ? current.panX : 0;
  const safePanY = Number.isFinite(current.panY) ? current.panY : 0;
  const safeFactor = Number.isFinite(zoomFactor) && zoomFactor > 0 ? zoomFactor : 1;

  const rawNextScale = safeScale * safeFactor;
  const nextScale = Math.max(minScale, Math.min(maxScale, Number(rawNextScale.toFixed(4))));

  if (nextScale <= minScale + 0.001) {
    return { scale: minScale, panX: 0, panY: 0 };
  }

  const ratio = nextScale / safeScale;
  const nextPanX = cursorOffsetX - (cursorOffsetX - safePanX) * ratio;
  const nextPanY = cursorOffsetY - (cursorOffsetY - safePanY) * ratio;

  return {
    scale: nextScale,
    panX: Number(nextPanX.toFixed(2)),
    panY: Number(nextPanY.toFixed(2)),
  };
}

export type PhotoCropPresetId = 'free' | 'original' | '1:1' | '4:3' | '3:4' | '16:9' | '9:16' | 'a4';

export interface PhotoCropRect {
  /** Normalized 0..1 coordinates relative to displayed image */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * حساب مستطيل القص الممركز (0..1) وفقاً لنسبة الأبعاد المختارة وأبعاد الصورة الأصلية
 */
export function computeAspectCropBox(
  imgWidth: number,
  imgHeight: number,
  preset: PhotoCropPresetId
): PhotoCropRect {
  if (!Number.isFinite(imgWidth) || !Number.isFinite(imgHeight) || imgWidth <= 0 || imgHeight <= 0) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }
  if (preset === 'free' || preset === 'original') {
    return { x: 0, y: 0, width: 1, height: 1 };
  }
  const targetRatioMap: Record<Exclude<PhotoCropPresetId, 'free' | 'original'>, number> = {
    '1:1': 1,
    '4:3': 4 / 3,
    '3:4': 3 / 4,
    '16:9': 16 / 9,
    '9:16': 9 / 16,
    a4: 210 / 297,
  };
  const targetRatio = targetRatioMap[preset];
  const imgRatio = imgWidth / imgHeight;

  let normW = 1;
  let normH = 1;
  if (imgRatio > targetRatio) {
    // Image is wider than target aspect -> constrain width
    normW = targetRatio / imgRatio;
    normH = 1;
  } else {
    // Image is taller than target aspect -> constrain height
    normW = 1;
    normH = imgRatio / targetRatio;
  }

  normW = Math.max(0.05, Math.min(1, Number(normW.toFixed(4))));
  normH = Math.max(0.05, Math.min(1, Number(normH.toFixed(4))));
  return {
    x: Number(((1 - normW) / 2).toFixed(4)),
    y: Number(((1 - normH) / 2).toFixed(4)),
    width: normW,
    height: normH,
  };
}

export interface PhotoEditorAdjustments {
  brightness: number; // 20..180 (default 100)
  contrast: number; // 20..200 (default 100)
  saturation: number; // 0..200 (default 100)
  warmth: number; // 0..100 (default 0)
  exposure: number; // 50..150 (default 100)
}

export const DEFAULT_PHOTO_ADJUSTMENTS: PhotoEditorAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  exposure: 100,
};

export function buildEditedPhotoFilterCss(adj: PhotoEditorAdjustments): string {
  const effectiveBrightness = Math.max(
    10,
    Math.min(250, Math.round((adj.brightness * adj.exposure) / 100))
  );
  const contrast = Math.max(10, Math.min(250, Math.round(adj.contrast)));
  const saturation = Math.max(0, Math.min(250, Math.round(adj.saturation)));
  const warmth = Math.max(0, Math.min(100, Math.round(adj.warmth)));
  const parts = [
    `brightness(${effectiveBrightness}%)`,
    `contrast(${contrast}%)`,
    `saturate(${saturation}%)`,
  ];
  if (warmth > 0) {
    parts.push(`sepia(${Math.round(warmth * 0.45)}%)`);
  }
  return parts.join(' ');
}

export function formatPhotoMegapixelsAndRatio(
  width: number,
  height: number
): {
  megapixels: string;
  aspectRatioLabel: string;
  orientation: 'أفقي' | 'عمودي' | 'مربع';
} {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { megapixels: '—', aspectRatioLabel: '—', orientation: 'مربع' };
  }
  const mp = (width * height) / 1_000_000;
  const megapixels = mp >= 0.1 ? `${mp.toFixed(1)} MP` : `${Math.round(width * height).toLocaleString('en-US')} px`;

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const wInt = Math.round(width);
  const hInt = Math.round(height);
  const d = gcd(wInt, hInt) || 1;
  const rw = Math.round(wInt / d);
  const rh = Math.round(hInt / d);

  let aspectRatioLabel = `${rw}:${rh}`;
  if (rw > 25 || rh > 25) {
    const ratio = wInt / hInt;
    const known: Array<[number, string]> = [
      [16 / 9, '16:9'],
      [9 / 16, '9:16'],
      [4 / 3, '4:3'],
      [3 / 4, '3:4'],
      [3 / 2, '3:2'],
      [2 / 3, '2:3'],
      [1, '1:1'],
      [21 / 9, '21:9'],
      [5 / 4, '5:4'],
      [4 / 5, '4:5'],
    ];
    const match = known.find(([r]) => Math.abs(r - ratio) < 0.035);
    aspectRatioLabel = match ? match[1] : `${ratio.toFixed(2)}:1`;
  }

  const orientation: 'أفقي' | 'عمودي' | 'مربع' =
    Math.abs(wInt - hInt) <= 4 ? 'مربع' : wInt > hInt ? 'أفقي' : 'عمودي';

  return { megapixels, aspectRatioLabel, orientation };
}

export function formatBytesDetailed(bytes: number): {
  readable: string;
  exactBytes: string;
} {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return { readable: '—', exactBytes: '0' };
  }
  const exactBytes = Math.round(bytes).toLocaleString('en-US');
  if (bytes < 1024) return { readable: `${Math.round(bytes)} B`, exactBytes };
  if (bytes < 1024 * 1024) return { readable: `${(bytes / 1024).toFixed(1)} KB`, exactBytes };
  if (bytes < 1024 * 1024 * 1024) {
    return { readable: `${(bytes / (1024 * 1024)).toFixed(2)} MB`, exactBytes };
  }
  return { readable: `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`, exactBytes };
}

export const DEFAULT_DESKTOP_SHELL_CONFIG: DesktopShellConfig = {
  enabled: true,
  transparentWidgets: true,
  stayAboveTaskbar: true,
  hideFromTaskbar: true,
  syncWindowsWallpaper: true,
  launchOnStartup: false,
  widgetOpacity: 0.34,
};

/**
 * تطبيع إعدادات وضع نظام سطح المكتب (Windows Desktop OS Layer) مع قيم آمنة ومقيدة
 */
export function normalizeDesktopShellConfig(
  raw?: Partial<DesktopShellConfig> | Record<string, unknown> | null
): DesktopShellConfig {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const readBool = (camelKey: string, snakeKey: string, fallback: boolean): boolean => {
    const val = src[camelKey] !== undefined ? src[camelKey] : src[snakeKey];
    if (typeof val === 'boolean') return val;
    return fallback;
  };
  const rawOpacity =
    src.widgetOpacity !== undefined ? src.widgetOpacity : src.desktop_widget_opacity;
  const parsedOpacity = Number(rawOpacity);
  const widgetOpacity = Number.isFinite(parsedOpacity)
    ? Math.max(0.14, Math.min(0.78, Number(parsedOpacity.toFixed(2))))
    : DEFAULT_DESKTOP_SHELL_CONFIG.widgetOpacity;

  return {
    enabled: readBool('enabled', 'desktop_shell_mode', DEFAULT_DESKTOP_SHELL_CONFIG.enabled),
    transparentWidgets: readBool(
      'transparentWidgets',
      'desktop_transparent',
      DEFAULT_DESKTOP_SHELL_CONFIG.transparentWidgets
    ),
    stayAboveTaskbar: readBool(
      'stayAboveTaskbar',
      'desktop_stay_above_taskbar',
      DEFAULT_DESKTOP_SHELL_CONFIG.stayAboveTaskbar
    ),
    hideFromTaskbar: readBool(
      'hideFromTaskbar',
      'desktop_hide_from_taskbar',
      DEFAULT_DESKTOP_SHELL_CONFIG.hideFromTaskbar
    ),
    syncWindowsWallpaper: readBool(
      'syncWindowsWallpaper',
      'desktop_sync_wallpaper',
      DEFAULT_DESKTOP_SHELL_CONFIG.syncWindowsWallpaper
    ),
    launchOnStartup: readBool(
      'launchOnStartup',
      'launch_on_startup',
      DEFAULT_DESKTOP_SHELL_CONFIG.launchOnStartup
    ),
    widgetOpacity,
  };
}

/**
 * تحديد طبقة نافذة نظام التشغيل تلقائياً:
 * - على الصفحة الرئيسية (HOME) بدون نوافذ مكبّرة أو مشغّل أو نوافذ منبثقة -> تبقى مدمجة في طبقة سطح المكتب (desktop)
 * - عند فتح أي وحدة كاملة (ملاحظات، مكتبة، فيديو، ألبوم، إعدادات) -> ترتفع للواجهة الأمامية (foreground)
 */
export function resolveDesktopWindowLayer(state: {
  desktopShellEnabled: boolean;
  activeNavTab: string;
  hasMaximizedWindow: boolean;
  hasFullscreenMedia: boolean;
  hasPhotoLightbox: boolean;
  hasModalOpen: boolean;
}): 'desktop' | 'foreground' {
  if (!state.desktopShellEnabled) return 'foreground';
  if (
    state.activeNavTab !== 'HOME' ||
    state.hasMaximizedWindow ||
    state.hasFullscreenMedia ||
    state.hasPhotoLightbox ||
    state.hasModalOpen
  ) {
    return 'foreground';
  }
  return 'desktop';
}

/**
 * حساب ألوان الزجاج الشفاف لبطاقات سطح المكتب حتى تظهر خلفية الويندوز بوضوح مع الحفاظ على تباين القراءة
 */
export function computeDesktopShellGlassTokens(
  widgetOpacity = 0.34,
  blurPx = 22
): {
  glassBg: string;
  glassHoverBg: string;
  glassBorder: string;
  glassHighlight: string;
  innerBg: string;
  blurPx: number;
} {
  const safeAlpha = Number.isFinite(widgetOpacity)
    ? Math.max(0.14, Math.min(0.78, widgetOpacity))
    : 0.34;
  const hoverAlpha = Math.min(0.84, safeAlpha + 0.1);
  const innerAlpha = Math.max(0.16, Math.min(0.58, safeAlpha * 0.78));
  const safeBlur = Number.isFinite(blurPx) ? Math.max(10, Math.min(30, Math.round(blurPx))) : 22;

  return {
    glassBg: `rgba(18, 22, 30, ${safeAlpha.toFixed(2)})`,
    glassHoverBg: `rgba(24, 30, 40, ${hoverAlpha.toFixed(2)})`,
    glassBorder: 'rgba(255, 255, 255, 0.20)',
    glassHighlight: 'rgba(255, 255, 255, 0.34)',
    innerBg: `rgba(12, 16, 24, ${innerAlpha.toFixed(2)})`,
    blurPx: safeBlur,
  };
}

/**
 * حساب وتدقيق حدود مساحة العمل فوق شريط مهام ويندوز (WorkArea) بدون تغطية الـ Taskbar
 */
export function computeWorkAreaBounds(
  workArea?: Partial<{
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
  }> | null,
  fallback: { width: number; height: number } = { width: 1440, height: 860 }
): DesktopShellWorkArea {
  const safeFallbackW = Math.max(800, Math.round(fallback.width || 1440));
  const safeFallbackH = Math.max(500, Math.round(fallback.height || 860));
  if (!workArea || typeof workArea !== 'object') {
    return { left: 0, top: 0, width: safeFallbackW, height: safeFallbackH };
  }
  const left = Number.isFinite(workArea.left) ? Math.round(workArea.left as number) : 0;
  const top = Number.isFinite(workArea.top) ? Math.round(workArea.top as number) : 0;
  const rawW =
    Number.isFinite(workArea.width)
      ? (workArea.width as number)
      : Number.isFinite(workArea.right)
        ? (workArea.right as number) - left
        : safeFallbackW;
  const rawH =
    Number.isFinite(workArea.height)
      ? (workArea.height as number)
      : Number.isFinite(workArea.bottom)
        ? (workArea.bottom as number) - top
        : safeFallbackH;

  return {
    left,
    top,
    width: Math.max(800, Math.round(rawW)),
    height: Math.max(500, Math.round(rawH)),
  };
}

export type ExternalMediaKind = 'image' | 'video' | 'audio';

export interface ExternalMediaSiblingItem {
  id: string;
  title: string;
  filePath: string;
  url: string;
  folder: string;
  extension: string;
  dateAdded: string;
  year: string;
  sizeBytes?: number;
}

export interface ExternalMediaOpenEvent {
  id: string;
  kind: ExternalMediaKind;
  filePath: string;
  title: string;
  folder: string;
  url: string;
  extension: string;
  siblings: ExternalMediaSiblingItem[];
  activeIndex: number;
  receivedAt?: number;
}

/**
 * تصنيف مسار ملف وسائط مفتوح من مستكشف الملفات (صورة / فيديو / صوت) لتوجيهه للمشغّل المدمج المناسب
 */
export function classifyExternalMediaPath(filePath?: string): ExternalMediaKind | null {
  const cleaned = String(filePath || '').trim();
  if (!cleaned) return null;
  if (isSupportedImageFile(cleaned)) return 'image';
  if (isSupportedVideoFile(cleaned)) return 'video';
  if (isSupportedAudioFile(cleaned)) return 'audio';
  return null;
}

/**
 * حساب الفهرس التالي/السابق لقائمة الملفات المجاورة في نفس المجلد بشكل دائري آمن
 */
export function stepExternalSiblingIndex(
  total: number,
  currentIndex: number,
  delta: -1 | 1
): number {
  if (!Number.isFinite(total) || total <= 0) return -1;
  if (total === 1) return 0;
  const safeIdx = Number.isFinite(currentIndex) && currentIndex >= 0 ? currentIndex % total : 0;
  return (safeIdx + delta + total) % total;
}

/**
 * تحويل عنصر صورة مفتوح من النظام إلى MediaItem جاهز للعرض والتعديل في NexusPhotoViewer
 */
export function toExternalPhotoMediaItem(entry: ExternalMediaSiblingItem): MediaItem {
  const bytes = Number(entry.sizeBytes || 0);
  const sizeLabel =
    bytes > 0
      ? bytes >= 1024 * 1024
        ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.max(1, Math.round(bytes / 1024))} KB`
      : '';
  const url = entry.url || `/api/local-file?path=${encodeURIComponent(entry.filePath)}`;
  return {
    id: entry.id || `ext-img-${entry.filePath}`,
    title: entry.title || 'صورة',
    mediaType: 'image',
    dataUrl: url,
    originalPath: entry.filePath,
    fileSize: sizeLabel,
    dateTaken: entry.dateAdded || '',
    year: entry.year || '',
    place: entry.folder || '',
    virtualAlbums: [],
    resolution: '',
    tags: [],
    notes: '',
    palette: [],
    folder: entry.folder || '',
    thumbnailUrl: buildAlbumImageThumbUrl(url, entry.filePath, 420) || url,
  };
}

/**
 * حساب نسبة التقدم الدقيقة في الكتاب بناءً على الصفحة الحالية وإجمالي الصفحات
 */
export function computeBookProgressPercent(
  book: Pick<BookItem, 'currentPage' | 'totalPages' | 'progress' | 'status'> | null | undefined
): number {
  if (!book) return 0;
  const totalPages = Number(book.totalPages) || 0;
  const currentPage = Number(book.currentPage) || 0;
  const fallbackProgress = Math.max(0, Math.min(100, Number(book.progress) || 0));

  if (totalPages > 1 && currentPage > 0) {
    const clampedPage = Math.max(0, Math.min(totalPages, currentPage));
    return Math.round(((clampedPage / totalPages) * 100) * 100) / 100;
  }
  if (totalPages === 1) {
    if (book.status === 'Completed' || fallbackProgress >= 100) return 100;
    return fallbackProgress;
  }
  return fallbackProgress;
}

/**
 * حساب نسبة التقدم الدقيقة داخل الحلقة الحالية بناءً على موضع التوقف (resumeTime) ومدة الحلقة (durationSec)
 */
export function computeEpisodeProgressPercent(
  episode: Pick<TvEpisode, 'resumeTime' | 'durationSec' | 'watched'> | null | undefined,
  fallbackDurationSec?: number
): number {
  if (!episode) return 0;
  const dur =
    typeof episode.durationSec === 'number' && Number.isFinite(episode.durationSec) && episode.durationSec > 0
      ? episode.durationSec
      : typeof fallbackDurationSec === 'number' && Number.isFinite(fallbackDurationSec) && fallbackDurationSec > 0
      ? fallbackDurationSec
      : 0;
  const pos = Math.max(0, Number(episode.resumeTime) || 0);

  if (dur > 0 && pos > 0) {
    return Math.min(100, Math.max(0, Math.round(((pos / dur) * 100) * 100) / 100));
  }
  if (episode.watched) return 100;
  return 0;
}

/**
 * حساب نسبة التقدم الدقيقة للمقطع الصوتي بناءً على الموضع الحالي والمدة الإجمالية
 */
export function computeAudioProgressPercent(
  currentTimeSec?: number,
  durationSec?: number
): number {
  const dur = Number(durationSec) || 0;
  const pos = Math.max(0, Number(currentTimeSec) || 0);
  if (dur <= 0 || pos <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round(((pos / dur) * 100) * 100) / 100));
}

export interface AutoFullscreenPlan {
  shouldEnterFullscreen: boolean;
  enteredAutomatically: boolean;
}

/**
 * تحديد ما إذا كان يجب الدخول تلقائياً لوضع ملء الشاشة عند فتح إكمال المشاهدة
 */
export function planAutoFullscreenOnOpen(wasAlreadyFullscreen: boolean): AutoFullscreenPlan {
  if (wasAlreadyFullscreen) {
    return { shouldEnterFullscreen: false, enteredAutomatically: false };
  }
  return { shouldEnterFullscreen: true, enteredAutomatically: true };
}

/**
 * تحديد ما إذا كان يجب الخروج من وضع ملء الشاشة عند إغلاق المشغل
 * (فقط إذا كان المشغل هو من فعّل ملء الشاشة تلقائياً وما زالت مفعّلة)
 */
export function shouldExitFullscreenOnPlayerClose(
  enteredAutomatically: boolean | undefined,
  isCurrentlyFullscreen: boolean
): boolean {
  return Boolean(enteredAutomatically && isCurrentlyFullscreen);
}

/**
 * تحديد ما إذا كانت النافذة تفتح تلقائياً بوضع ملء الشاشة الكامل (مثل نافذة الكتب)
 */
export function shouldAutoFullscreenWindow(windowId: string | null | undefined): boolean {
  return windowId === 'win-library';
}

/**
 * تحديد ما إذا كان فتح عنصر من الألبوم يجب أن يفتح مباشرة في مشغل السينما كامل الشاشة
 */
export function shouldAlbumItemOpenFullscreenModal(
  mediaType: 'image' | 'video' | string | null | undefined,
  hasFullscreenHandler: boolean
): boolean {
  return mediaType === 'video' && Boolean(hasFullscreenHandler);
}

/**
 * التحقق مما إذا كان يُسمح لمحرك الصوت بالاستمرار في التشغيل بعد اكتمال وعد play() غير المتزامن
 * (يمنع تشغيل الصوت في الخلفية إذا تم إيقافه أو فتح فيديو سينمائي أو تغيير المقطع أثناء التحميل)
 */
export function shouldAudioEngineContinueAfterAsyncLoad(params: {
  currentToken: number;
  loadToken: number;
  isPaused: boolean;
  hasActiveCinemaVideo: boolean;
}): boolean {
  if (params.currentToken !== params.loadToken) return false;
  if (params.isPaused) return false;
  if (params.hasActiveCinemaVideo) return false;
  return true;
}

/**
 * منع أزرار الوسائط العالمية (SMTC / MediaSession) من تشغيل محرك الصوت المخفي أثناء تشغيل فيديو سينمائي
 */
export function shouldAllowMediaSessionAudioResume(params: {
  hasCurrentItem: boolean;
  hasActiveCinemaVideo: boolean;
}): boolean {
  return Boolean(params.hasCurrentItem && !params.hasActiveCinemaVideo);
}

/**
 * كتم صوت الفيديو مؤقتاً أثناء القفز الأولي إلى موضع الاستئناف (resumeTime) في وضع البث المباشر
 * حتى لا يتسرب أي صوت من الثانية 00:00 قبل استقرار المشغّل عند الموضع الصحيح
 */
export function shouldMuteVideoDuringInitialSeek(params: {
  streamMode: 'direct' | 'remux' | 'transcode';
  uploadedTempPath?: string;
  targetResumeSec: number;
  initialSeekApplied: boolean;
}): boolean {
  if (params.streamMode !== 'direct') return false;
  if (params.uploadedTempPath) return false;
  if (params.initialSeekApplied) return false;
  return Number.isFinite(params.targetResumeSec) && params.targetResumeSec > 0.5;
}

/**
 * تفضيل استعلام الخادم الخفيف (/api/media-probe) لجلب مدة الفيديو/الصوت بدلاً من إنشاء عنصر <video>/<audio> مخفي
 */
export function shouldUseServerProbeForDuration(params: {
  hasServerPath: boolean;
  currentDurationSec?: number;
  resumeTimeSec?: number;
}): boolean {
  const hasDur =
    typeof params.currentDurationSec === 'number' &&
    Number.isFinite(params.currentDurationSec) &&
    params.currentDurationSec > 0;
  const hasResume =
    typeof params.resumeTimeSec === 'number' &&
    Number.isFinite(params.resumeTimeSec) &&
    params.resumeTimeSec > 0;
  return Boolean(params.hasServerPath && !hasDur && hasResume);
}

export type MediaPlaybackAuthAction =
  | 'allow'
  | 'block-and-mute'
  | 'block-and-pause'
  | 'block-and-teardown';

/**
 * حكم مركزي صارم لتحديد ما إذا كان يُسمح لأي عنصر <video> أو <audio> بالتشغيل الصوتي:
 * - أي عنصر معاينة مصغّرة (preview) يُمنع تشغيله ويُكتم دائماً
 * - محرك الصوت المخفي (audio-engine) يُوقف فوراً طالما جلسة السينما نشطة
 * - أي عنصر فيديو آخر غير العنصر المصرح له حالياً (أو المنفصل عن الـ DOM أو بعد إغلاق المشغّل) يُوقف ويُفرَّغ مصدره فوراً
 */
export function evaluateMediaPlaybackAuthorization(params: {
  isPreviewVideo: boolean;
  isAudioEngine: boolean;
  isAuthorizedCinemaVideo: boolean;
  isCinemaSessionActive: boolean;
  isConnected?: boolean;
}): MediaPlaybackAuthAction {
  if (params.isPreviewVideo) {
    return 'block-and-mute';
  }
  if (params.isAudioEngine) {
    return params.isCinemaSessionActive ? 'block-and-pause' : 'allow';
  }
  if (params.isConnected === false) {
    return 'block-and-teardown';
  }
  if (params.isAuthorizedCinemaVideo && params.isCinemaSessionActive) {
    return 'allow';
  }
  return 'block-and-teardown';
}

/**
 * منع تركيب عنصر <video> بديل داخل بطاقة «إكمال المشاهدة» أثناء فتح المشغل الكامل
 * حتى لا ينافس المشغل الرئيسي أو يُحمّل نفس الحلقة في الخلفية
 */
export function shouldMountContinueWatchingPreviewVideo(params: {
  hasEpisode: boolean;
  hasDirectVideoUrl: boolean;
  hasFrameUrl: boolean;
  frameFailed: boolean;
  isMediaOverlayOpen: boolean;
}): boolean {
  if (params.isMediaOverlayOpen) return false;
  if (!params.hasEpisode || !params.hasDirectVideoUrl) return false;
  if (params.hasFrameUrl && !params.frameFailed) return false;
  return true;
}

/**
 * التحقق من أن القفز المباشر (direct seek) قد وصل فعلياً بالقرب من موضع الاستئناف قبل فك كتم الصوت
 * لمنع سماع أي صوت متسرّب من بداية الفيديو (00:00)
 */
export function shouldUnmuteAfterDirectSeek(params: {
  currentTimeSec: number;
  targetResumeSec: number;
  toleranceSec?: number;
}): boolean {
  const target = Number(params.targetResumeSec);
  if (!Number.isFinite(target) || target <= 0.5) return true;
  const current = Number(params.currentTimeSec);
  if (!Number.isFinite(current)) return false;
  const tol = Math.max(0.5, Number(params.toleranceSec ?? 2.5));
  return current >= Math.max(0, target - tol);
}

/**
 * إنشاء صفحة فرعية متداخلة (بأسلوب نوشن) داخل ملاحظة محددة
 * مع إدراج كتلة رابط الصفحة (page_link) داخل الملاحظة الأم في الموضع المطلوب.
 */
export function createSubpageInNote(
  notes: NoteItem[],
  parentId: string,
  options?: {
    title?: string;
    icon?: string;
    replaceBlockId?: string;
    afterBlockId?: string;
    nowIso?: string;
  }
): {
  notes: NoteItem[];
  subpage: NoteItem | null;
  updatedParent: NoteItem | null;
  linkBlockId: string | null;
} {
  const parent = notes.find((n) => n.id === parentId);
  if (!parent) {
    return { notes, subpage: null, updatedParent: null, linkBlockId: null };
  }

  const nowIso = options?.nowIso || new Date().toISOString();
  const stamp = Date.now();
  const rand = Math.random().toString(36).slice(2, 6);
  const subpage: NoteItem = {
    ...createNewNote(options?.title ?? '', []),
    id: `note-${stamp}-${rand}`,
    parentId: parent.id,
    icon: options?.icon || '📄',
    updatedAt: nowIso,
  };

  const linkBlockId = options?.replaceBlockId || `b-${stamp}-sub-${rand}`;
  const linkBlock: NoteBlock = {
    id: linkBlockId,
    type: 'page_link',
    content: subpage.title,
    linkedPageId: subpage.id,
  };

  let nextBlocks: NoteBlock[];
  if (options?.replaceBlockId) {
    const idx = parent.blocks.findIndex((b) => b.id === options.replaceBlockId);
    if (idx !== -1) {
      nextBlocks = parent.blocks.map((b) =>
        b.id === options.replaceBlockId ? { ...b, ...linkBlock } : b
      );
      if (idx === nextBlocks.length - 1) {
        nextBlocks.push({
          id: `b-${stamp}-after-${rand}`,
          type: 'p',
          content: '',
        });
      }
    } else {
      nextBlocks = [...parent.blocks, linkBlock];
    }
  } else if (options?.afterBlockId) {
    const idx = parent.blocks.findIndex((b) => b.id === options.afterBlockId);
    nextBlocks = [...parent.blocks];
    if (idx !== -1) {
      nextBlocks.splice(idx + 1, 0, linkBlock);
    } else {
      nextBlocks.push(linkBlock);
    }
  } else {
    const lastBlock = parent.blocks[parent.blocks.length - 1];
    if (
      lastBlock &&
      lastBlock.type === 'p' &&
      lastBlock.content.trim() === '' &&
      parent.blocks.length > 1
    ) {
      nextBlocks = [...parent.blocks.slice(0, -1), linkBlock, lastBlock];
    } else {
      nextBlocks = [
        ...parent.blocks,
        linkBlock,
        {
          id: `b-${stamp}-tail-${rand}`,
          type: 'p',
          content: '',
        },
      ];
    }
  }

  const updatedParent: NoteItem = {
    ...parent,
    updatedAt: nowIso,
    blocks: nextBlocks,
  };

  const nextNotes = [
    subpage,
    ...notes.map((n) => (n.id === parent.id ? updatedParent : n)),
  ];

  return {
    notes: nextNotes,
    subpage,
    updatedParent,
    linkBlockId,
  };
}

/**
 * حذف ملاحظة أو صفحة فرعية مع تنظيف جميع روابط page_link المشيرة إليها
 * وترقية أبنائها المباشرين إلى الجد حتى لا تضيع أي صفحة فرعية.
 */
export function deleteNoteAndCleanupLinks(notes: NoteItem[], targetId: string): NoteItem[] {
  const target = notes.find((n) => n.id === targetId);
  if (!target) return notes;
  const fallbackParentId = target.parentId;

  return notes
    .filter((n) => n.id !== targetId)
    .map((n) => {
      const needsParentFix = n.parentId === targetId;
      const hasDanglingLink = n.blocks.some(
        (b) => b.type === 'page_link' && b.linkedPageId === targetId
      );
      const hasLinkedId = Array.isArray(n.linkedIds) && n.linkedIds.includes(targetId);

      if (!needsParentFix && !hasDanglingLink && !hasLinkedId) {
        return n;
      }

      const filteredBlocks = hasDanglingLink
        ? n.blocks.filter((b) => !(b.type === 'page_link' && b.linkedPageId === targetId))
        : n.blocks;

      return {
        ...n,
        parentId: needsParentFix ? fallbackParentId : n.parentId,
        linkedIds: hasLinkedId ? n.linkedIds.filter((id) => id !== targetId) : n.linkedIds,
        blocks:
          filteredBlocks.length > 0
            ? filteredBlocks
            : [{ id: `b-${Date.now()}-empty`, type: 'p', content: '' }],
      };
    });
}

/**
 * استرجاع الصفحات الفرعية المباشرة لملاحظة محددة
 */
export function getDirectSubpages(notes: NoteItem[], parentId: string): NoteItem[] {
  return notes.filter((n) => n.parentId === parentId && n.id !== parentId);
}

/**
 * استرجاع الصفحات الفرعية المباشرة التي لم تُدرج بعد ككتلة page_link داخل الملاحظة الأم
 */
export function getUnlinkedDirectSubpages(notes: NoteItem[], parentNote: NoteItem): NoteItem[] {
  const linkedIds = new Set(
    parentNote.blocks
      .filter((b) => b.type === 'page_link' && b.linkedPageId)
      .map((b) => b.linkedPageId as string)
  );
  return notes.filter(
    (n) => n.parentId === parentNote.id && n.id !== parentNote.id && !linkedIds.has(n.id)
  );
}

/**
 * حساب إجمالي الصفحات الفرعية المتداخلة تحت ملاحظة محددة بشكل آمن ضد الحلقات
 */
export function countNestedSubpages(notes: NoteItem[], parentId: string): number {
  const visited = new Set<string>([parentId]);
  const stack = [parentId];
  let count = 0;

  while (stack.length > 0) {
    const currentId = stack.pop()!;
    for (const note of notes) {
      if (note.parentId === currentId && !visited.has(note.id)) {
        visited.add(note.id);
        count += 1;
        stack.push(note.id);
      }
    }
  }
  return count;
}

/**
 * مطابقة أوامر الإدراج السريع (/) بالعربية والإنجليزية دون حساسية لحالة الأحرف
 */
export function matchesSlashCommandQuery(
  cmd: { type: string; label: string; desc: string; shortcut: string; keywords?: string[] },
  rawFilter: string
): boolean {
  const q = (rawFilter || '').trim().toLowerCase();
  if (!q) return true;
  if (cmd.label.toLowerCase().includes(q)) return true;
  if (cmd.desc.toLowerCase().includes(q)) return true;
  if (cmd.type.toLowerCase().includes(q)) return true;
  if (cmd.shortcut.toLowerCase().includes(q)) return true;
  if (cmd.keywords && cmd.keywords.some((k) => k.toLowerCase().includes(q))) return true;
  return false;
}

/**
 * معالجة ضغط Enter داخل خلية جدول بسيط في الملاحظات:
 * - إذا كان المستخدم في آخر صف وكان الصف فارغاً بالكامل: يخرج من الجدول لسطر نصي أسفله (مع تنظيف الصف الفارغ الزائد إن وُجد أكثر من صفين).
 * - غير ذلك: يدرج صفاً جديداً أسفل الصف الحالي مباشرة وينقل التركيز إلى نفس العمود في الصف الجديد.
 */
export function applyTableEnterAction(
  tableData: string[][],
  rowIndex: number,
  colIndex: number
):
  | { action: 'insert-row'; tableData: string[][]; focusRow: number; focusCol: number }
  | { action: 'exit-table'; tableData: string[][] } {
  const rowCount = tableData.length;
  const colCount = Math.max(1, tableData[0]?.length || 1);
  const safeRow = Math.max(0, Math.min(rowCount - 1, rowIndex));
  const safeCol = Math.max(0, Math.min(colCount - 1, colIndex));

  const isLastRow = safeRow === rowCount - 1;
  const isRowEmpty =
    rowCount > 1 && (tableData[safeRow] || []).every((cell) => String(cell ?? '').trim() === '');

  if (isLastRow && isRowEmpty) {
    return {
      action: 'exit-table',
      tableData: rowCount > 2 ? tableData.slice(0, -1) : tableData,
    };
  }

  const nextTable = [...tableData];
  nextTable.splice(safeRow + 1, 0, Array(colCount).fill(''));
  return {
    action: 'insert-row',
    tableData: nextTable,
    focusRow: safeRow + 1,
    focusCol: safeCol,
  };
}

export function appendTableColumn(tableData: string[][]): {
  tableData: string[][];
  focusRow: number;
  focusCol: number;
} {
  const colCount = Math.max(1, tableData[0]?.length || 1);
  return {
    tableData: tableData.map((r) => [...r, '']),
    focusRow: 0,
    focusCol: colCount,
  };
}

export function appendTableRow(tableData: string[][]): {
  tableData: string[][];
  focusRow: number;
  focusCol: number;
} {
  const colCount = Math.max(1, tableData[0]?.length || 1);
  return {
    tableData: [...tableData, Array(colCount).fill('')],
    focusRow: tableData.length,
    focusCol: 0,
  };
}

export function removeTableRowAt(tableData: string[][], rowIndex: number): string[][] {
  if (tableData.length <= 1) return tableData;
  return tableData.filter((_, idx) => idx !== rowIndex);
}

export function removeTableColumnAt(tableData: string[][], colIndex: number): string[][] {
  const colCount = tableData[0]?.length || 0;
  if (colCount <= 1) return tableData;
  return tableData.map((row) => row.filter((_, idx) => idx !== colIndex));
}

/**
 * كشف اختصار حذف العمود أو الصف من لوحة المفاتيح داخل الجدول:
 * - Del + ArrowUp (بأي ترتيب ضغط) => حذف العمود الحالي ('delete-column')
 * - Del + ArrowLeft أو Del + ArrowRight (بأي ترتيب ضغط) => حذف الصف الحالي ('delete-row')
 */
export function resolveTableDeleteChord(
  heldKeys: ReadonlySet<string>,
  eventKey: string
): 'delete-column' | 'delete-row' | null {
  const hasDelete = heldKeys.has('Delete') || eventKey === 'Delete';
  const hasArrowUp = heldKeys.has('ArrowUp') || eventKey === 'ArrowUp';
  const hasArrowHorizontal =
    heldKeys.has('ArrowLeft') ||
    heldKeys.has('ArrowRight') ||
    eventKey === 'ArrowLeft' ||
    eventKey === 'ArrowRight';

  if (hasDelete && hasArrowUp) return 'delete-column';
  if (hasDelete && hasArrowHorizontal) return 'delete-row';
  return null;
}

export function deleteTableColumnAndFocus(
  tableData: string[][],
  rowIndex: number,
  colIndex: number
): { tableData: string[][]; focusRow: number; focusCol: number; deleted: boolean } {
  const colCount = tableData[0]?.length || 0;
  if (colCount <= 1) {
    return {
      tableData,
      focusRow: Math.max(0, Math.min(tableData.length - 1, rowIndex)),
      focusCol: 0,
      deleted: false,
    };
  }
  const safeCol = Math.max(0, Math.min(colCount - 1, colIndex));
  const nextTable = removeTableColumnAt(tableData, safeCol);
  const nextColCount = nextTable[0]?.length || 1;
  return {
    tableData: nextTable,
    focusRow: Math.max(0, Math.min(nextTable.length - 1, rowIndex)),
    focusCol: Math.max(0, Math.min(nextColCount - 1, safeCol)),
    deleted: true,
  };
}

export function deleteTableRowAndFocus(
  tableData: string[][],
  rowIndex: number,
  colIndex: number
): { tableData: string[][]; focusRow: number; focusCol: number; deleted: boolean } {
  if (tableData.length <= 1) {
    return {
      tableData,
      focusRow: 0,
      focusCol: Math.max(0, Math.min((tableData[0]?.length || 1) - 1, colIndex)),
      deleted: false,
    };
  }
  const safeRow = Math.max(0, Math.min(tableData.length - 1, rowIndex));
  const nextTable = removeTableRowAt(tableData, safeRow);
  const colCount = nextTable[0]?.length || 1;
  return {
    tableData: nextTable,
    focusRow: Math.max(0, Math.min(nextTable.length - 1, safeRow)),
    focusCol: Math.max(0, Math.min(colCount - 1, colIndex)),
    deleted: true,
  };
}

/**
 * حساب تموضع وأبعاد طبقة خلفية سطح المكتب بنسبة مئوية دقيقة بحيث تتطابق
 * الخلفية داخل نافذة NEXUS (التي قد تكون أصغر من الشاشة الكاملة بسبب شريط المهام)
 * بكسل-لبكسل مع خلفية ويندوز الحقيقية بدون أي قصّ أفقي في الأسفل أو الجوانب.
 */
export function computeMonitorAlignedWallpaperStyle(
  workArea?: DesktopShellWorkArea | null,
  monitorRect?: DesktopShellWorkArea | null,
  isFullscreen?: boolean
): { left: string; top: string; width: string; height: string } {
  if (
    isFullscreen ||
    !workArea ||
    !monitorRect ||
    workArea.width <= 0 ||
    workArea.height <= 0 ||
    monitorRect.width <= 0 ||
    monitorRect.height <= 0 ||
    monitorRect.width < workArea.width ||
    monitorRect.height < workArea.height
  ) {
    return { left: '0%', top: '0%', width: '100%', height: '100%' };
  }

  const widthPct = (monitorRect.width / workArea.width) * 100;
  const heightPct = (monitorRect.height / workArea.height) * 100;
  const leftPct = -((workArea.left - monitorRect.left) / workArea.width) * 100;
  const topPct = -((workArea.top - monitorRect.top) / workArea.height) * 100;

  return {
    left: `${Number(leftPct.toFixed(4))}%`,
    top: `${Number(topPct.toFixed(4))}%`,
    width: `${Number(widthPct.toFixed(4))}%`,
    height: `${Number(heightPct.toFixed(4))}%`,
  };
}

/**
 * اختيار وترتيب المهام المعروضة على يسار الساعة في الصفحة الرئيسية:
 * تُعطى الأولوية للمهام غير المكتملة المجدولة اليوم أو عالية الأولوية، مع حد أقصى منظم.
 */
export function selectHomeClockTasks(
  tasks: TaskItem[],
  todayIso: string,
  limit = 5
): { items: TaskItem[]; pendingCount: number; completedTodayCount: number } {
  const safeLimit = Math.max(1, Math.min(12, Math.floor(limit)));
  const pending = tasks.filter((t) => !t.completed);
  const completedTodayCount = tasks.filter(
    (t) => t.completed && (t.dueDate === todayIso || t.scope === 'اليوم')
  ).length;

  const priorityRank: Record<TaskItem['priority'], number> = {
    urgent: 0,
    high: 1,
    normal: 2,
  };

  const sorted = [...pending].sort((a, b) => {
    const aToday = a.dueDate === todayIso || a.scope === 'اليوم' ? 0 : 1;
    const bToday = b.dueDate === todayIso || b.scope === 'اليوم' ? 0 : 1;
    if (aToday !== bToday) return aToday - bToday;

    const aTime = a.scheduledTime || '99:99';
    const bTime = b.scheduledTime || '99:99';
    if (aTime !== bTime) return aTime.localeCompare(bTime);

    const pDiff = (priorityRank[a.priority] ?? 2) - (priorityRank[b.priority] ?? 2);
    if (pDiff !== 0) return pDiff;

    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  return {
    items: sorted.slice(0, safeLimit),
    pendingCount: pending.length,
    completedTodayCount,
  };
}

// ==================== Album-Only Video Editor & Recycle-Bin Viewer Helpers ====================

export interface VideoEditCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface VideoPixelCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const FULL_FRAME_VIDEO_CROP: VideoEditCropRect = { x: 0, y: 0, width: 1, height: 1 };

/**
 * التحقق الصارم من أن الفيديو المعروض تابع للألبوم حصراً وليس حلقة مسلسل أو ملفاً خارجياً من المسلسلات.
 */
export function isAlbumOnlyVideoContext(params: {
  mediaSource?: 'album' | 'series' | 'external' | 'other';
  albumMediaId?: string;
  episodeId?: string;
}): boolean {
  if (params.episodeId) return false;
  if (params.mediaSource === 'series') return false;
  return params.mediaSource === 'album' || Boolean(params.albumMediaId);
}

/**
 * اختيار العنصر التالي في العارض بعد حذف الصورة أو الفيديو الحالي ونقله لسلة المهملات.
 */
export function resolvePostDeleteViewerItem<T extends { id: string }>(
  items: T[],
  deletedId: string
): T | null {
  if (!Array.isArray(items) || items.length <= 1) return null;
  const idx = items.findIndex((item) => item.id === deletedId);
  const remaining = items.filter((item) => item.id !== deletedId);
  if (remaining.length === 0) return null;
  if (idx < 0) return remaining[0];
  return remaining[Math.min(idx, remaining.length - 1)] || null;
}

export function isFullFrameVideoCrop(crop?: VideoEditCropRect | null): boolean {
  if (!crop) return true;
  return (
    Math.abs(crop.x) <= 0.002 &&
    Math.abs(crop.y) <= 0.002 &&
    crop.width >= 0.996 &&
    crop.height >= 0.996
  );
}

/**
 * تحويل منطقة القص النسبية (0..1) إلى أبعاد بكسل زوجية صالحة لمحركات الترميز (H.264 / HEVC / VP9).
 */
export function computeVideoPixelCrop(
  crop: VideoEditCropRect | null | undefined,
  videoWidth: number,
  videoHeight: number
): VideoPixelCropRect | null {
  if (!crop || isFullFrameVideoCrop(crop)) return null;
  const srcW = Math.floor(Number(videoWidth) || 0);
  const srcH = Math.floor(Number(videoHeight) || 0);
  if (srcW < 32 || srcH < 32) return null;

  const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  const nx = clamp01(crop.x);
  const ny = clamp01(crop.y);
  const nw = Math.max(0.05, Math.min(1 - nx, clamp01(crop.width)));
  const nh = Math.max(0.05, Math.min(1 - ny, clamp01(crop.height)));

  const evenFloor = (v: number) => Math.max(0, Math.floor(v / 2) * 2);
  let x = evenFloor(nx * srcW);
  let y = evenFloor(ny * srcH);
  let width = Math.max(16, evenFloor(nw * srcW));
  let height = Math.max(16, evenFloor(nh * srcH));

  if (x + width > srcW) {
    width = Math.max(16, evenFloor(srcW - x));
  }
  if (y + height > srcH) {
    height = Math.max(16, evenFloor(srcH - y));
  }
  if (width >= srcW - 2 && height >= srcH - 2 && x <= 2 && y <= 2) {
    return null;
  }
  return { x, y, width, height };
}

/**
 * تفكيك سرعة التشغيل (0.25x إلى 4x) إلى سلسلة مرشحات atempo صالحة في FFmpeg (كل مرحلة بين 0.5 و 2.0).
 */
export function buildAtempoFilterChain(speed: number): string[] {
  const safe = Math.max(0.25, Math.min(4, Number.isFinite(speed) ? speed : 1));
  if (Math.abs(safe - 1) < 0.005) return [];
  const stages: string[] = [];
  let remaining = safe;
  while (remaining > 2.0 + 1e-6) {
    stages.push('atempo=2');
    remaining /= 2;
  }
  while (remaining < 0.5 - 1e-6) {
    stages.push('atempo=0.5');
    remaining /= 0.5;
  }
  const rounded = Number(remaining.toFixed(4));
  if (Math.abs(rounded - 1) >= 0.001) {
    stages.push(`atempo=${rounded}`);
  }
  return stages;
}

export function computeEditedVideoOutputDuration(
  startTime: number,
  endTime: number,
  speed: number
): number {
  const safeSpeed = Math.max(0.25, Math.min(4, Number.isFinite(speed) ? speed : 1));
  const clipLen = Math.max(0, (Number(endTime) || 0) - (Number(startTime) || 0));
  return clipLen / safeSpeed;
}

export function formatPreciseVideoTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0
    ? `${hrs}:${pad(mins)}:${pad(secs)}.${tenths}`
    : `${pad(mins)}:${pad(secs)}.${tenths}`;
}

export type VideoCropDragHandle =
  | 'move'
  | 'nw'
  | 'ne'
  | 'sw'
  | 'se'
  | 'n'
  | 's'
  | 'e'
  | 'w';

export type VideoRotationDegrees = 0 | 90 | 180 | 270;

export function normalizeVideoRotation(deg?: number | null): VideoRotationDegrees {
  const raw = Math.round(Number(deg) || 0);
  const mod = ((raw % 360) + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

/**
 * حساب مستطيل القص الجديد بدقة هندسية عند سحب أي زاوية أو حافة (8 مقابض) أو تحريك الإطار،
 * مع تثبيت الزاوية المقابلة بالكامل عند تفعيل نسبة أبعاد مقفلة (1:1، 16:9، 9:16...).
 */
export function resizeVideoCropRect(params: {
  handle: VideoCropDragHandle;
  startRect: VideoEditCropRect;
  dxNorm: number;
  dyNorm: number;
  stageAspect: number;
  lockedRatio: number | null;
  minSize?: number;
}): VideoEditCropRect {
  const minSize = Math.max(0.06, Math.min(0.3, params.minSize ?? 0.08));
  const stageAspect =
    Number.isFinite(params.stageAspect) && params.stageAspect > 0 ? params.stageAspect : 16 / 9;
  const locked =
    params.lockedRatio && Number.isFinite(params.lockedRatio) && params.lockedRatio > 0
      ? params.lockedRatio
      : null;

  const s = params.startRect;
  const startLeft = s.x;
  const startTop = s.y;
  const startRight = s.x + s.width;
  const startBottom = s.y + s.height;

  if (params.handle === 'move') {
    return {
      x: Math.max(0, Math.min(1 - s.width, startLeft + params.dxNorm)),
      y: Math.max(0, Math.min(1 - s.height, startTop + params.dyNorm)),
      width: s.width,
      height: s.height,
    };
  }

  let left = startLeft;
  let top = startTop;
  let right = startRight;
  let bottom = startBottom;

  const hasW = params.handle.includes('w');
  const hasE = params.handle.includes('e');
  const hasN = params.handle.includes('n');
  const hasS = params.handle.includes('s');

  if (hasW) left = Math.max(0, Math.min(startRight - minSize, startLeft + params.dxNorm));
  if (hasE) right = Math.min(1, Math.max(startLeft + minSize, startRight + params.dxNorm));
  if (hasN) top = Math.max(0, Math.min(startBottom - minSize, startTop + params.dyNorm));
  if (hasS) bottom = Math.min(1, Math.max(startTop + minSize, startBottom + params.dyNorm));

  if (!locked) {
    return {
      x: left,
      y: top,
      width: Math.max(minSize, right - left),
      height: Math.max(minSize, bottom - top),
    };
  }

  const k = stageAspect / locked; // height = width * k
  const isCorner = (hasW || hasE) && (hasN || hasS);

  if (isCorner) {
    const anchorX = hasW ? startRight : startLeft;
    const anchorY = hasN ? startBottom : startTop;
    const maxW = hasW ? anchorX : 1 - anchorX;
    const maxH = hasN ? anchorY : 1 - anchorY;
    const boundW = Math.min(maxW, maxH / k);

    const candW = Math.max(minSize, Math.min(boundW, right - left));
    const candWFromY = Math.max(minSize, Math.min(boundW, (bottom - top) / k));
    const useX = Math.abs(params.dxNorm) >= Math.abs(params.dyNorm);
    const finalW = Math.max(minSize, Math.min(boundW, useX ? candW : candWFromY));
    const finalH = finalW * k;

    const finalLeft = hasW ? anchorX - finalW : anchorX;
    const finalTop = hasN ? anchorY - finalH : anchorY;
    return {
      x: Math.max(0, Math.min(1 - finalW, finalLeft)),
      y: Math.max(0, Math.min(1 - finalH, finalTop)),
      width: finalW,
      height: finalH,
    };
  }

  if (hasW || hasE) {
    const anchorX = hasW ? startRight : startLeft;
    const centerY = (startTop + startBottom) / 2;
    const maxH = Math.min(1, Math.min(centerY, 1 - centerY) * 2);
    const maxW = Math.min(hasW ? anchorX : 1 - anchorX, maxH > 0 ? maxH / k : 1 / k);
    const finalW = Math.max(minSize, Math.min(maxW, right - left));
    const finalH = finalW * k;
    const finalLeft = hasW ? anchorX - finalW : anchorX;
    const finalTop = Math.max(0, Math.min(1 - finalH, centerY - finalH / 2));
    return { x: finalLeft, y: finalTop, width: finalW, height: finalH };
  }

  const anchorY = hasN ? startBottom : startTop;
  const centerX = (startLeft + startRight) / 2;
  const maxW = Math.min(1, Math.min(centerX, 1 - centerX) * 2);
  const maxH = Math.min(hasN ? anchorY : 1 - anchorY, maxW * k);
  const finalH = Math.max(minSize, Math.min(maxH, bottom - top));
  const finalW = finalH / k;
  const finalTop = hasN ? anchorY - finalH : anchorY;
  const finalLeft = Math.max(0, Math.min(1 - finalW, centerX - finalW / 2));
  return { x: finalLeft, y: finalTop, width: finalW, height: finalH };
}

/**
 * تنظيف سجل الفيديوهات المشاهدة (Continue Watching / Played History) عند حذف فيديو من الألبوم.
 */
export function pruneDeletedMediaFromHistory<
  T extends { id?: string; originalPath?: string; url?: string }
>(
  history: T[],
  deleted: { id?: string; originalPath?: string; url?: string }
): T[] {
  if (!Array.isArray(history) || history.length === 0) return [];
  const normPath = (deleted.originalPath || '').replace(/\\/g, '/').toLowerCase();
  const cleanUrl = (deleted.url || '').split('&v=')[0];
  return history.filter((entry) => {
    if (deleted.id && entry.id && entry.id === deleted.id) return false;
    const entryPath = (entry.originalPath || '').replace(/\\/g, '/').toLowerCase();
    if (normPath && entryPath && entryPath === normPath) return false;
    const entryUrl = (entry.url || '').split('&v=')[0];
    if (cleanUrl && entryUrl && entryUrl === cleanUrl) return false;
    return true;
  });
}

/**
 * التنقل بين الصور فقط داخل عارض الصور (تجنب القفز غير المتوقع إلى فيديوهات عند الضغط على الأسهم).
 */
export function resolveLightboxImageStep<T extends { id: string; mediaType: 'image' | 'video' }>(
  pool: T[],
  activeId: string,
  direction: 'next' | 'prev'
): T | null {
  const images = pool.filter((item) => item.mediaType === 'image');
  if (images.length === 0) return null;
  const idx = images.findIndex((item) => item.id === activeId);
  if (idx === -1) return images[0] || null;
  const nextIdx =
    direction === 'next'
      ? (idx + 1) % images.length
      : (idx - 1 + images.length) % images.length;
  return images[nextIdx] || null;
}

/**
 * التنقل المتصل بين كافة عناصر الألبوم (صور وفيديوهات معاً) بترتيب المعرض الحالي دون عزل الفيديوهات عن الصور.
 */
export function resolveAlbumUnifiedStep<T extends { id: string }>(
  pool: T[],
  activeId: string,
  direction: 'next' | 'prev'
): T | null {
  if (!Array.isArray(pool) || pool.length === 0) return null;
  const idx = pool.findIndex((item) => item.id === activeId);
  if (idx === -1) return pool[0] || null;
  const nextIdx =
    direction === 'next'
      ? (idx + 1) % pool.length
      : (idx - 1 + pool.length) % pool.length;
  return pool[nextIdx] || null;
}

export function planVideoEditMode(params: {
  startTime: number;
  endTime: number;
  duration: number;
  speed: number;
  crop?: VideoEditCropRect | null;
  rotation?: number;
  flipH?: boolean;
  muteAudio?: boolean;
  preciseTrim?: boolean;
}): {
  hasTrim: boolean;
  hasCrop: boolean;
  hasSpeedChange: boolean;
  hasTransform: boolean;
  hasAudioMute: boolean;
  hasAnyChange: boolean;
  isLosslessStreamCopy: boolean;
} {
  const dur = Math.max(0, Number(params.duration) || 0);
  const start = Math.max(0, Number(params.startTime) || 0);
  const end =
    dur > 0
      ? Math.min(dur, Math.max(start, Number(params.endTime) || dur))
      : Math.max(start, Number(params.endTime) || 0);
  const speed = Math.max(0.25, Math.min(4, Number.isFinite(params.speed) ? params.speed : 1));
  const rot = normalizeVideoRotation(params.rotation);
  const flipH = Boolean(params.flipH);
  const muteAudio = Boolean(params.muteAudio);

  const hasTrim = start > 0.05 || (dur > 0 && end < dur - 0.05);
  const hasCrop = !isFullFrameVideoCrop(params.crop);
  const hasSpeedChange = Math.abs(speed - 1) >= 0.01;
  const hasTransform = rot !== 0 || flipH;
  const hasAudioMute = muteAudio;
  const hasAnyChange = hasTrim || hasCrop || hasSpeedChange || hasTransform || hasAudioMute;
  const isLosslessStreamCopy =
    !params.preciseTrim &&
    !hasCrop &&
    !hasSpeedChange &&
    !hasTransform &&
    (hasTrim || hasAudioMute);

  return {
    hasTrim,
    hasCrop,
    hasSpeedChange,
    hasTransform,
    hasAudioMute,
    hasAnyChange,
    isLosslessStreamCopy,
  };
}

/**
 * بناء مصفوفة معاملات FFmpeg بشكل آمن وحتمي:
 * - نسخ خام فوري (-c copy) عند عدم وجود قص أبعاد/تدوير/تغيير سرعة وعدم تفعيل القص الدقيق للإطار.
 * - قص دقيق للإطار أو قص الأبعاد أو التدوير/القلب أو تغيير السرعة: ترميز بصري فائق الجودة مطابق للأصل (CRF 14) مع الحفاظ على الصوت خاماً (-c:a copy) عند ثبات السرعة وعدم الكتم.
 */
export function buildVideoEditFfmpegArgs(options: {
  inputPath: string;
  outputPath: string;
  startTime: number;
  endTime: number;
  duration: number;
  speed: number;
  crop?: VideoEditCropRect | null;
  rotation?: number;
  flipH?: boolean;
  muteAudio?: boolean;
  preciseTrim?: boolean;
  sourceWidth?: number;
  sourceHeight?: number;
  hasAudio?: boolean;
  outputExt?: string;
}): { args: string[]; isStreamCopy: boolean; pixelCrop: VideoPixelCropRect | null } {
  const dur = Math.max(0, Number(options.duration) || 0);
  const start = Math.max(0, Number(options.startTime) || 0);
  const rawEnd = Number.isFinite(options.endTime) && options.endTime > start ? options.endTime : dur;
  const end = dur > 0 ? Math.min(dur, rawEnd) : rawEnd;
  const clipDuration = Math.max(0.1, end - start);
  const speed = Math.max(0.25, Math.min(4, Number.isFinite(options.speed) ? options.speed : 1));
  const rotation = normalizeVideoRotation(options.rotation);
  const flipH = Boolean(options.flipH);
  const muteAudio = Boolean(options.muteAudio);
  const pixelCrop = computeVideoPixelCrop(
    options.crop,
    options.sourceWidth || 0,
    options.sourceHeight || 0
  );
  const plan = planVideoEditMode({
    startTime: start,
    endTime: end,
    duration: dur,
    speed,
    crop: pixelCrop ? options.crop : FULL_FRAME_VIDEO_CROP,
    rotation,
    flipH,
    muteAudio,
    preciseTrim: options.preciseTrim,
  });
  const ext = (options.outputExt || '.mp4').toLowerCase();
  const isMp4Family = ext === '.mp4' || ext === '.mov' || ext === '.m4v';
  const isWebm = ext === '.webm';

  // Case 1: Pure Stream Copy (no crop, no rotation/flip, no speed change, not frame-accurate re-encode)
  if (!options.preciseTrim && !pixelCrop && !plan.hasSpeedChange && !plan.hasTransform) {
    const args: string[] = ['-y', '-nostdin', '-hide_banner', '-loglevel', 'error'];
    if (start > 0.01) {
      args.push('-ss', start.toFixed(3));
    }
    args.push('-i', options.inputPath);
    if (plan.hasTrim && clipDuration > 0) {
      args.push('-t', clipDuration.toFixed(3));
    }
    args.push('-map', '0:v:0');
    if (muteAudio) {
      args.push('-an', '-c:v', 'copy');
    } else {
      args.push('-map', '0:a?', '-c', 'copy');
    }
    args.push('-avoid_negative_ts', 'make_zero');
    if (isMp4Family) {
      args.push('-movflags', '+faststart');
    }
    args.push(options.outputPath);
    return { args, isStreamCopy: true, pixelCrop: null };
  }

  // Case 2: Frame-accurate Trim / Crop / Rotate / Flip / Speed -> Visually-lossless studio export
  const args: string[] = ['-y', '-nostdin', '-hide_banner', '-loglevel', 'error'];
  if (start > 0.01) {
    args.push('-ss', start.toFixed(3));
  }
  if (plan.hasTrim && clipDuration > 0) {
    args.push('-t', clipDuration.toFixed(3));
  }
  args.push('-i', options.inputPath);

  const vfParts: string[] = [];
  if (pixelCrop) {
    vfParts.push(`crop=${pixelCrop.width}:${pixelCrop.height}:${pixelCrop.x}:${pixelCrop.y}`);
  }
  if (rotation === 90) {
    vfParts.push('transpose=1');
  } else if (rotation === 180) {
    vfParts.push('transpose=2,transpose=2');
  } else if (rotation === 270) {
    vfParts.push('transpose=2');
  }
  if (flipH) {
    vfParts.push('hflip');
  }
  if (plan.hasSpeedChange) {
    const ptsFactor = Number((1 / speed).toFixed(6));
    vfParts.push(`setpts=${ptsFactor}*PTS`);
  }

  args.push('-map', '0:v:0');
  if (!muteAudio && options.hasAudio !== false) {
    args.push('-map', '0:a?');
  }
  if (vfParts.length > 0) {
    args.push('-vf', vfParts.join(','));
  }

  if (isWebm) {
    args.push('-c:v', 'libvpx-vp9', '-crf', '15', '-b:v', '0', '-row-mt', '1');
  } else {
    args.push('-c:v', 'libx264', '-crf', '14', '-preset', 'fast', '-pix_fmt', 'yuv420p');
  }

  if (muteAudio || options.hasAudio === false) {
    args.push('-an');
  } else if (plan.hasSpeedChange) {
    const atempoChain = buildAtempoFilterChain(speed);
    if (atempoChain.length > 0) {
      args.push('-af', atempoChain.join(','));
    }
    if (isWebm) {
      args.push('-c:a', 'libopus', '-b:a', '192k');
    } else {
      args.push('-c:a', 'aac', '-b:a', '320k');
    }
  } else {
    args.push('-c:a', 'copy');
  }

  if (isMp4Family) {
    args.push('-movflags', '+faststart');
  }
  args.push(options.outputPath);
  return { args, isStreamCopy: false, pixelCrop };
}

export type FullWindowAutoSyncTarget = 'media' | 'tv' | 'books' | 'music' | 'notes';

/**
 * تحديد فئة المزامنة التلقائية المرتبطة عند الدخول إلى النافذة الكاملة لأي وحدة في NEXUS
 */
export function resolveAutoSyncTargetForWindow(
  windowIdOrBuiltinId?: string | null
): FullWindowAutoSyncTarget | null {
  const key = String(windowIdOrBuiltinId || '')
    .trim()
    .toLowerCase();
  if (!key || key === 'home' || key === 'planner') return null;
  if (key === 'win-album' || key === 'album') return 'media';
  if (key === 'win-series' || key === 'series') return 'tv';
  if (key === 'win-library' || key === 'library') return 'books';
  if (key === 'win-music' || key === 'music') return 'music';
  if (key === 'win-notes' || key === 'notes') return 'notes';
  return null;
}

/**
 * تنسيق إشعار مختصر وواضح لنتيجة المزامنة التلقائية فقط عند وجود تغييرات فعلية على القرص
 */
export function formatAutoSyncResultToast(
  target: FullWindowAutoSyncTarget,
  stats?: { added?: number; moved?: number; removed?: number } | null
): string | null {
  if (!stats) return null;
  const added = Math.max(0, Number(stats.added) || 0);
  const moved = Math.max(0, Number(stats.moved) || 0);
  const removed = Math.max(0, Number(stats.removed) || 0);
  if (added + moved + removed === 0) return null;

  const targetLabels: Record<FullWindowAutoSyncTarget, string> = {
    media: 'الألبوم',
    tv: 'المسلسلات',
    books: 'المكتبة',
    music: 'الموسيقى',
    notes: 'الملاحظات',
  };
  const parts: string[] = [];
  if (added > 0) parts.push(`أُضيف ${added}`);
  if (moved > 0) parts.push(`نُقل ${moved}`);
  if (removed > 0) parts.push(`حُذف ${removed}`);
  return `تمت مزامنة ${targetLabels[target]} تلقائياً: ${parts.join(' • ')}`;
}

/**
 * التحقق من أن الفيديو مفتوح من الألبوم أو من مدير الملفات الخارجي (وليس حلقة مسلسل).
 * يُستخدم لإظهار أدوات التعديل والحذف والفتح في مدير الملفات حصراً لغير المسلسلات.
 */
export function isEditableNonSeriesVideoContext(params: {
  mediaSource?: 'album' | 'series' | 'external' | 'other';
  albumMediaId?: string;
  episodeId?: string;
}): boolean {
  if (params.episodeId) return false;
  if (params.mediaSource === 'series') return false;
  return (
    params.mediaSource === 'album' ||
    params.mediaSource === 'external' ||
    Boolean(params.albumMediaId)
  );
}

/**
 * بناء اسم ملف نظيف وآمن على ويندوز للقطات شاشة الفيديو (PNG) مع التوقيت داخل الفيديو وتاريخ الالتقاط.
 */
export function buildVideoSnapshotFilename(
  rawTitle?: string,
  timeSec = 0,
  now: Date = new Date()
): string {
  const safeBase = String(rawTitle || 'NEXUS_Video')
    .replace(/\.[a-zA-Z0-9]{2,5}$/, '')
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'NEXUS_Video';

  const safeSec = Math.max(0, Math.floor(Number.isFinite(timeSec) ? timeSec : 0));
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const tc = hrs > 0 ? `${pad(hrs)}h${pad(mins)}m${pad(secs)}s` : `${pad(mins)}m${pad(secs)}s`;

  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `NEXUS_${safeBase}_${tc}_${stamp}.png`;
}

/**
 * تحديد المسار الفعلي لحفظ لقطات شاشة الفيديو (المسار المخصص من الإعدادات أو مجلد المستندات افتراضياً).
 */
export function resolveSnapshotSaveDir(
  customDir?: string | null,
  defaultDocumentsDir = ''
): string {
  const trimmedCustom = String(customDir || '').trim();
  if (trimmedCustom) return trimmedCustom;
  return String(defaultDocumentsDir || '').trim();
}

/**
 * تقييد زمن الانتقال الصوتي (Seek) بين 0 والمدة القصوى الفعلية للمقطع.
 */
export function clampAudioSeekTime(seconds: number, maxDuration?: number | null): number {
  const safeTarget = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  if (typeof maxDuration === 'number' && Number.isFinite(maxDuration) && maxDuration > 0) {
    return Math.min(maxDuration, safeTarget);
  }
  return safeTarget;
}

/**
 * استعادة مستوى صوت غير صفري عند إلغاء الكتم (حتى لو سحب المستخدم الصوت إلى 0 قبل الكتم).
 */
export function resolveUnmutedAudioVolume(
  currentVolume: number,
  lastNonZeroVolume = 0.85,
  fallbackVolume = 0.5
): number {
  if (Number.isFinite(currentVolume) && currentVolume > 0) {
    return Math.max(0.01, Math.min(1, currentVolume));
  }
  if (Number.isFinite(lastNonZeroVolume) && lastNonZeroVolume > 0) {
    return Math.max(0.01, Math.min(1, lastNonZeroVolume));
  }
  return Math.max(0.01, Math.min(1, fallbackVolume));
}

/**
 * تحديد ما إذا كان إكمال مؤقت التركيز يجب أن يُسجَّل في إحصائيات التركيز (تُستثنى فترات الاستراحة).
 */
export function shouldRecordFocusSessionCompletion(presetId: string): boolean {
  return !String(presetId || '').toLowerCase().startsWith('break');
}

/**
 * استخراج السنة (YYYY) من تاريخ ISO لتحديث تجميع الخط الزمني للألبوم عند تعديل تاريخ الصورة.
 */
export function extractYearFromIsoDate(dateStr?: string | null, fallbackYear = ''): string {
  const match = String(dateStr || '').trim().match(/^(\d{4})/);
  if (match && match[1]) return match[1];
  return fallbackYear;
}

/**
 * تحديث حالة مهمة في عرض كانبان مع احترام قواعد التكرار عند نقلها إلى «مكتمل» (done).
 */
export function applyTaskStatusWithRecurrence(
  tasks: TaskItem[],
  id: string,
  nextStatus: 'todo' | 'doing' | 'done',
  todayIso?: string
): { nextTasks: TaskItem[]; clonedNextTask: TaskItem | null } {
  const target = tasks.find((t) => t.id === id);
  if (!target) return { nextTasks: tasks, clonedNextTask: null };
  if (nextStatus === 'done' && !target.completed) {
    return toggleTaskWithRecurrence(tasks, id, todayIso);
  }
  return {
    nextTasks: tasks.map((t) =>
      t.id === id ? { ...t, status: nextStatus, completed: nextStatus === 'done' } : t
    ),
    clonedNextTask: null,
  };
}

/**
 * حالة سجل التنقل (رجوع / تقدم) بين صفحات الملاحظات بأسلوب نوشن
 */
export interface NoteNavHistoryState {
  stack: string[];
  index: number;
}

export function createNoteNavHistory(initialNoteId?: string | null): NoteNavHistoryState {
  if (!initialNoteId) return { stack: [], index: -1 };
  return { stack: [initialNoteId], index: 0 };
}

export function pushNoteNavHistory(
  state: NoteNavHistoryState,
  noteId: string,
  maxEntries = 60
): NoteNavHistoryState {
  if (!noteId) return state;
  const currentId = state.index >= 0 ? state.stack[state.index] : null;
  if (currentId === noteId) return state;
  const truncated = state.index >= 0 ? state.stack.slice(0, state.index + 1) : [];
  const nextStack = [...truncated, noteId];
  if (nextStack.length > maxEntries) {
    const excess = nextStack.length - maxEntries;
    const trimmed = nextStack.slice(excess);
    return { stack: trimmed, index: trimmed.length - 1 };
  }
  return { stack: nextStack, index: nextStack.length - 1 };
}

export function stepNoteNavHistory(
  state: NoteNavHistoryState,
  delta: -1 | 1
): { state: NoteNavHistoryState; targetNoteId: string | null } {
  const nextIndex = state.index + delta;
  if (nextIndex < 0 || nextIndex >= state.stack.length) {
    return { state, targetNoteId: null };
  }
  return {
    state: { stack: state.stack, index: nextIndex },
    targetNoteId: state.stack[nextIndex] || null,
  };
}

export function pruneNoteNavHistory(
  state: NoteNavHistoryState,
  survivingIds: Set<string>,
  fallbackActiveId?: string | null
): NoteNavHistoryState {
  const nextStack: string[] = [];
  let nextIndex = -1;
  for (let i = 0; i < state.stack.length; i++) {
    const id = state.stack[i];
    if (!survivingIds.has(id)) continue;
    if (nextStack.length === 0 || nextStack[nextStack.length - 1] !== id) {
      nextStack.push(id);
    }
    if (i <= state.index) {
      nextIndex = nextStack.length - 1;
    }
  }
  if (nextStack.length === 0) {
    return fallbackActiveId && survivingIds.has(fallbackActiveId)
      ? { stack: [fallbackActiveId], index: 0 }
      : { stack: [], index: -1 };
  }
  const clampedIndex = Math.max(0, Math.min(nextStack.length - 1, nextIndex));
  return { stack: nextStack, index: clampedIndex };
}

/**
 * بناء مسار الصفحات الهرمي (Breadcrumbs) من الصفحة الجذرية حتى الصفحة الحالية مع حماية ضد الحلقات
 */
export function buildNoteBreadcrumbTrail(notes: NoteItem[], targetId?: string | null): NoteItem[] {
  if (!targetId) return [];
  const byId = new Map<string, NoteItem>();
  for (const n of notes) byId.set(n.id, n);
  const trail: NoteItem[] = [];
  const visited = new Set<string>();
  let cur = byId.get(targetId);
  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    trail.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return trail;
}

/**
 * استخراج معرّفات الصفحات الأم لتوسيعها تلقائياً في القائمة الجانبية عند الدخول لصفحة فرعية
 */
export function getAncestorNoteIds(notes: NoteItem[], targetId?: string | null): string[] {
  const trail = buildNoteBreadcrumbTrail(notes, targetId);
  return trail.slice(0, -1).map((n) => n.id);
}

/**
 * حساب رقم العنصر في القوائم المرقّمة مع دعم الصيغتين numbered و number واحترام مستوى الإزاحة
 */
export function computeNumberedListOrder(blocks: NoteBlock[], index: number): number {
  const current = blocks[index];
  if (!current || (current.type !== 'numbered' && current.type !== 'number')) return 1;
  const targetIndent = current.indentLevel || 0;
  let count = 1;
  for (let i = index - 1; i >= 0; i--) {
    const prev = blocks[i];
    if (!prev || (prev.type !== 'numbered' && prev.type !== 'number')) break;
    const prevIndent = prev.indentLevel || 0;
    if (prevIndent < targetIndent) break;
    if (prevIndent === targetIndent) {
      count += 1;
    }
  }
  return count;
}

/**
 * تحديد ما إذا كانت صفحة الملاحظة تستخدم العرض الكامل الحديث للشاشة (افتراضياً true ما لم يُختر عرض مركّز)
 */
export function isNoteFullWidthCanvas(note?: Pick<NoteItem, 'fullWidth'> | null): boolean {
  if (!note) return true;
  return note.fullWidth !== false;
}

export type AlbumTypeFilter = 'all' | 'image' | 'video' | 'fav';
export type AlbumSortMode = 'newest' | 'oldest' | 'name';

export const VIRTUAL_ALBUM_FILTER_PREFIX = 'VIRTUAL:';

export const DEFAULT_ALBUM_CONFIG: AlbumConfig = {
  hiddenFromAllFolders: [],
  hiddenAlbumFolders: [],
  hiddenCustomAlbumIds: [],
  defaultGridDensity: 'large',
  customAlbums: [],
};

export function normalizeAlbumConfig(raw: unknown): AlbumConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      hiddenFromAllFolders: [],
      hiddenAlbumFolders: [],
      hiddenCustomAlbumIds: [],
      defaultGridDensity: 'large',
      customAlbums: [],
    };
  }
  const r = raw as Record<string, unknown>;
  const normalizeFolderList = (val: unknown): string[] => {
    if (!Array.isArray(val)) return [];
    const out: string[] = [];
    const seen = new Set<string>();
    for (const entry of val) {
      const clean = String(entry || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    }
    return out;
  };
  const customAlbums: CustomVirtualAlbum[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  if (Array.isArray(r.customAlbums)) {
    for (const rawAlb of r.customAlbums) {
      if (!rawAlb || typeof rawAlb !== 'object') continue;
      const obj = rawAlb as Record<string, unknown>;
      const id = String(obj.id || '').trim();
      const name = String(obj.name || '').trim();
      if (!id || !name) continue;
      const nameKey = name.toLowerCase();
      if (seenIds.has(id) || seenNames.has(nameKey)) continue;
      seenIds.add(id);
      seenNames.add(nameKey);
      customAlbums.push({
        id,
        name,
        createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : undefined,
      });
    }
  }
  const rawDensity = r.defaultGridDensity;
  const defaultGridDensity: AlbumGridDensity =
    rawDensity === 'medium' || rawDensity === 'compact' || rawDensity === 'large'
      ? rawDensity
      : 'large';
  return {
    hiddenFromAllFolders: normalizeFolderList(r.hiddenFromAllFolders),
    hiddenAlbumFolders: normalizeFolderList(r.hiddenAlbumFolders),
    hiddenCustomAlbumIds: normalizeFolderList(r.hiddenCustomAlbumIds),
    defaultGridDensity,
    customAlbums,
  };
}

export function createCustomVirtualAlbum(
  config: AlbumConfig,
  rawName: string
): { config: AlbumConfig; created: CustomVirtualAlbum | null } {
  const safeCfg = normalizeAlbumConfig(config);
  const name = rawName.trim();
  if (!name) return { config: safeCfg, created: null };
  const exists = safeCfg.customAlbums.some(
    (a) => a.name.trim().toLowerCase() === name.toLowerCase()
  );
  if (exists) return { config: safeCfg, created: null };
  const created: CustomVirtualAlbum = {
    id: `valb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    createdAt: new Date().toISOString(),
  };
  return {
    config: {
      ...safeCfg,
      customAlbums: [...safeCfg.customAlbums, created],
    },
    created,
  };
}

export function renameCustomVirtualAlbum(
  config: AlbumConfig,
  albumId: string,
  rawNewName: string
): AlbumConfig {
  const safeCfg = normalizeAlbumConfig(config);
  const nextName = rawNewName.trim();
  if (!nextName) return safeCfg;
  const duplicate = safeCfg.customAlbums.some(
    (a) => a.id !== albumId && a.name.trim().toLowerCase() === nextName.toLowerCase()
  );
  if (duplicate) return safeCfg;
  return {
    ...safeCfg,
    customAlbums: safeCfg.customAlbums.map((a) =>
      a.id === albumId ? { ...a, name: nextName } : a
    ),
  };
}

export function deleteCustomVirtualAlbum(
  config: AlbumConfig,
  items: MediaItem[],
  albumId: string
): { config: AlbumConfig; items: MediaItem[] } {
  const safeCfg = normalizeAlbumConfig(config);
  const target = safeCfg.customAlbums.find((a) => a.id === albumId);
  const nextConfig: AlbumConfig = {
    ...safeCfg,
    customAlbums: safeCfg.customAlbums.filter((a) => a.id !== albumId),
    hiddenCustomAlbumIds: (safeCfg.hiddenCustomAlbumIds || []).filter((id) => id !== albumId),
  };
  if (!target) return { config: nextConfig, items };
  const nextItems = items.map((item) => {
    if (!Array.isArray(item.virtualAlbums) || item.virtualAlbums.length === 0) return item;
    const filtered = item.virtualAlbums.filter((v) => v !== albumId && v !== target.name);
    if (filtered.length === item.virtualAlbums.length) return item;
    return { ...item, virtualAlbums: filtered };
  });
  return { config: nextConfig, items: nextItems };
}

/**
 * ربط أو إزالة صور/فيديوهات في ألبوم مخصص داخل التطبيق بدون نسخ الملفات على القرص إطلاقاً.
 * يمكن للعنصر الواحد أن يظهر في عدة ألبومات مخصصة في الوقت نفسه عبر virtualAlbums فقط.
 */
export function toggleMediaItemsInVirtualAlbum(
  items: MediaItem[],
  itemIds: string[],
  albumId: string,
  mode: 'toggle' | 'add' | 'remove' = 'toggle'
): MediaItem[] {
  if (!albumId || itemIds.length === 0) return items;
  const idSet = new Set(itemIds);
  let shouldAdd = mode === 'add';
  if (mode === 'toggle') {
    const targeted = items.filter((m) => idSet.has(m.id));
    const allAlreadyIn =
      targeted.length > 0 &&
      targeted.every((m) => Array.isArray(m.virtualAlbums) && m.virtualAlbums.includes(albumId));
    shouldAdd = !allAlreadyIn;
  }

  let changed = false;
  const next = items.map((item) => {
    if (!idSet.has(item.id)) return item;
    const current = Array.isArray(item.virtualAlbums) ? item.virtualAlbums : [];
    const hasIt = current.includes(albumId);
    if (shouldAdd && !hasIt) {
      changed = true;
      return { ...item, virtualAlbums: [...current, albumId] };
    }
    if (!shouldAdd && hasIt) {
      changed = true;
      return { ...item, virtualAlbums: current.filter((v) => v !== albumId) };
    }
    return item;
  });

  return changed ? next : items;
}

export function toggleAlbumFolderHiddenFromAll(
  config: AlbumConfig,
  folderName: string
): AlbumConfig {
  const safeCfg = normalizeAlbumConfig(config);
  const clean = folderName.trim();
  if (!clean) return safeCfg;
  const exists = safeCfg.hiddenFromAllFolders.includes(clean);
  return {
    ...safeCfg,
    hiddenFromAllFolders: exists
      ? safeCfg.hiddenFromAllFolders.filter((f) => f !== clean)
      : [...safeCfg.hiddenFromAllFolders, clean],
  };
}

export function toggleAlbumFolderHiddenFromBar(
  config: AlbumConfig,
  folderName: string
): AlbumConfig {
  const safeCfg = normalizeAlbumConfig(config);
  const clean = folderName.trim();
  if (!clean) return safeCfg;
  const exists = safeCfg.hiddenAlbumFolders.includes(clean);
  return {
    ...safeCfg,
    hiddenAlbumFolders: exists
      ? safeCfg.hiddenAlbumFolders.filter((f) => f !== clean)
      : [...safeCfg.hiddenAlbumFolders, clean],
  };
}

export function getVisibleDiskFoldersForAlbumBar(
  allFolders: string[],
  config?: AlbumConfig
): string[] {
  const hidden = new Set(config?.hiddenAlbumFolders || []);
  return allFolders.filter((f) => !hidden.has(f));
}

export function toggleCustomVirtualAlbumHidden(
  config: AlbumConfig,
  albumId: string
): AlbumConfig {
  const safeCfg = normalizeAlbumConfig(config);
  const clean = albumId.trim();
  if (!clean) return safeCfg;
  const current = safeCfg.hiddenCustomAlbumIds || [];
  const exists = current.includes(clean);
  return {
    ...safeCfg,
    hiddenCustomAlbumIds: exists
      ? current.filter((id) => id !== clean)
      : [...current, clean],
  };
}

export function getVisibleCustomVirtualAlbumsForBar(
  config?: AlbumConfig
): CustomVirtualAlbum[] {
  const albums = config?.customAlbums || [];
  const hidden = new Set(config?.hiddenCustomAlbumIds || []);
  return albums.filter((a) => !hidden.has(a.id));
}

/**
 * يحدد تبويب مركز الإعدادات المناسب تلقائياً عند الضغط على Ctrl+S بحسب النافذة المفتوحة حالياً.
 */
export function resolveSettingsTabForContext(
  activeNavTab: string,
  maximizedWindowId?: string | null
): SettingsTabId {
  const raw = String(maximizedWindowId || activeNavTab || 'home').toLowerCase();
  if (raw === 'home' || raw === 'win-clock') return 'home';
  if (raw === 'album' || raw === 'win-album') return 'album';
  if (raw === 'notes' || raw === 'win-notes') return 'notes';
  if (raw === 'library' || raw === 'win-library') return 'library';
  if (raw === 'series' || raw === 'win-series') return 'series';
  if (raw === 'music' || raw === 'win-music') return 'music';
  if (raw === 'tasks' || raw === 'planner' || raw === 'win-tasks') return 'planner';
  if (raw === 'manga' || raw === 'win-manga') return 'manga';
  return 'home';
}

export function countMediaInCustomVirtualAlbum(
  items: MediaItem[],
  album: CustomVirtualAlbum
): number {
  let count = 0;
  for (let i = 0; i < items.length; i++) {
    const v = items[i]?.virtualAlbums;
    if (Array.isArray(v) && (v.includes(album.id) || v.includes(album.name))) {
      count += 1;
    }
  }
  return count;
}

export interface AlbumFilterOptions {
  typeFilter: AlbumTypeFilter;
  folderFilter: string;
  searchQuery?: string;
  sortBy: AlbumSortMode;
  hiddenFromAllFolders?: string[];
  customAlbums?: CustomVirtualAlbum[];
}

/**
 * تصفية وفرز عناصر الألبوم بسرعة عالية باستخدام مقارنة سلاسل ISO المباشرة بدلاً من localeCompare البطيء
 * مع دعم إخفاء مجلدات محددة من «كل الصور» ودعم الألبومات المخصصة داخل التطبيق بدون تكرار الملفات.
 */
export function filterAndSortAlbumMedia(
  items: MediaItem[],
  options: AlbumFilterOptions
): MediaItem[] {
  const { typeFilter, folderFilter, sortBy } = options;
  const query = (options.searchQuery || '').trim().toLowerCase();
  const hiddenFromAllSet =
    options.hiddenFromAllFolders && options.hiddenFromAllFolders.length > 0
      ? new Set(options.hiddenFromAllFolders)
      : null;

  const isVirtualFilter = Boolean(
    folderFilter && folderFilter.startsWith(VIRTUAL_ALBUM_FILTER_PREFIX)
  );
  const virtualAlbumId = isVirtualFilter
    ? folderFilter.slice(VIRTUAL_ALBUM_FILTER_PREFIX.length)
    : '';
  const matchedVirtualAlbumName = isVirtualFilter
    ? options.customAlbums?.find((a) => a.id === virtualAlbumId)?.name || ''
    : '';

  const filtered: MediaItem[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item) continue;
    if (typeFilter === 'image' && item.mediaType !== 'image') continue;
    if (typeFilter === 'video' && item.mediaType !== 'video') continue;
    if (typeFilter === 'fav' && !item.favorite) continue;

    if (folderFilter === 'FAV') {
      if (!item.favorite) continue;
    } else if (folderFilter === 'MEMORIES') {
      if (!item.virtualAlbums?.includes('الذكريات')) continue;
    } else if (folderFilter === 'PICKS') {
      if (!item.virtualAlbums?.includes('مختارات')) continue;
    } else if (isVirtualFilter) {
      const memberships = item.virtualAlbums;
      const inAlbum =
        Array.isArray(memberships) &&
        (memberships.includes(virtualAlbumId) ||
          (matchedVirtualAlbumName !== '' && memberships.includes(matchedVirtualAlbumName)));
      if (!inAlbum) continue;
    } else if (folderFilter && folderFilter !== 'ALL') {
      if (item.folder !== folderFilter) continue;
    } else if (hiddenFromAllSet && item.folder && hiddenFromAllSet.has(item.folder)) {
      continue;
    }

    if (query) {
      const title = (item.title || '').toLowerCase();
      const folder = (item.folder || '').toLowerCase();
      const date = (item.dateTaken || '').toLowerCase();
      const place = (item.place || '').toLowerCase();
      const hasTag = Array.isArray(item.tags) && item.tags.some((t) => t.toLowerCase().includes(query));
      if (!title.includes(query) && !folder.includes(query) && !date.includes(query) && !place.includes(query) && !hasTag) {
        continue;
      }
    }

    filtered.push(item);
  }

  if (sortBy === 'name') {
    filtered.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ar'));
  } else if (sortBy === 'oldest') {
    filtered.sort((a, b) => {
      const da = a.dateTaken || '';
      const db = b.dateTaken || '';
      return da < db ? -1 : da > db ? 1 : 0;
    });
  } else {
    filtered.sort((a, b) => {
      const da = a.dateTaken || '';
      const db = b.dateTaken || '';
      return db < da ? -1 : db > da ? 1 : 0;
    });
  }

  return filtered;
}

/**
 * حساب نافذة العرض الافتراضي (Virtualization Overscan) بحجم رشيق لتجنّب تحميل آلاف الصور في DOM دفعة واحدة
 */
export function computeVirtualOverscanWindow(
  scrollTop: number,
  viewportHeight: number,
  overscanPx = 750
): { start: number; end: number } {
  const safeScroll = Math.max(0, Number.isFinite(scrollTop) ? scrollTop : 0);
  const safeHeight = Math.max(200, Number.isFinite(viewportHeight) ? viewportHeight : 720);
  const safeOverscan = Math.max(120, Number.isFinite(overscanPx) ? overscanPx : 750);
  return {
    start: Math.max(0, safeScroll - safeOverscan),
    end: safeScroll + safeHeight + safeOverscan,
  };
}

/**
 * استخراج الصور المجاورة للصورة المفتوحة حالياً لتحميلها مسبقاً في الخلفية بترتيب الأولوية (التالي، السابق، ما بعد التالي)
 */
export function getAdjacentPhotoPreloadTargets(
  items: MediaItem[],
  currentId: string,
  radius = 1
): MediaItem[] {
  const images = items.filter((item) => item && item.mediaType === 'image');
  if (images.length <= 1) return [];
  const idx = images.findIndex((item) => item.id === currentId);
  if (idx < 0) return [];

  const safeRadius = Math.max(1, Math.min(3, Math.floor(radius)));
  const targets: MediaItem[] = [];
  const seen = new Set<string>([currentId]);

  for (let offset = 1; offset <= safeRadius; offset++) {
    const nextItem = images[idx + offset];
    if (nextItem && !seen.has(nextItem.id)) {
      seen.add(nextItem.id);
      targets.push(nextItem);
    }
    const prevItem = images[idx - offset];
    if (prevItem && !seen.has(prevItem.id)) {
      seen.add(prevItem.id);
      targets.push(prevItem);
    }
  }

  const lookAhead = images[idx + safeRadius + 1];
  if (lookAhead && !seen.has(lookAhead.id)) {
    targets.push(lookAhead);
  }

  return targets;
}

export interface FilmstripWindowResult {
  items: MediaItem[];
  startIndex: number;
  activeIndex: number;
  total: number;
}

/**
 * حساب شريحة شريط المصغرات (Filmstrip) المتمركزة حول الصورة النشطة للحفاظ على أداء ثابت حتى مع آلاف الصور
 */
export function computeFilmstripWindow(
  items: MediaItem[],
  activeId: string,
  maxVisible = 21
): FilmstripWindowResult {
  const total = items.length;
  if (total === 0) {
    return { items: [], startIndex: 0, activeIndex: -1, total: 0 };
  }
  const activeIndex = Math.max(0, items.findIndex((it) => it.id === activeId));
  const limit = Math.max(3, Math.floor(maxVisible));
  if (total <= limit) {
    return { items, startIndex: 0, activeIndex, total };
  }

  const half = Math.floor(limit / 2);
  let startIndex = activeIndex - half;
  if (startIndex < 0) startIndex = 0;
  if (startIndex + limit > total) startIndex = total - limit;

  return {
    items: items.slice(startIndex, startIndex + limit),
    startIndex,
    activeIndex,
    total,
  };
}


