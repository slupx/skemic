# skemic

**Collaborative whiteboard for visual project documentation with live, auto-updating README SVGs.**

Draw architecture diagrams, ERD schemas, flowcharts, and sticky notes in real time—wrap any section in a **Frame**, paste its embed snippet into a `README.md`, and every edit on the canvas updates your docs automatically.

![skemic whiteboard preview](./docs/preview.jpg)

## Features

- **Whiteboard Canvas**: Resizable ERD tables (`PK`/`FK`, per-column handles, orthogonal routing), shapes & connectors, lockable spatial Frames, text, sticky notes, cross-tab clipboard, and Light/Dark themes.
- **Real-Time Collaboration**: Multi-user Yjs CRDT sync over WebSockets (`/collab` via Hocuspocus), live cursors, collaborator avatars, and per-user Undo/Redo.
- **Live README SVG Exports**: Pure TypeScript SVG renderer (GitHub Camo-safe), cached in Postgres with SHA-256 `ETag`, with **Light**, **Dark**, and **Auto** theme embeds per Frame.
- **Auth & RBAC**: Google OAuth2 and email/password via Better Auth, `owner`/`editor`/`viewer` roles, and revocable invite links with `1200×630` Open Graph previews.

## Embedding Diagrams in a README

Wrap any section in a **Frame**, click `</>` on its title pill, and paste the snippet:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://your-domain.com/embed/<publicId>.svg?theme=dark">
  <img alt="Architecture" src="https://your-domain.com/embed/<publicId>.svg?theme=light">
</picture>
```

## Tech Stack

| Layer | Stack |
| --- | --- |
| **Frontend** (`apps/web`) | React 19, TypeScript, Vite, Tailwind CSS v4, React Flow, Zustand, Yjs, Hocuspocus, TanStack Query |
| **Backend** (`apps/api`) | NestJS 11, PostgreSQL 16, Drizzle ORM, Better Auth, Hocuspocus WS, `@resvg/resvg-js` |
| **Shared** (`packages/shared`) | Shared types and pure SVG renderer (`renderFrameToSvg`, `renderCanvasPreviewSvg`) |

## Local Development

**Prerequisites**: Node.js `>= 22`, pnpm `10.x`, Docker.

```bash
pnpm install
cp .env.example .env       # Set BETTER_AUTH_SECRET (openssl rand -hex 32) and optional Google OAuth keys
pnpm db:up && pnpm db:push # Start local Postgres 16 and push schema
pnpm dev                   # Web: http://localhost:5173 | API: http://127.0.0.1:3001/api/health
```

Other scripts: `pnpm build`, `pnpm typecheck`, `pnpm db:down`, `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:studio`.

## Deployment

Skemic ships as a single Docker container (`ghcr.io/<owner>/skemic:latest`) serving the API, `/collab` WebSockets, `/embed`, `/og`, and the built React SPA on port `3001` alongside Postgres 16.

1. On your VPS, create `/root/skemic/.env` from `.env.prod.example` and route your reverse proxy on `proxy-network` to `http://skemic:3001` (with WebSocket upgrade enabled).
2. Add GitHub Actions secrets `VPS_HOST`, `VPS_USERNAME`, and `VPS_SSH_KEY` — pushes to `main` build to GHCR, run Drizzle migrations, and restart the stack.
