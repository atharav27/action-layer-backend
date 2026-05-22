import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ValidateNested, IsOptional, IsString } from 'class-validator';

import { GeneratedPlanDto } from './generated-plan.dto';
import { PlanPreviewDto } from './plan-preview.dto';

export class PlanPreviewRegenerateDto extends PlanPreviewDto {
  @ApiProperty({ type: GeneratedPlanDto })
  @ValidateNested()
  @Type(() => GeneratedPlanDto)
  previousPlan: GeneratedPlanDto;

  @ApiPropertyOptional({ example: 'Too many steps per day, make it simpler' })
  @IsOptional()
  @IsString()
  userFeedback?: string;
}
