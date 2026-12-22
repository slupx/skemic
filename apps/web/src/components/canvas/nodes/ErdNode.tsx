import type { ErdColumn, ErdNodeData } from '@skemic/shared';
import {
  Handle,
  NodeResizeControl,
  Position,
  ResizeControlVariant,
  type NodeProps,
} from '@xyflow/react';
import { KeyRound, Plus, X } from 'lucide-react';
import { useCanvasStore } from '../../../store/canvas-store';

export function ErdNode({ id, data, selected }: NodeProps) {
  const erd = data as ErdNodeData;
  const readOnly = useCanvasStore((s) => s.readOnly);
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);

  function updateColumn(colId: string, patch: Partial<ErdColumn>) {
    updateNodeData(id, {
      columns: erd.columns.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
    });
  }

  function cycleKey(col: ErdColumn) {
    if (!col.isPrimaryKey && !col.isForeignKey) {
      updateColumn(col.id, { isPrimaryKey: true, isForeignKey: false });
    } else if (col.isPrimaryKey) {
      updateColumn(col.id, { isPrimaryKey: false, isForeignKey: true });
    } else {
      updateColumn(col.id, { isPrimaryKey: false, isForeignKey: false });
    }
  }

  function addColumn() {
    const next: ErdColumn = {
      id: `col_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`,
      name: `col_${erd.columns.length + 1}`,
      type: 'varchar',
    };
    updateNodeData(id, { columns: [...erd.columns, next] });
  }

  function removeColumn(colId: string) {
    if (erd.columns.length <= 1) return;
    updateNodeData(id, { columns: erd.columns.filter((c) => c.id !== colId) });
  }

  return (
    <div
      className={`relative w-full min-w-[170px] rounded-xl border bg-white shadow-[0_3px_12px_rgba(0,0,0,0.05)] transition dark:bg-[#18181d] dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)] ${
        selected
          ? 'border-brand ring-2 ring-brand/15'
          : 'border-neutral-200/90 dark:border-neutral-700/80'
      }`}
    >
      {/* Horizontal-only resize controls */}
      {!readOnly && selected && (
        <>
          <NodeResizeControl
            position="left"
            variant={ResizeControlVariant.Line}
            minWidth={170}
            style={{
              width: 8,
              border: 'none',
              background: 'transparent',
              cursor: 'ew-resize',
            }}
          />
          <NodeResizeControl
            position="right"
            variant={ResizeControlVariant.Line}
            minWidth={170}
            style={{
              width: 8,
              border: 'none',
              background: 'transparent',
              cursor: 'ew-resize',
            }}
          />
        </>
      )}

      {/* Table Header */}
      <div className="border-b border-neutral-200/80 px-3 py-2 dark:border-neutral-800">
        {readOnly ? (
          <div className="truncate text-[14px] font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {erd.tableName}
          </div>
        ) : (
          <input
            type="text"
            value={erd.tableName}
            aria-label="Table name"
            onChange={(e) => updateNodeData(id, { tableName: e.target.value })}
            className="nodrag w-full bg-transparent text-[14px] font-bold tracking-tight text-neutral-900 outline-none placeholder:text-neutral-300 dark:text-neutral-100 dark:placeholder:text-neutral-600"
            placeholder="table_name"
          />
        )}
      </div>

      {/* Columns */}
      <div className="py-1">
        {erd.columns.map((col) => {
          const hasKey = Boolean(col.isPrimaryKey || col.isForeignKey);
          return (
            <div
              key={col.id}
              className="group/row relative flex items-center justify-between gap-2 px-3 py-1 hover:bg-neutral-50/90 dark:hover:bg-neutral-800/50"
            >
              {/* Left per-column handle (source + ConnectionMode.Loose allows dragging from & to either side) */}
              <Handle
                type="source"
                position={Position.Left}
                id={`${col.id}-left`}
                className="!left-0 !h-2.5 !w-2.5 !border-2 !border-white !bg-neutral-400 !opacity-0 transition group-hover/row:!opacity-100 hover:!bg-brand dark:!border-[#18181d]"
              />

              {/* Column name (+ active PK/FK badge only when set) */}
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                {hasKey && (
                  <button
                    type="button"
                    disabled={readOnly}
                    title={readOnly ? undefined : 'Click to cycle PK / FK / none'}
                    onClick={() => !readOnly && cycleKey(col)}
                    className={`nodrag shrink-0 rounded px-1 py-0.5 text-[9px] font-bold tracking-wide uppercase ${
                      readOnly ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      col.isPrimaryKey
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-400'
                        : 'bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-400'
                    }`}
                  >
                    {col.isPrimaryKey ? 'PK' : 'FK'}
                  </button>
                )}

                {readOnly ? (
                  <span className="truncate text-[13px] font-medium text-neutral-800 dark:text-neutral-200">
                    {col.name}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={col.name}
                    aria-label="Column name"
                    onChange={(e) => updateColumn(col.id, { name: e.target.value })}
                    className="nodrag min-w-0 flex-1 bg-transparent text-[13px] font-medium text-neutral-800 outline-none dark:text-neutral-200"
                    placeholder="column"
                  />
                )}
              </div>

              {/* Right group: datatype shifts smoothly left on hover as actions expand in-flow */}
              <div className="flex shrink-0 items-center">
                {readOnly ? (
                  <span className="text-right text-[13px] text-neutral-400 dark:text-neutral-500">
                    {col.type}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={col.type}
                    aria-label="Column type"
                    onChange={(e) => updateColumn(col.id, { type: e.target.value })}
                    className="nodrag w-16 bg-transparent text-right text-[13px] text-neutral-400 outline-none focus:text-neutral-700 dark:text-neutral-500 dark:focus:text-neutral-200"
                    placeholder="type"
                  />
                )}

                {!readOnly && (
                  <div className="nodrag flex max-w-0 items-center gap-0.5 overflow-hidden opacity-0 transition-all duration-150 group-hover/row:ml-1.5 group-hover/row:max-w-[44px] group-hover/row:opacity-100">
                    <button
                      type="button"
                      title="Toggle PK / FK"
                      onClick={() => cycleKey(col)}
                      className={`cursor-pointer rounded p-0.5 transition hover:bg-neutral-200/70 dark:hover:bg-neutral-700 ${
                        hasKey ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                      }`}
                    >
                      <KeyRound className="h-3 w-3" />
                    </button>
                    {erd.columns.length > 1 && (
                      <button
                        type="button"
                        title="Remove column"
                        onClick={() => removeColumn(col.id)}
                        className="cursor-pointer rounded p-0.5 text-neutral-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Right per-column handle */}
              <Handle
                type="source"
                position={Position.Right}
                id={`${col.id}-right`}
                className="!right-0 !h-2.5 !w-2.5 !border-2 !border-white !bg-neutral-400 !opacity-0 transition group-hover/row:!opacity-100 hover:!bg-brand dark:!border-[#18181d]"
              />
            </div>
          );
        })}
      </div>

      {/* Add column button */}
      {!readOnly && selected && (
        <div className="border-t border-neutral-100 px-2 py-1 dark:border-neutral-800">
          <button
            type="button"
            onClick={addColumn}
            className="nodrag flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-medium text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
          >
            <Plus className="h-3 w-3" />
            Add column
          </button>
        </div>
      )}
    </div>
  );
}
