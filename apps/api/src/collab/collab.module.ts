import { Module } from '@nestjs/common';
import { FramesModule } from '../frames/frames.module.js';
import { CollabService } from './collab.service.js';

@Module({
  imports: [FramesModule],
  providers: [CollabService],
  exports: [CollabService],
})
export class CollabModule {}
