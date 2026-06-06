import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlanStatus } from '@prisma/client';

export class EnrollmentCreatorPlanSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional()
  coverImage?: string | null;

  @ApiPropertyOptional()
  creatorName?: string | null;
}

export class EnrollmentPlanSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: PlanStatus })
  status: PlanStatus;

  @ApiProperty()
  planTitle: string;
}

export class EnrollmentResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  creatorPlanId: string;

  @ApiPropertyOptional()
  planId?: string | null;

  @ApiProperty()
  enrolledAt: Date;

  @ApiPropertyOptional()
  completedAt?: Date | null;

  @ApiPropertyOptional({ type: EnrollmentCreatorPlanSummaryDto })
  creatorPlan?: EnrollmentCreatorPlanSummaryDto;

  @ApiPropertyOptional({ type: EnrollmentPlanSummaryDto })
  plan?: EnrollmentPlanSummaryDto;
}

export class EnrollmentStatusResponseDto {
  @ApiProperty()
  enrolled: boolean;

  @ApiPropertyOptional()
  planId?: string;

  @ApiPropertyOptional({ enum: PlanStatus })
  status?: PlanStatus;
}
