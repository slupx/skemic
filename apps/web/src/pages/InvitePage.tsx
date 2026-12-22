import type { AcceptInviteResponseDTO, InvitePreviewDTO } from '@skemic/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { Logo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';
import { apiFetch } from '../lib/api';

export function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['invite', token],
    queryFn: () => apiFetch<InvitePreviewDTO>(`/api/invites/${token}`),
    enabled: Boolean(token),
  });

  const acceptMutation = useMutation({
    mutationFn: () =>
      apiFetch<AcceptInviteResponseDTO>(`/api/invites/${token}/accept`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      navigate(`/projects/${res.projectId}`, { replace: true });
    },
  });

  return (
    <div className="bg-dot-grid relative flex min-h-screen items-center justify-center p-4">
      <div className="fixed top-4 right-4 rounded-xl border border-neutral-200/80 bg-white/95 p-1 shadow-xs dark:border-neutral-800 dark:bg-[#18181d]/95">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-[380px] rounded-3xl border border-neutral-200/80 bg-white p-5 shadow-[0_6px_24px_rgba(0,0,0,0.04)] dark:border-neutral-800 dark:bg-[#18181d] dark:shadow-[0_10px_32px_rgba(0,0,0,0.45)]">
        <div className="mt-1 mb-5 flex items-center justify-center gap-2.5">
          <Logo size={28} />
          <span className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            skemic
          </span>
        </div>

        {isLoading && (
          <div className="flex flex-col items-center py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-300 border-t-brand dark:border-neutral-700" />
            <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
              Checking invite link...
            </p>
          </div>
        )}

        {error && (
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <h1 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              Invite unavailable
            </h1>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              {error instanceof Error
                ? error.message
                : 'This invite link is invalid or has been revoked.'}
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex w-full items-center justify-center rounded-lg border border-neutral-200 px-4 py-2.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              Back to Dashboard
            </Link>
          </div>
        )}

        {data && (
          <div className="text-center">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                {data.ownerName}
              </span>{' '}
              invited you to collaborate on
            </p>
            <h1 className="mt-2 truncate text-lg font-bold text-neutral-900 dark:text-neutral-100">
              {data.projectName}
            </h1>
            <div className="mt-2 inline-flex items-center rounded-lg bg-brand/10 px-2.5 py-1 text-xs font-semibold capitalize text-brand dark:bg-brand/20">
              {data.role} access
            </div>

            {data.alreadyMember && (
              <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
                You already have{' '}
                <span className="font-medium capitalize text-neutral-800 dark:text-neutral-200">
                  {data.currentRole}
                </span>{' '}
                access to this project.
              </p>
            )}

            {acceptMutation.error && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                {acceptMutation.error instanceof Error
                  ? acceptMutation.error.message
                  : 'Could not accept invite'}
              </div>
            )}

            <button
              type="button"
              onClick={() => acceptMutation.mutate()}
              disabled={acceptMutation.isPending}
              className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
            >
              {acceptMutation.isPending
                ? 'Joining...'
                : data.alreadyMember
                  ? 'Open Project'
                  : 'Join Project'}
              <ArrowRight className="h-4 w-4" />
            </button>

            <Link
              to="/"
              className="mt-2.5 inline-block text-xs text-neutral-400 transition hover:text-neutral-600 dark:text-neutral-500 dark:hover:text-neutral-300"
            >
              Cancel
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
