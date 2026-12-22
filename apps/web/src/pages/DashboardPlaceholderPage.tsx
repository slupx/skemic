import type { SessionResponseDTO } from "@skemic/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, LogOut } from "lucide-react";
import { Logo } from "../components/Logo";
import { apiFetch } from "../lib/api";
import { authClient } from "../lib/auth-client";

export function DashboardPlaceholderPage() {
  const queryClient = useQueryClient();

  const {
    data: me,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["me"],
    queryFn: () => apiFetch<SessionResponseDTO>("/api/me"),
  });

  async function handleLogout() {
    await authClient.signOut();
    queryClient.clear();
    // Full navigation to clear any cached client state
    window.location.href = "/login";
  }

  const displayName = me?.user.name ?? "User";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="bg-[#FAFAFA] min-h-screen">
      <header className="flex justify-between items-center bg-white px-6 border-neutral-200/80 border-b h-16">
        <div className="flex items-center gap-3">
          <Logo size={30} />
          <span className="font-bold text-neutral-900 text-base tracking-tight">
            skemic
          </span>
          <span className="font-light text-neutral-300 text-xl">/</span>
          <span className="font-semibold text-neutral-900 text-base">
            Dashboard
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-medium text-neutral-700 text-sm">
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
            className="flex items-center gap-1.5 hover:bg-neutral-50 ml-1 px-2.5 py-1.5 border border-neutral-200 rounded-lg font-medium text-neutral-600 hover:text-neutral-900 text-xs transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto px-6 py-10 max-w-5xl">
        <div className="flex justify-between items-center mb-8">
          <h1 className="font-bold text-neutral-900 text-2xl tracking-tight">
            Projects
          </h1>
        </div>

        <div className="bg-white shadow-xs p-6 border border-neutral-200/80 rounded-2xl">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <h2 className="font-semibold text-neutral-900 text-sm">
                Stage 1 verified — Authenticated via NestJS + Better Auth +
                Postgres
              </h2>
              {isLoading && (
                <p className="mt-1 text-neutral-500 text-xs">
                  Checking session with API...
                </p>
              )}
              {error && (
                <p className="mt-1 text-red-600 text-xs">
                  API check failed:{" "}
                  {error instanceof Error ? error.message : "Unknown error"}
                </p>
              )}
              {me && (
                <p className="mt-1 text-neutral-500 text-xs">
                  Signed in as{" "}
                  <span className="font-medium text-neutral-800">
                    {me.user.name}
                  </span>{" "}
                  (session expires{" "}
                  {new Date(me.session.expiresAt).toLocaleDateString()}). Ready
                  for Stage 2: Projects CRUD &amp; collaboration roles.
                </p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
