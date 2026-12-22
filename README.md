# skemic

**Collaborative whiteboard for visual project documentation with live, auto-updating README SVGs.**

Draw architecture diagrams, ERD database schemas, flowcharts, and sticky notes with your team in real time—wrap any section in a **Frame**, paste its `<picture>` or Markdown link into a `README.md`, and every edit on the canvas updates your documentation automatically.

---

## Features

- **Authentication**: Google OAuth2 and email/password sign-in powered by **Better Auth** with `HttpOnly` cookie sessions.
- **Projects & RBAC Collaboration**:
  - Dedicated whiteboard per project with live, theme-aware SVG card previews on the Dashboard.
  - Role-based access control: `owner`, `editor`, and `viewer` (enforced server-side on both REST APIs and Hocuspocus WebSockets).
  - Reusable, revocable/rotatable role-scoped invite links (`/invite/:token`) with **dark-themed `1200×630` Open Graph PNG previews** for Telegram, Discord, Slack, and iMessage.
- **Whiteboard Canvas**:
  - **ERD Tables**: Horizontally resizable tables with inline table/column/type editing, `PK`/`FK` key badges, bidirectional per-column handles, and automatic shortest-side orthogonal smooth-step routing.
  - **Shapes & Connectors**: Rectangle, Rounded, Rhombus, and Ellipse figures with theme-adaptive palettes and smooth bezier, open-chevron arrow, and dashed connectors.
  - **Frames**: Resizable, lockable (click-through) Frames with spatial drag (moving an unlocked Frame moves all enclosed elements).
  - **Text & Sticky Notes**: Resizable borderless text (`S` / `M` / `L`) and sharp, theme-adaptive sticky notes.
  - **Clipboard & History**: Cross-tab `Cmd/Ctrl + C / V / D` with automatic ID/handle remapping and per-user collaborative Undo/Redo (`Y.UndoManager`).
  - **Light & Dark Theme**: Consistent light and dark modes across the entire UI, canvas, and exported diagrams.
- **Real-Time Collaboration (Yjs CRDT)**:
  - Multi-user CRDT state sync over WebSockets (`/collab`) via **Hocuspocus** mounted on NestJS.
  - Live colored collaborator cursors and active collaborator avatars via Yjs Awareness.
  - Dual persistence in Postgres (`yjs_state` binary CRDT state + `canvas_state` JSON snapshot).
