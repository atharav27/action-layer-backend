import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlanStatus } from '@prisma/client';
import { Expose, Type } from 'class-transformer';

export class SourceCreatorPlanCategoryDto {
  @ApiProperty()
  @Expose()
  name: string;

  @ApiProperty()
  @Expose()
  slug: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  icon: string | null;
}

export class SourceCreatorPlanDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  title: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  shareCode: string | null;

  @ApiPropertyOptional({ nullable: true, type: () => SourceCreatorPlanCategoryDto })
  @Type(() => SourceCreatorPlanCategoryDto)
  @Expose()
  category: SourceCreatorPlanCategoryDto | null;

  @ApiProperty()
  @Expose()
  creator: { id: string; name: string | null };
}

export class PlanStepResponseDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  title: string;

  @ApiProperty()
  @Expose()
  description: string;

  @ApiProperty()
  @Expose()
  estimatedMinutes: number;

  @ApiProperty()
  @Expose()
  isCompleted: boolean;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  completedAt: Date | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  userNote: string | null;
}

export class PlanDayResponseDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  dayNumber: number;

  @ApiProperty()
  @Expose()
  title: string;

  @ApiProperty()
  @Expose()
  isCompleted: boolean;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  completedAt: Date | null;

  @ApiProperty({ type: [PlanStepResponseDto] })
  @Type(() => PlanStepResponseDto)
  @Expose()
  steps: PlanStepResponseDto[];
}

export class PlanResponseDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  savedItemId: string;

  @ApiProperty({ default: 'PERSONAL', description: 'PERSONAL or CREATOR_ENROLLMENT' })
  @Expose()
  planType: string;

  @ApiProperty()
  @Expose()
  userGoal: string;

  @ApiProperty()
  @Expose()
  targetDays: number;

  @ApiProperty()
  @Expose()
  dailyMinutes: number;

  @ApiProperty()
  @Expose()
  experienceLevel: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  extraContext: string | null;

  @ApiProperty()
  @Expose()
  planTitle: string;

  @ApiProperty()
  @Expose()
  completionMilestone: string;

  @ApiProperty({ enum: PlanStatus })
  @Expose()
  status: PlanStatus;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  startedAt: Date | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  completedAt: Date | null;

  @ApiProperty({ type: [PlanDayResponseDto] })
  @Type(() => PlanDayResponseDto)
  @Expose()
  days: PlanDayResponseDto[];

  /** Present only for CREATOR_ENROLLMENT plans; null for PERSONAL plans */
  @ApiPropertyOptional({ nullable: true, type: () => SourceCreatorPlanDto })
  @Type(() => SourceCreatorPlanDto)
  @Expose()
  sourceCreatorPlan: SourceCreatorPlanDto | null;

  @ApiProperty()
  @Expose()
  createdAt: Date;

  @ApiProperty()
  @Expose()
  updatedAt: Date;
}

export class PlanStatusResponseDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty({ enum: PlanStatus })
  @Expose()
  status: PlanStatus;

  @ApiProperty()
  @Expose()
  updatedAt: Date;
}
