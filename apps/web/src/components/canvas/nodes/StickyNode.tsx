import type { StickyNodeData } from '@skemic/shared';
import { NodeResizer, type NodeProps } from '@xyflow/react';
import { useCanvasStore } from '../../../store/canvas-store';

const STICKY_COLORS = ['#FEF3C7', '#FFE4E6', '#DCFCE7', '#E0F2FE', '#F3E8FF'];

export function StickyNode({ id, data, selected }: NodeProps) {
  const sticky = data as StickyNodeData;
  const readOnly = useCanvasStore((s) => s.readOnly);
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);

  return (
    <div
      style={{ backgroundColor: sticky.color }}
      className={`relative flex h-full w-full min-h-[110px] min-w-[150px] flex-col rounded-none p-3.5 shadow-[0_4px_14px_rgba(0,0,0,0.06)] transition ${
        selected ? 'ring-2 ring-brand' : 'ring-1 ring-black/5'
      }`}
    >
      {!readOnly && (
        <NodeResizer
          isVisible={selected}
          minWidth={150}
          minHeight={110}
          lineClassName="!border-brand"
          handleClassName="!h-2.5 !w-2.5 !rounded-full !border-2 !border-white !bg-brand"
        />
      )}

      {!readOnly && selected && (
        <div className="nodrag absolute -top-10 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-neutral-200/90 bg-white px-2.5 py-1.5 shadow-md">
          {STICKY_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Sticky color ${color}`}
              onClick={() => updateNodeData(id, { color })}
              style={{ backgroundColor: color }}
              className={`h-4 w-4 cursor-pointer rounded-full border border-black/15 transition hover:scale-110 ${
                sticky.color === color ? 'ring-2 ring-brand/40' : ''
              }`}
            />
          ))}
        </div>
      )}

      {readOnly ? (
        <div className="h-full w-full whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">
          {sticky.text || <span className="text-neutral-400">Empty note</span>}
        </div>
      ) : (
        <textarea
          value={sticky.text}
          aria-label="Sticky note text"
          onChange={(e) => updateNodeData(id, { text: e.target.value })}
          placeholder="Write a note..."
          className="nodrag h-full w-full resize-none bg-transparent text-sm leading-relaxed text-neutral-800 outline-none placeholder:text-neutral-500/70"
        />
      )}
    </div>
  );
}
