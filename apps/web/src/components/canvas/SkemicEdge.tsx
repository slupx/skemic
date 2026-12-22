import type { CanvasEdgeStyle } from '@skemic/shared';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  Position,
  useInternalNode,
  type EdgeProps,
} from '@xyflow/react';
import { Minus, MoveUpRight, Spline, Trash2 } from 'lucide-react';
import { useCanvasStore } from '../../store/canvas-store';
import { useThemeStore } from '../../store/theme-store';

function nudgeTowardNode(
  x: number,
  y: number,
  position: Position,
  amount: number,
): [number, number] {
  switch (position) {
    case Position.Left:
      return [x + amount, y];
    case Position.Right:
      return [x - amount, y];
    case Position.Top:
      return [x, y + amount];
    case Position.Bottom:
      return [x, y - amount];
  }
}

const EDGE_STYLES: { style: CanvasEdgeStyle; label: string; icon: typeof Spline }[] = [
  { style: 'bezier', label: 'Smooth', icon: Spline },
  { style: 'arrow', label: 'Arrow', icon: MoveUpRight },
  { style: 'dashed', label: 'Dashed', icon: Minus },
];

export function SkemicEdge({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
}: EdgeProps) {
  const theme = useThemeStore((s) => s.theme);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const updateEdgeStyle = useCanvasStore((s) => s.updateEdgeStyle);
  const deleteEdge = useCanvasStore((s) => s.deleteEdge);

  const sourceInternal = useInternalNode(source);
  const targetInternal = useInternalNode(target);

  const styleType: CanvasEdgeStyle =
    (data as { styleType?: CanvasEdgeStyle } | undefined)?.styleType ?? 'bezier';

  const isErdToErd =
    sourceInternal?.type === 'erd' && targetInternal?.type === 'erd';

  let edgePath: string;
  let labelX: number;
  let labelY: number;

  if (isErdToErd && sourceInternal && targetInternal) {
    const aLeft = sourceInternal.internals.positionAbsolute.x;
    const aWidth = sourceInternal.measured.width ?? 200;
    const aRight = aLeft + aWidth;

    const bLeft = targetInternal.internals.positionAbsolute.x;
    const bWidth = targetInternal.measured.width ?? 200;
    const bRight = bLeft + bWidth;

    let sx: number;
    let tx: number;
    let sPos: Position;
    let tPos: Position;

    if (aRight + 16 <= bLeft) {
      sx = aRight;
      sPos = Position.Right;
      tx = bLeft;
      tPos = Position.Left;
    } else if (bRight + 16 <= aLeft) {
      sx = aLeft;
      sPos = Position.Left;
      tx = bRight;
      tPos = Position.Right;
    } else {
      const rightDiff = Math.abs(aRight - bRight);
      const leftDiff = Math.abs(aLeft - bLeft);
      if (rightDiff <= leftDiff) {
        sx = aRight;
        sPos = Position.Right;
        tx = bRight;
        tPos = Position.Right;
      } else {
        sx = aLeft;
        sPos = Position.Left;
        tx = bLeft;
        tPos = Position.Left;
      }
    }

    [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX: sx,
      sourceY,
      sourcePosition: sPos,
      targetX: tx,
      targetY,
      targetPosition: tPos,
      borderRadius: 10,
      offset: 22,
    });
  } else {
    const hasArrow = styleType === 'arrow' || styleType === 'dashed';
    const [sx, sy] = nudgeTowardNode(sourceX, sourceY, sourcePosition, 5);
    // Stop arrowhead tip cleanly flush on the target border
    const [tx, ty] = nudgeTowardNode(
      targetX,
      targetY,
      targetPosition,
      hasArrow ? 4 : 5,
    );

    [edgePath, labelX, labelY] = getBezierPath({
      sourceX: sx,
      sourceY: sy,
      sourcePosition,
      targetX: tx,
      targetY: ty,
      targetPosition,
      curvature: 0.35,
    });
  }

  const hasArrow = !isErdToErd && (styleType === 'arrow' || styleType === 'dashed');
  const defaultStroke = theme === 'dark' ? '#52525e' : '#b8b8c2';
  const strokeColor = selected ? '#FF1249' : defaultStroke;
  const markerId = `skemic-arrow-${id}`;

  return (
    <>
      {hasArrow && (
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 12 12"
            refX="9.5"
            refY="6"
            markerUnits="userSpaceOnUse"
            markerWidth="13"
            markerHeight="13"
            orient="auto-start-reverse"
          >
            <path
              d="M 2.5 2.2 L 9.5 6 L 2.5 9.8"
              fill="none"
              stroke={strokeColor}
              strokeWidth={selected ? '2' : '1.75'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </marker>
        </defs>
      )}

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={hasArrow ? `url(#${markerId})` : undefined}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.25 : 1.75,
          strokeLinecap: 'round',
          strokeDasharray: !isErdToErd && styleType === 'dashed' ? '6 5' : undefined,
          transition: 'stroke 120ms ease, stroke-width 120ms ease',
        }}
      />

      {selected && !readOnly && (
        <EdgeLabelRenderer>
          {isErdToErd ? (
            <button
              type="button"
              title="Delete connection"
              onClick={() => deleteEdge(id)}
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                pointerEvents: 'all',
              }}
              className="nodrag nopan flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-neutral-200/90 bg-white text-neutral-500 shadow-xs transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-neutral-700 dark:bg-[#18181d] dark:text-neutral-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          ) : (
            <div
              style={{
                position: 'absolute',
                transform: `translate(-50%, -100%) translate(${labelX}px, ${Math.min(sourceY, targetY, labelY) - 16}px)`,
                pointerEvents: 'all',
              }}
              className="nodrag nopan flex items-center gap-0.5 rounded-xl border border-neutral-200/90 bg-white px-1.5 py-1 shadow-md dark:border-neutral-700/80 dark:bg-[#18181d]"
            >
              {EDGE_STYLES.map(({ style, label, icon: Icon }) => (
                <button
                  key={style}
                  type="button"
                  title={label}
                  onClick={() => updateEdgeStyle(id, style)}
                  className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition ${
                    styleType === style
                      ? 'bg-brand/10 text-brand'
                      : 'text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}

              <div className="mx-0.5 h-4 w-px bg-neutral-200 dark:bg-neutral-700" />

              <button
                type="button"
                title="Delete connection"
                onClick={() => deleteEdge(id)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-neutral-500 transition hover:bg-red-50 hover:text-red-600 dark:text-neutral-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </EdgeLabelRenderer>
      )}
    </>
  );
}
