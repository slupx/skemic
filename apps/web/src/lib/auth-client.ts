import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  // Uses same-origin Vite proxy (/api -> NestJS) so cookies stay first-party
  baseURL: window.location.origin,
});
