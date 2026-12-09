import React, { useState, useEffect } from 'react';
import {
  Globe,
  ListChecks,
  StickyNote,
  Rocket,
  Timer,
  Wallet,
  Code,
  Plus,
  Trash2,
  ArrowUpLeft,
  Play,
  Pause,
  RotateCcw,
  ExternalLink,
} from 'lucide-react';
import type { WindowConfigItem, CustomWindowData } from '../../types/nexus.ts';
import { isPyWebview } from '../../utils/nativeBridge.ts';
import { sanitizeExternalHttpUrl } from '../../utils/nexusLogic.ts';
import { WindowExitButton } from '../../shared/WindowExitButton.tsx';

interface CustomWindowRendererProps {
  windowConfig: WindowConfigItem;
  onUpdateWindow: (updated: WindowConfigItem) => void;
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
  onOpenFullscreenPlayer?: (title: string, url: string, subtitle?: string, isIframe?: boolean) => void;
}

export const CustomWindowRenderer: React.FC<CustomWindowRendererProps> = React.memo(({
  windowConfig,
  onUpdateWindow,
  isMaximized = false,
  onToggleMaximize,
  onOpenFullscreenPlayer,
}) => {
  const data: CustomWindowData = windowConfig.customData || {};
  const [newCheckText, setNewCheckText] = useState('');
  const [newShortcutLabel, setNewShortcutLabel] = useState('');
  const [newShortcutUrl, setNewShortcutUrl] = useState('');
  const [newTrackerLabel, setNewTrackerLabel] = useState('');
  const [newTrackerAmount, setNewTrackerAmount] = useState('');
  const [iframeInput, setIframeInput] = useState(data.iframeUrl || 'https://ar.wikipedia.org');
  const [isEditingHtml, setIsEditingHtml] = useState(false);

  // Pomodoro state
  const defaultSeconds = (data.pomodoroMinutes || 25) * 60;
  const [secondsLeft, setSecondsLeft] = useState(defaultSeconds);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    setIframeInput(sanitizeExternalHttpUrl(data.iframeUrl, 'https://ar.wikipedia.org'));
  }, [data.iframeUrl]);

  useEffect(() => {
    if (!timerRunning) {
      setSecondsLeft(defaultSeconds);
    }
  }, [defaultSeconds, timerRunning]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  useEffect(() => {
    if (timerRunning && secondsLeft === 0) {
      setTimerRunning(false);
    }
  }, [timerRunning, secondsLeft]);

  const updateData = (patch: Partial<CustomWindowData>) => {
    onUpdateWindow({
      ...windowConfig,
      customData: {
        ...data,
        ...patch,
      },
    });
  };

  const renderIcon = () => {
    switch (windowConfig.customType) {
      case 'iframe':
        return <Globe className="w-4 h-4" />;
      case 'checklist':
        return <ListChecks className="w-4 h-4" />;
      case 'scratchpad':
        return <StickyNote className="w-4 h-4" />;
      case 'launchpad':
        return <Rocket className="w-4 h-4" />;
      case 'pomodoro':
        return <Timer className="w-4 h-4" />;
      case 'tracker':
        return <Wallet className="w-4 h-4" />;
      case 'custom_html':
        return <Code className="w-4 h-4" />;
      default:
        return <Globe className="w-4 h-4" />;
    }
  };

  return (
    <div
      className={`flex flex-col h-full text-zinc-100 select-none ${
        isMaximized ? 'bg-[#090a0d]' : ''
      }`}
    >
      {/* Pure Minimal Top Bar when maximized */}
      <header
        data-testid="custom-window-top-bar"
        className={`flex items-center justify-between shrink-0 z-30 ${
          isMaximized
            ? 'h-12 px-5 border-b border-white/[0.07] bg-[#0c0d11]/95 backdrop-blur-2xl'
            : 'px-3.5 py-2.5 border-b border-white/[0.08] bg-white/[0.02]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {!isMaximized && (
            <span className="text-zinc-400 shrink-0">{renderIcon()}</span>
          )}
          <h1
            className={`font-bold text-white tracking-tight truncate ${
              isMaximized ? 'text-[14.5px]' : 'text-xs'
            }`}
          >
            {windowConfig.title}
          </h1>
        </div>

        {onToggleMaximize &&
          (isMaximized ? (
            <WindowExitButton onExit={onToggleMaximize} />
          ) : (
            <button
              type="button"
              data-testid="widget-open-link"
              onClick={onToggleMaximize}
              aria-label={`فتح ${windowConfig.title}`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>فتح</span>
              <ArrowUpLeft className="w-3.5 h-3.5 opacity-80" />
            </button>
          ))}
      </header>

      {/* Body based on customType */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col">
        {windowConfig.customType === 'iframe' && (
          <div className="flex flex-col flex-1 gap-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const safeUrl = sanitizeExternalHttpUrl(iframeInput);
                setIframeInput(safeUrl);
                updateData({ iframeUrl: safeUrl });
              }}
              className="flex gap-2 text-xs"
            >
              <input
                type="text"
                value={iframeInput}
                onChange={(e) => setIframeInput(e.target.value)}
                dir="ltr"
                placeholder="https://..."
                aria-label="رابط الصفحة"
                className="flex-1 h-8 bg-[#111216] border border-white/[0.08] rounded-lg px-3 text-zinc-200 font-mono text-[11px] focus:outline-none focus:border-white/25"
              />
              <button
                type="submit"
                className="h-8 px-3 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-[11px] cursor-pointer"
              >
                فتح
              </button>
              {onOpenFullscreenPlayer && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenFullscreenPlayer(
                      windowConfig.title,
                      sanitizeExternalHttpUrl(data.iframeUrl || iframeInput),
                      'نافذة ويب',
                      true
                    )
                  }
                  className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 text-[11px] font-medium cursor-pointer"
                >
                  ملء الشاشة
                </button>
              )}
            </form>
            <iframe
              src={sanitizeExternalHttpUrl(data.iframeUrl, 'https://ar.wikipedia.org')}
              aria-label={windowConfig.title}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              allow="autoplay; fullscreen; encrypted-media"
              className="w-full flex-1 rounded-xl border border-white/[0.08] bg-black"
            />
          </div>
        )}

        {windowConfig.customType === 'checklist' && (
          <div className="flex flex-col flex-1 gap-3 max-w-2xl w-full mx-auto">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCheckText.trim()) return;
                const list = data.checklistItems || [];
                updateData({
                  checklistItems: [
                    ...list,
                    { id: `chk-${Date.now()}`, text: newCheckText.trim(), done: false },
                  ],
                });
                setNewCheckText('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newCheckText}
                onChange={(e) => setNewCheckText(e.target.value)}
                placeholder="إضافة عنصر جديد..."
                className="flex-1 h-9 bg-[#111216] border border-white/[0.08] rounded-xl px-3 text-xs text-white focus:outline-none focus:border-white/25"
              />
              <button
                type="submit"
                aria-label="إضافة عنصر"
                className="h-9 px-3 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <div className="space-y-1.5 flex-1 overflow-y-auto">
              {(data.checklistItems || []).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#111216] border border-white/[0.07]"
                >
                  <label className="flex items-center gap-2.5 text-xs cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => {
                        const list = (data.checklistItems || []).map((c) =>
                          c.id === item.id ? { ...c, done: !c.done } : c
                        );
                        updateData({ checklistItems: list });
                      }}
                      className="rounded border-white/20 accent-white"
                    />
                    <span className={item.done ? 'line-through text-zinc-500' : 'text-zinc-100'}>
                      {item.text}
                    </span>
                  </label>
                  <button
                    type="button"
                    aria-label={`حذف ${item.text}`}
                    onClick={() =>
                      updateData({
                        checklistItems: (data.checklistItems || []).filter((c) => c.id !== item.id),
                      })
                    }
                    className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {windowConfig.customType === 'scratchpad' && (
          <textarea
            value={data.scratchpadText || ''}
            onChange={(e) => updateData({ scratchpadText: e.target.value })}
            placeholder="اكتب ملاحظاتك السريعة أو أفكارك هنا..."
            className="w-full flex-1 bg-[#111216] border border-white/[0.08] rounded-xl p-4 text-xs text-zinc-200 leading-relaxed focus:outline-none focus:border-white/20 resize-none"
          />
        )}

        {windowConfig.customType === 'launchpad' && (
          <div className="flex flex-col flex-1 gap-3 max-w-3xl w-full mx-auto">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newShortcutLabel.trim() || !newShortcutUrl.trim()) return;
                const list = data.shortcuts || [];
                updateData({
                  shortcuts: [
                    ...list,
                    {
                      id: `sc-${Date.now()}`,
                      label: newShortcutLabel.trim(),
                      target: newShortcutUrl.trim(),
                      icon: 'Rocket',
                      color: windowConfig.accentColor,
                    },
                  ],
                });
                setNewShortcutLabel('');
                setNewShortcutUrl('');
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
            >
              <input
                type="text"
                value={newShortcutLabel}
                onChange={(e) => setNewShortcutLabel(e.target.value)}
                placeholder="اسم الاختصار..."
                className="h-9 bg-[#111216] border border-white/[0.08] rounded-xl px-3 text-white focus:outline-none focus:border-white/25"
              />
              <input
                type="text"
                value={newShortcutUrl}
                onChange={(e) => setNewShortcutUrl(e.target.value)}
                placeholder="الرابط أو مسار البرنامج..."
                dir="ltr"
                className="h-9 bg-[#111216] border border-white/[0.08] rounded-xl px-3 text-zinc-200 focus:outline-none focus:border-white/25"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold cursor-pointer"
              >
                + إضافة اختصار
              </button>
            </form>

            <div className="grid grid-cols-2 gap-2.5">
              {(data.shortcuts || []).map((sc) => (
                <div
                  key={sc.id}
                  className="rounded-xl bg-[#111216] hover:bg-[#16181e] border border-white/[0.07] flex items-center justify-between group overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isPyWebview() && window.pywebview?.api.launch_external) {
                        window.pywebview.api.launch_external(sc.target);
                      } else if (onOpenFullscreenPlayer && /^https?:\/\//i.test(sc.target.trim())) {
                        onOpenFullscreenPlayer(
                          sc.label,
                          sanitizeExternalHttpUrl(sc.target),
                          'اختصار سريع',
                          true
                        );
                      }
                    }}
                    className="flex-1 min-w-0 p-3 flex items-center gap-2.5 text-right cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="text-xs font-semibold text-zinc-100 truncate">{sc.label}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`حذف اختصار ${sc.label}`}
                    onClick={() => {
                      updateData({
                        shortcuts: (data.shortcuts || []).filter((item) => item.id !== sc.id),
                      });
                    }}
                    className="px-2.5 py-3 opacity-0 group-hover:opacity-100 focus:opacity-100 text-zinc-500 hover:text-rose-400 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {windowConfig.customType === 'pomodoro' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-5">
            <div className="text-5xl font-bold font-mono tabular-nums tracking-wider text-white">
              {String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:
              {String(secondsLeft % 60).padStart(2, '0')}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setTimerRunning(!timerRunning)}
                className="flex items-center gap-2 h-10 px-5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer transition-colors"
              >
                {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{timerRunning ? 'إيقاف مؤقت' : 'بدء التركيز'}</span>
              </button>
              <button
                type="button"
                aria-label="إعادة ضبط المؤقت"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(defaultSeconds);
                }}
                className="h-10 w-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.08] text-zinc-200 flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {windowConfig.customType === 'tracker' && (
          <div className="flex flex-col flex-1 gap-3 max-w-2xl w-full mx-auto">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const num = parseFloat(newTrackerAmount);
                if (!newTrackerLabel.trim() || isNaN(num)) return;
                const list = data.trackerEntries || [];
                updateData({
                  trackerEntries: [
                    {
                      id: `tr-${Date.now()}`,
                      label: newTrackerLabel.trim(),
                      amount: num,
                      category: 'عام',
                      date: new Date().toISOString().slice(0, 10),
                    },
                    ...list,
                  ],
                });
                setNewTrackerLabel('');
                setNewTrackerAmount('');
              }}
              className="flex gap-2 text-xs"
            >
              <input
                type="text"
                value={newTrackerLabel}
                onChange={(e) => setNewTrackerLabel(e.target.value)}
                placeholder="البيان / العنصر..."
                className="flex-1 h-9 bg-[#111216] border border-white/[0.08] rounded-xl px-3 text-white focus:outline-none focus:border-white/25"
              />
              <input
                type="number"
                value={newTrackerAmount}
                onChange={(e) => setNewTrackerAmount(e.target.value)}
                placeholder="القيمة..."
                className="w-28 h-9 bg-[#111216] border border-white/[0.08] rounded-xl px-3 text-white font-mono focus:outline-none focus:border-white/25"
              />
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold cursor-pointer"
              >
                إضافة
              </button>
            </form>

            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#111216] border border-white/[0.09] text-xs">
              <span className="text-zinc-400 font-medium">المجموع الكلي</span>
              <span className="font-mono font-bold text-white text-sm tabular-nums">
                {(data.trackerEntries || []).reduce((acc, item) => acc + item.amount, 0).toLocaleString()}
              </span>
            </div>

            <div className="space-y-1.5 flex-1 overflow-y-auto">
              {(data.trackerEntries || []).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#111216] border border-white/[0.07] text-xs"
                >
                  <span className="text-zinc-100">{entry.label}</span>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-semibold text-zinc-200 tabular-nums">
                      {entry.amount.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      aria-label={`حذف ${entry.label}`}
                      onClick={() =>
                        updateData({
                          trackerEntries: (data.trackerEntries || []).filter((e) => e.id !== entry.id),
                        })
                      }
                      className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {windowConfig.customType === 'custom_html' && (
          <div className="flex-1 flex flex-col gap-2.5">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setIsEditingHtml(!isEditingHtml)}
                className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs text-zinc-200 font-medium cursor-pointer"
              >
                {isEditingHtml ? 'معاينة' : 'تعديل الكود'}
              </button>
            </div>
            {isEditingHtml ? (
              <textarea
                value={data.customHtml || ''}
                onChange={(e) => updateData({ customHtml: e.target.value })}
                dir="ltr"
                className="w-full flex-1 bg-[#111216] border border-white/[0.08] rounded-xl p-3 font-mono text-xs text-zinc-200 focus:outline-none resize-none"
              />
            ) : (
              <iframe
                srcDoc={data.customHtml || ''}
                aria-label={windowConfig.title}
                sandbox="allow-scripts allow-forms allow-popups"
                className="w-full flex-1 rounded-xl border border-white/[0.08] bg-[#111216]"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
});

CustomWindowRenderer.displayName = 'CustomWindowRenderer';
