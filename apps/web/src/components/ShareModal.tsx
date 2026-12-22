import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type {
  InviteRole,
  ProjectDetailDTO,
  ProjectInviteDTO,
} from '@skemic/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, Copy, Link2, RefreshCw, Trash2, UserMinus, X } from 'lucide-react';
import { apiFetch } from '../lib/api';

const ROLE_OPTIONS: { value: InviteRole; label: string; description: string }[] = [
  { value: 'editor', label: 'Editor', description: 'Can rename & edit' },
  { value: 'viewer', label: 'Viewer', description: 'Read-only access' },
];

function RoleDropdown({
  value,
  disabled,
  ariaLabel,
  onChange,
}: {
  value: InviteRole;
  disabled: boolean;
  ariaLabel: string;
  onChange: (role: InviteRole) => void;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  useEffect(() => {
    if (!open) return;

    function updatePosition() {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const menuWidth = 176;
      setPos({
        top: rect.bottom + 6,
        left: Math.max(8, rect.right - menuWidth),
      });
    }

    updatePosition();

    function handlePointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-200/90 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
      >
        <span className="capitalize">{value}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-neutral-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{ top: pos.top, left: pos.left }}
            className="fixed z-[60] w-44 rounded-xl border border-neutral-200/90 bg-white p-1 shadow-[0_10px_30px_rgba(0,0,0,0.1)] dark:border-neutral-700 dark:bg-[#18181d] dark:shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
          >
            {ROLE_OPTIONS.map((opt) => {
              const selected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setOpen(false);
                    if (opt.value !== value) {
                      onChange(opt.value);
                    }
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                    selected
                      ? 'bg-brand/8 text-neutral-900 dark:bg-brand/15 dark:text-neutral-100'
                      : 'text-neutral-700 hover:bg-neutral-100/80 dark:text-neutral-300 dark:hover:bg-neutral-800'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold leading-tight">{opt.label}</div>
                    <div className="mt-0.5 text-[11px] leading-tight text-neutral-400">
                      {opt.description}
                    </div>
                  </div>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-brand" />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}

interface ShareModalProps {
  projectId: string | null;
  currentUserId: string;
  onClose: () => void;
  onLeftProject?: () => void;
}

export function ShareModal({
  projectId,
  currentUserId,
  onClose,
  onLeftProject,
}: ShareModalProps) {
  const queryClient = useQueryClient();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => apiFetch<ProjectDetailDTO>(`/api/projects/${projectId}`),
    enabled: Boolean(projectId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    queryClient.invalidateQueries({ queryKey: ['projects'] });
  };

  const createInviteMutation = useMutation({
    mutationFn: (role: InviteRole) =>
      apiFetch<ProjectInviteDTO>(`/api/projects/${projectId}/invites`, {
        method: 'POST',
        body: JSON.stringify({ role }),
      }),
    onSuccess: () => {
      setError(null);
      invalidate();
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to create invite'),
  });

  const revokeInviteMutation = useMutation({
    mutationFn: (inviteId: string) =>
      apiFetch(`/api/projects/${projectId}/invites/${inviteId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      setError(null);
      invalidate();
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to revoke invite'),
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: InviteRole }) =>
      apiFetch(`/api/projects/${projectId}/members/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    onSuccess: () => {
      setError(null);
      invalidate();
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to update role'),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (userId: string) =>
      apiFetch(`/api/projects/${projectId}/members/${userId}`, {
        method: 'DELETE',
      }),
    onSuccess: (_res, userId) => {
      setError(null);
      invalidate();
      if (userId === currentUserId) {
        onClose();
        onLeftProject?.();
      }
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to remove member'),
  });

  if (!projectId) return null;

  const isOwner = data?.project.role === 'owner';
  const editorInvite = data?.invites.find((i) => i.role === 'editor');
  const viewerInvite = data?.invites.find((i) => i.role === 'viewer');

  async function copyInviteLink(invite: ProjectInviteDTO) {
    const url = `${window.location.origin}/invite/${invite.token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(invite.id);
    window.setTimeout(() => setCopiedId((curr) => (curr === invite.id ? null : curr)), 1800);
  }

  function renderInviteRow(role: InviteRole, invite?: ProjectInviteDTO) {
    const label = role === 'editor' ? 'Editor link' : 'Viewer link';
    const description =
      role === 'editor' ? 'Can rename and edit the whiteboard' : 'Read-only access';

    return (
      <div
        key={role}
        className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200/80 bg-neutral-50/70 px-3.5 py-2.5 dark:border-neutral-800 dark:bg-neutral-900/60"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-sm font-medium text-neutral-900 dark:text-neutral-100">
            <Link2 className="h-3.5 w-3.5 text-neutral-500" />
            <span>{label}</span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">{description}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {invite ? (
            <>
              <button
                type="button"
                onClick={() => copyInviteLink(invite)}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-hover"
              >
                {copiedId === invite.id ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
              <button
                type="button"
                title="Regenerate link (revokes old link)"
                onClick={() => createInviteMutation.mutate(role)}
                disabled={createInviteMutation.isPending}
                className="cursor-pointer rounded-lg border border-neutral-200 bg-white p-1.5 text-neutral-600 transition hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Revoke link"
                onClick={() => revokeInviteMutation.mutate(invite.id)}
                disabled={revokeInviteMutation.isPending}
                className="cursor-pointer rounded-lg border border-neutral-200 bg-white p-1.5 text-neutral-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => createInviteMutation.mutate(role)}
              disabled={createInviteMutation.isPending}
              className="cursor-pointer rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              Create link
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-3xl border border-neutral-200/80 bg-white p-5 shadow-xl dark:border-neutral-800 dark:bg-[#18181d]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              Share {data?.project.name ? `"${data.project.name}"` : 'Project'}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {isOwner
                ? 'Manage collaborators and reusable invite links'
                : 'Collaborators with access to this project'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {isLoading || !data ? (
          <div className="flex items-center justify-center py-10">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-300 border-t-brand dark:border-neutral-700" />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Invite Links (Owner only) */}
            {isOwner && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
                  Invite Links
                </h3>
                {renderInviteRow('editor', editorInvite)}
                {renderInviteRow('viewer', viewerInvite)}
              </div>
            )}

            {/* Members */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
                Members ({data.members.length})
              </h3>
              <div className="max-h-60 divide-y divide-neutral-100 overflow-y-auto rounded-xl border border-neutral-200/80 dark:divide-neutral-800 dark:border-neutral-800">
                {data.members.map((member) => {
                  const isSelf = member.userId === currentUserId;
                  const canEditRole = isOwner && member.role !== 'owner';
                  const canRemove =
                    member.role !== 'owner' && (isOwner || isSelf);

                  return (
                    <div
                      key={member.userId}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {member.image ? (
                          <img
                            src={member.image}
                            alt={member.name}
                            className="h-8 w-8 shrink-0 rounded-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-semibold text-brand">
                            {member.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                            {member.name}
                            {isSelf && (
                              <span className="ml-1.5 text-xs font-normal text-neutral-400">
                                (you)
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-neutral-400 dark:text-neutral-500">
                            {member.maskedEmail}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {canEditRole ? (
                          <RoleDropdown
                            ariaLabel={`Role for ${member.name}`}
                            value={member.role as InviteRole}
                            disabled={updateRoleMutation.isPending}
                            onChange={(role) =>
                              updateRoleMutation.mutate({
                                userId: member.userId,
                                role,
                              })
                            }
                          />
                        ) : (
                          <span className="rounded-lg bg-neutral-100 px-2.5 py-1 text-xs font-medium capitalize text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                            {member.role}
                          </span>
                        )}

                        {canRemove && (
                          <button
                            type="button"
                            title={isSelf ? 'Leave project' : 'Remove member'}
                            onClick={() => removeMemberMutation.mutate(member.userId)}
                            disabled={removeMemberMutation.isPending}
                            className="cursor-pointer rounded-lg p-1.5 text-neutral-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
