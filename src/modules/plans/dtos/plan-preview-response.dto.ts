import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';

export class PlanPreviewStepResponseDto {
  @ApiProperty()
  @Expose()
  title: string;

  @ApiProperty()
  @Expose()
  description: string;

  @ApiProperty()
  @Expose()
  estimatedMinutes: number;
}

export class PlanPreviewDayResponseDto {
  @ApiProperty()
  @Expose()
  dayNumber: number;

  @ApiProperty()
  @Expose()
  title: string;

  @ApiProperty({ type: [PlanPreviewStepResponseDto] })
  @Type(() => PlanPreviewStepResponseDto)
  @Expose()
  steps: PlanPreviewStepResponseDto[];
}

export class PlanPreviewResponseDto {
  @ApiProperty()
  @Expose()
  planTitle: string;

  @ApiProperty()
  @Expose()
  completionMilestone: string;

  @ApiProperty()
  @Expose()
  totalDays: number;

  @ApiProperty()
  @Expose()
  estimatedMinutesPerDay: number;

  @ApiProperty({ type: [PlanPreviewDayResponseDto] })
  @Type(() => PlanPreviewDayResponseDto)
  @Expose()
  days: PlanPreviewDayResponseDto[];
}
