import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';

import { GeneratedPlanDto } from './generated-plan.dto';
import { PlanPreviewDto } from './plan-preview.dto';

export class CreatePlanDto extends PlanPreviewDto {
  @ApiProperty({ type: GeneratedPlanDto })
  @ValidateNested()
  @Type(() => GeneratedPlanDto)
  plan: GeneratedPlanDto;
}
