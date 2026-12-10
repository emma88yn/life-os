import test from 'node:test';
import assert from 'node:assert/strict';
import type { MediaItem } from '../types/nexus';
import {
  parseSeasonEpisode,
  createCustomWindowConfig,
  reorderWindowsList,
  mergeDesignWithTheme,
  DEFAULT_DESIGN_CONFIG,
  DEFAULT_WINDOWS,
  createInitialDatabase,
  normalizeDesktopShellConfig,
  resolveDesktopWindowLayer,
  computeDesktopShellGlassTokens,
  computeMonitorAlignedWallpaperStyle,
  computeWorkAreaBounds,
  selectHomeClockTasks,
  normalizeVaultPathInput,
  extractFolderDisplayName,
  normalizeNoteItem,
  createNewNote,
  createSubpageInNote,
  deleteNoteAndCleanupLinks,
  getDirectSubpages,
  getUnlinkedDirectSubpages,
  countNestedSubpages,
  matchesSlashCommandQuery,
  applyTableEnterAction,
  appendTableColumn,
  appendTableRow,
  removeTableRowAt,
  removeTableColumnAt,
  resolveTableDeleteChord,
  deleteTableColumnAndFocus,
  deleteTableRowAndFocus,
  normalizeTaskItem,
  normalizeGoalItem,
  isDatabasePopulated,
  DEFAULT_MEDIA_BATCH_SIZE,
  HOME_MINI_PREVIEW_LIMIT,
  selectLatestMediaItems,
  sliceMediaBatch,
  computeNextMediaBatchLimit,
  buildVideoFramePreviewUrl,
  extractLocalPathFromMediaUrl,
  parseSubtitleContent,
  findActiveSubtitleCues,
  selectPreferredSubtitleTrack,
  sortSubtitleTracksByPriority,
  computeVirtualPdfPageRange,
  selectVisiblePdfPageFromRects,
  mergePdfRenderWindow,
  handleNoteBlockEnterKey,
  handleNoteBlockBackspaceKey,
  applyMarkdownBlockShortcut,
  toggleHabitDate,
  calculateHabitStreak,
  getLastNDaysIso,
  buildMonthCalendarGrid,
  computeFinanceSummary,
  exportNoteToMarkdown,
  extractWikiLinks,
  computeNoteBacklinks,
  computeNoteWordStats,
  buildKnowledgeGraphData,
  computeTaskMetrics,
  classifyEisenhowerQuadrant,
  computeHorizontalWindowWidth,
  shouldDockNotesSidebar,
  buildTaskItem,
  resolveVideoSurfaceTap,
  parseNaturalTaskInput,
  toggleTaskWithRecurrence,
  evaluateQuickMath,
  computeDailyWorkloadStats,
  normalizeFocusStats,
  parsePastedNoteText,
  isSupportedImageFile,
  isSupportedVideoFile,
  needsImageServerConvert,
  isTranscodePreferredVideo,
  hasRealFilesystemPath,
  resolveDisplayImageUrl,
  resolvePlayableVideoUrl,
  normalizeFsPath,
  isPathInsideRoot,
  reconcileMediaItemsWithDisk,
  reconcileBooksWithDisk,
  reconcileTvEpisodesWithDisk,
  createNoteHistoryState,
  pushNoteHistorySnapshot,
  undoNoteHistory,
  redoNoteHistory,
  stripNotionIdSuffix,
  extractNotionIdSuffix,
  parseCsvRows,
  parseNotionCsvToNote,
  parseNotionMarkdownToNote,
  parseNotionHtmlToNote,
  parseNotionPastePayload,
  buildNotionPagesFromVirtualFiles,
  mergeNotesForSync,
  sanitizeExternalHttpUrl,
  resolveAdjacentEpisode,
  reorderWindowsByDrag,
  cycleWindowMosaicSize,
  shouldTriggerWidgetDoubleClick,
  selectContinueWatchingEpisode,
  selectContinueReadingBook,
  computeAdaptiveGlassTokens,
  reorderArrayItem,
  createMangaProject,
  createMangaChapter,
  createMangaPage,
  createMangaPanel,
  createMangaDialogueLine,
  normalizeMangaProject,
  exportMangaChapterToMarkdown,
  buildVideoResumeFrameUrl,
  computeJustifiedGalleryRows,
  isSupportedAudioFile,
  reconcileAudioTracksWithDisk,
  format24HourClockParts,
  formatAudioTimecode,
  updateWindowMosaicLayout,
  applyHomeLayoutPreset,
  recordPlayedVideoHistory,
  buildAudioCoverUrl,
  buildAlbumVideoThumbUrl,
  resolveResumeSeekTime,
  shouldPersistPlaybackProgress,
  sortAudioTracksByMode,
  reorderAudioTrackCustomOrder,
  countStoryWords,
  isTranscodePreferredAudio,
  buildAudioTranscodeUrl,
  resolveAcousticPlaybackCandidates,
  normalizeLastAudioSession,
  selectContinueListeningItem,
  applyAudioProgressToDatabase,
  computeHomePhotosTargetRowHeight,
  shouldUseProportionalHomeLayout,
  formatPlayerTimecode,
  formatPlayerDurationLabel,
  resolvePlayerSideZone,
  computePlayerGestureAdjustment,
  resolvePlayerKeyboardAction,
  PLAYER_SEEK_STEP_SECONDS,
  resolvePlayerPlayToggleOutcome,
  formatSeekFlashLabel,
  computeCursorZoomTransform,
  computeAspectCropBox,
  buildEditedPhotoFilterCss,
  formatPhotoMegapixelsAndRatio,
  formatBytesDetailed,
  isAudioTrackVideoItem,
  selectMusicLibraryContinueListeningItem,
  computeGalleryTimelineLayout,
  findActiveGalleryYear,
  computeProportionalYearMarkers,
  formatArabicGalleryMonthYear,
  buildAlbumImageThumbUrl,
  buildMediaSessionMetadataPayload,
  classifyExternalMediaPath,
  stepExternalSiblingIndex,
  toExternalPhotoMediaItem,
  computeBookProgressPercent,
  computeEpisodeProgressPercent,
  computeAudioProgressPercent,
  planAutoFullscreenOnOpen,
  shouldExitFullscreenOnPlayerClose,
  isAlbumOnlyVideoContext,
  resolvePostDeleteViewerItem,
  computeVideoPixelCrop,
  buildAtempoFilterChain,
  computeEditedVideoOutputDuration,
  createNoteNavHistory,
  pushNoteNavHistory,
  stepNoteNavHistory,
  pruneNoteNavHistory,
  buildNoteBreadcrumbTrail,
  getAncestorNoteIds,
  computeNumberedListOrder,
  isNoteFullWidthCanvas,
  filterAndSortAlbumMedia,
  computeVirtualOverscanWindow,
  getAdjacentPhotoPreloadTargets,
  computeFilmstripWindow,
  planVideoEditMode,
  buildVideoEditFfmpegArgs,
  formatPreciseVideoTimecode,
  resizeVideoCropRect,
  normalizeVideoRotation,
  pruneDeletedMediaFromHistory,
  resolveLightboxImageStep,
  resolveAutoSyncTargetForWindow,
  formatAutoSyncResultToast,
  isEditableNonSeriesVideoContext,
  buildVideoSnapshotFilename,
  resolveSnapshotSaveDir,
  clampAudioSeekTime,
  resolveUnmutedAudioVolume,
  shouldRecordFocusSessionCompletion,
  extractYearFromIsoDate,
  applyTaskStatusWithRecurrence,
  getTodayIsoDate,
  shouldAutoFullscreenWindow,
  shouldAlbumItemOpenFullscreenModal,
  shouldAudioEngineContinueAfterAsyncLoad,
  shouldAllowMediaSessionAudioResume,
  shouldMuteVideoDuringInitialSeek,
  shouldUseServerProbeForDuration,
  evaluateMediaPlaybackAuthorization,
  shouldMountContinueWatchingPreviewVideo,
  shouldUnmuteAfterDirectSeek,
  compareEpisodesByName,
  DEFAULT_ALBUM_CONFIG,
  VIRTUAL_ALBUM_FILTER_PREFIX,
  normalizeAlbumConfig,
  createCustomVirtualAlbum,
  renameCustomVirtualAlbum,
  deleteCustomVirtualAlbum,
  toggleMediaItemsInVirtualAlbum,
  toggleAlbumFolderHiddenFromAll,
  toggleAlbumFolderHiddenFromBar,
  getVisibleDiskFoldersForAlbumBar,
  countMediaInCustomVirtualAlbum,
  toggleCustomVirtualAlbumHidden,
  getVisibleCustomVirtualAlbumsForBar,
  resolveTimelineContentYFromRatio,
  resolveTimelineIndicatorRatio,
  resolveTimelinePeriodAtContentY,
  resolveSettingsTabForContext,
  extractArabicMonthName,
  resolveAlbumUnifiedStep,
} from './nexusLogic.ts';

test('sliceMediaBatch loads latest 12 items in Home mini-window and 48-item batches when Album is entered', () => {
  const mockMedia = Array.from({ length: 9305 }, (_, i) => ({
    id: `img-${i}`,
    dateTaken: `2026-10-${String((i % 28) + 1).padStart(2, '0')}`,
    mediaType: (i % 3 === 0 ? 'video' : 'image') as 'image' | 'video',
  }));

  const latestHome = selectLatestMediaItems(mockMedia, HOME_MINI_PREVIEW_LIMIT);
  assert.equal(latestHome.length, 12);
  assert.equal(latestHome[0].dateTaken, '2026-10-28');

  const inactive = sliceMediaBatch(mockMedia, DEFAULT_MEDIA_BATCH_SIZE, false);
  assert.equal(inactive.visibleItems.length, 12);
  assert.equal(inactive.totalCount, 9305);
  assert.equal(inactive.remainingCount, 9293);
  assert.equal(inactive.hasMore, true);

  const activeFirstBatch = sliceMediaBatch(mockMedia, DEFAULT_MEDIA_BATCH_SIZE, true);
  assert.equal(activeFirstBatch.visibleItems.length, 48);
  assert.equal(activeFirstBatch.remainingCount, 9257);
  assert.equal(activeFirstBatch.hasMore, true);

  const nextLimit = computeNextMediaBatchLimit(DEFAULT_MEDIA_BATCH_SIZE, mockMedia.length, 48);
  assert.equal(nextLimit, 96);
});

test('parseSubtitleContent and findActiveSubtitleCues parse SRT, WebVTT, and ASS subtitles accurately', () => {
  const srtSample = `1
00:00:05,000 --> 00:00:09,500
مرحباً بكم في مشغل NEXUS السينمائي

2
00:00:12,200 --> 00:00:16,800
{\\an8}الترجمة المدمجة تعمل تلقائياً`;

  const cues = parseSubtitleContent(srtSample);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startSec, 5);
  assert.equal(cues[0].endSec, 9.5);
  assert.equal(cues[0].text, 'مرحباً بكم في مشغل NEXUS السينمائي');
  assert.equal(cues[1].text, 'الترجمة المدمجة تعمل تلقائياً');

  const activeAt7 = findActiveSubtitleCues(cues, 7.0, 0);
  assert.equal(activeAt7.length, 1);
  assert.equal(activeAt7[0].text, 'مرحباً بكم في مشغل NEXUS السينمائي');

  const assSample = `[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:01:00.00,0:01:04.50,Default,,0,0,0,,{\\pos(192,220)}حلقة قيامة أرطغرل\\Nمترجمة للعربية`;
  const assCues = parseSubtitleContent(assSample);
  assert.equal(assCues.length, 1);
  assert.equal(assCues[0].startSec, 60);
  assert.equal(assCues[0].text, 'حلقة قيامة أرطغرل\nمترجمة للعربية');

  assert.equal(
    extractLocalPathFromMediaUrl('/api/local-file?path=C%3A%2FVideos%2FEp05.mkv'),
    'C:/Videos/Ep05.mkv'
  );
  assert.equal(
    buildVideoFramePreviewUrl('/api/local-file?path=C%3A%2FVideos%2FEp05.mp4'),
    '/api/local-file?path=C%3A%2FVideos%2FEp05.mp4#t=0.8'
  );
});

test('createInitialDatabase starts clean with 7 spatial mosaic windows (Tasks integrated inside Notes) and no Stremio window', () => {
  const db = createInitialDatabase();
  assert.equal(db.mediaItems.length, 0);
  assert.equal(db.books.length, 0);
  assert.equal(db.tvEpisodes.length, 0);
  assert.equal(db.notes.length, 0);
  assert.equal(db.tasks.length, 0);
  assert.equal(db.annualGoals.length, 0);
  assert.equal(db.mangaProjects?.length, 0);
  assert.equal(db.audioTracks?.length, 0);
  assert.equal(db.playedVideoHistory?.length, 0);
  assert.equal(db.windows.length, 7);
  assert.equal(db.windows.some((w) => w.id === 'win-stremio'), false);
  assert.equal(db.windows.some((w) => w.id === 'win-tasks'), false);
  assert.equal(db.windows.some((w) => w.id === 'win-manga'), true);
  assert.equal(db.windows.some((w) => w.id === 'win-clock'), true);
  assert.equal(db.windows.some((w) => w.id === 'win-music'), true);
  assert.equal(db.windows.find((w) => w.id === 'win-notes')?.mosaicCols, 4);
});

test('handleNoteBlockEnterKey splits block at cursor, continues lists, and exits empty list on Enter', () => {
  const initialBlocks = [
    { id: 'b-1', type: 'p' as const, content: 'السطر الأولالسطر الثاني' },
  ];

  // 1. Pressing Enter in the middle of a paragraph splits it into two blocks
  const splitRes = handleNoteBlockEnterKey(initialBlocks, 'b-1', 11);
  assert.equal(splitRes.blocks.length, 2);
  assert.equal(splitRes.blocks[0].content, 'السطر الأول');
  assert.equal(splitRes.blocks[1].content, 'السطر الثاني');
  assert.equal(splitRes.focusBlockId, splitRes.blocks[1].id);
  assert.equal(splitRes.focusCursorPos, 0);

  // 2. Pressing Enter on a non-empty bullet block creates a new bullet block below
  const bulletBlocks = [{ id: 'b-bullet', type: 'bullet' as const, content: 'نقطة أولى' }];
  const nextBulletRes = handleNoteBlockEnterKey(bulletBlocks, 'b-bullet', 9);
  assert.equal(nextBulletRes.blocks.length, 2);
  assert.equal(nextBulletRes.blocks[1].type, 'bullet');
  assert.equal(nextBulletRes.blocks[1].content, '');

  // 3. Pressing Enter on an empty bullet block converts it to a regular paragraph ('p')
  const emptyBulletRes = handleNoteBlockEnterKey(nextBulletRes.blocks, nextBulletRes.blocks[1].id, 0);
  assert.equal(emptyBulletRes.blocks.length, 2);
  assert.equal(emptyBulletRes.blocks[1].type, 'p');
});

test('handleNoteBlockBackspaceKey merges blocks at cursor position 0 and resets list types', () => {
  const blocks = [
    { id: 'b-1', type: 'p' as const, content: 'بداية ' },
    { id: 'b-2', type: 'p' as const, content: 'تكملة النص' },
  ];
  const merged = handleNoteBlockBackspaceKey(blocks, 'b-2');
  assert.equal(merged.handled, true);
  assert.equal(merged.blocks.length, 1);
  assert.equal(merged.blocks[0].content, 'بداية تكملة النص');
  assert.equal(merged.focusBlockId, 'b-1');
  assert.equal(merged.focusCursorPos, 6);

  // Backspace at start of a bullet block converts it to 'p' before merging
  const listBlocks = [
    { id: 'b-1', type: 'p' as const, content: 'عنوان' },
    { id: 'b-2', type: 'todo' as const, content: 'مهمة', checked: false },
  ];
  const demoted = handleNoteBlockBackspaceKey(listBlocks, 'b-2');
  assert.equal(demoted.handled, true);
  assert.equal(demoted.blocks.length, 2);
  assert.equal(demoted.blocks[1].type, 'p');
});

test('applyMarkdownBlockShortcut converts # , - , 1. , [] , > prefixes into rich block types', () => {
  const block = { id: 'b-1', type: 'p' as const, content: '' };

  const h1Res = applyMarkdownBlockShortcut(block, '# عنوان رئيسي');
  assert.equal(h1Res.matched, true);
  assert.equal(h1Res.updatedBlock.type, 'h1');
  assert.equal(h1Res.updatedBlock.content, 'عنوان رئيسي');

  const todoRes = applyMarkdownBlockShortcut(block, '[] مهمة سريعة');
  assert.equal(todoRes.matched, true);
  assert.equal(todoRes.updatedBlock.type, 'todo');
  assert.equal(todoRes.updatedBlock.content, 'مهمة سريعة');
  assert.equal(todoRes.updatedBlock.checked, false);

  const bulletRes = applyMarkdownBlockShortcut(block, '- عنصر');
  assert.equal(bulletRes.matched, true);
  assert.equal(bulletRes.updatedBlock.type, 'bullet');
  assert.equal(bulletRes.updatedBlock.content, 'عنصر');
});

test('normalizeVaultPathInput and extractFolderDisplayName handle Windows and Unix paths accurately', () => {
  assert.equal(
    normalizeVaultPathInput('  "C:\\Users\\a88yn\\Documents(1)\\Life_OS\\" '),
    'C:/Users/a88yn/Documents(1)/Life_OS'
  );
  assert.equal(
    extractFolderDisplayName('C:\\Users\\a88yn\\Documents(1)\\Life_OS'),
    'Life_OS'
  );
  assert.equal(
    normalizeVaultPathInput('/tmp/custom_vault/'),
    '/tmp/custom_vault'
  );
  assert.equal(extractFolderDisplayName('/tmp/custom_vault/'), 'custom_vault');
});

test('createNewNote and normalizeNoteItem never pre-fill title, tags, or block content with placeholder text', () => {
  const fresh = createNewNote();
  assert.equal(fresh.title, '');
  assert.equal(fresh.subtitle, '');
  assert.deepEqual(fresh.tags, []);
  assert.equal(fresh.blocks.length, 1);
  assert.equal(fresh.blocks[0].content, '');

  const legacyNote = {
    id: 'note-1792353164255',
    title: 'ملاحظة جديدة',
    folder: 'عام',
    tags: ['عام'],
    linkedNoteTitles: ['ملاحظة أخرى'],
    blocks: [
      { id: 'b-1', type: 'h1', content: 'عنوان الملاحظة' },
      { id: 'b-2', type: 'text', content: 'محتوى تجريبي' },
    ],
    updatedAt: '2026-10-19',
  };
  const normalized = normalizeNoteItem(legacyNote);
  assert.equal(normalized.id, 'note-1792353164255');
  assert.equal(normalized.title, '');
  assert.equal(normalized.subtitle, 'عنوان الملاحظة');
  assert.equal(normalized.category, 'عام');
  assert.deepEqual(normalized.tags, []);
  assert.deepEqual(normalized.linkedIds, ['ملاحظة أخرى']);
  assert.equal(normalized.blocks[1].type, 'p');
});

test('normalizeTaskItem and normalizeGoalItem support both legacy and current schemas', () => {
  const legacyTask = {
    id: 'tsk-1',
    title: 'مراجعة الكود',
    dayOfWeek: 'الأحد',
    status: 'Done',
    priority: 'High',
  };
  const normTask = normalizeTaskItem(legacyTask);
  assert.equal(normTask.day, 'الأحد');
  assert.equal(normTask.completed, true);
  assert.equal(normTask.priority, 'high');

  const legacyGoal = {
    id: 'g-1',
    title: 'قراءة 30 كتاباً',
    progress: 100,
  };
  const normGoal = normalizeGoalItem(legacyGoal);
  assert.equal(normGoal.completed, true);
  assert.equal(normGoal.progress, 100);
});

test('isDatabasePopulated detects existing database content accurately', () => {
  assert.equal(isDatabasePopulated(null), false);
  assert.equal(isDatabasePopulated({ notes: [], tasks: [] }), false);
  assert.equal(isDatabasePopulated({ gallery: [{ id: 'm1' }] }), true);
  assert.equal(isDatabasePopulated({ notes: [{ id: 'n1' }] }), true);
});

test('parseSeasonEpisode extracts SxxExx accurately from episode filenames', () => {
  const res1 = parseSeasonEpisode('Dirilis.Ertugrul.S03E05.1080p.NOOR.WEB-DL.AAC2.0.H264.mkv', 0);
  assert.equal(res1.season, 3);
  assert.equal(res1.episode, 5);

  const res2 = parseSeasonEpisode('الحلقة 14 كاملة.mp4', 2);
  assert.equal(res2.season, 1);
  assert.equal(res2.episode, 14);
});

test('createCustomWindowConfig and reorderWindowsList manage dynamic windows cleanly', () => {
  const newWin = createCustomWindowConfig({
    title: 'تتبع العادات اليومية',
    customType: 'checklist',
    accentColor: '#10b981',
    colSpan: 2,
    existingWindowsCount: DEFAULT_WINDOWS.length,
  });
  assert.equal(newWin.title, 'تتبع العادات اليومية');
  assert.equal(newWin.kind, 'custom');
  assert.equal(newWin.colSpan, 2);
  assert.equal(newWin.order, DEFAULT_WINDOWS.length + 1);

  const combined = [...DEFAULT_WINDOWS, newWin];
  const movedUp = reorderWindowsList(combined, newWin.id, 'up');
  assert.equal(movedUp[movedUp.length - 2].id, newWin.id);
});

test('mergeDesignWithTheme updates theme colors while preserving layout preferences', () => {
  assert.equal(DEFAULT_DESIGN_CONFIG.themeId, 'adaptive_glass');
  assert.equal(DEFAULT_DESIGN_CONFIG.adaptiveGlassTint, true);
  assert.equal(DEFAULT_WINDOWS.length, 7);

  const customLayout = { ...DEFAULT_DESIGN_CONFIG, gridCols: 4 as const, cardRadiusPx: 24 };
  const merged = mergeDesignWithTheme(customLayout, 'royal_emerald');
  assert.equal(merged.themeId, 'royal_emerald');
  assert.equal(merged.gridCols, 4);
  assert.equal(merged.cardRadiusPx, 24);
  assert.equal(merged.primaryAccent, '#10b981');
  assert.equal(merged.adaptiveGlassTint, false);

  const navyMerged = mergeDesignWithTheme(merged, 'navy_slate');
  assert.equal(navyMerged.themeId, 'navy_slate');
  assert.equal(navyMerged.primaryAccent, '#94a3b8');
  assert.equal(navyMerged.bgColor, '#070d1b');

  const glassMerged = mergeDesignWithTheme(navyMerged, 'adaptive_glass');
  assert.equal(glassMerged.themeId, 'adaptive_glass');
  assert.equal(glassMerged.adaptiveGlassTint, true);
});

test('toggleHabitDate, calculateHabitStreak, and getLastNDaysIso manage habit tracking accurately', () => {
  const habit = {
    id: 'h-1',
    title: 'قراءة 20 صفحة',
    category: 'تطوير',
    color: '#10b981',
    targetDaysPerWeek: 7,
    completedDates: ['2026-10-17', '2026-10-18'],
    createdAt: '2026-10-01',
  };

  const added = toggleHabitDate(habit, '2026-10-19');
  assert.deepEqual(added.completedDates, ['2026-10-17', '2026-10-18', '2026-10-19']);
  assert.equal(calculateHabitStreak(added.completedDates, '2026-10-19'), 3);

  // Streak still counts consecutive days ending yesterday if today is not yet checked
  assert.equal(calculateHabitStreak(habit.completedDates, '2026-10-19'), 2);

  const removed = toggleHabitDate(added, '2026-10-18');
  assert.deepEqual(removed.completedDates, ['2026-10-17', '2026-10-19']);
  assert.equal(calculateHabitStreak(removed.completedDates, '2026-10-19'), 1);

  const last7 = getLastNDaysIso(7, '2026-10-19');
  assert.equal(last7.length, 7);
  assert.equal(last7[0].iso, '2026-10-13');
  assert.equal(last7[6].iso, '2026-10-19');
});

test('buildMonthCalendarGrid generates a complete 42-cell Saturday-first calendar grid', () => {
  const grid = buildMonthCalendarGrid(2026, 9); // October 2026 (0-indexed month 9)
  assert.equal(grid.length, 42);
  const inMonthCount = grid.filter((c) => c.inCurrentMonth).length;
  assert.equal(inMonthCount, 31);
  assert.ok(grid.some((c) => c.iso === '2026-10-01' && c.inCurrentMonth));
  assert.ok(grid.some((c) => c.iso === '2026-10-31' && c.inCurrentMonth));
});

test('computeFinanceSummary calculates totalIncome, totalExpenses, and netBalance accurately', () => {
  const summary = computeFinanceSummary([
    { id: 'f1', title: 'راتب', amount: 8500, type: 'income', category: 'عمل', date: '2026-10-01' },
    { id: 'f2', title: 'إيجار', amount: 2200, type: 'expense', category: 'سكن', date: '2026-10-02' },
    { id: 'f3', title: 'مشتريات', amount: 300, type: 'expense', category: 'منزل', date: '2026-10-03' },
  ]);
  assert.equal(summary.totalIncome, 8500);
  assert.equal(summary.totalExpenses, 2500);
  assert.equal(summary.netBalance, 6000);
});

