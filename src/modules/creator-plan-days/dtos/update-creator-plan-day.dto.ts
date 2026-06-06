import { PartialType } from '@nestjs/swagger';

import { CreateCreatorPlanDayDto } from './create-creator-plan-day.dto';

export class UpdateCreatorPlanDayDto extends PartialType(
  CreateCreatorPlanDayDto,
) {}
