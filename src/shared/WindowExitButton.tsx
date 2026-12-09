import React from 'react';
import { X } from 'lucide-react';

interface WindowExitButtonProps {
  onExit: () => void;
  label?: string;
}

/**
 * Unified top-left exit button rendered in the exact same position and monochrome dark-glass style
 * across every maximized window in NEXUS so returning Home is always predictable and clean.
 */
export const WindowExitButton: React.FC<WindowExitButtonProps> = ({
  onExit,
  label = 'الرئيسية',
}) => (
  <button
    type="button"
    onClick={onExit}
    data-testid="window-exit-home-btn"
    aria-label="العودة للرئيسية"
    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.09] text-zinc-200 hover:text-white text-[11.5px] font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
  >
    <span>{label}</span>
    <X className="w-3.5 h-3.5 shrink-0" />
  </button>
);
