import { Module } from '@nestjs/common';

import { PlansController, PlansService } from './index';
import { ShortLinksModule } from '../shortlinks/shortlinks.module';

@Module({
  imports: [ShortLinksModule],
  controllers: [PlansController],
  providers: [PlansService],
  exports: [PlansService],
})
export class PlansModule {}

