import { randomBytes } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db } from '../db/index.js';
import { schema } from '../db/schema.js';

function resolveAuthSecret(): string {
  const fromEnv = process.env.BETTER_AUTH_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 32) {
    return fromEnv;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('BETTER_AUTH_SECRET (at least 32 characters) must be set in production.');
  }
  console.warn(
    '[auth] BETTER_AUTH_SECRET is not set or too short; generating an ephemeral dev secret (sessions will reset on restart).',
  );
  return randomBytes(32).toString('hex');
}

export const isGoogleOAuthConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
);

const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
const baseUrl = process.env.BETTER_AUTH_URL ?? frontendUrl;
const isProduction = process.env.NODE_ENV === 'production';

const trustedOrigins = Array.from(
  new Set(
    isProduction
      ? [frontendUrl, baseUrl]
      : [frontendUrl, baseUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
  ),
);

// TODO(security): Add MFA and leaked-password detection before production launch.
export const auth = betterAuth({
  secret: resolveAuthSecret(),
  baseURL: baseUrl,
  basePath: '/api/auth',
  trustedOrigins,
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  socialProviders: isGoogleOAuthConfigured
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        },
      }
    : {},
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh session daily on activity
  },
  advanced: {
    useSecureCookies: isProduction,
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
    },
  },
});

export type AuthSession = typeof auth.$Infer.Session;