test('exportNoteToMarkdown formats headings, checklists, quotes, tables, and lists cleanly', () => {
  const md = exportNoteToMarkdown({
    id: 'n-md',
    title: 'خطة المشروع',
    subtitle: '',
    category: '',
    tags: [],
    pinned: false,
    updatedAt: '2026-10-19',
    linkedIds: [],
    blocks: [
      { id: 'b1', type: 'h2', content: 'الأهداف' },
      { id: 'b2', type: 'todo', content: 'إطلاق النسخة', checked: true },
      { id: 'b3', type: 'bullet', content: 'مراجعة التصميم' },
      { id: 'b4', type: 'quote', content: 'البساطة قمة الرقي' },
    ],
  });
  assert.equal(
    md,
    '# خطة المشروع\n\n## الأهداف\n- [x] إطلاق النسخة\n- مراجعة التصميم\n> البساطة قمة الرقي'
  );
  assert.equal(isDatabasePopulated({ habits: [{ id: 'h1' }] }), true);
  assert.equal(isDatabasePopulated({ calendarEvents: [{ id: 'e1' }] }), true);
  assert.equal(isDatabasePopulated({ financeEntries: [{ id: 'f1' }] }), true);
});

test('extractWikiLinks, computeNoteBacklinks, computeNoteWordStats, and buildKnowledgeGraphData power Obsidian features', () => {
  const noteA = {
    id: 'n-a',
    title: 'استراتيجية المنتج',
    subtitle: '',
    category: '',
    tags: ['تخطيط'],
    pinned: true,
    updatedAt: '2026-11-14',
    linkedIds: [],
    blocks: [
      { id: '1', type: 'p' as const, content: 'مراجعة [[ملاحظة التصميم]] مع [[مؤشرات الأداء]]' },
      { id: '2', type: 'todo' as const, content: 'اعتماد الواجهة', checked: true },
      { id: '3', type: 'todo' as const, content: 'اختبار الأداء', checked: false },
    ],
  };
  const noteB = {
    id: 'n-b',
    title: 'ملاحظة التصميم',
    subtitle: '',
    category: '',
    tags: ['تخطيط'],
    pinned: false,
    updatedAt: '2026-11-14',
    linkedIds: [],
    blocks: [{ id: '4', type: 'p' as const, content: 'لوحة كحلي ورمادي فضي' }],
  };

  assert.deepEqual(extractWikiLinks(noteA), ['ملاحظة التصميم', 'مؤشرات الأداء']);
  const backlinksB = computeNoteBacklinks(noteB, [noteA, noteB]);
  assert.equal(backlinksB.length, 1);
  assert.equal(backlinksB[0].id, 'n-a');

  const statsA = computeNoteWordStats(noteA);
  assert.equal(statsA.taskTotal, 2);
  assert.equal(statsA.taskDone, 1);
  assert.ok(statsA.wordCount >= 8);
  assert.equal(statsA.readingMinutes, 1);

  const graph = buildKnowledgeGraphData([noteA, noteB]);
  assert.equal(graph.nodes.length, 2);
  assert.equal(graph.edges.length, 1);
  assert.equal(graph.edges[0].kind, 'link');
});

test('computeTaskMetrics and classifyEisenhowerQuadrant calculate Kanban and Priority states cleanly', () => {
  const tasks = [
    normalizeTaskItem({ id: 't1', title: 'إطلاق', priority: 'urgent', scope: 'اليوم', status: 'doing' }),
    normalizeTaskItem({ id: 't2', title: 'توثيق', priority: 'high', scope: 'الأسبوع', completed: true }),
    normalizeTaskItem({ id: 't3', title: 'مراجعة', priority: 'normal', scope: 'الشهر', dueDate: '2026-11-01' }),
  ];

  const metrics = computeTaskMetrics(tasks, '2026-11-14');
  assert.equal(metrics.total, 3);
  assert.equal(metrics.doingCount, 1);
  assert.equal(metrics.doneCount, 1);
  assert.equal(metrics.todoCount, 1);
  assert.equal(metrics.rate, 33);
  assert.equal(metrics.overdueCount, 1);

  assert.equal(classifyEisenhowerQuadrant(tasks[0]), 'do_first');
  assert.equal(classifyEisenhowerQuadrant(tasks[1]), 'schedule');
  assert.equal(classifyEisenhowerQuadrant(tasks[2]), 'eliminate');
});

test('DEFAULT_DESIGN_CONFIG defaults to viewport-fitted 3-column desktop grid and computes fractional weights cleanly', () => {
  assert.equal(DEFAULT_DESIGN_CONFIG.layoutMode, 'grid');
  assert.equal(DEFAULT_DESIGN_CONFIG.gridCols, 3);

  assert.equal(computeHorizontalWindowWidth(1, 350), 350);
  assert.equal(computeHorizontalWindowWidth(2, 350), 543);
  assert.equal(computeHorizontalWindowWidth(3, 350), 735);
  assert.equal(computeHorizontalWindowWidth(1, 100), 240);
  assert.equal(computeHorizontalWindowWidth(1, 900), 600);
});

test('shouldDockNotesSidebar keeps notes sidebar docked in wide Bento cards and maximized view', () => {
  assert.equal(shouldDockNotesSidebar(true, 320), true);
  assert.equal(shouldDockNotesSidebar(false, 0), true);
  assert.equal(shouldDockNotesSidebar(false, 740), true);
  assert.equal(shouldDockNotesSidebar(false, 460), true);
  assert.equal(shouldDockNotesSidebar(false, 360), false);
});

test('buildTaskItem creates valid normalized tasks and ignores empty input', () => {
  assert.equal(buildTaskItem({ title: '   ' }), null);
  const created = buildTaskItem({
    title: '  إنهاء التقرير  ',
    selectedDay: 'الكل',
    scope: 'الأسبوع',
    priority: 'urgent',
  });
  assert.ok(created);
  assert.equal(created.title, 'إنهاء التقرير');
  assert.equal(created.day, 'السبت');
  assert.equal(created.priority, 'urgent');
  assert.equal(created.completed, false);
  assert.equal(created.status, 'todo');
  assert.ok(created.id.startsWith('task-'));
});

test('resolveVideoSurfaceTap hides menus on center tap while visible and restores them when hidden', () => {
  const hideFromVisible = resolveVideoSurfaceTap(true, false);
  assert.equal(hideFromVisible.nextShowControls, false);
  assert.equal(hideFromVisible.shouldClosePopover, false);
  assert.ok(hideFromVisible.suppressMouseMoveMs > 0);

  const hideWithPopover = resolveVideoSurfaceTap(true, true);
  assert.equal(hideWithPopover.nextShowControls, false);
  assert.equal(hideWithPopover.shouldClosePopover, true);

  const showFromHidden = resolveVideoSurfaceTap(false, false);
  assert.equal(showFromHidden.nextShowControls, true);
  assert.equal(showFromHidden.shouldClosePopover, false);
  assert.equal(showFromHidden.suppressMouseMoveMs, 0);
});

test('parseNaturalTaskInput extracts day, priority, duration, recurrence, time, and evening cues cleanly', () => {
  // 2026-11-18 is Wednesday (الأربعاء), so tomorrow 2026-11-19 is Thursday (الخميس)
  const parsed = parseNaturalTaskInput(
    'مراجعة التصميم غداً 45د يومياً @14:30 !1 مساءً',
    '2026-11-18'
  );
  assert.equal(parsed.title, 'مراجعة التصميم');
  assert.equal(parsed.day, 'الخميس');
  assert.equal(parsed.dueDate, '2026-11-19');
  assert.equal(parsed.durationMin, 45);
  assert.equal(parsed.recurrence, 'daily');
  assert.equal(parsed.scheduledTime, '14:30');
  assert.equal(parsed.priority, 'urgent');
  assert.equal(parsed.evening, true);
  assert.ok(parsed.detectedHints.length >= 5);

  const hoursTask = parseNaturalTaskInput('جلسة برمجة اليوم 2س مهمة مهم', '2026-11-18');
  assert.equal(hoursTask.title, 'جلسة برمجة مهمة');
  assert.equal(hoursTask.day, 'الأربعاء');
  assert.equal(hoursTask.scope, 'اليوم');
  assert.equal(hoursTask.durationMin, 120);
  assert.equal(hoursTask.priority, 'high');
});

test('toggleTaskWithRecurrence auto-schedules next occurrence when recurring task is completed', () => {
  const dailyTask = buildTaskItem({
    title: 'قراءة أذكار الصباح',
    selectedDay: 'الأربعاء',
    dueDate: '2026-11-18',
    recurrence: 'daily',
    durationMin: 15,
  })!;
  const weeklyTask = buildTaskItem({
    title: 'مراجعة أسبوعية',
    selectedDay: 'السبت',
    dueDate: '2026-11-21',
    recurrence: 'weekly',
  })!;

  const res1 = toggleTaskWithRecurrence([dailyTask, weeklyTask], dailyTask.id, '2026-11-18');
  assert.ok(res1.clonedNextTask);
  assert.equal(res1.clonedNextTask?.completed, false);
  assert.equal(res1.clonedNextTask?.dueDate, '2026-11-19');
  assert.equal(res1.clonedNextTask?.day, 'الخميس');
  assert.equal(res1.nextTasks.length, 3);
  assert.equal(res1.nextTasks.find((t) => t.id === dailyTask.id)?.completed, true);

  const res2 = toggleTaskWithRecurrence(res1.nextTasks, weeklyTask.id, '2026-11-18');
  assert.equal(res2.clonedNextTask?.dueDate, '2026-11-28');
  assert.equal(res2.clonedNextTask?.day, 'السبت');
});

test('evaluateQuickMath evaluates arithmetic safely without eval and ignores plain text/single numbers', () => {
  assert.equal(evaluateQuickMath('125 * 8'), '1,000');
  assert.equal(evaluateQuickMath('(150 + 50) / 4'), '50');
  assert.equal(evaluateQuickMath('2^10 + 24'), '1,048');
  assert.equal(evaluateQuickMath('١٢٠ + ٣٠'), '150');
  assert.equal(evaluateQuickMath('10 / 0'), null);
  assert.equal(evaluateQuickMath('2026'), null);
  assert.equal(evaluateQuickMath('ملاحظة عمل'), null);
  assert.equal(evaluateQuickMath('alert(1)'), null);
});

test('computeDailyWorkloadStats and normalizeFocusStats track capacity and reset daily focus totals cleanly', () => {
  const sameDay = normalizeFocusStats(
    { date: '2026-11-18', sessionsToday: 3, minutesToday: 75, totalMinutes: 500, dailyCapacityMin: 360 },
    '2026-11-18'
  );
  assert.equal(sameDay.sessionsToday, 3);
  assert.equal(sameDay.minutesToday, 75);
  assert.equal(sameDay.dailyCapacityMin, 360);

  const nextDayReset = normalizeFocusStats(sameDay, '2026-11-19');
  assert.equal(nextDayReset.sessionsToday, 0);
  assert.equal(nextDayReset.minutesToday, 0);
  assert.equal(nextDayReset.totalMinutes, 500);

  const t1 = buildTaskItem({
    title: 'تطوير الواجهة',
    selectedDay: 'الأربعاء',
    scope: 'اليوم',
    durationMin: 180,
    scheduledTime: '09:00',
  })!;
  const t2 = buildTaskItem({
    title: 'قراءة مسائية',
    selectedDay: 'الأربعاء',
    scope: 'اليوم',
    durationMin: 60,
    evening: true,
  })!;
  const stats = computeDailyWorkloadStats(
    [t1, t2],
    [{ id: 'ev1', title: 'اجتماع', date: '2026-11-18', category: 'عمل', color: '#38bdf8' }],
    { date: '2026-11-18', sessionsToday: 1, minutesToday: 25, totalMinutes: 25, dailyCapacityMin: 240 },
    '2026-11-18'
  );
  // 180 + 60 + 45 = 285 planned > 240 capacity
  assert.equal(stats.plannedMinutes, 285);
  assert.equal(stats.isOverloaded, true);
  assert.equal(stats.scheduledCount, 1);
  assert.equal(stats.eveningCount, 1);
});

test('parsePastedNoteText splits multi-paragraph text and markdown blocks while preserving multi-line paragraphs', () => {
  const sample = [
    '# خطة القراءة',
    '',
    'الفقرة الأولى تمتد على سطرين مترابطين',
    'ويجب أن تبقى فقرة واحدة متماسكة.',
    '',
    '- بند أول',
    '- [x] مهمة منجزة',
    '1. خطوة مرقمة',
    '> اقتباس مهمة',
    '',
    '```ts',
    'const x = 1;',
    '```',
  ].join('\n');

  const blocks = parsePastedNoteText(sample);
  assert.equal(blocks.length, 7);
  assert.deepEqual(blocks[0], { type: 'h1', content: 'خطّة القراءة'.replace('خطّة', 'خطة') });
  assert.equal(blocks[1].type, 'p');
  assert.ok(blocks[1].content.includes('\n'));
  assert.deepEqual(blocks[2], { type: 'bullet', content: 'بند أول' });
  assert.deepEqual(blocks[3], { type: 'todo', content: 'مهمة منجزة', checked: true });
  assert.deepEqual(blocks[4], { type: 'numbered', content: 'خطوة مرقمة' });
  assert.deepEqual(blocks[5], { type: 'quote', content: 'اقتباس مهمة' });
  assert.deepEqual(blocks[6], { type: 'code', content: 'const x = 1;' });
});

test('universal image and video format helpers route native vs ffmpeg-converted formats accurately', () => {
  assert.equal(isSupportedImageFile('photo.HEIC'), true);
  assert.equal(isSupportedImageFile('scan.tiff'), true);
  assert.equal(isSupportedImageFile('camera.cr2'), true);
  assert.equal(isSupportedImageFile('doc.pdf'), false);

  assert.equal(isSupportedVideoFile('movie.MKV'), true);
  assert.equal(isSupportedVideoFile('clip.avi'), true);
  assert.equal(isSupportedVideoFile('stream.ts'), true);
  assert.equal(isSupportedVideoFile('old.rmvb'), true);
  assert.equal(isSupportedVideoFile('book.epub'), false);

  assert.equal(needsImageServerConvert('/vault/raw/shot.heic'), true);
  assert.equal(needsImageServerConvert('/vault/img/shot.webp'), false);

  assert.equal(isTranscodePreferredVideo('/vault/vid/sample.avi'), true);
  assert.equal(isTranscodePreferredVideo('/vault/vid/sample.mp4'), false);

  assert.equal(hasRealFilesystemPath('/tmp/test.mkv'), true);
  assert.equal(hasRealFilesystemPath('C:\\Media\\clip.avi'), true);
  assert.equal(hasRealFilesystemPath('blob:http://localhost:3000/abc'), false);

  assert.equal(
    resolveDisplayImageUrl('/api/local-file?path=%2Ftmp%2Fimg.tif', '/tmp/img.tif'),
    '/api/image-convert?path=%2Ftmp%2Fimg.tif'
  );
  assert.equal(
    resolveDisplayImageUrl('/api/local-file?path=%2Ftmp%2Fimg.png', '/tmp/img.png'),
    '/api/local-file?path=%2Ftmp%2Fimg.png'
  );
  assert.equal(
    resolvePlayableVideoUrl('/api/local-file?path=%2Ftmp%2Fvid.avi', '/tmp/vid.avi', 'transcode', 12),
    '/api/stream-video-transcode?path=%2Ftmp%2Fvid.avi&mode=transcode&start=12.00'
  );
  assert.equal(
    resolvePlayableVideoUrl('/api/local-file?path=%2Ftmp%2Fvid.mp4', '/tmp/vid.mp4', 'direct'),
    '/api/local-file?path=%2Ftmp%2Fvid.mp4'
  );
});

test('reconcileMediaItemsWithDisk prunes deleted/moved broken paths, transfers metadata on moves, and drops removed folders', () => {
  assert.equal(normalizeFsPath('C:\\Users\\Me\\Photos\\'), 'C:/Users/Me/Photos');
  assert.equal(isPathInsideRoot('C:\\Users\\Me\\Photos\\Trip\\a.jpg', 'c:/users/me/photos'), true);
  assert.equal(isPathInsideRoot('/data/photos2/a.jpg', '/data/photos'), false);

  const existingMedia = [
    {
      id: 'm-moved-old',
      title: 'sunset',
      mediaType: 'image' as const,
      dataUrl: '/api/local-file?path=%2Froot%2Fold%2Fsunset.jpg',
      originalPath: '/root/old/sunset.jpg',
      fileSize: '2.10 MB',
      dateTaken: '2026-10-01',
      year: '2026',
      place: 'old',
      virtualAlbums: ['الذكريات'],
      resolution: 'HD',
      tags: ['old'],
      notes: 'ملاحظة مهمة',
      palette: [],
      folder: 'old',
      favorite: true,
    },
    {
      id: 'm-deleted',
      title: 'gone',
      mediaType: 'image' as const,
      dataUrl: '/api/local-file?path=%2Froot%2Fdeleted%2Fgone.jpg',
      originalPath: '/root/deleted/gone.jpg',
      fileSize: '1.00 MB',
      dateTaken: '2026-10-01',
      year: '2026',
      place: 'deleted',
      virtualAlbums: [],
      resolution: 'HD',
      tags: [],
      notes: '',
      palette: [],
      folder: 'deleted',
      favorite: false,
    },
    {
      id: 'm-from-removed-folder',
      title: 'archive',
      mediaType: 'image' as const,
      dataUrl: '/api/local-file?path=%2Fother%2Farchive.jpg',
      originalPath: '/other/archive.jpg',
      fileSize: '3.00 MB',
      dateTaken: '2026-10-01',
      year: '2026',
      place: 'other',
      virtualAlbums: [],
      resolution: 'HD',
      tags: [],
      notes: '',
      palette: [],
      folder: 'other',
      favorite: false,
    },
  ];

  // After moving sunset.jpg into /root/newsub/sunset.jpg and removing /other folder
  const scannedNow = [
    {
      id: 'm-scanned-new',
      title: 'sunset',
      mediaType: 'image' as const,
      dataUrl: '/api/local-file?path=%2Froot%2Fnewsub%2Fsunset.jpg',
      originalPath: '/root/newsub/sunset.jpg',
      fileSize: '2.10 MB',
      dateTaken: '2026-10-01',
      year: '2026',
      place: 'newsub',
      virtualAlbums: [],
      resolution: 'HD',
      tags: ['newsub'],
      notes: '',
      palette: [],
      folder: 'newsub',
      favorite: false,
    },
  ];

  const diskFiles = new Set(['/root/newsub/sunset.jpg', '/other/archive.jpg']);
  const res = reconcileMediaItemsWithDisk({
    existingItems: existingMedia,
    scannedItems: scannedNow,
    watchedFolders: ['/root'],
    removedFolders: ['/other'],
    doesFileExistOnDisk: (p) => diskFiles.has(p),
  });

  assert.equal(res.items.length, 1);
  assert.equal(res.items[0].originalPath, '/root/newsub/sunset.jpg');
  assert.equal(res.items[0].folder, 'newsub');
  assert.equal(res.items[0].favorite, true);
  assert.deepEqual(res.items[0].virtualAlbums, ['الذكريات']);
  assert.equal(res.items[0].notes, 'ملاحظة مهمة');
  assert.equal(res.stats.moved, 1);
  assert.equal(res.stats.removed, 3);
  assert.equal(res.stats.added, 0);
});

test('reconcileBooksWithDisk and reconcileTvEpisodesWithDisk preserve progress/resumeTime when files stay or move and drop deleted ones', () => {
  const booksRes = reconcileBooksWithDisk({
    existingItems: [
      {
        id: 'bk-1',
        title: 'كتاب',
        author: 'قديم',
        format: 'pdf',
        progress: 65,
        totalPages: 200,
        currentPage: 130,
        status: 'Reading',
        coverColor: 'from-amber-600 to-orange-900',
        content: '',
        originalPath: '/books/old/kitab.pdf',
        fileSize: '5.00 MB',
        fileObjectUrl: '/api/local-file?path=%2Fbooks%2Fold%2Fkitab.pdf',
        mimeType: 'application/pdf',
        aiExtracted: false,
        pageTheme: 'sepia',
      },
      {
        id: 'bk-manual',
        title: 'ملخص داخلي',
        author: 'مكتبتي',
        format: 'md',
        progress: 10,
        totalPages: 2,
        currentPage: 1,
        status: 'Reading',
        coverColor: 'from-amber-600 to-orange-900',
        content: 'ملخص',
        fileSize: '0.1 MB',
        fileObjectUrl: '',
        mimeType: 'text/plain',
        aiExtracted: false,
        pageTheme: 'dark',
      },
    ],
    scannedItems: [
      {
        id: 'bk-new',
        title: 'kitab',
        author: 'حديث',
        format: 'pdf',
        progress: 0,
        totalPages: 1,
        currentPage: 1,
        status: 'Vault',
        coverColor: 'from-amber-600 to-orange-900',
        content: '',
        originalPath: '/books/sorted/kitab.pdf',
        fileSize: '5.00 MB',
        fileObjectUrl: '/api/local-file?path=%2Fbooks%2Fsorted%2Fkitab.pdf',
        mimeType: 'application/pdf',
        aiExtracted: false,
        pageTheme: 'white',
      },
    ],
    watchedFolders: ['/books'],
    doesFileExistOnDisk: (p) => p === '/books/sorted/kitab.pdf',
  });

  assert.equal(booksRes.items.length, 2);
  assert.equal(booksRes.items[0].originalPath, '/books/sorted/kitab.pdf');
  assert.equal(booksRes.items[0].currentPage, 130);
  assert.equal(booksRes.items[0].progress, 65);
  assert.equal(booksRes.items[0].pageTheme, 'sepia');
  assert.equal(booksRes.items[1].id, 'bk-manual');

  const tvRes = reconcileTvEpisodesWithDisk({
    existingItems: [
      {
        id: 'tv-1',
        title: 'S01E01',
        showName: 'ShowA',
        seasonNumber: 1,
        episodeNumber: 1,
        fileName: 'S01E01.mkv',
        originalPath: '/tv/ShowA/S01E01.mkv',
        fileSize: '400.0 MB',
        objectUrl: '/api/local-file?path=%2Ftv%2FShowA%2FS01E01.mkv',
        watched: true,
        resumeTime: 320,
      },
      {
        id: 'tv-dead',
        title: 'S01E02',
        showName: 'ShowA',
        seasonNumber: 1,
        episodeNumber: 2,
        fileName: 'S01E02.mkv',
        originalPath: '/tv/ShowA/S01E02.mkv',
        fileSize: '410.0 MB',
        objectUrl: '/api/local-file?path=%2Ftv%2FShowA%2FS01E02.mkv',
        watched: false,
      },
    ],
    scannedItems: [
      {
        id: 'tv-1',
        title: 'S01E01',
        showName: 'ShowA',
        seasonNumber: 1,
        episodeNumber: 1,
        fileName: 'S01E01.mkv',
        originalPath: '/tv/ShowA/S01E01.mkv',
        fileSize: '400.0 MB',
        objectUrl: '/api/local-file?path=%2Ftv%2FShowA%2FS01E01.mkv',
        watched: false,
      },
    ],
    watchedFolders: ['/tv'],
    doesFileExistOnDisk: (p) => p === '/tv/ShowA/S01E01.mkv',
  });

  assert.equal(tvRes.items.length, 1);
  assert.equal(tvRes.items[0].watched, true);
  assert.equal(tvRes.items[0].resumeTime, 320);
  assert.equal(tvRes.stats.removed, 1);
});

test('NoteHistoryStack supports multi-step Ctrl+Z undo, Ctrl+Y redo, branching clear, and duplicate suppression', () => {
  const base = createNewNote('مسودة أولى', ['عمل']);
  const edit1 = {
    ...base,
    title: 'مسودة معدلة',
    blocks: [{ id: base.blocks[0].id, type: 'h1' as const, content: 'عنوان فرعي' }],
  };
  const edit2 = {
    ...edit1,
    blocks: [
      ...edit1.blocks,
      { id: 'b-extra', type: 'todo' as const, content: 'مهمة جديدة', checked: false },
    ],
  };

  let stack = createNoteHistoryState();
  // No-op identical snapshot should not push
  stack = pushNoteHistorySnapshot(stack, base, { ...base });
  assert.equal(stack.past.length, 0);

  stack = pushNoteHistorySnapshot(stack, base, edit1);
  stack = pushNoteHistorySnapshot(stack, edit1, edit2);
  assert.equal(stack.past.length, 2);
  assert.equal(stack.future.length, 0);

  // First Undo restores edit1
  const u1 = undoNoteHistory(stack, edit2);
  assert.ok(u1.restoredNote);
  assert.equal(u1.restoredNote?.title, 'مسودة معدلة');
  assert.equal(u1.restoredNote?.blocks.length, 1);
  assert.equal(u1.stack.past.length, 1);
  assert.equal(u1.stack.future.length, 1);

  // Second Undo restores base
  const u2 = undoNoteHistory(u1.stack, u1.restoredNote!);
  assert.ok(u2.restoredNote);
  assert.equal(u2.restoredNote?.title, 'مسودة أولى');
  assert.equal(u2.stack.past.length, 0);
  assert.equal(u2.stack.future.length, 2);

  // Redo restores edit1
  const r1 = redoNoteHistory(u2.stack, u2.restoredNote!);
  assert.ok(r1.restoredNote);
  assert.equal(r1.restoredNote?.title, 'مسودة معدلة');
  assert.equal(r1.stack.future.length, 1);

  // New edit branches and clears redo future stack
  const editBranch = { ...r1.restoredNote!, title: 'فرع جديد' };
  const branched = pushNoteHistorySnapshot(r1.stack, r1.restoredNote!, editBranch);
  assert.equal(branched.future.length, 0);
});

