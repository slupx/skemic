import type { StickyNodeData } from '@skemic/shared';
import { NodeResizer, type NodeProps } from '@xyflow/react';
import { useCanvasStore } from '../../../store/canvas-store';
import { useThemeStore } from '../../../store/theme-store';

const STICKY_COLORS = [
  { light: '#FEF3C7', dark: '#3A2E14', darkBorder: '#6B5422' },
  { light: '#FFE4E6', dark: '#3D1C24', darkBorder: '#753345' },
  { light: '#DCFCE7', dark: '#173322', darkBorder: '#2C6342' },
  { light: '#E0F2FE', dark: '#162C40', darkBorder: '#2A567C' },
  { light: '#F3E8FF', dark: '#2D1E40', darkBorder: '#583B7D' },
];

export function StickyNode({ id, data, selected }: NodeProps) {
  const sticky = data as StickyNodeData;
  const theme = useThemeStore((s) => s.theme);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);

  const isDark = theme === 'dark';
  const matched = STICKY_COLORS.find((c) => c.light.toUpperCase() === sticky.color.toUpperCase());
  const effectiveBg = isDark ? (matched?.dark ?? '#3A2E14') : sticky.color;

  return (
    <div
      style={{
        backgroundColor: effectiveBg,
        borderColor: isDark ? (matched?.darkBorder ?? '#6B5422') : 'rgba(0,0,0,0.06)',
      }}
      className={`relative flex h-full w-full min-h-[110px] min-w-[150px] flex-col rounded-none border p-3.5 shadow-[0_6px_18px_rgba(0,0,0,0.09),0_2px_4px_rgba(0,0,0,0.05)] transition dark:shadow-[0_12px_30px_rgba(0,0,0,0.55),0_3px_8px_rgba(0,0,0,0.35)] ${
        readOnly && selected ? 'ring-1 ring-brand' : ''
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
        <div className="nodrag absolute -top-10 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-neutral-200/90 bg-white px-2.5 py-1.5 shadow-md dark:border-neutral-700/80 dark:bg-[#18181d]">
          {STICKY_COLORS.map((c) => (
            <button
              key={c.light}
              type="button"
              aria-label={`Sticky color ${c.light}`}
              onClick={() => updateNodeData(id, { color: c.light })}
              style={{
                backgroundColor: isDark ? c.dark : c.light,
                borderColor: isDark ? c.darkBorder : 'rgba(0,0,0,0.15)',
              }}
              className={`h-4 w-4 cursor-pointer rounded-full border transition hover:scale-110 ${
                sticky.color.toUpperCase() === c.light.toUpperCase() ? 'ring-2 ring-brand/40' : ''
              }`}
            />
          ))}
        </div>
      )}

      {readOnly ? (
        <div className="h-full w-full whitespace-pre-wrap text-sm leading-relaxed text-neutral-800 dark:text-neutral-100">
          {sticky.text || <span className="text-neutral-400 dark:text-neutral-500">Empty note</span>}
        </div>
      ) : (
        <textarea
          value={sticky.text}
          aria-label="Sticky note text"
          onChange={(e) => updateNodeData(id, { text: e.target.value })}
          placeholder="Write a note..."
          className="nodrag h-full w-full resize-none bg-transparent text-sm leading-relaxed text-neutral-800 outline-none placeholder:text-neutral-500/70 dark:text-neutral-100 dark:placeholder:text-neutral-400/60"
        />
      )}
    </div>
  );
}
