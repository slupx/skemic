import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { AuthSession } from '../auth/auth.config.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-user.decorator.js';
import { ProjectsService } from './projects.service.js';

@Controller('api/projects')
@UseGuards(AuthGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@CurrentSession() session: AuthSession) {
    return this.projectsService.listProjects(session.user.id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  create(@CurrentSession() session: AuthSession, @Body() body: { name?: unknown }) {
    return this.projectsService.createProject(session.user.id, body?.name);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  getOne(@CurrentSession() session: AuthSession, @Param('id') id: string) {
    return this.projectsService.getProjectDetail(id, session.user.id);
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  rename(
    @CurrentSession() session: AuthSession,
    @Param('id') id: string,
    @Body() body: { name?: unknown },
  ) {
    return this.projectsService.renameProject(id, session.user.id, body?.name);
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  remove(@CurrentSession() session: AuthSession, @Param('id') id: string) {
    return this.projectsService.deleteProject(id, session.user.id);
  }

  @Patch(':id/members/:userId')
  @Header('Cache-Control', 'no-store')
  updateMemberRole(
    @CurrentSession() session: AuthSession,
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
    @Body() body: { role?: unknown },
  ) {
    return this.projectsService.updateMemberRole(id, session.user.id, targetUserId, body?.role);
  }

  @Delete(':id/members/:userId')
  @Header('Cache-Control', 'no-store')
  removeMember(
    @CurrentSession() session: AuthSession,
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
  ) {
    return this.projectsService.removeMember(id, session.user.id, targetUserId);
  }

  @Post(':id/invites')
  @Header('Cache-Control', 'no-store')
  createOrRotateInvite(
    @CurrentSession() session: AuthSession,
    @Param('id') id: string,
    @Body() body: { role?: unknown },
  ) {
    return this.projectsService.createOrRotateInvite(id, session.user.id, body?.role);
  }

  @Delete(':id/invites/:inviteId')
  @Header('Cache-Control', 'no-store')
  revokeInvite(
    @CurrentSession() session: AuthSession,
    @Param('id') id: string,
    @Param('inviteId') inviteId: string,
  ) {
    return this.projectsService.revokeInvite(id, session.user.id, inviteId);
  }

  @Get(':id/canvas')
  @Header('Cache-Control', 'no-store')
  getCanvas(@CurrentSession() session: AuthSession, @Param('id') id: string) {
    return this.projectsService.getCanvas(id, session.user.id);
  }

  @Patch(':id/canvas')
  @Header('Cache-Control', 'no-store')
  saveCanvas(
    @CurrentSession() session: AuthSession,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.projectsService.saveCanvas(id, session.user.id, body);
  }
}