test('Notion Markdown, HTML, Paste, CSV database, and virtual folder hierarchy parsers import cleanly', () => {
  assert.equal(stripNotionIdSuffix('خطة الربع الأول 1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d.md'), 'خطة الربع الأول');
  assert.equal(extractNotionIdSuffix('Project Plan 1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d.md'), '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d');

  const md = [
    '# 🚀 خارطة المنتج',
    '',
    'Status: قيد التنفيذ',
    'Priority: عالي',
    'Tags: عمل, تطوير',
    'Published: Yes',
    '',
    '[TOC]',
    '',
    '<aside>💡 تذكير مهم للفريق</aside>',
    '',
    '<details><summary>تفاصيل تقنية</summary>بنية قاعدة البيانات السريعة</details>',
    '',
    '```ts',
    'const ready = true;',
    '```',
    '',
    '$$',
    'E = mc^2',
    '$$',
    '',
    '[مستند التصميم](Sub%20Page%20aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.md)',
  ].join('\n');

  const note = parseNotionMarkdownToNote(md, {
    fileName: 'Roadmap bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.md',
  });
  assert.equal(note.icon, '🚀');
  assert.equal(note.title, 'خارطة المنتج');
  assert.ok(note.tags.includes('عمل'));
  assert.ok(note.properties && note.properties.length >= 3);
  assert.equal(note.properties?.find((p) => p.name === 'Published')?.checked, true);
  assert.ok(note.blocks.some((b) => b.type === 'toc'));
  assert.ok(note.blocks.some((b) => b.type === 'callout' && b.calloutIcon === '💡' && b.content.includes('تذكير')));
  assert.ok(note.blocks.some((b) => b.type === 'toggle' && b.content === 'تفاصيل تقنية' && b.toggleBody?.includes('بنية قاعدة')));
  assert.ok(note.blocks.some((b) => b.type === 'code' && b.codeLang === 'ts'));
  assert.ok(note.blocks.some((b) => b.type === 'equation' && b.content === 'E = mc^2'));
  assert.ok(note.blocks.some((b) => b.content.includes('[[مستند التصميم]]')));

  // Notion HTML clipboard paste & full HTML page
  const html = `
    <h1 class="page-title">أهداف الشهر</h1>
    <aside>🔥 ركز على الإنجاز</aside>
    <details><summary>ملاحظة مخفية</summary>المحتوى الداخلي</details>
    <ul class="to-do-list"><li><input type="checkbox" checked /> إنهاء التصميم</li></ul>
    <pre><code class="language-python">print("ok")</code></pre>
  `;
  const htmlNote = parseNotionHtmlToNote(html);
  assert.equal(htmlNote.title, 'أهداف الشهر');
  assert.ok(htmlNote.blocks.some((b) => b.type === 'callout' && b.calloutIcon === '🔥'));
  assert.ok(htmlNote.blocks.some((b) => b.type === 'toggle' && b.toggleBody === 'المحتوى الداخلي'));
  assert.ok(htmlNote.blocks.some((b) => b.type === 'todo' && b.checked === true));
  assert.ok(htmlNote.blocks.some((b) => b.type === 'code' && b.codeLang === 'python'));

  const pastedBlocks = parseNotionPastePayload('', html);
  assert.ok(pastedBlocks.some((b) => b.type === 'callout'));
  assert.ok(pastedBlocks.some((b) => b.type === 'todo' && b.checked));

  // CSV database parsing
  const csv = 'الاسم,الحالة,رابط,منجز,العدد\nتطبيق الجوال,جاري العمل,https://example.com,Yes,12\nاختبار الأداء,مكتمل,https://test.dev,No,5';
  assert.equal(parseCsvRows(csv).length, 3);
  const dbNote = parseNotionCsvToNote(csv, 'مهام الفريق 11112222333344445555666677778888.csv');
  assert.equal(dbNote.title, 'مهام الفريق');
  assert.equal(dbNote.blocks[0].type, 'database');
  assert.equal(dbNote.blocks[0].databaseData?.viewMode, 'board');
  assert.equal(dbNote.blocks[0].databaseData?.columns[1].type, 'status');
  assert.equal(dbNote.blocks[0].databaseData?.columns[2].type, 'url');
  assert.equal(dbNote.blocks[0].databaseData?.columns[3].type, 'checkbox');
  assert.equal(dbNote.blocks[0].databaseData?.columns[4].type, 'number');
  assert.equal(dbNote.blocks[0].databaseData?.rows.length, 2);

  // Virtual file tree preserves parentId and resolves local images
  const hierarchy = buildNotionPagesFromVirtualFiles([
    {
      relativePath: 'Workspace/Workspace 11111111111111111111111111111111.md',
      content: '# مساحة العمل\n\n![صورة](Workspace%2011111111111111111111111111111111/pic.png)',
    },
    {
      relativePath: 'Workspace/Workspace 11111111111111111111111111111111/SubNote 22222222222222222222222222222222.md',
      content: '# صفحة فرعية\nمحتوى فرعي',
    },
    {
      relativePath: 'Workspace/Workspace 11111111111111111111111111111111/pic.png',
      content: '',
      imageDataUrl: '/api/local-file?path=%2Ftmp%2Fpic.png',
    },
  ]);
  assert.equal(hierarchy.length, 2);
  const parentPage = hierarchy.find((n) => n.title === 'مساحة العمل');
  const childPage = hierarchy.find((n) => n.title === 'صفحة فرعية');
  assert.ok(parentPage && childPage);
  assert.equal(childPage.parentId, parentPage.id);
  assert.equal(parentPage.blocks.find((b) => b.type === 'image')?.imageUrl, '/api/local-file?path=%2Ftmp%2Fpic.png');
});

test('mergeNotesForSync keeps newer updates, adds missing remote notes, and never deletes local notes', () => {
  const localOlder = {
    ...createNewNote('ملاحظة متزامنة'),
    id: 'n-sync-1',
    externalId: 'ext-1',
    updatedAt: '2026-10-01T10:00:00.000Z',
  };
  const localNewer = {
    ...createNewNote('ملاحظة محلية أحدث'),
    id: 'n-sync-2',
    externalId: 'ext-2',
    updatedAt: '2026-10-10T10:00:00.000Z',
  };
  const localOnly = {
    ...createNewNote('خاصة بالجهاز'),
    id: 'n-local-only',
    updatedAt: '2026-10-05T10:00:00.000Z',
  };

  const remoteUpdate = {
    ...localOlder,
    id: 'remote-x',
    updatedAt: '2026-10-12T10:00:00.000Z',
    blocks: [{ id: 'b-r', type: 'p' as const, content: 'تحديث سحابي أحدث' }],
  };
  const remoteStale = {
    ...localNewer,
    id: 'remote-y',
    updatedAt: '2026-10-02T10:00:00.000Z',
    blocks: [{ id: 'b-old', type: 'p' as const, content: 'نسخة أقدم' }],
  };
  const remoteNew = {
    ...createNewNote('صفحة جديدة من الجهاز الثاني'),
    id: 'n-remote-3',
    externalId: 'ext-3',
    updatedAt: '2026-10-11T10:00:00.000Z',
  };

  const merged = mergeNotesForSync([localOlder, localNewer, localOnly], [remoteUpdate, remoteStale, remoteNew]);
  assert.equal(merged.added, 1);
  assert.equal(merged.updated, 1);
  assert.equal(merged.unchanged, 1);
  assert.equal(merged.mergedNotes.length, 4);
  assert.equal(merged.mergedNotes.find((n) => n.id === 'n-sync-1')?.blocks[0].content, 'تحديث سحابي أحدث');
  assert.equal(merged.mergedNotes.find((n) => n.id === 'n-sync-2')?.blocks[0].content, '');
  assert.ok(merged.mergedNotes.some((n) => n.id === 'n-local-only'));
});

test('parseNaturalTaskInput extracts bare HH:MM times, الساعة HH:MM, and Arabic #هام/#عاجل priority hashtags', () => {
  const parsed = parseNaturalTaskInput('مراجعة اختبار شامل للنظام غدا 18:00 30د #هام', '2026-11-23');
  assert.equal(parsed.title, 'مراجعة اختبار شامل للنظام');
  assert.equal(parsed.scheduledTime, '18:00');
  assert.equal(parsed.durationMin, 30);
  assert.equal(parsed.priority, 'high');
  assert.equal(parsed.dueDate, '2026-11-24');

  const parsedUrgent = parseNaturalTaskInput('إرسال العرض الساعة 9:30 #عاجل اليوم', '2026-11-23');
  assert.equal(parsedUrgent.title, 'إرسال العرض');
  assert.equal(parsedUrgent.scheduledTime, '09:30');
  assert.equal(parsedUrgent.priority, 'urgent');
  assert.equal(parsedUrgent.dueDate, '2026-11-23');
});

test('sanitizeExternalHttpUrl allows safe http/https URLs and blocks javascript/data schemes', () => {
  assert.equal(sanitizeExternalHttpUrl('https://ar.wikipedia.org/wiki/Test'), 'https://ar.wikipedia.org/wiki/Test');
  assert.equal(sanitizeExternalHttpUrl('wikipedia.org'), 'https://wikipedia.org/');
  assert.equal(sanitizeExternalHttpUrl('javascript:alert(1)', 'https://safe.example'), 'https://safe.example');
  assert.equal(sanitizeExternalHttpUrl('data:text/html,<script>alert(1)</script>', 'https://safe.example'), 'https://safe.example');
  assert.equal(sanitizeExternalHttpUrl('   ', 'https://safe.example'), 'https://safe.example');
});

test('resolveAdjacentEpisode navigates strictly within the same show sorted by season and episode number', () => {
  const episodes = [
    {
      id: 'ep-b1',
      title: 'الحلقة الأولى',
      showName: 'Show B',
      seasonNumber: 1,
      episodeNumber: 1,
      fileName: 'ShowB.S01E01.mkv',
      originalPath: 'D:/TV/ShowB/S01E01.mkv',
      fileSize: '1 GB',
      objectUrl: '/api/local-file?path=b1',
      watched: false,
    },
    {
      id: 'ep-a3',
      title: 'الثالثة',
      showName: 'Show A',
      seasonNumber: 1,
      episodeNumber: 3,
      fileName: 'ShowA.S01E03.mkv',
      originalPath: 'D:/TV/ShowA/S01E03.mkv',
      fileSize: '1 GB',
      objectUrl: '/api/local-file?path=a3',
      watched: false,
    },
    {
      id: 'ep-a1',
      title: 'الأولى',
      showName: 'Show A',
      seasonNumber: 1,
      episodeNumber: 1,
      fileName: 'ShowA.S01E01.mkv',
      originalPath: 'D:/TV/ShowA/S01E01.mkv',
      fileSize: '1 GB',
      objectUrl: '/api/local-file?path=a1',
      watched: false,
    },
    {
      id: 'ep-a2',
      title: 'الثانية',
      showName: 'Show A',
      seasonNumber: 1,
      episodeNumber: 2,
      fileName: 'ShowA.S01E02.mkv',
      originalPath: 'D:/TV/ShowA/S01E02.mkv',
      fileSize: '1 GB',
      objectUrl: '/api/local-file?path=a2',
      watched: false,
    },
  ];

  const nextAfterA1 = resolveAdjacentEpisode(
    episodes,
    { title: 'Show A — S01E01: الأولى', url: '/api/local-file?path=a1', originalPath: 'D:\\TV\\ShowA\\S01E01.mkv' },
    1
  );
  assert.equal(nextAfterA1?.id, 'ep-a2');

  const prevBeforeA1 = resolveAdjacentEpisode(
    episodes,
    { title: 'Show A — S01E01: الأولى', url: '/api/local-file?path=a1', originalPath: 'D:/TV/ShowA/S01E01.mkv' },
    -1
  );
  assert.equal(prevBeforeA1, null);

  const nextAfterA3 = resolveAdjacentEpisode(
    episodes,
    { title: 'Show A — S01E03: الثالثة', url: '/api/local-file?path=a3', originalPath: 'D:/TV/ShowA/S01E03.mkv' },
    1
  );
  assert.equal(nextAfterA3, null);

  // Also matches reliably by episodeId even when url/originalPath are empty
  const prevById = resolveAdjacentEpisode(
    episodes,
    { episodeId: 'ep-a2', title: 'Show A — S01E02: الثانية', url: '', originalPath: '' },
    -1
  );
  const nextById = resolveAdjacentEpisode(
    episodes,
    { episodeId: 'ep-a2', title: 'Show A — S01E02: الثانية', url: '', originalPath: '' },
    1
  );
  assert.equal(prevById?.id, 'ep-a1');
  assert.equal(nextById?.id, 'ep-a3');
});

test('reorderWindowsByDrag and cycleWindowMosaicSize manage asymmetric spatial mosaic cleanly', () => {
  const reordered = reorderWindowsByDrag(DEFAULT_WINDOWS, 'win-notes', 'win-clock');
  assert.equal(reordered[0].id, 'win-notes');
  assert.equal(reordered[0].order, 1);
  assert.equal(reordered[1].id, 'win-clock');
  assert.equal(reordered[1].order, 2);
  assert.equal(reordered.length, DEFAULT_WINDOWS.length);

  // No-op on unknown or identical IDs
  const unchanged = reorderWindowsByDrag(DEFAULT_WINDOWS, 'win-clock', 'win-clock');
  assert.equal(unchanged[0].id, DEFAULT_WINDOWS[0].id);

  // Cycling mosaic size advances deterministically through presets
  const clockWin = DEFAULT_WINDOWS.find((w) => w.id === 'win-clock')!;
  assert.equal(clockWin.mosaicCols, 4);
  const next1 = cycleWindowMosaicSize(clockWin);
  assert.equal(next1.mosaicCols, 5);
  assert.equal(next1.rowSpan, 1);
  const next2 = cycleWindowMosaicSize(next1);
  assert.equal(next2.mosaicCols, 6);
});

test('shouldTriggerWidgetDoubleClick blocks interactive controls and allows card surface double-clicks', () => {
  assert.equal(shouldTriggerWidgetDoubleClick('DIV', false), true);
  assert.equal(shouldTriggerWidgetDoubleClick('SECTION', false), true);
  assert.equal(shouldTriggerWidgetDoubleClick('SPAN', false), true);
  assert.equal(shouldTriggerWidgetDoubleClick('INPUT', false), false);
  assert.equal(shouldTriggerWidgetDoubleClick('BUTTON', false), false);
  assert.equal(shouldTriggerWidgetDoubleClick('TEXTAREA', false), false);
  assert.equal(shouldTriggerWidgetDoubleClick('DIV', true), false);
});

test('selectContinueWatchingEpisode and selectContinueReadingBook pick exact resume target or best fallback', () => {
  const episodes = [
    {
      id: 'ep-1',
      title: 'الحلقة 1',
      showName: 'انمي',
      seasonNumber: 1,
      episodeNumber: 1,
      fileName: 'S01E01.mkv',
      fileSize: '500 MB',
      objectUrl: '/api/local-file?path=1',
      watched: true,
      resumeTime: 0,
    },
    {
      id: 'ep-2',
      title: 'الحلقة 2',
      showName: 'انمي',
      seasonNumber: 1,
      episodeNumber: 2,
      fileName: 'S01E02.mkv',
      fileSize: '500 MB',
      objectUrl: '/api/local-file?path=2',
      watched: false,
      resumeTime: 340,
    },
  ];
  assert.equal(selectContinueWatchingEpisode(episodes, 'ep-1')?.id, 'ep-1');
  assert.equal(selectContinueWatchingEpisode(episodes)?.id, 'ep-2');
  assert.equal(selectContinueWatchingEpisode([]), null);

  const books = [
    {
      id: 'b-1',
      title: 'كتاب أول',
      author: 'مؤلف',
      format: 'pdf' as const,
      progress: 0,
      totalPages: 120,
      currentPage: 1,
      status: 'Vault' as const,
      coverColor: '',
      content: '',
      fileSize: '2 MB',
      fileObjectUrl: '',
      mimeType: 'application/pdf',
      aiExtracted: false,
      pageTheme: 'white' as const,
    },
    {
      id: 'b-2',
      title: 'كتاب حالي',
      author: 'مؤلف',
      format: 'pdf' as const,
      progress: 35,
      totalPages: 200,
      currentPage: 70,
      status: 'Reading' as const,
      coverColor: '',
      content: '',
      fileSize: '4 MB',
      fileObjectUrl: '',
      mimeType: 'application/pdf',
      aiExtracted: false,
      pageTheme: 'white' as const,
    },
  ];
  assert.equal(selectContinueReadingBook(books, 'b-1')?.id, 'b-1');
  assert.equal(selectContinueReadingBook(books)?.id, 'b-2');
  assert.equal(selectContinueReadingBook([]), null);
});

test('computeAdaptiveGlassTokens blends wallpaper RGB smoothly while preserving dark contrast cap', () => {
  const neutral = computeAdaptiveGlassTokens(null, 0.48);
  assert.deepEqual(neutral.tintedRgb, [52, 55, 62]);
  assert.ok(neutral.glassBg.startsWith('rgba('));

  // Even against a pure white wallpaper, tinted glass stays dark enough for WCAG AA white text
  const brightWall = computeAdaptiveGlassTokens([255, 255, 255], 0.48);
  const lum =
    0.2126 * brightWall.tintedRgb[0] +
    0.7152 * brightWall.tintedRgb[1] +
    0.0722 * brightWall.tintedRgb[2];
  assert.ok(lum <= 77, `expected capped luminance <= 77, got ${lum}`);

  // Warm wallpaper gently nudges red channel higher than neutral grey
  const warmWall = computeAdaptiveGlassTokens([210, 90, 40], 0.48);
  assert.ok(warmWall.tintedRgb[0] > warmWall.tintedRgb[2]);
});

test('Manga Studio helpers create, normalize, reorder pages/panels, and export Arabic Markdown script', () => {
  const proj = createMangaProject('رحلة الغيم', 'مغامرة فوق السحاب');
  assert.equal(proj.title, 'رحلة الغيم');
  assert.equal(proj.chapters.length, 1);
  assert.equal(proj.chapters[0].pages.length, 1);

  const p2 = createMangaPage({ pageNumber: 2, title: 'صفحة العاصفة', imageUrl: '/api/local-file?path=p2.png' });
  const panel1 = createMangaPanel(1, 'لقطة واسعة للسماء');
  panel1.dialogues.push(createMangaDialogueLine('زين', 'هل ترى البرج البعيد؟', 'speech'));
  panel1.dialogues.push(createMangaDialogueLine('', 'بوووم!', 'sfx'));
  p2.panels = [panel1];

  const chapter = createMangaChapter(2, 'بوابة الغيم');
  chapter.pages = [proj.chapters[0].pages[0], p2];
  chapter.pages = reorderArrayItem(chapter.pages, 1, 0);
  assert.equal(chapter.pages[0].title, 'صفحة العاصفة');

  const md = exportMangaChapterToMarkdown(proj, chapter);
  assert.ok(md.includes('# رحلة الغيم — الفصل 2: بوابة الغيم'));
  assert.ok(md.includes('## صفحة 1: صفحة العاصفة'));
  assert.ok(md.includes('**زين:** هل ترى البرج البعيد؟'));
  assert.ok(md.includes('(مؤثر صوتي):** بوووم!'));

  const normalized = normalizeMangaProject({ title: 'قصة مختصرة', chapters: [] });
  assert.equal(normalized.title, 'قصة مختصرة');
  assert.equal(normalized.chapters.length, 1);
  assert.equal(normalized.chapters[0].pages.length, 1);
  assert.equal(isDatabasePopulated({ mangaProjects: [normalized] }), true);
});

test('resolveDisplayImageUrl cleanly UTF-8 encodes Arabic diacritic and special-character Windows paths', () => {
  const winPath = 'C:/Users/a88yn/Pictures/«سَيَنتَهِي هَذَا اللَّيْلُ الطَّوِيلُ، وَتُعَانِقُ الأَرْوَاحُ حُرِّيَّتَهَا.».JPG';
  const url = resolveDisplayImageUrl(`/api/local-file?path=${winPath}`, winPath);
  assert.equal(url, `/api/local-file?path=${encodeURIComponent(winPath)}`);
  assert.equal(extractLocalPathFromMediaUrl(url), winPath);
});

test('buildVideoResumeFrameUrl encodes video path and floors resume timestamp safely', () => {
  const pathStr = 'C:/TV/Dirilis Ertugrul/S03E05.mkv';
  assert.equal(
    buildVideoResumeFrameUrl(`/api/local-file?path=${encodeURIComponent(pathStr)}`, pathStr, 384.9),
    `/api/video-frame?path=${encodeURIComponent(pathStr)}&time=384`
  );
  assert.equal(buildVideoResumeFrameUrl('blob:http://localhost:3000/abc', undefined, 25), '');
  assert.equal(
    buildVideoResumeFrameUrl('/api/local-file?path=%2Ftmp%2Fv.mp4', '/tmp/v.mp4', -10),
    `/api/video-frame?path=${encodeURIComponent('/tmp/v.mp4')}&time=0`
  );
});

test('computeJustifiedGalleryRows preserves exact natural aspect ratios, fills rows flush, and keeps final partial row unstretched', () => {
  const items = [
    { id: 'portrait-1' },
    { id: 'landscape-1' },
    { id: 'square-1' },
    { id: 'wide-1' },
    { id: 'portrait-2' },
  ];
  const ratios: Record<string, number> = {
    'portrait-1': 9 / 16,
    'landscape-1': 16 / 9,
    'square-1': 1,
    'wide-1': 2,
    'portrait-2': 0.75,
  };

  const rows = computeJustifiedGalleryRows(items, ratios, 1000, 220, 10);
  assert.ok(rows.length >= 2, 'should break into at least 2 justified rows');

  for (const row of rows) {
    for (const tile of row.items) {
      const actualRatio = tile.width / tile.height;
      assert.ok(
        Math.abs(actualRatio - tile.aspectRatio) < 0.04,
        `tile ${tile.item.id} ratio mismatch: ${actualRatio} vs ${tile.aspectRatio}`
      );
    }
  }

  const firstRow = rows[0];
  const firstRowWidth =
    firstRow.items.reduce((acc, t) => acc + t.width, 0) + (firstRow.items.length - 1) * 10;
  assert.ok(Math.abs(firstRowWidth - 1000) <= 2, `first row width expected ~1000, got ${firstRowWidth}`);

  const lastRow = rows[rows.length - 1];
  assert.ok(lastRow.height <= 220, `last partial row should stay <= 220, got ${lastRow.height}`);
});

test('format24HourClockParts formats strict 24-hour HH:MM without AM/PM across midnight, afternoon, and late night', () => {
  const midnight = format24HourClockParts(new Date(2026, 10, 23, 0, 5, 9));
  assert.equal(midnight.hours, '00:05');
  assert.ok(midnight.weekday.length > 0);
  assert.ok(midnight.dayMonth.length > 0);

  const afternoon = format24HourClockParts(new Date(2026, 10, 23, 14, 9, 45));
  assert.equal(afternoon.hours, '14:09');

  const lateNight = format24HourClockParts(new Date(2026, 10, 23, 23, 59, 0));
  assert.equal(lateNight.hours, '23:59');
  assert.equal(/[ap]m|ص|م/i.test(lateNight.hours), false);
});

test('formatAudioTimecode formats seconds into MM:SS and HH:MM:SS cleanly', () => {
  assert.equal(formatAudioTimecode(0), '00:00');
  assert.equal(formatAudioTimecode(-5), '00:00');
  assert.equal(formatAudioTimecode(125), '02:05');
  assert.equal(formatAudioTimecode(3665), '01:01:05');
});

test('updateWindowMosaicLayout and applyHomeLayoutPreset manage settings-based sizing, positioning, and presets safely', () => {
  const updated = updateWindowMosaicLayout(DEFAULT_WINDOWS, 'win-music', {
    mosaicCols: 8,
    rowSpan: 2,
    gridColStart: 10,
    gridRowStart: 2,
  });
  const musicWin = updated.find((w) => w.id === 'win-music');
  assert.ok(musicWin);
  assert.equal(musicWin.mosaicCols, 8);
  assert.equal(musicWin.rowSpan, 2);
  // Clamped so colStart + mosaicCols - 1 <= 12 -> max start col is 5
  assert.equal(musicWin.gridColStart, 5);
  assert.equal(musicWin.gridRowStart, 2);

  // Resetting explicit placement with null clears custom position back to auto
  const autoPlaced = updateWindowMosaicLayout(updated, 'win-music', {
    gridColStart: null,
    gridRowStart: null,
  });
  const musicAuto = autoPlaced.find((w) => w.id === 'win-music');
  assert.equal(musicAuto?.gridColStart, undefined);
  assert.equal(musicAuto?.gridRowStart, undefined);

  const equalPreset = applyHomeLayoutPreset(updated, 'equal_grid');
  assert.equal(equalPreset.every((w) => w.mosaicCols === 3 && w.rowSpan === 1 && w.gridColStart === undefined), true);

  const mediaPreset = applyHomeLayoutPreset(equalPreset, 'media_focus');
  assert.equal(mediaPreset.find((w) => w.id === 'win-series')?.mosaicCols, 5);
  assert.equal(mediaPreset.find((w) => w.id === 'win-album')?.mosaicCols, 8);
  assert.equal(mediaPreset.find((w) => w.id === 'win-music')?.order, 2);

  const balancedPreset = applyHomeLayoutPreset(mediaPreset, 'balanced');
  assert.equal(balancedPreset.find((w) => w.id === 'win-music')?.mosaicCols, 4);
  assert.equal(balancedPreset.find((w) => w.id === 'win-clock')?.gridColStart, 1);
  assert.equal(balancedPreset.find((w) => w.id === 'win-clock')?.gridRowStart, 1);
  assert.equal(balancedPreset.find((w) => w.id === 'win-notes')?.rowSpan, 2);
  assert.equal(balancedPreset.find((w) => w.id === 'win-album')?.rowSpan, 2);
  assert.equal(balancedPreset.find((w) => w.id === 'win-manga')?.visible, false);
});

