import { Module } from '@nestjs/common';

import { StepsController } from './steps.controller';
import { StepsService } from './steps.service';
import { ShortLinksModule } from '../shortlinks/shortlinks.module';

@Module({
  imports: [ShortLinksModule],
  controllers: [StepsController],
  providers: [StepsService],
  exports: [StepsService],
})
export class StepsModule {}

