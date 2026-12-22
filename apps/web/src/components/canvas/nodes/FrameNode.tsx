import type { FrameNodeData } from "@skemic/shared";
import { NodeResizer, ViewportPortal, type NodeProps } from "@xyflow/react";
import {
  Check,
  Code2,
  ExternalLink,
  FileCode2,
  Frame,
  Link2,
  Lock,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Unlock,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCanvasStore } from "../../../store/canvas-store";
import { useThemeStore } from "../../../store/theme-store";

type CopyKind = "url" | "readme";
type ExportTheme = "light" | "dark" | "auto";

const EXPORT_THEMES: { value: ExportTheme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "auto", label: "Auto", icon: Monitor },
];

export function FrameNode({
  id,
  data,
  selected,
  positionAbsoluteX,
  positionAbsoluteY,
}: NodeProps) {
  const frame = data as FrameNodeData;
  const locked = Boolean(frame.locked);
  const appTheme = useThemeStore((s) => s.theme);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const updateNodeData = useCanvasStore((s) => s.updateNodeData);
  const toggleFrameLock = useCanvasStore((s) => s.toggleFrameLock);
  const regenerateFramePublicId = useCanvasStore(
    (s) => s.regenerateFramePublicId,
  );

  const [exportOpen, setExportOpen] = useState(false);
  const [exportTheme, setExportTheme] = useState<ExportTheme>("auto");
  const [copied, setCopied] = useState<CopyKind | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen) return;

    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setExportOpen(false);
      }
    }

    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setExportOpen(false);
    }

    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [exportOpen]);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const safeTitle = (frame.title || "Skemic Diagram").replace(/[\[\]"]/g, "");
  const baseUrl = `${origin}/embed/${frame.publicId}.svg`;
  const lightUrl = `${baseUrl}?theme=light`;
  const darkUrl = `${baseUrl}?theme=dark`;

  const resolvedUrl =
    exportTheme === "light"
      ? lightUrl
      : exportTheme === "dark"
        ? darkUrl
        : appTheme === "dark"
          ? darkUrl
          : lightUrl;

  async function copySnippet(kind: CopyKind) {
    let text: string;
    if (kind === "url") {
      text = resolvedUrl;
    } else if (exportTheme === "auto") {
      text = [
        "<picture>",
        `  <source media="(prefers-color-scheme: dark)" srcset="${darkUrl}">`,
        `  <img alt="${safeTitle}" src="${lightUrl}">`,
        "</picture>",
      ].join("\n");
    } else {
      text = `![${safeTitle}](${resolvedUrl})`;
    }

    await navigator.clipboard.writeText(text);
    setCopied(kind);
    window.setTimeout(
      () => setCopied((curr) => (curr === kind ? null : curr)),
      1600,
    );
  }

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

      {/* Frame Title Pill (always interactive so user can unlock or copy SVG link anytime) */}
      <div className="-top-10 left-0 absolute flex items-center gap-1 bg-white dark:bg-[#18181d] shadow-2xs p-1 border border-neutral-200/80 dark:border-neutral-700/80 rounded-xl pointer-events-auto">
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

        {/* Export SVG / README Embed menu button */}
        <button
          ref={triggerRef}
          type="button"
          title="SVG Export & README Link"
          onClick={(e) => {
            e.stopPropagation();
            setExportOpen((v) => !v);
          }}
          className={`nodrag flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg transition ${
            exportOpen
              ? "bg-brand/10 text-brand dark:bg-brand/20"
              : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
        </button>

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
                ? "bg-amber-100 text-amber-700 hover:bg-amber-200/80 dark:bg-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/30"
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

      {/* ViewportPortal scales 1:1 with the Frame on zoom AND renders above all nodes/edges */}
      {exportOpen && (
        <ViewportPortal>
          <div
            ref={popoverRef}
            style={{
              transform: `translate(${positionAbsoluteX}px, ${positionAbsoluteY - 2}px)`,
            }}
            onClick={(e) => e.stopPropagation()}
            className="top-0 left-0 z-[1000] absolute bg-white dark:bg-[#18181d] shadow-xl p-1.5 border border-neutral-200/90 dark:border-neutral-700/80 rounded-2xl w-60 pointer-events-auto nodrag nopan"
          >
            <div className="px-2 pt-1 pb-1.5 font-semibold text-[10px] text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
              Live README SVG
            </div>

            {/* Theme selector: Light / Dark / Auto */}
            <div className="grid grid-cols-3 gap-0.5 bg-neutral-100 dark:bg-[#101014] mx-1 mb-1.5 p-0.5 rounded-lg">
              {EXPORT_THEMES.map(({ value, label, icon: Icon }) => {
                const active = exportTheme === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setExportTheme(value)}
                    className={`flex cursor-pointer items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition ${
                      active
                        ? "bg-white text-neutral-900 shadow-2xs dark:bg-[#2a2a33] dark:text-neutral-100"
                        : "text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200"
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => copySnippet("readme")}
              className="flex items-center gap-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 px-2 py-1.5 rounded-lg w-full text-neutral-700 dark:text-neutral-200 text-xs text-left transition cursor-pointer"
            >
              {copied === "readme" ? (
                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <FileCode2 className="w-3.5 h-3.5 text-brand shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="font-medium leading-tight">
                  {copied === "readme"
                    ? "Copied!"
                    : exportTheme === "auto"
                      ? "Copy README (<picture>)"
                      : `Copy Markdown (${exportTheme})`}
                </div>
                {exportTheme === "auto" && (
                  <div className="text-[10px] text-neutral-400 dark:text-neutral-500">
                    Matches reader&apos;s GitHub theme
                  </div>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => copySnippet("url")}
              className="flex items-center gap-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 px-2 py-1.5 rounded-lg w-full text-neutral-700 dark:text-neutral-200 text-xs text-left transition cursor-pointer"
            >
              {copied === "url" ? (
                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              )}
              <span className="flex-1 font-medium">
                {copied === "url" ? "Copied URL!" : "Copy SVG URL"}
              </span>
            </button>

            <a
              href={resolvedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 px-2 py-1.5 rounded-lg w-full font-medium text-neutral-700 dark:text-neutral-200 text-xs text-left transition"
            >
              <ExternalLink className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <span>Open live SVG</span>
            </a>

            {!readOnly && (
              <>
                <div className="bg-neutral-100 dark:bg-neutral-800 my-1 h-px" />
                <button
                  type="button"
                  onClick={() => regenerateFramePublicId(id)}
                  className="flex items-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/50 px-2 py-1.5 rounded-lg w-full font-medium text-neutral-500 hover:text-red-600 dark:hover:text-red-400 dark:text-neutral-400 text-xs text-left transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                  <span>Regenerate link</span>
                </button>
              </>
            )}
          </div>
        </ViewportPortal>
      )}
    </div>
  );
}
