import { Module } from '@nestjs/common';
import { EmbedController } from './embed.controller.js';
import { FramesService } from './frames.service.js';

@Module({
  controllers: [EmbedController],
  providers: [FramesService],
  exports: [FramesService],
})
export class FramesModule {}
