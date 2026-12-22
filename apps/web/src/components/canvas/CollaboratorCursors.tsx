import { useViewport } from "@xyflow/react";
import { useCanvasStore } from "../../store/canvas-store";

export function CollaboratorCursors() {
  const { x: vpX, y: vpY, zoom } = useViewport();
  const collaborators = useCanvasStore((s) => s.collaborators);

  const visible = collaborators.filter((c) => c.cursor !== null);
  if (visible.length === 0) return null;

  return (
    <div className="z-30 absolute inset-0 overflow-hidden pointer-events-none">
      {visible.map((peer) => {
        if (!peer.cursor) return null;
        const screenX = peer.cursor.x * zoom + vpX;
        const screenY = peer.cursor.y * zoom + vpY;

        return (
          <div
            key={peer.clientId}
            style={{
              transform: `translate3d(${screenX}px, ${screenY}px, 0)`,
            }}
            className="top-0 left-0 absolute transition-transform duration-75 ease-out will-change-transform"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              className="block drop-shadow-[0_1px_2px_rgba(0,0,0,0.12)] -translate-x-[2px] -translate-y-[2px]"
            >
              <path
                d="M3.5 3L16.5 9.6L10.5 11.2L8.2 17L3.5 3Z"
                fill={peer.color}
                stroke="rgba(255,255,255,0.85)"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div
              style={{ backgroundColor: peer.color }}
              className="top-3 left-3 absolute shadow-[0_1px_3px_rgba(0,0,0,0.12)] px-1.5 py-0.5 rounded-[5px] rounded-tl-[2px] max-w-[140px] font-medium text-[11px] text-white whitespace-nowrap truncate leading-tight tracking-tight"
            >
              {peer.name}
            </div>
          </div>
        );
      })}
    </div>
  );
}
