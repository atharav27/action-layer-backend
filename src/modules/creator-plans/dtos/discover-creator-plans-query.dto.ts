import { ApiPropertyOptional } from '@nestjs/swagger';
import { PlanAccessType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class DiscoverCreatorPlansQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by category slug e.g. "fitness"',
  })
  @IsOptional()
  @IsString()
  categorySlug?: string;

  @ApiPropertyOptional({ description: 'Filter by tag name e.g. "nestjs"' })
  @IsOptional()
  @IsString()
  tag?: string;

  @ApiPropertyOptional({ enum: ['Beginner', 'Intermediate', 'Advanced'] })
  @IsOptional()
  @IsIn(['Beginner', 'Intermediate', 'Advanced'])
  difficulty?: string;

  @ApiPropertyOptional({ enum: PlanAccessType })
  @IsOptional()
  @IsEnum(PlanAccessType)
  accessType?: PlanAccessType;

  @ApiPropertyOptional({
    enum: ['enrollCount', 'newest', 'completionRate'],
    default: 'enrollCount',
  })
  @IsOptional()
  @IsIn(['enrollCount', 'newest', 'completionRate'])
  sortBy?: 'enrollCount' | 'newest' | 'completionRate' = 'enrollCount';

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
}
