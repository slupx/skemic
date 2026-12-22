import { Controller, Get, Header, Param, Post, UseGuards } from '@nestjs/common';
import type { AuthSession } from '../auth/auth.config.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-user.decorator.js';
import { ProjectsService } from './projects.service.js';

@Controller('api/invites')
@UseGuards(AuthGuard)
export class InvitesController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get(':token')
  @Header('Cache-Control', 'no-store')
  preview(@CurrentSession() session: AuthSession, @Param('token') token: string) {
    return this.projectsService.previewInvite(token, session.user.id);
  }

  @Post(':token/accept')
  @Header('Cache-Control', 'no-store')
  accept(@CurrentSession() session: AuthSession, @Param('token') token: string) {
    return this.projectsService.acceptInvite(token, session.user.id);
  }
}