test('isSupportedAudioFile and reconcileAudioTracksWithDisk sync watched music folders while preserving user favorites', () => {
  assert.equal(isSupportedAudioFile('track.mp3'), true);
  assert.equal(isSupportedAudioFile('symphony.FLAC'), true);
  assert.equal(isSupportedAudioFile('podcast.m4a'), true);
  assert.equal(isSupportedAudioFile('video.mp4'), false);

  const existing = [
    {
      id: 'aud-1',
      title: 'مقطوعة الصباح',
      artist: 'فنان',
      album: 'مجلد',
      folder: 'Music',
      fileName: 'morning.mp3',
      fileSize: '4.20 MB',
      format: 'MP3',
      objectUrl: '/api/local-file?path=C%3A%2FMusic%2Fmorning.mp3',
      originalPath: 'C:/Music/morning.mp3',
      favorite: true,
      playCount: 7,
      resumeTime: 42,
      dateAdded: '2026-10-01',
    },
    {
      id: 'aud-stale',
      title: 'محذوف',
      artist: 'فنان',
      album: 'مجلد',
      folder: 'Music',
      fileName: 'deleted.mp3',
      fileSize: '3.10 MB',
      format: 'MP3',
      objectUrl: '/api/local-file?path=C%3A%2FMusic%2Fdeleted.mp3',
      originalPath: 'C:/Music/deleted.mp3',
      dateAdded: '2026-10-01',
    },
  ];
  const disk = [
    {
      id: 'aud-fresh-1',
      title: 'morning',
      artist: 'فنان',
      album: 'Music',
      folder: 'Music',
      fileName: 'morning.mp3',
      fileSize: '4.20 MB',
      format: 'MP3',
      objectUrl: '/api/local-file?path=C%3A%2FMusic%2Fmorning.mp3',
      originalPath: 'C:/Music/morning.mp3',
      dateAdded: '2026-11-23',
    },
    {
      id: 'aud-fresh-2',
      title: 'nightfall',
      artist: 'فنان 2',
      album: 'Music',
      folder: 'Music',
      fileName: 'nightfall.flac',
      fileSize: '28.50 MB',
      format: 'FLAC',
      objectUrl: '/api/local-file?path=C%3A%2FMusic%2Fnightfall.flac',
      originalPath: 'C:/Music/nightfall.flac',
      dateAdded: '2026-11-23',
    },
  ];

  const { items, stats } = reconcileAudioTracksWithDisk({
    existingItems: existing,
    scannedItems: disk,
    watchedFolders: ['C:/Music'],
    doesFileExistOnDisk: (p) => p !== 'C:/Music/deleted.mp3',
  });
  assert.equal(stats.added, 1);
  assert.equal(stats.removed, 1);
  assert.equal(items.length, 2);
  const kept = items.find((t) => t.originalPath === 'C:/Music/morning.mp3');
  assert.equal(kept?.favorite, true);
  assert.equal(kept?.playCount, 7);
  assert.equal(kept?.resumeTime, 42);
});

test('recordPlayedVideoHistory deduplicates by originalPath/id and keeps most recently played video first', () => {
  const first = recordPlayedVideoHistory([], {
    id: 'ep-1',
    title: 'الحلقة الأولى',
    showName: 'الموسم 1',
    url: '/api/local-file?path=C%3A%2FVideos%2Fep1.mkv',
    originalPath: 'C:/Videos/ep1.mkv',
    sourceType: 'series',
    resumeTime: 120,
    durationSec: 2400,
  });
  assert.equal(first.length, 1);
  assert.equal(first[0].id, 'ep-1');
  assert.equal(first[0].resumeTime, 120);

  const second = recordPlayedVideoHistory(first, {
    id: 'vid-2',
    title: 'فيديو من الألبوم',
    url: '/api/local-file?path=C%3A%2FAlbum%2Fclip.mp4',
    originalPath: 'C:/Album/clip.mp4',
    sourceType: 'album',
  });
  assert.equal(second.length, 2);
  assert.equal(second[0].id, 'vid-2');

  // Re-playing ep-1 moves it back to the top and updates resumeTime
  const replayed = recordPlayedVideoHistory(second, {
    id: 'ep-1',
    title: 'الحلقة الأولى',
    showName: 'الموسم 1',
    url: '/api/local-file?path=C%3A%2FVideos%2Fep1.mkv',
    originalPath: 'C:/Videos/ep1.mkv',
    sourceType: 'series',
    resumeTime: 450,
    durationSec: 2400,
  });
  assert.equal(replayed.length, 2);
  assert.equal(replayed[0].id, 'ep-1');
  assert.equal(replayed[0].resumeTime, 450);
});

test('buildAudioCoverUrl and buildAlbumVideoThumbUrl generate safe cached server endpoints and reject blob URLs', () => {
  const audioPath = 'C:/Music/الألبوم/track 01.mp3';
  assert.equal(
    buildAudioCoverUrl(`/api/local-file?path=${encodeURIComponent(audioPath)}`, audioPath),
    `/api/audio-cover?path=${encodeURIComponent(audioPath)}`
  );
  assert.equal(buildAudioCoverUrl('blob:http://localhost:3000/abc'), '');

  const vidPath = 'D:/Photos/Trip/clip.mp4';
  assert.equal(
    buildAlbumVideoThumbUrl(`/api/local-file?path=${encodeURIComponent(vidPath)}`, vidPath, 420),
    `/api/video-frame?path=${encodeURIComponent(vidPath)}&time=1&w=420`
  );
  // Clamps maxWidth safely between 180 and 960
  assert.equal(
    buildAlbumVideoThumbUrl('/api/local-file?path=%2Ftmp%2Fv.mp4', '/tmp/v.mp4', 2000),
    `/api/video-frame?path=${encodeURIComponent('/tmp/v.mp4')}&time=1&w=960`
  );
  assert.equal(buildAlbumVideoThumbUrl('blob:http://localhost:3000/v'), '');
});

test('resolveResumeSeekTime and shouldPersistPlaybackProgress guarantee reliable Continue Watching resume without zeroing progress', () => {
  assert.equal(resolveResumeSeekTime(0, 1200), 0);
  assert.equal(resolveResumeSeekTime(0.3, 1200), 0);
  assert.equal(resolveResumeSeekTime(342, 1200), 342);
  // Near end of episode clamps 5 seconds before end so user sees ending instead of immediate end-event
  assert.equal(resolveResumeSeekTime(1199, 1200), 1195);
  // Unknown duration still preserves positive resume time
  assert.equal(resolveResumeSeekTime(425, 0), 425);

  // Never persists 0 or 1 second (prevents initial load from wiping saved resumeTime)
  assert.equal(shouldPersistPlaybackProgress(0, 300), false);
  assert.equal(shouldPersistPlaybackProgress(1.4, 300), false);
  assert.equal(shouldPersistPlaybackProgress(5, -1), true);
  assert.equal(shouldPersistPlaybackProgress(11, 10, 3), false);
  assert.equal(shouldPersistPlaybackProgress(13.2, 10, 3), true);
  // Backwards seek beyond delta also persists
  assert.equal(shouldPersistPlaybackProgress(6, 20, 3), true);
});

test('sortAudioTracksByMode and reorderAudioTrackCustomOrder sort by newest, oldest, and persisted custom order', () => {
  const makeTrack = (id: string, title: string, dateAdded: string) => ({
    id,
    title,
    artist: 'فنان',
    album: 'ألبوم',
    folder: 'Music',
    fileName: `${id}.mp3`,
    fileSize: '3 MB',
    format: 'MP3',
    objectUrl: `/api/local-file?path=${id}.mp3`,
    originalPath: `/music/${id}.mp3`,
    dateAdded,
  });

  const tracks = [
    makeTrack('t-mid', 'أوسط', '2026-05-10'),
    makeTrack('t-new', 'أحدث', '2026-11-20'),
    makeTrack('t-old', 'أقدم', '2025-01-04'),
  ];

  assert.deepEqual(
    sortAudioTracksByMode(tracks, 'newest').map((t) => t.id),
    ['t-new', 't-mid', 't-old']
  );
  assert.deepEqual(
    sortAudioTracksByMode(tracks, 'oldest').map((t) => t.id),
    ['t-old', 't-mid', 't-new']
  );

  const customOrder = ['t-old', 't-new', 't-mid'];
  assert.deepEqual(
    sortAudioTracksByMode(tracks, 'custom', customOrder).map((t) => t.id),
    ['t-old', 't-new', 't-mid']
  );

  const reordered = reorderAudioTrackCustomOrder(customOrder, 2, 0);
  assert.deepEqual(reordered, ['t-mid', 't-old', 't-new']);
  assert.deepEqual(
    sortAudioTracksByMode(tracks, 'custom', reordered).map((t) => t.id),
    ['t-mid', 't-old', 't-new']
  );
});

test('Story Studio supports multi-story word counts, worldbuilding/timeline/notes normalization, and القصص window title', () => {
  assert.equal(DEFAULT_WINDOWS.find((w) => w.id === 'win-manga')?.title, 'القصص');
  assert.equal(countStoryWords(''), 0);
  assert.equal(countStoryWords('   '), 0);
  assert.equal(countStoryWords('في ليلة هادئة فوق السحاب التقى المسافران'), 7);
  assert.equal(countStoryWords('Chapter One — الفصل الأول\nبداية الحكاية'), 7);

  const story = createMangaProject('سجلات الغيم', 'رواية خيالية');
  assert.equal(Array.isArray(story.worldEntries), true);
  assert.equal(Array.isArray(story.timelineEvents), true);
  assert.equal(Array.isArray(story.storyNotes), true);
  assert.equal(typeof story.chapters[0].storyText, 'string');

  story.chapters[0].storyText = 'وقف البطل على حافة الجسر يتأمل المدينة.';
  const exported = exportMangaChapterToMarkdown(story, story.chapters[0]);
  assert.ok(exported.includes('وقف البطل على حافة الجسر يتأمل المدينة.'));

  const normalized = normalizeMangaProject({
    title: 'قصة قديمة',
    genre: 'خيال',
    worldEntries: [{ title: 'قلعة السديم', category: 'location', description: 'قلعة معلقة' }],
    timelineEvents: [{ title: 'اللقاء الأول', phase: 'setup', summary: 'بداية التحالف' }],
    storyNotes: [{ title: 'فكرة مشهد', content: 'إضافة مطر غزير' }],
    chapters: [{ title: 'البداية', storyText: 'نص الفصل الأول' }],
  });
  assert.equal(normalized.worldEntries?.length, 1);
  assert.equal(normalized.worldEntries?.[0].title, 'قلعة السديم');
  assert.equal(normalized.timelineEvents?.length, 1);
  assert.equal(normalized.timelineEvents?.[0].phase, 'setup');
  assert.equal(normalized.storyNotes?.length, 1);
  assert.equal(normalized.chapters[0].storyText, 'نص الفصل الأول');
});

test('resolveAcousticPlaybackCandidates builds direct+transcode fallback, prioritizes transcode for WMA/MKA, and detects expired blob URLs', () => {
  assert.equal(isTranscodePreferredAudio('C:/Music/old.wma'), true);
  assert.equal(isTranscodePreferredAudio('C:/Music/track.mka'), true);
  assert.equal(isTranscodePreferredAudio('C:/Music/song.mp3'), false);
  assert.equal(isTranscodePreferredAudio('C:/Music/yt.m4a'), false);

  const mp3Path = 'C:/Users/User/Music/قصة سورة يوسف.mp3';
  const mp3Res = resolveAcousticPlaybackCandidates({
    kind: 'music',
    url: 'blob:http://127.0.0.1:45123/stale-id',
    originalPath: mp3Path,
  });
  // Real filesystem path overrides stale blob URL and adds transcode fallback
  assert.equal(mp3Res.isExpiredBlob, false);
  assert.equal(mp3Res.candidates[0], `/api/local-file?path=${encodeURIComponent(mp3Path)}`);
  assert.equal(mp3Res.candidates[1], buildAudioTranscodeUrl(undefined, mp3Path));

  const wmaPath = 'C:/Users/User/Music/classic.wma';
  const wmaRes = resolveAcousticPlaybackCandidates({
    kind: 'music',
    url: `/api/local-file?path=${encodeURIComponent(wmaPath)}`,
    originalPath: wmaPath,
  });
  assert.equal(wmaRes.candidates[0], `/api/stream-audio-transcode?path=${encodeURIComponent(wmaPath)}`);
  assert.equal(wmaRes.candidates[1], `/api/local-file?path=${encodeURIComponent(wmaPath)}`);

  // Expired blob URL without real filesystem path is explicitly flagged
  const expiredRes = resolveAcousticPlaybackCandidates(
    {
      kind: 'music',
      url: 'blob:http://127.0.0.1:45123/dead-uuid',
      originalPath: 'Music/relative-only.mp3',
    },
    () => false
  );
  assert.equal(expiredRes.isExpiredBlob, true);
  assert.equal(expiredRes.candidates.length, 0);

  // Live blob URL in current session still plays
  const liveRes = resolveAcousticPlaybackCandidates(
    {
      kind: 'music',
      url: 'blob:http://127.0.0.1:45123/live-uuid',
      originalPath: 'Music/relative-only.mp3',
    },
    () => true
  );
  assert.equal(liveRes.isExpiredBlob, false);
  assert.deepEqual(liveRes.candidates, ['blob:http://127.0.0.1:45123/live-uuid']);
});

test('DEFAULT_WINDOWS matches the exact 3-column RTL 6-card layout with zero overlaps or gaps', () => {
  const visible = DEFAULT_WINDOWS.filter((w) => w.visible);
  assert.equal(visible.length, 6);

  // Build 3x12 occupancy matrix and verify every cell is covered exactly once
  const grid = Array.from({ length: 3 }, () => Array(12).fill(''));
  for (const w of visible) {
    assert.ok(typeof w.gridColStart === 'number' && typeof w.gridRowStart === 'number');
    const colStart = w.gridColStart - 1;
    const rowStart = w.gridRowStart - 1;
    const cols = w.mosaicCols || 4;
    const rows = w.rowSpan || 1;
    for (let r = rowStart; r < rowStart + rows; r++) {
      for (let c = colStart; c < colStart + cols; c++) {
        assert.equal(grid[r][c], '', `Overlap detected at row ${r + 1}, col ${c + 1}`);
        grid[r][c] = w.id;
      }
    }
  }
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 12; c++) {
      assert.notEqual(grid[r][c], '', `Gap detected at row ${r + 1}, col ${c + 1}`);
    }
  }
  // Exact column placement checks (RTL: cols 1..4 right, 5..8 center, 9..12 left)
  assert.equal(grid[0][0], 'win-clock');
  assert.equal(grid[1][0], 'win-library');
  assert.equal(grid[2][0], 'win-library');
  assert.equal(grid[0][4], 'win-notes');
  assert.equal(grid[1][4], 'win-notes');
  assert.equal(grid[2][4], 'win-series');
  assert.equal(grid[0][8], 'win-album');
  assert.equal(grid[1][8], 'win-album');
  assert.equal(grid[2][8], 'win-music');
});

test('selectPreferredSubtitleTrack prioritizes embedded Arabic > embedded default > embedded > native > companion', () => {
  const companionAr = {
    id: 'comp-ar',
    label: 'ترجمة مصاحبة — ar.srt',
    lang: 'ar',
    source: 'companion' as const,
    content: '1\n00:00:01,000 --> 00:00:03,000\nمرحباً',
  };
  const embeddedEn = {
    id: 'embedded-ffmpeg-0',
    label: 'ترجمة مدمجة داخل الفيديو (مسار 1 • EN)',
    lang: 'eng',
    source: 'embedded' as const,
    content: '1\n00:00:01,000 --> 00:00:03,000\nHello',
  };
  const embeddedEnDefault = {
    id: 'embedded-ffmpeg-1',
    label: 'ترجمة مدمجة داخل الفيديو (مسار 2 • EN • افتراضية)',
    lang: 'eng',
    source: 'embedded' as const,
    content: '1\n00:00:01,000 --> 00:00:03,000\nHello default',
    isDefault: true,
  };
  const embeddedAr = {
    id: 'embedded-ffmpeg-2',
    label: 'ترجمة مدمجة داخل الفيديو (مسار 3 • العربية)',
    lang: 'ar',
    source: 'embedded' as const,
    content: '1\n00:00:01,000 --> 00:00:03,000\nأهلاً بكم في الحلقة',
  };
  const nativeHtml5 = {
    id: 'native-html5-0',
    label: 'ترجمة مدمجة داخل الفيديو (ar)',
    lang: 'ar',
    source: 'embedded' as const,
    content: '',
  };

  assert.equal(
    selectPreferredSubtitleTrack([companionAr, embeddedEn, embeddedEnDefault, nativeHtml5, embeddedAr])?.id,
    'embedded-ffmpeg-2'
  );
  assert.equal(
    selectPreferredSubtitleTrack([companionAr, embeddedEn, embeddedEnDefault, nativeHtml5])?.id,
    'embedded-ffmpeg-1'
  );
  assert.equal(
    selectPreferredSubtitleTrack([companionAr, nativeHtml5])?.id,
    'native-html5-0'
  );
  assert.deepEqual(
    sortSubtitleTracksByPriority([companionAr, embeddedEn, embeddedAr]).map((t) => t.id),
    ['embedded-ffmpeg-2', 'embedded-ffmpeg-0', 'comp-ar']
  );
});

test('parseSubtitleContent strips UTF-8 BOM and parses WebVTT cue settings cleanly', () => {
  const bomVtt = '\uFEFFWEBVTT\n\n00:00:01.200 --> 00:00:04.500 align:center line:85%\nمرحباً بكم في نيكسس';
  const cues = parseSubtitleContent(bomVtt);
  assert.equal(cues.length, 1);
  assert.equal(cues[0].text, 'مرحباً بكم في نيكسس');
  const active = findActiveSubtitleCues(cues, 2.0, 0);
  assert.equal(active.length, 1);
  assert.equal(active[0].text, 'مرحباً بكم في نيكسس');
});

test('computeVirtualPdfPageRange bounds active scroll pages safely for 504-page books', () => {
  assert.deepEqual(computeVirtualPdfPageRange(504, 1, 3), { startPage: 1, endPage: 4 });
  assert.deepEqual(computeVirtualPdfPageRange(504, 7, 3), { startPage: 4, endPage: 10 });
  assert.deepEqual(computeVirtualPdfPageRange(504, 504, 3), { startPage: 501, endPage: 504 });
  assert.deepEqual(computeVirtualPdfPageRange(0, 1, 3), { startPage: 1, endPage: 0 });
});

test('normalizeLastAudioSession sanitizes valid audio sessions and rejects empty/invalid inputs', () => {
  assert.equal(normalizeLastAudioSession(null), undefined);
  assert.equal(normalizeLastAudioSession({}), undefined);
  assert.equal(normalizeLastAudioSession({ title: 'بدون معرف' }), undefined);

  const normalized = normalizeLastAudioSession({
    id: 'trk-poem-1',
    kind: 'music',
    title: '  قصيدة البردة  ',
    artist: '  المنشد  ',
    url: '/api/local-file?path=%2Faudio%2Fburda.mp3',
    originalPath: '/audio/burda.mp3',
    coverUrl: '/api/audio-cover?path=%2Faudio%2Fburda.mp3',
    resumeTime: 135.8,
    durationSec: 320.4,
    favorite: true,
    updatedAt: '2026-11-24T00:00:00.000Z',
  });
  assert.ok(normalized);
  assert.equal(normalized.id, 'trk-poem-1');
  assert.equal(normalized.kind, 'music');
  assert.equal(normalized.title, 'قصيدة البردة');
  assert.equal(normalized.artist, 'المنشد');
  assert.equal(normalized.resumeTime, 135);
  assert.equal(normalized.durationSec, 320);
  assert.equal(normalized.favorite, true);

  const clamped = normalizeLastAudioSession({
    id: 'vid-1',
    kind: 'video',
    resumeTime: -42,
    durationSec: Number.NaN,
  });
  assert.ok(clamped);
  assert.equal(clamped.kind, 'video');
  assert.equal(clamped.resumeTime, 0);
  assert.equal(clamped.durationSec, undefined);
});

test('selectContinueListeningItem prioritizes persisted lastAudioSession, merges live metadata, and falls back gracefully', () => {
  const tracks = [
    {
      id: 'trk-1',
      title: 'مقطع أول',
      artist: 'فنان 1',
      album: 'قصائد',
      folder: 'قصائد',
      fileName: 'first.mp3',
      originalPath: '/music/first.mp3',
      fileSize: '4.0 MB',
      objectUrl: '/api/local-file?path=%2Fmusic%2Ffirst.mp3',
      format: 'MP3',
      durationSec: 210,
      resumeTime: 0,
      dateAdded: '2026-11-20',
      favorite: false,
    },
    {
      id: 'trk-2',
      title: 'قصيدة البردة',
      artist: 'إنشاد تراثي',
      album: 'قصائد',
      folder: 'قصائد',
      fileName: 'burda.mp3',
      originalPath: '/music/burda.mp3',
      fileSize: '6.2 MB',
      objectUrl: '/api/local-file?path=%2Fmusic%2Fburda.mp3',
      coverUrl: '/covers/burda.jpg',
      format: 'MP3',
      durationSec: 320,
      resumeTime: 40,
      dateAdded: '2026-11-22',
      favorite: true,
    },
  ];
  const videos = [
    {
      id: 'vid-1',
      title: 'محاضرة صوتية',
      url: '/api/local-file?path=%2Fvideos%2Flec.mp4',
      originalPath: '/videos/lec.mp4',
      sourceType: 'album' as const,
      playedAt: '2026-11-21',
      resumeTime: 90,
      durationSec: 600,
    },
  ];

  // 1. Persisted lastAudioSession wins and preserves exact saved resumeTime while merging live track metadata
  const fromSession = selectContinueListeningItem(tracks, videos, 'trk-1', {
    id: 'trk-2',
    kind: 'music',
    title: 'عنوان قديم',
    artist: 'قديم',
    url: '/api/local-file?path=%2Fmusic%2Fburda.mp3',
    originalPath: '/music/burda.mp3',
    resumeTime: 135,
    durationSec: 320,
    updatedAt: '2026-11-24T01:00:00.000Z',
  });
  assert.ok(fromSession);
  assert.equal(fromSession.source, 'session');
  assert.equal(fromSession.item.id, 'trk-2');
  assert.equal(fromSession.item.title, 'قصيدة البردة');
  assert.equal(fromSession.item.coverUrl, '/covers/burda.jpg');
  assert.equal(fromSession.item.resumeTime, 135);
  assert.equal(fromSession.item.favorite, true);

  // 2. Video session also restores cleanly
  const fromVideoSession = selectContinueListeningItem(tracks, videos, 'trk-1', {
    id: 'vid-1',
    kind: 'video',
    title: 'محاضرة صوتية',
    artist: 'فيديو مشغّل',
    url: '/api/local-file?path=%2Fvideos%2Flec.mp4',
    originalPath: '/videos/lec.mp4',
    resumeTime: 245,
    durationSec: 600,
    updatedAt: '2026-11-24T01:05:00.000Z',
  });
  assert.ok(fromVideoSession);
  assert.equal(fromVideoSession.source, 'session');
  assert.equal(fromVideoSession.item.kind, 'video');
  assert.equal(fromVideoSession.item.resumeTime, 245);

  // 3. Fallback to lastAudioTrackId when no session exists
  const fromLastId = selectContinueListeningItem(tracks, videos, 'trk-2', undefined);
  assert.ok(fromLastId);
  assert.equal(fromLastId.source, 'lastTrack');
  assert.equal(fromLastId.item.id, 'trk-2');
  assert.equal(fromLastId.item.resumeTime, 40);

  // 4. Fallback to first track with resumeTime > 0, then first video, then null
  const fromTrackResume = selectContinueListeningItem(tracks, videos, undefined, undefined);
  assert.equal(fromTrackResume?.source, 'firstTrack');
  assert.equal(fromTrackResume?.item.id, 'trk-2');

  const fromFirstVideo = selectContinueListeningItem([], videos, undefined, undefined);
  assert.equal(fromFirstVideo?.source, 'firstVideo');
  assert.equal(fromFirstVideo?.item.id, 'vid-1');

  assert.equal(selectContinueListeningItem([], [], undefined, undefined), null);
});

