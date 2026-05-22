import { Module } from '@nestjs/common';

import { DaysController } from './days.controller';
import { DaysService } from './days.service';
import { ShortLinksModule } from '../shortlinks/shortlinks.module';

@Module({
  imports: [ShortLinksModule],
  controllers: [DaysController],
  providers: [DaysService],
  exports: [DaysService],
})
export class DaysModule {}

