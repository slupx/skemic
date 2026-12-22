import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { Logo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';
import { apiFetch } from '../lib/api';
import { authClient } from '../lib/auth-client';

interface AuthConfig {
  googleEnabled: boolean;
  emailPasswordEnabled: boolean;
}

function resolveSafeNextPath(raw: string | null): string {
  if (!raw) return '/';
  // Strictly allow same-origin relative paths (blocks //evil.com or https://...)
  if (raw.startsWith('/') && !raw.startsWith('//')) {
    return raw;
  }
  return '/';
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = resolveSafeNextPath(searchParams.get('next'));
  const { data: session, isPending } = authClient.useSession();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: authConfig } = useQuery({
    queryKey: ['auth-config'],
    queryFn: () => apiFetch<AuthConfig>('/api/config/auth'),
  });

  if (!isPending && session) {
    return <Navigate to={nextPath} replace />;
  }

  async function handleGoogleSignIn() {
    setError(null);
    setSubmitting(true);
    try {
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: window.location.origin + nextPath,
      });
      if (result?.error) {
        setError(result.error.message ?? 'Google sign-in failed');
        setSubmitting(false);
      }
    } catch {
      setError('Unable to start Google sign-in. Check your OAuth configuration.');
      setSubmitting(false);
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'signup') {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        if (result.error) {
          setError(result.error.message ?? 'Could not create account');
          setSubmitting(false);
          return;
        }
      } else {
        const result = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (result.error) {
          setError(result.error.message ?? 'Invalid email or password');
          setSubmitting(false);
          return;
        }
      }
      navigate(nextPath, { replace: true });
    } catch {
      setError('Authentication request failed. Is the API server running?');
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-dot-grid relative flex min-h-screen items-center justify-center p-4">
      <div className="fixed top-4 right-4 rounded-xl border border-neutral-200/80 bg-white/95 p-1 shadow-xs dark:border-neutral-800 dark:bg-[#18181d]/95">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-[356px] rounded-3xl border border-neutral-200/80 bg-white p-4 shadow-[0_6px_24px_rgba(0,0,0,0.04)] dark:border-neutral-800 dark:bg-[#18181d] dark:shadow-[0_10px_32px_rgba(0,0,0,0.45)]">
        {/* Brand */}
        <div className="mt-2 mb-5 flex flex-col items-center text-center">
          <div className="flex items-center gap-2.5">
            <Logo size={28} />
            <span className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">skemic</span>
          </div>
          <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            Visual docs with live README diagrams
          </p>
        </div>

        {/* Google OAuth */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={submitting || authConfig?.googleEnabled === false}
          className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.08.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.1A12 12 0 0 0 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.25 14.27A7.22 7.22 0 0 1 4.88 12c0-.79.14-1.56.37-2.27v-3.1H1.25A12 12 0 0 0 0 12c0 1.94.46 3.77 1.25 5.37l4-3.1z"
            />
            <path
              fill="#EA4335"
              d="M12 4.76c1.76 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.63l4 3.1C6.2 6.88 8.86 4.76 12 4.76z"
            />
          </svg>
          Continue with Google
        </button>

        {authConfig?.googleEnabled === false && (
          <p className="mt-2 text-center text-[11px] text-neutral-400">
            Configure <code className="rounded bg-neutral-100 px-1 py-0.5 dark:bg-neutral-800 dark:text-neutral-300">GOOGLE_CLIENT_ID</code> in{' '}
            <code className="rounded bg-neutral-100 px-1 py-0.5 dark:bg-neutral-800 dark:text-neutral-300">.env</code>
          </p>
        )}

        {/* Divider */}
        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-neutral-200/80 dark:bg-neutral-800" />
          <span className="text-[11px] font-medium text-neutral-400">or</span>
          <div className="h-px flex-1 bg-neutral-200/80 dark:bg-neutral-800" />
        </div>

        {/* Form */}
        <form onSubmit={handleEmailSubmit} className="space-y-2.5">
          {mode === 'signup' && (
            <input
              id="name"
              type="text"
              required
              minLength={2}
              aria-label="Display Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name"
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50/60 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none transition focus:border-brand focus:bg-white focus:ring-3 focus:ring-brand/10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:bg-neutral-900"
            />
          )}

          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            aria-label="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-lg border border-neutral-200 bg-neutral-50/60 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none transition focus:border-brand focus:bg-white focus:ring-3 focus:ring-brand/10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:bg-neutral-900"
          />

          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              aria-label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (8+ chars)"
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50/60 py-2.5 pr-10 pl-3.5 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none transition focus:border-brand focus:bg-white focus:ring-3 focus:ring-brand/10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:bg-neutral-900"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-neutral-400 transition hover:text-neutral-600 dark:hover:text-neutral-200"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'signup'
                ? 'Create Account'
                : 'Sign In'}
          </button>
        </form>

        {/* Toggle */}
        <p className="mt-4 mb-1 text-center text-xs text-neutral-500">
          {mode === 'signin' ? (
            <>
              New here?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className="cursor-pointer font-semibold text-brand hover:underline"
              >
                Create account
              </button>
            </>
          ) : (
            <>
              Have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
                className="cursor-pointer font-semibold text-brand hover:underline"
              >
                Sign in
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
