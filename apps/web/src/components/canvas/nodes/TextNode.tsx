import type { TextNodeData } from '@skemic/shared';
import { NodeResizer, type NodeProps } from '@xyflow/react';
import { useCanvasStore } from '../../../store/canvas-store';

const FONT_SIZES = [
  { label: 'S', size: 14 },
  { label: 'M', size: 18 },
  { label: 'L', size: 26 },
];

export function TextNode({ id, data, selected }: NodeProps) {
  const textData = data as TextNodeData;
  const readOnly = useCanvasStore((s) => s.readOnly);
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);

  return (
    <div
      className={`relative h-full w-full min-h-[36px] min-w-[100px] rounded-none px-2 py-1 transition ${
        selected ? 'bg-white/70 ring-1 ring-brand/60' : 'hover:ring-1 hover:ring-neutral-300'
      }`}
    >
      {!readOnly && (
        <NodeResizer
          isVisible={selected}
          minWidth={100}
          minHeight={36}
          lineClassName="!border-brand"
          handleClassName="!h-2.5 !w-2.5 !rounded-full !border-2 !border-white !bg-brand"
        />
      )}

      {!readOnly && selected && (
        <div className="nodrag absolute -top-10 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-neutral-200/90 bg-white px-1.5 py-1 shadow-md">
          {FONT_SIZES.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => updateNodeData(id, { fontSize: opt.size })}
              className={`cursor-pointer rounded-md px-2 py-0.5 text-xs font-semibold transition ${
                textData.fontSize === opt.size
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-500 hover:bg-neutral-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {readOnly ? (
        <div
          style={{ fontSize: textData.fontSize, color: textData.color }}
          className="h-full w-full overflow-hidden whitespace-pre-wrap break-words font-medium"
        >
          {textData.text}
        </div>
      ) : (
        <textarea
          value={textData.text}
          aria-label="Canvas text"
          onChange={(e) => updateNodeData(id, { text: e.target.value })}
          style={{ fontSize: textData.fontSize, color: textData.color }}
          className="nodrag h-full w-full resize-none bg-transparent font-medium outline-none"
          placeholder="Type text..."
        />
      )}
    </div>
  );
}
