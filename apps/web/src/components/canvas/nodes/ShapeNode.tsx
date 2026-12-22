import type { ShapeKind, ShapeNodeData } from '@skemic/shared';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import { useCanvasStore } from '../../../store/canvas-store';
import { useThemeStore } from '../../../store/theme-store';

const SHAPE_COLORS = [
  { fill: '#FFFFFF', stroke: '#D4D4D8', darkFill: '#18181D', darkStroke: '#3A3A44' },
  { fill: '#FFF1F2', stroke: '#FDA4AF', darkFill: '#3B1923', darkStroke: '#9F3A56' },
  { fill: '#FEF3C7', stroke: '#FCD34D', darkFill: '#362912', darkStroke: '#9A7426' },
  { fill: '#DCFCE7', stroke: '#86EFAC', darkFill: '#153322', darkStroke: '#2E7D52' },
  { fill: '#E0F2FE', stroke: '#7DD3FC', darkFill: '#142B3E', darkStroke: '#2F6E9E' },
  { fill: '#F3E8FF', stroke: '#D8B4FE', darkFill: '#2B1E3E', darkStroke: '#744DA9' },
];

const SHAPE_KINDS: { kind: ShapeKind; label: string }[] = [
  { kind: 'rectangle', label: 'Rect' },
  { kind: 'rounded', label: 'Round' },
  { kind: 'rhombus', label: 'Diamond' },
  { kind: 'ellipse', label: 'Ellipse' },
];

export function ShapeNode({ id, data, selected }: NodeProps) {
  const shape = data as ShapeNodeData;
  const theme = useThemeStore((s) => s.theme);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);

  const isDark = theme === 'dark';
  const matched = SHAPE_COLORS.find((c) => c.fill.toUpperCase() === shape.fill.toUpperCase());
  const effectiveFill = isDark ? (matched?.darkFill ?? '#18181D') : shape.fill;
  const effectiveStroke = selected
    ? '#FF1249'
    : isDark
      ? (matched?.darkStroke ?? '#3A3A44')
      : shape.stroke;
  const textColorClass = isDark ? 'text-neutral-100' : 'text-neutral-800';

  const isCssBoxShape = shape.kind === 'rectangle' || shape.kind === 'rounded';

  return (
    <div className="group relative h-full w-full min-h-[56px] min-w-[96px]">
      {!readOnly && (
        <NodeResizer
          isVisible={selected}
          minWidth={96}
          minHeight={56}
          lineClassName="!border-brand"
          handleClassName="!h-2.5 !w-2.5 !rounded-full !border-2 !border-white !bg-brand"
        />
      )}

      {/* Floating style controls when selected */}
      {!readOnly && selected && (
        <div className="nodrag absolute -top-11 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-neutral-200/90 bg-white px-2 py-1 shadow-md dark:border-neutral-700/80 dark:bg-[#18181d]">
          {SHAPE_KINDS.map((item) => (
            <button
              key={item.kind}
              type="button"
              onClick={() => updateNodeData(id, { kind: item.kind })}
              className={`cursor-pointer rounded-md px-1.5 py-0.5 text-[11px] font-medium transition ${
                shape.kind === item.kind
                  ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                  : 'text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="mx-0.5 h-3.5 w-px bg-neutral-200 dark:bg-neutral-700" />
          {SHAPE_COLORS.map((c) => (
            <button
              key={c.fill}
              type="button"
              aria-label={`Color ${c.fill}`}
              onClick={() => updateNodeData(id, { fill: c.fill, stroke: c.stroke })}
              style={{
                backgroundColor: isDark ? c.darkFill : c.fill,
                borderColor: isDark ? c.darkStroke : c.stroke,
              }}
              className={`h-4 w-4 cursor-pointer rounded-full border-2 transition hover:scale-110 ${
                shape.fill.toUpperCase() === c.fill.toUpperCase() ? 'ring-2 ring-brand/40' : ''
              }`}
            />
          ))}
        </div>
      )}

      {/* Rectangle & Rounded use true CSS border-radius (consistent circular corners at any aspect ratio) */}
      {isCssBoxShape ? (
        <div
          style={{
            backgroundColor: effectiveFill,
            borderColor: effectiveStroke,
          }}
          className={`pointer-events-none absolute inset-0 border-[1.75px] transition-colors ${
            shape.kind === 'rounded' ? 'rounded-2xl' : 'rounded-[3px]'
          }`}
        />
      ) : (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {shape.kind === 'rhombus' && (
            <polygon
              points="50,2 98,50 50,98 2,50"
              fill={effectiveFill}
              stroke={effectiveStroke}
              strokeWidth="1.8"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {shape.kind === 'ellipse' && (
            <ellipse
              cx="50"
              cy="50"
              rx="48.5"
              ry="48.5"
              fill={effectiveFill}
              stroke={effectiveStroke}
              strokeWidth="1.8"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
      )}

      {/* Centered Label */}
      <div className="relative flex h-full w-full items-center justify-center p-3">
        {readOnly ? (
          <span className={`text-center text-sm font-medium ${textColorClass}`}>
            {shape.label}
          </span>
        ) : (
          <input
            type="text"
            value={shape.label}
            aria-label="Shape label"
            onChange={(e) => updateNodeData(id, { label: e.target.value })}
            className={`nodrag w-full bg-transparent text-center text-sm font-medium outline-none placeholder:text-neutral-400 ${textColorClass}`}
            placeholder="Label"
          />
        )}
      </div>

      {/* 4 directional handles */}
      <Handle
        type="source"
        position={Position.Top}
        id="top"
        className="!top-0 !h-2.5 !w-2.5 !border-2 !border-white !bg-neutral-400 !opacity-0 transition group-hover:!opacity-100 hover:!bg-brand dark:!border-[#18181d]"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className="!right-0 !h-2.5 !w-2.5 !border-2 !border-white !bg-neutral-400 !opacity-0 transition group-hover:!opacity-100 hover:!bg-brand dark:!border-[#18181d]"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className="!bottom-0 !h-2.5 !w-2.5 !border-2 !border-white !bg-neutral-400 !opacity-0 transition group-hover:!opacity-100 hover:!bg-brand dark:!border-[#18181d]"
      />
      <Handle
        type="source"
        position={Position.Left}
        id="left"
        className="!left-0 !h-2.5 !w-2.5 !border-2 !border-white !bg-neutral-400 !opacity-0 transition group-hover:!opacity-100 hover:!bg-brand dark:!border-[#18181d]"
      />
    </div>
  );
}
