import { Module } from '@nestjs/common';

import { ItemsController } from './items.controller';
import { ItemsService } from './items.service';
import { HelperModule } from '../../common/helper/helper.module';
import { QueueModule } from '../../common/queue/queue.module';
import { ShortLinksModule } from '../shortlinks/shortlinks.module';

@Module({
  imports: [HelperModule, QueueModule, ShortLinksModule],
  controllers: [ItemsController],
  providers: [ItemsService],
  exports: [ItemsService],
})
export class ItemsModule {}

