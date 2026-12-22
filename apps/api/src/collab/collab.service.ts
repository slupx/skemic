import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Hocuspocus } from '@hocuspocus/server';
import type { CanvasEdge, CanvasNode, CanvasStateDTO } from '@skemic/shared';
import { fromNodeHeaders } from 'better-auth/node';
import { and, eq } from 'drizzle-orm';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer } from 'ws';
import * as Y from 'yjs';
import { auth } from '../auth/auth.config.js';
import { DRIZZLE_DB } from '../db/database.module.js';
import type { Database } from '../db/index.js';
import { projectMembers, projects } from '../db/schema.js';
import { FramesService } from '../frames/frames.service.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class CollabService implements OnModuleDestroy {
  private readonly hocuspocus: Hocuspocus;
  private readonly wss: WebSocketServer;

  constructor(
    @Inject(DRIZZLE_DB) private readonly db: Database,
    private readonly framesService: FramesService,
  ) {
    this.wss = new WebSocketServer({ noServer: true });

    this.hocuspocus = new Hocuspocus({
      debounce: 800,
      maxDebounce: 4000,
      quiet: true,
      onAuthenticate: async ({ documentName, requestHeaders, connectionConfig }) => {
        if (!UUID_REGEX.test(documentName)) {
          throw new Error('Invalid project document ID');
        }

        const session = await auth.api.getSession({
          headers: fromNodeHeaders(requestHeaders),
        });

        if (!session) {
          throw new Error('Unauthorized');
        }

        const rows = await this.db
          .select({ role: projectMembers.role })
          .from(projectMembers)
          .where(
            and(
              eq(projectMembers.projectId, documentName),
              eq(projectMembers.userId, session.user.id),
            ),
          )
          .limit(1);

        const role = rows[0]?.role;
        if (!role) {
          throw new Error('Forbidden');
        }

        // Enforce viewer read-only strictly on the server
        if (role === 'viewer') {
          connectionConfig.readOnly = true;
        }

        return {
          userId: session.user.id,
          userName: session.user.name,
          role,
        };
      },

      onLoadDocument: async ({ documentName, document }) => {
        if (!UUID_REGEX.test(documentName)) {
          return document;
        }

        const [row] = await this.db
          .select({
            yjsState: projects.yjsState,
            canvasState: projects.canvasState,
          })
          .from(projects)
          .where(eq(projects.id, documentName))
          .limit(1);

        if (!row) {
          return document;
        }

        if (row.yjsState && row.yjsState.length > 0) {
          Y.applyUpdate(document, new Uint8Array(row.yjsState));
        } else if (
          row.canvasState &&
          (row.canvasState.nodes.length > 0 || row.canvasState.edges.length > 0)
        ) {
          // One-time seed from Stage 3 JSON snapshot for pre-existing projects
          document.transact(() => {
            const yNodes = document.getMap<CanvasNode>('nodes');
            const yEdges = document.getMap<CanvasEdge>('edges');
            for (const node of row.canvasState.nodes) {
              yNodes.set(node.id, node);
            }
            for (const edge of row.canvasState.edges) {
              yEdges.set(edge.id, edge);
            }
          });
        }

        return document;
      },

      onStoreDocument: async ({ documentName, document }) => {
        if (!UUID_REGEX.test(documentName)) {
          return;
        }

        const yjsState = Buffer.from(Y.encodeStateAsUpdate(document));
        const yNodes = document.getMap<CanvasNode>('nodes');
        const yEdges = document.getMap<CanvasEdge>('edges');

        const canvasState: CanvasStateDTO = {
          nodes: Array.from(yNodes.values()),
          edges: Array.from(yEdges.values()),
        };

        await this.db
          .update(projects)
          .set({
            yjsState,
            canvasState,
            updatedAt: new Date(),
          })
          .where(eq(projects.id, documentName));

        // Pre-render and cache public SVGs for every Frame in this project
        await this.framesService.syncProjectFrames(documentName, canvasState);
      },
    });
  }

  attachToServer(httpServer: HttpServer, allowedOrigins: Set<string>): void {
    httpServer.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1');
      if (!url.pathname.startsWith('/collab')) {
        return;
      }

      // Cross-Site WebSocket Hijacking (CSWSH) protection
      const origin = request.headers.origin;
      if (origin && !allowedOrigins.has(origin)) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }

      this.wss.handleUpgrade(request, socket, head, (ws) => {
        this.hocuspocus.handleConnection(ws, request);
      });
    });
  }

  async onModuleDestroy(): Promise<void> {
    this.hocuspocus.closeConnections();
    this.wss.close();
  }
}
