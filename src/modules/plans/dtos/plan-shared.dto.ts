import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class GeneratedPlanStepDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  title: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  description: string;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  estimatedMinutes: number;
}

export class GeneratedPlanDayDto {
  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  dayNumber: number;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  title: string;

  @ApiProperty({ type: [GeneratedPlanStepDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GeneratedPlanStepDto)
  steps: GeneratedPlanStepDto[];
}

export class GeneratedPlanDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  planTitle: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  completionMilestone: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  totalDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  estimatedMinutesPerDay?: number;

  @ApiProperty({ type: [GeneratedPlanDayDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GeneratedPlanDayDto)
  days: GeneratedPlanDayDto[];
}
