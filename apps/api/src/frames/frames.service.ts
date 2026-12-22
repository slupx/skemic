import { Inject, Injectable } from '@nestjs/common';
import {
  renderFrameToSvg,
  type CanvasStateDTO,
  type FrameNodeData,
  type SvgTheme,
} from '@skemic/shared';
import { createHash } from 'node:crypto';
import { and, eq, notInArray } from 'drizzle-orm';
import { DRIZZLE_DB } from '../db/database.module.js';
import type { Database } from '../db/index.js';
import { frameExports } from '../db/schema.js';

const PUBLIC_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

function computeEtag(content: string): string {
  const hash = createHash('sha256').update(content).digest('base64url').slice(0, 24);
  return `"${hash}"`;
}

@Injectable()
export class FramesService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: Database) {}

  async syncProjectFrames(projectId: string, canvas: CanvasStateDTO): Promise<void> {
    const frames = canvas.nodes.filter((n) => {
      if (n.type !== 'frame') return false;
      const publicId = (n.data as FrameNodeData).publicId;
      return typeof publicId === 'string' && PUBLIC_ID_REGEX.test(publicId);
    });

    const activePublicIds = frames.map((f) => (f.data as FrameNodeData).publicId);
    const now = new Date();

    await this.db.transaction(async (tx) => {
      // Remove exports for frames that were deleted or had their publicId rotated
      if (activePublicIds.length === 0) {
        await tx.delete(frameExports).where(eq(frameExports.projectId, projectId));
        return;
      }

      await tx
        .delete(frameExports)
        .where(
          and(
            eq(frameExports.projectId, projectId),
            notInArray(frameExports.publicId, activePublicIds),
          ),
        );

      for (const frame of frames) {
        const data = frame.data as FrameNodeData;
        const publicId = data.publicId;
        const title = (data.title || 'Skemic Diagram').slice(0, 120);
        const svgLight = renderFrameToSvg(canvas, frame, 'light');
        const svgDark = renderFrameToSvg(canvas, frame, 'dark');
        const etagLight = computeEtag(svgLight);
        const etagDark = computeEtag(svgDark);

        await tx
          .insert(frameExports)
          .values({
            publicId,
            projectId,
            frameNodeId: frame.id,
            title,
            svgLight,
            svgDark,
            etagLight,
            etagDark,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: frameExports.publicId,
            set: {
              frameNodeId: frame.id,
              title,
              svgLight,
              svgDark,
              etagLight,
              etagDark,
              updatedAt: now,
            },
            // Never allow another project to overwrite an existing publicId
            setWhere: eq(frameExports.projectId, projectId),
          });
      }
    });
  }

  async getExportedSvg(
    publicId: string,
    theme: SvgTheme,
  ): Promise<{ svg: string; etag: string } | null> {
    if (!PUBLIC_ID_REGEX.test(publicId)) {
      return null;
    }

    const [row] = await this.db
      .select({
        svgLight: frameExports.svgLight,
        svgDark: frameExports.svgDark,
        etagLight: frameExports.etagLight,
        etagDark: frameExports.etagDark,
      })
      .from(frameExports)
      .where(eq(frameExports.publicId, publicId))
      .limit(1);

    if (!row) {
      return null;
    }

    return theme === 'dark'
      ? { svg: row.svgDark, etag: row.etagDark }
      : { svg: row.svgLight, etag: row.etagLight };
  }
}
