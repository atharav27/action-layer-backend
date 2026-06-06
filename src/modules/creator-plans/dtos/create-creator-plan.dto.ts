import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlanAccessType, PlanVisibility } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateCreatorPlanDto {
  @ApiProperty({ minLength: 3, maxLength: 100 })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  title: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ description: 'cuid of a Category record' })
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl()
  @IsString()
  coverImage?: string;

  @ApiPropertyOptional({ enum: ['Beginner', 'Intermediate', 'Advanced'] })
  @IsOptional()
  @IsIn(['Beginner', 'Intermediate', 'Advanced'])
  difficulty?: string;

  @ApiProperty({ minimum: 1, maximum: 365 })
  @IsInt()
  @Min(1)
  @Max(365)
  estimatedDays: number;

  @ApiProperty({ minimum: 5, maximum: 480 })
  @IsInt()
  @Min(5)
  @Max(480)
  dailyMinutes: number;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  completionMilestone?: string;

  @ApiPropertyOptional({ enum: PlanVisibility, default: PlanVisibility.PUBLIC })
  @IsOptional()
  @IsEnum(PlanVisibility)
  visibility?: PlanVisibility;

  @ApiPropertyOptional({ enum: PlanAccessType, default: PlanAccessType.FREE })
  @IsOptional()
  @IsEnum(PlanAccessType)
  accessType?: PlanAccessType;

  @ApiPropertyOptional({ description: 'Required when accessType is PAID' })
  @IsOptional()
  @IsNumber()
  price?: number;

  @ApiPropertyOptional({
    description: 'Enrollment deadline — works with any visibility',
  })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  enrollBy?: Date;
}
