import { Module } from '@nestjs/common';

import { CreatorPlanStepsController } from './creator-plan-steps.controller';
import { CreatorPlanStepsService } from './creator-plan-steps.service';
import { AuthModule } from '../../common/auth/auth.module';
import { CreatorPlansModule } from '../creator-plans/creator-plans.module';

@Module({
  imports: [AuthModule, CreatorPlansModule],
  controllers: [CreatorPlanStepsController],
  providers: [CreatorPlanStepsService],
})
export class CreatorPlanStepsModule {}
