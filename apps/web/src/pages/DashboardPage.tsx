import { useState, type FormEvent } from 'react';
import type { ProjectSummaryDTO, SessionResponseDTO } from '@skemic/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, Plus, Share2, Users, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Logo } from '../components/Logo';
import { ShareModal } from '../components/ShareModal';
import { apiFetch } from '../lib/api';
import { authClient } from '../lib/auth-client';

function formatDate(iso: string): string {
  const date = new Date(iso);
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('New Project');
  const [shareProjectId, setShareProjectId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummaryDTO | null>(null);

  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<SessionResponseDTO>('/api/me'),
  });

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => apiFetch<ProjectSummaryDTO[]>('/api/projects'),
  });

  const createMutation = useMutation({
    mutationFn: (name: string) =>
      apiFetch<ProjectSummaryDTO>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setCreateOpen(false);
      setNewProjectName('New Project');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/projects/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setDeleteTarget(null);
    },
  });

  async function handleLogout() {
    await authClient.signOut();
    queryClient.clear();
    window.location.href = '/login';
  }

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    createMutation.mutate(trimmed);
  }

  const displayName = me?.user.name ?? 'User';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      {/* Top Navbar matching mockup */}
      <header className="flex h-16 items-center justify-between border-b border-neutral-200/80 bg-white px-6">
        <div className="flex items-center gap-3">
          <Logo size={30} />
          <span className="text-base font-bold tracking-tight text-neutral-900">skemic</span>
          <span className="text-xl font-light text-neutral-300">/</span>
          <span className="text-base font-semibold text-neutral-900">Dashboard</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-neutral-700">{displayName}</span>
          {me?.user.image ? (
            <img
              src={me.user.image}
              alt={displayName}
              className="h-9 w-9 rounded-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">
              {initial}
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="ml-1 flex cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </header>

      {/* Projects Section */}
      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Projects</h1>
          <button
            type="button"
            onClick={() => {
              setNewProjectName('New Project');
              setCreateOpen(true);
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            New Project
          </button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-2xl border border-neutral-200/80 bg-white"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-white py-16 text-center">
            <p className="text-sm font-medium text-neutral-700">No projects yet</p>
            <p className="mt-1 text-xs text-neutral-400">
              Create your first whiteboard project to start diagramming.
            </p>
            <button
              type="button"
              onClick={() => {
                setNewProjectName('New Project');
                setCreateOpen(true);
              }}
              className="mt-4 flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              New Project
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <div
                key={project.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/projects/${project.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/projects/${project.id}`);
                  }
                }}
                className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition hover:border-neutral-300/90 hover:shadow-[0_6px_20px_rgba(0,0,0,0.06)]"
              >
                {/* Preview area */}
                <div className="relative h-32 border-b border-neutral-100 bg-[#FAFAFA]/70">
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                    <button
                      type="button"
                      title="Share & collaborators"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShareProjectId(project.id);
                      }}
                      className="cursor-pointer rounded-lg bg-white/90 p-1.5 text-neutral-500 shadow-xs ring-1 ring-neutral-200/80 transition hover:text-neutral-900"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                    {project.role === 'owner' && (
                      <button
                        type="button"
                        title="Delete project"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(project);
                        }}
                        className="cursor-pointer rounded-lg bg-white/90 p-1.5 text-neutral-500 shadow-xs ring-1 ring-neutral-200/80 transition hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Card footer */}
                <div className="px-4 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="truncate text-base font-semibold text-neutral-900">
                      {project.name}
                    </h2>
                    {project.role !== 'owner' && (
                      <span className="shrink-0 rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium capitalize text-neutral-600">
                        {project.role}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-neutral-400">
                    <span>Created: {formatDate(project.createdAt)}</span>
                    {project.memberCount > 1 && (
                      <span className="flex items-center gap-1 text-neutral-400">
                        <Users className="h-3 w-3" />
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
          onClick={() => setCreateOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-3xl border border-neutral-200/80 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-neutral-900">New Project</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
                className="cursor-pointer rounded-lg p-1 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
              >
                <X className="h-4 w-4" />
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
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50/60 px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-brand focus:bg-white focus:ring-3 focus:ring-brand/10"
              />
              {createMutation.error && (
                <p className="text-xs text-red-600">
                  {createMutation.error instanceof Error
                    ? createMutation.error.message
                    : 'Could not create project'}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="cursor-pointer rounded-lg border border-neutral-200 px-3.5 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
                >
                  {createMutation.isPending ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Share & Collaborators Modal */}
      <ShareModal
        projectId={shareProjectId}
        currentUserId={me?.user.id ?? ''}
        onClose={() => setShareProjectId(null)}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete project?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" and all its collaborator access will be permanently deleted.`
            : ''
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
