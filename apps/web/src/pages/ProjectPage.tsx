import { useEffect, useState, type FormEvent } from 'react';
import type { ProjectDetailDTO, SessionResponseDTO } from '@skemic/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Eye, Share2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { Logo } from '../components/Logo';
import { ShareModal } from '../components/ShareModal';
import { apiFetch } from '../lib/api';

export function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [shareOpen, setShareOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<SessionResponseDTO>('/api/me'),
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['project', id],
    queryFn: () => apiFetch<ProjectDetailDTO>(`/api/projects/${id}`),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (data?.project.name) {
      setTitleDraft(data.project.name);
    }
  }, [data?.project.name]);

  const renameMutation = useMutation({
    mutationFn: (name: string) =>
      apiFetch(`/api/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => {
      setEditingTitle(false);
      queryClient.invalidateQueries({ queryKey: ['project', id] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  if (isLoading) {
    return (
      <div className="bg-dot-grid flex min-h-screen items-center justify-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-neutral-300 border-t-brand" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-dot-grid flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <div className="max-w-sm rounded-3xl border border-neutral-200/80 bg-white p-6 shadow-xs">
          <h1 className="text-base font-semibold text-neutral-900">Project not accessible</h1>
          <p className="mt-1 text-xs text-neutral-500">
            {error instanceof Error ? error.message : 'This project does not exist or you do not have access.'}
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-hover"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const canEdit = data.project.role === 'owner' || data.project.role === 'editor';

  function handleRenameSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === data?.project.name) {
      setEditingTitle(false);
      setTitleDraft(data?.project.name ?? '');
      return;
    }
    renameMutation.mutate(trimmed);
  }

  return (
    <div className="bg-dot-grid relative min-h-screen">
      {/* Top-left floating pill matching canvas mockup */}
      <div className="fixed top-4 left-4 z-20 flex items-center gap-2 rounded-2xl border border-neutral-200/80 bg-white/95 px-3 py-2 shadow-xs backdrop-blur-xs">
        <Link
          to="/"
          title="Back to Dashboard"
          className="flex items-center rounded-lg p-0.5 transition hover:opacity-80"
        >
          <Logo size={24} />
        </Link>

        {editingTitle && canEdit ? (
          <form onSubmit={handleRenameSubmit} className="flex items-center gap-1">
            <input
              type="text"
              autoFocus
              maxLength={100}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={handleRenameSubmit}
              className="w-44 rounded-md border border-brand px-2 py-0.5 text-sm font-semibold text-neutral-900 outline-none"
            />
            <button
              type="submit"
              aria-label="Save title"
              className="cursor-pointer rounded-md p-1 text-brand hover:bg-brand/10"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => canEdit && setEditingTitle(true)}
            title={canEdit ? 'Click to rename' : 'View-only access'}
            className={`max-w-[200px] truncate rounded-md px-1.5 py-0.5 text-sm font-semibold text-neutral-900 ${
              canEdit ? 'cursor-pointer hover:bg-neutral-100' : 'cursor-default'
            }`}
          >
            {data.project.name}
          </button>
        )}

        {!canEdit && (
          <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
            <Eye className="h-3 w-3" />
            View only
          </span>
        )}
      </div>

      {/* Top-right floating controls */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-hover"
        >
          <Share2 className="h-3.5 w-3.5" />
          Share ({data.members.length})
        </button>
      </div>

      {/* Stage 2 Canvas Placeholder */}
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-3xl border border-neutral-200/80 bg-white/95 p-6 text-center shadow-xs">
          <p className="text-xs font-semibold tracking-wide text-brand uppercase">
            Role: {data.project.role}
          </p>
          <h1 className="mt-1.5 text-lg font-bold text-neutral-900">{data.project.name}</h1>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500">
            {canEdit
              ? 'Click the project title in the top-left pill to rename it, or click Share to manage collaborators and invite links. The interactive React Flow whiteboard arrives in Stage 3.'
              : 'You have read-only viewer access to this project. Renaming and editing are disabled.'}
          </p>
        </div>
      </div>

      <ShareModal
        projectId={shareOpen ? data.project.id : null}
        currentUserId={me?.user.id ?? ''}
        onClose={() => setShareOpen(false)}
        onLeftProject={() => navigate('/', { replace: true })}
      />
    </div>
  );
}
