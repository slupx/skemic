import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { escapeXml } from '@skemic/shared';

// Load root .env before modules that read process.env are initialized
loadEnv({ path: resolve(process.cwd(), '../../.env') });
loadEnv();

import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { NestFactory } from '@nestjs/core';
import { toNodeHandler } from 'better-auth/node';

async function bootstrap() {
  const [{ AppModule }, { auth }, { CollabService }, { ProjectsService }] = await Promise.all([
    import('./app.module.js'),
    import('./auth/auth.config.js'),
    import('./collab/collab.service.js'),
    import('./projects/projects.service.js'),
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
    // Trust X-Forwarded-For / X-Forwarded-Proto from the VPS reverse proxy
    expressApp.set('trust proxy', 1);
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
          scriptSrc: ["'self'"],
          // React Flow & dynamic node/cursor positioning rely on inline style attributes
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https://lh3.googleusercontent.com'],
          connectSrc: ["'self'", 'ws:', 'wss:'],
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

  // Serve built React SPA before NestJS's 404 handler (skipping /api, /collab, /embed, /og)
  const projectsService = app.get(ProjectsService);
  const staticDir = process.env.STATIC_DIR ?? resolve(process.cwd(), 'public');
  const indexHtml = resolve(staticDir, 'index.html');
  if (existsSync(indexHtml)) {
    const indexTemplate = readFileSync(indexHtml, 'utf-8');
    const invitePathRegex = /^\/invite\/([A-Za-z0-9_-]{20,128})$/;

    expressApp.use(
      '/assets',
      express.static(resolve(staticDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      }),
    );
    expressApp.use(express.static(staticDir, { index: false }));

    expressApp.use(async (req: Request, res: Response, next: NextFunction) => {
      if (
        req.method !== 'GET' ||
        req.path.startsWith('/api/') ||
        req.path === '/api' ||
        req.path.startsWith('/collab') ||
        req.path.startsWith('/embed/') ||
        req.path.startsWith('/og/')
      ) {
        next();
        return;
      }

      // Inject dark Open Graph link preview tags for active /invite/:token URLs
      const inviteMatch = req.path.match(invitePathRegex);
      if (inviteMatch) {
        try {
          const token = inviteMatch[1];
          const meta = await projectsService.getInviteOgMetadata(token);
          if (meta) {
            const publicOrigin = (process.env.FRONTEND_URL ?? `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
            const title = `${meta.projectName} — skemic`;
            const roleLabel = meta.role === 'editor' ? 'Editor' : 'Viewer';
            const description = `${meta.ownerName} invited you to collaborate as ${roleLabel} on skemic.`;
            const pageUrl = `${publicOrigin}/invite/${token}`;
            const imageUrl = `${publicOrigin}/og/invite/${token}.png?v=${meta.updatedAt.getTime()}`;

            const ogTags = [
              `<meta property="og:type" content="website" />`,
              `<meta property="og:site_name" content="skemic" />`,
              `<meta property="og:title" content="${escapeXml(title)}" />`,
              `<meta property="og:description" content="${escapeXml(description)}" />`,
              `<meta property="og:url" content="${escapeXml(pageUrl)}" />`,
              `<meta property="og:image" content="${escapeXml(imageUrl)}" />`,
              `<meta property="og:image:type" content="image/png" />`,
              `<meta property="og:image:width" content="1200" />`,
              `<meta property="og:image:height" content="630" />`,
              `<meta name="twitter:card" content="summary_large_image" />`,
              `<meta name="twitter:title" content="${escapeXml(title)}" />`,
              `<meta name="twitter:description" content="${escapeXml(description)}" />`,
              `<meta name="twitter:image" content="${escapeXml(imageUrl)}" />`,
            ].join('\n    ');

            const html = indexTemplate
              .replace(/<title>.*?<\/title>/, `<title>${escapeXml(title)}</title>`)
              .replace('</head>', `    ${ogTags}\n  </head>`);

            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.status(200).send(html);
            return;
          }
        } catch {
          // Fall back to standard SPA index.html on lookup error
        }
      }

      res.sendFile(indexHtml);
    });
    console.log(`[skemic-api] Serving frontend SPA from ${staticDir}`);
  }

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
