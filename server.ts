import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import { spawn, execFileSync } from 'child_process';
import zlib from 'zlib';
import dotenv from 'dotenv';
import type {
  AudioTrackItem,
  BookItem,
  MediaItem,
  NoteItem,
  TvEpisode,
  WatchedCategory,
} from './src/types/nexus.ts';
import {
  buildNotionPagesFromVirtualFiles,
  buildVideoEditFfmpegArgs,
  buildVideoSnapshotFilename,
  exportMangaChapterToMarkdown,
  exportNoteToMarkdown,
  mergeNotesForSync,
  normalizeFsPath,
  normalizeMangaProject,
  normalizeNoteItem,
  parseSeasonEpisode,
  reconcileAudioTracksWithDisk,
  reconcileBooksWithDisk,
  reconcileMediaItemsWithDisk,
  reconcileTvEpisodesWithDisk,
  toComparableFsPath,
} from './src/utils/nexusLogic.ts';

dotenv.config();

const WIN_HIDDEN_SPAWN = process.platform === 'win32' ? { windowsHide: true } : {};

const MIME_MAP: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.m4v': 'video/mp4',
  '.ogv': 'video/ogg',
  '.wmv': 'video/x-ms-wmv',
  '.flv': 'video/x-flv',
  '.ts': 'video/mp2t',
  '.mts': 'video/mp2t',
  '.m2ts': 'video/mp2t',
  '.3gp': 'video/3gpp',
  '.3g2': 'video/3gpp2',
  '.mpg': 'video/mpeg',
  '.mpeg': 'video/mpeg',
  '.vob': 'video/dvd',
  '.rmvb': 'application/vnd.rn-realmedia-vbr',
  '.rm': 'application/vnd.rn-realmedia',
  '.divx': 'video/divx',
  '.f4v': 'video/x-f4v',
  '.asf': 'video/x-ms-asf',
  '.mxf': 'application/mxf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jpe': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.png': 'image/png',
  '.apng': 'image/apng',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/opus',
  '.wma': 'audio/x-ms-wma',
  '.aiff': 'audio/aiff',
  '.aif': 'audio/aiff',
  '.mka': 'audio/x-matroska',
};

const IMAGE_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.jpe',
  '.jfif',
  '.png',
  '.apng',
  '.webp',
  '.gif',
  '.avif',
  '.svg',
  '.bmp',
  '.ico',
  '.tif',
  '.tiff',
  '.heic',
  '.heif',
  '.dng',
  '.raw',
  '.cr2',
  '.nef',
]);

const VIDEO_EXTS = new Set([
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
]);

