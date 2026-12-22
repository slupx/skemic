import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { authClient } from '../lib/auth-client';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] dark:bg-[#0F0F12]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-neutral-300 border-t-brand dark:border-neutral-700" />
      </div>
    );
  }

  if (!session) {
    const nextPath = `${location.pathname}${location.search}`;
    const target =
      nextPath && nextPath !== '/'
        ? `/login?next=${encodeURIComponent(nextPath)}`
        : '/login';
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
}
