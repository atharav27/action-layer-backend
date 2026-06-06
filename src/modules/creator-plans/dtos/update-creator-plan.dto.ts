import { PartialType } from '@nestjs/swagger';

import { CreateCreatorPlanDto } from './create-creator-plan.dto';

export class UpdateCreatorPlanDto extends PartialType(CreateCreatorPlanDto) {}
