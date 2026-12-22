import { Controller, Get, NotFoundException, Param, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ProjectsService } from './projects.service.js';

@Controller('og')
export class OgController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get('invite/:slug')
  async serveInviteOgPng(
    @Param('slug') slug: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const token = slug.replace(/\.png$/i, '');
    const result = await this.projectsService.getInviteOgPng(token);
    if (!result) {
      throw new NotFoundException('Invite preview not found');
    }

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('ETag', result.etag);
    res.setHeader('Cache-Control', 'public, no-cache, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    if (req.headers['if-none-match'] === result.etag) {
      res.status(304).end();
      return;
    }

    res.status(200).send(result.png);
  }
}