- **Live README SVG Exports**:
  - Pure TypeScript SVG renderer (no `<foreignObject>`, no scripts—100% GitHub Camo-safe).
  - Pre-rendered and cached in Postgres (`frame_exports`) on save with SHA-256 `ETag` (`304 Not Modified`) and `Cache-Control: public, no-cache, max-age=0`.
  - Per-frame export menu with **Light**, **Dark**, and **Auto** (`<picture>` adapting to the reader's GitHub theme) snippets plus one-click link regeneration.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** (`apps/web`) | React 19, TypeScript, Vite, Tailwind CSS v4, React Flow (`@xyflow/react`), Zustand, Yjs, `@hocuspocus/provider`, TanStack Query, React Router v7, Lucide |
| **Backend** (`apps/api`) | NestJS 11, TypeScript, PostgreSQL 16, Drizzle ORM, Better Auth, Hocuspocus (`@hocuspocus/server`), `@resvg/resvg-js`, Helmet, `@nestjs/throttler` |
| **Shared** (`packages/shared`) | Canonical canvas/DTO TypeScript types and the pure SVG renderer (`renderFrameToSvg`, `renderCanvasPreviewSvg`) |
| **Deployment** | Single-container multi-stage Docker image (NestJS serving API, `/collab` WS, `/embed`, `/og`, and the built React SPA), Docker Compose, GitHub Actions -> GHCR |

---

## Repository Structure

```text
skemic/
├── apps/
│   ├── api/                 # NestJS backend, Drizzle schema & migrations, Better Auth, Hocuspocus, SVG/OG endpoints
│   │   ├── drizzle/         # Versioned SQL migrations
│   │   └── src/
│   │       ├── auth/        # Better Auth config, AuthGuard, /api/me
│   │       ├── collab/      # Hocuspocus WebSocket server (/collab)
│   │       ├── db/          # Drizzle schema, connection pool, prod migrate.ts
│   │       ├── frames/      # Public Frame SVG embeds (/embed/:publicId.svg)
│   │       └── projects/    # Projects, RBAC members, invites, preview SVG, OG PNG
│   └── web/                 # React + React Flow + Zustand + Yjs frontend
│       └── src/
│           ├── components/  # Canvas nodes, edges, toolbar, cursors, Share modal
│           ├── pages/       # Login, Dashboard, Project canvas, Invite acceptance
│           └── store/       # Yjs-backed canvas store & theme store
├── packages/
│   └── shared/              # Shared DTOs, canvas schema, pure SVG renderer
├── Dockerfile               # Single-container production image
├── docker-compose.yml       # Local Postgres 16
├── docker-compose.prod.yml  # Production stack (skemic + postgres on proxy-network)
└── .github/workflows/
    └── deploy.yml           # Build -> GHCR -> SSH deploy + Drizzle migrate
```

---

## Local Development

### Prerequisites

- Node.js `>= 22`
- pnpm `10.x`
- Docker (for local PostgreSQL 16)

### Setup

1. **Install dependencies**:
   ```bash
   pnpm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Fill in `BETTER_AUTH_SECRET` (generate with `openssl rand -hex 32`).
   To enable **Google OAuth2**, also set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` with authorized redirect URI:
   ```text
   http://localhost:5173/api/auth/callback/google
   ```

3. **Start PostgreSQL and push the schema**:
   ```bash
   pnpm db:up
   pnpm db:push
   ```

4. **Run API and frontend in parallel**:
   ```bash
   pnpm dev
   ```
   - Frontend: `http://localhost:5173` (proxies `/api`, `/collab`, `/embed`, and `/og` to NestJS on `127.0.0.1:3001`)
   - API health check: `http://127.0.0.1:3001/api/health`

---

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Run `@skemic/api` and `@skemic/web` concurrently in watch mode |
| `pnpm build` | Build `@skemic/shared`, `@skemic/api`, and `@skemic/web` |
| `pnpm typecheck` | Run TypeScript typechecks across all workspaces |
| `pnpm db:up` / `pnpm db:down` | Start / stop local Postgres 16 container |
| `pnpm db:generate` | Generate versioned Drizzle SQL migrations from `apps/api/src/db/schema.ts` |
| `pnpm db:push` | Push Drizzle schema directly to local Postgres |
| `pnpm db:migrate` | Apply versioned SQL migrations |
| `pnpm db:studio` | Open Drizzle Studio |

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd / Ctrl + C` | Copy selected nodes and internal connections (works across tabs/projects) |
| `Cmd / Ctrl + V` | Paste nodes with fresh IDs and remapped connections |
| `Cmd / Ctrl + D` | Duplicate selected nodes |
| `Cmd / Ctrl + Z` | Undo your last edit (`Y.UndoManager`) |
| `Cmd / Ctrl + Shift + Z` / `Ctrl + Y` | Redo |
| `Backspace` / `Delete` | Delete selected nodes or connections |
| `Escape` | Exit active text input back to canvas |

---

## Embedding Diagrams in a README

Wrap any part of your whiteboard in a **Frame**, click the `</>` icon on the Frame's title pill, choose **Light**, **Dark**, or **Auto**, and paste into your `README.md`:

```html
<!-- Auto-adapts to GitHub's light and dark theme -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://your-domain.com/embed/<publicId>.svg?theme=dark">
  <img alt="Architecture" src="https://your-domain.com/embed/<publicId>.svg?theme=light">
</picture>
```

---

## Production Deployment (VPS + Docker + GitHub Actions)

Skemic ships as a **single container** (`ghcr.io/<owner>/skemic:latest`) where NestJS serves `/api/*`, `/collab` (WebSockets), `/embed/*`, `/og/*`, and the compiled React SPA on port `3001`, alongside a private `postgres:16-alpine` container.

### 1. VPS Setup

Create `/root/skemic/.env` using `.env.prod.example`:

```bash
mkdir -p /root/skemic && cd /root/skemic
# Populate .env (POSTGRES_PASSWORD, BETTER_AUTH_SECRET, FRONTEND_URL, BETTER_AUTH_URL, optional Google OAuth keys)
chmod 600 /root/skemic/.env
```

Point your reverse proxy on `proxy-network` to **`http://skemic:3001`** with WebSocket upgrade enabled (for `/collab`).

### 2. GitHub Actions Secrets

Add these repository secrets under **Settings -> Secrets and variables -> Actions**:

- `VPS_HOST` — VPS IP address or hostname
- `VPS_USERNAME` — SSH user (e.g. `root`)
- `VPS_SSH_KEY` — Private SSH deploy key authorized on the VPS

Every push to `main` builds and pushes the image to GHCR, copies `docker-compose.prod.yml` to `/root/skemic`, runs `node dist/db/migrate.js` to apply pending Drizzle migrations, and restarts the stack cleanly.