test('applyAudioProgressToDatabase updates lastAudioSession, lastAudioTrackId, and track/video resumeTime immutably', () => {
  const baseDb = createInitialDatabase();
  const seededDb = {
    ...baseDb,
    audioTracks: [
      {
        id: 'trk-burda',
        title: 'قصيدة البردة',
        artist: 'المنشد',
        album: 'قصائد',
        folder: 'قصائد',
        fileName: 'burda.mp3',
        originalPath: '/music/burda.mp3',
        fileSize: '5.5 MB',
        objectUrl: '/api/local-file?path=%2Fmusic%2Fburda.mp3',
        coverUrl: '/covers/burda.jpg',
        format: 'MP3',
        durationSec: 300,
        resumeTime: 0,
        dateAdded: '2026-11-24',
        favorite: false,
      },
    ],
    playedVideoHistory: [
      {
        id: 'vid-recite',
        title: 'تلاوة خاشعة',
        url: '/api/local-file?path=%2Fvid%2Frecite.mp4',
        originalPath: '/vid/recite.mp4',
        sourceType: 'album' as const,
        playedAt: '2026-11-24',
        resumeTime: 0,
        durationSec: 480,
      },
    ],
  };

  const updatedMusic = applyAudioProgressToDatabase(seededDb, {
    item: {
      id: 'trk-burda',
      kind: 'music',
      title: 'قصيدة البردة',
      artist: 'المنشد',
      url: '/api/local-file?path=%2Fmusic%2Fburda.mp3',
      originalPath: '/music/burda.mp3',
      coverUrl: '/covers/burda.jpg',
      format: 'MP3',
    },
    currentTime: 148.9,
    durationSec: 320.2,
    updatedAt: '2026-11-24T02:00:00.000Z',
  });

  assert.notEqual(updatedMusic, seededDb);
  assert.equal(updatedMusic.lastAudioTrackId, 'trk-burda');
  assert.equal(updatedMusic.lastAudioSession?.id, 'trk-burda');
  assert.equal(updatedMusic.lastAudioSession?.resumeTime, 148);
  assert.equal(updatedMusic.lastAudioSession?.durationSec, 320);
  assert.equal(updatedMusic.audioTracks?.[0].resumeTime, 148);
  assert.equal(updatedMusic.audioTracks?.[0].durationSec, 320);
  // Original DB remains untouched
  assert.equal(seededDb.audioTracks[0].resumeTime, 0);

  // Calling again with identical values returns the exact same reference (no redundant re-renders/writes)
  const unchanged = applyAudioProgressToDatabase(updatedMusic, {
    item: {
      id: 'trk-burda',
      kind: 'music',
      title: 'قصيدة البردة',
      artist: 'المنشد',
      url: '/api/local-file?path=%2Fmusic%2Fburda.mp3',
      originalPath: '/music/burda.mp3',
      coverUrl: '/covers/burda.jpg',
      format: 'MP3',
    },
    currentTime: 148.2,
    durationSec: 320,
    updatedAt: '2026-11-24T02:00:01.000Z',
  });
  assert.equal(unchanged, updatedMusic);

  // Updating a played video updates lastAudioSession and playedVideoHistory without clobbering lastAudioTrackId
  const updatedVideo = applyAudioProgressToDatabase(updatedMusic, {
    item: {
      id: 'vid-recite',
      kind: 'video',
      title: 'تلاوة خاشعة',
      artist: 'فيديو مشغّل',
      url: '/api/local-file?path=%2Fvid%2Frecite.mp4',
      originalPath: '/vid/recite.mp4',
    },
    currentTime: 215,
    durationSec: 480,
    updatedAt: '2026-11-24T02:05:00.000Z',
  });
  assert.equal(updatedVideo.lastAudioTrackId, 'trk-burda');
  assert.equal(updatedVideo.lastAudioSession?.id, 'vid-recite');
  assert.equal(updatedVideo.lastAudioSession?.kind, 'video');
  assert.equal(updatedVideo.lastAudioSession?.resumeTime, 215);
  assert.equal(updatedVideo.playedVideoHistory?.[0].resumeTime, 215);
});

test('computeJustifiedGalleryRows supports compact Home widget widths while preserving natural aspect ratios', () => {
  const items = [
    { id: 'portrait-1', mediaType: 'image' as const },
    { id: 'wide-1', mediaType: 'image' as const },
    { id: 'square-1', mediaType: 'image' as const },
    { id: 'portrait-2', mediaType: 'image' as const },
    { id: 'video-16x9', mediaType: 'video' as const },
  ];
  const aspectMap: Record<string, number> = {
    'portrait-1': 0.65,
    'wide-1': 1.78,
    'square-1': 1.0,
    'portrait-2': 0.75,
    'video-16x9': 1.77,
  };

  const containerWidth = 400;
  const gap = 6;
  const rows = computeJustifiedGalleryRows(items, aspectMap, containerWidth, 86, gap);

  assert.ok(rows.length >= 2, 'Expected multiple justified rows for 5 mixed-aspect items in 400px widget');
  const flatTiles = rows.flatMap((r) => r.items);
  assert.equal(flatTiles.length, items.length);

  for (const row of rows) {
    const rowWidth =
      row.items.reduce((acc, t) => acc + t.width, 0) + Math.max(0, row.items.length - 1) * gap;
    assert.ok(rowWidth <= containerWidth + 1, `Row width ${rowWidth} exceeded container ${containerWidth}`);
    assert.ok(row.height >= 40 && row.height <= 170, `Row height ${row.height} out of compact bounds`);
  }

  const portraitTile = flatTiles.find((t) => t.item.id === 'portrait-1')!;
  const wideTile = flatTiles.find((t) => t.item.id === 'wide-1')!;
  assert.ok(
    wideTile.width > portraitTile.width * 1.8,
    `Expected 16:9 wide tile (${wideTile.width}px) to be noticeably wider than portrait tile (${portraitTile.width}px)`
  );
  assert.ok(portraitTile.width < portraitTile.height, 'Portrait tile must remain taller than wide');
  assert.ok(wideTile.width > wideTile.height, 'Wide tile must remain wider than tall');
});

