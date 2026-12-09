import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Table as TableIcon,
  Columns3,
  ExternalLink,
  CheckSquare,
  Square,
} from 'lucide-react';
import type {
  NoteDatabaseColumn,
  NoteDatabaseColumnType,
  NoteDatabaseData,
  NoteDatabaseRow,
} from '../../types/nexus';
import { AutoResizeTextarea } from '../../shared/AutoResizeTextarea';

interface NotionDatabaseBlockProps {
  data: NoteDatabaseData;
  locked?: boolean;
  onChange: (nextData: NoteDatabaseData) => void;
}

const COLUMN_TYPE_LABELS: { value: NoteDatabaseColumnType; label: string }[] = [
  { value: 'text', label: 'نص' },
  { value: 'status', label: 'حالة' },
  { value: 'select', label: 'تحديد' },
  { value: 'date', label: 'تاريخ' },
  { value: 'checkbox', label: 'تأشير' },
  { value: 'number', label: 'رقم' },
  { value: 'url', label: 'رابط' },
];

const DEFAULT_STATUS_OPTIONS = ['لم يبدأ', 'قيد التنفيذ', 'مكتمل'];

function getStatusBadgeClass(value: string): string {
  const v = (value || '').trim().toLowerCase();
  if (/مكتمل|done|complete|finished|منجز/.test(v)) {
    return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30';
  }
  if (/قيد|جاري|progress|doing|active/.test(v)) {
    return 'bg-sky-500/20 text-sky-300 border-sky-400/30';
  }
  if (/مؤجل|معلق|hold|blocked|ملغى/.test(v)) {
    return 'bg-rose-500/20 text-rose-300 border-rose-400/30';
  }
  return 'bg-white/[0.08] text-slate-200 border-white/[0.15]';
}

