import { useState } from 'react';
import type { CanvasNodeType, ShapeKind } from '@skemic/shared';
import {
  Circle,
  Database,
  Diamond,
  Frame,
  RectangleHorizontal,
  Square,
  StickyNote,
  Trash2,
  Type,
} from 'lucide-react';
import { useCanvasStore } from '../../store/canvas-store';

interface CanvasToolbarProps {
  onSpawnNode: (type: CanvasNodeType, options?: { shapeKind?: ShapeKind }) => void;
}

const SHAPE_ITEMS: { kind: ShapeKind; label: string; icon: typeof Square }[] = [
  { kind: 'rectangle', label: 'Rectangle', icon: Square },
  { kind: 'rounded', label: 'Rounded', icon: RectangleHorizontal },
  { kind: 'rhombus', label: 'Rhombus', icon: Diamond },
  { kind: 'ellipse', label: 'Ellipse', icon: Circle },
];

export function CanvasToolbar({ onSpawnNode }: CanvasToolbarProps) {
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);

  const readOnly = useCanvasStore((s) => s.readOnly);
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);

  if (readOnly) return null;

  const hasSelection = nodes.some((n) => n.selected) || edges.some((e) => e.selected);

  return (
    <div className="fixed bottom-5 left-1/2 z-20 -translate-x-1/2">
      <div className="relative flex items-center gap-1 rounded-2xl border border-neutral-200/90 bg-white/95 px-2 py-1.5 shadow-[0_6px_24px_rgba(0,0,0,0.08)] backdrop-blur-xs">
        {/* ERD Table */}
        <button
          type="button"
          title="Add ERD Table"
          onClick={() => {
            setShapeMenuOpen(false);
            onSpawnNode('erd');
          }}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
        >
          <Database className="h-[18px] w-[18px]" />
        </button>

        {/* Shapes menu */}
        <div className="relative">
          <button
            type="button"
            title="Add Shape"
            onClick={() => setShapeMenuOpen((v) => !v)}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition ${
              shapeMenuOpen
                ? 'bg-neutral-100 text-neutral-900'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
            }`}
          >
            <Diamond className="h-[18px] w-[18px]" />
          </button>

          {shapeMenuOpen && (
            <div className="absolute bottom-12 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-neutral-200/90 bg-white p-1 shadow-lg">
              {SHAPE_ITEMS.map(({ kind, label, icon: Icon }) => (
                <button
                  key={kind}
                  type="button"
                  title={label}
                  onClick={() => {
                    setShapeMenuOpen(false);
                    onSpawnNode('shape', { shapeKind: kind });
                  }}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Frame */}
        <button
          type="button"
          title="Add Frame (for SVG export)"
          onClick={() => {
            setShapeMenuOpen(false);
            onSpawnNode('frame');
          }}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
        >
          <Frame className="h-[18px] w-[18px]" />
        </button>

        {/* Text */}
        <button
          type="button"
          title="Add Text"
          onClick={() => {
            setShapeMenuOpen(false);
            onSpawnNode('text');
          }}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
        >
          <Type className="h-[18px] w-[18px]" />
        </button>

        {/* Sticky Note */}
        <button
          type="button"
          title="Add Sticky Note"
          onClick={() => {
            setShapeMenuOpen(false);
            onSpawnNode('sticky');
          }}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
        >
          <StickyNote className="h-[18px] w-[18px]" />
        </button>

        {/* Delete selected */}
        {hasSelection && (
          <>
            <div className="mx-1 h-5 w-px bg-neutral-200" />
            <button
              type="button"
              title="Delete selected (Backspace)"
              onClick={deleteSelected}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-neutral-500 transition hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-[18px] w-[18px]" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
