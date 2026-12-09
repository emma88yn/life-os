import React, { useLayoutEffect, useEffect, useRef } from 'react';

export interface AutoResizeTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  minHeightPx?: number;
  textareaRef?: (el: HTMLTextAreaElement | null) => void;
}

/**
 * حقل نصي متعدد الأسطر يتمدد تلقائياً مع طول الكلام والأسطر الجديدة وتغيّر عرض العمود
 * دون قصّ النص أو إجبار المستخدم على سطر واحد.
 */
export const AutoResizeTextarea: React.FC<AutoResizeTextareaProps> = ({
  minHeightPx = 24,
  textareaRef,
  className = '',
  value,
  onChange,
  ...rest
}) => {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);

  const syncHeight = () => {
    const el = internalRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.max(minHeightPx, el.scrollHeight)}px`;
  };

  useLayoutEffect(() => {
    syncHeight();
  }, [value, minHeightPx]);

  useEffect(() => {
    const el = internalRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      syncHeight();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [minHeightPx]);

  return (
    <textarea
      {...rest}
      ref={(el) => {
        internalRef.current = el;
        textareaRef?.(el);
      }}
      rows={1}
      wrap="soft"
      value={value}
      onChange={(e) => {
        onChange?.(e);
        syncHeight();
      }}
      className={`block w-full min-w-0 bg-transparent whitespace-pre-wrap break-words [overflow-wrap:anywhere] resize-none overflow-hidden leading-relaxed select-text focus:outline-none ${className}`}
    />
  );
};