export const NotionDatabaseBlock: React.FC<NotionDatabaseBlockProps> = ({
  data,
  locked = false,
  onChange,
}) => {
  const [addingCol, setAddingCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState<NoteDatabaseColumnType>('text');

  const columns = data.columns || [];
  const rows = data.rows || [];
  const viewMode = data.viewMode === 'board' ? 'board' : 'table';

  const groupColumn =
    columns.find((c) => c.type === 'status') ||
    columns.find((c) => c.type === 'select') ||
    columns[1] ||
    columns[0];

  const titleColumn = columns[0];

  const handleUpdateCell = (rowId: string, colId: string, value: string) => {
    if (locked) return;
    onChange({
      ...data,
      rows: rows.map((r) =>
        r.id === rowId ? { ...r, cells: { ...r.cells, [colId]: value } } : r
      ),
    });
  };

  const handleAddRow = (presetCells: Record<string, string> = {}) => {
    if (locked) return;
    const cells: Record<string, string> = {};
    columns.forEach((col, idx) => {
      if (presetCells[col.id] !== undefined) {
        cells[col.id] = presetCells[col.id];
      } else if (col.type === 'checkbox') {
        cells[col.id] = 'false';
      } else if (col.type === 'status') {
        cells[col.id] = DEFAULT_STATUS_OPTIONS[0];
      } else if (idx === 0) {
        cells[col.id] = '';
      } else {
        cells[col.id] = '';
      }
    });
    const newRow: NoteDatabaseRow = {
      id: `dbrow-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      cells,
    };
    onChange({ ...data, rows: [...rows, newRow] });
  };

  const handleRemoveRow = (rowId: string) => {
    if (locked) return;
    onChange({ ...data, rows: rows.filter((r) => r.id !== rowId) });
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const clean = newColName.trim();
    if (!clean) return;
    const newCol: NoteDatabaseColumn = {
      id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: clean,
      type: newColType,
    };
    onChange({
      ...data,
      columns: [...columns, newCol],
    });
    setNewColName('');
    setNewColType('text');
    setAddingCol(false);
  };

  const handleRemoveColumn = (colId: string) => {
    if (locked || columns.length <= 1) return;
    onChange({
      ...data,
      columns: columns.filter((c) => c.id !== colId),
    });
  };

  const handleChangeColumnType = (colId: string, nextType: NoteDatabaseColumnType) => {
    if (locked) return;
    onChange({
      ...data,
      columns: columns.map((c) => (c.id === colId ? { ...c, type: nextType } : c)),
    });
  };

  const handleChangeColumnName = (colId: string, name: string) => {
    if (locked) return;
    onChange({
      ...data,
      columns: columns.map((c) => (c.id === colId ? { ...c, name } : c)),
    });
  };

  // Derive distinct Board lanes
  const boardGroups: string[] = React.useMemo(() => {
    const base = new Set<string>(
      groupColumn?.type === 'status' ? DEFAULT_STATUS_OPTIONS : []
    );
    if (groupColumn) {
      for (const r of rows) {
        const val = (r.cells[groupColumn.id] || '').trim();
        base.add(val || 'غير مصنف');
      }
    }
    if (base.size === 0) {
      DEFAULT_STATUS_OPTIONS.forEach((s) => base.add(s));
    }
    return Array.from(base);
  }, [groupColumn, rows]);

  return (
    <div className="rounded-2xl border border-white/[0.14] bg-black/30 p-3 space-y-2.5 min-w-0 max-w-full">
      {/* Database Header & View Switcher */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="text-sm shrink-0">🗃️</span>
          <input
            type="text"
            value={data.title ?? ''}
            disabled={locked}
            onChange={(e) => onChange({ ...data, title: e.target.value })}
            placeholder="اسم قاعدة البيانات..."
            aria-label="اسم قاعدة البيانات"
            className="bg-transparent text-xs font-extrabold text-white placeholder-slate-500 focus:outline-none min-w-0 flex-1"
          />
          <span className="text-[10px] font-mono text-slate-400 tabular-nums shrink-0">
            {rows.length} سجل
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center bg-black/40 border border-white/[0.14] rounded-xl p-0.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => onChange({ ...data, viewMode: 'table' })}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg transition-colors ${
                viewMode === 'table'
                  ? 'bg-zinc-200 text-zinc-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <TableIcon className="w-3 h-3" />
              <span>جدول</span>
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...data, viewMode: 'board' })}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg transition-colors ${
                viewMode === 'board'
                  ? 'bg-zinc-200 text-zinc-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Columns3 className="w-3 h-3" />
              <span>كانبان</span>
            </button>
          </div>
          {!locked && (
            <button
              type="button"
              onClick={() => handleAddRow()}
              className="flex items-center gap-1 px-2 py-1 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-200 text-[10px] font-bold"
            >
              <Plus className="w-3 h-3" />
              <span>سجل</span>
            </button>
          )}
        </div>
      </div>

      {/* Table View */}
      {viewMode === 'table' && (
        <div className="overflow-x-auto rounded-xl border border-white/[0.12]">
          <table className="w-full text-xs border-collapse min-w-[420px]">
            <thead>
              <tr className="bg-white/[0.04] border-b border-white/[0.12]">
                {columns.map((col) => (
                  <th
                    key={col.id}
                    className="p-2 text-right font-bold text-slate-200 border-l border-slate-400/10 last:border-l-0 min-w-[120px]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <input
                        type="text"
                        value={col.name}
                        disabled={locked}
                        onChange={(e) => handleChangeColumnName(col.id, e.target.value)}
                        aria-label={`اسم العمود ${col.name}`}
                        className="bg-transparent font-bold text-slate-100 focus:outline-none w-full min-w-0"
                      />
                      {!locked && (
                        <div className="flex items-center gap-1 shrink-0">
                          <select
                            value={col.type}
                            onChange={(e) =>
                              handleChangeColumnType(
                                col.id,
                                e.target.value as NoteDatabaseColumnType
                              )
                            }
                            aria-label={`نوع العمود ${col.name}`}
                            className="bg-zinc-900/68 backdrop-blur-xl border border-white/[0.14] rounded px-1 py-0.5 text-[9px] text-slate-300 focus:outline-none"
                          >
                            {COLUMN_TYPE_LABELS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          {columns.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveColumn(col.id)}
                              aria-label={`حذف عمود ${col.name}`}
                              className="p-0.5 text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </th>
                ))}
                {!locked && <th className="w-8 p-1" aria-label="إجراءات" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-slate-400/10 last:border-b-0 hover:bg-white/[0.02]"
                >
                  {columns.map((col, cIdx) => {
                    const val = row.cells[col.id] ?? '';
                    return (
                      <td
                        key={col.id}
                        className="p-1.5 border-l border-slate-400/10 last:border-l-0 align-top"
                      >
                        {col.type === 'checkbox' ? (
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() =>
                              handleUpdateCell(
                                row.id,
                                col.id,
                                val === 'true' ? 'false' : 'true'
                              )
                            }
                            aria-label={`تبديل ${col.name}`}
                            className="flex items-center justify-center p-1 text-sky-300"
                          >
                            {val === 'true' ? (
                              <CheckSquare className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-500" />
                            )}
                          </button>
                        ) : col.type === 'date' ? (
                          <input
                            type="date"
                            value={val}
                            disabled={locked}
                            onChange={(e) =>
                              handleUpdateCell(row.id, col.id, e.target.value)
                            }
                            className="w-full [color-scheme:dark] bg-white/[0.03] border border-white/10 rounded-md px-1.5 py-0.5 text-[11px] text-slate-200 focus:outline-none focus:border-sky-400"
                          />
                        ) : col.type === 'number' ? (
                          <input
                            type="number"
                            value={val}
                            disabled={locked}
                            onChange={(e) =>
                              handleUpdateCell(row.id, col.id, e.target.value)
                            }
                            placeholder="0"
                            className="w-full bg-transparent text-[11px] font-mono text-slate-200 focus:outline-none"
                          />
                        ) : col.type === 'url' ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="url"
                              value={val}
                              disabled={locked}
                              onChange={(e) =>
                                handleUpdateCell(row.id, col.id, e.target.value)
                              }
                              placeholder="https://..."
                              dir="ltr"
                              className="w-full bg-transparent text-[11px] text-sky-300 focus:outline-none min-w-0"
                            />
                            {/^https?:\/\//i.test(val) && (
                              <a
                                href={val}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="فتح الرابط"
                                className="p-1 text-sky-300 hover:text-white shrink-0"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        ) : col.type === 'status' || col.type === 'select' ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={val}
                              disabled={locked}
                              list={`opts-${col.id}`}
                              onChange={(e) =>
                                handleUpdateCell(row.id, col.id, e.target.value)
                              }
                              placeholder="اختر..."
                              className={`w-full rounded-lg border px-2 py-0.5 text-[11px] font-bold focus:outline-none ${getStatusBadgeClass(
                                val
                              )}`}
                            />
                            <datalist id={`opts-${col.id}`}>
                              {DEFAULT_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt} />
                              ))}
                            </datalist>
                          </div>
                        ) : (
                          <AutoResizeTextarea
                            minHeightPx={22}
                            value={val}
                            readOnly={locked}
                            onChange={(e) =>
                              handleUpdateCell(row.id, col.id, e.target.value)
                            }
                            placeholder={cIdx === 0 ? 'عنوان السجل...' : '...'}
                            className={`px-1 py-0.5 ${
                              cIdx === 0
                                ? 'font-bold text-white'
                                : 'text-slate-300'
                            }`}
                          />
                        )}
                      </td>
                    );
                  })}
                  {!locked && (
                    <td className="p-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.id)}
                        aria-label="حذف السجل"
                        className="p-1 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length + (locked ? 0 : 1)}
                    className="p-4 text-center text-[11px] text-slate-500"
                  >
                    لا توجد سجلات بعد — اضغط + سجل للإضافة
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Kanban Board View */}
      {viewMode === 'board' && groupColumn && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {boardGroups.map((groupVal) => {
            const laneRows = rows.filter((r) => {
              const cellVal = (r.cells[groupColumn.id] || '').trim() || 'غير مصنف';
              return cellVal === groupVal;
            });
            return (
              <div
                key={groupVal}
                className="min-w-[200px] max-w-[240px] flex-1 rounded-xl border border-white/[0.12] bg-white/[0.02] p-2 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${getStatusBadgeClass(
                      groupVal
                    )}`}
                  >
                    {groupVal}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                    {laneRows.length}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {laneRows.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-xl border border-white/[0.12] bg-zinc-900/72 backdrop-blur-2xl p-2 space-y-1.5"
                    >
                      <AutoResizeTextarea
                        minHeightPx={22}
                        value={row.cells[titleColumn.id] || ''}
                        readOnly={locked}
                        onChange={(e) =>
                          handleUpdateCell(row.id, titleColumn.id, e.target.value)
                        }
                        placeholder="بطاقة جديدة..."
                        className="text-xs font-bold text-white"
                      />
                      <div className="flex items-center justify-between gap-1 flex-wrap">
                        {!locked && (
                          <select
                            value={row.cells[groupColumn.id] || ''}
                            onChange={(e) =>
                              handleUpdateCell(row.id, groupColumn.id, e.target.value)
                            }
                            aria-label="تغيير حالة البطاقة"
                            className="bg-zinc-900/68 backdrop-blur-xl border border-white/[0.14] rounded-md px-1.5 py-0.5 text-[10px] text-slate-300 focus:outline-none"
                          >
                            {boardGroups.map((opt) => (
                              <option key={opt} value={opt === 'غير مصنف' ? '' : opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        )}
                        {!locked && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.id)}
                            aria-label="حذف البطاقة"
                            className="p-0.5 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                {!locked && (
                  <button
                    type="button"
                    onClick={() =>
                      handleAddRow({
                        [groupColumn.id]: groupVal === 'غير مصنف' ? '' : groupVal,
                      })
                    }
                    className="w-full py-1 rounded-lg border border-dashed border-white/[0.14] hover:bg-white/[0.04] text-[10px] text-slate-400 hover:text-white transition-colors"
                  >
                    + بطاقة
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Add Column */}
      {!locked && viewMode === 'table' && (
        <div className="flex items-center justify-between gap-2 pt-0.5">
          {addingCol ? (
            <form onSubmit={handleAddColumn} className="flex items-center gap-1.5 flex-wrap">
              <input
                type="text"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="اسم الحقل الجديد..."
                autoFocus
                className="bg-black/40 border border-white/[0.15] rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none focus:border-sky-400"
              />
              <select
                value={newColType}
                onChange={(e) => setNewColType(e.target.value as NoteDatabaseColumnType)}
                aria-label="نوع الحقل الجديد"
                className="bg-zinc-900/68 backdrop-blur-xl border border-white/[0.15] rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none"
              >
                {COLUMN_TYPE_LABELS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg bg-zinc-200 text-zinc-950 text-[11px] font-bold"
              >
                إضافة
              </button>
              <button
                type="button"
                onClick={() => setAddingCol(false)}
                className="px-2 py-1 rounded-lg text-[11px] text-slate-400 hover:text-white"
              >
                إلغاء
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingCol(true)}
              className="text-[10px] text-slate-400 hover:text-sky-300 px-2 py-1 rounded-lg bg-white/[0.03] border border-white/[0.12]"
            >
              + إضافة حقل / عمود
            </button>
          )}
        </div>
      )}
    </div>
  );
};
