import { Global, Module } from '@nestjs/common';

import { CreatorPlanCompletionService } from './creator-plan-completion.service';

@Global()
@Module({
  providers: [CreatorPlanCompletionService],
  exports: [CreatorPlanCompletionService],
})
export class CreatorPlanCommonModule {}
