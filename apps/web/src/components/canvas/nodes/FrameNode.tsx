import type { FrameNodeData } from "@skemic/shared";
import { NodeResizer, type NodeProps } from "@xyflow/react";
import { Frame, Lock, Unlock } from "lucide-react";
import { useCanvasStore } from "../../../store/canvas-store";

export function FrameNode({ id, data, selected }: NodeProps) {
  const frame = data as FrameNodeData;
  const locked = Boolean(frame.locked);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);
  const toggleFrameLock = useCanvasStore((s) => s.toggleFrameLock);

  return (
    <div
      className={`relative h-full w-full min-h-[200px] min-w-[260px] rounded-2xl border-2 border-dashed transition ${
        locked
          ? "pointer-events-none border-neutral-300/65 bg-white/30 dark:border-neutral-700/60 dark:bg-white/[0.02]"
          : ""
      } ${
        !locked && selected
          ? "border-brand bg-brand/[0.02] dark:bg-brand/[0.04]"
          : !locked
            ? "border-neutral-300/90 bg-white/45 hover:border-neutral-400 dark:border-neutral-700/80 dark:bg-white/[0.025] dark:hover:border-neutral-600"
            : ""
      }`}
    >
      {!readOnly && !locked && (
        <NodeResizer
          isVisible={selected}
          minWidth={260}
          minHeight={200}
          lineClassName="!border-brand"
          handleClassName="!h-2.5 !w-2.5 !rounded-full !border-2 !border-white !bg-brand"
        />
      )}

      {/* Frame Title Pill (always interactive so user can unlock anytime) */}
      <div className="-top-10 left-0 absolute flex items-center gap-1.5 bg-white dark:bg-[#18181d] shadow-2xs p-1 border border-neutral-200/80 dark:border-neutral-700/80 rounded-xl pointer-events-auto">
        <div className="flex justify-center items-center rounded-lg w-6 h-6 text-neutral-400 dark:text-neutral-500 shrink-0">
          <Frame className="w-3.5 h-3.5" />
        </div>
        {readOnly || locked ? (
          <span className="pr-1 max-w-[160px] font-semibold text-neutral-700 dark:text-neutral-200 text-xs truncate leading-none">
            {frame.title}
          </span>
        ) : (
          <input
            type="text"
            value={frame.title}
            aria-label="Frame title"
            onChange={(e) => updateNodeData(id, { title: e.target.value })}
            className="bg-transparent outline-none w-28 font-semibold text-neutral-700 dark:text-neutral-200 text-xs leading-none nodrag"
            placeholder="Frame title"
          />
        )}

        {!readOnly && (
          <button
            type="button"
            title={locked ? "Unlock frame" : "Lock frame (click-through)"}
            onClick={(e) => {
              e.stopPropagation();
              toggleFrameLock(id);
            }}
            className={`nodrag flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg transition ${
              locked
                ? "bg-amber-100 text-amber-700 hover:bg-amber-200/80 dark:bg-amber-950/80 dark:text-amber-400 dark:hover:bg-amber-900/70"
                : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
            }`}
          >
            {locked ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Unlock className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
