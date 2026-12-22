import type { ProjectSummaryDTO, SessionResponseDTO } from "@skemic/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Plus, Share2, Users, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Logo } from "../components/Logo";
import { ShareModal } from "../components/ShareModal";
import { ThemeToggle } from "../components/ThemeToggle";
import { apiFetch } from "../lib/api";
import { authClient } from "../lib/auth-client";
import { useThemeStore } from "../store/theme-store";

function formatDate(iso: string): string {
  const date = new Date(iso);
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const theme = useThemeStore((s) => s.theme);
  const [createOpen, setCreateOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("New Project");
  const [shareProjectId, setShareProjectId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummaryDTO | null>(
    null,
  );

  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: () => apiFetch<SessionResponseDTO>("/api/me"),
  });

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: () => apiFetch<ProjectSummaryDTO[]>("/api/projects"),
  });

  const createMutation = useMutation({
    mutationFn: (name: string) =>
      apiFetch<ProjectSummaryDTO>("/api/projects", {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setCreateOpen(false);
      setNewProjectName("New Project");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/projects/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setDeleteTarget(null);
    },
  });

  async function handleLogout() {
    await authClient.signOut();
    queryClient.clear();
    window.location.href = "/login";
  }

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    createMutation.mutate(trimmed);
  }

  const displayName = me?.user.name ?? "User";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="bg-[#FAFAFA] dark:bg-[#0F0F12] min-h-screen">
      {/* Top Navbar matching mockup */}
      <header className="flex justify-between items-center bg-white dark:bg-[#16161b] px-6 border-neutral-200/80 dark:border-neutral-800 border-b h-16">
        <div className="flex items-center gap-3">
          <Logo size={30} />
          <span className="font-bold text-neutral-900 dark:text-neutral-100 text-base tracking-tight">
            skemic
          </span>
          <span className="font-light text-neutral-300 dark:text-neutral-700 text-xl">
            /
          </span>
          <span className="font-semibold text-neutral-900 dark:text-neutral-100 text-base">
            Dashboard
          </span>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <span className="font-medium text-neutral-700 dark:text-neutral-300 text-sm">
            {displayName}
          </span>
          {me?.user.image ? (
            <img
              src={me.user.image}
              alt={displayName}
              className="rounded-full w-8 h-8 object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex justify-center items-center bg-brand rounded-full w-8 h-8 font-semibold text-white text-sm">
              {initial}
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="flex items-center gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 ml-1 px-2.5 py-1.5 border border-neutral-200 dark:border-neutral-700 rounded-lg font-medium text-neutral-600 hover:text-neutral-900 dark:hover:text-neutral-100 dark:text-neutral-300 text-xs transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </header>

      {/* Projects Section */}
      <main className="mx-auto px-6 py-10 max-w-5xl">
        <div className="flex justify-between items-center mb-8">
          <h1 className="font-bold text-neutral-900 dark:text-neutral-100 text-2xl tracking-tight">
            Projects
          </h1>
          <button
            type="button"
            onClick={() => {
              setNewProjectName("New Project");
              setCreateOpen(true);
            }}
            className="flex items-center gap-1.5 bg-brand hover:bg-brand-hover shadow-xs px-4 py-2.5 rounded-xl font-semibold text-white text-sm transition cursor-pointer"
          >
            <Plus className="stroke-[2.5] w-4 h-4" />
            New Project
          </button>
        </div>

        {isLoading ? (
          <div className="gap-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#18181d] border border-neutral-200/80 dark:border-neutral-800 rounded-2xl h-48 animate-pulse"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col justify-center items-center bg-white dark:bg-[#18181d] py-16 border border-neutral-300 dark:border-neutral-700 border-dashed rounded-2xl text-center">
            <p className="font-medium text-neutral-700 dark:text-neutral-200 text-sm">
              No projects yet
            </p>
            <p className="mt-1 text-neutral-400 dark:text-neutral-500 text-xs">
              Create your first whiteboard project to start diagramming.
            </p>
            <button
              type="button"
              onClick={() => {
                setNewProjectName("New Project");
                setCreateOpen(true);
              }}
              className="flex items-center gap-1.5 bg-brand hover:bg-brand-hover mt-4 px-4 py-2 rounded-xl font-semibold text-white text-sm transition cursor-pointer"
            >
              <Plus className="stroke-[2.5] w-4 h-4" />
              New Project
            </button>
          </div>
        ) : (
          <div className="gap-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <div
                key={project.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/projects/${project.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/projects/${project.id}`);
                  }
                }}
                className="group relative flex flex-col bg-white dark:bg-[#18181d] shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.06)] border border-neutral-200/80 hover:border-neutral-300/90 dark:border-neutral-800 dark:hover:border-neutral-700 rounded-2xl overflow-hidden transition cursor-pointer"
              >
                {/* Live SVG Preview area */}
                <div className="relative bg-[#FAFAFA] dark:bg-[#131317] border-neutral-100 dark:border-neutral-800 border-b h-36 overflow-hidden">
                  <img
                    src={`/api/projects/${project.id}/preview.svg?theme=${theme}&v=${encodeURIComponent(project.updatedAt)}`}
                    alt={`${project.name} preview`}
                    loading="lazy"
                    className="w-full h-full object-contain select-none"
                  />
                  <div className="top-2.5 right-2.5 absolute flex items-center gap-1 opacity-0 focus-within:opacity-100 group-hover:opacity-100 transition">
                    <button
                      type="button"
                      title="Share & collaborators"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShareProjectId(project.id);
                      }}
                      className="bg-white/90 dark:bg-[#18181d]/90 shadow-xs p-1.5 rounded-lg ring-1 ring-neutral-200/80 dark:ring-neutral-700 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 dark:text-neutral-400 transition cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    {project.role === "owner" && (
                      <button
                        type="button"
                        title="Delete project"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(project);
                        }}
                        className="bg-white/90 dark:bg-[#18181d]/90 shadow-xs p-1.5 rounded-lg ring-1 ring-neutral-200/80 dark:ring-neutral-700 text-neutral-500 hover:text-red-600 dark:hover:text-red-400 dark:text-neutral-400 transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Card footer */}
                <div className="px-4 py-3.5">
                  <div className="flex justify-between items-center gap-2">
                    <h2 className="font-semibold text-neutral-900 dark:text-neutral-100 text-base truncate">
                      {project.name}
                    </h2>
                    {project.role !== "owner" && (
                      <span className="bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded-md font-medium text-[11px] text-neutral-600 dark:text-neutral-300 capitalize shrink-0">
                        {project.role}
                      </span>
                    )}
                  </div>
                  <div className="flex justify-between items-center mt-1 text-neutral-400 dark:text-neutral-500 text-xs">
                    <span>Created: {formatDate(project.createdAt)}</span>
                    {project.memberCount > 1 && (
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {project.memberCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* New Project Modal */}
      {createOpen && (
        <div
          className="z-50 fixed inset-0 flex justify-center items-center bg-black/40 backdrop-blur-[2px] p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white dark:bg-[#18181d] shadow-xl p-5 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl w-full max-w-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-semibold text-neutral-900 dark:text-neutral-100 text-base">
                New Project
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
                className="hover:bg-neutral-100 dark:hover:bg-neutral-800 p-1 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <input
                type="text"
                autoFocus
                required
                maxLength={100}
                aria-label="Project name"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="Project name"
                className="bg-neutral-50/60 focus:bg-white dark:bg-neutral-900 dark:focus:bg-neutral-900 px-3.5 py-2.5 border border-neutral-200 focus:border-brand dark:border-neutral-700 rounded-lg outline-none focus:ring-3 focus:ring-brand/10 w-full text-neutral-900 dark:text-neutral-100 text-sm transition"
              />
              {createMutation.error && (
                <p className="text-red-600 dark:text-red-400 text-xs">
                  {createMutation.error instanceof Error
                    ? createMutation.error.message
                    : "Could not create project"}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="hover:bg-neutral-50 dark:hover:bg-neutral-800 px-3.5 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg font-medium text-neutral-700 dark:text-neutral-300 text-sm transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="bg-brand hover:bg-brand-hover disabled:opacity-60 px-4 py-2 rounded-lg font-semibold text-white text-sm transition cursor-pointer"
                >
                  {createMutation.isPending ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Share & Collaborators Modal */}
      <ShareModal
        projectId={shareProjectId}
        currentUserId={me?.user.id ?? ""}
        onClose={() => setShareProjectId(null)}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete project?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" and all its collaborator access will be permanently deleted.`
            : ""
        }
        confirmLabel="Delete"
        danger
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
