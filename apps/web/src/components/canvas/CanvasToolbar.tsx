import type { CanvasNodeType, ShapeKind } from "@skemic/shared";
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
} from "lucide-react";
import { useState } from "react";
import { useCanvasStore } from "../../store/canvas-store";

interface CanvasToolbarProps {
  onSpawnNode: (
    type: CanvasNodeType,
    options?: { shapeKind?: ShapeKind },
  ) => void;
}

const SHAPE_ITEMS: { kind: ShapeKind; label: string; icon: typeof Square }[] = [
  { kind: "rectangle", label: "Rectangle", icon: Square },
  { kind: "rounded", label: "Rounded", icon: RectangleHorizontal },
  { kind: "rhombus", label: "Rhombus", icon: Diamond },
  { kind: "ellipse", label: "Ellipse", icon: Circle },
];

export function CanvasToolbar({ onSpawnNode }: CanvasToolbarProps) {
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);

  const readOnly = useCanvasStore((s) => s.readOnly);
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const deleteSelected = useCanvasStore((s) => s.deleteSelected);

  if (readOnly) return null;

  const hasSelection =
    nodes.some((n) => n.selected) || edges.some((e) => e.selected);

  return (
    <div className="bottom-4 left-1/2 z-20 fixed -translate-x-1/2">
      <div className="relative flex items-center gap-1 bg-white/95 dark:bg-[#18181d]/95 shadow-[0_6px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-xs px-2 py-1.5 border border-neutral-200/90 dark:border-neutral-800 rounded-2xl">
        {/* ERD Table */}
        <button
          type="button"
          title="Add ERD Table"
          onClick={() => {
            setShapeMenuOpen(false);
            onSpawnNode("erd");
          }}
          className="flex justify-center items-center hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl w-9 h-9 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition cursor-pointer"
        >
          <Database className="w-[18px] h-[18px]" />
        </button>

        {/* Shapes menu */}
        <div className="relative">
          <button
            type="button"
            title="Add Shape"
            onClick={() => setShapeMenuOpen((v) => !v)}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition ${
              shapeMenuOpen
                ? "bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100"
                : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
            }`}
          >
            <Diamond className="w-[18px] h-[18px]" />
          </button>

          {shapeMenuOpen && (
            <div className="bottom-12 left-1/2 absolute flex items-center gap-1 bg-white dark:bg-[#18181d] shadow-lg p-1 border border-neutral-200/90 dark:border-neutral-700/80 rounded-xl -translate-x-1/2">
              {SHAPE_ITEMS.map(({ kind, label, icon: Icon }) => (
                <button
                  key={kind}
                  type="button"
                  title={label}
                  onClick={() => {
                    setShapeMenuOpen(false);
                    onSpawnNode("shape", { shapeKind: kind });
                  }}
                  className="flex justify-center items-center hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg w-8 h-8 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition cursor-pointer"
                >
                  <Icon className="w-4 h-4" />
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
            onSpawnNode("frame");
          }}
          className="flex justify-center items-center hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl w-9 h-9 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition cursor-pointer"
        >
          <Frame className="w-[18px] h-[18px]" />
        </button>

        {/* Text */}
        <button
          type="button"
          title="Add Text"
          onClick={() => {
            setShapeMenuOpen(false);
            onSpawnNode("text");
          }}
          className="flex justify-center items-center hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl w-9 h-9 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition cursor-pointer"
        >
          <Type className="w-[18px] h-[18px]" />
        </button>

        {/* Sticky Note */}
        <button
          type="button"
          title="Add Sticky Note"
          onClick={() => {
            setShapeMenuOpen(false);
            onSpawnNode("sticky");
          }}
          className="flex justify-center items-center hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl w-9 h-9 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition cursor-pointer"
        >
          <StickyNote className="w-[18px] h-[18px]" />
        </button>

        {/* Delete selected */}
        {hasSelection && (
          <>
            <div className="bg-neutral-200 dark:bg-neutral-700 mx-1 w-px h-5" />
            <button
              type="button"
              title="Delete selected (Backspace)"
              onClick={deleteSelected}
              className="flex justify-center items-center hover:bg-red-50 dark:hover:bg-red-950/60 rounded-xl w-9 h-9 text-neutral-500 dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 transition cursor-pointer"
            >
              <Trash2 className="w-[18px] h-[18px]" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
