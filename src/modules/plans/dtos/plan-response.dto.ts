import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlanStatus } from '@prisma/client';
import { Expose, Type } from 'class-transformer';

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
