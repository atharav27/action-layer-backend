import { Module } from '@nestjs/common';

import { ItemsQueueService } from './items-queue.service';
import { QueueProcessingService } from './queue-processing.service';

@Module({
  providers: [QueueProcessingService, ItemsQueueService],
  exports: [ItemsQueueService],
})
export class QueueModule {}
