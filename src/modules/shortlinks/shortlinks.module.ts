import { Module } from '@nestjs/common';

import { ShortLinksController } from './shortlinks.controller';
import { ShortLinksService } from './shortlinks.service';
import { ShortLinkAnalyticsService } from './shortlink-analytics.service';
import { AuthModule } from '../../common/auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [ShortLinksController],
  providers: [ShortLinksService, ShortLinkAnalyticsService],
  exports: [ShortLinksService, ShortLinkAnalyticsService],
})
export class ShortLinksModule {}

