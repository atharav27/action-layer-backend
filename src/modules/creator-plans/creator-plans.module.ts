import { Module } from '@nestjs/common';

import { CreatorPlanOwnershipService } from './creator-plan-ownership.service';
import { CreatorPlansController } from './creator-plans.controller';
import { CreatorPlansService } from './creator-plans.service';
import { AuthModule } from '../../common/auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [CreatorPlansController],
  providers: [CreatorPlansService, CreatorPlanOwnershipService],
  exports: [CreatorPlansService, CreatorPlanOwnershipService],
})
export class CreatorPlansModule {}
