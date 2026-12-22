import type { TextNodeData } from '@skemic/shared';
import { NodeResizer, type NodeProps } from '@xyflow/react';
import { useCanvasStore } from '../../../store/canvas-store';
import { useThemeStore } from '../../../store/theme-store';

const FONT_SIZES = [
  { label: 'S', size: 14 },
  { label: 'M', size: 18 },
  { label: 'L', size: 26 },
];

export function TextNode({ id, data, selected }: NodeProps) {
  const textData = data as TextNodeData;
  const theme = useThemeStore((s) => s.theme);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);

  const effectiveColor =
    theme === 'dark' && textData.color.toLowerCase() === '#171717'
      ? '#F4F4F6'
      : textData.color;

  return (
    <div
      className={`relative h-full w-full min-h-[36px] min-w-[100px] rounded-none px-2 py-1 transition ${
        selected
          ? `bg-white/70 dark:bg-white/5 ${readOnly ? 'ring-1 ring-brand/60' : ''}`
          : 'hover:ring-1 hover:ring-neutral-300 dark:hover:ring-neutral-700'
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
        <div className="nodrag absolute -top-10 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-neutral-200/90 bg-white px-1.5 py-1 shadow-md dark:border-neutral-700/80 dark:bg-[#18181d]">
          {FONT_SIZES.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => updateNodeData(id, { fontSize: opt.size })}
              className={`cursor-pointer rounded-md px-2 py-0.5 text-xs font-semibold transition ${
                textData.fontSize === opt.size
                  ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                  : 'text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {readOnly ? (
        <div
          style={{ fontSize: textData.fontSize, color: effectiveColor }}
          className="h-full w-full overflow-hidden whitespace-pre-wrap break-words font-medium"
        >
          {textData.text}
        </div>
      ) : (
        <textarea
          value={textData.text}
          aria-label="Canvas text"
          onChange={(e) => updateNodeData(id, { text: e.target.value })}
          style={{ fontSize: textData.fontSize, color: effectiveColor }}
          className="nodrag h-full w-full resize-none bg-transparent font-medium outline-none"
          placeholder="Type text..."
        />
      )}
    </div>
  );
}
