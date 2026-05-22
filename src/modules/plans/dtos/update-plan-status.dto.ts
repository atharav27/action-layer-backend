import { ApiProperty } from '@nestjs/swagger';
import { PlanStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export enum PlanStatusUpdateValue {
  IN_PROGRESS = 'IN_PROGRESS',
  PAUSED = 'PAUSED',
}

export class UpdatePlanStatusDto {
  @ApiProperty({ enum: PlanStatusUpdateValue, example: PlanStatus.PAUSED })
  @IsEnum(PlanStatusUpdateValue)
  status: PlanStatusUpdateValue;
}