test('selectLatestMediaItems fast top-K selection returns exact newest items across a 9,500-item vault', () => {
  const vault = Array.from({ length: 9500 }, (_, i) => ({
    id: `m-${i}`,
    dateTaken: `2025-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
  }));
  // Inject 3 newest 2026 dates at scattered indices
  vault[17] = { id: 'newest-2', dateTaken: '2026-11-23' };
  vault[4821] = { id: 'newest-1', dateTaken: '2026-11-24' };
  vault[9499] = { id: 'newest-3', dateTaken: '2026-11-20' };

  const top18 = selectLatestMediaItems(vault, 18);
  assert.equal(top18.length, 18);
  assert.equal(top18[0].id, 'newest-1');
  assert.equal(top18[1].id, 'newest-2');
  assert.equal(top18[2].id, 'newest-3');

  for (let i = 1; i < top18.length; i++) {
    assert.ok(
      (top18[i - 1].dateTaken || '') >= (top18[i].dateTaken || ''),
      'Items must be sorted descending by dateTaken'
    );
  }
});

test('computeHomePhotosTargetRowHeight scales 3 rows to fill the full Recent Photos card height', () => {
  // Typical 900p Home card body (~410px height): (410 - 14) / 3 = 132px per row
  const h900 = computeHomePhotosTargetRowHeight(410, 3, 7);
  assert.equal(h900, 132);
  assert.ok(h900 * 3 + 14 <= 410 && h900 * 3 + 14 >= 390);

  // Typical 1080p Home card body (~520px height): (520 - 14) / 3 = 168px per row
  const h1080 = computeHomePhotosTargetRowHeight(520, 3, 7);
  assert.equal(h1080, 168);

  // Unmeasured fallback (<=120px defaults to 420px => 135px) and measured min/max clamping
  assert.equal(computeHomePhotosTargetRowHeight(0, 3, 7), 135);
  assert.equal(computeHomePhotosTargetRowHeight(200, 3, 7), 92);
  assert.equal(computeHomePhotosTargetRowHeight(1200, 3, 7), 220);
});

test('shouldUseProportionalHomeLayout activates for default 6 Home cards and falls back when customized', () => {
  const defaultVisible = DEFAULT_WINDOWS.filter((w) => w.visible);
  assert.equal(shouldUseProportionalHomeLayout(defaultVisible), true);

  // Missing one of the core cards falls back to standard grid
  assert.equal(
    shouldUseProportionalHomeLayout(defaultVisible.filter((w) => w.id !== 'win-music')),
    false
  );

  // Extra custom window visible falls back to standard grid
  assert.equal(
    shouldUseProportionalHomeLayout([
      ...defaultVisible,
      createCustomWindowConfig({ title: 'مخصص', customType: 'scratchpad' }),
    ]),
    false
  );
});

test('formatPlayerDurationLabel toggles cleanly between total duration and remaining time', () => {
  assert.equal(formatPlayerTimecode(1400), '23:20');
  assert.equal(formatPlayerDurationLabel(1400, 1713, false), '28:33');
  assert.equal(formatPlayerDurationLabel(1400, 1713, true), '-05:13');
  // Beyond duration clamps remaining safely to -00:00
  assert.equal(formatPlayerDurationLabel(1800, 1713, true), '-00:00');
  // Hours formatting supported
  assert.equal(formatPlayerDurationLabel(600, 4200, true), '-1:00:00');
});

test('resolvePlayerSideZone and computePlayerGestureAdjustment match MX Player right-volume / left-brightness controls', () => {
  assert.equal(resolvePlayerSideZone(200, 0, 1000), 'brightness');
  assert.equal(resolvePlayerSideZone(499, 0, 1000), 'brightness');
  assert.equal(resolvePlayerSideZone(500, 0, 1000), 'volume');
  assert.equal(resolvePlayerSideZone(850, 0, 1000), 'volume');

  assert.equal(computePlayerGestureAdjustment('volume', 100, -1), 95);
  assert.equal(computePlayerGestureAdjustment('volume', 100, 3), 100);
  assert.equal(computePlayerGestureAdjustment('volume', 2, -2), 0);

  assert.equal(computePlayerGestureAdjustment('brightness', 100, 2), 100);
  assert.equal(computePlayerGestureAdjustment('brightness', 80, -3), 65);
  assert.equal(computePlayerGestureAdjustment('brightness', 20, -3), 15);
});

test('resolvePlayerKeyboardAction routes Ctrl+Arrows to episode navigation and plain Arrows to seek & volume', () => {
  assert.equal(
    resolvePlayerKeyboardAction({ key: 'ArrowRight', ctrlKey: true, hasNext: true }),
    'next-episode'
  );
  assert.equal(
    resolvePlayerKeyboardAction({ key: 'ArrowLeft', ctrlKey: true, hasPrev: true }),
    'prev-episode'
  );
  assert.equal(
    resolvePlayerKeyboardAction({ key: 'ArrowRight', ctrlKey: true, hasNext: false }),
    'none'
  );
  assert.equal(resolvePlayerKeyboardAction({ key: 'ArrowRight' }), 'seek-forward');
  assert.equal(resolvePlayerKeyboardAction({ key: 'ArrowLeft' }), 'seek-backward');
  assert.equal(resolvePlayerKeyboardAction({ key: 'ArrowUp' }), 'volume-up');
  assert.equal(resolvePlayerKeyboardAction({ key: 'ArrowDown' }), 'volume-down');
  assert.equal(resolvePlayerKeyboardAction({ key: ' ', code: 'Space' }), 'toggle-play');
});

test('PLAYER_SEEK_STEP_SECONDS is 5s and Space play/pause toggles without showing controls or text labels', () => {
  assert.equal(PLAYER_SEEK_STEP_SECONDS, 5);
  assert.equal(formatSeekFlashLabel(PLAYER_SEEK_STEP_SECONDS), '+5 ثوانٍ');
  assert.equal(formatSeekFlashLabel(-PLAYER_SEEK_STEP_SECONDS), '-5 ثوانٍ');

  // Pressing Space while playing and controls hidden: pauses, icon-only (empty label), controls remain hidden
  const pauseViaSpace = resolvePlayerPlayToggleOutcome({
    isPaused: false,
    source: 'keyboard',
    currentShowControls: false,
    hasActivePopover: false,
  });
  assert.deepEqual(pauseViaSpace, {
    nextAction: 'pause',
    flashType: 'pause',
    flashLabel: '',
    nextShowControls: false,
  });

  // Pressing Space again while paused and controls hidden: plays, icon-only (empty label), controls remain hidden
  const playViaSpace = resolvePlayerPlayToggleOutcome({
    isPaused: true,
    source: 'keyboard',
    currentShowControls: false,
    hasActivePopover: false,
  });
  assert.deepEqual(playViaSpace, {
    nextAction: 'play',
    flashType: 'play',
    flashLabel: '',
    nextShowControls: false,
  });

  // Pressing Space even if controls were visible without a popover hides them rather than showing/locking them
  const spaceWhileVisible = resolvePlayerPlayToggleOutcome({
    isPaused: false,
    source: 'keyboard',
    currentShowControls: true,
    hasActivePopover: false,
  });
  assert.equal(spaceWhileVisible.nextShowControls, false);
  assert.equal(spaceWhileVisible.flashLabel, '');

  // Clicking play/pause button preserves current visibility and still uses empty flash label
  const buttonToggle = resolvePlayerPlayToggleOutcome({
    isPaused: true,
    source: 'button',
    currentShowControls: true,
    hasActivePopover: false,
  });
  assert.equal(buttonToggle.nextShowControls, true);
  assert.equal(buttonToggle.flashLabel, '');
});

test('computeCursorZoomTransform anchors exact point under cursor all the way to 32x pixel zoom and resets cleanly at 1x', () => {
  const z1 = computeCursorZoomTransform({ scale: 1, panX: 0, panY: 0 }, 120, -80, 1.25);
  assert.equal(z1.scale, 1.25);
  assert.equal(z1.panX, -30);
  assert.equal(z1.panY, 20);

  const zMax = computeCursorZoomTransform({ scale: 28, panX: -50, panY: 40 }, 10, 10, 2);
  assert.equal(zMax.scale, 32);

  const zReset = computeCursorZoomTransform({ scale: 1.1, panX: -45, panY: 30 }, 50, -20, 0.5);
  assert.deepEqual(zReset, { scale: 1, panX: 0, panY: 0 });
});

test('computeAspectCropBox, buildEditedPhotoFilterCss, and photo metadata formatters work accurately', () => {
  const squareFromWide = computeAspectCropBox(1920, 1080, '1:1');
  assert.ok(Math.abs(squareFromWide.width - 1080 / 1920) < 0.002);
  assert.equal(squareFromWide.height, 1);
  assert.ok(Math.abs(squareFromWide.x - (1 - squareFromWide.width) / 2) < 0.002);

  const a4FromWide = computeAspectCropBox(1600, 1200, 'a4');
  assert.equal(a4FromWide.height, 1);
  assert.ok(a4FromWide.width < 1);

  const css = buildEditedPhotoFilterCss({
    brightness: 110,
    contrast: 120,
    saturation: 90,
    warmth: 20,
    exposure: 100,
  });
  assert.equal(css, 'brightness(110%) contrast(120%) saturate(90%) sepia(9%)');

  const meta = formatPhotoMegapixelsAndRatio(4032, 3024);
  assert.equal(meta.megapixels, '12.2 MP');
  assert.equal(meta.aspectRatioLabel, '4:3');
  assert.equal(meta.orientation, 'أفقي');

  const bytes = formatBytesDetailed(6_920_601);
  assert.equal(bytes.readable, '6.60 MB');
  assert.equal(bytes.exactBytes, '6,920,601');
});

test('selectMusicLibraryContinueListeningItem and isAudioTrackVideoItem enforce strict Music-folder-only isolation', () => {
  const musicTracks = [
    {
      id: 'mus-audio-1',
      title: 'حسين العصر',
      artist: 'Music',
      album: 'Music',
      folder: 'Music',
      fileName: 'hussein.mp3',
      originalPath: 'D:/Music/hussein.mp3',
      objectUrl: '/api/local-file?path=D%3A%2FMusic%2Fhussein.mp3',
      fileSize: '8.40 MB',
      format: 'MP3',
      dateAdded: '2026-11-20',
      resumeTime: 130,
      durationSec: 1259,
      mediaKind: 'audio' as const,
    },
    {
      id: 'mus-vid-1',
      title: 'مقطع مرئي داخل مجلد الموسيقى',
      artist: 'Music',
      album: 'Music',
      folder: 'Music',
      fileName: 'clip.mp4',
      originalPath: 'D:/Music/clip.mp4',
      objectUrl: '/api/local-file?path=D%3A%2FMusic%2Fclip.mp4',
      fileSize: '18.20 MB',
      format: 'MP4',
      dateAdded: '2026-11-21',
      resumeTime: 0,
      durationSec: 320,
      mediaKind: 'video' as const,
    },
  ];

  assert.equal(isAudioTrackVideoItem(musicTracks[0]), false);
  assert.equal(isAudioTrackVideoItem(musicTracks[1]), true);
  assert.equal(isAudioTrackVideoItem({ fileName: 'legacy.mkv', format: 'MKV' }), true);
  assert.equal(isAudioTrackVideoItem({ fileName: 'legacy.m4a', format: 'M4A' }), false);

  // External TV series / Album lastAudioSession MUST be ignored if not inside audioTracks
  const externalSeriesSession = {
    id: 'ep-one-piece',
    kind: 'video' as const,
    title: 'One Piece Water Seven — S01E329',
    artist: 'استماع من المسلسلات',
    url: '/api/local-file?path=E%3A%2FSeries%2FOnePiece.mp4',
    originalPath: 'E:/Series/OnePiece.mp4',
    resumeTime: 400,
    durationSec: 1400,
    updatedAt: '2026-11-24T05:00:00.000Z',
  };
  const isolated = selectMusicLibraryContinueListeningItem(
    musicTracks,
    undefined,
    externalSeriesSession
  );
  assert.ok(isolated);
  assert.equal(isolated.source, 'firstTrack');
  assert.equal(isolated.item.id, 'mus-audio-1');
  assert.equal(isolated.item.title, 'حسين العصر');

  // Empty Music library MUST return null even if external session exists
  assert.equal(
    selectMusicLibraryContinueListeningItem([], 'ep-one-piece', externalSeriesSession),
    null
  );

  // A video physically inside the Music folder DOES restore cleanly
  const musicFolderVideoSession = {
    id: 'mus-vid-1',
    kind: 'video' as const,
    title: 'مقطع مرئي داخل مجلد الموسيقى',
    artist: 'Music',
    url: '/api/local-file?path=D%3A%2FMusic%2Fclip.mp4',
    originalPath: 'D:/Music/clip.mp4',
    resumeTime: 75,
    durationSec: 320,
    updatedAt: '2026-11-24T06:00:00.000Z',
  };
  const restoredClip = selectMusicLibraryContinueListeningItem(
    musicTracks,
    'mus-audio-1',
    musicFolderVideoSession
  );
  assert.ok(restoredClip);
  assert.equal(restoredClip.source, 'session');
  assert.equal(restoredClip.item.id, 'mus-vid-1');
  assert.equal(restoredClip.item.kind, 'video');
  assert.equal(restoredClip.item.resumeTime, 75);

  // Reconcile preserves mediaKind for music-folder video items
  const reconciled = reconcileAudioTracksWithDisk({
    existingItems: musicTracks,
    scannedItems: musicTracks.map((t) => ({ ...t, favorite: false })),
    watchedFolders: ['D:/Music'],
    doesFileExistOnDisk: () => true,
  });
  assert.equal(reconciled.items.find((t) => t.id === 'mus-vid-1')?.mediaKind, 'video');
  assert.equal(reconciled.items.find((t) => t.id === 'mus-audio-1')?.mediaKind, 'audio');
});

test('Desktop OS shell helpers normalize config, compute transparent glass tokens, layer elevation, and taskbar-safe WorkArea', () => {
  const defaults = normalizeDesktopShellConfig(null);
  assert.equal(defaults.enabled, true);
  assert.equal(defaults.transparentWidgets, true);
  assert.equal(defaults.stayAboveTaskbar, true);
  assert.equal(defaults.hideFromTaskbar, true);
  assert.equal(defaults.syncWindowsWallpaper, true);
  assert.equal(defaults.launchOnStartup, false);
  assert.equal(defaults.widgetOpacity, 0.34);

  // Supports snake_case backend payloads and clamps opacity safely
  const fromSnake = normalizeDesktopShellConfig({
    desktop_shell_mode: true,
    desktop_transparent: false,
    desktop_stay_above_taskbar: true,
    desktop_hide_from_taskbar: false,
    desktop_sync_wallpaper: true,
    launch_on_startup: true,
    desktop_widget_opacity: 0.02,
  });
  assert.equal(fromSnake.transparentWidgets, false);
  assert.equal(fromSnake.hideFromTaskbar, false);
  assert.equal(fromSnake.launchOnStartup, true);
  assert.equal(fromSnake.widgetOpacity, 0.14);

  const clampedHigh = normalizeDesktopShellConfig({ widgetOpacity: 1.5 });
  assert.equal(clampedHigh.widgetOpacity, 0.78);

  // Layer elevation: HOME stays on desktop layer; any module/modal promotes to foreground
  assert.equal(
    resolveDesktopWindowLayer({
      desktopShellEnabled: true,
      activeNavTab: 'HOME',
      hasMaximizedWindow: false,
      hasFullscreenMedia: false,
      hasPhotoLightbox: false,
      hasModalOpen: false,
    }),
    'desktop'
  );
  assert.equal(
    resolveDesktopWindowLayer({
      desktopShellEnabled: true,
      activeNavTab: 'win-notes',
      hasMaximizedWindow: false,
      hasFullscreenMedia: false,
      hasPhotoLightbox: false,
      hasModalOpen: false,
    }),
    'foreground'
  );
  assert.equal(
    resolveDesktopWindowLayer({
      desktopShellEnabled: true,
      activeNavTab: 'HOME',
      hasMaximizedWindow: false,
      hasFullscreenMedia: true,
      hasPhotoLightbox: false,
      hasModalOpen: false,
    }),
    'foreground'
  );
  assert.equal(
    resolveDesktopWindowLayer({
      desktopShellEnabled: false,
      activeNavTab: 'HOME',
      hasMaximizedWindow: false,
      hasFullscreenMedia: false,
      hasPhotoLightbox: false,
      hasModalOpen: false,
    }),
    'foreground'
  );

  // Transparent glass tokens keep wallpaper visible while preserving readable contrast
  const glass = computeDesktopShellGlassTokens(0.32, 24);
  assert.equal(glass.glassBg, 'rgba(18, 22, 30, 0.32)');
  assert.equal(glass.glassHoverBg, 'rgba(24, 30, 40, 0.42)');
  assert.equal(glass.blurPx, 24);

  // WorkArea excludes Windows taskbar (e.g., 1920x1080 screen with 48px taskbar -> 1920x1032)
  const bounds = computeWorkAreaBounds({ left: 0, top: 0, right: 1920, bottom: 1032 });
  assert.deepEqual(bounds, { left: 0, top: 0, width: 1920, height: 1032 });

  const clampedBounds = computeWorkAreaBounds({ left: 0, top: 40, width: 320, height: 200 });
  assert.deepEqual(clampedBounds, { left: 0, top: 40, width: 800, height: 500 });
});

test('computeGalleryTimelineLayout groups items by year, computes jump offsets, and tracks active scroll year', () => {
  const sampleItems = [
    { id: 'p1', year: '2026', dateTaken: '2026-10-01' },
    { id: 'p2', year: '2024', dateTaken: '2024-05-12' },
    { id: 'p3', year: '2024', dateTaken: '2024-02-01' },
    { id: 'p4', year: '1999', dateTaken: '1999-07-19' },
    { id: 'p5', year: '', dateTaken: '' },
  ];
  const ratios: Record<string, number> = { p1: 1.5, p2: 1.33, p3: 1.33, p4: 1.0, p5: 1.0 };

  const descLayout = computeGalleryTimelineLayout(sampleItems, ratios, 900, {
    targetRowHeight: 200,
    gap: 10,
    headerHeight: 40,
    sectionGap: 20,
    groupByYear: true,
    sortDirection: 'desc',
  });

  assert.deepEqual(
    descLayout.sections.map((s) => `${s.year}:${s.count}`),
    ['2026:1', '2024:2', '1999:1', 'أخرى:1']
  );
  assert.equal(descLayout.sections[0].top, 0);
  for (let i = 1; i < descLayout.sections.length; i++) {
    const prev = descLayout.sections[i - 1];
    assert.ok(descLayout.sections[i].top > prev.top + prev.height);
  }
  const lastSec = descLayout.sections[descLayout.sections.length - 1];
  assert.equal(descLayout.totalHeight, Math.ceil(lastSec.top + lastSec.height));

  assert.equal(findActiveGalleryYear(descLayout.sections, 0), '2026');
  assert.equal(findActiveGalleryYear(descLayout.sections, descLayout.sections[1].top), '2024');
  assert.equal(findActiveGalleryYear(descLayout.sections, lastSec.top), 'أخرى');

  const ascLayout = computeGalleryTimelineLayout(sampleItems, ratios, 900, {
    groupByYear: true,
    sortDirection: 'asc',
  });
  assert.deepEqual(
    ascLayout.sections.map((s) => s.year),
    ['1999', '2024', '2026', 'أخرى']
  );

  const flatLayout = computeGalleryTimelineLayout(sampleItems, ratios, 900, {
    groupByYear: false,
  });
  assert.equal(flatLayout.sections.length, 1);
  assert.equal(flatLayout.sections[0].year, 'الكل');
  assert.equal(flatLayout.sections[0].headerHeight, 0);

  assert.equal(formatArabicGalleryMonthYear({ year: '2026', dateTaken: '2026-11-24' }), 'نوفمبر 2026');
  assert.equal(formatArabicGalleryMonthYear({ year: '2007', dateTaken: '2007-01-05' }), 'يناير 2007');
  assert.equal(formatArabicGalleryMonthYear({ year: '1999', dateTaken: '' }), '1999');

  const markers = computeProportionalYearMarkers(descLayout.sections, descLayout.totalHeight, 400, '2024', 18);
  assert.equal(markers[0].year, '2026');
  assert.equal(markers[0].ratio, 0);
  assert.equal(markers[markers.length - 1].year, 'أخرى');
  const marker2024 = markers.find((m) => m.year === '2024');
  assert.ok(marker2024 && marker2024.isActive === true);

  assert.equal(
    buildAlbumImageThumbUrl('/api/local-file?path=C%3A%2FPic%2Fa.jpg', 'C:/Pic/a.jpg', 420),
    '/api/image-thumb?path=C%3A%2FPic%2Fa.jpg&w=420'
  );
  assert.equal(buildAlbumImageThumbUrl('', 'C:/Pic/anim.gif', 420), '');
  assert.equal(buildAlbumImageThumbUrl('blob:http://localhost/123', '', 420), '');

  const ms = buildMediaSessionMetadataPayload(
    {
      title: 'حسين العصر',
      artist: 'الرادود أيمن المقابي',
      subtitle: 'Music',
      kind: 'music',
      url: '/api/local-file?path=C%3A%2FMusic%2Ftrack.mp3',
      originalPath: 'C:/Music/track.mp3',
    },
    'http://127.0.0.1:45123'
  );
  assert.deepEqual(ms, {
    title: 'حسين العصر',
    artist: 'الرادود أيمن المقابي',
    album: 'Music',
    artworkSrc: 'http://127.0.0.1:45123/api/audio-cover?path=C%3A%2FMusic%2Ftrack.mp3',
  });
  assert.equal(buildMediaSessionMetadataPayload(null), null);
});

test('classifyExternalMediaPath, stepExternalSiblingIndex, and toExternalPhotoMediaItem route Explorer files accurately', () => {
  assert.equal(classifyExternalMediaPath('C:\\Users\\Demo\\Pictures\\photo.jpg'), 'image');
  assert.equal(classifyExternalMediaPath('D:/Photos/shot.HEIC'), 'image');
  assert.equal(classifyExternalMediaPath('D:/Movies/episode.mkv'), 'video');
  assert.equal(classifyExternalMediaPath('C:/Clips/sample.MP4'), 'video');
  assert.equal(classifyExternalMediaPath('C:/Music/latmiya.mp3'), 'audio');
  assert.equal(classifyExternalMediaPath('C:/Audio/voice.opus'), 'audio');
  assert.equal(classifyExternalMediaPath('C:/Docs/notes.txt'), null);
  assert.equal(classifyExternalMediaPath(''), null);

  assert.equal(stepExternalSiblingIndex(5, 0, -1), 4);
  assert.equal(stepExternalSiblingIndex(5, 4, 1), 0);
  assert.equal(stepExternalSiblingIndex(1, 0, 1), 0);
  assert.equal(stepExternalSiblingIndex(0, 0, 1), -1);

  const photoItem = toExternalPhotoMediaItem({
    id: 'ext-1',
    title: 'IMG_1024',
    filePath: 'C:/Users/Demo/Downloads/IMG_1024.jpg',
    url: '/api/local-file?path=C%3A%2FUsers%2FDemo%2FDownloads%2FIMG_1024.jpg',
    folder: 'Downloads',
    extension: 'JPG',
    dateAdded: '2026-11-25',
    year: '2026',
    sizeBytes: 2 * 1024 * 1024,
  });
  assert.equal(photoItem.mediaType, 'image');
  assert.equal(photoItem.originalPath, 'C:/Users/Demo/Downloads/IMG_1024.jpg');
  assert.equal(photoItem.fileSize, '2.00 MB');
  assert.equal(photoItem.year, '2026');
  assert.equal(
    photoItem.thumbnailUrl,
    '/api/image-thumb?path=C%3A%2FUsers%2FDemo%2FDownloads%2FIMG_1024.jpg&w=420'
  );
  const musicWin = DEFAULT_WINDOWS.find((w) => w.id === 'win-music');
  assert.equal(musicWin?.title, 'الموسيقى');
});

test('parseSubtitleContent hides anti-player ASS Warning cues, vector drawings, karaoke fx, and stacked duplicates', () => {
  const onePaceAss = `[Script Info]
ScriptType: v4.00+

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:02:14.99,0:02:24.98,Warning,,0,0,0,,{\\org(0,0)\\fscx0\\fscy0\\clip(0,0,0,0)}Your media player does not support the subtitle format used in this episode.\\NPlease use mpv: https://mpv.io
Dialogue: 0,0:02:18.00,0:02:21.00,Default,,0,0,0,,{\\org(0,0)\\fscx0\\fscy0}Hidden zero scale warning
Dialogue: 0,0:02:18.00,0:02:21.00,Signs,,0,0,0,,{\\p1}m 0 0 l 100 0 100 100{\\p0}
Dialogue: 1,0:00:26.89,0:00:27.37,Karaoke,,0,0,0,fx,{\\an5\\pos(923.6,60)}se
Dialogue: 0,0:04:09.44,0:04:11.77,Captions-207+,,0,0,0,,{\\pos(960,715)}Galley-La Guard
Dialogue: 1,0:04:09.44,0:04:11.77,Captions-207+,,0,0,0,,{\\pos(960,715)\\blur0.8}Galley-La Guard
Dialogue: 50,0:02:18.50,0:02:21.20,Main-207+,,0,0,0,,{\\pos(948.8,633.8)}{English TL Note}ابتعد عن طريقي أيها الثور!{Z}
`;

  const cues = parseSubtitleContent(onePaceAss);
  assert.deepEqual(
    cues.map((c) => c.text),
    ['ابتعد عن طريقي أيها الثور!', 'Galley-La Guard']
  );
});

test('computeBookProgressPercent, computeEpisodeProgressPercent, and computeAudioProgressPercent match exact playback/reading positions', () => {
  // Books: exact page ratio overrides stale progress field, and 0% stays 0%
  assert.equal(
    computeBookProgressPercent({ currentPage: 160, totalPages: 320, progress: 12, status: 'Reading' }),
    50
  );
  assert.equal(
    computeBookProgressPercent({ currentPage: 1, totalPages: 200, progress: 0, status: 'Reading' }),
    0.5
  );
  assert.equal(
    computeBookProgressPercent({ currentPage: 320, totalPages: 320, progress: 99, status: 'Completed' }),
    100
  );
  assert.equal(
    computeBookProgressPercent({ currentPage: 0, totalPages: 0, progress: 0, status: 'Vault' }),
    0
  );

  // Series episodes: exact resumeTime/durationSec ratio (not show episode count)
  assert.equal(
    computeEpisodeProgressPercent({ resumeTime: 900, durationSec: 2400, watched: false }),
    37.5
  );
  assert.equal(
    computeEpisodeProgressPercent({ resumeTime: 600, watched: false }, 1200),
    50
  );
  assert.equal(
    computeEpisodeProgressPercent({ resumeTime: 0, durationSec: 2400, watched: false }),
    0
  );
  assert.equal(
    computeEpisodeProgressPercent({ resumeTime: 0, durationSec: 2400, watched: true }),
    100
  );

  // Music/Audio: exact currentTime/durationSec ratio, never hardcoded fallback when duration unknown
  assert.equal(computeAudioProgressPercent(180, 300), 60);
  assert.equal(computeAudioProgressPercent(45, 0), 0);
  assert.equal(computeAudioProgressPercent(0, 300), 0);
  assert.equal(computeAudioProgressPercent(350, 300), 100);

  // Disk reconciliation preserves episode durationSec
  const tvReconciled = reconcileTvEpisodesWithDisk({
    existingItems: [
      {
        id: 'ep-dur-1',
        title: 'S01E01',
        showName: 'DemoShow',
        seasonNumber: 1,
        episodeNumber: 1,
        fileName: 'S01E01.mkv',
        originalPath: '/tv/DemoShow/S01E01.mkv',
        fileSize: '400 MB',
        objectUrl: '/api/local-file?path=%2Ftv%2FDemoShow%2FS01E01.mkv',
        watched: false,
        resumeTime: 720,
        durationSec: 2400,
      },
    ],
    scannedItems: [
      {
        id: 'ep-dur-1-fresh',
        title: 'S01E01',
        showName: 'DemoShow',
        seasonNumber: 1,
        episodeNumber: 1,
        fileName: 'S01E01.mkv',
        originalPath: '/tv/DemoShow/S01E01.mkv',
        fileSize: '400 MB',
        objectUrl: '/api/local-file?path=%2Ftv%2FDemoShow%2FS01E01.mkv',
        watched: false,
      },
    ],
    watchedFolders: ['/tv'],
    doesFileExistOnDisk: () => true,
  });
  assert.equal(tvReconciled.items[0].durationSec, 2400);
  assert.equal(tvReconciled.items[0].resumeTime, 720);
});

test('Auto-fullscreen enters automatically on Continue Watching open and cleanly restores on close', () => {
  const freshPlan = planAutoFullscreenOnOpen(false);
  assert.deepEqual(freshPlan, {
    shouldEnterFullscreen: true,
    enteredAutomatically: true,
  });
  assert.equal(shouldExitFullscreenOnPlayerClose(freshPlan.enteredAutomatically, true), true);
  assert.equal(shouldExitFullscreenOnPlayerClose(freshPlan.enteredAutomatically, false), false);

  const alreadyFullscreenPlan = planAutoFullscreenOnOpen(true);
  assert.deepEqual(alreadyFullscreenPlan, {
    shouldEnterFullscreen: false,
    enteredAutomatically: false,
  });
  assert.equal(
    shouldExitFullscreenOnPlayerClose(alreadyFullscreenPlan.enteredAutomatically, true),
    false
  );
  assert.equal(shouldExitFullscreenOnPlayerClose(undefined, true), false);

  // Books window auto-fullscreen targeting
  assert.equal(shouldAutoFullscreenWindow('win-library'), true);
  assert.equal(shouldAutoFullscreenWindow('win-notes'), false);
  assert.equal(shouldAutoFullscreenWindow('HOME'), false);
  assert.equal(shouldAutoFullscreenWindow(null), false);

  // Album item opening routes videos directly to the fullscreen cinema modal and opens photos in fullscreen viewer
  assert.equal(shouldAlbumItemOpenFullscreenModal('video', true), true);
  assert.equal(shouldAlbumItemOpenFullscreenModal('video', false), false);
  assert.equal(shouldAlbumItemOpenFullscreenModal('image', true), false);
});

test('Ghost-audio prevention helpers block stale audio loads, SMTC hijacks, 00:00 seek bleed, and hidden DOM video probes', () => {
  // Audio engine async load guard
  assert.equal(
    shouldAudioEngineContinueAfterAsyncLoad({
      currentToken: 4,
      loadToken: 4,
      isPaused: false,
      hasActiveCinemaVideo: false,
    }),
    true
  );
  assert.equal(
    shouldAudioEngineContinueAfterAsyncLoad({
      currentToken: 5,
      loadToken: 4,
      isPaused: false,
      hasActiveCinemaVideo: false,
    }),
    false
  );
  assert.equal(
    shouldAudioEngineContinueAfterAsyncLoad({
      currentToken: 4,
      loadToken: 4,
      isPaused: true,
      hasActiveCinemaVideo: false,
    }),
    false
  );
  assert.equal(
    shouldAudioEngineContinueAfterAsyncLoad({
      currentToken: 4,
      loadToken: 4,
      isPaused: false,
      hasActiveCinemaVideo: true,
    }),
    false
  );

  // MediaSession SMTC guard while cinema video is active
  assert.equal(
    shouldAllowMediaSessionAudioResume({ hasCurrentItem: true, hasActiveCinemaVideo: false }),
    true
  );
  assert.equal(
    shouldAllowMediaSessionAudioResume({ hasCurrentItem: true, hasActiveCinemaVideo: true }),
    false
  );
  assert.equal(
    shouldAllowMediaSessionAudioResume({ hasCurrentItem: false, hasActiveCinemaVideo: false }),
    false
  );

  // Initial seek mute suppression prevents 00:00 audio bleed before resume seek completes
  assert.equal(
    shouldMuteVideoDuringInitialSeek({
      streamMode: 'direct',
      targetResumeSec: 420,
      initialSeekApplied: false,
    }),
    true
  );
  assert.equal(
    shouldMuteVideoDuringInitialSeek({
      streamMode: 'direct',
      targetResumeSec: 420,
      initialSeekApplied: true,
    }),
    false
  );
  assert.equal(
    shouldMuteVideoDuringInitialSeek({
      streamMode: 'direct',
      targetResumeSec: 0,
      initialSeekApplied: false,
    }),
    false
  );
  assert.equal(
    shouldMuteVideoDuringInitialSeek({
      streamMode: 'transcode',
      targetResumeSec: 420,
      initialSeekApplied: false,
    }),
    false
  );

  // Server probe selection replaces hidden <video>/<audio> probes for disk-backed files
  assert.equal(
    shouldUseServerProbeForDuration({
      hasServerPath: true,
      currentDurationSec: undefined,
      resumeTimeSec: 120,
    }),
    true
  );
  assert.equal(
    shouldUseServerProbeForDuration({
      hasServerPath: true,
      currentDurationSec: 1400,
      resumeTimeSec: 120,
    }),
    false
  );
  assert.equal(
    shouldUseServerProbeForDuration({
      hasServerPath: false,
      currentDurationSec: undefined,
      resumeTimeSec: 120,
    }),
    false
  );
});

test('global single-active-media arbiter blocks ghost/detached/preview/background playback strictly', () => {
  // Preview videos are NEVER allowed to play under any condition
  assert.equal(
    evaluateMediaPlaybackAuthorization({
      isPreviewVideo: true,
      isAudioEngine: false,
      isAuthorizedCinemaVideo: false,
      isCinemaSessionActive: false,
    }),
    'block-and-mute'
  );
  assert.equal(
    evaluateMediaPlaybackAuthorization({
      isPreviewVideo: true,
      isAudioEngine: false,
      isAuthorizedCinemaVideo: true,
      isCinemaSessionActive: true,
    }),
    'block-and-mute'
  );

  // Audio engine is allowed only when no cinema session is active
  assert.equal(
    evaluateMediaPlaybackAuthorization({
      isPreviewVideo: false,
      isAudioEngine: true,
      isAuthorizedCinemaVideo: false,
      isCinemaSessionActive: false,
    }),
    'allow'
  );
  assert.equal(
    evaluateMediaPlaybackAuthorization({
      isPreviewVideo: false,
      isAudioEngine: true,
      isAuthorizedCinemaVideo: false,
      isCinemaSessionActive: true,
    }),
    'block-and-pause'
  );

  // Authorized cinema video is allowed ONLY when connected AND cinema session is active
  assert.equal(
    evaluateMediaPlaybackAuthorization({
      isPreviewVideo: false,
      isAudioEngine: false,
      isAuthorizedCinemaVideo: true,
      isCinemaSessionActive: true,
      isConnected: true,
    }),
    'allow'
  );
  // Detached or post-exit cinema video is immediately torn down
  assert.equal(
    evaluateMediaPlaybackAuthorization({
      isPreviewVideo: false,
      isAudioEngine: false,
      isAuthorizedCinemaVideo: true,
      isCinemaSessionActive: true,
      isConnected: false,
    }),
    'block-and-teardown'
  );
  assert.equal(
    evaluateMediaPlaybackAuthorization({
      isPreviewVideo: false,
      isAudioEngine: false,
      isAuthorizedCinemaVideo: true,
      isCinemaSessionActive: false,
      isConnected: true,
    }),
    'block-and-teardown'
  );
  // Competing/unauthorized video element is immediately torn down
  assert.equal(
    evaluateMediaPlaybackAuthorization({
      isPreviewVideo: false,
      isAudioEngine: false,
      isAuthorizedCinemaVideo: false,
      isCinemaSessionActive: true,
      isConnected: true,
    }),
    'block-and-teardown'
  );

  // ContinueWatching preview video never mounts while media overlay is open
  assert.equal(
    shouldMountContinueWatchingPreviewVideo({
      hasEpisode: true,
      hasDirectVideoUrl: true,
      hasFrameUrl: true,
      frameFailed: true,
      isMediaOverlayOpen: true,
    }),
    false
  );
  assert.equal(
    shouldMountContinueWatchingPreviewVideo({
      hasEpisode: true,
      hasDirectVideoUrl: true,
      hasFrameUrl: true,
      frameFailed: true,
      isMediaOverlayOpen: false,
    }),
    true
  );
  assert.equal(
    shouldMountContinueWatchingPreviewVideo({
      hasEpisode: true,
      hasDirectVideoUrl: true,
      hasFrameUrl: true,
      frameFailed: false,
      isMediaOverlayOpen: false,
    }),
    false
  );

  // Direct seek only unmutes once currentTime actually reaches near resumeTime (prevents 00:00 bleed)
  assert.equal(
    shouldUnmuteAfterDirectSeek({ currentTimeSec: 0.2, targetResumeSec: 360 }),
    false
  );
  assert.equal(
    shouldUnmuteAfterDirectSeek({ currentTimeSec: 358.2, targetResumeSec: 360 }),
    true
  );
  assert.equal(
    shouldUnmuteAfterDirectSeek({ currentTimeSec: 360.5, targetResumeSec: 360 }),
    true
  );
  assert.equal(
    shouldUnmuteAfterDirectSeek({ currentTimeSec: 0, targetResumeSec: 0 }),
    true
  );
});

test('compareEpisodesByName sorts numeric episode names naturally from 1 to N', () => {
  const sample = [
    { title: '[One Pace][430] Enies Lobby 25 [1080p][2251D519]', fileName: '[One Pace][430] Enies Lobby 25 [1080p][2251D519].mkv', seasonNumber: 1, episodeNumber: 25 },
    { title: '[One Pace][399-400] Enies Lobby 11 [720p][CF6F1505]', fileName: '[One Pace][399-400] Enies Lobby 11 [720p][CF6F1505].mkv', seasonNumber: 1, episodeNumber: 400 },
    { title: '[One Pace][375-376] Enies Lobby 01 [1080p][785FBB18]', fileName: '[One Pace][375-376] Enies Lobby 01 [1080p][785FBB18].mkv', seasonNumber: 1, episodeNumber: 376 },
    { title: '[One Pace][376-378] Enies Lobby 02 [1080p][495CDC31]', fileName: '[One Pace][376-378] Enies Lobby 02 [1080p][495CDC31].mkv', seasonNumber: 1, episodeNumber: 378 },
  ];
  const asc = [...sample].sort((a, b) => compareEpisodesByName(a, b, true));
  assert.deepEqual(
    asc.map((e) => e.title),
    [
      '[One Pace][375-376] Enies Lobby 01 [1080p][785FBB18]',
      '[One Pace][376-378] Enies Lobby 02 [1080p][495CDC31]',
      '[One Pace][399-400] Enies Lobby 11 [720p][CF6F1505]',
      '[One Pace][430] Enies Lobby 25 [1080p][2251D519]',
    ]
  );

  const plainNumeric = [
    { title: 'الحلقة 10', fileName: '10.mp4' },
    { title: 'الحلقة 2', fileName: '2.mp4' },
    { title: 'الحلقة 1', fileName: '1.mp4' },
    { title: 'الحلقة 25', fileName: '25.mp4' },
  ];
  assert.deepEqual(
    [...plainNumeric].sort((a, b) => compareEpisodesByName(a, b, true)).map((e) => e.title),
    ['الحلقة 1', 'الحلقة 2', 'الحلقة 10', 'الحلقة 25']
  );
  assert.deepEqual(
    [...plainNumeric].sort((a, b) => compareEpisodesByName(a, b, false)).map((e) => e.title),
    ['الحلقة 25', 'الحلقة 10', 'الحلقة 2', 'الحلقة 1']
  );
});

test('selectVisiblePdfPageFromRects and mergePdfRenderWindow detect tall zoomed pages during scroll', () => {
  // Tall fitWidth page (2550px tall in a 950px viewport -> intersectionRatio would be < 0.38)
  const tallBoxes = [
    { pageNumber: 1, top: -15800, bottom: -13250 },
    { pageNumber: 5, top: -5400, bottom: -2850 },
    { pageNumber: 6, top: -2750, bottom: -200 },
    { pageNumber: 7, top: -100, bottom: 2450 },
    { pageNumber: 8, top: 2550, bottom: 5100 },
  ];

  const sync = selectVisiblePdfPageFromRects(64, 1014, tallBoxes, 700);
  assert.ok(sync);
  assert.equal(sync.activePage, 7);
  assert.equal(sync.visibleStartPage, 6);
  assert.equal(sync.visibleEndPage, 7);

  // When viewport straddles boundary between page 6 and page 7 with more of page 7 visible
  const boundarySync = selectVisiblePdfPageFromRects(
    64,
    1014,
    [
      { pageNumber: 6, top: -2200, bottom: 260 },
      { pageNumber: 7, top: 290, bottom: 2840 },
    ],
    700
  );
  assert.equal(boundarySync?.activePage, 7);

  // Union render window guarantees any visible page + active buffer is rendered while capping memory
  const win = mergePdfRenderWindow(
    185,
    7,
    { startPage: sync.visibleStartPage, endPage: sync.visibleEndPage },
    4,
    18
  );
  assert.deepEqual(win, { startPage: 3, endPage: 11 });

  // Extreme zoom-out where many short pages fit inside viewport still respects memory cap
  const capped = mergePdfRenderWindow(500, 120, { startPage: 100, endPage: 140 }, 4, 18);
  assert.equal(capped.endPage - capped.startPage + 1, 18);
  assert.ok(capped.startPage <= 120 && capped.endPage >= 120);
});

test('createSubpageInNote creates multi-level Notion subpages with embedded page_link blocks and cleanup on deletion', () => {
  const root = createNewNote('أفكار نسجة', ['محتوى']);
  root.blocks = [
    { id: 'b-root-1', type: 'p', content: 'مقدمة' },
    { id: 'b-root-slash', type: 'p', content: '/صفحة' },
  ];

  // Replace slash block with level-1 subpage
  const step1 = createSubpageInNote([root], root.id, {
    title: 'محتوى السبت',
    replaceBlockId: 'b-root-slash',
    nowIso: '2026-12-02T10:00:00.000Z',
  });
  assert.ok(step1.subpage);
  assert.ok(step1.updatedParent);
  assert.equal(step1.subpage.parentId, root.id);
  assert.equal(step1.notes.length, 2);
  // Replaced block became page_link AND trailing empty paragraph was appended for easy typing
  assert.equal(step1.updatedParent.blocks[1].type, 'page_link');
  assert.equal(step1.updatedParent.blocks[1].linkedPageId, step1.subpage.id);
  assert.equal(step1.updatedParent.blocks[2].type, 'p');

  // Create level-2 nested subpage inside the level-1 subpage
  const step2 = createSubpageInNote(step1.notes, step1.subpage.id, {
    title: 'تفاصيل الريلز',
    nowIso: '2026-12-02T10:05:00.000Z',
  });
  assert.ok(step2.subpage);
  assert.equal(step2.subpage.parentId, step1.subpage.id);
  assert.equal(countNestedSubpages(step2.notes, root.id), 2);
  assert.equal(getDirectSubpages(step2.notes, root.id).length, 1);
  assert.equal(getUnlinkedDirectSubpages(step2.notes, step1.updatedParent).length, 0);

  // Add an unlinked imported child note to verify getUnlinkedDirectSubpages detects it
  const importedChild = createNewNote('مستوردة من نوشن', []);
  importedChild.parentId = root.id;
  const withImported = [...step2.notes, importedChild];
  const latestRoot = withImported.find((n) => n.id === root.id)!;
  assert.deepEqual(
    getUnlinkedDirectSubpages(withImported, latestRoot).map((n) => n.id),
    [importedChild.id]
  );

  // Deleting level-1 subpage cleans dangling page_link from root AND promotes level-2 child to root
  const afterDelete = deleteNoteAndCleanupLinks(withImported, step1.subpage.id);
  const rootAfter = afterDelete.find((n) => n.id === root.id)!;
  const grandChildAfter = afterDelete.find((n) => n.id === step2.subpage!.id)!;
  assert.equal(
    rootAfter.blocks.some((b) => b.linkedPageId === step1.subpage!.id),
    false,
    'Dangling page_link block must be removed from parent note'
  );
  assert.equal(
    grandChildAfter.parentId,
    root.id,
    'Grandchild subpage must be promoted to grandparent instead of orphaned'
  );
});

test('matchesSlashCommandQuery matches Arabic and English queries case-insensitively', () => {
  const subpageCmd = {
    type: 'page_link',
    label: 'صفحة فرعية (نوشن)',
    desc: 'إنشاء صفحة مستقلة داخل الملاحظة لتقسيمها وتنظيمها',
    shortcut: 'صفحة / page',
    keywords: ['صفحة', 'صفحه', 'نوشن', 'subpage'],
  };
  assert.equal(matchesSlashCommandQuery(subpageCmd, ''), true);
  assert.equal(matchesSlashCommandQuery(subpageCmd, 'صفحة'), true);
  assert.equal(matchesSlashCommandQuery(subpageCmd, 'صفحه'), true);
  assert.equal(matchesSlashCommandQuery(subpageCmd, 'PAGE'), true);
  assert.equal(matchesSlashCommandQuery(subpageCmd, 'Sub'), true);
  assert.equal(matchesSlashCommandQuery(subpageCmd, 'نوشن'), true);
  assert.equal(matchesSlashCommandQuery(subpageCmd, 'جدول'), false);
});

test('exportNoteToMarkdown preserves multi-line table cells with <br> and escapes pipes', () => {
  const note = createNewNote('جدول المحتوى', []);
  note.blocks = [
    {
      id: 'tbl-1',
      type: 'table',
      content: '',
      tableData: [
        ['اليوم', 'الفكرة'],
        ['الثلاثاء', 'السطر الأول\nالسطر الثاني | ملاحظة'],
      ],
    },
  ];
  const md = exportNoteToMarkdown(note);
  assert.ok(md.includes('| الثلاثاء | السطر الأول<br>السطر الثاني \\| ملاحظة |'));
});

test('table shortcuts: Enter inserts a new row, exits cleanly on empty trailing row, and ghost add/remove helpers stay safe', () => {
  const initial = [
    ['السبت', 'الأحد', 'الثلاثاء'],
    ['ريلز', 'بوست', ''],
  ];

  // Enter inside populated row inserts a new empty row below and focuses same column
  const afterEnter = applyTableEnterAction(initial, 1, 1);
  assert.equal(afterEnter.action, 'insert-row');
  assert.equal(afterEnter.tableData.length, 3);
  assert.deepEqual(afterEnter.tableData[2], ['', '', '']);
  assert.equal(afterEnter.focusRow, 2);
  assert.equal(afterEnter.focusCol, 1);

  // Enter on the newly inserted empty last row exits the table and removes the extra empty trailing row
  const afterSecondEnter = applyTableEnterAction(afterEnter.tableData, 2, 1);
  assert.equal(afterSecondEnter.action, 'exit-table');
  assert.equal(afterSecondEnter.tableData.length, 2);

  // Enter on an empty last row when table only has 2 rows exits without deleting row 2
  const minimal = [
    ['السبت', 'الأحد'],
    ['', ''],
  ];
  const exitMinimal = applyTableEnterAction(minimal, 1, 0);
  assert.equal(exitMinimal.action, 'exit-table');
  assert.equal(exitMinimal.tableData.length, 2);

  // Confirming ghost column appends an empty cell to every row and focuses header of new column
  const withCol = appendTableColumn(initial);
  assert.equal(withCol.tableData[0].length, 4);
  assert.equal(withCol.tableData[1].length, 4);
  assert.equal(withCol.focusRow, 0);
  assert.equal(withCol.focusCol, 3);

  // Confirming ghost row appends an empty row and focuses column 0
  const withRow = appendTableRow(withCol.tableData);
  assert.equal(withRow.tableData.length, 3);
  assert.equal(withRow.tableData[2].length, 4);
  assert.equal(withRow.focusRow, 2);
  assert.equal(withRow.focusCol, 0);

  // Row and column deletion work safely and refuse to delete the last remaining row/column
  assert.equal(removeTableRowAt(withRow.tableData, 2).length, 2);
  assert.equal(removeTableRowAt([['وحيد']], 0).length, 1);
  assert.equal(removeTableColumnAt(withCol.tableData, 3)[0].length, 3);
  assert.equal(removeTableColumnAt([['أ'], ['ب']], 0)[0].length, 1);

  // Del + ArrowUp (in either press order) resolves to delete-column
  assert.equal(resolveTableDeleteChord(new Set(['Delete']), 'ArrowUp'), 'delete-column');
  assert.equal(resolveTableDeleteChord(new Set(['ArrowUp']), 'Delete'), 'delete-column');
  // Del + ArrowLeft / ArrowRight (in either press order) resolves to delete-row
  assert.equal(resolveTableDeleteChord(new Set(['Delete']), 'ArrowLeft'), 'delete-row');
  assert.equal(resolveTableDeleteChord(new Set(['Delete']), 'ArrowRight'), 'delete-row');
  assert.equal(resolveTableDeleteChord(new Set(['ArrowLeft']), 'Delete'), 'delete-row');
  assert.equal(resolveTableDeleteChord(new Set(['ArrowRight']), 'Delete'), 'delete-row');
  // Unrelated keys do not trigger deletion
  assert.equal(resolveTableDeleteChord(new Set(['Delete']), 'ArrowDown'), null);
  assert.equal(resolveTableDeleteChord(new Set(), 'Delete'), null);
  assert.equal(resolveTableDeleteChord(new Set(), 'ArrowUp'), null);

  // Focus-preserving deleteTableColumnAndFocus & deleteTableRowAndFocus
  const delCol = deleteTableColumnAndFocus(initial, 1, 2);
  assert.equal(delCol.deleted, true);
  assert.deepEqual(delCol.tableData, [
    ['السبت', 'الأحد'],
    ['ريلز', 'بوست'],
  ]);
  assert.equal(delCol.focusRow, 1);
  assert.equal(delCol.focusCol, 1);

  const delRow = deleteTableRowAndFocus(withRow.tableData, 2, 1);
  assert.equal(delRow.deleted, true);
  assert.equal(delRow.tableData.length, 2);
  assert.equal(delRow.focusRow, 1);
  assert.equal(delRow.focusCol, 1);

  const blockedLastCol = deleteTableColumnAndFocus([['أ'], ['ب']], 0, 0);
  assert.equal(blockedLastCol.deleted, false);
  assert.equal(blockedLastCol.tableData[0].length, 1);

  const blockedLastRow = deleteTableRowAndFocus([['أ', 'ب']], 0, 1);
  assert.equal(blockedLastRow.deleted, false);
  assert.equal(blockedLastRow.tableData.length, 1);
});

test('zero native HTML title tooltip attributes remain on DOM elements across src TSX files', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, out);
      else if (full.endsWith('.tsx')) out.push(full);
    }
    return out;
  };
  const offenders: string[] = [];
  for (const file of walk(path.resolve('src'))) {
    const src = fs.readFileSync(file, 'utf8');
    const re = /(?<=[\s])title\s*=\s*(?:"|'|\{)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src)) !== null) {
      const prefix = src.slice(Math.max(0, m.index - 1200), m.index);
      const tagMatches = [...prefix.matchAll(/<([A-Za-z][A-Za-z0-9_.]*)\b/g)];
      const tag = tagMatches.length ? tagMatches[tagMatches.length - 1][1] : '';
      if (/^[a-z]/.test(tag)) {
        offenders.push(`${path.relative(process.cwd(), file)} <${tag}>`);
      }
    }
  }
  assert.deepEqual(offenders, []);
});

test('computeMonitorAlignedWallpaperStyle aligns workArea wallpaper pixel-for-pixel with full monitor bounds', () => {
  // Bottom taskbar: monitor 1920x1080, workArea 1920x1032
  const bottomBar = computeMonitorAlignedWallpaperStyle(
    { left: 0, top: 0, width: 1920, height: 1032 },
    { left: 0, top: 0, width: 1920, height: 1080 },
    false
  );
  assert.equal(bottomBar.left, '0%');
  assert.equal(bottomBar.top, '0%');
  assert.equal(bottomBar.width, '100%');
  assert.equal(bottomBar.height, `${Number(((1080 / 1032) * 100).toFixed(4))}%`);

  // Top taskbar: workArea starts at top=48
  const topBar = computeMonitorAlignedWallpaperStyle(
    { left: 0, top: 48, width: 1920, height: 1032 },
    { left: 0, top: 0, width: 1920, height: 1080 },
    false
  );
  assert.equal(topBar.top, `${Number(((-48 / 1032) * 100).toFixed(4))}%`);

  // Fullscreen falls back cleanly to 100%
  assert.deepEqual(
    computeMonitorAlignedWallpaperStyle(
      { left: 0, top: 0, width: 1920, height: 1032 },
      { left: 0, top: 0, width: 1920, height: 1080 },
      true
    ),
    { left: '0%', top: '0%', width: '100%', height: '100%' }
  );
});

test('selectHomeClockTasks prioritizes today, scheduledTime, and priority while excluding completed tasks', () => {
  const today = '2026-12-06';
  const makeTask = (
    overrides: Partial<import('../types/nexus.ts').TaskItem>
  ): import('../types/nexus.ts').TaskItem => ({
    id: 't-1',
    title: 'مهمة',
    day: 'الأحد',
    scope: 'الأسبوع',
    priority: 'normal',
    completed: false,
    createdAt: '2026-12-06T08:00:00Z',
    ...overrides,
  });

  const tasks = [
    makeTask({ id: 'done', title: 'مكتملة', completed: true, dueDate: today }),
    makeTask({ id: 'later', title: 'لاحقة', priority: 'urgent' }),
    makeTask({ id: 'today-14', title: 'اجتماع العصر', dueDate: today, scheduledTime: '14:00' }),
    makeTask({ id: 'today-09', title: 'مراجعة الصباح', dueDate: today, scheduledTime: '09:00' }),
    makeTask({ id: 'today-urgent', title: 'عاجل اليوم', dueDate: today, priority: 'urgent' }),
    makeTask({ id: 'today-normal', title: 'بسيط اليوم', dueDate: today, priority: 'normal' }),
  ];

  const picked = selectHomeClockTasks(tasks, today, 4);
  assert.equal(picked.pendingCount, 5);
  assert.equal(picked.completedTodayCount, 1);
  assert.deepEqual(
    picked.items.map((t) => t.id),
    ['today-09', 'today-14', 'today-urgent', 'today-normal']
  );
});

test('Album-only video context, Delete keyboard shortcut, and post-delete item selection isolate Album from Series', () => {
  assert.equal(isAlbumOnlyVideoContext({ mediaSource: 'album', albumMediaId: 'vid-1' }), true);
  assert.equal(isAlbumOnlyVideoContext({ mediaSource: 'series', episodeId: 'ep-1' }), false);
  assert.equal(isAlbumOnlyVideoContext({ mediaSource: 'album', episodeId: 'ep-1' }), false);
  assert.equal(isAlbumOnlyVideoContext({ mediaSource: 'other' }), false);

  // Delete key only triggers delete-media when canDeleteMedia is true (Album videos) and no modifier key is pressed
  assert.equal(resolvePlayerKeyboardAction({ key: 'Delete', canDeleteMedia: true }), 'delete-media');
  assert.equal(resolvePlayerKeyboardAction({ key: 'Delete', canDeleteMedia: false }), 'none');
  assert.equal(resolvePlayerKeyboardAction({ key: 'Delete', canDeleteMedia: true, ctrlKey: true }), 'none');

  // Post-delete viewer navigation advances cleanly to next item, or previous when deleting last
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(resolvePostDeleteViewerItem(items, 'a')?.id, 'b');
  assert.equal(resolvePostDeleteViewerItem(items, 'b')?.id, 'c');
  assert.equal(resolvePostDeleteViewerItem(items, 'c')?.id, 'b');
  assert.equal(resolvePostDeleteViewerItem([{ id: 'only' }], 'only'), null);
});

test('Video editor helpers compute even pixel crops, chained atempo filters, lossless stream-copy trims, and studio-quality crops/speed', () => {
  // Full-frame crop returns null
  assert.equal(computeVideoPixelCrop({ x: 0, y: 0, width: 1, height: 1 }, 1920, 1080), null);

  // Non-full crop snaps to even pixels within source frame
  const cropPx = computeVideoPixelCrop({ x: 0.1, y: 0.1, width: 0.5, height: 0.5 }, 1920, 1080);
  assert.ok(cropPx);
  assert.equal(cropPx.x % 2, 0);
  assert.equal(cropPx.y % 2, 0);
  assert.equal(cropPx.width % 2, 0);
  assert.equal(cropPx.height % 2, 0);
  assert.equal(cropPx.width, 960);
  assert.equal(cropPx.height, 540);

  // Atempo filter splits speeds outside [0.5, 2.0] into valid FFmpeg chains
  assert.deepEqual(buildAtempoFilterChain(1), []);
  assert.deepEqual(buildAtempoFilterChain(1.5), ['atempo=1.5']);
  assert.deepEqual(buildAtempoFilterChain(0.25), ['atempo=0.5', 'atempo=0.5']);
  assert.deepEqual(buildAtempoFilterChain(4), ['atempo=2', 'atempo=2']);

  assert.equal(computeEditedVideoOutputDuration(10, 30, 2), 10);
  assert.equal(formatPreciseVideoTimecode(65.4), '01:05.4');

  // Trim-only edit uses true lossless stream copy (-c copy)
  const trimPlan = planVideoEditMode({
    startTime: 2,
    endTime: 10,
    duration: 20,
    speed: 1,
    crop: { x: 0, y: 0, width: 1, height: 1 },
  });
  assert.equal(trimPlan.isLosslessStreamCopy, true);
  const trimCmd = buildVideoEditFfmpegArgs({
    inputPath: '/media/clip.mp4',
    outputPath: '/media/clip_edited.mp4',
    startTime: 2,
    endTime: 10,
    duration: 20,
    speed: 1,
    crop: { x: 0, y: 0, width: 1, height: 1 },
    sourceWidth: 1920,
    sourceHeight: 1080,
    outputExt: '.mp4',
  });
  assert.equal(trimCmd.isStreamCopy, true);
  assert.ok(trimCmd.args.includes('-c') && trimCmd.args.includes('copy'));

  // Crop + Speed edit builds studio-quality CRF 14 video filter + chained atempo audio filter
  const complexCmd = buildVideoEditFfmpegArgs({
    inputPath: '/media/clip.mp4',
    outputPath: '/media/clip_edited.mp4',
    startTime: 1,
    endTime: 9,
    duration: 20,
    speed: 3,
    crop: { x: 0.25, y: 0, width: 0.5, height: 1 },
    sourceWidth: 1920,
    sourceHeight: 1080,
    outputExt: '.mp4',
  });
  assert.equal(complexCmd.isStreamCopy, false);
  assert.ok(
    complexCmd.args.indexOf('-t') !== -1 &&
      complexCmd.args.indexOf('-t') < complexCmd.args.indexOf('-i'),
    '-t must precede -i so speed scaling operates on exact trimmed slice'
  );
  const vfIdx = complexCmd.args.indexOf('-vf');
  assert.ok(vfIdx !== -1);
  assert.ok(complexCmd.args[vfIdx + 1].includes('crop=960:1080:480:0'));
  assert.ok(complexCmd.args[vfIdx + 1].includes('setpts='));
  const afIdx = complexCmd.args.indexOf('-af');
  assert.ok(afIdx !== -1);
  assert.equal(complexCmd.args[afIdx + 1], 'atempo=2,atempo=1.5');
  assert.ok(complexCmd.args.includes('-crf') && complexCmd.args.includes('14'));

  // Crop-only (speed === 1) keeps untouched lossless audio (-c:a copy)
  const cropOnlyCmd = buildVideoEditFfmpegArgs({
    inputPath: '/media/clip.mp4',
    outputPath: '/media/clip_edited.mp4',
    startTime: 0,
    endTime: 20,
    duration: 20,
    speed: 1,
    crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
    sourceWidth: 1920,
    sourceHeight: 1080,
    outputExt: '.mp4',
  });
  assert.equal(cropOnlyCmd.isStreamCopy, false);
  const caIdx = cropOnlyCmd.args.indexOf('-c:a');
  assert.ok(caIdx !== -1 && cropOnlyCmd.args[caIdx + 1] === 'copy');
});

test('resizeVideoCropRect anchors opposite corners under locked aspect ratios and supports all 8 handles', () => {
  // 16:9 stage with 1:1 square centered at x=0.25, y=0.2, width=0.3375, height=0.6
  const stageAspect = 16 / 9;
  const startRect = { x: 0.25, y: 0.2, width: 0.3375, height: 0.6 };
  const startRight = startRect.x + startRect.width;
  const startBottom = startRect.y + startRect.height;

  // Dragging nw inward must keep bottom-right anchored and exact 1:1 aspect
  const nwRes = resizeVideoCropRect({
    handle: 'nw',
    startRect,
    dxNorm: 0.05,
    dyNorm: 0.02,
    stageAspect,
    lockedRatio: 1,
  });
  assert.ok(Math.abs(nwRes.x + nwRes.width - startRight) < 0.001, 'nw drag must anchor right edge');
  assert.ok(Math.abs(nwRes.y + nwRes.height - startBottom) < 0.001, 'nw drag must anchor bottom edge');
  assert.ok(Math.abs((nwRes.width * stageAspect) / nwRes.height - 1) < 0.001, 'locked 1:1 ratio preserved');

  // Free edge drag ('n') adjusts only top and height
  const nFree = resizeVideoCropRect({
    handle: 'n',
    startRect,
    dxNorm: 0,
    dyNorm: 0.1,
    stageAspect,
    lockedRatio: null,
  });
  assert.ok(Math.abs(nFree.y - 0.3) < 0.001);
  assert.ok(Math.abs(nFree.height - 0.5) < 0.001);
  assert.equal(nFree.x, startRect.x);
  assert.equal(nFree.width, startRect.width);
});

test('buildVideoEditFfmpegArgs supports rotation, horizontal flip, audio mute, and frame-accurate trim mode', () => {
  assert.equal(normalizeVideoRotation(90), 90);
  assert.equal(normalizeVideoRotation(-90), 270);
  assert.equal(normalizeVideoRotation(450), 90);

  // Frame-accurate trim forces visually-lossless CRF 14 even without crop/speed
  const precise = buildVideoEditFfmpegArgs({
    inputPath: '/media/clip.mp4',
    outputPath: '/media/out.mp4',
    startTime: 1.2,
    endTime: 4.8,
    duration: 10,
    speed: 1,
    preciseTrim: true,
    sourceWidth: 1920,
    sourceHeight: 1080,
    outputExt: '.mp4',
  });
  assert.equal(precise.isStreamCopy, false);
  assert.ok(precise.args.includes('-crf') && precise.args.includes('14'));
  assert.ok(precise.args.indexOf('-t') < precise.args.indexOf('-i'));

  // Rotation 90 + FlipH + Mute Audio
  const transformed = buildVideoEditFfmpegArgs({
    inputPath: '/media/clip.mp4',
    outputPath: '/media/out.mp4',
    startTime: 0,
    endTime: 10,
    duration: 10,
    speed: 1,
    rotation: 90,
    flipH: true,
    muteAudio: true,
    sourceWidth: 1920,
    sourceHeight: 1080,
    outputExt: '.mp4',
  });
  assert.equal(transformed.isStreamCopy, false);
  const vfIdx = transformed.args.indexOf('-vf');
  assert.ok(vfIdx !== -1);
  assert.ok(transformed.args[vfIdx + 1].includes('transpose=1'));
  assert.ok(transformed.args[vfIdx + 1].includes('hflip'));
  assert.ok(transformed.args.includes('-an'));
});

test('pruneDeletedMediaFromHistory, resolveLightboxImageStep, and cache-busted video thumbs prevent stale UI state', () => {
  const history = [
    { id: 'h1', originalPath: 'C:\\Album\\clip1.mp4', url: '/api/local-file?path=C%3A%2FAlbum%2Fclip1.mp4' },
    { id: 'h2', originalPath: 'C:\\Album\\clip2.mp4', url: '/api/local-file?path=C%3A%2FAlbum%2Fclip2.mp4' },
  ];
  const pruned = pruneDeletedMediaFromHistory(history, { originalPath: 'c:/album/clip1.mp4' });
  assert.equal(pruned.length, 1);
  assert.equal(pruned[0].id, 'h2');

  const mixedPool = [
    { id: 'p1', mediaType: 'image' as const },
    { id: 'v1', mediaType: 'video' as const },
    { id: 'p2', mediaType: 'image' as const },
  ];
  assert.equal(resolveLightboxImageStep(mixedPool, 'p1', 'next')?.id, 'p2');
  assert.equal(resolveLightboxImageStep(mixedPool, 'p2', 'prev')?.id, 'p1');

  const busted = buildAlbumVideoThumbUrl(
    '/api/local-file?path=%2Ftmp%2Fclip.mp4&v=1700000123',
    '/tmp/clip.mp4',
    420
  );
  assert.ok(busted.includes('&v=1700000123'));
});

test('resolveAutoSyncTargetForWindow and formatAutoSyncResultToast map full windows accurately and suppress empty toasts', () => {
  assert.equal(resolveAutoSyncTargetForWindow('win-album'), 'media');
  assert.equal(resolveAutoSyncTargetForWindow('album'), 'media');
  assert.equal(resolveAutoSyncTargetForWindow('win-series'), 'tv');
  assert.equal(resolveAutoSyncTargetForWindow('series'), 'tv');
  assert.equal(resolveAutoSyncTargetForWindow('win-library'), 'books');
  assert.equal(resolveAutoSyncTargetForWindow('win-music'), 'music');
  assert.equal(resolveAutoSyncTargetForWindow('win-notes'), 'notes');
  assert.equal(resolveAutoSyncTargetForWindow('HOME'), null);
  assert.equal(resolveAutoSyncTargetForWindow('PLANNER'), null);
  assert.equal(resolveAutoSyncTargetForWindow('win-clock'), null);
  assert.equal(resolveAutoSyncTargetForWindow('win-manga'), null);
  assert.equal(resolveAutoSyncTargetForWindow('win-custom-123'), null);
  assert.equal(resolveAutoSyncTargetForWindow(null), null);

  assert.equal(formatAutoSyncResultToast('media', { added: 0, moved: 0, removed: 0 }), null);
  assert.equal(formatAutoSyncResultToast('tv', null), null);
  const tvToast = formatAutoSyncResultToast('tv', { added: 3, moved: 0, removed: 1 });
  assert.ok(tvToast && tvToast.includes('المسلسلات') && tvToast.includes('أُضيف 3') && tvToast.includes('حُذف 1'));
  const albumToast = formatAutoSyncResultToast('media', { added: 0, moved: 2, removed: 0 });
  assert.ok(albumToast && albumToast.includes('الألبوم') && albumToast.includes('نُقل 2'));
});

test('isEditableNonSeriesVideoContext, buildVideoSnapshotFilename, and resolveSnapshotSaveDir enforce Album/Explorer-only tools and safe Documents defaults', () => {
  // Album & external File Explorer videos are editable/revealable; Series episodes are strictly excluded
  assert.equal(isEditableNonSeriesVideoContext({ mediaSource: 'album' }), true);
  assert.equal(isEditableNonSeriesVideoContext({ mediaSource: 'external' }), true);
  assert.equal(isEditableNonSeriesVideoContext({ albumMediaId: 'm-1' }), true);
  assert.equal(isEditableNonSeriesVideoContext({ mediaSource: 'series' }), false);
  assert.equal(isEditableNonSeriesVideoContext({ mediaSource: 'external', episodeId: 'ep-9' }), false);
  assert.equal(isEditableNonSeriesVideoContext({ mediaSource: 'other' }), false);

  // Snapshot filename sanitizes illegal OS characters and encodes timecode
  const fixedDate = new Date(2026, 11, 8, 10, 35, 9);
  const name = buildVideoSnapshotFilename('My:Clip/Test*?.mp4', 125, fixedDate);
  assert.equal(name, 'NEXUS_My_Clip_Test_02m05s_20261208_103509.png');
  assert.equal(/[<>:"/\\|?*]/.test(name), false);

  // Snapshot dir prefers custom path, otherwise defaults to Documents
  assert.equal(resolveSnapshotSaveDir('D:/MyShots', 'C:/Users/Me/Documents'), 'D:/MyShots');
  assert.equal(resolveSnapshotSaveDir('   ', 'C:/Users/Me/Documents'), 'C:/Users/Me/Documents');
  assert.equal(resolveSnapshotSaveDir(undefined, 'C:/Users/Me/Documents'), 'C:/Users/Me/Documents');
});

test('clampAudioSeekTime and resolveUnmutedAudioVolume prevent overflow seeks and silent unmute', () => {
  assert.equal(clampAudioSeekTime(400, 180), 180);
  assert.equal(clampAudioSeekTime(-25, 180), 0);
  assert.equal(clampAudioSeekTime(95, 180), 95);
  assert.equal(clampAudioSeekTime(42, 0), 42);
  assert.equal(clampAudioSeekTime(Number.NaN, 180), 0);

  assert.equal(resolveUnmutedAudioVolume(0, 0.72), 0.72);
  assert.equal(resolveUnmutedAudioVolume(0, 0), 0.5);
  assert.equal(resolveUnmutedAudioVolume(0.6, 0.9), 0.6);
  assert.equal(resolveUnmutedAudioVolume(1.5, 0.8), 1);
});

test('shouldRecordFocusSessionCompletion, extractYearFromIsoDate, applyTaskStatusWithRecurrence, and local date helpers behave accurately', () => {
  // Break presets must never inflate focus session stats
  assert.equal(shouldRecordFocusSessionCompletion('break5'), false);
  assert.equal(shouldRecordFocusSessionCompletion('break10'), false);
  assert.equal(shouldRecordFocusSessionCompletion('pomodoro'), true);
  assert.equal(shouldRecordFocusSessionCompletion('deep50'), true);
  assert.equal(shouldRecordFocusSessionCompletion('sprint15'), true);

  // Photo date edits update year for Album timeline grouping
  assert.equal(extractYearFromIsoDate('2021-07-14', '2026'), '2021');
  assert.equal(extractYearFromIsoDate('2019-01-01T08:00:00', '2026'), '2019');
  assert.equal(extractYearFromIsoDate('', '2026'), '2026');

  // Completing a recurring task from Kanban generates the next scheduled occurrence
  const recurringTask = buildTaskItem({
    title: 'قراءة يومية',
    selectedDay: 'الأحد',
    scope: 'اليوم',
    dueDate: '2026-12-08',
    recurrence: 'daily',
  });
  assert.ok(recurringTask);
  const doneRes = applyTaskStatusWithRecurrence([recurringTask], recurringTask.id, 'done', '2026-12-08');
  assert.equal(doneRes.clonedNextTask?.dueDate, '2026-12-09');
  assert.equal(doneRes.nextTasks.length, 2);
  assert.equal(doneRes.nextTasks.find((t) => t.id === recurringTask.id)?.completed, true);

  // Moving to doing does not clone recurrence
  const doingRes = applyTaskStatusWithRecurrence([recurringTask], recurringTask.id, 'doing', '2026-12-08');
  assert.equal(doingRes.clonedNextTask, null);
  assert.equal(doingRes.nextTasks[0].status, 'doing');
  assert.equal(doingRes.nextTasks[0].completed, false);

  // Local date helpers stay aligned with local today
  const localToday = getTodayIsoDate();
  const last7 = getLastNDaysIso(7);
  assert.equal(last7[last7.length - 1].iso, localToday);
  assert.equal(calculateHabitStreak([localToday]), 1);
});

test('Notion page navigation history, multi-level breadcrumbs, ancestor expansion, numbered lists, and full-width canvas work cleanly', () => {
  const root = createNewNote('مشروع نيكسوس', []);
  root.id = 'n-root';
  const lvl2Res = createSubpageInNote([root], 'n-root', { title: 'المرحلة الأولى' });
  assert.ok(lvl2Res.subpage);
  const lvl3Res = createSubpageInNote(lvl2Res.notes, lvl2Res.subpage.id, { title: 'تفاصيل التصميم' });
  assert.ok(lvl3Res.subpage);

  const trail = buildNoteBreadcrumbTrail(lvl3Res.notes, lvl3Res.subpage.id);
  assert.deepEqual(
    trail.map((n) => n.title),
    ['مشروع نيكسوس', 'المرحلة الأولى', 'تفاصيل التصميم']
  );
  assert.deepEqual(getAncestorNoteIds(lvl3Res.notes, lvl3Res.subpage.id), [
    'n-root',
    lvl2Res.subpage.id,
  ]);

  // Back / forward history stack
  let nav = createNoteNavHistory('n-root');
  nav = pushNoteNavHistory(nav, 'n-root'); // duplicate suppressed
  assert.equal(nav.stack.length, 1);
  nav = pushNoteNavHistory(nav, lvl2Res.subpage.id);
  nav = pushNoteNavHistory(nav, lvl3Res.subpage.id);
  assert.equal(nav.index, 2);

  const back1 = stepNoteNavHistory(nav, -1);
  assert.equal(back1.targetNoteId, lvl2Res.subpage.id);
  const back2 = stepNoteNavHistory(back1.state, -1);
  assert.equal(back2.targetNoteId, 'n-root');
  const backAtStart = stepNoteNavHistory(back2.state, -1);
  assert.equal(backAtStart.targetNoteId, null);

  const fwd1 = stepNoteNavHistory(back2.state, 1);
  assert.equal(fwd1.targetNoteId, lvl2Res.subpage.id);

  // Branching clears forward history
  const branched = pushNoteNavHistory(back2.state, 'n-other');
  assert.deepEqual(branched.stack, ['n-root', 'n-other']);
  assert.equal(branched.index, 1);

  // Pruning deleted notes keeps valid stack and index
  const pruned = pruneNoteNavHistory(nav, new Set(['n-root', lvl3Res.subpage.id]), 'n-root');
  assert.deepEqual(pruned.stack, ['n-root', lvl3Res.subpage.id]);
  assert.equal(pruned.index, 1);

  // Numbered list order handles both 'numbered' and 'number' + indent levels
  const blocks = [
    { id: '1', type: 'number' as const, content: 'أول' },
    { id: '2', type: 'numbered' as const, content: 'ثاني' },
    { id: '3', type: 'numbered' as const, content: 'فرعي 1', indentLevel: 1 },
    { id: '4', type: 'number' as const, content: 'فرعي 2', indentLevel: 1 },
    { id: '5', type: 'numbered' as const, content: 'ثالث', indentLevel: 0 },
  ];
  assert.equal(computeNumberedListOrder(blocks, 0), 1);
  assert.equal(computeNumberedListOrder(blocks, 1), 2);
  assert.equal(computeNumberedListOrder(blocks, 2), 1);
  assert.equal(computeNumberedListOrder(blocks, 3), 2);
  assert.equal(computeNumberedListOrder(blocks, 4), 3);

  // Full-width canvas defaults to true unless explicitly set false
  assert.equal(isNoteFullWidthCanvas({ fullWidth: undefined }), true);
  assert.equal(isNoteFullWidthCanvas({ fullWidth: true }), true);
  assert.equal(isNoteFullWidthCanvas({ fullWidth: false }), false);
});

test('fast album filter/sort, virtual overscan window, adjacent photo preloading, and centered filmstrip window work accurately', () => {
  const mkMedia = (
    id: string,
    title: string,
    mediaType: 'image' | 'video',
    dateTaken: string,
    folder: string,
    favorite = false,
    virtualAlbums: string[] = []
  ) => ({
    id,
    title,
    mediaType,
    dataUrl: `/${id}.${mediaType === 'video' ? 'mp4' : 'png'}`,
    fileSize: '1 MB',
    dateTaken,
    year: dateTaken.slice(0, 4),
    place: '',
    virtualAlbums,
    resolution: '1920x1080',
    tags: [],
    notes: '',
    palette: [],
    folder,
    favorite,
  });

  const sampleMedia = [
    mkMedia('m1', 'رحلة الجبل', 'image', '2025-04-12', 'سفر', true, ['مختارات']),
    mkMedia('m2', 'مقطع البحر', 'video', '2026-01-03', 'سفر', false),
    mkMedia('m3', 'غروب المدينة', 'image', '2026-06-15', 'عائلة', false, ['الذكريات']),
    mkMedia('m4', 'ذكرى قديمة', 'image', '2024-06-15', 'عائلة', true, ['الذكريات']),
    mkMedia('m5', 'صورة المساء', 'image', '2026-08-20', 'عمل', false),
  ];

  // Newest sort without localeCompare overhead
  const newest = filterAndSortAlbumMedia(sampleMedia, { typeFilter: 'all', folderFilter: 'ALL', sortBy: 'newest' });
  assert.deepEqual(newest.map((x) => x.id), ['m5', 'm3', 'm2', 'm1', 'm4']);

  // Oldest sort + image filter
  const oldestImages = filterAndSortAlbumMedia(sampleMedia, { typeFilter: 'image', folderFilter: 'ALL', sortBy: 'oldest' });
  assert.deepEqual(oldestImages.map((x) => x.id), ['m4', 'm1', 'm3', 'm5']);

  // Search by Arabic title or folder
  const searchTravel = filterAndSortAlbumMedia(sampleMedia, { typeFilter: 'all', folderFilter: 'ALL', searchQuery: 'سفر', sortBy: 'newest' });
  assert.deepEqual(searchTravel.map((x) => x.id), ['m2', 'm1']);

  // Memories filter matches virtual album 'الذكريات'
  const memories = filterAndSortAlbumMedia(sampleMedia, { typeFilter: 'all', folderFilter: 'MEMORIES', sortBy: 'newest' });
  assert.deepEqual(memories.map((x) => x.id), ['m3', 'm4']);

  // Virtual overscan window stays tight and never negative
  assert.deepEqual(computeVirtualOverscanWindow(100, 800, 750), { start: 0, end: 1650 });
  assert.deepEqual(computeVirtualOverscanWindow(2000, 800, 750), { start: 1250, end: 3550 });

  // Adjacent photo preloading skips videos and prioritizes next -> prev -> lookAhead
  const preload = getAdjacentPhotoPreloadTargets(sampleMedia, 'm3', 1);
  assert.deepEqual(preload.map((x) => x.id), ['m4', 'm1', 'm5']);

  // Filmstrip window stays centered around active photo and clamps at boundaries
  const bigPool = Array.from({ length: 40 }, (_, i) =>
    mkMedia(`p-${i}`, `Photo ${i}`, 'image', '2026-01-01', 'عام')
  );
  const midWin = computeFilmstripWindow(bigPool, 'p-20', 9);
  assert.equal(midWin.items.length, 9);
  assert.equal(midWin.startIndex, 16);
  assert.equal(midWin.activeIndex, 20);
  assert.equal(midWin.total, 40);

  const edgeWin = computeFilmstripWindow(bigPool, 'p-39', 9);
  assert.equal(edgeWin.startIndex, 31);
  assert.equal(edgeWin.items[edgeWin.items.length - 1].id, 'p-39');
});

test('album folder visibility rules and zero-duplicate custom virtual albums allow one file in multiple albums', () => {
  const mkItem = (id: string, folder: string, dateTaken: string) => ({
    id,
    title: id,
    mediaType: 'image' as 'image' | 'video',
    dataUrl: `/img/${id}.jpg`,
    originalPath: `C:/Photos/${folder}/${id}.jpg`,
    fileSize: '2 MB',
    dateTaken,
    year: dateTaken.slice(0, 4),
    place: '',
    virtualAlbums: [] as string[],
    resolution: '1920x1080',
    tags: [] as string[],
    notes: '',
    palette: [] as string[],
    folder,
  });

  let media: MediaItem[] = [
    mkItem('p1', 'كاميرا', '2026-05-01'),
    mkItem('p2', 'لقطات شاشة', '2026-05-02'),
    mkItem('p3', 'واتساب', '2026-05-03'),
  ];

  // 1. Hide "لقطات شاشة" from All Photos ("كل الصور")
  let cfg = normalizeAlbumConfig(DEFAULT_ALBUM_CONFIG);
  cfg = toggleAlbumFolderHiddenFromAll(cfg, 'لقطات شاشة');
  assert.deepEqual(cfg.hiddenFromAllFolders, ['لقطات شاشة']);

  const allView = filterAndSortAlbumMedia(media, {
    typeFilter: 'all',
    folderFilter: 'ALL',
    sortBy: 'newest',
    hiddenFromAllFolders: cfg.hiddenFromAllFolders,
  });
  assert.deepEqual(allView.map((x) => x.id), ['p3', 'p1']);

  // Opening the hidden folder directly STILL displays its photos
  const screenshotsOnly = filterAndSortAlbumMedia(media, {
    typeFilter: 'all',
    folderFilter: 'لقطات شاشة',
    sortBy: 'newest',
    hiddenFromAllFolders: cfg.hiddenFromAllFolders,
  });
  assert.deepEqual(screenshotsOnly.map((x) => x.id), ['p2']);

  // 2. Hide "واتساب" from Album strip independently
  cfg = toggleAlbumFolderHiddenFromBar(cfg, 'واتساب');
  assert.deepEqual(
    getVisibleDiskFoldersForAlbumBar(['كاميرا', 'لقطات شاشة', 'واتساب'], cfg),
    ['كاميرا', 'لقطات شاشة']
  );

  // 3. Create two custom in-app virtual albums and assign the SAME photo p1 to BOTH (zero file duplication)
  const resA = createCustomVirtualAlbum(cfg, 'سفر 2026');
  assert.ok(resA.created);
  cfg = resA.config;
  const resB = createCustomVirtualAlbum(cfg, 'مختارات العائلة');
  assert.ok(resB.created);
  cfg = resB.config;

  // Duplicate name creation is rejected
  const resDup = createCustomVirtualAlbum(cfg, 'سفر 2026');
  assert.equal(resDup.created, null);
  assert.equal(cfg.customAlbums.length, 2);

  media = toggleMediaItemsInVirtualAlbum(media, ['p1'], resA.created!.id, 'add');
  media = toggleMediaItemsInVirtualAlbum(media, ['p1', 'p3'], resB.created!.id, 'add');

  // Zero duplication: total media count stays 3
  assert.equal(media.length, 3);
  assert.equal(countMediaInCustomVirtualAlbum(media, resA.created!), 1);
  assert.equal(countMediaInCustomVirtualAlbum(media, resB.created!), 2);

  const inAlbumA = filterAndSortAlbumMedia(media, {
    typeFilter: 'all',
    folderFilter: `${VIRTUAL_ALBUM_FILTER_PREFIX}${resA.created!.id}`,
    sortBy: 'newest',
    customAlbums: cfg.customAlbums,
  });
  const inAlbumB = filterAndSortAlbumMedia(media, {
    typeFilter: 'all',
    folderFilter: `${VIRTUAL_ALBUM_FILTER_PREFIX}${resB.created!.id}`,
    sortBy: 'newest',
    customAlbums: cfg.customAlbums,
  });
  assert.deepEqual(inAlbumA.map((x) => x.id), ['p1']);
  assert.deepEqual(inAlbumB.map((x) => x.id), ['p3', 'p1']);

  // Rename and delete virtual album cleans references WITHOUT deleting underlying photo
  cfg = renameCustomVirtualAlbum(cfg, resA.created!.id, 'رحلاتي');
  assert.equal(cfg.customAlbums.find((a) => a.id === resA.created!.id)?.name, 'رحلاتي');

  const delRes = deleteCustomVirtualAlbum(cfg, media, resA.created!.id);
  assert.equal(delRes.config.customAlbums.length, 1);
  assert.equal(delRes.items.length, 3);
  assert.deepEqual(delRes.items.find((m) => m.id === 'p1')?.virtualAlbums, [resB.created!.id]);
});

test('Official NEXUS icon assets (SVG/PNG/ICO) and isolated per-window modular folders are intact and lazy-loaded', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = path.resolve(import.meta.dirname, '..', '..');

  // 1. Verify official SVG, 512x512 PNG, and 7-size Windows ICO icons
  const svg = fs.readFileSync(path.join(root, 'public/nexus-icon.svg'), 'utf8');
  assert.ok(svg.includes('<svg') && svg.includes('viewBox="0 0 512 512"'));

  const png = fs.readFileSync(path.join(root, 'public/nexus-icon.png'));
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), 512);
  assert.equal(png.readUInt32BE(20), 512);

  const ico = fs.readFileSync(path.join(root, 'public/nexus-icon.ico'));
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 7);

  // 2. Verify isolated per-window folder architecture & shared primitives
  const requiredFiles = [
    'src/shared/NexusLogo.tsx',
    'src/shared/WindowExitButton.tsx',
    'src/shared/WindowErrorBoundary.tsx',
    'src/shared/AutoResizeTextarea.tsx',
    'src/utils/useAcousticAudioEngine.ts',
    'src/windows/home/SpatialHomeWidgets.tsx',
    'src/windows/notes/NotesWindow.tsx',
    'src/windows/album/AlbumWindow.tsx',
    'src/windows/library/LibraryWindow.tsx',
    'src/windows/series/SeriesWindow.tsx',
    'src/windows/music/MusicWindow.tsx',
    'src/windows/planner/PlannerStudioWindow.tsx',
    'src/windows/manga/MangaStudioWindow.tsx',
    'src/windows/custom/CustomWindowRenderer.tsx',
    'src/windows/settings/AdminDesignModal.tsx',
  ];
  for (const rel of requiredFiles) {
    assert.equal(fs.existsSync(path.join(root, rel)), true, `Missing isolated module: ${rel}`);
  }

  // 3. Verify App.tsx lazy-loads all heavy windows and has no 15s idle liveNow re-render loop
  const appSource = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  for (const lazyComp of [
    'const NotesWindow = lazy(',
    'const AlbumWindow = lazy(',
    'const LibraryWindow = lazy(',
    'const SeriesWindow = lazy(',
    'const MusicWindow = lazy(',
    'const NexusCinemaPlayer = lazy(',
  ]) {
    assert.ok(appSource.includes(lazyComp), `Expected lazy import: ${lazyComp}`);
  }
  assert.equal(appSource.includes('setLiveNow'), false);
});

test('Album timeline groupByMonth produces Year + Arabic Month headings and 1:1 aligned timeline scrubber math', () => {
  const mkItem = (id: string, dateTaken: string): MediaItem => ({
    id,
    title: id,
    dateTaken,
    year: dateTaken.slice(0, 4),
    fileSize: '1.2 MB',
    place: '',
    virtualAlbums: [],
    resolution: '1600x1200',
    tags: [],
    notes: '',
    palette: [],
    folder: 'كاميرا',
    mediaType: 'image',
    dataUrl: `/img/${id}.jpg`,
    width: 1600,
    height: 1200,
    aspectRatio: 1600 / 1200,
  });

  const items: MediaItem[] = [
    mkItem('a1', '2026-12-10'),
    mkItem('a2', '2026-12-08'),
    mkItem('a3', '2026-11-20'),
    mkItem('a4', '2026-11-15'),
    mkItem('b1', '2025-05-12'),
    mkItem('b2', '2025-05-09'),
    mkItem('b3', '2025-01-03'),
    mkItem('c1', '2024-08-22'),
  ];

  const aspectRatios: Record<string, number> = Object.fromEntries(
    items.map((it) => [it.id, it.aspectRatio || 4 / 3])
  );

  const layout = computeGalleryTimelineLayout(items, aspectRatios, 1200, {
    targetRowHeight: 280,
    gap: 8,
    headerHeight: 48,
    sectionGap: 20,
    groupByMonth: true,
    monthHeaderHeight: 30,
    monthGap: 10,
  });

  assert.deepEqual(
    layout.sections.map((s) => s.year),
    ['2026', '2025', '2024']
  );

  // 2026 has December then November
  assert.deepEqual(
    (layout.sections[0].months || []).map((m) => m.monthLabel),
    ['ديسمبر', 'نوفمبر']
  );
  // 2025 has May then January
  assert.deepEqual(
    (layout.sections[1].months || []).map((m) => m.monthLabel),
    ['مايو', 'يناير']
  );
  assert.equal(extractArabicMonthName({ dateTaken: '2025-05-12' }), 'مايو');

  // Every month header sits below its year header and above the rows that belong to it
  for (const sec of layout.sections) {
    assert.ok((sec.months || []).length > 0);
    assert.ok(sec.months![0].top >= sec.top + 48);
    assert.ok(sec.height > 48);
  }

  // Unified 1:1 coordinate system: hovering on 2025 marker MUST resolve to 2025 (never 2026!)
  const markers = computeProportionalYearMarkers(layout.sections, layout.totalHeight, 600, '2025', 26);
  const marker2025 = markers.find((m) => m.year === '2025');
  const sec2025 = layout.sections.find((s) => s.year === '2025')!;
  assert.ok(marker2025);

  const exact2025Ratio = resolveTimelineIndicatorRatio(sec2025.top, layout.totalHeight);
  assert.equal(
    Math.abs(marker2025!.ratio - exact2025Ratio) < 0.0001,
    true,
    '2025 marker ratio must match 1:1 indicator ratio at sec2025.top'
  );

  const hoveredY = resolveTimelineContentYFromRatio(marker2025!.ratio, layout.totalHeight);
  const resolvedPeriod = resolveTimelinePeriodAtContentY(layout.sections, hoveredY);
  assert.ok(resolvedPeriod);
  assert.equal(resolvedPeriod!.year, '2025');
  assert.equal(resolvedPeriod!.monthLabel, 'مايو');
  assert.equal(resolvedPeriod!.fullLabel, 'مايو 2025');
});

test('AlbumConfig defaults to large photo size and supports hiding/showing custom virtual albums in the bar', () => {
  const initialCfg = normalizeAlbumConfig(undefined);
  assert.equal(initialCfg.defaultGridDensity, 'large');
  assert.deepEqual(initialCfg.hiddenCustomAlbumIds, []);

  const created1 = createCustomVirtualAlbum(initialCfg, 'رحلاتي');
  assert.ok(created1.created);
  const created2 = createCustomVirtualAlbum(created1.config, 'أعمالي');
  assert.ok(created2.created);

  let cfg = created2.config;
  assert.deepEqual(
    getVisibleCustomVirtualAlbumsForBar(cfg).map((a) => a.name),
    ['رحلاتي', 'أعمالي']
  );

  // Hide first custom album from bar
  cfg = toggleCustomVirtualAlbumHidden(cfg, created1.created!.id);
  assert.deepEqual(cfg.hiddenCustomAlbumIds, [created1.created!.id]);
  assert.deepEqual(
    getVisibleCustomVirtualAlbumsForBar(cfg).map((a) => a.name),
    ['أعمالي']
  );

  // Deleting a hidden custom album also cleans up hiddenCustomAlbumIds
  const delRes = deleteCustomVirtualAlbum(cfg, [], created1.created!.id);
  assert.deepEqual(delRes.config.hiddenCustomAlbumIds, []);
  assert.equal(delRes.config.customAlbums.length, 1);

  // Preserves valid non-default density when saved
  const compactCfg = normalizeAlbumConfig({ ...cfg, defaultGridDensity: 'compact' });
  assert.equal(compactCfg.defaultGridDensity, 'compact');
});

test('resolveSettingsTabForContext maps Ctrl+S directly to the currently active window section', () => {
  assert.equal(resolveSettingsTabForContext('HOME', null), 'home');
  assert.equal(resolveSettingsTabForContext('win-album', null), 'album');
  assert.equal(resolveSettingsTabForContext('win-notes', null), 'notes');
  assert.equal(resolveSettingsTabForContext('win-library', null), 'library');
  assert.equal(resolveSettingsTabForContext('win-series', null), 'series');
  assert.equal(resolveSettingsTabForContext('win-music', null), 'music');
  assert.equal(resolveSettingsTabForContext('PLANNER', null), 'planner');
  assert.equal(resolveSettingsTabForContext('win-tasks', null), 'planner');
  assert.equal(resolveSettingsTabForContext('win-manga', null), 'manga');
  // Maximized window overrides HOME nav tab
  assert.equal(resolveSettingsTabForContext('HOME', 'win-series'), 'series');
  assert.equal(resolveSettingsTabForContext('HOME', 'win-album'), 'album');
});

test('Timeline year-start mode anchors markers to January with non-overlapping bottom spacing and unified photo/video Album stepping', () => {
  const mkItem = (id: string, dateTaken: string, mediaType: 'image' | 'video' = 'image'): MediaItem => ({
    id,
    title: id,
    dateTaken,
    year: dateTaken.slice(0, 4),
    fileSize: '1.2 MB',
    place: '',
    virtualAlbums: [],
    resolution: '1600x1200',
    tags: [],
    notes: '',
    palette: [],
    folder: 'كاميرا',
    mediaType,
    dataUrl: mediaType === 'video' ? `/vid/${id}.mp4` : `/img/${id}.jpg`,
    width: 1600,
    height: 1200,
    aspectRatio: 1600 / 1200,
  });

  const items: MediaItem[] = [
    mkItem('p26-12', '2026-12-10', 'image'),
    mkItem('p26-01', '2026-01-05', 'video'),
    mkItem('p25-12', '2025-12-15', 'image'),
    mkItem('p25-04', '2025-04-10', 'video'),
    mkItem('p25-01', '2025-01-03', 'image'),
    mkItem('p24-12', '2024-12-20', 'image'),
    mkItem('p24-06', '2024-06-11', 'video'),
    mkItem('p24-01', '2024-01-08', 'image'),
    mkItem('p12-01', '2012-01-01', 'image'),
    mkItem('p86-01', '1986-01-01', 'image'),
  ];
  const ratios: Record<string, number> = {};
  for (const it of items) ratios[it.id] = 4 / 3;

  const layout = computeGalleryTimelineLayout(items, ratios, 1100, {
    groupByYear: true,
    groupByMonth: true,
    headerHeight: 48,
    monthHeaderHeight: 32,
    sortDirection: 'desc',
  });

  const markers = computeProportionalYearMarkers(
    layout.sections,
    layout.totalHeight,
    520,
    '2025',
    28,
    'year-start'
  );

  // Hovering on 2024 marker MUST resolve to يناير 2024 (NOT ديسمبر 2024!)
  const marker2024 = markers.find((m) => m.year === '2024');
  assert.ok(marker2024, 'Expected 2024 marker');
  const y2024 = resolveTimelineContentYFromRatio(marker2024!.ratio, layout.totalHeight);
  const p2024 = resolveTimelinePeriodAtContentY(layout.sections, y2024);
  assert.equal(p2024?.fullLabel, 'يناير 2024');

  // Every consecutive pair of visible markers maintains clean visual spacing (no 2012/1986 jam)
  for (let i = 1; i < markers.length; i++) {
    const gapPx = (markers[i].ratio - markers[i - 1].ratio) * 520;
    assert.ok(gapPx >= 20, `Expected non-overlapping gap between ${markers[i - 1].year} and ${markers[i].year}, got ${gapPx}`);
  }

  // Unified photo + video stepping works seamlessly across mixed types
  assert.equal(resolveAlbumUnifiedStep(items, 'p26-12', 'next')?.id, 'p26-01');
  assert.equal(resolveAlbumUnifiedStep(items, 'p26-01', 'next')?.id, 'p25-12');
  assert.equal(resolveAlbumUnifiedStep(items, 'p25-12', 'prev')?.id, 'p26-01');
  assert.equal(resolveAlbumUnifiedStep(items, 'p26-01', 'prev')?.id, 'p26-12');

  // galleryNavMode routes plain ArrowRight/ArrowLeft to prev/next item while keeping normal player behavior unchanged
  assert.equal(
    resolvePlayerKeyboardAction({ key: 'ArrowRight', hasPrev: true, galleryNavMode: true }),
    'prev-episode'
  );
  assert.equal(
    resolvePlayerKeyboardAction({ key: 'ArrowLeft', hasNext: true, galleryNavMode: true }),
    'next-episode'
  );
  assert.equal(
    resolvePlayerKeyboardAction({ key: 'ArrowRight', hasPrev: true, galleryNavMode: false }),
    'seek-forward'
  );
});






