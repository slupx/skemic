import type {
  CanvasStateDTO,
  ProjectDetailDTO,
  SessionResponseDTO,
} from "@skemic/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Cloud,
  CloudAlert,
  Eye,
  Loader2,
  Share2,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { WhiteboardCanvas } from "../components/canvas/WhiteboardCanvas";
import { Logo } from "../components/Logo";
import { ShareModal } from "../components/ShareModal";
import { ThemeToggle } from "../components/ThemeToggle";
import { apiFetch } from "../lib/api";
import { useCanvasStore } from "../store/canvas-store";

export function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [shareOpen, setShareOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");

  const hydrate = useCanvasStore((s) => s.hydrate);
  const saveStatus = useCanvasStore((s) => s.saveStatus);

  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: () => apiFetch<SessionResponseDTO>("/api/me"),
  });

  const {
    data: detail,
    isLoading: detailLoading,
    error: detailError,
  } = useQuery({
    queryKey: ["project", id],
    queryFn: () => apiFetch<ProjectDetailDTO>(`/api/projects/${id}`),
    enabled: Boolean(id),
  });

  const { data: canvasData, isLoading: canvasLoading } = useQuery({
    queryKey: ["project-canvas", id],
    queryFn: () => apiFetch<CanvasStateDTO>(`/api/projects/${id}/canvas`),
    enabled: Boolean(id && detail),
  });

  useEffect(() => {
    if (detail?.project.name) {
      setTitleDraft(detail.project.name);
    }
  }, [detail?.project.name]);

  useEffect(() => {
    if (detail && canvasData) {
      const readOnly = detail.project.role === "viewer";
      hydrate(canvasData, readOnly);
    }
  }, [detail, canvasData, hydrate]);

  const renameMutation = useMutation({
    mutationFn: (name: string) =>
      apiFetch(`/api/projects/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => {
      setEditingTitle(false);
      queryClient.invalidateQueries({ queryKey: ["project", id] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  if (detailLoading || (detail && canvasLoading)) {
    return (
      <div className="flex justify-center items-center bg-dot-grid min-h-screen">
        <div className="border-2 border-neutral-300 border-t-brand rounded-full w-7 h-7 animate-spin" />
      </div>
    );
  }

  if (detailError || !detail) {
    return (
      <div className="flex flex-col justify-center items-center bg-dot-grid p-6 min-h-screen text-center">
        <div className="bg-white dark:bg-[#18181d] shadow-xs p-6 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl max-w-sm">
          <h1 className="font-semibold text-neutral-900 dark:text-neutral-100 text-base">
            Project not accessible
          </h1>
          <p className="mt-1 text-neutral-500 dark:text-neutral-400 text-xs">
            {detailError instanceof Error
              ? detailError.message
              : "This project does not exist or you do not have access."}
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 bg-brand hover:bg-brand-hover mt-4 px-4 py-2 rounded-lg font-semibold text-white text-xs transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const canEdit =
    detail.project.role === "owner" || detail.project.role === "editor";

  function handleRenameSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === detail?.project.name) {
      setEditingTitle(false);
      setTitleDraft(detail?.project.name ?? "");
      return;
    }
    renameMutation.mutate(trimmed);
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      {/* Top-left floating pill matching canvas mockup */}
      <div className="top-4 left-4 z-20 fixed flex items-center gap-1 bg-white/95 dark:bg-[#18181d]/95 shadow-xs backdrop-blur-xs p-1.5 pr-2 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl">
        <Link
          to="/"
          title="Back to Dashboard"
          className="flex items-center hover:opacity-80 p-0.5 rounded-lg transition"
        >
          <Logo size={28} />
        </Link>

        {editingTitle && canEdit ? (
          <form
            onSubmit={handleRenameSubmit}
            className="flex items-center gap-1"
          >
            <input
              type="text"
              autoFocus
              maxLength={100}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={handleRenameSubmit}
              className="bg-transparent px-2 py-0.5 border border-brand rounded-md outline-none w-44 font-semibold text-neutral-900 dark:text-neutral-100 text-sm"
            />
            <button
              type="submit"
              aria-label="Save title"
              className="hover:bg-neutral-200/70 dark:hover:bg-neutral-800 p-1 rounded-md text-neutral-700 dark:text-neutral-200 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => canEdit && setEditingTitle(true)}
            title={canEdit ? "Click to rename" : "View-only access"}
            className={`max-w-[200px] truncate rounded-md px-1.5 py-0.5 text-sm font-semibold text-neutral-900 dark:text-neutral-100 ${
              canEdit ? "cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800" : "cursor-default"
            }`}
          >
            {detail.project.name}
          </button>
        )}

        {!canEdit && (
          <span className="inline-flex items-center gap-1 bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded-md font-medium text-[11px] text-neutral-600 dark:text-neutral-300">
            <Eye className="w-3 h-3" />
            View only
          </span>
        )}
      </div>

      {/* Top-right floating panel matching top-left */}
      <div className="top-4 right-4 z-20 fixed flex items-center gap-1 bg-white/95 dark:bg-[#18181d]/95 shadow-xs backdrop-blur-xs p-1.5 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl">
        {canEdit && (
          <>
            <div
              title={
                saveStatus === "saving"
                  ? "Saving changes..."
                  : saveStatus === "error"
                    ? "Failed to save"
                    : saveStatus === "unsaved"
                      ? "Unsaved changes"
                      : "All changes saved"
              }
              className="flex items-center gap-1.5 px-2 h-8 font-medium text-neutral-500 dark:text-neutral-400 text-xs"
            >
              {saveStatus === "saving" ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 text-neutral-400 animate-spin" />
                  <span>Saving</span>
                </>
              ) : saveStatus === "error" ? (
                <>
                  <CloudAlert className="w-3.5 h-3.5 text-red-500" />
                  <span className="text-red-600 dark:text-red-400">Error</span>
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{saveStatus === "unsaved" ? "Unsaved" : "Saved"}</span>
                </>
              )}
            </div>
            <div className="bg-neutral-200/80 dark:bg-neutral-700/80 w-px h-4" />
          </>
        )}

        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 px-2.5 rounded-[10px] h-8 font-semibold text-neutral-800 dark:text-neutral-100 text-xs transition cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5 text-brand" />
          <span>Share</span>
          <span className="bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded-md font-semibold text-[11px] text-neutral-500 dark:text-neutral-400 leading-none">
            {detail.members.length}
          </span>
        </button>

        <div className="bg-neutral-200/80 dark:bg-neutral-700/80 w-px h-4" />
        <ThemeToggle />
      </div>

      {/* Interactive React Flow Whiteboard */}
      <WhiteboardCanvas projectId={detail.project.id} />

      <ShareModal
        projectId={shareOpen ? detail.project.id : null}
        currentUserId={me?.user.id ?? ""}
        onClose={() => setShareOpen(false)}
        onLeftProject={() => navigate("/", { replace: true })}
      />
    </div>
  );
}
