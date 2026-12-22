import type { ShapeKind, ShapeNodeData } from '@skemic/shared';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import { useCanvasStore } from '../../../store/canvas-store';

const SHAPE_COLORS = [
  { fill: '#FFFFFF', stroke: '#D4D4D8' },
  { fill: '#FFF1F2', stroke: '#FDA4AF' },
  { fill: '#FEF3C7', stroke: '#FCD34D' },
  { fill: '#DCFCE7', stroke: '#86EFAC' },
  { fill: '#E0F2FE', stroke: '#7DD3FC' },
  { fill: '#F3E8FF', stroke: '#D8B4FE' },
];

const SHAPE_KINDS: { kind: ShapeKind; label: string }[] = [
  { kind: 'rectangle', label: 'Rect' },
  { kind: 'rounded', label: 'Round' },
  { kind: 'rhombus', label: 'Diamond' },
  { kind: 'ellipse', label: 'Ellipse' },
];

export function ShapeNode({ id, data, selected }: NodeProps) {
  const shape = data as ShapeNodeData;
  const readOnly = useCanvasStore((s) => s.readOnly);
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);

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
        <div className="nodrag absolute -top-11 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-neutral-200/90 bg-white px-2 py-1 shadow-md">
          {SHAPE_KINDS.map((item) => (
            <button
              key={item.kind}
              type="button"
              onClick={() => updateNodeData(id, { kind: item.kind })}
              className={`cursor-pointer rounded-md px-1.5 py-0.5 text-[11px] font-medium transition ${
                shape.kind === item.kind
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-500 hover:bg-neutral-100'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="mx-0.5 h-3.5 w-px bg-neutral-200" />
          {SHAPE_COLORS.map((c) => (
            <button
              key={c.fill}
              type="button"
              aria-label={`Color ${c.fill}`}
              onClick={() => updateNodeData(id, { fill: c.fill, stroke: c.stroke })}
              style={{ backgroundColor: c.fill, borderColor: c.stroke }}
              className={`h-4 w-4 cursor-pointer rounded-full border-2 transition hover:scale-110 ${
                shape.fill === c.fill ? 'ring-2 ring-brand/40' : ''
              }`}
            />
          ))}
        </div>
      )}

      {/* Crisp SVG shape */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {shape.kind === 'rectangle' && (
          <rect
            x="1"
            y="1"
            width="98"
            height="98"
            rx="2"
            fill={shape.fill}
            stroke={selected ? '#FF1249' : shape.stroke}
            strokeWidth="1.8"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {shape.kind === 'rounded' && (
          <rect
            x="1"
            y="1"
            width="98"
            height="98"
            rx="12"
            fill={shape.fill}
            stroke={selected ? '#FF1249' : shape.stroke}
            strokeWidth="1.8"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {shape.kind === 'rhombus' && (
          <polygon
            points="50,2 98,50 50,98 2,50"
            fill={shape.fill}
            stroke={selected ? '#FF1249' : shape.stroke}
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
            fill={shape.fill}
            stroke={selected ? '#FF1249' : shape.stroke}
            strokeWidth="1.8"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>

      {/* Centered Label */}
      <div className="relative flex h-full w-full items-center justify-center p-3">
        {readOnly ? (
          <span className="text-center text-sm font-medium text-neutral-800">{shape.label}</span>
        ) : (
          <input
            type="text"
            value={shape.label}
            aria-label="Shape label"
            onChange={(e) => updateNodeData(id, { label: e.target.value })}
            className="nodrag w-full bg-transparent text-center text-sm font-medium text-neutral-800 outline-none placeholder:text-neutral-400"
            placeholder="Label"
          />
        )}
      </div>

      {/* 4 directional handles (source + ConnectionMode.Loose allows dragging from/to any side) */}
      <Handle
        type="source"
        position={Position.Top}
        id="top"
        className="!top-0 !h-2.5 !w-2.5 !border-2 !border-white !bg-neutral-400 !opacity-0 transition group-hover:!opacity-100 hover:!bg-brand"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className="!right-0 !h-2.5 !w-2.5 !border-2 !border-white !bg-neutral-400 !opacity-0 transition group-hover:!opacity-100 hover:!bg-brand"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className="!bottom-0 !h-2.5 !w-2.5 !border-2 !border-white !bg-neutral-400 !opacity-0 transition group-hover:!opacity-100 hover:!bg-brand"
      />
      <Handle
        type="source"
        position={Position.Left}
        id="left"
        className="!left-0 !h-2.5 !w-2.5 !border-2 !border-white !bg-neutral-400 !opacity-0 transition group-hover:!opacity-100 hover:!bg-brand"
      />
    </div>
  );
}
