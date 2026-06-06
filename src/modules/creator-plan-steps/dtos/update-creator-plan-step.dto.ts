import { PartialType } from '@nestjs/swagger';

import { CreateCreatorPlanStepDto } from './create-creator-plan-step.dto';

export class UpdateCreatorPlanStepDto extends PartialType(
  CreateCreatorPlanStepDto,
) {}
