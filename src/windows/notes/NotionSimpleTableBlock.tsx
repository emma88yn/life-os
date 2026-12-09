import React, { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { AutoResizeTextarea } from '../../shared/AutoResizeTextarea';
import {
  appendTableColumn,
  appendTableRow,
  applyTableEnterAction,
  deleteTableColumnAndFocus,
  deleteTableRowAndFocus,
  resolveTableDeleteChord,
} from '../../utils/nexusLogic';

interface NotionSimpleTableBlockProps {
  blockId: string;
  tableData: string[][];
  locked?: boolean;
  cellRefs: React.MutableRefObject<Record<string, HTMLTextAreaElement | null>>;
  onFocusBlock: () => void;
  onUpdateTable: (nextTable: string[][], historyMode?: 'immediate' | 'typing') => void;
  onScheduleCellFocus: (row: number, col: number) => void;
  onExitTableDown: (updatedTableData?: string[][]) => void;
  onExitTableUp?: () => void;
}

/**
 * جدول بسيط بأسلوب نوشن بدون أي أزرار حذف أو شرائط سفلية:
 * - تمرير الماوس على حافة آخر عمود (الجهة اليسرى في RTL) يُظهر معاينة عمود جديد شبحية،
 *   ولا تتأكد إضافته إلا بعد الضغط عليه.
 * - تمرير الماوس أسفل آخر صف يُظهر شريط صف جديد شبحي، وتؤكده النقرة.
 * - Enter داخل أي خلية ينشئ صفاً جديداً مباشرة (وإذا كان آخر صف فارغاً يخرج من الجدول لسطر نصي أسفله).
 * - Shift+Enter يُدرج سطراً جديداً داخل نفس الخلية مع تمدد تلقائي لحدود الصف دون قص.
 * - Del + السهم الأعلى (↑) يحذف العمود الحالي مباشرة.
 * - Del + السهم اليمين أو اليسار (←/→) يحذف الصف الحالي مباشرة.
 */
export const NotionSimpleTableBlock: React.FC<NotionSimpleTableBlockProps> = ({
  blockId,
  tableData,
  locked = false,
  cellRefs,
  onFocusBlock,
  onUpdateTable,
  onScheduleCellFocus,
  onExitTableDown,
  onExitTableUp,
}) => {
  const [ghostColHover, setGhostColHover] = useState(false);
  const [ghostRowHover, setGhostRowHover] = useState(false);

  // Track currently held keys inside this table so Del+ArrowUp and Del+ArrowLeft/Right work in any press order
  const heldKeysRef = useRef<Set<string>>(new Set());
  const deleteChordSnapshotRef = useRef<{
    row: number;
    col: number;
    prevValue: string;
    at: number;
  } | null>(null);

  useEffect(() => {
    const clearHeldKeys = () => {
      heldKeysRef.current.clear();
      deleteChordSnapshotRef.current = null;
    };
    const handleWindowKeyUp = (ev: KeyboardEvent) => {
      heldKeysRef.current.delete(ev.key);
      if (ev.key === 'Delete') {
        deleteChordSnapshotRef.current = null;
      }
    };
    window.addEventListener('keyup', handleWindowKeyUp);
    window.addEventListener('blur', clearHeldKeys);
    return () => {
      window.removeEventListener('keyup', handleWindowKeyUp);
      window.removeEventListener('blur', clearHeldKeys);
    };
  }, []);

  const rowCount = tableData.length;
  const colCount = Math.max(1, tableData[0]?.length || 1);

  const focusCellNow = (r: number, c: number) => {
    const key = `${blockId}:${r}:${c}`;
    const target = cellRefs.current[key];
    if (target) {
      target.focus();
      try {
        const end = target.value.length;
        target.setSelectionRange(end, end);
      } catch {
        // ignore selection errors
      }
    }
  };

  const handleConfirmAddColumn = () => {
    if (locked) return;
    const res = appendTableColumn(tableData);
    setGhostColHover(false);
    onUpdateTable(res.tableData, 'immediate');
    onScheduleCellFocus(res.focusRow, res.focusCol);
  };

  const handleConfirmAddRow = () => {
    if (locked) return;
    const res = appendTableRow(tableData);
    setGhostRowHover(false);
    onUpdateTable(res.tableData, 'immediate');
    onScheduleCellFocus(res.focusRow, res.focusCol);
  };

  const getRestoredTableForChord = (): string[][] => {
    const snap = deleteChordSnapshotRef.current;
    if (!snap || Date.now() - snap.at > 600) return tableData;
    const currentVal = tableData[snap.row]?.[snap.col];
    if (currentVal === undefined || currentVal === snap.prevValue) return tableData;
    return tableData.map((r, ri) =>
      r.map((c, ci) => (ri === snap.row && ci === snap.col ? snap.prevValue : c))
    );
  };

  return (
    <div
      data-testid="note-table-block"
      className="min-w-0 max-w-full select-text py-1"
    >
      <div className="overflow-x-auto pb-0.5">
        <div className="inline-flex flex-col min-w-full">
          {/* Main Table + Hover Ghost Column Rail on the End Edge (Left in RTL) */}
          <div className="flex items-stretch min-w-full">
            <div className="flex-1 min-w-0 rounded-xl border border-white/[0.11] bg-white/[0.02] overflow-hidden">
              <table
                className="w-full table-fixed text-[13px] border-collapse"
                style={{ minWidth: `${Math.max(320, colCount * 124)}px` }}
              >
                <tbody>
                  {tableData.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className={
                        rIdx === 0
                          ? 'bg-white/[0.045]'
                          : 'hover:bg-white/[0.02] transition-colors'
                      }
                    >
                      {row.map((cell, cIdx) => {
                        const cellKey = `${blockId}:${rIdx}:${cIdx}`;
                        const isFirstRow = rIdx === 0;
                        return (
                          <td
                            key={cIdx}
                            className="relative border-b border-l border-white/[0.1] last:border-l-0 [tr:last-child_&]:border-b-0 px-2.5 py-2 align-top min-w-[110px]"
                          >
                            <AutoResizeTextarea
                              minHeightPx={22}
                              textareaRef={(el) => {
                                cellRefs.current[cellKey] = el;
                              }}
                              data-testid={`note-table-cell-${rIdx}-${cIdx}`}
                              aria-label={`خلية صف ${rIdx + 1} عمود ${cIdx + 1}`}
                              readOnly={locked}
                              value={cell}
                              placeholder={isFirstRow ? `عمود ${cIdx + 1}` : ''}
                              onFocus={onFocusBlock}
                              onBlur={() => {
                                heldKeysRef.current.clear();
                                deleteChordSnapshotRef.current = null;
                              }}
                              onChange={(e) => {
                                const val = e.target.value;
                                const nextTable = tableData.map((r, ri) =>
                                  r.map((c, ci) =>
                                    ri === rIdx && ci === cIdx ? val : c
                                  )
                                );
                                onUpdateTable(nextTable, 'typing');
                              }}
                              onKeyUp={(e) => {
                                heldKeysRef.current.delete(e.key);
                                if (e.key === 'Delete') {
                                  deleteChordSnapshotRef.current = null;
                                }
                              }}
                              onKeyDown={(e) => {
                                if (locked) return;

                                // Snapshot cell value on initial Delete press in case user completes a Del+Arrow chord
                                if (e.key === 'Delete' && !heldKeysRef.current.has('Delete')) {
                                  deleteChordSnapshotRef.current = {
                                    row: rIdx,
                                    col: cIdx,
                                    prevValue: cell,
                                    at: Date.now(),
                                  };
                                }

                                // Check Delete + ArrowUp (delete column) / Delete + ArrowLeft|Right (delete row)
                                const chord = resolveTableDeleteChord(heldKeysRef.current, e.key);
                                heldKeysRef.current.add(e.key);

                                if (chord === 'delete-column') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const baseTable = getRestoredTableForChord();
                                  deleteChordSnapshotRef.current = null;
                                  const res = deleteTableColumnAndFocus(baseTable, rIdx, cIdx);
                                  if (res.deleted) {
                                    onUpdateTable(res.tableData, 'immediate');
                                    onScheduleCellFocus(res.focusRow, res.focusCol);
                                  }
                                  return;
                                }

                                if (chord === 'delete-row') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const baseTable = getRestoredTableForChord();
                                  deleteChordSnapshotRef.current = null;
                                  const res = deleteTableRowAndFocus(baseTable, rIdx, cIdx);
                                  if (res.deleted) {
                                    onUpdateTable(res.tableData, 'immediate');
                                    onScheduleCellFocus(res.focusRow, res.focusCol);
                                  }
                                  return;
                                }

                                // Plain Enter -> New row below (or exit table on empty trailing row)
                                // Shift+Enter -> Native newline inside the same cell!
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  const res = applyTableEnterAction(tableData, rIdx, cIdx);
                                  if (res.action === 'exit-table') {
                                    onExitTableDown(
                                      res.tableData !== tableData ? res.tableData : undefined
                                    );
                                  } else {
                                    onUpdateTable(res.tableData, 'immediate');
                                    onScheduleCellFocus(res.focusRow, res.focusCol);
                                  }
                                  return;
                                }

                                // Tab / Shift+Tab -> Navigate across cells (and append row at very end)
                                if (e.key === 'Tab') {
                                  e.preventDefault();
                                  if (e.shiftKey) {
                                    if (cIdx > 0) {
                                      focusCellNow(rIdx, cIdx - 1);
                                    } else if (rIdx > 0) {
                                      focusCellNow(rIdx - 1, colCount - 1);
                                    }
                                  } else {
                                    if (cIdx + 1 < colCount) {
                                      focusCellNow(rIdx, cIdx + 1);
                                    } else if (rIdx + 1 < rowCount) {
                                      focusCellNow(rIdx + 1, 0);
                                    } else {
                                      const res = appendTableRow(tableData);
                                      onUpdateTable(res.tableData, 'immediate');
                                      onScheduleCellFocus(res.focusRow, res.focusCol);
                                    }
                                  }
                                  return;
                                }

                                // ArrowDown at bottom of cell -> next row or exit below table
                                if (e.key === 'ArrowDown' && !e.shiftKey && !e.altKey) {
                                  const target = e.currentTarget;
                                  const pos = target.selectionStart ?? cell.length;
                                  const lastNl = cell.lastIndexOf('\n');
                                  const isLastLine = lastNl === -1 || pos > lastNl;
                                  if (isLastLine) {
                                    e.preventDefault();
                                    if (rIdx + 1 < rowCount) {
                                      focusCellNow(rIdx + 1, cIdx);
                                    } else {
                                      onExitTableDown();
                                    }
                                  }
                                  return;
                                }

                                // ArrowUp at top of cell -> previous row or block above table
                                if (e.key === 'ArrowUp' && !e.shiftKey && !e.altKey) {
                                  const target = e.currentTarget;
                                  const pos = target.selectionStart ?? 0;
                                  const firstNl = cell.indexOf('\n');
                                  const isFirstLine = firstNl === -1 || pos <= firstNl;
                                  if (isFirstLine) {
                                    if (rIdx > 0) {
                                      e.preventDefault();
                                      focusCellNow(rIdx - 1, cIdx);
                                    } else if (onExitTableUp) {
                                      e.preventDefault();
                                      onExitTableUp();
                                    }
                                  }
                                }
                              }}
                              className={`px-0.5 py-0 placeholder-zinc-500 ${
                                isFirstRow
                                  ? 'font-semibold text-zinc-100'
                                  : 'text-zinc-200'
                              }`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Hover-Reveal Ghost Column at the end edge (Left side in RTL) — confirms ONLY on click */}
            {!locked && (
              <button
                type="button"
                data-testid="table-ghost-col-trigger"
                aria-label="إضافة عمود جديد"
                onMouseEnter={() => setGhostColHover(true)}
                onMouseLeave={() => setGhostColHover(false)}
                onFocus={() => setGhostColHover(true)}
                onBlur={() => setGhostColHover(false)}
                onClick={handleConfirmAddColumn}
                className={`shrink-0 mr-1.5 flex flex-col items-stretch rounded-xl transition-all duration-150 cursor-pointer focus:outline-none ${
                  ghostColHover
                    ? 'w-24 border border-dashed border-white/25 bg-white/[0.05] hover:bg-white/[0.09] opacity-100'
                    : 'w-4 border border-transparent bg-transparent opacity-0 hover:opacity-100'
                }`}
              >
                {ghostColHover ? (
                  <div
                    data-testid="table-ghost-col-preview"
                    className="flex-1 flex flex-col w-full h-full"
                  >
                    {tableData.map((_, rIdx) => (
                      <div
                        key={rIdx}
                        className={`flex-1 flex items-center justify-center border-b border-dashed border-white/[0.12] last:border-b-0 px-2 py-2 min-h-[38px] ${
                          rIdx === 0 ? 'bg-white/[0.04]' : ''
                        }`}
                      >
                        {rIdx === 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-200 whitespace-nowrap">
                            <Plus className="w-3 h-3 text-zinc-300" />
                            <span>عمود جديد</span>
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="sr-only">إضافة عمود جديد</span>
                )}
              </button>
            )}
          </div>

          {/* Hover-Reveal Ghost Row along the bottom edge — confirms ONLY on click (or Enter inside cells) */}
          {!locked && (
            <button
              type="button"
              data-testid="table-ghost-row-trigger"
              aria-label="إضافة صف جديد"
              onMouseEnter={() => setGhostRowHover(true)}
              onMouseLeave={() => setGhostRowHover(false)}
              onFocus={() => setGhostRowHover(true)}
              onBlur={() => setGhostRowHover(false)}
              onClick={handleConfirmAddRow}
              className={`mt-1.5 ml-5 flex items-center justify-center rounded-xl transition-all duration-150 cursor-pointer focus:outline-none ${
                ghostRowHover
                  ? 'h-8 border border-dashed border-white/25 bg-white/[0.05] hover:bg-white/[0.09] opacity-100'
                  : 'h-3 border border-transparent bg-transparent opacity-0 hover:opacity-100'
              }`}
            >
              {ghostRowHover ? (
                <span
                  data-testid="table-ghost-row-preview"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-200"
                >
                  <Plus className="w-3 h-3 text-zinc-300" />
                  <span>صف جديد</span>
                </span>
              ) : (
                <span className="sr-only">إضافة صف جديد</span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
