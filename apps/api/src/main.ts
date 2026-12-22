import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';

// Load root .env before modules that read process.env are initialized
loadEnv({ path: resolve(process.cwd(), '../../.env') });
loadEnv();

import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { NestFactory } from '@nestjs/core';
import { toNodeHandler } from 'better-auth/node';

async function bootstrap() {
  const [{ AppModule }, { auth }, { CollabService }] = await Promise.all([
    import('./app.module.js'),
    import('./auth/auth.config.js'),
    import('./collab/collab.service.js'),
  ]);

  // Disable Nest's default bodyParser so Better Auth receives the raw request stream
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const expressApp = app.getHttpAdapter().getInstance();

  const isProduction = process.env.NODE_ENV === 'production';
  const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
  const baseUrl = process.env.BETTER_AUTH_URL ?? frontendUrl;
  const allowedOrigins = new Set(
    isProduction
      ? [frontendUrl, baseUrl]
      : [frontendUrl, baseUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
  );

  if (isProduction) {
    // Trust X-Forwarded-For / X-Forwarded-Proto from host reverse proxy + web gateway
    expressApp.set('trust proxy', 2);
  }

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  expressApp.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      frameguard: { action: 'deny' },
    }),
  );

  expressApp.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Mount Better Auth handler before JSON body parsing
  const authHandler = toNodeHandler(auth);
  expressApp.all('/api/auth/{*splat}', (req: Request, res: Response) => {
    return authHandler(req, res);
  });

  // JSON & URL-encoded body parsers for all other NestJS routes
  expressApp.use(express.json({ limit: '2mb' }));
  expressApp.use(express.urlencoded({ extended: true, limit: '2mb' }));

  const collabService = app.get(CollabService);
  collabService.attachToServer(app.getHttpServer(), allowedOrigins);

  const port = Number(process.env.API_PORT ?? 3001);
  // Default to loopback locally; Docker Compose sets API_HOST=0.0.0.0 on the private bridge network
  const host = process.env.API_HOST ?? '127.0.0.1';
  await app.listen(port, host);
  console.log(`[skemic-api] Listening on http://${host}:${port} (WS /collab)`);
}

bootstrap().catch((err: unknown) => {
  console.error('[skemic-api] Failed to start:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
