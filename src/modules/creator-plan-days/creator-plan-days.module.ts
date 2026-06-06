import { Module } from '@nestjs/common';

import { CreatorPlanDaysController } from './creator-plan-days.controller';
import { CreatorPlanDaysService } from './creator-plan-days.service';
import { AuthModule } from '../../common/auth/auth.module';
import { CreatorPlansModule } from '../creator-plans/creator-plans.module';

@Module({
  imports: [AuthModule, CreatorPlansModule],
  controllers: [CreatorPlanDaysController],
  providers: [CreatorPlanDaysService],
})
export class CreatorPlanDaysModule {}
