import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContentType, ItemStatus, PlanStatus } from '@prisma/client';
import { Expose, Type } from 'class-transformer';

class PlanStepDto {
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

class PlanDayDto {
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

  @ApiProperty({ type: [PlanStepDto] })
  @Type(() => PlanStepDto)
  @Expose()
  steps: PlanStepDto[];
}

class PlanDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  planTitle: string;

  @ApiProperty({ enum: PlanStatus })
  @Expose()
  status: PlanStatus;

  @ApiProperty()
  @Expose()
  targetDays: number;

  @ApiProperty()
  @Expose()
  dailyMinutes: number;

  @ApiProperty()
  @Expose()
  completionMilestone: string;

  @ApiProperty({ type: [PlanDayDto] })
  @Type(() => PlanDayDto)
  @Expose()
  days: PlanDayDto[];
}

export class SavedItemResponseDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  userId: string;

  @ApiProperty()
  @Expose()
  originalUrl: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  title: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  description: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  thumbnailUrl: string | null;

  @ApiProperty({ enum: ContentType })
  @Expose()
  contentType: ContentType;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  source: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  shortLinkCode: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  category: string | null;

  @ApiProperty()
  @Expose()
  isFavorite: boolean;

  @ApiProperty({ enum: ItemStatus })
  @Expose()
  status: ItemStatus;

  @ApiProperty()
  @Expose()
  isProcessed: boolean;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  processingStatus: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  processingError: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  remindAt: Date | null;

  @ApiPropertyOptional({ type: PlanDto, nullable: true })
  @Type(() => PlanDto)
  @Expose()
  plan: PlanDto | null;

  @ApiPropertyOptional({ type: Boolean, nullable: true })
  @Expose()
  isPlanRequired: boolean | null;

  @ApiProperty()
  @Expose()
  createdAt: Date;


  @ApiProperty()
  @Expose()
  updatedAt: Date;
}