const TRANSCODE_VIDEO_EXTS = new Set([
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

const BOOK_EXTS = new Set(['.pdf', '.txt', '.md']);

const AUDIO_EXTS = new Set([
  '.mp3',
  '.wav',
  '.flac',
  '.m4a',
  '.aac',
  '.ogg',
  '.oga',
  '.opus',
  '.wma',
  '.aiff',
  '.aif',
  '.mka',
]);

const WINDOWS_FALLBACK_PATHS: Record<string, string[]> = {
  vlc: [
    'C:\\Program Files\\VideoLAN\\VLC\\vlc.exe',
    'C:\\Program Files (x86)\\VideoLAN\\VLC\\vlc.exe',
  ],
  stremio: [
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'LNV', 'Stremio-4', 'stremio.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'LNV', 'Stremio', 'Stremio.exe'),
    'C:\\Program Files\\LNV\\Stremio-4\\stremio.exe',
  ],
};

// إعداد مسار حفظ قاعدة البيانات خارج ملفات المشروع دائماً (في المسار الذي يحدده المستخدم على الكمبيوتر)
const PROJECT_ROOT_DIR = path.resolve(process.cwd());
const USER_HOME_DIR = os.homedir();
const USER_CONFIG_FILE = path.join(USER_HOME_DIR, '.nexus_life_os_config.json');
const GLOBAL_BACKUP_DIR = path.join(USER_HOME_DIR, 'Life_OS_Backup');
const GLOBAL_CONFIG_FILE = path.join(GLOBAL_BACKUP_DIR, 'watched_folders.json');
const LEGACY_PROJECT_VAULT_DIR = path.join(PROJECT_ROOT_DIR, 'Life_OS');

function ensureDir(dirPath: string) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function isInsideProjectDir(targetPath: string): boolean {
  if (!targetPath || typeof targetPath !== 'string') return true;
  try {
    const resolvedTarget = path.resolve(targetPath);
    const rel = path.relative(PROJECT_ROOT_DIR, resolvedTarget);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  } catch {
    return false;
  }
}

function getDefaultComputerVaultDir(): string {
  if (process.platform === 'win32' && fs.existsSync('C:\\Users\\a88yn\\Documents(1)')) {
    return 'C:/Users/a88yn/Documents(1)/Life_OS';
  }
  const docsDir = path.join(USER_HOME_DIR, 'Documents');
  if (fs.existsSync(docsDir)) {
    return path.join(docsDir, 'Life_OS').replace(/\\/g, '/');
  }
  return path.join(USER_HOME_DIR, 'Life_OS_Data').replace(/\\/g, '/');
}

interface WatchedConfig {
  vault_dir: string;
  media_folders: string[];
  books_folders: string[];
  tv_folders: string[];
  music_folders: string[];
  notes_sync_folder?: string;
  start_fullscreen?: boolean;
  frameless?: boolean;
  desktop_shell_mode?: boolean;
  desktop_transparent?: boolean;
  desktop_stay_above_taskbar?: boolean;
  desktop_hide_from_taskbar?: boolean;
  desktop_sync_wallpaper?: boolean;
  desktop_widget_opacity?: number;
  launch_on_startup?: boolean;
}

function loadWatchedConfig(): WatchedConfig {
  const defaultVault = getDefaultComputerVaultDir();
  for (const cfgPath of [USER_CONFIG_FILE, GLOBAL_CONFIG_FILE]) {
    if (fs.existsSync(cfgPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
        if (parsed && typeof parsed === 'object') {
          let vDir = String(parsed.vault_dir || '').trim().replace(/\\/g, '/');
          if (!vDir || isInsideProjectDir(vDir)) {
            vDir = defaultVault;
          }
          const rawNotesSync = String(parsed.notes_sync_folder || '').trim();
          const rawOpacity = Number(parsed.desktop_widget_opacity);
          const safeOpacity = Number.isFinite(rawOpacity)
            ? Math.max(0.14, Math.min(0.78, Number(rawOpacity.toFixed(2))))
            : 0.34;
          const shellEnabled =
            typeof parsed.desktop_shell_mode === 'boolean' ? parsed.desktop_shell_mode : true;
          return {
            vault_dir: vDir,
            media_folders: Array.isArray(parsed.media_folders)
              ? Array.from(new Set(parsed.media_folders.map((p: any) => normalizeFsPath(String(p || ''))).filter(Boolean)))
              : [],
            books_folders: Array.isArray(parsed.books_folders)
              ? Array.from(new Set(parsed.books_folders.map((p: any) => normalizeFsPath(String(p || ''))).filter(Boolean)))
              : [],
            tv_folders: Array.isArray(parsed.tv_folders)
              ? Array.from(new Set(parsed.tv_folders.map((p: any) => normalizeFsPath(String(p || ''))).filter(Boolean)))
              : [],
            music_folders: Array.isArray(parsed.music_folders)
              ? Array.from(new Set(parsed.music_folders.map((p: any) => normalizeFsPath(String(p || ''))).filter(Boolean)))
              : [],
            notes_sync_folder: rawNotesSync ? normalizeFsPath(rawNotesSync) : undefined,
            start_fullscreen: parsed.start_fullscreen ?? false,
            frameless: typeof parsed.frameless === 'boolean' ? parsed.frameless : shellEnabled,
            desktop_shell_mode: shellEnabled,
            desktop_transparent:
              typeof parsed.desktop_transparent === 'boolean' ? parsed.desktop_transparent : true,
            desktop_stay_above_taskbar:
              typeof parsed.desktop_stay_above_taskbar === 'boolean'
                ? parsed.desktop_stay_above_taskbar
                : true,
            desktop_hide_from_taskbar:
              typeof parsed.desktop_hide_from_taskbar === 'boolean'
                ? parsed.desktop_hide_from_taskbar
                : true,
            desktop_sync_wallpaper:
              typeof parsed.desktop_sync_wallpaper === 'boolean'
                ? parsed.desktop_sync_wallpaper
                : true,
            desktop_widget_opacity: safeOpacity,
            launch_on_startup:
              typeof parsed.launch_on_startup === 'boolean' ? parsed.launch_on_startup : false,
          };
        }
      } catch {
        // ignore parse error
      }
    }
  }
  return {
    vault_dir: defaultVault,
    media_folders: [],
    books_folders: [],
    tv_folders: [],
    music_folders: [],
    notes_sync_folder: undefined,
    start_fullscreen: false,
    frameless: true,
    desktop_shell_mode: true,
    desktop_transparent: true,
    desktop_stay_above_taskbar: true,
    desktop_hide_from_taskbar: true,
    desktop_sync_wallpaper: true,
    desktop_widget_opacity: 0.34,
    launch_on_startup: false,
  };
}

function getActiveComputerVaultDir(): string {
  const cfg = loadWatchedConfig();
  let target = cfg.vault_dir || getDefaultComputerVaultDir();
  if (isInsideProjectDir(target)) {
    target = getDefaultComputerVaultDir();
  }
  try {
    ensureDir(target);
  } catch {
    target = getDefaultComputerVaultDir();
    ensureDir(target);
  }

  // إزالة أي مجلد قديم داخل المشروع إن وجد بعد ترحيل بياناته
  if (fs.existsSync(LEGACY_PROJECT_VAULT_DIR) && path.resolve(LEGACY_PROJECT_VAULT_DIR) !== path.resolve(target)) {
    try {
      for (const fname of ['database.json', 'nexus_data.json', 'watched_folders.json']) {
        const srcF = path.join(LEGACY_PROJECT_VAULT_DIR, fname);
        const dstF = path.join(target, fname);
        if (fs.existsSync(srcF) && !fs.existsSync(dstF)) {
          fs.copyFileSync(srcF, dstF);
        }
      }
      fs.rmSync(LEGACY_PROJECT_VAULT_DIR, { recursive: true, force: true });
    } catch {
      // ignore cleanup error
    }
  }

  return target.replace(/\\/g, '/');
}

function saveWatchedConfig(cfg: WatchedConfig): void {
  let cleanVault = String(cfg.vault_dir || getDefaultComputerVaultDir()).trim().replace(/\\/g, '/');
  if (isInsideProjectDir(cleanVault)) {
    cleanVault = getDefaultComputerVaultDir();
  }
  cfg.vault_dir = cleanVault;
  try {
    ensureDir(cleanVault);
    ensureDir(GLOBAL_BACKUP_DIR);
    const jsonStr = JSON.stringify(cfg, null, 2);
    fs.writeFileSync(USER_CONFIG_FILE, jsonStr, 'utf-8');
    fs.writeFileSync(GLOBAL_CONFIG_FILE, jsonStr, 'utf-8');
    fs.writeFileSync(path.join(cleanVault, 'watched_folders.json'), jsonStr, 'utf-8');
  } catch (err) {
    console.warn('Error saving watched config:', err);
  }
}

function getActiveVaultDirs(db: any): string[] {
  const activeVault = getActiveComputerVaultDir();
  const dirs = new Set<string>([activeVault]);
  const vc = db?.vaultConfig || {};

  if (db?.vaultPath && typeof db.vaultPath === 'string' && path.isAbsolute(db.vaultPath) && !isInsideProjectDir(db.vaultPath)) {
    dirs.add(db.vaultPath.replace(/\\/g, '/'));
  }

  if (vc.rootPathLabel && typeof vc.rootPathLabel === 'string' && !vc.rootPathLabel.startsWith('Local:')) {
    if (path.isAbsolute(vc.rootPathLabel) && !isInsideProjectDir(vc.rootPathLabel)) {
      dirs.add(vc.rootPathLabel.replace(/\\/g, '/'));
    }
  }

  return Array.from(dirs);
}

const lastWrittenSectionHashes = new Map<string, string>();
let lastLoadedDbCache: { vaultDir: string; db: any; updatedAt: number } | null = null;
let bgReconcileScheduled = false;

function hasSectionChanged(key: string, serialized: string): boolean {
  if (lastWrittenSectionHashes.get(key) === serialized) return false;
  lastWrittenSectionHashes.set(key, serialized);
  return true;
}

/**
 * Write human-readable text files (.md and .txt) + structured JSON backups
 * for Notes, Weekly Tasks, Yearly Goals, and Folder Settings into targetDir.
 */
function writeVaultHumanReadableFiles(
  targetDir: string,
  db: any,
  options?: { dbOnly?: boolean }
) {
  try {
    if (isInsideProjectDir(targetDir)) {
      return;
    }
    ensureDir(targetDir);

    const enrichedDb = {
      ...db,
      vaultPath: targetDir.replace(/\\/g, '/'),
      vaultLabel: path.basename(targetDir.replace(/\\/g, '/')) || db?.vaultLabel || 'Life_OS',
    };
    const isLargeDb =
      (Array.isArray(enrichedDb.mediaItems) ? enrichedDb.mediaItems.length : 0) > 200 ||
      (Array.isArray(enrichedDb.audioTracks) ? enrichedDb.audioTracks.length : 0) > 200;
    const serialized = isLargeDb
      ? JSON.stringify(enrichedDb)
      : JSON.stringify(enrichedDb, null, 2);

    lastLoadedDbCache = {
      vaultDir: targetDir,
      db: enrichedDb,
      updatedAt: Date.now(),
    };

    const writeFileAtomically = (filePath: string, content: string) => {
      const tmpPath = `${filePath}.tmp`;
      fs.writeFileSync(tmpPath, content, 'utf-8');
      fs.renameSync(tmpPath, filePath);
    };

    // 1. Write master database.json & nexus_data.json & Folder_Settings.json atomically
    writeFileAtomically(path.join(targetDir, 'database.json'), serialized);
    writeFileAtomically(path.join(targetDir, 'nexus_data.json'), serialized);
    if (options?.dbOnly) {
      return;
    }
    if (enrichedDb.vaultConfig) {
      const cfgStr = JSON.stringify(enrichedDb.vaultConfig, null, 2);
      if (hasSectionChanged(`${targetDir}::cfg`, cfgStr)) {
        writeFileAtomically(path.join(targetDir, 'Folder_Settings.json'), cfgStr);
      }
    }

    // 2. Write Notes/*.md and Notes/*.txt + Notes_Backup.json (only when notes changed)
    const notesArray = Array.isArray(enrichedDb.notes) ? enrichedDb.notes : [];
    const notesJsonStr = JSON.stringify(notesArray, null, 2);
    if (hasSectionChanged(`${targetDir}::notes`, notesJsonStr)) {
      writeFileAtomically(path.join(targetDir, 'Notes_Backup.json'), notesJsonStr);

      const notesDir = path.join(targetDir, 'Notes');
      ensureDir(notesDir);

      // Keep track of written filenames so deleted notes are cleaned up from Notes/
      const expectedFiles = new Set<string>();
      const usedBaseNames = new Set<string>();

    for (let noteIdx = 0; noteIdx < notesArray.length; noteIdx++) {
      const note = normalizeNoteItem(notesArray[noteIdx] || {}, noteIdx);
      const rawTitle = String(note.title || note.id || 'note')
        .trim()
        .replace(/[\\/:*?"<>|]/g, '_') || 'ملاحظة';
      const shortId = String(note.id || noteIdx)
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(-6) || String(noteIdx);
      let safeTitle = rawTitle.slice(0, 90);
      if (usedBaseNames.has(safeTitle.toLowerCase())) {
        safeTitle = `${safeTitle} (${shortId})`;
      }
      usedBaseNames.add(safeTitle.toLowerCase());

      const markdownBody = exportNoteToMarkdown(note);
      const linksFooter =
        Array.isArray(note.linkedIds) && note.linkedIds.length > 0
          ? `\n\n---\nالروابط: ${note.linkedIds.map((t: string) => `[[${t}]]`).join(' ')}`
          : '';

      const fullNoteText =
        `<!-- NEXUS_NOTE_META: ${JSON.stringify(note)} -->\n` +
        `${markdownBody}${linksFooter}\n`;

      const mdFilename = `${safeTitle}.md`;
      const txtFilename = `${safeTitle}.txt`;
      expectedFiles.add(mdFilename);
      expectedFiles.add(txtFilename);

      fs.writeFileSync(path.join(notesDir, mdFilename), fullNoteText, 'utf-8');
      fs.writeFileSync(
        path.join(notesDir, txtFilename),
        `${markdownBody}${linksFooter}\n`,
        'utf-8'
      );
    }

      // Remove stale note files that were deleted by the user
      try {
        const existingNoteFiles = fs.readdirSync(notesDir);
        for (const f of existingNoteFiles) {
          if ((f.endsWith('.md') || f.endsWith('.txt')) && !expectedFiles.has(f)) {
            fs.unlinkSync(path.join(notesDir, f));
          }
        }
      } catch {
        // ignore cleanup error
      }
    }

    // 3. Write Weekly_Tasks.md & Weekly_Tasks.txt & Tasks_Backup.json (only when tasks changed)
    const tasksArray = Array.isArray(db.tasks) ? db.tasks : [];
    const tasksJsonStr = JSON.stringify(tasksArray, null, 2);
    if (hasSectionChanged(`${targetDir}::tasks`, tasksJsonStr)) {
      fs.writeFileSync(path.join(targetDir, 'Tasks_Backup.json'), tasksJsonStr, 'utf-8');

      const tasksBody = tasksArray
        .map(
          (t: any) =>
            `- [${t.completed || t.status === 'Done' || t.status === 'done' ? 'x' : ' '}] **${t.title}** (${t.day || t.dayOfWeek || 'الأسبوع'} | ${t.priority || 'normal'} | ID:${t.id})`
        )
        .join('\n');
      const tasksMd = `<!-- NEXUS_TASKS_META: ${JSON.stringify(tasksArray)} -->\n# المهام الأسبوعية\n\n${tasksBody}\n`;
      fs.writeFileSync(path.join(targetDir, 'Weekly_Tasks.md'), tasksMd, 'utf-8');
      fs.writeFileSync(path.join(targetDir, 'Weekly_Tasks.txt'), `# المهام الأسبوعية\n\n${tasksBody}\n`, 'utf-8');
    }

    // 4. Write Yearly_Goals.md & Yearly_Goals.txt & Goals_Backup.json (only when goals changed)
    const goalsArray = Array.isArray(db.annualGoals)
      ? db.annualGoals
      : Array.isArray(db.yearlyGoals)
      ? db.yearlyGoals
      : [];
    const goalsJsonStr = JSON.stringify(goalsArray, null, 2);
    if (hasSectionChanged(`${targetDir}::goals`, goalsJsonStr)) {
      fs.writeFileSync(path.join(targetDir, 'Goals_Backup.json'), goalsJsonStr, 'utf-8');

      const goalsBody = goalsArray
        .map(
          (g: any) =>
            `## ${g.title} (${g.category || 'هدف سنوي'} - ${g.targetYear || ''})\n` +
            `- نسبة الإنجاز: ${g.progress ?? 0}%\n` +
            `- الدافع والخطوات: ${g.whyItMatters || ''}\n` +
            (Array.isArray(g.milestones) && g.milestones.length > 0
              ? g.milestones.map((m: any) => `  - [${m.done ? 'x' : ' '}] ${m.text}`).join('\n') + '\n'
              : '')
        )
        .join('\n');
      const goalsMd = `<!-- NEXUS_GOALS_META: ${JSON.stringify(goalsArray)} -->\n# الأهداف السنوية والطموحات\n\n${goalsBody}\n`;
      fs.writeFileSync(path.join(targetDir, 'Yearly_Goals.md'), goalsMd, 'utf-8');
      fs.writeFileSync(path.join(targetDir, 'Yearly_Goals.txt'), `# الأهداف السنوية والطموحات\n\n${goalsBody}\n`, 'utf-8');
    }

    // 5. Write Manga_Backup.json & readable Manga/<Project>/Chapter_<N>.md scripts (only when changed)
    const mangaArray = Array.isArray(enrichedDb.mangaProjects) ? enrichedDb.mangaProjects : [];
    const mangaJsonStr = JSON.stringify(mangaArray, null, 2);
    if (hasSectionChanged(`${targetDir}::manga`, mangaJsonStr)) {
      fs.writeFileSync(path.join(targetDir, 'Manga_Backup.json'), mangaJsonStr, 'utf-8');
      if (mangaArray.length > 0) {
        const mangaRoot = path.join(targetDir, 'Manga');
        ensureDir(mangaRoot);
        const resolvedMangaRoot = path.resolve(mangaRoot);
        mangaArray.forEach((rawProj: any, pIdx: number) => {
          const proj = normalizeMangaProject(rawProj || {}, pIdx);
          const safeProjDirName =
            String(proj.title || proj.id || `manga_${pIdx + 1}`)
              .trim()
              .replace(/[\\/:*?"<>|]/g, '_')
              .slice(0, 60) || `manga_${pIdx + 1}`;
          const projDir = path.resolve(mangaRoot, safeProjDirName);
          if (!projDir.startsWith(resolvedMangaRoot + path.sep)) return;
          ensureDir(projDir);
          for (const ch of proj.chapters) {
            const safeChTitle = String(ch.title || `Chapter_${ch.number}`)
              .trim()
              .replace(/[\\/:*?"<>|]/g, '_')
              .slice(0, 60);
            const chFile = path.resolve(projDir, `Chapter_${ch.number}_${safeChTitle}.md`);
            if (!chFile.startsWith(projDir + path.sep)) continue;
            fs.writeFileSync(chFile, exportMangaChapterToMarkdown(proj, ch), 'utf-8');
          }
        });
      }
    }
  } catch (err) {
    console.warn('Warning writing human-readable vault files:', err);
  }
}

/**
 * Reconstruct or heal notes, tasks, and annualGoals from text/backup files in targetDir
 * in case database.json had empty arrays or the user edited/dropped .md/.txt files directly.
 */
function recoverNotesTasksGoalsFromTextFiles(targetDir: string, db: any): any {
  const existingGoals = Array.isArray(db?.annualGoals)
    ? [...db.annualGoals]
    : Array.isArray(db?.yearlyGoals)
    ? [...db.yearlyGoals]
    : [];
  const result = {
    ...db,
    notes: Array.isArray(db?.notes) ? [...db.notes] : [],
    tasks: Array.isArray(db?.tasks) ? [...db.tasks] : [],
    annualGoals: existingGoals,
    yearlyGoals: [...existingGoals],
  };

  if (!fs.existsSync(targetDir)) return result;

  // 1. Recover Notes from Notes_Backup.json or Notes/*.md
  try {
    if (result.notes.length === 0) {
      const notesBackupPath = path.join(targetDir, 'Notes_Backup.json');
      if (fs.existsSync(notesBackupPath)) {
        const parsedNotes = JSON.parse(fs.readFileSync(notesBackupPath, 'utf-8'));
        if (Array.isArray(parsedNotes) && parsedNotes.length > 0) {
          result.notes = parsedNotes;
        }
      }
    }

    const notesDir = path.join(targetDir, 'Notes');
    if (fs.existsSync(notesDir)) {
      const files = fs.readdirSync(notesDir).filter((f) => f.endsWith('.md'));
      const existingIds = new Set(result.notes.map((n: any) => n.id));
      const existingTitles = new Set(result.notes.map((n: any) => n.title));

      for (const file of files) {
        const fullPath = path.join(notesDir, file);
        const raw = fs.readFileSync(fullPath, 'utf-8');
        const metaMatch = raw.match(/<!--\s*NEXUS_NOTE_META:\s*(\{[\s\S]*?\})\s*-->/);
        if (metaMatch) {
          try {
            const meta = JSON.parse(metaMatch[1]);
            if (meta && meta.id) {
              if (!existingIds.has(meta.id)) {
                const normalizedRecovered = normalizeNoteItem(meta, result.notes.length);
                result.notes.push(normalizedRecovered);
                existingIds.add(normalizedRecovered.id);
                if (normalizedRecovered.title) existingTitles.add(normalizedRecovered.title);
              }
              continue;
            }
          } catch {
            // fallback to plain markdown parsing below
          }
        }

        // Plain markdown parsing if no meta comment or custom .md file added by user
        const titleFromFile = path.basename(file, '.md');
        if (/^note-\d+/i.test(titleFromFile)) {
          continue;
        }
        if (!existingTitles.has(titleFromFile)) {
          const cleanBody = raw
            .replace(/<!--[\s\S]*?-->/g, '')
            .replace(/^#\s+.*$/m, '')
            .replace(/^التصنيف:.*$/m, '')
            .trim();
          const paragraphs = cleanBody
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter(Boolean);

          const blocks = [
            { id: `b-rec-${Date.now()}-0`, type: 'h1', content: titleFromFile },
            ...paragraphs.map((p, i) => {
              if (p.startsWith('## ')) {
                return { id: `b-rec-${Date.now()}-${i + 1}`, type: 'h2', content: p.replace(/^##\s+/, '') };
              }
              if (p.startsWith('- [x] ') || p.startsWith('- [ ] ')) {
                return {
                  id: `b-rec-${Date.now()}-${i + 1}`,
                  type: 'todo',
                  checked: p.startsWith('- [x] '),
                  content: p.replace(/^- \[[x ]\]\s+/i, ''),
                };
              }
              return { id: `b-rec-${Date.now()}-${i + 1}`, type: 'p', content: p };
            }),
          ];

          result.notes.push(
            normalizeNoteItem(
              {
                id: `note-disk-${Buffer.from(file).toString('base64').slice(0, 12)}`,
                title: titleFromFile,
                category: '',
                tags: [],
                linkedIds: [],
                blocks,
                pinned: false,
                updatedAt: new Date().toISOString().slice(0, 10),
              },
              result.notes.length
            )
          );
          existingTitles.add(titleFromFile);
        }
      }
    }
  } catch (err) {
    console.warn('Error recovering notes from disk:', err);
  }

  // 2. Recover Weekly Tasks from Tasks_Backup.json or Weekly_Tasks.md
  try {
    if (result.tasks.length === 0) {
      const tasksBackupPath = path.join(targetDir, 'Tasks_Backup.json');
      if (fs.existsSync(tasksBackupPath)) {
        const parsedTasks = JSON.parse(fs.readFileSync(tasksBackupPath, 'utf-8'));
        if (Array.isArray(parsedTasks) && parsedTasks.length > 0) {
          result.tasks = parsedTasks;
        }
      }
    }

    if (result.tasks.length === 0) {
      const tasksMdPath = path.join(targetDir, 'Weekly_Tasks.md');
      if (fs.existsSync(tasksMdPath)) {
        const raw = fs.readFileSync(tasksMdPath, 'utf-8');
        const metaMatch = raw.match(/<!--\s*NEXUS_TASKS_META:\s*(\[[\s\S]*?\])\s*-->/);
        if (metaMatch) {
          const parsed = JSON.parse(metaMatch[1]);
          if (Array.isArray(parsed) && parsed.length > 0) {
            result.tasks = parsed;
          }
        } else {
          const lines = raw.split('\n').filter((l) => l.trim().startsWith('- ['));
          result.tasks = lines.map((line, idx) => {
            const done = line.includes('- [x]') || line.includes('- [X]');
            const titleMatch = line.match(/\*\*(.+?)\*\*/);
            const parenMatch = line.match(/\(([^)]+)\)\s*$/);
            const parts = parenMatch ? parenMatch[1].split('|').map((s) => s.trim()) : [];
            return {
              id: `tsk-disk-${idx}-${Date.now()}`,
              title: titleMatch ? titleMatch[1] : line.replace(/^- \[[x ]\]\s*/i, '').trim(),
              category: 'أسبوعي',
              dayOfWeek: parts[0] || 'الأسبوع',
              status: done ? 'Done' : 'In Progress',
              priority: (parts[1] as any) || 'High',
              dueDate: new Date().toISOString().slice(0, 10),
            };
          });
        }
      }
    }
  } catch (err) {
    console.warn('Error recovering tasks from disk:', err);
  }

  // 3. Recover Annual Goals from Goals_Backup.json or Yearly_Goals.md
  try {
    if (result.annualGoals.length === 0) {
      const goalsBackupPath = path.join(targetDir, 'Goals_Backup.json');
      if (fs.existsSync(goalsBackupPath)) {
        const parsedGoals = JSON.parse(fs.readFileSync(goalsBackupPath, 'utf-8'));
        if (Array.isArray(parsedGoals) && parsedGoals.length > 0) {
          result.annualGoals = parsedGoals;
          result.yearlyGoals = parsedGoals;
        }
      }
    }

    if (result.annualGoals.length === 0) {
      const goalsMdPath = path.join(targetDir, 'Yearly_Goals.md');
      if (fs.existsSync(goalsMdPath)) {
        const raw = fs.readFileSync(goalsMdPath, 'utf-8');
        const metaMatch = raw.match(/<!--\s*NEXUS_GOALS_META:\s*(\[[\s\S]*?\])\s*-->/);
        if (metaMatch) {
          const parsed = JSON.parse(metaMatch[1]);
          if (Array.isArray(parsed) && parsed.length > 0) {
            result.annualGoals = parsed;
            result.yearlyGoals = parsed;
          }
        } else {
          const sections = raw.split(/^##\s+/m).slice(1);
          const parsedSections = sections.map((sec, idx) => {
            const lines = sec.split('\n');
            const header = lines[0] || '';
            const hMatch = header.match(/^(.+?)\s*\((.+?)\s*-\s*(\d{4})\)/);
            const title = hMatch ? hMatch[1].trim() : header.trim();
            const category = (hMatch ? hMatch[2].trim() : 'هدف سنوي') as any;
            const targetYear = hMatch ? hMatch[3].trim() : String(new Date().getFullYear());
            const progMatch = sec.match(/(\d+)\s*%/);
            const progress = progMatch ? parseInt(progMatch[1], 10) : 10;
            const whyMatch = sec.match(/-\s*(?:الدافع|الدافع والخطوات):\s*(.+)$/m);
            return {
              id: `goal-disk-${idx}-${Date.now()}`,
              title,
              category,
              targetYear,
              progress,
              whyItMatters: whyMatch ? whyMatch[1].trim() : '',
              milestones: [],
              completed: progress === 100,
            };
          });
          result.annualGoals = parsedSections;
          result.yearlyGoals = parsedSections;
        }
      }
    }
  } catch (err) {
    console.warn('Error recovering goals from disk:', err);
  }

  // 4. Recover Manga Projects from Manga_Backup.json
  try {
    if (!Array.isArray(result.mangaProjects) || result.mangaProjects.length === 0) {
      const mangaBackupPath = path.join(targetDir, 'Manga_Backup.json');
      if (fs.existsSync(mangaBackupPath)) {
        const parsedManga = JSON.parse(fs.readFileSync(mangaBackupPath, 'utf-8'));
        if (Array.isArray(parsedManga) && parsedManga.length > 0) {
          result.mangaProjects = parsedManga;
        }
      }
    }
  } catch (err) {
    console.warn('Error recovering manga projects from disk:', err);
  }

  return result;
}

function scanDirectoryRecursive(dirPath: string, maxFiles = 3000): string[] {
  const results: string[] = [];
  if (!dirPath || !fs.existsSync(dirPath)) return results;

  function walk(current: string) {
    if (results.length >= maxFiles) return;
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
          walk(fullPath);
        }
      } else if (entry.isFile()) {
        results.push(fullPath);
      }
    }
  }

  walk(dirPath);
  return results;
}

function stableFileId(prefix: string, normPath: string): string {
  const digest = crypto.createHash('md5').update(normPath).digest('hex').slice(0, 12);
  return `${prefix}-${digest}`;
}

function fileExistsOnDiskServer(rawPath?: string): boolean {
  if (!rawPath || typeof rawPath !== 'string') return false;
  try {
    return fs.existsSync(rawPath) && fs.statSync(rawPath).isFile();
  } catch {
    return false;
  }
}

function readImageDimensionsFastServer(
  filePath: string
): { width: number; height: number } | null {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(65536);
    const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    if (bytesRead < 24) return null;

    // PNG: 89 50 4E 47 0D 0A 1A 0A, width/height at offsets 16..23
    if (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      bytesRead >= 24
    ) {
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      return w > 0 && h > 0 ? { width: w, height: h } : null;
    }

    // GIF: GIF87a / GIF89a
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && bytesRead >= 10) {
      const w = buf.readUInt16LE(6);
      const h = buf.readUInt16LE(8);
      return w > 0 && h > 0 ? { width: w, height: h } : null;
    }

    // BMP: 'BM'
    if (buf[0] === 0x42 && buf[1] === 0x4d && bytesRead >= 26) {
      const w = Math.abs(buf.readInt32LE(18));
      const h = Math.abs(buf.readInt32LE(22));
      return w > 0 && h > 0 ? { width: w, height: h } : null;
    }

    // WebP: RIFF....WEBP
    if (
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP' &&
      bytesRead >= 30
    ) {
      const chunk = buf.toString('ascii', 12, 16);
      if (chunk === 'VP8X' && bytesRead >= 30) {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return w > 0 && h > 0 ? { width: w, height: h } : null;
      }
      if (chunk === 'VP8 ' && bytesRead >= 30) {
        const w = buf.readUInt16LE(26) & 0x3fff;
        const h = buf.readUInt16LE(28) & 0x3fff;
        return w > 0 && h > 0 ? { width: w, height: h } : null;
      }
      if (chunk === 'VP8L' && bytesRead >= 25) {
        const b0 = buf[21];
        const b1 = buf[22];
        const b2 = buf[23];
        const b3 = buf[24];
        const w = 1 + (b0 | ((b1 & 0x3f) << 8));
        const h = 1 + (((b1 & 0xc0) >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10));
        return w > 0 && h > 0 ? { width: w, height: h } : null;
      }
    }

    // JPEG: FF D8
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < bytesRead) {
        if (buf[offset] !== 0xff) {
          offset++;
          continue;
        }
        while (offset < bytesRead && buf[offset] === 0xff) offset++;
        if (offset >= bytesRead) break;
        const marker = buf[offset++];
        if (marker === 0xd9 || marker === 0xda) break;
        if (marker >= 0xd0 && marker <= 0xd8) continue;
        if (offset + 2 > bytesRead) break;
        const segLen = buf.readUInt16BE(offset);
        if (segLen < 2) break;
        if (
          (marker >= 0xc0 && marker <= 0xc3) ||
          (marker >= 0xc5 && marker <= 0xc7) ||
          (marker >= 0xc9 && marker <= 0xcb) ||
          (marker >= 0xcd && marker <= 0xcf)
        ) {
          if (offset + 7 <= bytesRead) {
            const h = buf.readUInt16BE(offset + 3);
            const w = buf.readUInt16BE(offset + 5);
            return w > 0 && h > 0 ? { width: w, height: h } : null;
          }
          break;
        }
        offset += segLen;
      }
    }
  } catch {
    // ignore unreadable header
  }
  return null;
}

function scanMediaDirectoriesServer(dirs: string[]): MediaItem[] {
  const items: MediaItem[] = [];
  const seenComp = new Set<string>();
  for (const dir of dirs) {
    const cleanDir = normalizeFsPath(dir);
    if (!cleanDir || !fs.existsSync(cleanDir)) continue;
    try {
      if (!fs.statSync(cleanDir).isDirectory()) continue;
    } catch {
      continue;
    }
    const rootFolderName = path.basename(cleanDir) || cleanDir;
    const files = scanDirectoryRecursive(cleanDir, 5000);
    for (const rawFilePath of files) {
      const ext = path.extname(rawFilePath).toLowerCase();
      const isImg = IMAGE_EXTS.has(ext);
      const isVid = VIDEO_EXTS.has(ext);
      if (!isImg && !isVid) continue;
      const normPath = normalizeFsPath(rawFilePath);
      const compPath = toComparableFsPath(normPath);
      if (!compPath || seenComp.has(compPath)) continue;
      seenComp.add(compPath);
      try {
        const stat = fs.statSync(rawFilePath);
        const dt = new Date(stat.mtimeMs);
        const isoDate = dt.toISOString().slice(0, 10);
        const year = String(dt.getFullYear());
        const folderName = path.basename(path.dirname(normPath)) || rootFolderName;
        const imgDims = isImg ? readImageDimensionsFastServer(rawFilePath) : null;
        const aspectRatio =
          imgDims && imgDims.height > 0
            ? Number((imgDims.width / imgDims.height).toFixed(4))
            : undefined;
        items.push({
          id: stableFileId('native', normPath),
          title: path.basename(normPath, ext),
          mediaType: isVid ? 'video' : 'image',
          dataUrl: `/api/local-file?path=${encodeURIComponent(normPath)}`,
          originalPath: normPath,
          fileSize: `${(stat.size / (1024 * 1024)).toFixed(2)} MB`,
          dateTaken: isoDate,
          year,
          place: folderName,
          virtualAlbums: [],
          resolution: imgDims
            ? `${imgDims.width}×${imgDims.height}`
            : isVid
            ? 'فيديو أصلي (دائم)'
            : 'صورة أصلية (دائمة)',
          tags: [folderName, year, isVid ? 'فيديو' : 'صورة'],
          notes: `مرتبط مباشرة من القرص (${normPath})`,
          palette: ['#6366F1', '#8B5CF6', '#10B981'],
          folder: folderName,
          favorite: false,
          width: imgDims?.width,
          height: imgDims?.height,
          aspectRatio,
          thumbnailUrl: isVid
            ? `/api/video-frame?path=${encodeURIComponent(normPath)}&time=1&w=420`
            : undefined,
        });
      } catch {
        // skip unreadable file
      }
    }
  }
  return items;
}

function scanBooksDirectoriesServer(dirs: string[]): BookItem[] {
  const colors = [
    'from-amber-600 to-orange-900',
    'from-indigo-600 to-slate-900',
    'from-emerald-600 to-teal-900',
    'from-purple-600 to-indigo-950',
    'from-rose-600 to-zinc-900',
  ];
  const books: BookItem[] = [];
  const seenComp = new Set<string>();
  for (const dir of dirs) {
    const cleanDir = normalizeFsPath(dir);
    if (!cleanDir || !fs.existsSync(cleanDir)) continue;
    try {
      if (!fs.statSync(cleanDir).isDirectory()) continue;
    } catch {
      continue;
    }
    const rootFolderName = path.basename(cleanDir) || cleanDir;
    const files = scanDirectoryRecursive(cleanDir, 1500);
    for (const rawFilePath of files) {
      const ext = path.extname(rawFilePath).toLowerCase();
      if (!BOOK_EXTS.has(ext)) continue;
      const normPath = normalizeFsPath(rawFilePath);
      const compPath = toComparableFsPath(normPath);
      if (!compPath || seenComp.has(compPath)) continue;
      seenComp.add(compPath);
      try {
        const stat = fs.statSync(rawFilePath);
        const fmt: BookItem['format'] = ext === '.txt' ? 'txt' : ext === '.md' ? 'md' : 'pdf';
        books.push({
          id: stableFileId('native-bk', normPath),
          title: path.basename(normPath, ext),
          author: path.basename(path.dirname(normPath)) || rootFolderName,
          format: fmt,
          progress: 0,
          totalPages: 1,
          currentPage: 1,
          status: 'Vault',
          coverColor: colors[books.length % colors.length],
          content: '',
          originalPath: normPath,
          fileSize: `${(stat.size / (1024 * 1024)).toFixed(2)} MB`,
          fileObjectUrl: `/api/local-file?path=${encodeURIComponent(normPath)}`,
          mimeType: fmt === 'pdf' ? 'application/pdf' : 'text/plain',
          aiExtracted: false,
          pageTheme: 'white',
        });
      } catch {
        // skip
      }
    }
  }
  return books;
}

function scanTvDirectoriesServer(dirs: string[]): TvEpisode[] {
  const episodes: TvEpisode[] = [];
  const seenComp = new Set<string>();
  for (const dir of dirs) {
    const cleanDir = normalizeFsPath(dir);
    if (!cleanDir || !fs.existsSync(cleanDir)) continue;
    try {
      if (!fs.statSync(cleanDir).isDirectory()) continue;
    } catch {
      continue;
    }
    const rootFolderName = path.basename(cleanDir) || cleanDir;
    const files = scanDirectoryRecursive(cleanDir, 3000);
    for (const rawFilePath of files) {
      const ext = path.extname(rawFilePath).toLowerCase();
      if (!VIDEO_EXTS.has(ext)) continue;
      const normPath = normalizeFsPath(rawFilePath);
      const compPath = toComparableFsPath(normPath);
      if (!compPath || seenComp.has(compPath)) continue;
      seenComp.add(compPath);
      try {
        const stat = fs.statSync(rawFilePath);
        const fileName = path.basename(normPath);
        const showName = path.basename(path.dirname(normPath)) || rootFolderName;
        const { season, episode } = parseSeasonEpisode(fileName, episodes.length);
        episodes.push({
          id: stableFileId('native-tv', normPath),
          title: path.basename(normPath, ext),
          showName,
          seasonNumber: season,
          episodeNumber: episode,
          fileName,
          originalPath: normPath,
          fileSize: `${(stat.size / (1024 * 1024)).toFixed(1)} MB`,
          objectUrl: `/api/local-file?path=${encodeURIComponent(normPath)}`,
          watched: false,
        });
      } catch {
        // skip
      }
    }
  }
  return episodes;
}

function scanAudioDirectoriesServer(dirs: string[]): AudioTrackItem[] {
  const tracks: AudioTrackItem[] = [];
  const seenComp = new Set<string>();
  for (const dir of dirs) {
    const cleanDir = normalizeFsPath(dir);
    if (!cleanDir || !fs.existsSync(cleanDir)) continue;
    try {
      if (!fs.statSync(cleanDir).isDirectory()) continue;
    } catch {
      continue;
    }
    const rootFolderName = path.basename(cleanDir) || cleanDir;
    const files = scanDirectoryRecursive(cleanDir, 4000);
    for (const rawFilePath of files) {
      const ext = path.extname(rawFilePath).toLowerCase();
      const isAudio = AUDIO_EXTS.has(ext);
      const isVideo = !isAudio && VIDEO_EXTS.has(ext);
      if (!isAudio && !isVideo) continue;
      const normPath = normalizeFsPath(rawFilePath);
      const compPath = toComparableFsPath(normPath);
      if (!compPath || seenComp.has(compPath)) continue;
      seenComp.add(compPath);
      try {
        const stat = fs.statSync(rawFilePath);
        const dt = new Date(stat.mtimeMs);
        const folderName = path.basename(path.dirname(normPath)) || rootFolderName;
        const fileName = path.basename(normPath);
        tracks.push({
          id: stableFileId('native-audio', normPath),
          title: path.basename(normPath, ext),
          artist: folderName,
          album: folderName,
          folder: folderName,
          fileName,
          format: ext.replace(/^\./, '').toUpperCase() || (isVideo ? 'VIDEO' : 'AUDIO'),
          fileSize: `${(stat.size / (1024 * 1024)).toFixed(2)} MB`,
          objectUrl: `/api/local-file?path=${encodeURIComponent(normPath)}`,
          originalPath: normPath,
          coverUrl: isVideo
            ? `/api/video-frame?path=${encodeURIComponent(normPath)}&time=1&w=420`
            : `/api/audio-cover?path=${encodeURIComponent(normPath)}`,
          favorite: false,
          dateAdded: dt.toISOString().slice(0, 10),
          mediaKind: isVideo ? 'video' : 'audio',
        });
      } catch {
        // skip
      }
    }
  }
  return tracks;
}

function reconcileDbWithWatchedFoldersServer(
  rawDb: any,
  watchedCfg: WatchedConfig,
  opts?: {
    categories?: WatchedCategory[];
    removedMediaFolders?: string[];
    removedBooksFolders?: string[];
    removedTvFolders?: string[];
    removedMusicFolders?: string[];
  }
) {
  const db = rawDb && typeof rawDb === 'object' ? { ...rawDb } : {};
  const existingMedia: MediaItem[] = Array.isArray(db.mediaItems) ? db.mediaItems : [];
  const existingBooks: BookItem[] = Array.isArray(db.books) ? db.books : [];
  const existingTv: TvEpisode[] = Array.isArray(db.tvEpisodes) ? db.tvEpisodes : [];
  const existingAudio: AudioTrackItem[] = Array.isArray(db.audioTracks) ? db.audioTracks : [];

  const targetSet =
    Array.isArray(opts?.categories) && opts.categories.length > 0
      ? new Set<WatchedCategory>(opts.categories)
      : null;
  const shouldScan = (cat: WatchedCategory) => !targetSet || targetSet.has(cat);

  const mediaRes = shouldScan('media')
    ? reconcileMediaItemsWithDisk({
        existingItems: existingMedia,
        scannedItems: scanMediaDirectoriesServer(watchedCfg.media_folders),
        watchedFolders: watchedCfg.media_folders,
        removedFolders: opts?.removedMediaFolders || [],
        doesFileExistOnDisk: fileExistsOnDiskServer,
      })
    : {
        items: existingMedia,
        stats: { added: 0, removed: 0, moved: 0, total: existingMedia.length, changed: false },
      };

  const booksRes = shouldScan('books')
    ? reconcileBooksWithDisk({
        existingItems: existingBooks,
        scannedItems: scanBooksDirectoriesServer(watchedCfg.books_folders),
        watchedFolders: watchedCfg.books_folders,
        removedFolders: opts?.removedBooksFolders || [],
        doesFileExistOnDisk: fileExistsOnDiskServer,
      })
    : {
        items: existingBooks,
        stats: { added: 0, removed: 0, moved: 0, total: existingBooks.length, changed: false },
      };

  const tvRes = shouldScan('tv')
    ? reconcileTvEpisodesWithDisk({
        existingItems: existingTv,
        scannedItems: scanTvDirectoriesServer(watchedCfg.tv_folders),
        watchedFolders: watchedCfg.tv_folders,
        removedFolders: opts?.removedTvFolders || [],
        doesFileExistOnDisk: fileExistsOnDiskServer,
      })
    : {
        items: existingTv,
        stats: { added: 0, removed: 0, moved: 0, total: existingTv.length, changed: false },
      };

  const audioRes = shouldScan('music')
    ? reconcileAudioTracksWithDisk({
        existingItems: existingAudio,
        scannedItems: scanAudioDirectoriesServer(watchedCfg.music_folders || []),
        watchedFolders: watchedCfg.music_folders || [],
        removedFolders: opts?.removedMusicFolders || [],
        doesFileExistOnDisk: fileExistsOnDiskServer,
      })
    : {
        items: existingAudio,
        stats: { added: 0, removed: 0, moved: 0, total: existingAudio.length, changed: false },
      };

  const nextDb = {
    ...db,
    mediaItems: mediaRes.items,
    books: booksRes.items,
    tvEpisodes: tvRes.items,
    audioTracks: audioRes.items,
  };

  return {
    database: nextDb,
    stats: {
      media: mediaRes.stats,
      books: booksRes.stats,
      tv: tvRes.stats,
      music: audioRes.stats,
    },
    changed:
      mediaRes.stats.changed ||
      booksRes.stats.changed ||
      tvRes.stats.changed ||
      audioRes.stats.changed,
  };
}

async function pickNativeFolderOnServer(description: string): Promise<string> {
  if (process.platform !== 'win32') return '';
  const safeDesc = description.replace(/'/g, '');
  const psScript = `
    Add-Type -AssemblyName System.Windows.Forms
    $dlg = New-Object System.Windows.Forms.FolderBrowserDialog
    $dlg.Description = '${safeDesc}'
    $dlg.ShowNewFolderButton = $true
    if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
      Write-Output $dlg.SelectedPath
    }
  `;
  return new Promise<string>((resolve) => {
    const child = spawn(
      'powershell',
      ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Sta', '-Command', psScript],
      { ...WIN_HIDDEN_SPAWN, stdio: ['ignore', 'pipe', 'pipe'] }
    );
    let out = '';
    child.stdout.on('data', (d) => {
      out += d.toString();
    });
    child.on('error', () => resolve(''));
    child.on('close', () => resolve(out.trim()));
  });
}

function readDatabaseFromDir(dirPath: string): any | null {
  if (!dirPath || !fs.existsSync(dirPath)) return null;
  for (const filename of ['database.json', 'nexus_data.json']) {
    const candidate = path.join(dirPath, filename);
    if (fs.existsSync(candidate)) {
      try {
        const raw = fs.readFileSync(candidate, 'utf-8');
        if (raw && raw.trim().length > 2) {
          let parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            if (parsed.database && typeof parsed.database === 'object') {
              parsed = parsed.database;
            }
            return {
              ...parsed,
              vaultPath: dirPath.replace(/\\/g, '/'),
              vaultLabel: path.basename(dirPath.replace(/\\/g, '/')) || parsed.vaultLabel || 'Life_OS',
            };
          }
        }
      } catch {
        // continue to next file
      }
    }
  }
  return null;
}

function applyCustomVaultDirectory(
  rawTargetDir: string,
  mode: 'auto' | 'load' | 'save',
  currentDbPayload: any
): {
  success: boolean;
  action?: 'loaded' | 'saved';
  vaultPath: string;
  rootLabel: string;
  message: string;
  database?: any;
} {
  const cleanedInput = String(rawTargetDir || '').trim().replace(/^["']+|["']+$/g, '');
  if (!cleanedInput) {
    const active = getActiveComputerVaultDir();
    return {
      success: false,
      vaultPath: active,
      rootLabel: path.basename(active) || 'Life_OS',
      message: 'يرجى إدخال مسار صحيح على الكمبيوتر',
    };
  }

  const resolvedPath = path.resolve(cleanedInput);
  const normalizedTarget = resolvedPath.replace(/\\/g, '/');

  if (isInsideProjectDir(resolvedPath)) {
    const active = getActiveComputerVaultDir();
    return {
      success: false,
      vaultPath: active,
      rootLabel: path.basename(active) || 'Life_OS',
      message: 'لا يُسمح بحفظ قاعدة البيانات داخل ملفات المشروع. يرجى اختيار مسار خارجي على الكمبيوتر.',
    };
  }

  ensureDir(resolvedPath);
  const cfg = loadWatchedConfig();
  cfg.vault_dir = normalizedTarget;
  saveWatchedConfig(cfg);

  const existingDb = readDatabaseFromDir(resolvedPath);
  const hasExistingData =
    existingDb &&
    ((Array.isArray(existingDb.notes) && existingDb.notes.length > 0) ||
      (Array.isArray(existingDb.tasks) && existingDb.tasks.length > 0) ||
      (Array.isArray(existingDb.mediaItems) && existingDb.mediaItems.length > 0) ||
      (Array.isArray(existingDb.books) && existingDb.books.length > 0) ||
      (Array.isArray(existingDb.tvEpisodes) && existingDb.tvEpisodes.length > 0) ||
      Boolean(existingDb.design));

  const rootLabel = path.basename(normalizedTarget) || 'Life_OS';

  if (mode === 'load' || (mode === 'auto' && hasExistingData)) {
    if (existingDb) {
      let recovered = existingDb;
      try {
        recovered = recoverNotesTasksGoalsFromTextFiles(resolvedPath, existingDb);
      } catch {}
      recovered.vaultPath = normalizedTarget;
      recovered.vaultLabel = rootLabel;
      writeVaultHumanReadableFiles(resolvedPath, recovered);
      return {
        success: true,
        action: 'loaded',
        vaultPath: normalizedTarget,
        rootLabel,
        database: recovered,
        message: `تم ربط المسار وتحميل قاعدة البيانات الموجودة من (${normalizedTarget})`,
      };
    }
    if (mode === 'load') {
      return {
        success: false,
        vaultPath: normalizedTarget,
        rootLabel,
        message: `لا توجد قاعدة بيانات محفوظة مسبقاً في (${normalizedTarget})`,
      };
    }
  }

  const unwrappedInput =
    currentDbPayload?.database && typeof currentDbPayload.database === 'object'
      ? currentDbPayload.database
      : currentDbPayload;

  const dbToSave =
    unwrappedInput && typeof unwrappedInput === 'object'
      ? { ...unwrappedInput, vaultPath: normalizedTarget, vaultLabel: rootLabel }
      : existingDb || { vaultPath: normalizedTarget, vaultLabel: rootLabel, notes: [], tasks: [], annualGoals: [] };

  writeVaultHumanReadableFiles(resolvedPath, dbToSave);

  return {
    success: true,
    action: 'saved',
    vaultPath: normalizedTarget,
    rootLabel,
    database: dbToSave,
    message: `تم اعتماد المسار وحفظ قاعدة البيانات في (${normalizedTarget})`,
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.text({ type: 'text/plain', limit: '50mb' }));

  const handleLoadDb = (_req: express.Request, res: express.Response) => {
    try {
      const activeVaultDir = getActiveComputerVaultDir();
      const watchedCfg = loadWatchedConfig();
      ensureDir(activeVaultDir);
      let parsed: any = readDatabaseFromDir(activeVaultDir);

      if (parsed) {
        const dirs = getActiveVaultDirs(parsed);
        for (const d of dirs) {
          parsed = recoverNotesTasksGoalsFromTextFiles(d, parsed);
        }
        parsed.vaultPath = activeVaultDir;
        parsed.vaultLabel = path.basename(activeVaultDir) || parsed.vaultLabel || 'Life_OS';
        lastLoadedDbCache = {
          vaultDir: activeVaultDir,
          db: parsed,
          updatedAt: Date.now(),
        };

        // Defer heavy watched-folder disk reconciliation off the critical boot path so startup is instant
        if (!bgReconcileScheduled) {
          const hasAnyWatched =
            watchedCfg.media_folders.length > 0 ||
            watchedCfg.books_folders.length > 0 ||
            watchedCfg.tv_folders.length > 0 ||
            (watchedCfg.music_folders?.length || 0) > 0;
          if (hasAnyWatched) {
            bgReconcileScheduled = true;
            setTimeout(() => {
              try {
                const latestDir = getActiveComputerVaultDir();
                const latestDb =
                  (lastLoadedDbCache && lastLoadedDbCache.vaultDir === latestDir
                    ? lastLoadedDbCache.db
                    : readDatabaseFromDir(latestDir)) || null;
                if (!latestDb) return;
                const reconciled = reconcileDbWithWatchedFoldersServer(latestDb, loadWatchedConfig());
                if (reconciled.changed) {
                  reconciled.database.vaultPath = latestDir;
                  reconciled.database.vaultLabel =
                    path.basename(latestDir) || reconciled.database.vaultLabel || 'Life_OS';
                  writeVaultHumanReadableFiles(latestDir, reconciled.database, { dbOnly: true });
                }
              } catch {
                // ignore background sync errors
              }
            }, 6000);
          }
        }

        return res.json({
          ...parsed,
          database: parsed,
          watched: watchedCfg,
          vaultPath: activeVaultDir,
          vaultLabel: parsed.vaultLabel,
        });
      }

      const recovered = recoverNotesTasksGoalsFromTextFiles(activeVaultDir, {});
      const hasWatchedFolders =
        watchedCfg.media_folders.length > 0 ||
        watchedCfg.books_folders.length > 0 ||
        watchedCfg.tv_folders.length > 0 ||
        (watchedCfg.music_folders?.length || 0) > 0;
      if (
        (recovered.notes && recovered.notes.length > 0) ||
        (recovered.tasks && recovered.tasks.length > 0) ||
        (recovered.annualGoals && recovered.annualGoals.length > 0) ||
        (recovered.yearlyGoals && recovered.yearlyGoals.length > 0) ||
        (recovered.mangaProjects && recovered.mangaProjects.length > 0) ||
        hasWatchedFolders
      ) {
        const reconciled = reconcileDbWithWatchedFoldersServer(recovered, watchedCfg);
        const syncedRecovered = reconciled.database;
        syncedRecovered.vaultPath = activeVaultDir;
        syncedRecovered.vaultLabel = path.basename(activeVaultDir) || 'Life_OS';
        if (reconciled.changed) {
          writeVaultHumanReadableFiles(activeVaultDir, syncedRecovered);
        }
        return res.json({
          ...syncedRecovered,
          database: syncedRecovered,
          watched: watchedCfg,
          vaultPath: activeVaultDir,
          vaultLabel: syncedRecovered.vaultLabel,
        });
      }

      return res.json({
        empty: true,
        database: null,
        watched: watchedCfg,
        vaultPath: activeVaultDir,
        vaultLabel: path.basename(activeVaultDir) || 'Life_OS',
      });
    } catch (err) {
      console.error('Error in GET /api/load-db:', err);
      const activeVaultDir = getActiveComputerVaultDir();
      return res.json({
        empty: true,
        database: null,
        watched: loadWatchedConfig(),
        vaultPath: activeVaultDir,
        vaultLabel: path.basename(activeVaultDir) || 'Life_OS',
      });
    }
  };

  // 1. Load Persistent Database from External Computer Path
  app.get('/api/load-db', handleLoadDb);
  app.get('/api/load-state', handleLoadDb);

  const handleSaveDb = (req: express.Request, res: express.Response) => {
    try {
      let bodyObj = req.body;
      if (typeof bodyObj === 'string') {
        bodyObj = JSON.parse(bodyObj);
      }
      if (!bodyObj || typeof bodyObj !== 'object') {
        return res.status(400).json({ success: false, message: 'Invalid DB payload' });
      }

      const dbObj =
        bodyObj.database && typeof bodyObj.database === 'object' ? bodyObj.database : bodyObj;

      const activeVaultDir = getActiveComputerVaultDir();
      dbObj.vaultPath = activeVaultDir;
      dbObj.vaultLabel = path.basename(activeVaultDir) || dbObj.vaultLabel || 'Life_OS';

      const targetDirs = getActiveVaultDirs(dbObj);
      for (const dir of targetDirs) {
        try {
          writeVaultHumanReadableFiles(dir, dbObj);
        } catch (e) {
          console.warn(`Could not write vault files to ${dir}:`, e);
        }
      }

      return res.json({
        success: true,
        savedAt: new Date().toISOString(),
        path: activeVaultDir,
        vaultPath: activeVaultDir,
        mirroredDirs: targetDirs,
      });
    } catch (err: any) {
      console.error('Error in POST /api/save-db:', err);
      return res.status(500).json({ success: false, message: err?.message || 'Save failed' });
    }
  };

  // 2. Save Persistent Database & Human-Readable Text Files to External Computer Path
  app.post('/api/save-db', handleSaveDb);
  app.post('/api/sync-storage', handleSaveDb);

  // 2b. Fast Lightweight Audio Session & Resume Position Patch (~350B payload, zero full-DB lag)
  app.post('/api/audio-progress', (req: express.Request, res: express.Response) => {
    try {
      let bodyObj = req.body;
      if (typeof bodyObj === 'string') {
        bodyObj = JSON.parse(bodyObj);
      }
      if (!bodyObj || typeof bodyObj !== 'object' || !bodyObj.lastAudioSession) {
        return res.status(400).json({ success: false });
      }
      const session = bodyObj.lastAudioSession;
      const activeVaultDir = getActiveComputerVaultDir();
      const baseDb =
        (lastLoadedDbCache && lastLoadedDbCache.vaultDir === activeVaultDir
          ? lastLoadedDbCache.db
          : readDatabaseFromDir(activeVaultDir)) || null;
      if (!baseDb || typeof baseDb !== 'object') {
        return res.json({ success: true, skipped: true });
      }
      const nextDb = { ...baseDb };
      nextDb.lastAudioSession = session;
      if (typeof bodyObj.lastAudioTrackId === 'string' && bodyObj.lastAudioTrackId) {
        nextDb.lastAudioTrackId = bodyObj.lastAudioTrackId;
      } else if (session.kind === 'music' && session.id) {
        nextDb.lastAudioTrackId = session.id;
      }
      const normPath = String(session.originalPath || '').trim().toLowerCase();
      const safeSec = Math.max(0, Math.floor(Number(session.resumeTime) || 0));
      const safeDur =
        Number.isFinite(Number(session.durationSec)) && Number(session.durationSec) > 0
          ? Math.floor(Number(session.durationSec))
          : undefined;
      if (session.kind === 'music' && Array.isArray(nextDb.audioTracks)) {
        nextDb.audioTracks = nextDb.audioTracks.map((tr: any) => {
          if (
            tr &&
            (tr.id === session.id ||
              (normPath && String(tr.originalPath || '').trim().toLowerCase() === normPath))
          ) {
            return { ...tr, resumeTime: safeSec, durationSec: safeDur || tr.durationSec };
          }
          return tr;
        });
      } else if (session.kind === 'video' && Array.isArray(nextDb.playedVideoHistory)) {
        nextDb.playedVideoHistory = nextDb.playedVideoHistory.map((pv: any) => {
          if (
            pv &&
            (pv.id === session.id ||
              (normPath && String(pv.originalPath || '').trim().toLowerCase() === normPath))
          ) {
            return { ...pv, resumeTime: safeSec, durationSec: safeDur || pv.durationSec };
          }
          return pv;
        });
      }
      writeVaultHumanReadableFiles(activeVaultDir, nextDb, { dbOnly: true });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false });
    }
  });

  // Desktop OS Shell Endpoints (Dual-Server Parity with main.py)
  let currentDesktopLayer: 'desktop' | 'foreground' = 'desktop';

  const resolveWindowsWallpaperPathNode = (): string | null => {
    if (process.platform !== 'win32') return null;
    const appdata = process.env.APPDATA || '';
    if (!appdata) return null;
    const transcoded = path.join(appdata, 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper');
    try {
      if (fs.existsSync(transcoded) && fs.statSync(transcoded).isFile() && fs.statSync(transcoded).size > 0) {
        return transcoded;
      }
    } catch {
      // ignore
    }
    return null;
  };

  const buildDesktopShellStatusNode = (message?: string) => {
    const cfg = loadWatchedConfig();
    const isWin = process.platform === 'win32';
    const wpPath = resolveWindowsWallpaperPathNode();
    return {
      config: {
        enabled: cfg.desktop_shell_mode ?? true,
        transparentWidgets: cfg.desktop_transparent ?? true,
        stayAboveTaskbar: cfg.desktop_stay_above_taskbar ?? true,
        hideFromTaskbar: cfg.desktop_hide_from_taskbar ?? true,
        syncWindowsWallpaper: cfg.desktop_sync_wallpaper ?? true,
        launchOnStartup: cfg.launch_on_startup ?? false,
        widgetOpacity:
          typeof cfg.desktop_widget_opacity === 'number' ? cfg.desktop_widget_opacity : 0.34,
      },
      platform: process.platform,
      isNativeDesktop: false,
      isWindows: isWin,
      startupSupported: false,
      startupRegistered: Boolean(cfg.launch_on_startup),
      wallpaperAvailable: Boolean(wpPath),
      currentLayer: currentDesktopLayer,
      workArea: { left: 0, top: 0, width: 1440, height: 860 },
      requiresRestart: false,
      ...(message ? { message } : {}),
    };
  };

  app.get('/api/desktop-shell/status', (_req, res) => {
    return res.json(buildDesktopShellStatusNode());
  });

  app.post('/api/desktop-shell/config', (req, res) => {
    try {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const cfg = loadWatchedConfig();
      const pickBool = (camel: string, snake: string, current: boolean): boolean => {
        if (typeof payload[camel] === 'boolean') return payload[camel];
        if (typeof payload[snake] === 'boolean') return payload[snake];
        return current;
      };
      cfg.desktop_shell_mode = pickBool('enabled', 'desktop_shell_mode', cfg.desktop_shell_mode ?? true);
      cfg.desktop_transparent = pickBool(
        'transparentWidgets',
        'desktop_transparent',
        cfg.desktop_transparent ?? true
      );
      cfg.desktop_stay_above_taskbar = pickBool(
        'stayAboveTaskbar',
        'desktop_stay_above_taskbar',
        cfg.desktop_stay_above_taskbar ?? true
      );
      cfg.desktop_hide_from_taskbar = pickBool(
        'hideFromTaskbar',
        'desktop_hide_from_taskbar',
        cfg.desktop_hide_from_taskbar ?? true
      );
      cfg.desktop_sync_wallpaper = pickBool(
        'syncWindowsWallpaper',
        'desktop_sync_wallpaper',
        cfg.desktop_sync_wallpaper ?? true
      );
      cfg.launch_on_startup = pickBool(
        'launchOnStartup',
        'launch_on_startup',
        cfg.launch_on_startup ?? false
      );
      cfg.frameless = Boolean(cfg.desktop_shell_mode);
      const rawOpacity = payload.widgetOpacity ?? payload.desktop_widget_opacity;
      if (rawOpacity !== undefined) {
        const parsedOp = Number(rawOpacity);
        if (Number.isFinite(parsedOp)) {
          cfg.desktop_widget_opacity = Math.max(0.14, Math.min(0.78, Number(parsedOp.toFixed(2))));
        }
      }
      saveWatchedConfig(cfg);
      return res.json(
        buildDesktopShellStatusNode(
          'تم حفظ إعدادات نظام سطح المكتب — ستُطبّق تلقائياً عند تشغيل تطبيق NEXUS.exe على ويندوز'
        )
      );
    } catch {
      return res.status(400).json({ error: 'بيانات إعدادات غير صالحة' });
    }
  });

  app.post('/api/desktop-shell/layer', (req, res) => {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    currentDesktopLayer = payload?.layer === 'foreground' ? 'foreground' : 'desktop';
    return res.json({ ok: true, layer: currentDesktopLayer });
  });

  app.post('/api/desktop-shell/startup', (req, res) => {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const want = Boolean(payload?.enabled);
    const cfg = loadWatchedConfig();
    cfg.launch_on_startup = want;
    saveWatchedConfig(cfg);
    return res.json(
      buildDesktopShellStatusNode(
        'تم حفظ خيار بدء التشغيل التلقائي — يُسجَّل مباشرة في سجل ويندوز عند تشغيل NEXUS.exe'
      )
    );
  });

  app.get('/api/system-wallpaper', (_req, res) => {
    const wpPath = resolveWindowsWallpaperPathNode();
    if (!wpPath) {
      return res.status(204).end();
    }
    try {
      res.setHeader('Cache-Control', 'no-cache, max-age=0');
      res.setHeader('Content-Type', 'image/jpeg');
      return res.sendFile(wpPath);
    } catch {
      return res.status(204).end();
    }
  });

  // Get Active Computer Vault Configuration
  app.get('/api/vault-config', (_req, res) => {
    const activeVaultDir = getActiveComputerVaultDir();
    const hasExistingDb =
      fs.existsSync(path.join(activeVaultDir, 'database.json')) ||
      fs.existsSync(path.join(activeVaultDir, 'nexus_data.json'));
    return res.json({
      vaultPath: activeVaultDir,
      rootLabel: path.basename(activeVaultDir) || 'Life_OS',
      configFilePath: USER_CONFIG_FILE.replace(/\\/g, '/'),
      hasExistingDb,
    });
  });

  // Set Custom Computer Vault Path (Load existing DB or Save current DB)
  app.post('/api/set-vault-path', (req, res) => {
    try {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const targetPath = payload.vaultPath || payload.path || '';
      const mode: 'auto' | 'load' | 'save' =
        payload.mode === 'load' || payload.mode === 'save' ? payload.mode : 'auto';
      const result = applyCustomVaultDirectory(targetPath, mode, payload.db);
      return res.json(result);
    } catch (err: any) {
      const activeVaultDir = getActiveComputerVaultDir();
      return res.status(500).json({
        success: false,
        vaultPath: activeVaultDir,
        rootLabel: path.basename(activeVaultDir) || 'Life_OS',
        message: err?.message || 'تعذر تغيير مسار قاعدة البيانات',
      });
    }
  });

  // Pick a Folder on the User's Computer (Native Windows Folder Dialog when running locally on Windows)
  app.post('/api/pick-vault-folder', async (req, res) => {
    try {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const mode: 'auto' | 'load' | 'save' =
        payload.mode === 'load' || payload.mode === 'save' ? payload.mode : 'auto';

      if (process.platform === 'win32') {
        const psScript = `
          Add-Type -AssemblyName System.Windows.Forms
          $dlg = New-Object System.Windows.Forms.FolderBrowserDialog
          $dlg.Description = 'اختر مجلد حفظ وقراءة قاعدة البيانات على الكمبيوتر (خارج ملفات المشروع)'
          $dlg.ShowNewFolderButton = $true
          if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
            Write-Output $dlg.SelectedPath
          }
        `;
        const selectedPath = await new Promise<string>((resolve) => {
          const child = spawn(
            'powershell',
            ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Sta', '-Command', psScript],
            { ...WIN_HIDDEN_SPAWN, stdio: ['ignore', 'pipe', 'pipe'] }
          );
          let out = '';
          child.stdout.on('data', (d) => {
            out += d.toString();
          });
          child.on('error', () => resolve(''));
          child.on('close', () => resolve(out.trim()));
        });

        if (selectedPath) {
          const result = applyCustomVaultDirectory(selectedPath, mode, payload.db);
          return res.json(result);
        }
        const activeVaultDir = getActiveComputerVaultDir();
        return res.json({
          success: false,
          vaultPath: activeVaultDir,
          rootLabel: path.basename(activeVaultDir) || 'Life_OS',
          message: 'تم إلغاء اختيار المجلد',
        });
      }

      const activeVaultDir = getActiveComputerVaultDir();
      return res.json({
        success: false,
        vaultPath: activeVaultDir,
        rootLabel: path.basename(activeVaultDir) || 'Life_OS',
        message: 'يرجى كتابة أو لصق المسار المطلوب على الكمبيوتر في الحقل المخصص ثم الضغط على اعتماد المسار',
      });
    } catch (err: any) {
      const activeVaultDir = getActiveComputerVaultDir();
      return res.json({
        success: false,
        vaultPath: activeVaultDir,
        rootLabel: path.basename(activeVaultDir) || 'Life_OS',
        message: err?.message || 'تعذر فتح نافذة اختيار المجلد',
      });
    }
  });

  // Open the local settings & text files folder in Windows Explorer / OS File Manager
  app.post('/api/open-vault-folder', (req, res) => {
    try {
      const activeVaultDir = getActiveComputerVaultDir();
      ensureDir(activeVaultDir);
      const customRoot = req.body?.vaultPath || req.body?.rootPathLabel;
      let targetFolder = activeVaultDir;
      if (
        customRoot &&
        typeof customRoot === 'string' &&
        !customRoot.startsWith('Local:') &&
        path.isAbsolute(customRoot) &&
        !isInsideProjectDir(customRoot) &&
        fs.existsSync(customRoot)
      ) {
        targetFolder = customRoot;
      }

      const isWin = process.platform === 'win32';
      const cmd = isWin ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open';
      const child = spawn(cmd, [targetFolder], {
        detached: true,
        stdio: 'ignore',
        ...WIN_HIDDEN_SPAWN,
      });
      child.on('error', () => {});
      child.unref();

      return res.json({
        success: true,
        folderPath: targetFolder,
        message: `تم فتح مجلد قاعدة البيانات (${targetFolder})`,
      });
    } catch (err: any) {
      const activeVaultDir = getActiveComputerVaultDir();
      return res.json({
        success: false,
        folderPath: activeVaultDir,
        message: err?.message || 'تعذر فتح المجلد',
      });
    }
  });

  const getDefaultDocumentsDirServer = (): string => {
    const docsDir = path.join(os.homedir(), 'Documents');
    return docsDir;
  };

  // Reveal a video/photo file (selected inside its folder) or open a folder directly in OS File Explorer
  app.post('/api/reveal-in-explorer', (req, res) => {
    try {
      const rawPath = req.body?.path;
      const isDirectory = Boolean(req.body?.isDirectory);
      if (!rawPath || typeof rawPath !== 'string' || !rawPath.trim()) {
        return res.status(400).json({ success: false, message: 'مسار الملف غير صالح' });
      }
      let targetPath = isDirectory
        ? path.resolve(rawPath.trim())
        : resolveLocalMediaPath(rawPath) || path.resolve(rawPath.trim());
      if (!targetPath || !fs.existsSync(targetPath)) {
        return res.status(404).json({ success: false, message: 'الملف أو المجلد غير موجود على القرص' });
      }
      const stat = fs.statSync(targetPath);
      const isDirActual = stat.isDirectory();
      const folderPath = isDirActual ? targetPath : path.dirname(targetPath);

      try {
        if (process.platform === 'win32') {
          const normTarget = path.win32.normalize(targetPath);
          const child = isDirActual
            ? spawn('explorer.exe', [`"${normTarget}"`], {
                detached: true,
                stdio: 'ignore',
                shell: false,
                windowsVerbatimArguments: true,
              })
            : spawn('explorer.exe', [`/select,"${normTarget}"`], {
                detached: true,
                stdio: 'ignore',
                shell: false,
                windowsVerbatimArguments: true,
              });
          child.on('error', () => {});
          child.unref();
        } else if (process.platform === 'darwin') {
          const args = isDirActual ? [targetPath] : ['-R', targetPath];
          const child = spawn('open', args, { detached: true, stdio: 'ignore', shell: false });
          child.on('error', () => {});
          child.unref();
        } else {
          const child = spawn('xdg-open', [folderPath], { detached: true, stdio: 'ignore', shell: false });
          child.on('error', () => {});
          child.unref();
        }
      } catch {}

      return res.json({
        success: true,
        filePath: targetPath.replace(/\\/g, '/'),
        folderPath: folderPath.replace(/\\/g, '/'),
        message: isDirActual ? 'تم فتح المجلد في مدير الملفات' : 'تم فتح موقع الملف في مدير الملفات',
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: err?.message || 'تعذر فتح الملف في مدير الملفات',
      });
    }
  });

  // Get default Documents directory for video player screenshots
  app.get('/api/snapshot-settings', (_req, res) => {
    const defaultDir = getDefaultDocumentsDirServer();
    return res.json({
      success: true,
      defaultDir: defaultDir.replace(/\\/g, '/'),
    });
  });

  // Pick any custom folder on the local computer (used for snapshot folder setting)
  app.post('/api/pick-folder', async (req, res) => {
    try {
      const desc = String(req.body?.description || 'اختر مجلد حفظ لقطات شاشة الفيديو');
      const picked = await pickNativeFolderOnServer(desc);
      return res.json({
        success: Boolean(picked),
        folderPath: picked ? picked.replace(/\\/g, '/') : '',
        message: picked ? 'تم اختيار المجلد بنجاح' : 'لم يتم اختيار مجلد',
      });
    } catch (err: any) {
      return res.json({
        success: false,
        folderPath: '',
        message: err?.message || 'تعذر فتح نافذة اختيار المجلد',
      });
    }
  });

  // Save video player screenshot directly into configured folder (default: OS Documents)
  app.post('/api/save-video-snapshot', async (req, res) => {
    try {
      const imageDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';
      const rawOriginalPath = typeof req.body?.originalPath === 'string' ? req.body.originalPath : '';
      const rawTitle = typeof req.body?.title === 'string' ? req.body.title : 'NEXUS_Video';
      const timeSec = Math.max(0, Number(req.body?.timeSec || 0) || 0);
      const customTargetDir = typeof req.body?.targetDir === 'string' ? req.body.targetDir.trim() : '';

      let destDir = getDefaultDocumentsDirServer();
      if (customTargetDir && path.isAbsolute(customTargetDir) && !isInsideProjectDir(customTargetDir)) {
        destDir = path.resolve(customTargetDir);
      }
      ensureDir(destDir);

      let imgBuf: Buffer | null = null;
      if (imageDataUrl.startsWith('data:image/')) {
        const commaIdx = imageDataUrl.indexOf(',');
        if (commaIdx !== -1) {
          const b64 = imageDataUrl.slice(commaIdx + 1);
          if (b64.length > 0 && b64.length < 40 * 1024 * 1024) {
            imgBuf = Buffer.from(b64, 'base64');
          }
        }
      }

      // Server-side FFmpeg PNG fallback if browser canvas capture was unavailable (e.g. HEVC/transcode)
      if ((!imgBuf || imgBuf.length < 32) && rawOriginalPath) {
        const resolvedVid = resolveLocalMediaPath(rawOriginalPath);
        if (resolvedVid && fs.existsSync(resolvedVid)) {
          imgBuf = await new Promise<Buffer | null>((resolve) => {
            const args = ['-nostdin', '-hide_banner', '-loglevel', 'error'];
            if (timeSec > 0) args.push('-ss', String(Number(timeSec.toFixed(2))));
            args.push('-i', resolvedVid, '-frames:v', '1', '-f', 'image2', '-vcodec', 'png', 'pipe:1');
            const ff = spawn('ffmpeg', args, { ...WIN_HIDDEN_SPAWN, shell: false, stdio: ['ignore', 'pipe', 'ignore'] });
            const chunks: Buffer[] = [];
            const timer = setTimeout(() => {
              try { ff.kill('SIGKILL'); } catch {}
              resolve(null);
            }, 15000);
            ff.stdout.on('data', (c: Buffer) => chunks.push(c));
            ff.on('error', () => { clearTimeout(timer); resolve(null); });
            ff.on('close', (code) => {
              clearTimeout(timer);
              const out = Buffer.concat(chunks);
              resolve(code === 0 && out.length > 32 ? out : null);
            });
          });
        }
      }

      if (!imgBuf || imgBuf.length < 32) {
        return res.status(400).json({ success: false, message: 'تعذر التقاط إطار الصورة من الفيديو' });
      }

      const baseFileName = buildVideoSnapshotFilename(rawTitle, timeSec);
      const ext = path.extname(baseFileName) || '.png';
      const stem = path.basename(baseFileName, ext);
      let fileName = baseFileName;
      let savedPath = path.join(destDir, fileName);
      let counter = 2;
      while (fs.existsSync(savedPath) && counter < 999) {
        fileName = `${stem}_${counter}${ext}`;
        savedPath = path.join(destDir, fileName);
        counter += 1;
      }

      fs.writeFileSync(savedPath, imgBuf);
      const folderLabel = path.basename(destDir) || destDir;
      return res.json({
        success: true,
        savedPath: savedPath.replace(/\\/g, '/'),
        folderPath: destDir.replace(/\\/g, '/'),
        fileName,
        message: `تم حفظ لقطة الشاشة في ${folderLabel}`,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: err?.message || 'تعذر حفظ لقطة الشاشة على القرص',
      });
    }
  });

  // 3. Auto-Scan Linked Local Folders on Startup (reconciling missing/moved files)
  app.get('/api/auto-scan', (_req, res) => {
    try {
      const activeVaultDir = getActiveComputerVaultDir();
      ensureDir(activeVaultDir);
      const watchedCfg = loadWatchedConfig();
      let db = readDatabaseFromDir(activeVaultDir) || {};
      const dirs = getActiveVaultDirs(db);
      for (const d of dirs) {
        db = recoverNotesTasksGoalsFromTextFiles(d, db);
      }

      const reconciled = reconcileDbWithWatchedFoldersServer(db, watchedCfg);
      if (reconciled.changed) {
        writeVaultHumanReadableFiles(activeVaultDir, reconciled.database);
      }

      const resolvedGoals = reconciled.database.annualGoals || reconciled.database.yearlyGoals || [];
      return res.json({
        media: reconciled.database.mediaItems || [],
        books: reconciled.database.books || [],
        tv: reconciled.database.tvEpisodes || [],
        audioTracks: reconciled.database.audioTracks || [],
        notes: reconciled.database.notes || [],
        tasks: reconciled.database.tasks || [],
        annualGoals: resolvedGoals,
        yearlyGoals: resolvedGoals,
        watched: watchedCfg,
        watchedFolders: [
          ...watchedCfg.media_folders,
          ...watchedCfg.books_folders,
          ...watchedCfg.tv_folders,
          ...(watchedCfg.music_folders || []),
        ],
        vaultPath: activeVaultDir,
      });
    } catch (err) {
      console.error('Error in GET /api/auto-scan:', err);
      const activeVaultDir = getActiveComputerVaultDir();
      return res.json({
        media: [],
        books: [],
        tv: [],
        audioTracks: [],
        notes: [],
        tasks: [],
        annualGoals: [],
        yearlyGoals: [],
        watched: loadWatchedConfig(),
        watchedFolders: [],
        vaultPath: activeVaultDir,
      });
    }
  });

  // 4. Watched Folders Management & Live Disk Reconciliation Endpoints
  app.get('/api/watched-folders', (_req, res) => {
    const activeVaultDir = getActiveComputerVaultDir();
    const watched = loadWatchedConfig();
    return res.json({
      success: true,
      vaultPath: activeVaultDir,
      watched,
    });
  });

  app.post('/api/watched-folders/update', async (req, res) => {
    try {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const category = payload.category as WatchedCategory;
      const action = String(payload.action || 'add');
      if (!['media', 'books', 'tv', 'music'].includes(category)) {
        return res.status(400).json({ success: false, message: 'فئة المجلد غير صالحة' });
      }

      const cfgKey: 'media_folders' | 'books_folders' | 'tv_folders' | 'music_folders' =
        category === 'media'
          ? 'media_folders'
          : category === 'books'
          ? 'books_folders'
          : category === 'music'
          ? 'music_folders'
          : 'tv_folders';

      const cfg = loadWatchedConfig();
      const oldFolderNorm = normalizeFsPath(String(payload.oldFolderPath || ''));
      let targetFolderNorm = normalizeFsPath(String(payload.folderPath || ''));

      if (action === 'browse_add' || action === 'browse_replace') {
        const picked = await pickNativeFolderOnServer('اختر المجلد المطلوب ربطه بالتطبيق');
        if (!picked) {
          return res.json({
            success: false,
            needsManualPath: process.platform !== 'win32',
            watched: cfg,
            message:
              process.platform !== 'win32'
                ? 'اكتب أو الصق مسار المجلد مباشرة في الخانة ثم اضغط إضافة/اعتماد'
                : 'تم إلغاء اختيار المجلد',
          });
        }
        targetFolderNorm = normalizeFsPath(picked);
      }

      const removedFolders: string[] = [];

      if (action === 'remove') {
        const toRemove = oldFolderNorm || targetFolderNorm;
        const compRemove = toComparableFsPath(toRemove);
        if (!compRemove) {
          return res.json({ success: false, watched: cfg, message: 'يرجى تحديد المجلد المراد حذفه' });
        }
        cfg[cfgKey] = cfg[cfgKey].filter((f) => toComparableFsPath(f) !== compRemove);
        removedFolders.push(toRemove);
      } else {
        if (!targetFolderNorm || !fs.existsSync(targetFolderNorm) || !fs.statSync(targetFolderNorm).isDirectory()) {
          return res.json({
            success: false,
            watched: cfg,
            message: `المجلد غير موجود على الجهاز: ${targetFolderNorm || '(فارغ)'}`,
          });
        }

        if (action === 'replace' || action === 'browse_replace') {
          const compOld = toComparableFsPath(oldFolderNorm);
          const compNew = toComparableFsPath(targetFolderNorm);
          if (compOld && compOld !== compNew) {
            removedFolders.push(oldFolderNorm);
          }
          let replaced = false;
          const nextList: string[] = [];
          for (const existing of cfg[cfgKey]) {
            if (toComparableFsPath(existing) === compOld) {
              if (!nextList.some((x) => toComparableFsPath(x) === compNew)) {
                nextList.push(targetFolderNorm);
              }
              replaced = true;
            } else if (toComparableFsPath(existing) !== compNew) {
              nextList.push(existing);
            }
          }
          if (!replaced && !nextList.some((x) => toComparableFsPath(x) === compNew)) {
            nextList.push(targetFolderNorm);
          }
          cfg[cfgKey] = nextList;
        } else {
          // add or browse_add
          const compNew = toComparableFsPath(targetFolderNorm);
          if (!cfg[cfgKey].some((f) => toComparableFsPath(f) === compNew)) {
            cfg[cfgKey].push(targetFolderNorm);
          }
        }
      }

      saveWatchedConfig(cfg);

      const activeVaultDir = getActiveComputerVaultDir();
      const clientDb = payload.database && typeof payload.database === 'object' ? payload.database : null;
      const diskDb = readDatabaseFromDir(activeVaultDir) || {};
      const mergedBaseDb = clientDb
        ? {
            ...diskDb,
            ...clientDb,
            mediaItems: Array.isArray(clientDb.mediaItems) ? clientDb.mediaItems : diskDb.mediaItems || [],
            books: Array.isArray(clientDb.books) ? clientDb.books : diskDb.books || [],
            tvEpisodes: Array.isArray(clientDb.tvEpisodes) ? clientDb.tvEpisodes : diskDb.tvEpisodes || [],
            audioTracks: Array.isArray(clientDb.audioTracks) ? clientDb.audioTracks : diskDb.audioTracks || [],
          }
        : diskDb;

      const reconciled = reconcileDbWithWatchedFoldersServer(mergedBaseDb, cfg, {
        removedMediaFolders: category === 'media' ? removedFolders : [],
        removedBooksFolders: category === 'books' ? removedFolders : [],
        removedTvFolders: category === 'tv' ? removedFolders : [],
        removedMusicFolders: category === 'music' ? removedFolders : [],
      });

      reconciled.database.vaultPath = activeVaultDir;
      reconciled.database.vaultLabel = path.basename(activeVaultDir) || 'Life_OS';
      writeVaultHumanReadableFiles(activeVaultDir, reconciled.database);

      const catStats = reconciled.stats[category];
      const msg =
        action === 'remove'
          ? `تمت إزالة المجلد وتنظيف ${catStats.removed} عنصر مرتبط به (المتبقي الآن: ${catStats.total})`
          : action === 'replace' || action === 'browse_replace'
          ? `تم تغيير المجلد ومزامنة الملفات الحالية (${catStats.total} متاح • حُذف ${catStats.removed} غير موجود)`
          : `تمت إضافة المجلد ومزامنة الملفات (${catStats.total} متاح الآن)`;

      return res.json({
        success: true,
        watched: cfg,
        vaultPath: activeVaultDir,
        mediaItems: reconciled.database.mediaItems,
        books: reconciled.database.books,
        tvEpisodes: reconciled.database.tvEpisodes,
        audioTracks: reconciled.database.audioTracks,
        stats: catStats,
        allStats: reconciled.stats,
        message: msg,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: err?.message || 'تعذر تحديث المجلدات المراقبة',
      });
    }
  });

  app.post('/api/watched-folders/rescan', (req, res) => {
    try {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const category = String(payload.category || 'all') as WatchedCategory | 'all';
      const activeVaultDir = getActiveComputerVaultDir();
      const cfg = loadWatchedConfig();
      const clientDb = payload.database && typeof payload.database === 'object' ? payload.database : null;
      const diskDb = readDatabaseFromDir(activeVaultDir) || {};
      const mergedBaseDb = clientDb
        ? {
            ...diskDb,
            ...clientDb,
            mediaItems: Array.isArray(clientDb.mediaItems) ? clientDb.mediaItems : diskDb.mediaItems || [],
            books: Array.isArray(clientDb.books) ? clientDb.books : diskDb.books || [],
            tvEpisodes: Array.isArray(clientDb.tvEpisodes) ? clientDb.tvEpisodes : diskDb.tvEpisodes || [],
            audioTracks: Array.isArray(clientDb.audioTracks) ? clientDb.audioTracks : diskDb.audioTracks || [],
          }
        : diskDb;

      const targetCategories =
        category === 'media' || category === 'books' || category === 'tv' || category === 'music'
          ? [category]
          : undefined;
      const reconciled = reconcileDbWithWatchedFoldersServer(mergedBaseDb, cfg, {
        categories: targetCategories,
      });
      reconciled.database.vaultPath = activeVaultDir;
      reconciled.database.vaultLabel = path.basename(activeVaultDir) || 'Life_OS';
      if (reconciled.changed) {
        writeVaultHumanReadableFiles(activeVaultDir, reconciled.database);
      }

      const st =
        category === 'media' || category === 'books' || category === 'tv' || category === 'music'
          ? reconciled.stats[category]
          : {
              added:
                reconciled.stats.media.added +
                reconciled.stats.books.added +
                reconciled.stats.tv.added +
                reconciled.stats.music.added,
              removed:
                reconciled.stats.media.removed +
                reconciled.stats.books.removed +
                reconciled.stats.tv.removed +
                reconciled.stats.music.removed,
              moved:
                reconciled.stats.media.moved +
                reconciled.stats.books.moved +
                reconciled.stats.tv.moved +
                reconciled.stats.music.moved,
              total:
                reconciled.stats.media.total +
                reconciled.stats.books.total +
                reconciled.stats.tv.total +
                reconciled.stats.music.total,
            };

      return res.json({
        success: true,
        watched: cfg,
        vaultPath: activeVaultDir,
        mediaItems: reconciled.database.mediaItems,
        books: reconciled.database.books,
        tvEpisodes: reconciled.database.tvEpisodes,
        audioTracks: reconciled.database.audioTracks,
        stats: reconciled.stats,
        message: `تمت المزامنة مع القرص: ${st.total} ملف موجود حالياً (أُضيف ${st.added} • نُقل ${st.moved} • حُذف ${st.removed} غير موجود)`,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: err?.message || 'تعذرت مزامنة المجلدات',
      });
    }
  });

  // 4b. Notion Export Import (.zip / folder / files) & Two-Way Notes Sync Folder
  const extractZipBufferEntries = (zipBuf: Buffer): { relativePath: string; data: Buffer }[] => {
    const entries: { relativePath: string; data: Buffer }[] = [];
    // Locate End of Central Directory (0x06054b50) scanning backwards from tail
    const minOff = Math.max(0, zipBuf.length - 65558);
    let eocdOffset = -1;
    for (let i = zipBuf.length - 22; i >= minOff; i--) {
      if (zipBuf.readUInt32LE(i) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) {
      throw new Error('ملف ZIP غير صالح أو تالف');
    }

    const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
    const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
    let ptr = cdOffset;

    for (let i = 0; i < totalEntries && ptr + 46 <= zipBuf.length; i++) {
      if (zipBuf.readUInt32LE(ptr) !== 0x02014b50) break;
      const flags = zipBuf.readUInt16LE(ptr + 8);
      const method = zipBuf.readUInt16LE(ptr + 10);
      const compSize = zipBuf.readUInt32LE(ptr + 20);
      const uncompSize = zipBuf.readUInt32LE(ptr + 24);
      const nameLen = zipBuf.readUInt16LE(ptr + 28);
      const extraLen = zipBuf.readUInt16LE(ptr + 30);
      const commentLen = zipBuf.readUInt16LE(ptr + 32);
      const localHeaderOffset = zipBuf.readUInt32LE(ptr + 42);

      const nameBuf = zipBuf.subarray(ptr + 46, ptr + 46 + nameLen);
      const rawName = (flags & 0x0800) ? nameBuf.toString('utf-8') : nameBuf.toString('latin1');
      ptr += 46 + nameLen + extraLen + commentLen;

      const normRel = rawName.replace(/\\/g, '/').replace(/^\/+/, '');
      if (!normRel || normRel.endsWith('/') || normRel.startsWith('__MACOSX/')) continue;
      if (normRel.includes('..')) continue;
      if (localHeaderOffset + 30 > zipBuf.length || zipBuf.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;

      const lNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
      const lExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
      const dataEnd = Math.min(zipBuf.length, dataStart + compSize);
      const compSlice = zipBuf.subarray(dataStart, dataEnd);

      try {
        let outBuf: Buffer;
        if (method === 0) {
          outBuf = compSlice.subarray(0, uncompSize || compSlice.length);
        } else if (method === 8) {
          outBuf = zlib.inflateRawSync(compSlice);
        } else {
          continue;
        }
        entries.push({ relativePath: normRel, data: outBuf });
      } catch {
        // skip unreadable entry
      }
    }
    return entries;
  };

  const NOTION_TEXT_EXTS = new Set(['.md', '.markdown', '.csv', '.html', '.htm']);
  const NOTION_IMG_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.bmp', '.avif']);

  const collectNotionFilesFromDiskDir = (
    rootDir: string
  ): { relativePath: string; content: string; imageDataUrl?: string; mtimeIso?: string }[] => {
    const collected: { relativePath: string; content: string; imageDataUrl?: string; mtimeIso?: string }[] = [];
    const walk = (dir: string, relBase: string) => {
      let items: fs.Dirent[] = [];
      try {
        items = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of items) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          walk(full, rel);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          try {
            if (NOTION_TEXT_EXTS.has(ext)) {
              const stat = fs.statSync(full);
              collected.push({
                relativePath: rel,
                content: fs.readFileSync(full, 'utf-8'),
                mtimeIso: stat.mtime.toISOString(),
              });
            } else if (NOTION_IMG_EXTS.has(ext)) {
              collected.push({
                relativePath: rel,
                content: '',
                imageDataUrl: `/api/local-file?path=${encodeURIComponent(full.replace(/\\/g, '/'))}`,
              });
            }
          } catch {
            // ignore unreadable file
          }
        }
      }
    };
    walk(rootDir, '');
    return collected;
  };

  const saveExtractedNotionAssets = (
    vaultDir: string,
    entries: { relativePath: string; data: Buffer }[]
  ): { relativePath: string; content: string; imageDataUrl?: string }[] => {
    const assetsRoot = path.join(vaultDir, 'notion_assets');
    ensureDir(assetsRoot);
    const virtualFiles: { relativePath: string; content: string; imageDataUrl?: string }[] = [];

    for (const ent of entries) {
      const ext = path.extname(ent.relativePath).toLowerCase();
      if (NOTION_TEXT_EXTS.has(ext)) {
        virtualFiles.push({
          relativePath: ent.relativePath,
          content: ent.data.toString('utf-8'),
        });
      } else if (NOTION_IMG_EXTS.has(ext)) {
        const safeParts = ent.relativePath
          .split('/')
          .filter((p) => p && p !== '.' && p !== '..')
          .map((p) => p.replace(/[\\/:*?"<>|]/g, '_'));
        if (safeParts.length === 0) continue;
        const resolvedAssetsRoot = path.resolve(assetsRoot);
        const targetAsset = path.resolve(resolvedAssetsRoot, ...safeParts);
        if (!targetAsset.startsWith(resolvedAssetsRoot + path.sep)) {
          continue;
        }
        ensureDir(path.dirname(targetAsset));
        fs.writeFileSync(targetAsset, ent.data);
        virtualFiles.push({
          relativePath: ent.relativePath,
          content: '',
          imageDataUrl: `/api/local-file?path=${encodeURIComponent(targetAsset.replace(/\\/g, '/'))}`,
        });
      }
    }
    return virtualFiles;
  };

  app.post('/api/notes/import-notion', async (req, res) => {
    try {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const mode = String(payload.mode || 'files');
      const activeVaultDir = getActiveComputerVaultDir();
      const diskDb = readDatabaseFromDir(activeVaultDir) || {};
      const baseNotesRaw = Array.isArray(payload.currentNotes)
        ? payload.currentNotes
        : Array.isArray(diskDb.notes)
        ? diskDb.notes
        : [];
      const baseNotes: NoteItem[] = baseNotesRaw.map((n: any, idx: number) =>
        normalizeNoteItem(n, idx)
      );

      let virtualFiles: { relativePath: string; content: string; imageDataUrl?: string }[] = [];

      if (mode === 'zip' && typeof payload.zipBase64 === 'string' && payload.zipBase64.trim()) {
        const b64Clean = payload.zipBase64.replace(/^data:[^;]+;base64,/, '');
        const zipBuf = Buffer.from(b64Clean, 'base64');
        const entries = extractZipBufferEntries(zipBuf);
        virtualFiles = saveExtractedNotionAssets(activeVaultDir, entries);
      } else if (mode === 'browse_folder' || mode === 'folder') {
        let folderPath = normalizeFsPath(String(payload.folderPath || ''));
        if (mode === 'browse_folder') {
          const picked = await pickNativeFolderOnServer('اختر مجلد تصدير نوشن (Notion Export)');
          if (!picked) {
            return res.json({
              success: false,
              needsManualPath: process.platform !== 'win32',
              message:
                process.platform !== 'win32'
                  ? 'اكتب مسار مجلد Notion المستخرج ثم اضغط استيراد'
                  : 'تم إلغاء اختيار المجلد',
            });
          }
          folderPath = normalizeFsPath(picked);
        }
        if (!folderPath || !fs.existsSync(folderPath) || !fs.statSync(folderPath).isDirectory()) {
          return res.json({
            success: false,
            message: `المجلد غير موجود على الجهاز: ${folderPath || '(فارغ)'}`,
          });
        }
        virtualFiles = collectNotionFilesFromDiskDir(folderPath);
      } else if (Array.isArray(payload.files)) {
        virtualFiles = payload.files.map((f: any) => ({
          relativePath: String(f.relativePath || f.name || 'page.md'),
          content: String(f.content || ''),
          imageDataUrl: typeof f.imageDataUrl === 'string' ? f.imageDataUrl : undefined,
        }));
      }

      if (virtualFiles.length === 0) {
        return res.json({
          success: false,
          message: 'لم يتم العثور على صفحات Markdown أو HTML أو CSV داخل الملف المختار',
        });
      }

      const importedNotes = buildNotionPagesFromVirtualFiles(virtualFiles);
      if (importedNotes.length === 0) {
        return res.json({
          success: false,
          message: 'تعذر استخراج صفحات صالحة من هذا الملف',
        });
      }

      const merged = mergeNotesForSync(baseNotes, importedNotes);
      const updatedDb = {
        ...diskDb,
        notes: merged.mergedNotes,
        vaultPath: activeVaultDir,
        vaultLabel: path.basename(activeVaultDir) || 'Life_OS',
      };
      writeVaultHumanReadableFiles(activeVaultDir, updatedDb);

      return res.json({
        success: true,
        importedCount: importedNotes.length,
        notes: merged.mergedNotes,
        importedNotes,
        stats: {
          added: merged.added,
          updated: merged.updated,
          unchanged: merged.unchanged,
        },
        message: `تم استيراد ${importedNotes.length} صفحة من نوشن بنجاح (أُضيف ${merged.added} • حُدّث ${merged.updated})`,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: err?.message || 'فشل استيراد صفحات نوشن',
      });
    }
  });

  const performTwoWayNotesSync = (
    syncFolder: string,
    clientNotesRaw: any[] | undefined,
    activeVaultDir: string
  ) => {
    ensureDir(syncFolder);
    const diskDb = readDatabaseFromDir(activeVaultDir) || {};
    const localBaseRaw = Array.isArray(clientNotesRaw)
      ? clientNotesRaw
      : Array.isArray(diskDb.notes)
      ? diskDb.notes
      : [];
    const localNotes: NoteItem[] = localBaseRaw.map((n: any, idx: number) =>
      normalizeNoteItem(n, idx)
    );

    const remoteCandidates: NoteItem[] = [];

    // 1. Read optional lossless JSON sync snapshot (.nexus-notes.json) in syncFolder
    const syncSnapshotPath = path.join(syncFolder, '.nexus-notes.json');
    if (fs.existsSync(syncSnapshotPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(syncSnapshotPath, 'utf-8'));
        const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.notes) ? parsed.notes : [];
        list.forEach((item: any, idx: number) => {
          remoteCandidates.push(normalizeNoteItem(item, idx));
        });
      } catch {
        // ignore corrupt snapshot
      }
    }

    // 2. Read Markdown / CSV / HTML files inside syncFolder (preserving mtime as updatedAt)
    const diskFiles = collectNotionFilesFromDiskDir(syncFolder);
    if (diskFiles.length > 0) {
      const mtimeMap = new Map<string, string>();
      for (const df of diskFiles) {
        if (df.mtimeIso) mtimeMap.set(df.relativePath.toLowerCase(), df.mtimeIso);
      }
      const parsedFromMd = buildNotionPagesFromVirtualFiles(diskFiles);
      for (const pn of parsedFromMd) {
        const extKey = String(pn.externalId || '').toLowerCase();
        const fileTime = mtimeMap.get(extKey);
        if (fileTime) pn.updatedAt = fileTime;
        pn.externalSource = 'sync';
        remoteCandidates.push(pn);
      }
    }

    // 3. Timestamp-based two-way merge
    const merged = mergeNotesForSync(localNotes, remoteCandidates);

    // 4. Write merged notes back to syncFolder (.nexus-notes.json + clean .md files)
    const noteById = new Map<string, NoteItem>(merged.mergedNotes.map((n) => [n.id, n]));
    const buildSafePathParts = (note: NoteItem): string[] => {
      const parts: string[] = [];
      let cur: NoteItem | undefined = note;
      const visited = new Set<string>();
      while (cur && !visited.has(cur.id)) {
        visited.add(cur.id);
        const safe = (cur.title || cur.id || 'note').trim().replace(/[\\/:*?"<>|]/g, '_') || 'ملاحظة';
        parts.unshift(safe);
        cur = cur.parentId ? noteById.get(cur.parentId) : undefined;
      }
      return parts;
    };

    const writtenRelPaths = new Set<string>();
    for (const note of merged.mergedNotes) {
      const hierarchyParts = buildSafePathParts(note);
      const fileName = `${hierarchyParts[hierarchyParts.length - 1]}.md`;
      const parentDirs = hierarchyParts.slice(0, -1);
      const targetDir = parentDirs.length > 0 ? path.join(syncFolder, ...parentDirs) : syncFolder;
      ensureDir(targetDir);
      const targetMd = path.join(targetDir, fileName);
      const mdBody = exportNoteToMarkdown(note) + '\n';
      const currentDiskBody = fs.existsSync(targetMd) ? fs.readFileSync(targetMd, 'utf-8') : null;
      if (currentDiskBody !== mdBody) {
        fs.writeFileSync(targetMd, mdBody, 'utf-8');
      }
      writtenRelPaths.add(path.relative(syncFolder, targetMd).replace(/\\/g, '/'));
    }

    fs.writeFileSync(
      syncSnapshotPath,
      JSON.stringify({ updatedAt: new Date().toISOString(), notes: merged.mergedNotes }, null, 2),
      'utf-8'
    );

    // 5. Save merged notes into active vault
    const updatedDb = {
      ...diskDb,
      notes: merged.mergedNotes,
      vaultPath: activeVaultDir,
      vaultLabel: path.basename(activeVaultDir) || 'Life_OS',
    };
    writeVaultHumanReadableFiles(activeVaultDir, updatedDb);

    return { merged, writtenCount: writtenRelPaths.size };
  };

  app.get('/api/notes/sync-folder', (_req, res) => {
    const activeVaultDir = getActiveComputerVaultDir();
    const cfg = loadWatchedConfig();
    return res.json({
      success: true,
      syncFolder: cfg.notes_sync_folder || '',
      vaultPath: activeVaultDir,
    });
  });

  app.post('/api/notes/sync-folder', async (req, res) => {
    try {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const action = String(payload.action || 'sync_now');
      const activeVaultDir = getActiveComputerVaultDir();
      const cfg = loadWatchedConfig();

      if (action === 'status') {
        return res.json({
          success: true,
          syncFolder: cfg.notes_sync_folder || '',
          vaultPath: activeVaultDir,
        });
      }

      if (action === 'disconnect') {
        cfg.notes_sync_folder = undefined;
        saveWatchedConfig(cfg);
        return res.json({
          success: true,
          syncFolder: '',
          message: 'تم فصل مجلد مزامنة الملاحظات',
        });
      }

      let targetFolder = normalizeFsPath(String(payload.folderPath || cfg.notes_sync_folder || ''));
      if (action === 'browse_folder') {
        const picked = await pickNativeFolderOnServer('اختر مجلد المزامنة (مثلاً مجلد OneDrive / Google Drive / Dropbox)');
        if (!picked) {
          return res.json({
            success: false,
            needsManualPath: process.platform !== 'win32',
            syncFolder: cfg.notes_sync_folder || '',
            message:
              process.platform !== 'win32'
                ? 'اكتب أو الصق مسار مجلد المزامنة مباشرة ثم اضغط ربط ومزامنة'
                : 'تم إلغاء اختيار المجلد',
          });
        }
        targetFolder = normalizeFsPath(picked);
      }

      if (!targetFolder) {
        return res.json({
          success: false,
          syncFolder: cfg.notes_sync_folder || '',
          message: 'يرجى تحديد مسار مجلد المزامنة أولاً',
        });
      }

      if (action === 'set_folder' || action === 'browse_folder') {
        if (!fs.existsSync(targetFolder)) {
          ensureDir(targetFolder);
        }
        if (!fs.statSync(targetFolder).isDirectory()) {
          return res.json({
            success: false,
            syncFolder: cfg.notes_sync_folder || '',
            message: `المسار المحدد ليس مجلداً: ${targetFolder}`,
          });
        }
        cfg.notes_sync_folder = targetFolder;
        saveWatchedConfig(cfg);
      }

      if (!fs.existsSync(targetFolder) || !fs.statSync(targetFolder).isDirectory()) {
        return res.json({
          success: false,
          syncFolder: cfg.notes_sync_folder || '',
          message: `مجلد المزامنة غير موجود على الجهاز: ${targetFolder}`,
        });
      }

      const clientNotes = Array.isArray(payload.notes) ? payload.notes : undefined;
      const { merged, writtenCount } = performTwoWayNotesSync(targetFolder, clientNotes, activeVaultDir);

      return res.json({
        success: true,
        syncFolder: targetFolder,
        notes: merged.mergedNotes,
        stats: {
          added: merged.added,
          updated: merged.updated,
          unchanged: merged.unchanged,
          total: merged.mergedNotes.length,
          exportedFiles: writtenCount,
        },
        message: `تمت المزامنة ثنائية الاتجاه (${merged.mergedNotes.length} ملاحظة • أُضيف ${merged.added} • حُدّث ${merged.updated})`,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: err?.message || 'تعذرت مزامنة الملاحظات',
      });
    }
  });

  // ==================== MANGA STUDIO PAGE ARTWORK UPLOAD INTO ACTIVE VAULT ====================
  app.post(
    '/api/manga/upload-page',
    express.raw({ type: '*/*', limit: '50mb' }),
    (req, res) => {
      try {
        const rawProjectId = String(req.query.projectId || 'manga_default');
        const safeProjectId =
          rawProjectId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'manga_default';
        const rawFileName = String(req.query.fileName || `page_${Date.now()}.png`);
        const baseName = path.basename(rawFileName).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_');
        const extRaw = path.extname(baseName).toLowerCase();
        const allowedImageExts = new Set([
          '.png',
          '.jpg',
          '.jpeg',
          '.webp',
          '.gif',
          '.avif',
          '.bmp',
          '.tif',
          '.tiff',
          '.heic',
          '.heif',
        ]);
        const safeExt = allowedImageExts.has(extRaw) ? extRaw : '.png';
        const stem = (path.basename(baseName, extRaw) || 'page')
          .replace(/[^a-zA-Z0-9_\u0600-\u06FF-]/g, '_')
          .slice(0, 64);

        const bodyBuf = Buffer.isBuffer(req.body)
          ? req.body
          : Buffer.from(typeof req.body === 'string' ? req.body : '');
        if (!bodyBuf || bodyBuf.length === 0) {
          return res.status(400).json({ success: false, message: 'ملف الصورة فارغ' });
        }

        const activeVaultDir = getActiveComputerVaultDir();
        const pagesRoot = path.resolve(activeVaultDir, 'Manga', safeProjectId, 'pages');
        ensureDir(pagesRoot);

        const storedFileName = `${Date.now()}_${stem}${safeExt}`;
        const targetPath = path.resolve(pagesRoot, storedFileName);
        if (!targetPath.startsWith(pagesRoot + path.sep)) {
          return res.status(400).json({ success: false, message: 'مسار غير مسموح' });
        }

        fs.writeFileSync(targetPath, bodyBuf);
        const normalizedTarget = targetPath.replace(/\\/g, '/');
        return res.json({
          success: true,
          imageUrl: `/api/local-file?path=${encodeURIComponent(normalizedTarget)}`,
          originalPath: normalizedTarget,
          fileName: storedFileName,
        });
      } catch (err: any) {
        return res.status(500).json({
          success: false,
          message: err?.message || 'تعذر حفظ صفحة المانجا في مجلد الخزنة',
        });
      }
    }
  );

  const TEMP_UPLOAD_DIR = path.join(os.tmpdir(), 'nexus_media_uploads');
  const tempMediaRegistry = new Map<string, string>();
  const convertedImageCache = new Map<string, Buffer>();

  // Helper to resolve local media paths (handles temp uploads, absolute paths, file:// URLs, and relative folder/file names)
  const resolveLocalMediaPath = (rawInput: string): string | null => {
    if (!rawInput || typeof rawInput !== 'string') return null;
    let cleaned = rawInput.trim();
    if (cleaned.includes('/api/local-file')) {
      try {
        const qIdx = cleaned.indexOf('?');
        if (qIdx !== -1) {
          const params = new URLSearchParams(cleaned.slice(qIdx + 1).split('#')[0]);
          const qPath = params.get('path');
          if (qPath && qPath.trim()) cleaned = qPath.trim();
        }
      } catch {}
    }
    if (cleaned.startsWith('temp://')) {
      const mapped = tempMediaRegistry.get(cleaned);
      if (mapped && fs.existsSync(mapped) && fs.statSync(mapped).isFile()) {
        return mapped;
      }
      return null;
    }
    if (cleaned.startsWith('file:///')) {
      cleaned = decodeURIComponent(cleaned.replace(/^file:\/\/\/?/, ''));
      if (process.platform !== 'win32' && !cleaned.startsWith('/')) {
        cleaned = '/' + cleaned;
      }
    } else if (cleaned.startsWith('file://')) {
      cleaned = decodeURIComponent(cleaned.replace(/^file:\/\//, ''));
    }

    const directResolved = path.resolve(cleaned);
    if (fs.existsSync(directResolved) && fs.statSync(directResolved).isFile()) {
      return directResolved;
    }

    // Try searching inside configured directories and standard user folders
    const candidateRoots: string[] = [];
    try {
      const activeVaultDir = getActiveComputerVaultDir();
      candidateRoots.push(activeVaultDir);
      const watchedCfg = loadWatchedConfig();
      candidateRoots.push(
        ...watchedCfg.media_folders,
        ...watchedCfg.books_folders,
        ...watchedCfg.tv_folders,
        ...(watchedCfg.music_folders || [])
      );
      const db = readDatabaseFromDir(activeVaultDir);
      if (db) {
        const vc = db?.vaultConfig || {};
        if (vc.linkedTvDirectory) candidateRoots.push(vc.linkedTvDirectory);
        if (Array.isArray(vc.linkedMediaDirectories)) {
          candidateRoots.push(...vc.linkedMediaDirectories);
        }
        if (vc.linkedBooksDirectory) candidateRoots.push(vc.linkedBooksDirectory);
        if (vc.rootPathLabel && !vc.rootPathLabel.startsWith('Local:')) {
          candidateRoots.push(vc.rootPathLabel);
        }
      }
    } catch {}

    const homeDir = process.env.USERPROFILE || process.env.HOME || '';
    if (homeDir) {
      candidateRoots.push(
        path.join(homeDir, 'Music'),
        path.join(homeDir, 'Videos'),
        path.join(homeDir, 'Downloads'),
        path.join(homeDir, 'Desktop'),
        path.join(homeDir, 'Documents'),
        homeDir
      );
    }
    if (process.platform === 'win32') {
      candidateRoots.push('D:\\', 'E:\\', 'F:\\', 'C:\\');
    }

    const normalizedRel = cleaned.replace(/^LocalDevice\/[^/]+\//i, '').replace(/\//g, path.sep);
    const fileNameOnly = path.basename(normalizedRel);

    for (const root of candidateRoots) {
      if (!root || !fs.existsSync(root)) continue;
      try {
        const tryRel = path.join(root, normalizedRel);
        if (fs.existsSync(tryRel) && fs.statSync(tryRel).isFile()) return tryRel;

        const tryParent = path.join(path.dirname(root), normalizedRel);
        if (fs.existsSync(tryParent) && fs.statSync(tryParent).isFile()) return tryParent;

        const tryDirectFile = path.join(root, fileNameOnly);
        if (fs.existsSync(tryDirectFile) && fs.statSync(tryDirectFile).isFile()) return tryDirectFile;
      } catch {}
    }

    return null;
  };

  const probeMediaFile = (
    filePath: string
  ): Promise<{ duration: number; width: number; height: number; hasAudio: boolean }> => {
    return new Promise((resolve) => {
      let stderrText = '';
      try {
        const ff = spawn('ffmpeg', ['-nostdin', '-hide_banner', '-i', filePath], {
          ...WIN_HIDDEN_SPAWN,
          stdio: ['ignore', 'ignore', 'pipe'],
        });
        const timer = setTimeout(() => {
          try {
            ff.kill('SIGKILL');
          } catch {}
          resolve({ duration: 0, width: 0, height: 0, hasAudio: true });
        }, 4500);

        ff.stderr.on('data', (chunk) => {
          stderrText += chunk.toString('utf-8');
        });
        ff.on('close', () => {
          clearTimeout(timer);
          let duration = 0;
          const durMatch = stderrText.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
          if (durMatch) {
            duration =
              parseInt(durMatch[1], 10) * 3600 +
              parseInt(durMatch[2], 10) * 60 +
              parseFloat(durMatch[3]);
          }
          let width = 0;
          let height = 0;
          const resMatch = stderrText.match(/Video:[^\n]*,\s*(\d{2,5})x(\d{2,5})/);
          if (resMatch) {
            width = parseInt(resMatch[1], 10);
            height = parseInt(resMatch[2], 10);
            const rotMatch = stderrText.match(
              /(?:rotate\s*:\s*(-?\d+)|displaymatrix:\s*rotation\s+of\s+(-?\d+(?:\.\d+)?)\s*degrees)/i
            );
            if (rotMatch) {
              const deg = Math.abs(Math.round(parseFloat(rotMatch[1] || rotMatch[2] || '0'))) % 360;
              if (deg === 90 || deg === 270) {
                const tmp = width;
                width = height;
                height = tmp;
              }
            }
          }
          const hasAudio = /Stream\s+#\d+:\d+[^\n]*Audio:/i.test(stderrText);
          resolve({
            duration: Number.isFinite(duration) ? duration : 0,
            width,
            height,
            hasAudio,
          });
        });
        ff.on('error', () => {
          clearTimeout(timer);
          resolve({ duration: 0, width: 0, height: 0, hasAudio: true });
        });
      } catch {
        resolve({ duration: 0, width: 0, height: 0, hasAudio: true });
      }
    });
  };

  const checkTrustedLocalCors = (
    req: express.Request
  ): { allowed: boolean; headers: Record<string, string> } => {
    const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (!rawOrigin) {
      return { allowed: true, headers: {} };
    }
    try {
      const parsed = new URL(rawOrigin);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { allowed: false, headers: {} };
      }
      const originHost = parsed.hostname.toLowerCase();
      const rawReqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      const reqHostname = rawReqHost.split(':')[0];
      const isTrusted =
        originHost === '127.0.0.1' ||
        originHost === 'localhost' ||
        originHost === '::1' ||
        originHost === '[::1]' ||
        (Boolean(reqHostname) && originHost === reqHostname);
      if (!isTrusted) {
        return { allowed: false, headers: {} };
      }
      return {
        allowed: true,
        headers: {
          'Access-Control-Allow-Origin': rawOrigin,
          Vary: 'Origin',
        },
      };
    } catch {
      return { allowed: false, headers: {} };
    }
  };

  const isPathInsideAllowedLocalRoots = (targetPath: string, allowPublicAssets: boolean): boolean => {
    const resolvedTarget = path.resolve(targetPath);
    const roots: string[] = [];
    const addParent = (filePath: unknown) => {
      if (typeof filePath !== 'string') return;
      const cleaned = filePath.trim();
      if (!cleaned || /^(https?:|data:|blob:|\/api\/)/i.test(cleaned)) return;
      const parent = path.dirname(cleaned);
      if (parent && parent !== '.') roots.push(parent);
    };
    let activeVaultDir = '';
    try {
      activeVaultDir = getActiveComputerVaultDir();
      if (activeVaultDir) roots.push(activeVaultDir);
    } catch {}
    try {
      const watchedCfg = loadWatchedConfig();
      if (watchedCfg.vault_dir) roots.push(watchedCfg.vault_dir);
      roots.push(
        ...(watchedCfg.media_folders || []),
        ...(watchedCfg.books_folders || []),
        ...(watchedCfg.tv_folders || []),
        ...(watchedCfg.music_folders || [])
      );
      if ((watchedCfg as any).notes_sync_folder) {
        roots.push((watchedCfg as any).notes_sync_folder);
      }
    } catch {}
    try {
      const db = activeVaultDir ? readDatabaseFromDir(activeVaultDir) : null;
      if (db?.vaultConfig) {
        const vc = db.vaultConfig;
        if (vc.linkedTvDirectory) roots.push(vc.linkedTvDirectory);
        if (Array.isArray(vc.linkedMediaDirectories)) roots.push(...vc.linkedMediaDirectories);
        if (vc.linkedBooksDirectory) roots.push(vc.linkedBooksDirectory);
        if (vc.rootPathLabel && !String(vc.rootPathLabel).startsWith('Local:')) roots.push(vc.rootPathLabel);
      }
      if (db?.designConfig) {
        if (db.designConfig.videoSnapshotDir) roots.push(db.designConfig.videoSnapshotDir);
        if (db.designConfig.customWallpaper) {
          const resolvedWp = resolveLocalMediaPath(String(db.designConfig.customWallpaper));
          if (resolvedWp) addParent(resolvedWp);
        }
      }
      for (const key of ['mediaItems', 'books', 'tvEpisodes', 'audioTracks', 'playedVideoHistory']) {
        const list = db?.[key];
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item && typeof item === 'object') {
              addParent(item.originalPath || item.filePath);
            }
          }
        }
      }
    } catch {}
    roots.push(TEMP_UPLOAD_DIR);
    if (allowPublicAssets) {
      roots.push(path.resolve(process.cwd(), 'public'));
    }

    const isWin = process.platform === 'win32';
    const normTarget = isWin ? resolvedTarget.toLowerCase() : resolvedTarget;
    for (const root of roots) {
      if (!root || typeof root !== 'string') continue;
      const resolvedRoot = path.resolve(root);
      const normRoot = isWin ? resolvedRoot.toLowerCase() : resolvedRoot;
      const rootWithSep = normRoot.endsWith(path.sep) ? normRoot : normRoot + path.sep;
      if (normTarget === normRoot || normTarget.startsWith(rootWithSep)) {
        return true;
      }
    }
    return false;
  };

  // Persistent Local File Streaming Endpoint with HTTP Range Support
  app.get('/api/local-file', (req, res) => {
    try {
      const cors = checkTrustedLocalCors(req);
      if (!cors.allowed) {
        return res.status(403).send('Forbidden origin');
      }
      const rawPath = req.query.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).send('Missing path query parameter');
      }

      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath) {
        return res.status(404).send('File not found');
      }
      if (!isPathInsideAllowedLocalRoots(resolvedPath, true)) {
        return res.status(403).send('Access denied outside linked folders');
      }

      const stat = fs.statSync(resolvedPath);
      if (!stat.isFile()) {
        return res.status(400).send('Not a file');
      }

      const ext = path.extname(resolvedPath).toLowerCase();
      let contentType = MIME_MAP[ext] || 'application/octet-stream';
      if (IMAGE_EXTS.has(ext)) {
        try {
          const fd = fs.openSync(resolvedPath, 'r');
          const hdr = Buffer.alloc(16);
          const bytesRead = fs.readSync(fd, hdr, 0, 16, 0);
          fs.closeSync(fd);
          if (bytesRead >= 3 && hdr[0] === 0xff && hdr[1] === 0xd8 && hdr[2] === 0xff) {
            contentType = 'image/jpeg';
          } else if (bytesRead >= 8 && hdr[0] === 0x89 && hdr[1] === 0x50 && hdr[2] === 0x4e && hdr[3] === 0x47) {
            contentType = 'image/png';
          } else if (bytesRead >= 12 && hdr.subarray(0, 4).toString('ascii') === 'RIFF' && hdr.subarray(8, 12).toString('ascii') === 'WEBP') {
            contentType = 'image/webp';
          } else if (bytesRead >= 6 && (hdr.subarray(0, 6).toString('ascii') === 'GIF87a' || hdr.subarray(0, 6).toString('ascii') === 'GIF89a')) {
            contentType = 'image/gif';
          } else if (bytesRead >= 2 && hdr[0] === 0x42 && hdr[1] === 0x4d) {
            contentType = 'image/bmp';
          }
        } catch {
          // keep extension MIME
        }
      } else if (AUDIO_EXTS.has(ext)) {
        try {
          const fd = fs.openSync(resolvedPath, 'r');
          const hdr = Buffer.alloc(32);
          const bytesRead = fs.readSync(fd, hdr, 0, 32, 0);
          fs.closeSync(fd);
          if (bytesRead >= 12 && hdr.subarray(4, 8).toString('ascii') === 'ftyp') {
            contentType = 'audio/mp4';
          } else if (bytesRead >= 4 && hdr[0] === 0x1a && hdr[1] === 0x45 && hdr[2] === 0xdf && hdr[3] === 0xa3) {
            contentType = 'audio/webm';
          } else if (bytesRead >= 4 && hdr.subarray(0, 4).toString('ascii') === 'OggS') {
            contentType = 'audio/ogg';
          } else if (bytesRead >= 4 && hdr.subarray(0, 4).toString('ascii') === 'fLaC') {
            contentType = 'audio/flac';
          } else if (bytesRead >= 12 && hdr.subarray(0, 4).toString('ascii') === 'RIFF' && hdr.subarray(8, 12).toString('ascii') === 'WAVE') {
            contentType = 'audio/wav';
          } else if (
            (bytesRead >= 3 && hdr.subarray(0, 3).toString('ascii') === 'ID3') ||
            (bytesRead >= 2 && hdr[0] === 0xff && (hdr[1] & 0xe0) === 0xe0)
          ) {
            contentType = 'audio/mpeg';
          }
        } catch {
          // keep extension MIME
        }
      }
      const fileSize = stat.size;
      const range = req.headers.range;

      if (range && range.startsWith('bytes=')) {
        const firstSpec = range.slice(6).split(',')[0].trim();
        const parts = firstSpec.split('-');
        let start = 0;
        let end = fileSize - 1;

        if (!parts[0] && parts[1]) {
          // Suffix range: bytes=-N
          const suffix = parseInt(parts[1], 10);
          if (isNaN(suffix) || suffix <= 0) {
            res.writeHead(416, {
              'Content-Range': `bytes */${fileSize}`,
              ...cors.headers,
            });
            return res.end();
          }
          start = Math.max(0, fileSize - suffix);
          end = fileSize - 1;
        } else {
          start = parseInt(parts[0], 10);
          end = parts[1] ? Math.min(parseInt(parts[1], 10), fileSize - 1) : fileSize - 1;
        }

        if (isNaN(start) || isNaN(end) || start < 0 || start >= fileSize || start > end) {
          res.writeHead(416, {
            'Content-Range': `bytes */${fileSize}`,
            ...cors.headers,
          });
          return res.end();
        }

        const chunksize = end - start + 1;
        const fileStream = fs.createReadStream(resolvedPath, { start, end });
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunksize,
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
          ...cors.headers,
        });
        return fileStream.pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': fileSize,
          'Content-Type': contentType,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
          ...cors.headers,
        });
        return fs.createReadStream(resolvedPath).pipe(res);
      }
    } catch (err) {
      console.error('Error streaming /api/local-file:', err);
      return res.status(500).send('Failed to stream local file');
    }
  });

  // ==================== Photo Inspector, Real-File Date Editor & Image Save API ====================
  const EDITABLE_PHOTO_EXTS = new Set([
    '.jpg', '.jpeg', '.jpe', '.jfif', '.png', '.webp', '.bmp', '.gif', '.avif', '.tif', '.tiff', '.heic', '.heif',
  ]);

  const isPathInsideAllowedPhotoRoots = (targetPath: string, allowPublicAssets: boolean): boolean =>
    isPathInsideAllowedLocalRoots(targetPath, allowPublicAssets);

  const formatExifDateTimeAscii = (date: Date): string => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}:${pad(date.getMonth() + 1)}:${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  };

  const parseJpegExifMetadataServer = (filePath: string): {
    exifDateTaken?: string;
    cameraMake?: string;
    cameraModel?: string;
    aperture?: string;
    exposureTime?: string;
    iso?: number;
    focalLength?: string;
  } => {
    const out: {
      exifDateTaken?: string;
      cameraMake?: string;
      cameraModel?: string;
      aperture?: string;
      exposureTime?: string;
      iso?: number;
      focalLength?: string;
    } = {};
    try {
      const fd = fs.openSync(filePath, 'r');
      const maxRead = 131072;
      const buf = Buffer.alloc(maxRead);
      const len = fs.readSync(fd, buf, 0, maxRead, 0);
      fs.closeSync(fd);
      if (len < 16 || buf[0] !== 0xff || buf[1] !== 0xd8) return out;

      let pos = 2;
      while (pos + 4 <= len) {
        if (buf[pos] !== 0xff) break;
        const marker = buf[pos + 1];
        if (marker === 0xda || marker === 0xd9) break;
        const segLen = buf.readUInt16BE(pos + 2);
        if (segLen < 2 || pos + 2 + segLen > len) break;
        if (marker === 0xe1 && segLen >= 16 && buf.subarray(pos + 4, pos + 10).toString('ascii') === 'Exif\0\0') {
          const tiffStart = pos + 10;
          const tiffEnd = pos + 2 + segLen;
          const byteOrder = buf.subarray(tiffStart, tiffStart + 2).toString('ascii');
          const le = byteOrder === 'II';
          if (!le && byteOrder !== 'MM') break;
          const readU16 = (off: number) => (le ? buf.readUInt16LE(off) : buf.readUInt16BE(off));
          const readU32 = (off: number) => (le ? buf.readUInt32LE(off) : buf.readUInt32BE(off));

          const readAscii = (valOffset: number, count: number): string => {
            if (valOffset < tiffStart || valOffset + count > tiffEnd) return '';
            return buf.subarray(valOffset, valOffset + count).toString('utf8').replace(/\0+$/, '').trim();
          };
          const readRational = (valOffset: number): number | null => {
            if (valOffset < tiffStart || valOffset + 8 > tiffEnd) return null;
            const num = readU32(valOffset);
            const den = readU32(valOffset + 4);
            if (!den) return null;
            return num / den;
          };

          const parseIfd = (ifdRelOffset: number, isExifSub: boolean) => {
            const ifdPos = tiffStart + ifdRelOffset;
            if (ifdPos < tiffStart || ifdPos + 2 > tiffEnd) return;
            const entries = readU16(ifdPos);
            for (let i = 0; i < entries; i++) {
              const entryPos = ifdPos + 2 + i * 12;
              if (entryPos + 12 > tiffEnd) break;
              const tag = readU16(entryPos);
              const type = readU16(entryPos + 2);
              const count = readU32(entryPos + 4);
              const valFieldPos = entryPos + 8;
              const typeSize = type === 1 || type === 2 ? 1 : type === 3 ? 2 : type === 4 ? 4 : type === 5 ? 8 : 0;
              const byteCount = count * typeSize;
              const dataPos = byteCount <= 4 ? valFieldPos : tiffStart + readU32(valFieldPos);

              if (!isExifSub) {
                if (tag === 0x010f && type === 2) {
                  const s = readAscii(dataPos, count);
                  if (s) out.cameraMake = s;
                } else if (tag === 0x0110 && type === 2) {
                  const s = readAscii(dataPos, count);
                  if (s) out.cameraModel = s;
                } else if (tag === 0x0132 && type === 2 && !out.exifDateTaken) {
                  const s = readAscii(dataPos, count);
                  if (s) out.exifDateTaken = s;
                } else if (tag === 0x8769) {
                  const subOffset = readU32(valFieldPos);
                  parseIfd(subOffset, true);
                }
              } else {
                if ((tag === 0x9003 || tag === 0x9004) && type === 2) {
                  const s = readAscii(dataPos, count);
                  if (s && (tag === 0x9003 || !out.exifDateTaken)) out.exifDateTaken = s;
                } else if (tag === 0x829a && type === 5) {
                  const r = readRational(dataPos);
                  if (r && r > 0) {
                    out.exposureTime = r >= 1 ? `${Number(r.toFixed(1))}s` : `1/${Math.max(1, Math.round(1 / r))}s`;
                  }
                } else if (tag === 0x829d && type === 5) {
                  const r = readRational(dataPos);
                  if (r && r > 0) out.aperture = `f/${Number(r.toFixed(1))}`;
                } else if (tag === 0x8827 && (type === 3 || type === 4)) {
                  const isoVal = type === 3 ? readU16(valFieldPos) : readU32(valFieldPos);
                  if (isoVal > 0) out.iso = isoVal;
                } else if (tag === 0x920a && type === 5) {
                  const r = readRational(dataPos);
                  if (r && r > 0) out.focalLength = `${Number(r.toFixed(1))}mm`;
                }
              }
            }
          };

          const firstIfdOffset = readU32(tiffStart + 4);
          parseIfd(firstIfdOffset, false);
          break;
        }
        pos += 2 + segLen;
      }
    } catch {
      // ignore non-EXIF files
    }
    return out;
  };

  const patchJpegExifDatesInPlaceServer = (filePath: string, targetDate: Date): boolean => {
    try {
      const ext = path.extname(filePath).toLowerCase();
      if (!['.jpg', '.jpeg', '.jpe', '.jfif'].includes(ext)) return false;
      const buf = fs.readFileSync(filePath);
      if (buf.length < 24 || buf[0] !== 0xff || buf[1] !== 0xd8) return false;
      const dateBytes = Buffer.from(formatExifDateTimeAscii(targetDate), 'ascii');
      if (dateBytes.length !== 19) return false;

      let pos = 2;
      let modified = false;
      while (pos + 4 <= buf.length) {
        if (buf[pos] !== 0xff) break;
        const marker = buf[pos + 1];
        if (marker === 0xda || marker === 0xd9) break;
        const segLen = buf.readUInt16BE(pos + 2);
        if (segLen < 2 || pos + 2 + segLen > buf.length) break;
        if (marker === 0xe1 && segLen >= 16 && buf.subarray(pos + 4, pos + 10).toString('ascii') === 'Exif\0\0') {
          const tiffStart = pos + 10;
          const tiffEnd = pos + 2 + segLen;
          const byteOrder = buf.subarray(tiffStart, tiffStart + 2).toString('ascii');
          const le = byteOrder === 'II';
          if (!le && byteOrder !== 'MM') break;
          const readU16 = (off: number) => (le ? buf.readUInt16LE(off) : buf.readUInt16BE(off));
          const readU32 = (off: number) => (le ? buf.readUInt32LE(off) : buf.readUInt32BE(off));

          const patchIfd = (ifdRelOffset: number, isExifSub: boolean) => {
            const ifdPos = tiffStart + ifdRelOffset;
            if (ifdPos < tiffStart || ifdPos + 2 > tiffEnd) return;
            const entries = readU16(ifdPos);
            for (let i = 0; i < entries; i++) {
              const entryPos = ifdPos + 2 + i * 12;
              if (entryPos + 12 > tiffEnd) break;
              const tag = readU16(entryPos);
              const type = readU16(entryPos + 2);
              const count = readU32(entryPos + 4);
              const valFieldPos = entryPos + 8;
              if (!isExifSub && tag === 0x8769) {
                patchIfd(readU32(valFieldPos), true);
              } else if ((tag === 0x0132 || tag === 0x9003 || tag === 0x9004) && type === 2 && count >= 19) {
                const dataPos = tiffStart + readU32(valFieldPos);
                if (dataPos >= tiffStart && dataPos + 19 <= tiffEnd) {
                  dateBytes.copy(buf, dataPos);
                  modified = true;
                }
              }
            }
          };

          patchIfd(readU32(tiffStart + 4), false);
          break;
        }
        pos += 2 + segLen;
      }

      if (modified) {
        fs.writeFileSync(filePath, buf);
      }
      return modified;
    } catch {
      return false;
    }
  };

  const applyAllFileTimestampsServer = (
    filePath: string,
    targetMs: number,
    options?: { createdMs?: number; accessedMs?: number }
  ) => {
    const mDate = new Date(targetMs);
    const aDate = new Date(options?.accessedMs ?? targetMs);
    fs.utimesSync(filePath, aDate, mDate);
    if (process.platform === 'win32') {
      try {
        const cMs = Math.round(options?.createdMs ?? targetMs);
        const wMs = Math.round(targetMs);
        const aMs = Math.round(options?.accessedMs ?? targetMs);
        const psScript = [
          '$p = $env:NEXUS_TARGET_FILE;',
          '$c = [DateTimeOffset]::FromUnixTimeMilliseconds([int64]$env:NEXUS_CREATED_MS).UtcDateTime;',
          '$w = [DateTimeOffset]::FromUnixTimeMilliseconds([int64]$env:NEXUS_MODIFIED_MS).UtcDateTime;',
          '$a = [DateTimeOffset]::FromUnixTimeMilliseconds([int64]$env:NEXUS_ACCESSED_MS).UtcDateTime;',
          '[System.IO.File]::SetCreationTimeUtc($p, $c);',
          '[System.IO.File]::SetLastWriteTimeUtc($p, $w);',
          '[System.IO.File]::SetLastAccessTimeUtc($p, $a);',
        ].join(' ');
        execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
          shell: false,
          timeout: 5000,
          stdio: 'ignore',
          ...WIN_HIDDEN_SPAWN,
          env: {
            ...process.env,
            NEXUS_TARGET_FILE: filePath,
            NEXUS_CREATED_MS: String(cMs),
            NEXUS_MODIFIED_MS: String(wMs),
            NEXUS_ACCESSED_MS: String(aMs),
          },
        });
      } catch {
        // Fallback already applied via fs.utimesSync
      }
    }
  };

  app.get('/api/photo-info', (req, res) => {
    try {
      const rawPath = req.query.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).json({ success: false, message: 'مسار الصورة مفقود' });
      }
      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath || !fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
        return res.status(404).json({ success: false, message: 'ملف الصورة غير موجود على القرص' });
      }
      const ext = path.extname(resolvedPath).toLowerCase();
      if (!IMAGE_EXTS.has(ext)) {
        return res.status(403).json({ success: false, message: 'الملف المحدد ليس صورة مدعومة' });
      }
      if (!isPathInsideAllowedPhotoRoots(resolvedPath, true)) {
        return res.status(403).json({ success: false, message: 'الوصول مقصور على مجلدات الوسائط المرتبطة' });
      }

      const stat = fs.statSync(resolvedPath);
      const dims = readImageDimensionsFastServer(resolvedPath);
      const exif = parseJpegExifMetadataServer(resolvedPath);
      const sizeBytes = stat.size;
      const sizeLabel =
        sizeBytes >= 1024 * 1024
          ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`
          : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;

      return res.json({
        success: true,
        fileName: path.basename(resolvedPath),
        folderName: path.basename(path.dirname(resolvedPath)),
        directory: path.dirname(resolvedPath),
        fullPath: resolvedPath,
        extension: ext.replace(/^\./, '').toUpperCase(),
        mimeType: MIME_MAP[ext] || 'image/jpeg',
        sizeBytes,
        sizeLabel,
        width: dims?.width || 0,
        height: dims?.height || 0,
        createdMs: Math.round(stat.birthtimeMs || stat.ctimeMs || stat.mtimeMs),
        modifiedMs: Math.round(stat.mtimeMs),
        accessedMs: Math.round(stat.atimeMs),
        canEditDiskFile: isPathInsideAllowedPhotoRoots(resolvedPath, false) && EDITABLE_PHOTO_EXTS.has(ext),
        ...exif,
      });
    } catch (err) {
      console.error('Error in /api/photo-info:', err);
      return res.status(500).json({ success: false, message: 'تعذر قراءة معلومات الصورة' });
    }
  });

  app.post('/api/photo-update-date', (req, res) => {
    try {
      const rawPath = req.body?.path;
      const timestampMs = Number(req.body?.timestampMs);
      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).json({ success: false, message: 'مسار الصورة غير صالح' });
      }
      if (!Number.isFinite(timestampMs) || timestampMs < 0 || timestampMs > 4102444800000) {
        return res.status(400).json({ success: false, message: 'التاريخ المحدد غير صالح' });
      }

      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath || !fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
        return res.status(404).json({ success: false, message: 'ملف الصورة غير موجود على القرص' });
      }
      const ext = path.extname(resolvedPath).toLowerCase();
      if (!EDITABLE_PHOTO_EXTS.has(ext) || !isPathInsideAllowedPhotoRoots(resolvedPath, false)) {
        return res.status(403).json({ success: false, message: 'غير مسموح بتعديل ملفات خارج مجلدات الوسائط المرتبطة' });
      }

      const targetDate = new Date(timestampMs);
      const exifUpdated = patchJpegExifDatesInPlaceServer(resolvedPath, targetDate);
      applyAllFileTimestampsServer(resolvedPath, timestampMs);
      const freshStat = fs.statSync(resolvedPath);

      const pad = (n: number) => String(n).padStart(2, '0');
      const dateTaken = `${targetDate.getFullYear()}-${pad(targetDate.getMonth() + 1)}-${pad(targetDate.getDate())}`;

      return res.json({
        success: true,
        fullPath: resolvedPath,
        dateTaken,
        exifUpdated,
        exifDateTaken: exifUpdated ? formatExifDateTimeAscii(targetDate) : undefined,
        createdMs: Math.round(freshStat.birthtimeMs || timestampMs),
        modifiedMs: Math.round(freshStat.mtimeMs),
        accessedMs: Math.round(freshStat.atimeMs),
      });
    } catch (err) {
      console.error('Error in /api/photo-update-date:', err);
      return res.status(500).json({ success: false, message: 'تعذر تحديث تاريخ ملف الصورة' });
    }
  });

  app.post('/api/photo-save-edit', (req, res) => {
    try {
      const rawPath = req.body?.path;
      const imageBase64 = req.body?.imageBase64;
      const mode = req.body?.mode === 'copy' ? 'copy' : 'overwrite';
      const dateMode = req.body?.dateMode === 'today' ? 'today' : 'preserve_original';

      if (!rawPath || typeof rawPath !== 'string' || !imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ success: false, message: 'بيانات حفظ الصورة غير مكتملة' });
      }

      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath || !fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
        return res.status(404).json({ success: false, message: 'ملف الصورة الأصلية غير موجود' });
      }
      const origExt = path.extname(resolvedPath).toLowerCase();
      if (!EDITABLE_PHOTO_EXTS.has(origExt) || !isPathInsideAllowedPhotoRoots(resolvedPath, false)) {
        return res.status(403).json({ success: false, message: 'غير مسموح بحفظ تعديلات خارج مجلدات الوسائط المرتبطة' });
      }

      const match = imageBase64.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
      if (!match) {
        return res.status(400).json({ success: false, message: 'تنسيق الصورة المرسلة غير مدعوم' });
      }
      const mimeSubtype = match[1].toLowerCase();
      const rawBytes = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
      if (rawBytes.length === 0 || rawBytes.length > 35 * 1024 * 1024) {
        return res.status(413).json({ success: false, message: 'حجم الصورة المعدلة يتجاوز الحد المسموح (35 ميجابايت)' });
      }

      const origStat = fs.statSync(resolvedPath);
      const origCreatedMs = origStat.birthtimeMs || origStat.ctimeMs || origStat.mtimeMs;
      const origModifiedMs = origStat.mtimeMs;
      const origAccessedMs = origStat.atimeMs;

      const parentDir = path.dirname(resolvedPath);
      const outExt =
        mode === 'overwrite'
          ? origExt
          : mimeSubtype === 'png'
          ? '.png'
          : mimeSubtype === 'webp'
          ? '.webp'
          : '.jpg';

      let targetPath = resolvedPath;
      if (mode === 'copy') {
        const stem = path.basename(resolvedPath, origExt);
        let candidate = path.join(parentDir, `${stem}_edited${outExt}`);
        let counter = 2;
        while (fs.existsSync(candidate) && counter < 9999) {
          candidate = path.join(parentDir, `${stem}_edited_${counter}${outExt}`);
          counter += 1;
        }
        targetPath = path.resolve(candidate);
        if (!isPathInsideAllowedPhotoRoots(targetPath, false)) {
          return res.status(403).json({ success: false, message: 'مسار الحفظ الجديد غير مسموح به' });
        }
      }

      const tmpPath = path.join(parentDir, `.nexus_tmp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${outExt}`);
      fs.writeFileSync(tmpPath, rawBytes);
      fs.renameSync(tmpPath, targetPath);

      const finalTargetMs = dateMode === 'preserve_original' ? origModifiedMs : Date.now();
      if (dateMode === 'preserve_original') {
        applyAllFileTimestampsServer(targetPath, origModifiedMs, {
          createdMs: origCreatedMs,
          accessedMs: origAccessedMs,
        });
      } else {
        applyAllFileTimestampsServer(targetPath, finalTargetMs);
      }

      const savedStat = fs.statSync(targetPath);
      const dims = readImageDimensionsFastServer(targetPath);
      const sizeBytes = savedStat.size;
      const sizeLabel =
        sizeBytes >= 1024 * 1024
          ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`
          : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
      const d = new Date(savedStat.mtimeMs);
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateTaken = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

      return res.json({
        success: true,
        mode,
        dateMode,
        savedPath: targetPath,
        fileName: path.basename(targetPath),
        folderName: path.basename(parentDir),
        url: `/api/local-file?path=${encodeURIComponent(targetPath)}&v=${Date.now()}`,
        fileSize: sizeLabel,
        sizeBytes,
        width: dims?.width || 0,
        height: dims?.height || 0,
        dateTaken,
        createdMs: Math.round(savedStat.birthtimeMs || finalTargetMs),
        modifiedMs: Math.round(savedStat.mtimeMs),
      });
    } catch (err) {
      console.error('Error in /api/photo-save-edit:', err);
      return res.status(500).json({ success: false, message: 'تعذر حفظ تعديلات الصورة' });
    }
  });

  // Media Probe Endpoint (duration & resolution via ffmpeg for live-transcoded streams)
  app.get('/api/media-probe', async (req, res) => {
    try {
      const rawPath = req.query.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.json({ duration: 0, durationSec: 0, width: 0, height: 0 });
      }
      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath) {
        return res.json({ duration: 0, durationSec: 0, width: 0, height: 0 });
      }
      const info = await probeMediaFile(resolvedPath);
      return res.json({ ...info, durationSec: info.duration });
    } catch {
      return res.json({ duration: 0, durationSec: 0, width: 0, height: 0 });
    }
  });

  const activeVideoStreamProcs = new Set<ReturnType<typeof spawn>>();
  const killAllActiveVideoStreamProcs = () => {
    for (const proc of Array.from(activeVideoStreamProcs)) {
      activeVideoStreamProcs.delete(proc);
      try {
        proc.kill('SIGKILL');
      } catch {
        // ignore
      }
    }
  };

  app.post('/api/stop-media-streams', (_req, res) => {
    killAllActiveVideoStreamProcs();
    res.json({ ok: true });
  });

  // ==================== Album Media Recycle Bin & Lossless/Studio Video Editor API ====================
  const EDITABLE_VIDEO_EXTS = new Set([
    '.mp4', '.mov', '.m4v', '.mkv', '.webm', '.avi', '.wmv', '.flv', '.ts', '.mts', '.m2ts', '.3gp', '.mpg', '.mpeg', '.ogv',
  ]);

  const sleepMs = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  const moveFileToSystemTrashServer = async (resolvedPath: string): Promise<void> => {
    const moveOnce = async (): Promise<void> => {
      if (process.platform === 'win32') {
        await new Promise<void>((resolve, reject) => {
          const ps = spawn(
            'powershell.exe',
            [
              '-NoProfile',
              '-NonInteractive',
              '-Command',
              "Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($env:NEXUS_TRASH_TARGET, 'OnlyErrorDialogs', 'SendToRecycleBin')",
            ],
            {
              ...WIN_HIDDEN_SPAWN,
              shell: false,
              env: { ...process.env, NEXUS_TRASH_TARGET: resolvedPath },
              stdio: ['ignore', 'ignore', 'pipe'],
            }
          );
          let errText = '';
          ps.stderr.on('data', (chunk) => {
            errText += chunk.toString('utf-8');
          });
          ps.on('error', (err) => reject(err));
          ps.on('close', (code) => {
            if (code === 0 && !fs.existsSync(resolvedPath)) {
              resolve();
            } else {
              reject(new Error(errText.trim() || `Recycle Bin exit code ${code}`));
            }
          });
        });
        return;
      }

      if (process.platform === 'darwin') {
        const trashDir = path.join(os.homedir(), '.Trash');
        fs.mkdirSync(trashDir, { recursive: true });
        const ext = path.extname(resolvedPath);
        const stem = path.basename(resolvedPath, ext);
        let dest = path.join(trashDir, `${stem}${ext}`);
        let counter = 2;
        while (fs.existsSync(dest) && counter < 9999) {
          dest = path.join(trashDir, `${stem}_${counter}${ext}`);
          counter += 1;
        }
        try {
          fs.renameSync(resolvedPath, dest);
        } catch (err: any) {
          if (err?.code === 'EXDEV') {
            fs.copyFileSync(resolvedPath, dest);
            fs.unlinkSync(resolvedPath);
          } else {
            throw err;
          }
        }
        return;
      }

      // Linux / Freedesktop.org Trash specification
      const xdgDataHome = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
      const trashFilesDir = path.join(xdgDataHome, 'Trash', 'files');
      const trashInfoDir = path.join(xdgDataHome, 'Trash', 'info');
      fs.mkdirSync(trashFilesDir, { recursive: true });
      fs.mkdirSync(trashInfoDir, { recursive: true });

      const ext = path.extname(resolvedPath);
      const stem = path.basename(resolvedPath, ext);
      let trashName = `${stem}${ext}`;
      let destFile = path.join(trashFilesDir, trashName);
      let counter = 2;
      while (fs.existsSync(destFile) && counter < 9999) {
        trashName = `${stem}_${counter}${ext}`;
        destFile = path.join(trashFilesDir, trashName);
        counter += 1;
      }
      const infoPath = path.join(trashInfoDir, `${trashName}.trashinfo`);
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const deletionDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      const encodedOrig = resolvedPath
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      fs.writeFileSync(
        infoPath,
        `[Trash Info]\nPath=${encodedOrig}\nDeletionDate=${deletionDate}\n`,
        'utf-8'
      );
      try {
        fs.renameSync(resolvedPath, destFile);
      } catch (err: any) {
        if (err?.code === 'EXDEV') {
          fs.copyFileSync(resolvedPath, destFile);
          fs.unlinkSync(resolvedPath);
        } else {
          try {
            fs.unlinkSync(infoPath);
          } catch {}
          throw err;
        }
      }
    };

    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        await moveOnce();
        return;
      } catch (err) {
        lastErr = err;
        await sleepMs(180 * (attempt + 1));
      }
    }
    throw lastErr || new Error('Failed to move file to Recycle Bin');
  };

  app.post('/api/media-trash', async (req, res) => {
    try {
      const rawPath = req.body?.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).json({ success: false, message: 'مسار الملف غير صالح' });
      }
      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath || !fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
        return res.status(404).json({ success: false, message: 'الملف غير موجود على القرص' });
      }
      const ext = path.extname(resolvedPath).toLowerCase();
      if (
        (!EDITABLE_PHOTO_EXTS.has(ext) && !EDITABLE_VIDEO_EXTS.has(ext)) ||
        !isPathInsideAllowedPhotoRoots(resolvedPath, false)
      ) {
        return res.status(403).json({
          success: false,
          message: 'غير مسموح بنقل ملفات خارج مجلدات الوسائط المرتبطة إلى سلة المهملات',
        });
      }

      // Release active server-side video streams before moving file to Recycle Bin (prevents Windows EBUSY)
      if (EDITABLE_VIDEO_EXTS.has(ext)) {
        killAllActiveVideoStreamProcs();
        await sleepMs(120);
      }

      await moveFileToSystemTrashServer(resolvedPath);
      return res.json({
        success: true,
        trashedPath: resolvedPath,
        message: 'تم نقل الملف إلى سلة المهملات',
      });
    } catch (err) {
      console.error('Error in /api/media-trash:', err);
      return res.status(500).json({
        success: false,
        message: 'تعذر نقل الملف إلى سلة المهملات، تأكد من عدم استخدامه في برنامج آخر',
      });
    }
  });

  app.post('/api/video-save-edit', async (req, res) => {
    let tmpPath = '';
    try {
      const rawPath = req.body?.path;
      const mode = req.body?.mode === 'copy' ? 'copy' : 'overwrite';
      const dateMode = req.body?.dateMode === 'today' ? 'today' : 'preserve_original';
      const startTime = Number(req.body?.startTime ?? 0);
      const endTime = Number(req.body?.endTime ?? 0);
      const speed = Number(req.body?.speed ?? 1);
      const rawCrop = req.body?.crop && typeof req.body.crop === 'object' ? req.body.crop : null;
      const rotation = Number(req.body?.rotation ?? 0);
      const flipH = Boolean(req.body?.flipH);
      const muteAudio = Boolean(req.body?.muteAudio);
      const preciseTrim = Boolean(req.body?.preciseTrim);

      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).json({ success: false, message: 'مسار الفيديو غير صالح' });
      }
      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath || !fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
        return res.status(404).json({ success: false, message: 'ملف الفيديو الأصلي غير موجود' });
      }
      const origExt = path.extname(resolvedPath).toLowerCase();
      if (!EDITABLE_VIDEO_EXTS.has(origExt) || !isPathInsideAllowedPhotoRoots(resolvedPath, false)) {
        return res.status(403).json({
          success: false,
          message: 'غير مسموح بتعديل الفيديوهات خارج مجلدات الوسائط المرتبطة',
        });
      }

      const probe = await probeMediaFile(resolvedPath);
      const safeDur = probe.duration > 0 ? probe.duration : Math.max(0, endTime);
      const safeStart = Math.max(0, Number.isFinite(startTime) ? startTime : 0);
      const safeEnd =
        Number.isFinite(endTime) && endTime > safeStart
          ? safeDur > 0
            ? Math.min(safeDur, endTime)
            : endTime
          : safeDur;
      if (safeEnd <= safeStart + 0.05) {
        return res.status(400).json({ success: false, message: 'مدة قص الفيديو يجب أن تكون أكبر من 0.1 ثانية' });
      }
      const safeSpeed = Math.max(0.25, Math.min(4, Number.isFinite(speed) ? speed : 1));
      const cleanCrop = rawCrop
        ? {
            x: Number(rawCrop.x) || 0,
            y: Number(rawCrop.y) || 0,
            width: Number(rawCrop.width) || 1,
            height: Number(rawCrop.height) || 1,
          }
        : { x: 0, y: 0, width: 1, height: 1 };

      const origStat = fs.statSync(resolvedPath);
      const origCreatedMs = origStat.birthtimeMs || origStat.ctimeMs || origStat.mtimeMs;
      const origModifiedMs = origStat.mtimeMs;
      const origAccessedMs = origStat.atimeMs;

      const parentDir = path.dirname(resolvedPath);
      const outExt = origExt || '.mp4';
      let targetPath = resolvedPath;
      if (mode === 'copy') {
        const stem = path.basename(resolvedPath, origExt);
        let candidate = path.join(parentDir, `${stem}_edited${outExt}`);
        let counter = 2;
        while (fs.existsSync(candidate) && counter < 9999) {
          candidate = path.join(parentDir, `${stem}_edited_${counter}${outExt}`);
          counter += 1;
        }
        targetPath = path.resolve(candidate);
        if (!isPathInsideAllowedPhotoRoots(targetPath, false)) {
          return res.status(403).json({ success: false, message: 'مسار حفظ الفيديو الجديد غير مسموح به' });
        }
      }

      tmpPath = path.join(
        parentDir,
        `.nexus_vid_tmp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${outExt}`
      );

      const { args, isStreamCopy } = buildVideoEditFfmpegArgs({
        inputPath: resolvedPath,
        outputPath: tmpPath,
        startTime: safeStart,
        endTime: safeEnd,
        duration: safeDur,
        speed: safeSpeed,
        crop: cleanCrop,
        rotation,
        flipH,
        muteAudio,
        preciseTrim,
        sourceWidth: probe.width,
        sourceHeight: probe.height,
        hasAudio: probe.hasAudio,
        outputExt: outExt,
      });

      await new Promise<void>((resolve, reject) => {
        const ff = spawn('ffmpeg', args, {
          ...WIN_HIDDEN_SPAWN,
          shell: false,
          stdio: ['ignore', 'ignore', 'pipe'],
        });
        let stderrLog = '';
        const timer = setTimeout(() => {
          try {
            ff.kill('SIGKILL');
          } catch {}
          reject(new Error('انتهت المهلة الزمنية أثناء معالجة الفيديو'));
        }, 10 * 60 * 1000);
        ff.stderr.on('data', (chunk) => {
          stderrLog += chunk.toString('utf-8');
          if (stderrLog.length > 4000) stderrLog = stderrLog.slice(-4000);
        });
        ff.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
        ff.on('close', (code) => {
          clearTimeout(timer);
          if (code === 0 && fs.existsSync(tmpPath) && fs.statSync(tmpPath).size > 0) {
            resolve();
          } else {
            reject(new Error(stderrLog.trim() || `FFmpeg exited with code ${code}`));
          }
        });
      });

      if (mode === 'overwrite') {
        killAllActiveVideoStreamProcs();
        let replaced = false;
        let replaceErr: unknown = null;
        for (let attempt = 0; attempt < 5; attempt += 1) {
          try {
            fs.renameSync(tmpPath, targetPath);
            replaced = true;
            break;
          } catch (err) {
            replaceErr = err;
            await sleepMs(180 * (attempt + 1));
          }
        }
        if (!replaced) {
          throw replaceErr || new Error('تعذر استبدال ملف الفيديو الأصلي');
        }
      } else {
        fs.renameSync(tmpPath, targetPath);
      }
      tmpPath = '';

      const finalTargetMs = dateMode === 'preserve_original' ? origModifiedMs : Date.now();
      if (dateMode === 'preserve_original') {
        applyAllFileTimestampsServer(targetPath, origModifiedMs, {
          createdMs: origCreatedMs,
          accessedMs: origAccessedMs,
        });
      } else {
        applyAllFileTimestampsServer(targetPath, finalTargetMs);
      }

      const savedStat = fs.statSync(targetPath);
      const savedProbe = await probeMediaFile(targetPath);
      const sizeBytes = savedStat.size;
      const sizeLabel =
        sizeBytes >= 1024 * 1024
          ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`
          : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
      const d = new Date(savedStat.mtimeMs);
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateTaken = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

      const cacheBust = Date.now();
      return res.json({
        success: true,
        mode,
        dateMode,
        isStreamCopy,
        savedPath: targetPath,
        fileName: path.basename(targetPath),
        folderName: path.basename(parentDir),
        url: `/api/local-file?path=${encodeURIComponent(targetPath)}&v=${cacheBust}`,
        thumbnailUrl: `/api/video-frame?path=${encodeURIComponent(targetPath)}&time=1&w=420&v=${cacheBust}`,
        fileSize: sizeLabel,
        sizeBytes,
        width: savedProbe.width || probe.width || 0,
        height: savedProbe.height || probe.height || 0,
        durationSec: Math.round(savedProbe.duration * 10) / 10,
        dateTaken,
        createdMs: Math.round(savedStat.birthtimeMs || finalTargetMs),
        modifiedMs: Math.round(savedStat.mtimeMs),
      });
    } catch (err) {
      if (tmpPath && fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {}
      }
      console.error('Error in /api/video-save-edit:', err);
      return res.status(500).json({
        success: false,
        message: 'تعذر حفظ تعديلات الفيديو، تأكد من توفر FFmpeg وعدم استخدام الملف في برنامج آخر',
      });
    }
  });

  // Universal Live Remux / H.264 Transcode Fallback for MKV / HEVC / AVI / WMV / FLV / TS / MPG / RMVB / 3GP / AC3 / DTS
  app.get('/api/stream-video-transcode', (req, res) => {
    try {
      const rawPath = req.query.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).send('Missing path');
      }
      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath) {
        return res.status(404).send('File not found');
      }

      // Kill any stale previous video transcode stream so only one video stream runs at a time
      killAllActiveVideoStreamProcs();

      const ext = path.extname(resolvedPath).toLowerCase();
      const requestedMode = req.query.mode === 'remux' ? 'remux' : req.query.mode === 'transcode' ? 'transcode' : 'auto';
      const mustTranscodeVideo = requestedMode === 'transcode' || TRANSCODE_VIDEO_EXTS.has(ext);
      const startSec = Number(req.query.start || 0);

      res.writeHead(200, {
        'Content-Type': 'video/mp4',
        'Cache-Control': 'no-cache',
      });

      const args: string[] = ['-nostdin', '-hide_banner', '-loglevel', 'error'];
      if (Number.isFinite(startSec) && startSec > 0.25) {
        args.push('-ss', String(startSec));
      }
      args.push('-i', resolvedPath, '-map', '0:v:0?', '-map', '0:a:0?');

      if (mustTranscodeVideo) {
        args.push(
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-tune',
          'zerolatency',
          '-crf',
          '23',
          '-pix_fmt',
          'yuv420p'
        );
      } else {
        args.push('-c:v', 'copy');
      }

      args.push(
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-ac',
        '2',
        '-f',
        'mp4',
        '-movflags',
        'frag_keyframe+empty_moov+default_base_moof',
        'pipe:1'
      );

      const ff = spawn('ffmpeg', args, {
        ...WIN_HIDDEN_SPAWN,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      activeVideoStreamProcs.add(ff);

      const cleanupProc = () => {
        activeVideoStreamProcs.delete(ff);
        try {
          ff.kill('SIGKILL');
        } catch {}
      };

      ff.stdout.pipe(res);
      res.on('close', () => {
        if (!res.writableEnded) {
          cleanupProc();
        } else {
          activeVideoStreamProcs.delete(ff);
        }
      });
      ff.on('exit', () => {
        activeVideoStreamProcs.delete(ff);
      });
      ff.on('error', () => {
        activeVideoStreamProcs.delete(ff);
        if (!res.headersSent) res.status(500).end();
      });
    } catch {
      if (!res.headersSent) res.status(500).end();
    }
  });

  // Upload incompatible browser-selected video/image blob to temp cache so ffmpeg can transcode/convert it
  app.post('/api/transcode-upload', express.raw({ type: '*/*', limit: '600mb' }), async (req, res) => {
    try {
      ensureDir(TEMP_UPLOAD_DIR);
      const rawName = typeof req.query.name === 'string' ? req.query.name : 'media.bin';
      const safeExt = path.extname(rawName).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
      const tempId = `temp://${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`;
      const diskPath = path.join(TEMP_UPLOAD_DIR, tempId.replace('temp://', ''));
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      fs.writeFileSync(diskPath, buf);
      // Cap temp media registry to avoid unbounded disk/memory growth
      while (tempMediaRegistry.size >= 20) {
        const oldestKey = tempMediaRegistry.keys().next().value;
        if (!oldestKey) break;
        const oldestDiskPath = tempMediaRegistry.get(oldestKey);
        tempMediaRegistry.delete(oldestKey);
        if (oldestDiskPath && fs.existsSync(oldestDiskPath)) {
          try {
            fs.unlinkSync(oldestDiskPath);
          } catch {
            // ignore cleanup warning
          }
        }
      }
      tempMediaRegistry.set(tempId, diskPath);
      const info = await probeMediaFile(diskPath);
      return res.json({
        tempPath: tempId,
        duration: info.duration,
        durationSec: info.duration,
        width: info.width,
        height: info.height,
        probe: { ...info, durationSec: info.duration },
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Upload failed' });
    }
  });

  // Universal Image Format Converter via ffmpeg (TIFF, HEIC, HEIF, BMP, RAW, etc. -> high-quality JPEG)
  app.get('/api/image-convert', (req, res) => {
    try {
      const rawPath = req.query.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).send('Missing path');
      }
      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath) {
        return res.status(404).send('File not found');
      }

      const cached = convertedImageCache.get(resolvedPath);
      if (cached) {
        res.writeHead(200, {
          'Content-Type': 'image/jpeg',
          'Content-Length': cached.length,
          'Cache-Control': 'public, max-age=86400',
        });
        return res.end(cached);
      }

      const ff = spawn(
        'ffmpeg',
        ['-nostdin', '-hide_banner', '-loglevel', 'error', '-i', resolvedPath, '-frames:v', '1', '-f', 'image2', '-vcodec', 'mjpeg', '-q:v', '3', 'pipe:1'],
        { ...WIN_HIDDEN_SPAWN, stdio: ['ignore', 'pipe', 'pipe'] }
      );
      const chunks: Buffer[] = [];
      ff.stdout.on('data', (c: Buffer) => chunks.push(c));
      ff.on('close', (code) => {
        const out = Buffer.concat(chunks);
        if (code === 0 && out.length > 0) {
          if (convertedImageCache.size >= 40) {
            const firstKey = convertedImageCache.keys().next().value;
            if (firstKey) convertedImageCache.delete(firstKey);
          }
          convertedImageCache.set(resolvedPath, out);
          res.writeHead(200, {
            'Content-Type': 'image/jpeg',
            'Content-Length': out.length,
            'Cache-Control': 'public, max-age=86400',
          });
          return res.end(out);
        }
        return res.status(415).send('Unsupported image format');
      });
      ff.on('error', () => {
        if (!res.headersSent) res.status(500).end();
      });
    } catch {
      if (!res.headersSent) res.status(500).end();
    }
  });

  // Fast Resume-Frame & Album Thumbnail Extractor via ffmpeg with disk cache & concurrency queue
  const videoFrameCache = new Map<string, Buffer>();
  const videoDimsCache = new Map<string, { width: number; height: number; aspectRatio: number }>();
  const audioCoverCache = new Map<string, { buf: Buffer; mime: string } | null>();

  let activeFfmpegJobs = 0;
  const MAX_CONCURRENT_FFMPEG = 3;
  const ffmpegWaitQueue: Array<() => void> = [];

  const withFfmpegSlot = async <T,>(fn: () => Promise<T>): Promise<T> => {
    if (activeFfmpegJobs >= MAX_CONCURRENT_FFMPEG) {
      await new Promise<void>((resolve) => ffmpegWaitQueue.push(resolve));
    }
    activeFfmpegJobs++;
    try {
      return await fn();
    } finally {
      activeFfmpegJobs--;
      const next = ffmpegWaitQueue.shift();
      if (next) next();
    }
  };

  const getThumbCacheDir = (): string => {
    const dir = path.join(getActiveComputerVaultDir(), '.thumb_cache');
    try {
      ensureDir(dir);
    } catch {
      const tmpFallback = path.join(os.tmpdir(), 'nexus_thumb_cache');
      ensureDir(tmpFallback);
      return tmpFallback;
    }
    return dir;
  };

  const runFfmpegVideoFrame = (
    filePath: string,
    seekSec: number,
    targetWidth = 960
  ): Promise<Buffer | null> => {
    const safeWidth = Math.max(160, Math.min(1280, Math.round(targetWidth || 960)));
    return withFfmpegSlot(
      () =>
        new Promise((resolve) => {
          const args = ['-nostdin', '-hide_banner', '-loglevel', 'error'];
          if (seekSec > 0) {
            args.push('-ss', String(seekSec));
          }
          args.push(
            '-i',
            filePath,
            '-frames:v',
            '1',
            '-vf',
            `scale='min(${safeWidth},iw)':-2`,
            '-f',
            'image2',
            '-vcodec',
            'mjpeg',
            '-q:v',
            safeWidth <= 480 ? '6' : '4',
            'pipe:1'
          );
          const ff = spawn('ffmpeg', args, {
            ...WIN_HIDDEN_SPAWN,
            stdio: ['ignore', 'pipe', 'pipe'],
          });
          const chunks: Buffer[] = [];
          const timer = setTimeout(() => {
            try {
              ff.kill('SIGKILL');
            } catch {}
            resolve(null);
          }, 9000);
          ff.stdout.on('data', (c: Buffer) => chunks.push(c));
          ff.on('close', (code) => {
            clearTimeout(timer);
            const out = Buffer.concat(chunks);
            resolve(code === 0 && out.length > 0 ? out : null);
          });
          ff.on('error', () => {
            clearTimeout(timer);
            resolve(null);
          });
        })
    );
  };

  app.get('/api/video-frame', async (req, res) => {
    try {
      const cors = checkTrustedLocalCors(req);
      if (!cors.allowed) {
        return res.status(403).send('Forbidden origin');
      }
      const rawPath = req.query.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).send('Missing path');
      }
      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath) {
        return res.status(404).send('File not found');
      }
      if (!isPathInsideAllowedLocalRoots(resolvedPath, true)) {
        return res.status(403).send('Access denied outside linked folders');
      }
      const rawTime = Number(req.query.time || 0);
      const safeSec = Number.isFinite(rawTime) && rawTime > 0 ? Math.round(rawTime * 10) / 10 : 0;
      const rawW = Number(req.query.w || 960);
      const safeW = Number.isFinite(rawW) && rawW > 0 ? Math.max(160, Math.min(1280, Math.round(rawW))) : 960;
      let mtimeKey = 0;
      let sizeKey = 0;
      try {
        const st = fs.statSync(resolvedPath);
        mtimeKey = Math.floor(st.mtimeMs);
        sizeKey = st.size;
      } catch {}
      const cacheKey = `${resolvedPath}::${safeSec}::${safeW}::${mtimeKey}::${sizeKey}`;

      const cached = videoFrameCache.get(cacheKey);
      if (cached) {
        res.writeHead(200, {
          'Content-Type': 'image/jpeg',
          'Content-Length': cached.length,
          'Cache-Control': 'public, max-age=86400',
        });
        return res.end(cached);
      }

      const diskHash = crypto.createHash('md5').update(cacheKey).digest('hex');
      const diskPath = path.join(getThumbCacheDir(), `vf_${diskHash}.jpg`);
      if (fs.existsSync(diskPath)) {
        try {
          const diskBuf = fs.readFileSync(diskPath);
          if (diskBuf.length > 0) {
            if (videoFrameCache.size >= 80) {
              const firstKey = videoFrameCache.keys().next().value;
              if (firstKey) videoFrameCache.delete(firstKey);
            }
            videoFrameCache.set(cacheKey, diskBuf);
            res.writeHead(200, {
              'Content-Type': 'image/jpeg',
              'Content-Length': diskBuf.length,
              'Cache-Control': 'public, max-age=86400',
            });
            return res.end(diskBuf);
          }
        } catch {}
      }

      let frameBuf = await runFfmpegVideoFrame(resolvedPath, safeSec, safeW);
      if (!frameBuf && safeSec > 0) {
        frameBuf = await runFfmpegVideoFrame(resolvedPath, 0, safeW);
      }
      if (frameBuf && frameBuf.length > 0) {
        if (videoFrameCache.size >= 80) {
          const firstKey = videoFrameCache.keys().next().value;
          if (firstKey) videoFrameCache.delete(firstKey);
        }
        videoFrameCache.set(cacheKey, frameBuf);
        try {
          fs.writeFileSync(diskPath, frameBuf);
        } catch {}
        res.writeHead(200, {
          'Content-Type': 'image/jpeg',
          'Content-Length': frameBuf.length,
          'Cache-Control': 'public, max-age=86400',
        });
        return res.end(frameBuf);
      }
      return res.status(415).send('Unable to extract video frame');
    } catch {
      if (!res.headersSent) res.status(500).end();
    }
  });

  // Fast resized JPEG thumbnail endpoint for Album photo grid (eliminates 404 fallback in web/dev mode)
  app.get('/api/image-thumb', async (req, res) => {
    try {
      const cors = checkTrustedLocalCors(req);
      if (!cors.allowed) {
        return res.status(403).send('Forbidden origin');
      }
      const rawPath = req.query.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).send('Missing path');
      }
      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath || !fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
        return res.status(404).send('File not found');
      }
      if (!isPathInsideAllowedLocalRoots(resolvedPath, true)) {
        return res.status(403).send('Access denied outside linked folders');
      }
      const rawW = Number(req.query.w || 420);
      const safeW = Number.isFinite(rawW) && rawW > 0 ? Math.max(160, Math.min(1280, Math.round(rawW))) : 420;
      const st = fs.statSync(resolvedPath);
      const cacheKey = `imgthumb::${resolvedPath}::${safeW}::${Math.floor(st.mtimeMs)}::${st.size}`;
      const cached = videoFrameCache.get(cacheKey);
      if (cached) {
        res.writeHead(200, {
          'Content-Type': 'image/jpeg',
          'Content-Length': cached.length,
          'Cache-Control': 'public, max-age=86400',
        });
        return res.end(cached);
      }
      const thumbBuf = await runFfmpegVideoFrame(resolvedPath, 0, safeW);
      if (thumbBuf && thumbBuf.length > 0) {
        if (videoFrameCache.size >= 80) {
          const firstKey = videoFrameCache.keys().next().value;
          if (firstKey) videoFrameCache.delete(firstKey);
        }
        videoFrameCache.set(cacheKey, thumbBuf);
        res.writeHead(200, {
          'Content-Type': 'image/jpeg',
          'Content-Length': thumbBuf.length,
          'Cache-Control': 'public, max-age=86400',
        });
        return res.end(thumbBuf);
      }
      return res.sendFile(resolvedPath);
    } catch {
      if (!res.headersSent) res.status(500).end();
    }
  });

  // Fast batch dimensions endpoint for Album justified gallery (zero reflow lag)
  const probeVideoDimsFast = (filePath: string): Promise<{ width: number; height: number } | null> => {
    return withFfmpegSlot(
      () =>
        new Promise((resolve) => {
          const ff = spawn(
            'ffprobe',
            [
              '-v',
              'error',
              '-select_streams',
              'v:0',
              '-show_entries',
              'stream=width,height:stream_side_data=rotation',
              '-of',
              'json',
              filePath,
            ],
            { ...WIN_HIDDEN_SPAWN, stdio: ['ignore', 'pipe', 'pipe'] }
          );
          let out = '';
          const timer = setTimeout(() => {
            try {
              ff.kill('SIGKILL');
            } catch {}
            resolve(null);
          }, 5000);
          ff.stdout.on('data', (c: Buffer) => {
            out += c.toString();
          });
          ff.on('close', () => {
            clearTimeout(timer);
            try {
              const parsed = JSON.parse(out);
              const stream = parsed?.streams?.[0];
              let w = Number(stream?.width || 0);
              let h = Number(stream?.height || 0);
              const rot = Math.abs(
                Number(stream?.side_data_list?.[0]?.rotation || 0)
              );
              if (rot === 90 || rot === 270) {
                [w, h] = [h, w];
              }
              resolve(w > 0 && h > 0 ? { width: w, height: h } : null);
            } catch {
              resolve(null);
            }
          });
          ff.on('error', () => {
            clearTimeout(timer);
            resolve(null);
          });
        })
    );
  };

  app.post('/api/media-dims', async (req, res) => {
    try {
      const rawPaths = Array.isArray(req.body?.paths) ? req.body.paths.slice(0, 120) : [];
      const dims: Record<string, { width: number; height: number; aspectRatio: number }> = {};

      await Promise.all(
        rawPaths.map(async (rawP: unknown) => {
          if (typeof rawP !== 'string' || !rawP) return;
          const resolved = resolveLocalMediaPath(rawP);
          if (!resolved) return;

          const cached = videoDimsCache.get(resolved);
          if (cached) {
            dims[rawP] = cached;
            return;
          }

          const ext = path.extname(resolved).toLowerCase();
          let found: { width: number; height: number } | null = null;
          if (IMAGE_EXTS.has(ext)) {
            found = readImageDimensionsFastServer(resolved);
          } else if (VIDEO_EXTS.has(ext)) {
            found = await probeVideoDimsFast(resolved);
          }

          if (found && found.width > 0 && found.height > 0) {
            const entry = {
              width: found.width,
              height: found.height,
              aspectRatio: Number((found.width / found.height).toFixed(4)),
            };
            if (videoDimsCache.size >= 4000) {
              const firstKey = videoDimsCache.keys().next().value;
              if (firstKey) videoDimsCache.delete(firstKey);
            }
            videoDimsCache.set(resolved, entry);
            dims[rawP] = entry;
          }
        })
      );

      return res.json({ dims });
    } catch {
      return res.json({ dims: {} });
    }
  });

  // Automatic FFmpeg audio transcoding endpoint (for WMA, MKA, AIFF, Opus, or broken-container MP3s)
  app.get('/api/stream-audio-transcode', (req, res) => {
    try {
      const cors = checkTrustedLocalCors(req);
      if (!cors.allowed) {
        return res.status(403).send('Forbidden origin');
      }
      const rawPath = req.query.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).send('Missing path');
      }
      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath) {
        return res.status(404).send('File not found');
      }
      if (!isPathInsideAllowedLocalRoots(resolvedPath, true)) {
        return res.status(403).send('Access denied outside linked folders');
      }
      const startSec = Number(req.query.start) || 0;
      const args: string[] = ['-nostdin', '-hide_banner', '-loglevel', 'error'];
      if (startSec > 0.25) {
        args.push('-ss', startSec.toFixed(2));
      }
      args.push(
        '-i',
        resolvedPath,
        '-vn',
        '-map',
        '0:a:0?',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        '-ac',
        '2',
        '-f',
        'mp3',
        'pipe:1'
      );

      res.writeHead(200, {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-cache',
        ...cors.headers,
      });

      const ff = spawn('ffmpeg', args, { ...WIN_HIDDEN_SPAWN, stdio: ['ignore', 'pipe', 'pipe'] });
      ff.stdout.pipe(res);
      const cleanup = () => {
        try {
          ff.kill('SIGKILL');
        } catch {}
      };
      req.on('close', cleanup);
      ff.on('error', () => {
        if (!res.headersSent) res.status(500).end();
      });
    } catch {
      if (!res.headersSent) res.status(500).end();
    }
  });

  const detectEmbeddedImageMime = (buf: Buffer): string | null => {
    if (!buf || buf.length < 64) return null;
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
    if (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return 'image/webp';
    }
    return null;
  };

  const extractMp4CovrFromBuf = (buf: Buffer): { buf: Buffer; mime: string } | null => {
    const covrSig = Buffer.from('covr', 'ascii');
    const dataSig = Buffer.from('data', 'ascii');
    let idx = 0;
    while (idx < buf.length) {
      const pos = buf.indexOf(covrSig, idx);
      if (pos < 4 || pos + 16 > buf.length) break;
      const boxSize = buf.readUInt32BE(pos - 4);
      const boxEnd =
        boxSize >= 16 ? Math.min(buf.length, pos - 4 + boxSize) : Math.min(buf.length, pos + 2 * 1024 * 1024);
      const dataPos = buf.indexOf(dataSig, pos + 4);
      if (dataPos >= 4 && dataPos + 12 < boxEnd) {
        const dataSize = buf.readUInt32BE(dataPos - 4);
        const payloadStart = dataPos + 12;
        const payloadEnd = dataSize > 16 ? Math.min(boxEnd, dataPos - 4 + dataSize) : boxEnd;
        if (payloadEnd > payloadStart + 64) {
          const imgBuf = Buffer.from(buf.subarray(payloadStart, payloadEnd));
          const mime = detectEmbeddedImageMime(imgBuf);
          if (mime) return { buf: imgBuf, mime };
        }
      }
      idx = pos + 4;
    }
    return null;
  };

  const extractFlacPictureBlock = (block: Buffer): { buf: Buffer; mime: string } | null => {
    try {
      if (block.length < 32) return null;
      let pos = 4;
      const mimeLen = block.readUInt32BE(pos);
      pos += 4;
      if (pos + mimeLen + 4 > block.length) return null;
      const rawMime = block.toString('ascii', pos, pos + mimeLen).trim().toLowerCase();
      pos += mimeLen;
      const descLen = block.readUInt32BE(pos);
      pos += 4 + descLen + 16;
      if (pos + 4 > block.length) return null;
      const picLen = block.readUInt32BE(pos);
      pos += 4;
      if (picLen > 64 && pos + picLen <= block.length) {
        const imgBuf = Buffer.from(block.subarray(pos, pos + picLen));
        const mime = detectEmbeddedImageMime(imgBuf) || (rawMime.includes('png') ? 'image/png' : 'image/jpeg');
        return { buf: imgBuf, mime };
      }
    } catch {}
    return null;
  };

  // Extract embedded album art (MP3 ID3v2.2/2.3/2.4, MP4/M4A covr head+tail, FLAC, Ogg/Opus) without ffmpeg
  const extractAudioCoverFast = (filePath: string): { buf: Buffer; mime: string } | null => {
    try {
      const stat = fs.statSync(filePath);
      if (stat.size < 32) return null;
      const headLen = Math.min(stat.size, 3 * 1024 * 1024);
      const fd = fs.openSync(filePath, 'r');
      const buf = Buffer.alloc(headLen);
      fs.readSync(fd, buf, 0, headLen, 0);

      try {
        const jpgSig = Buffer.from([0xff, 0xd8, 0xff]);
        const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

        // 1. ID3v2 (MP3 / AAC / WAV)
        if (buf.length >= 20 && buf.toString('ascii', 0, 3) === 'ID3') {
          const majorVer = buf[3];
          const flags = buf[5];
          const tagSize =
            ((buf[6] & 0x7f) << 21) |
            ((buf[7] & 0x7f) << 14) |
            ((buf[8] & 0x7f) << 7) |
            (buf[9] & 0x7f);
          const limit = Math.min(buf.length, 10 + tagSize);
          let pos = 10;
          if ((flags & 0x40) !== 0 && pos + 4 <= limit) {
            if (majorVer === 4) {
              const extSize =
                ((buf[pos] & 0x7f) << 21) |
                ((buf[pos + 1] & 0x7f) << 14) |
                ((buf[pos + 2] & 0x7f) << 7) |
                (buf[pos + 3] & 0x7f);
              pos += Math.max(6, extSize);
            } else {
              pos += 4 + buf.readUInt32BE(pos);
            }
          }

          if (majorVer === 2) {
            while (pos + 6 < limit) {
              const frameId = buf.toString('ascii', pos, pos + 3);
              if (!/^[A-Z0-9]{3}$/.test(frameId)) break;
              const frameSize = (buf[pos + 3] << 16) | (buf[pos + 4] << 8) | buf[pos + 5];
              if (frameSize <= 0 || pos + 6 + frameSize > buf.length) break;
              if (frameId === 'PIC') {
                const frameData = buf.subarray(pos + 6, pos + 6 + frameSize);
                const jIdx = frameData.indexOf(jpgSig);
                if (jIdx !== -1 && frameData.length - jIdx > 64) {
                  return { buf: Buffer.from(frameData.subarray(jIdx)), mime: 'image/jpeg' };
                }
                const pIdx = frameData.indexOf(pngSig);
                if (pIdx !== -1 && frameData.length - pIdx > 64) {
                  return { buf: Buffer.from(frameData.subarray(pIdx)), mime: 'image/png' };
                }
              }
              pos += 6 + frameSize;
            }
          } else {
            while (pos + 10 < limit) {
              const frameId = buf.toString('ascii', pos, pos + 4);
              if (!/^[A-Z0-9]{4}$/.test(frameId)) break;
              const frameSize =
                majorVer === 4
                  ? ((buf[pos + 4] & 0x7f) << 21) |
                    ((buf[pos + 5] & 0x7f) << 14) |
                    ((buf[pos + 6] & 0x7f) << 7) |
                    (buf[pos + 7] & 0x7f)
                  : buf.readUInt32BE(pos + 4);
              if (frameSize <= 0 || pos + 10 + frameSize > buf.length) break;
              if (frameId === 'APIC') {
                const frameData = buf.subarray(pos + 10, pos + 10 + frameSize);
                const scanWindow = frameData.subarray(0, Math.min(frameData.length, 256));
                const jIdx = scanWindow.indexOf(jpgSig);
                if (jIdx !== -1 && frameData.length - jIdx > 64) {
                  return { buf: Buffer.from(frameData.subarray(jIdx)), mime: 'image/jpeg' };
                }
                const pIdx = scanWindow.indexOf(pngSig);
                if (pIdx !== -1 && frameData.length - pIdx > 64) {
                  return { buf: Buffer.from(frameData.subarray(pIdx)), mime: 'image/png' };
                }
              }
              pos += 10 + frameSize;
            }
          }

          // Fallback scan inside ID3 tag header
          const id3Slice = buf.subarray(10, limit);
          const jIdx = id3Slice.indexOf(jpgSig);
          if (jIdx !== -1 && id3Slice.length - jIdx > 256) {
            const eoi = id3Slice.indexOf(Buffer.from([0xff, 0xd9]), jIdx + 16);
            const endIdx = eoi !== -1 ? eoi + 2 : id3Slice.length;
            if (endIdx - jIdx > 128) {
              return { buf: Buffer.from(id3Slice.subarray(jIdx, endIdx)), mime: 'image/jpeg' };
            }
          }
          const pIdx = id3Slice.indexOf(pngSig);
          if (pIdx !== -1 && id3Slice.length - pIdx > 256) {
            const iend = id3Slice.indexOf(Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]), pIdx + 16);
            const endIdx = iend !== -1 ? iend + 8 : id3Slice.length;
            if (endIdx - pIdx > 128) {
              return { buf: Buffer.from(id3Slice.subarray(pIdx, endIdx)), mime: 'image/png' };
            }
          }
        }

        // 2. MP4 / M4A (covr atom in head OR tail for moov-at-end files)
        if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
          const headFound = extractMp4CovrFromBuf(buf);
          if (headFound) return headFound;
          if (stat.size > headLen) {
            const tailLen = Math.min(stat.size, 3 * 1024 * 1024);
            const tailBuf = Buffer.alloc(tailLen);
            fs.readSync(fd, tailBuf, 0, tailLen, Math.max(0, stat.size - tailLen));
            const tailFound = extractMp4CovrFromBuf(tailBuf);
            if (tailFound) return tailFound;
          }
        }

        // 3. FLAC (block type 6)
        if (buf.subarray(0, 4).toString('ascii') === 'fLaC') {
          let pos = 4;
          while (pos + 4 <= buf.length) {
            const hdr = buf[pos];
            const isLast = (hdr & 0x80) !== 0;
            const blockType = hdr & 0x7f;
            const blockLen = (buf[pos + 1] << 16) | (buf[pos + 2] << 8) | buf[pos + 3];
            pos += 4;
            if (pos + blockLen > buf.length) break;
            if (blockType === 6) {
              const found = extractFlacPictureBlock(buf.subarray(pos, pos + blockLen));
              if (found) return found;
            }
            pos += blockLen;
            if (isLast) break;
          }
        }

        // 4. Ogg / Opus (base64 METADATA_BLOCK_PICTURE)
        if (buf.subarray(0, 4).toString('ascii') === 'OggS') {
          const marker = Buffer.from('METADATA_BLOCK_PICTURE=', 'ascii');
          const mPos = buf.indexOf(marker);
          if (mPos !== -1 && mPos < 1024 * 1024) {
            const b64Start = mPos + marker.length;
            let b64End = b64Start;
            while (b64End < buf.length) {
              const c = buf[b64End];
              const isB64 =
                (c >= 65 && c <= 90) ||
                (c >= 97 && c <= 122) ||
                (c >= 48 && c <= 57) ||
                c === 43 ||
                c === 47 ||
                c === 61;
              if (!isB64) break;
              b64End++;
            }
            if (b64End - b64Start > 64) {
              const decoded = Buffer.from(buf.toString('ascii', b64Start, b64End), 'base64');
              const found = extractFlacPictureBlock(decoded);
              if (found) return found;
            }
          }
        }
      } finally {
        fs.closeSync(fd);
      }
    } catch {
      // ignore
    }
    return null;
  };

  const extractAudioCoverViaFfmpeg = (filePath: string): Promise<Buffer | null> => {
    return withFfmpegSlot(
      () =>
        new Promise((resolve) => {
          const ff = spawn(
            'ffmpeg',
            [
              '-nostdin',
              '-hide_banner',
              '-loglevel',
              'error',
              '-i',
              filePath,
              '-an',
              '-map',
              '0:v:0',
              '-frames:v',
              '1',
              '-vf',
              "scale='min(480,iw)':-2",
              '-f',
              'image2',
              '-vcodec',
              'mjpeg',
              '-q:v',
              '4',
              'pipe:1',
            ],
            { ...WIN_HIDDEN_SPAWN, stdio: ['ignore', 'pipe', 'pipe'] }
          );
          const chunks: Buffer[] = [];
          const timer = setTimeout(() => {
            try {
              ff.kill('SIGKILL');
            } catch {}
            resolve(null);
          }, 5000);
          ff.stdout.on('data', (c: Buffer) => chunks.push(c));
          ff.on('close', (code) => {
            clearTimeout(timer);
            const out = Buffer.concat(chunks);
            resolve(code === 0 && out.length > 64 ? out : null);
          });
          ff.on('error', () => {
            clearTimeout(timer);
            resolve(null);
          });
        })
    );
  };

  app.get('/api/audio-cover', async (req, res) => {
    try {
      const cors = checkTrustedLocalCors(req);
      if (!cors.allowed) {
        return res.status(403).send('Forbidden origin');
      }
      const rawPath = req.query.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.status(400).send('Missing path');
      }
      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath) {
        return res.status(404).send('Not found');
      }
      if (!isPathInsideAllowedLocalRoots(resolvedPath, true)) {
        return res.status(403).send('Access denied outside linked folders');
      }

      if (audioCoverCache.has(resolvedPath)) {
        const hit = audioCoverCache.get(resolvedPath);
        if (!hit) return res.status(404).end();
        res.writeHead(200, {
          'Content-Type': hit.mime,
          'Content-Length': hit.buf.length,
          'Cache-Control': 'public, max-age=86400',
          ...cors.headers,
        });
        return res.end(hit.buf);
      }

      // 1. Check disk cache
      const diskHash = crypto.createHash('md5').update(resolvedPath).digest('hex');
      const diskPath = path.join(getThumbCacheDir(), `ac2_${diskHash}.bin`);
      if (fs.existsSync(diskPath)) {
        try {
          const diskBuf = fs.readFileSync(diskPath);
          const detected = detectEmbeddedImageMime(diskBuf);
          if (detected) {
            audioCoverCache.set(resolvedPath, { buf: diskBuf, mime: detected });
            res.writeHead(200, {
              'Content-Type': detected,
              'Content-Length': diskBuf.length,
              'Cache-Control': 'public, max-age=86400',
              ...cors.headers,
            });
            return res.end(diskBuf);
          }
        } catch {}
      }

      // 2. Try fast pure-Node extractor (MP3 ID3v2, MP4/M4A covr head+tail, FLAC, Ogg/Opus)
      let cover: { buf: Buffer; mime: string } | null = extractAudioCoverFast(resolvedPath);

      // 3. Try ffmpeg embedded artwork
      if (!cover) {
        const ffBuf = await extractAudioCoverViaFfmpeg(resolvedPath);
        if (ffBuf && ffBuf.length > 64) {
          cover = { buf: ffBuf, mime: 'image/jpeg' };
        }
      }

      // 4. Fallback to matching-stem thumbnail (<track>.jpg/.webp/.png) or folder cover.jpg
      if (!cover) {
        const dir = path.dirname(resolvedPath);
        const stem = path.basename(resolvedPath, path.extname(resolvedPath));
        const candidates = [
          `${stem}.jpg`,
          `${stem}.jpeg`,
          `${stem}.png`,
          `${stem}.webp`,
          'cover.jpg',
          'cover.jpeg',
          'cover.png',
          'cover.webp',
          'folder.jpg',
          'folder.png',
          'front.jpg',
          'album.jpg',
          'Cover.jpg',
          'Folder.jpg',
        ];
        for (const name of candidates) {
          const candidatePath = path.join(dir, name);
          if (fs.existsSync(candidatePath)) {
            try {
              const fileBuf = fs.readFileSync(candidatePath);
              const detected = detectEmbeddedImageMime(fileBuf);
              if (detected) {
                cover = { buf: fileBuf, mime: detected };
                break;
              }
            } catch {}
          }
        }
      }

      if (audioCoverCache.size >= 300) {
        const firstKey = audioCoverCache.keys().next().value;
        if (firstKey) audioCoverCache.delete(firstKey);
      }
      audioCoverCache.set(resolvedPath, cover);

      if (!cover) {
        return res.status(404).end();
      }

      try {
        fs.writeFileSync(diskPath, cover.buf);
      } catch {}

      res.writeHead(200, {
        'Content-Type': cover.mime,
        'Content-Length': cover.buf.length,
        'Cache-Control': 'public, max-age=86400',
        ...cors.headers,
      });
      return res.end(cover.buf);
    } catch {
      if (!res.headersSent) res.status(404).end();
    }
  });

  // Auto-Discover & Extract Embedded / Companion Subtitles for any Local Video or TV Episode
  app.get('/api/video-subtitles', async (req, res) => {
    try {
      const rawPath = req.query.path;
      if (!rawPath || typeof rawPath !== 'string') {
        return res.json({ tracks: [] });
      }

      const resolvedPath = resolveLocalMediaPath(rawPath);
      if (!resolvedPath || !fs.existsSync(resolvedPath)) {
        return res.json({ tracks: [] });
      }

      const stat = fs.statSync(resolvedPath);

      // Fast memory + disk cache keyed by path + mtime + size so reopening videos activates embedded subtitles instantly (<5ms)
      const subCacheKey = crypto
        .createHash('md5')
        .update(`${resolvedPath}|${Math.floor(stat.mtimeMs)}|${stat.size}`)
        .digest('hex');
      const subCacheFile = path.join(getThumbCacheDir(), `subs_v2_${subCacheKey}.json`);
      if (fs.existsSync(subCacheFile)) {
        try {
          const cached = JSON.parse(fs.readFileSync(subCacheFile, 'utf-8'));
          if (Array.isArray(cached?.tracks)) {
            return res.json({ tracks: cached.tracks });
          }
        } catch {
          // ignore corrupt cache and regenerate
        }
      }

      const tracks: {
        id: string;
        label: string;
        lang: string;
        source: 'embedded' | 'companion';
        content: string;
        isDefault?: boolean;
        isForced?: boolean;
      }[] = [];
      const dir = path.dirname(resolvedPath);
      const ext = path.extname(resolvedPath);
      const baseName = path.basename(resolvedPath, ext).toLowerCase();

      // 1. Scan directory AND Subs/Subtitles subdirectories for companion .srt / .vtt / .ass / .sub files
      const dirsToScan = [
        dir,
        path.join(dir, 'Subs'),
        path.join(dir, 'Subtitles'),
        path.join(dir, 'subs'),
        path.join(dir, 'ترجمة'),
      ];
      const epMatch =
        baseName.match(/s(\d{1,2})[\s._-]*e(\d{1,3})/i) ||
        baseName.match(/(?:ep|episode|e|حلقة)[\s._-]*(\d{1,3})/i);

      for (const scanDir of dirsToScan) {
        if (!fs.existsSync(scanDir)) continue;
        try {
          const files = fs.readdirSync(scanDir);
          for (const f of files) {
            const fExt = path.extname(f).toLowerCase();
            if (!['.srt', '.vtt', '.ass', '.ssa', '.sub'].includes(fExt)) continue;
            const fBase = path.basename(f, fExt).toLowerCase();

            const isExactPrefix =
              fBase === baseName ||
              fBase.startsWith(baseName + '.') ||
              fBase.startsWith(baseName + '_') ||
              fBase.startsWith(baseName + ' ') ||
              baseName.startsWith(fBase);
            let isSameEpisode = false;
            if (!isExactPrefix && epMatch) {
              const fEpMatch =
                fBase.match(/s(\d{1,2})[\s._-]*e(\d{1,3})/i) ||
                fBase.match(/(?:ep|episode|e|حلقة)[\s._-]*(\d{1,3})/i);
              if (fEpMatch && fEpMatch[0].toLowerCase() === epMatch[0].toLowerCase()) {
                isSameEpisode = true;
              }
            }

            if (isExactPrefix || isSameEpisode || files.filter((x) => VIDEO_EXTS.has(path.extname(x).toLowerCase())).length === 1) {
              const subFullPath = path.join(scanDir, f);
              const buf = fs.readFileSync(subFullPath);
              let text = new TextDecoder('utf-8').decode(buf);
              if (text.includes('\uFFFD')) {
                try {
                  text = new TextDecoder('windows-1256').decode(buf);
                } catch {}
              }
              text = text.replace(/^\uFEFF/, '');
              const langSuffix =
                fBase.replace(baseName, '').replace(/^[._-\s]+/, '') || 'افتراضية';
              tracks.push({
                id: `comp-${f}`,
                label: `ترجمة مصاحبة (${langSuffix}) — ${f}`,
                lang: /[\u0600-\u06FF]/.test(text.slice(0, 800)) || /ar|ara|عرب/i.test(langSuffix) ? 'ar' : langSuffix,
                source: 'companion',
                content: text,
              });
            }
          }
        } catch {}
      }

      // 2. Fast ffmpeg probe + single-pass multi-track extraction to temp .srt files (reliable on 4GB+ MKV/MP4 & Windows)
      const probedSubStreams: {
        subIndex: number;
        lang: string;
        codec: string;
        title: string;
        isDefault: boolean;
        isForced: boolean;
      }[] = await new Promise((resolve) => {
        let settled = false;
        const finish = (list: typeof probedSubStreams) => {
          if (!settled) {
            settled = true;
            resolve(list);
          }
        };
        try {
          const probeProc = spawn(
            'ffmpeg',
            ['-nostdin', '-hide_banner', '-i', resolvedPath],
            { ...WIN_HIDDEN_SPAWN, stdio: ['ignore', 'ignore', 'pipe'] }
          );
          const errChunks: Buffer[] = [];
          const timer = setTimeout(() => {
            try {
              probeProc.kill('SIGKILL');
            } catch {}
            finish([]);
          }, 4500);
          probeProc.stderr.on('data', (c) => errChunks.push(Buffer.from(c)));
          probeProc.on('error', () => {
            clearTimeout(timer);
            finish([]);
          });
          probeProc.on('close', () => {
            clearTimeout(timer);
            const stderr = Buffer.concat(errChunks).toString('utf-8');
            const lines = stderr.split(/\r?\n/);
            const found: {
              subIndex: number;
              lang: string;
              codec: string;
              title: string;
              isDefault: boolean;
              isForced: boolean;
            }[] = [];
            let subIdx = 0;
            for (let i = 0; i < lines.length; i++) {
              const line = lines[i];
              const m = line.match(/Stream #\d+:\d+(?:\(([^)]+)\))?: Subtitle:\s*([a-zA-Z0-9_+-]+)(.*)/i);
              if (!m) continue;
              const lang = (m[1] || 'und').trim().toLowerCase();
              const codec = (m[2] || '').trim().toLowerCase();
              const rest = m[3] || '';
              const isBitmap = /pgs|dvd_subtitle|vobsub|hdmv_pgs|dvb_subtitle|xsub/i.test(codec);
              const isDefault = /\(default\)/i.test(rest);
              const isForced = /\(forced\)/i.test(rest);
              let title = '';
              // Look ahead up to 4 metadata lines for stream title
              for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
                if (/^\s*Stream #/i.test(lines[j])) break;
                const tm = lines[j].match(/^\s*title\s*:\s*(.+)$/i);
                if (tm) {
                  title = tm[1].trim();
                  break;
                }
              }
              if (!isBitmap) {
                found.push({ subIndex: subIdx, lang, codec, title, isDefault, isForced });
              }
              subIdx++;
            }
            finish(found.slice(0, 8));
          });
        } catch {
          finish([]);
        }
      });

      if (probedSubStreams.length > 0) {
        const tmpDir = path.join(os.tmpdir(), `nexus_subs_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
        const outFiles: { stream: (typeof probedSubStreams)[number]; filePath: string }[] = [];
        try {
          fs.mkdirSync(tmpDir, { recursive: true });
          const ffArgs: string[] = [
            '-nostdin',
            '-hide_banner',
            '-loglevel',
            'error',
            '-i',
            resolvedPath,
          ];
          for (const st of probedSubStreams) {
            const outPath = path.join(tmpDir, `track_${st.subIndex}.srt`);
            outFiles.push({ stream: st, filePath: outPath });
            ffArgs.push('-map', `0:s:${st.subIndex}`, '-vn', '-an', '-dn', '-c:s', 'srt', '-f', 'srt', outPath);
          }

          await new Promise<void>((resolve) => {
            let settled = false;
            const done = () => {
              if (!settled) {
                settled = true;
                resolve();
              }
            };
            try {
              const ff = spawn('ffmpeg', ffArgs, {
                ...WIN_HIDDEN_SPAWN,
                stdio: ['ignore', 'ignore', 'pipe'],
              });
              const timeout = setTimeout(() => {
                try {
                  ff.kill('SIGKILL');
                } catch {}
                done();
              }, 25000);
              ff.on('error', () => {
                clearTimeout(timeout);
                done();
              });
              ff.on('close', () => {
                clearTimeout(timeout);
                done();
              });
            } catch {
              done();
            }
          });

          for (const item of outFiles) {
            try {
              if (!fs.existsSync(item.filePath)) continue;
              const srtText = fs.readFileSync(item.filePath, 'utf-8').replace(/^\uFEFF/, '');
              if (srtText.includes('-->')) {
                const hasArabic = /[\u0600-\u06FF]/.test(srtText.slice(0, 4000));
                const isArTag = /^ar|ara|arabic/i.test(item.stream.lang) || /عرب|arab/i.test(item.stream.title);
                const langCode = hasArabic || isArTag ? 'ar' : item.stream.lang || `track-${item.stream.subIndex + 1}`;
                const suffixParts: string[] = [];
                if (item.stream.title) suffixParts.push(item.stream.title);
                else if (hasArabic || isArTag) suffixParts.push('العربية');
                else if (item.stream.lang && item.stream.lang !== 'und') suffixParts.push(item.stream.lang.toUpperCase());
                if (item.stream.isDefault) suffixParts.push('افتراضية');
                tracks.push({
                  id: `embedded-ffmpeg-${item.stream.subIndex}`,
                  label: `ترجمة مدمجة داخل الفيديو (مسار ${item.stream.subIndex + 1}${
                    suffixParts.length ? ` • ${suffixParts.join(' • ')}` : ''
                  })`,
                  lang: langCode,
                  source: 'embedded',
                  content: srtText,
                  isDefault: item.stream.isDefault,
                  isForced: item.stream.isForced,
                });
              }
            } catch {
              // ignore individual track read failure
            }
          }
        } finally {
          try {
            fs.rmSync(tmpDir, { recursive: true, force: true });
          } catch {}
        }
      }

      // 3. Pure Node.js Matroska (.mkv / .webm) EBML Demuxer + MP4/MOV (tx3g / wvtt) Sample Table Demuxer
      if (tracks.filter((t) => t.source === 'embedded').length === 0) {
        let fd: number | null = null;
        try {
          fd = fs.openSync(resolvedPath, 'r');
          const initialHeaderSize = Math.min(stat.size, 4 * 1024 * 1024);
          let headerBuf = Buffer.alloc(initialHeaderSize);
          fs.readSync(fd, headerBuf, 0, initialHeaderSize, 0);

          const formatSrtTime = (sec: number): string => {
            const safe = Math.max(0, sec);
            const h = Math.floor(safe / 3600);
            const m = Math.floor((safe % 3600) / 60);
            const s = Math.floor(safe % 60);
            const ms = Math.round((safe - Math.floor(safe)) * 1000);
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(Math.min(999, ms)).padStart(3, '0')}`;
          };

          const readVintNode = (buf: Buffer, offset: number) => {
            if (offset >= buf.length) return null;
            const first = buf[offset];
            if (first === 0) return null;
            let length = 1;
            let mask = 0x80;
            while (length <= 8 && (first & mask) === 0) {
              length++;
              mask >>= 1;
            }
            if (length > 8 || offset + length > buf.length) return null;
            let raw = first;
            let value = first & (mask - 1);
            let allOnes = value === mask - 1;
            for (let i = 1; i < length; i++) {
              const b = buf[offset + i];
              raw = raw * 256 + b;
              value = value * 256 + b;
              if (b !== 0xff) allOnes = false;
            }
            return { raw, value, length, isUnknownSize: allOnes };
          };

          const readUintNode = (buf: Buffer, offset: number, size: number) => {
            let val = 0;
            const end = Math.min(buf.length, offset + size);
            for (let i = offset; i < end; i++) val = val * 256 + buf[i];
            return val;
          };

          const decodeSubtitleBuffer = (rawSlice: Buffer): string => {
            let payload = rawSlice;
            if (payload.length >= 2) {
              // Check for zlib compression (0x78 0x01 / 0x78 0x5E / 0x78 0x9C / 0x78 0xDA)
              if (
                payload[0] === 0x78 &&
                (payload[1] === 0x01 || payload[1] === 0x5e || payload[1] === 0x9c || payload[1] === 0xda)
              ) {
                try {
                  payload = zlib.inflateSync(payload);
                } catch {
                  try {
                    payload = zlib.inflateRawSync(payload);
                  } catch {}
                }
              }
            }
            let text = payload.toString('utf-8');
            if (text.includes('\uFFFD')) {
              try {
                text = new TextDecoder('windows-1256').decode(payload);
              } catch {}
            }
            return text;
          };

          // 3A. Check if Matroska / WebM (0x1A45DFA3)
          if (
            headerBuf.length >= 4 &&
            headerBuf[0] === 0x1a &&
            headerBuf[1] === 0x45 &&
            headerBuf[2] === 0xdf &&
            headerBuf[3] === 0xa3
          ) {
            // If Tracks (0x1654AE6B) is not in the first 4MB (e.g. font attachments precede Tracks), expand header read to 16MB
            if (headerBuf.indexOf(Buffer.from([0x16, 0x54, 0xae, 0x6b])) === -1 && stat.size > headerBuf.length) {
              const expandedSize = Math.min(stat.size, 16 * 1024 * 1024);
              headerBuf = Buffer.alloc(expandedSize);
              fs.readSync(fd, headerBuf, 0, expandedSize, 0);
            }

            let timecodeScaleNs = 1000000;
            const mkvSubTracks = new Map<
              number,
              {
                trackNumber: number;
                codecId: string;
                lang: string;
                name: string;
                cues: { startSec: number; endSec: number; text: string }[];
              }
            >();

            for (let i = 0; i < headerBuf.length - 8; i++) {
              if (headerBuf[i] === 0x2a && headerBuf[i + 1] === 0xd7 && headerBuf[i + 2] === 0xb1) {
                const sz = readVintNode(headerBuf, i + 3);
                if (sz && sz.value >= 1 && sz.value <= 8) {
                  const val = readUintNode(headerBuf, i + 3 + sz.length, sz.value);
                  if (val > 0) timecodeScaleNs = val;
                }
              }
              if (
                headerBuf[i] === 0x16 &&
                headerBuf[i + 1] === 0x54 &&
                headerBuf[i + 2] === 0xae &&
                headerBuf[i + 3] === 0x6b
              ) {
                const sz = readVintNode(headerBuf, i + 4);
                if (sz) {
                  let tPos = i + 4 + sz.length;
                  const tEnd = Math.min(headerBuf.length, tPos + sz.value);
                  while (tPos < tEnd) {
                    const entryId = readVintNode(headerBuf, tPos);
                    if (!entryId) break;
                    tPos += entryId.length;
                    const entrySize = readVintNode(headerBuf, tPos);
                    if (!entrySize) break;
                    tPos += entrySize.length;
                    if (entryId.raw === 0xae) {
                      let pos = tPos;
                      const end = Math.min(tEnd, tPos + entrySize.value);
                      let trackNumber = 0;
                      let trackType = 0;
                      let codecId = '';
                      let lang = '';
                      let name = '';
                      while (pos < end) {
                        const idV = readVintNode(headerBuf, pos);
                        if (!idV) break;
                        pos += idV.length;
                        const szV = readVintNode(headerBuf, pos);
                        if (!szV) break;
                        pos += szV.length;
                        const dStart = pos;
                        const dEnd = Math.min(end, dStart + szV.value);
                        if (idV.raw === 0xd7) trackNumber = readUintNode(headerBuf, dStart, szV.value);
                        else if (idV.raw === 0x83) trackType = readUintNode(headerBuf, dStart, szV.value);
                        else if (idV.raw === 0x86)
                          codecId = headerBuf.subarray(dStart, dEnd).toString('utf-8').replace(/\x00/g, '').trim();
                        else if (idV.raw === 0x22b59c || idV.raw === 0x22b59d)
                          lang = headerBuf.subarray(dStart, dEnd).toString('utf-8').replace(/\x00/g, '').trim();
                        else if (idV.raw === 0x536e)
                          name = headerBuf.subarray(dStart, dEnd).toString('utf-8').replace(/\x00/g, '').trim();
                        pos = dEnd;
                      }
                      const isSub =
                        trackType === 0x11 ||
                        codecId.startsWith('S_TEXT/') ||
                        codecId.startsWith('S_UTF8') ||
                        codecId.startsWith('S_ASS') ||
                        codecId.startsWith('S_SSA') ||
                        codecId.includes('WEBVTT');
                      if (trackNumber > 0 && isSub && !codecId.includes('VOBSUB') && !codecId.includes('PGS')) {
                        mkvSubTracks.set(trackNumber, {
                          trackNumber,
                          codecId: codecId || 'S_TEXT/UTF8',
                          lang: lang || 'und',
                          name: name || '',
                          cues: [],
                        });
                      }
                    }
                    tPos += entrySize.value;
                  }
                  break;
                }
              }
            }

            if (mkvSubTracks.size > 0) {
              const timeScaleSec = timecodeScaleNs / 1e9;
              const cleanPayload = (rawSlice: Buffer, codecId: string) => {
                let text = decodeSubtitleBuffer(rawSlice).replace(/\x00/g, '').trim();
                if (!text) return '';
                if (codecId.includes('ASS') || codecId.includes('SSA') || /^\d+,\d+,/.test(text)) {
                  let commas = 0;
                  for (let k = 0; k < text.length; k++) {
                    if (text[k] === ',') {
                      commas++;
                      if (commas === 8) {
                        text = text.slice(k + 1);
                        break;
                      }
                    }
                  }
                  if (/\\p[1-9]/.test(text)) return '';
                  text = text
                    .replace(/\{[^}]*\}/g, '')
                    .replace(/\\N/gi, '\n')
                    .replace(/\\h/g, ' ')
                    .trim();
                } else {
                  text = text.replace(/\{[^}]*\}/g, '').trim();
                }
                return text;
              };

              const CHUNK_SZ = 16 * 1024 * 1024;
              const OVERLAP = 64 * 1024;
              let fileOffset = 0;
              const chunkBuf = Buffer.alloc(Math.min(stat.size, CHUNK_SZ));
              const scanStartMs = Date.now();

              while (fileOffset < stat.size) {
                // Prevent blocking on massive 4.6GB files if we already collected plenty of cues
                const totalCuesFound = Array.from(mkvSubTracks.values()).reduce((acc, t) => acc + t.cues.length, 0);
                if (Date.now() - scanStartMs > 3800 && totalCuesFound > 40) break;
                if (Date.now() - scanStartMs > 6000) break;

                const toRead = Math.min(chunkBuf.length, stat.size - fileOffset);
                const bytesRead = fs.readSync(fd, chunkBuf, 0, toRead, fileOffset);
                if (bytesRead <= 12) break;
                const chunk = chunkBuf.subarray(0, bytesRead);

                let pos = 0;
                while (pos < chunk.length - 12) {
                  const clusterIdx = chunk.indexOf(Buffer.from([0x1f, 0x43, 0xb6, 0x75]), pos);
                  if (clusterIdx === -1 || clusterIdx >= chunk.length - 12) break;
                  pos = clusterIdx;

                  const cSizeVint = readVintNode(chunk, pos + 4);
                  if (!cSizeVint) {
                    pos++;
                    continue;
                  }
                  let cPos = pos + 4 + cSizeVint.length;
                  const cEnd = cSizeVint.isUnknownSize
                    ? chunk.length
                    : Math.min(chunk.length, cPos + cSizeVint.value);
                  let clusterTimecode = 0;

                  while (cPos < cEnd - 4) {
                    if (
                      chunk[cPos] === 0x1f &&
                      chunk[cPos + 1] === 0x43 &&
                      chunk[cPos + 2] === 0xb6 &&
                      chunk[cPos + 3] === 0x75
                    ) {
                      break;
                    }
                    const elId = readVintNode(chunk, cPos);
                    if (!elId) break;
                    cPos += elId.length;
                    const elSize = readVintNode(chunk, cPos);
                    if (!elSize) break;
                    cPos += elSize.length;

                    const elDataStart = cPos;
                    const elDataEnd = elSize.isUnknownSize
                      ? cEnd
                      : Math.min(chunk.length, elDataStart + elSize.value);

                    if (elId.raw === 0xe7) {
                      clusterTimecode = readUintNode(chunk, elDataStart, elSize.value);
                    } else if (elId.raw === 0xa3) {
                      const trackVint = readVintNode(chunk, elDataStart);
                      if (trackVint && mkvSubTracks.has(trackVint.value)) {
                        const tr = mkvSubTracks.get(trackVint.value)!;
                        const hdrLen = trackVint.length + 3;
                        if (elDataStart + hdrLen < elDataEnd) {
                          const rel =
                            (chunk[elDataStart + trackVint.length] << 8) |
                            chunk[elDataStart + trackVint.length + 1];
                          const signedRel = rel >= 0x8000 ? rel - 0x10000 : rel;
                          const text = cleanPayload(chunk.subarray(elDataStart + hdrLen, elDataEnd), tr.codecId);
                          if (text) {
                            const startSec = (clusterTimecode + signedRel) * timeScaleSec;
                            tr.cues.push({ startSec, endSec: startSec + 3.5, text });
                          }
                        }
                      }
                    } else if (elId.raw === 0xa0) {
                      let bgPos = elDataStart;
                      let matchedTrack: any = null;
                      let blockStartSec = 0;
                      let blockDurationUnits = 0;
                      let blockText = '';

                      while (bgPos < elDataEnd - 2) {
                        const subId = readVintNode(chunk, bgPos);
                        if (!subId) break;
                        bgPos += subId.length;
                        const subSize = readVintNode(chunk, bgPos);
                        if (!subSize) break;
                        bgPos += subSize.length;
                        const subStart = bgPos;
                        const subEnd = Math.min(elDataEnd, subStart + subSize.value);

                        if (subId.raw === 0xa1) {
                          const trackVint = readVintNode(chunk, subStart);
                          if (!trackVint || !mkvSubTracks.has(trackVint.value)) break;
                          matchedTrack = mkvSubTracks.get(trackVint.value)!;
                          const hdrLen = trackVint.length + 3;
                          if (subStart + hdrLen <= subEnd) {
                            const rel =
                              (chunk[subStart + trackVint.length] << 8) |
                              chunk[subStart + trackVint.length + 1];
                            const signedRel = rel >= 0x8000 ? rel - 0x10000 : rel;
                            blockStartSec = (clusterTimecode + signedRel) * timeScaleSec;
                            blockText = cleanPayload(chunk.subarray(subStart + hdrLen, subEnd), matchedTrack.codecId);
                          }
                        } else if (subId.raw === 0x9b) {
                          blockDurationUnits = readUintNode(chunk, subStart, subSize.value);
                        }
                        bgPos = subEnd;
                      }
                      if (matchedTrack && blockText) {
                        const durSec = blockDurationUnits > 0 ? blockDurationUnits * timeScaleSec : 3.2;
                        matchedTrack.cues.push({
                          startSec: blockStartSec,
                          endSec: blockStartSec + durSec,
                          text: blockText,
                        });
                      }
                    }
                    if (elDataEnd <= cPos) break;
                    cPos = elDataEnd;
                  }
                  pos = Math.max(pos + 4, cPos);
                }
                if (fileOffset + bytesRead >= stat.size) break;
                fileOffset += bytesRead - OVERLAP;
              }

              for (const [, tr] of mkvSubTracks) {
                if (tr.cues.length > 0) {
                  tr.cues.sort((a, b) => a.startSec - b.startSec);
                  const srtLines = tr.cues
                    .map(
                      (c, i) =>
                        `${i + 1}\n${formatSrtTime(c.startSec)} --> ${formatSrtTime(
                          Math.max(c.startSec + 0.8, c.endSec)
                        )}\n${c.text}`
                    )
                    .join('\n\n');
                  const hasArabic = /[\u0600-\u06FF]/.test(srtLines);
                  const langLabel =
                    hasArabic || /ar|ara/i.test(tr.lang)
                      ? 'العربية'
                      : /en|eng/i.test(tr.lang)
                      ? 'English'
                      : tr.lang;
                  tracks.push({
                    id: `mkv-ebml-${tr.trackNumber}`,
                    label: `${tr.name ? tr.name + ' • ' : ''}ترجمة مدمجة ${langLabel} (${tr.cues.length} جملة)`,
                    lang: hasArabic ? 'ar' : tr.lang,
                    source: 'embedded',
                    content: srtLines,
                  });
                }
              }
            }
          } else if (
            headerBuf.length >= 12 &&
            headerBuf.subarray(4, 8).toString('ascii') === 'ftyp'
          ) {
            // 3B. Native Node.js MP4 / MOV (ISOBMFF) Embedded Subtitle Extractor (tx3g / wvtt / sbtl / text)
            let moovBuf: Buffer | null = null;
            let topOffset = 0;
            const headAtomBuf = Buffer.alloc(16);
            while (topOffset + 8 <= stat.size) {
              const r = fs.readSync(fd, headAtomBuf, 0, Math.min(16, stat.size - topOffset), topOffset);
              if (r < 8) break;
              let atomSize = headAtomBuf.readUInt32BE(0);
              const atomType = headAtomBuf.subarray(4, 8).toString('ascii');
              let hdrSize = 8;
              if (atomSize === 1 && r >= 16) {
                atomSize = Number(headAtomBuf.readBigUInt64BE(8));
                hdrSize = 16;
              } else if (atomSize === 0) {
                atomSize = stat.size - topOffset;
              }
              if (atomSize < hdrSize) break;
              if (atomType === 'moov' && atomSize - hdrSize <= 48 * 1024 * 1024) {
                moovBuf = Buffer.alloc(atomSize - hdrSize);
                fs.readSync(fd, moovBuf, 0, moovBuf.length, topOffset + hdrSize);
                break;
              }
              topOffset += atomSize;
            }

            if (moovBuf) {
              const iterAtoms = (buf: Buffer, start = 0, end = buf.length) => {
                const list: { type: string; dataStart: number; dataEnd: number }[] = [];
                let p = start;
                while (p + 8 <= end) {
                  let sz = buf.readUInt32BE(p);
                  const tp = buf.subarray(p + 4, p + 8).toString('ascii');
                  let h = 8;
                  if (sz === 1 && p + 16 <= end) {
                    sz = Number(buf.readBigUInt64BE(p + 8));
                    h = 16;
                  } else if (sz === 0) {
                    sz = end - p;
                  }
                  if (sz < h || p + sz > end) break;
                  list.push({ type: tp, dataStart: p + h, dataEnd: p + sz });
                  p += sz;
                }
                return list;
              };

              let mp4SubIdx = 0;
              for (const trak of iterAtoms(moovBuf).filter((a) => a.type === 'trak')) {
                for (const mdia of iterAtoms(moovBuf, trak.dataStart, trak.dataEnd).filter((a) => a.type === 'mdia')) {
                  let timescale = 1000;
                  let langCode = 'und';
                  let handlerType = '';
                  let stblAtom: { type: string; dataStart: number; dataEnd: number } | null = null;

                  for (const child of iterAtoms(moovBuf, mdia.dataStart, mdia.dataEnd)) {
                    if (child.type === 'mdhd' && child.dataEnd - child.dataStart >= 20) {
                      const ver = moovBuf[child.dataStart];
                      const tsOff = ver === 1 ? child.dataStart + 20 : child.dataStart + 12;
                      if (tsOff + 6 <= child.dataEnd) {
                        timescale = moovBuf.readUInt32BE(tsOff) || 1000;
                        const langBits = moovBuf.readUInt16BE(tsOff + 4);
                        const c1 = ((langBits >> 10) & 0x1f) + 0x60;
                        const c2 = ((langBits >> 5) & 0x1f) + 0x60;
                        const c3 = (langBits & 0x1f) + 0x60;
                        if (c1 >= 0x61 && c2 >= 0x61 && c3 >= 0x61) {
                          langCode = String.fromCharCode(c1, c2, c3);
                        }
                      }
                    } else if (child.type === 'hdlr' && child.dataEnd - child.dataStart >= 12) {
                      handlerType = moovBuf.subarray(child.dataStart + 8, child.dataStart + 12).toString('ascii');
                    } else if (child.type === 'minf') {
                      for (const mChild of iterAtoms(moovBuf, child.dataStart, child.dataEnd)) {
                        if (mChild.type === 'stbl') stblAtom = mChild;
                      }
                    }
                  }

                  if (!stblAtom || !['sbtl', 'text', 'subp', 'clcp'].includes(handlerType)) continue;

                  const sttsEntries: { count: number; delta: number }[] = [];
                  const stscEntries: { firstChunk: number; samplesPerChunk: number }[] = [];
                  const sampleSizes: number[] = [];
                  let defaultSampleSize = 0;
                  let sampleCount = 0;
                  const chunkOffsets: number[] = [];

                  for (const st of iterAtoms(moovBuf, stblAtom.dataStart, stblAtom.dataEnd)) {
                    const s = st.dataStart;
                    const e = st.dataEnd;
                    if (st.type === 'stts' && e - s >= 8) {
                      const cnt = moovBuf.readUInt32BE(s + 4);
                      let p = s + 8;
                      for (let i = 0; i < cnt && p + 8 <= e; i++, p += 8) {
                        sttsEntries.push({
                          count: moovBuf.readUInt32BE(p),
                          delta: moovBuf.readUInt32BE(p + 4),
                        });
                      }
                    } else if (st.type === 'stsc' && e - s >= 8) {
                      const cnt = moovBuf.readUInt32BE(s + 4);
                      let p = s + 8;
                      for (let i = 0; i < cnt && p + 12 <= e; i++, p += 12) {
                        stscEntries.push({
                          firstChunk: moovBuf.readUInt32BE(p),
                          samplesPerChunk: moovBuf.readUInt32BE(p + 4),
                        });
                      }
                    } else if (st.type === 'stsz' && e - s >= 12) {
                      defaultSampleSize = moovBuf.readUInt32BE(s + 4);
                      sampleCount = moovBuf.readUInt32BE(s + 8);
                      if (defaultSampleSize === 0) {
                        let p = s + 12;
                        for (let i = 0; i < sampleCount && p + 4 <= e; i++, p += 4) {
                          sampleSizes.push(moovBuf.readUInt32BE(p));
                        }
                      }
                    } else if (st.type === 'stco' && e - s >= 8) {
                      const cnt = moovBuf.readUInt32BE(s + 4);
                      let p = s + 8;
                      for (let i = 0; i < cnt && p + 4 <= e; i++, p += 4) {
                        chunkOffsets.push(moovBuf.readUInt32BE(p));
                      }
                    } else if (st.type === 'co64' && e - s >= 8) {
                      const cnt = moovBuf.readUInt32BE(s + 4);
                      let p = s + 8;
                      for (let i = 0; i < cnt && p + 8 <= e; i++, p += 8) {
                        chunkOffsets.push(Number(moovBuf.readBigUInt64BE(p)));
                      }
                    }
                  }

                  const totalSamples = sampleCount || sampleSizes.length;
                  if (totalSamples === 0 || chunkOffsets.length === 0) continue;

                  const durations: number[] = [];
                  for (const entry of sttsEntries) {
                    for (let i = 0; i < entry.count && durations.length < totalSamples; i++) {
                      durations.push(entry.delta);
                    }
                  }

                  const sampleTargets: { offset: number; size: number; startSec: number; endSec: number }[] = [];
                  let curSample = 0;
                  let curTicks = 0;
                  for (let cIdx = 0; cIdx < chunkOffsets.length && curSample < totalSamples; cIdx++) {
                    const chunkNum = cIdx + 1;
                    let spc = 1;
                    for (const sc of stscEntries) {
                      if (sc.firstChunk <= chunkNum) spc = sc.samplesPerChunk;
                      else break;
                    }
                    let byteCursor = chunkOffsets[cIdx];
                    for (let sInC = 0; sInC < spc && curSample < totalSamples; sInC++) {
                      const sz = defaultSampleSize > 0 ? defaultSampleSize : sampleSizes[curSample] || 0;
                      const dur = durations[curSample] ?? timescale * 2;
                      sampleTargets.push({
                        offset: byteCursor,
                        size: sz,
                        startSec: curTicks / timescale,
                        endSec: (curTicks + dur) / timescale,
                      });
                      byteCursor += sz;
                      curTicks += dur;
                      curSample++;
                    }
                  }

                  const cues: { startSec: number; endSec: number; text: string }[] = [];
                  for (const smp of sampleTargets) {
                    if (smp.size <= 2 || smp.size > 65536 || smp.offset + smp.size > stat.size) continue;
                    const sBuf = Buffer.alloc(smp.size);
                    fs.readSync(fd, sBuf, 0, smp.size, smp.offset);
                    let txt = '';
                    // tx3g format: 2-byte big-endian text length prefix
                    const prefixLen = sBuf.readUInt16BE(0);
                    if (prefixLen > 0 && prefixLen <= smp.size - 2) {
                      txt = sBuf.subarray(2, 2 + prefixLen).toString('utf-8').trim();
                    } else if (smp.size >= 8 && sBuf.subarray(4, 8).toString('ascii') === 'vttc') {
                      // wvtt box: find payl child atom
                      for (const box of iterAtoms(sBuf)) {
                        if (box.type === 'vttc') {
                          for (const subBox of iterAtoms(sBuf, box.dataStart, box.dataEnd)) {
                            if (subBox.type === 'payl') {
                              txt = sBuf.subarray(subBox.dataStart, subBox.dataEnd).toString('utf-8').trim();
                            }
                          }
                        }
                      }
                    }
                    if (txt) {
                      cues.push({ startSec: smp.startSec, endSec: Math.max(smp.startSec + 0.8, smp.endSec), text: txt });
                    }
                  }

                  if (cues.length > 0) {
                    mp4SubIdx++;
                    const srtText = cues
                      .map((c, idx) => `${idx + 1}\n${formatSrtTime(c.startSec)} --> ${formatSrtTime(c.endSec)}\n${c.text}`)
                      .join('\n\n');
                    const hasArabic = /[\u0600-\u06FF]/.test(srtText);
                    tracks.push({
                      id: `mp4-embedded-${mp4SubIdx}`,
                      label: `ترجمة مدمجة MP4 (${hasArabic ? 'العربية' : langCode} • ${cues.length} جملة)`,
                      lang: hasArabic ? 'ar' : langCode,
                      source: 'embedded',
                      content: srtText,
                    });
                  }
                }
              }
            }
          }
        } catch {
          // ignore binary scan errors
        } finally {
          if (fd !== null) {
            try {
              fs.closeSync(fd);
            } catch {
              // ignore close error
            }
          }
        }
      }

      // Sort tracks so Embedded tracks appear FIRST (Arabic -> Default -> Other Embedded -> Companion Arabic -> Companion)
      tracks.sort((a, b) => {
        const aEmb = a.source === 'embedded' ? 1 : 0;
        const bEmb = b.source === 'embedded' ? 1 : 0;
        if (aEmb !== bEmb) return bEmb - aEmb;
        const aAr = /ar|عرب/i.test(a.label) || a.lang === 'ar' ? 1 : 0;
        const bAr = /ar|عرب/i.test(b.label) || b.lang === 'ar' ? 1 : 0;
        if (aAr !== bAr) return bAr - aAr;
        const aDef = a.isDefault ? 1 : 0;
        const bDef = b.isDefault ? 1 : 0;
        return bDef - aDef;
      });

      // Persist extracted subtitle tracks to disk cache for instant subsequent playback
      if (tracks.length > 0) {
        try {
          fs.writeFileSync(subCacheFile, JSON.stringify({ tracks }), 'utf-8');
        } catch {
          // ignore cache write warning
        }
      }

      return res.json({ tracks });
    } catch (err) {
      console.error('Error in GET /api/video-subtitles:', err);
      return res.json({ tracks: [] });
    }
  });

  // Launch Native Desktop Application (.exe) with optional target media/file argument
  app.post('/api/launch-app', (req, res) => {
    try {
      const { exePath, fileArg } = req.body as { exePath?: string; fileArg?: string };
      if (!exePath && !fileArg) {
        return res.status(400).json({ success: false, message: 'لم يتم تحديد البرنامج أو الملف' });
      }

      let resolvedExe = (exePath || '').trim();

      if (resolvedExe.toLowerCase() === 'vlc' || resolvedExe.toLowerCase().includes('vlc.exe')) {
        if (!fs.existsSync(resolvedExe)) {
          const found = WINDOWS_FALLBACK_PATHS.vlc.find((p) => fs.existsSync(p));
          if (found) resolvedExe = found;
        }
      } else if (resolvedExe.toLowerCase() === 'stremio' || resolvedExe.toLowerCase().includes('stremio.exe')) {
        if (!fs.existsSync(resolvedExe)) {
          const found = WINDOWS_FALLBACK_PATHS.stremio.find((p) => fs.existsSync(p));
          if (found) resolvedExe = found;
        }
      }

      if (!resolvedExe || resolvedExe === 'default_photo_viewer' || resolvedExe === 'default') {
        if (!fileArg) {
          return res.status(400).json({ success: false, message: 'حدد ملفاً لفتحه' });
        }
        const isWin = process.platform === 'win32';
        const cmd = isWin ? 'rundll32' : process.platform === 'darwin' ? 'open' : 'xdg-open';
        const args = isWin ? ['url.dll,FileProtocolHandler', fileArg] : [fileArg];
        const child = spawn(cmd, args, {
          detached: true,
          stdio: 'ignore',
          ...WIN_HIDDEN_SPAWN,
        });
        child.on('error', () => {});
        child.unref();
        return res.json({ success: true, message: 'تم فتح الملف بالبرنامج الافتراضي' });
      }

      if (!fs.existsSync(resolvedExe)) {
        return res.status(404).json({
          success: false,
          message: 'تعذر العثور على الملف التنفيذي للبرنامج المحدد',
        });
      }

      const args = fileArg ? [fileArg] : [];
      const child = spawn(resolvedExe, args, {
        detached: true,
        stdio: 'ignore',
        ...WIN_HIDDEN_SPAWN,
        shell: false,
      });
      child.on('error', (err) => {
        console.warn('Spawn warning:', err.message);
      });
      child.unref();

      return res.json({
        success: true,
        message: fileArg ? `تم الفتح في ${path.basename(resolvedExe)}` : `تم تشغيل ${path.basename(resolvedExe)}`,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: err?.message || 'تعذر تشغيل البرنامج على الجهاز',
      });
    }
  });

  // Note: AI book page generation and legacy note enhancement endpoints were removed to keep the workspace 100% local and deterministic.

  // Serve PDF.js v6 runtime assets (cmaps, standard_fonts, wasm, iccs, worker) cleanly in both dev & production
  const pdfJsDistDir = path.join(process.cwd(), 'node_modules', 'pdfjs-dist');
  const distPdfDir = path.join(process.cwd(), 'dist', 'pdfjs');
  const pdfAssetHeaders = (res: express.Response, filePath: string) => {
    const lower = filePath.toLowerCase();
    if (lower.endsWith('.wasm')) res.setHeader('Content-Type', 'application/wasm');
    else if (lower.endsWith('.mjs') || lower.endsWith('.js')) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
  };
  for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
    const dirCandidate = fs.existsSync(path.join(distPdfDir, folder))
      ? path.join(distPdfDir, folder)
      : path.join(pdfJsDistDir, folder);
    if (fs.existsSync(dirCandidate)) {
      app.use(`/pdfjs/${folder}`, express.static(dirCandidate, { setHeaders: pdfAssetHeaders }));
    }
  }
  app.get('/pdfjs/pdf.worker.min.mjs', (_req, res) => {
    const workerCandidate = fs.existsSync(path.join(distPdfDir, 'pdf.worker.min.mjs'))
      ? path.join(distPdfDir, 'pdf.worker.min.mjs')
      : path.join(pdfJsDistDir, 'build', 'pdf.worker.min.mjs');
    if (fs.existsSync(workerCandidate)) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(workerCandidate);
    }
    return res.status(404).send('Worker not found');
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXUS Spatial Widget OS Server running on http://localhost:${PORT}`);
  });
}

startServer();

