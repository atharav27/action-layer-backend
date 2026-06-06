import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CreatorPlanStatus,
  PlanAccessType,
  PlanVisibility,
  TaskType,
} from '@prisma/client';

export class CategoryResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;

  @ApiPropertyOptional()
  icon?: string | null;
}

export class CreatorPlanStepResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional()
  description?: string | null;

  @ApiProperty({ enum: TaskType })
  taskType: TaskType;

  @ApiPropertyOptional()
  url?: string | null;

  @ApiPropertyOptional()
  actionPrompt?: string | null;

  @ApiProperty()
  estimatedMinutes: number;
}

export class CreatorPlanDayResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  dayNumber: number;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional({ type: [CreatorPlanStepResponseDto] })
  steps?: CreatorPlanStepResponseDto[];
}

export class CreatorPlanResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  creatorId: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional()
  description?: string | null;

  @ApiPropertyOptional()
  coverImage?: string | null;

  @ApiPropertyOptional({ type: () => CategoryResponseDto })
  category?: CategoryResponseDto | null;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional()
  difficulty?: string | null;

  @ApiProperty()
  estimatedDays: number;

  @ApiProperty()
  dailyMinutes: number;

  @ApiPropertyOptional()
  completionMilestone?: string | null;

  @ApiProperty({ enum: CreatorPlanStatus })
  status: CreatorPlanStatus;

  @ApiProperty({ enum: PlanVisibility })
  visibility: PlanVisibility;

  @ApiProperty({ enum: PlanAccessType })
  accessType: PlanAccessType;

  @ApiPropertyOptional()
  price?: number | null;

  @ApiPropertyOptional()
  enrollBy?: Date | null;

  @ApiPropertyOptional()
  shareCode?: string | null;

  @ApiProperty()
  enrollCount: number;

  @ApiProperty()
  completeCount: number;

  @ApiPropertyOptional()
  dayCount?: number;

  @ApiPropertyOptional()
  stepCount?: number;

  @ApiPropertyOptional({ type: [CreatorPlanDayResponseDto] })
  days?: CreatorPlanDayResponseDto[];

  @ApiPropertyOptional()
  publishedAt?: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class CreatorPlanDiscoverCardDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional()
  description?: string | null;

  @ApiPropertyOptional()
  coverImage?: string | null;

  @ApiPropertyOptional({ type: () => CategoryResponseDto })
  category?: CategoryResponseDto | null;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional()
  difficulty?: string | null;

  @ApiProperty()
  estimatedDays: number;

  @ApiProperty()
  dailyMinutes: number;

  @ApiProperty({ enum: PlanAccessType })
  accessType: PlanAccessType;

  @ApiPropertyOptional()
  price?: number | null;

  @ApiProperty()
  enrollCount: number;

  @ApiProperty()
  completeCount: number;

  @ApiPropertyOptional()
  completionRate?: number;

  @ApiProperty()
  createdAt: Date;
}

export class DiscoverCreatorPlansResponseDto {
  @ApiProperty({ type: [CreatorPlanDiscoverCardDto] })
  items: CreatorPlanDiscoverCardDto[];

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;
}

export class CreatorPlanDayAnalyticsDto {
  @ApiProperty()
  dayNumber: number;

  @ApiProperty()
  title: string;

  @ApiProperty()
  completionRate: number;

  @ApiProperty()
  dropoutRate: number;
}

export class CreatorPlanAnalyticsResponseDto {
  @ApiProperty()
  enrollCount: number;

  @ApiProperty()
  completeCount: number;

  @ApiProperty()
  completionRate: number;

  @ApiProperty({ type: [CreatorPlanDayAnalyticsDto] })
  days: CreatorPlanDayAnalyticsDto[];
}
