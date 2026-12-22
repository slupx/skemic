import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { InvitesController } from './invites.controller.js';
import { OgController } from './og.controller.js';
import { ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';

@Module({
  imports: [AuthModule],
  controllers: [ProjectsController, InvitesController, OgController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
