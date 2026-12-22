import { Controller, Get, NotFoundException, Param, Query, Req, Res } from '@nestjs/common';
import type { SvgTheme } from '@skemic/shared';
import type { Request, Response } from 'express';
import { FramesService } from './frames.service.js';

@Controller('embed')
export class EmbedController {
  constructor(private readonly framesService: FramesService) {}

  @Get(':slug')
  async serveFrameSvg(
    @Param('slug') slug: string,
    @Query('theme') rawTheme: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const publicId = slug.replace(/\.svg$/i, '');
    const theme: SvgTheme = rawTheme === 'dark' ? 'dark' : 'light';

    const result = await this.framesService.getExportedSvg(publicId, theme);
    if (!result) {
      throw new NotFoundException('Frame export not found');
    }

    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('ETag', result.etag);
    // Revalidate on every README load so GitHub Camo picks up canvas edits quickly
    res.setHeader('Cache-Control', 'public, no-cache, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
    // Required so GitHub READMEs & external sites can embed <img> cross-origin
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    const ifNoneMatch = req.headers['if-none-match'];
    if (ifNoneMatch && ifNoneMatch === result.etag) {
      res.status(304).end();
      return;
    }

    res.status(200).send(result.svg);
  }
}
