import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class PlanPreviewDto {
  @ApiProperty({ example: 'clx456def' })
  @IsString()
  @MinLength(3)
  savedItemId: string;

  @ApiProperty({ example: 'Build my first NestJS REST API' })
  @IsString()
  @MinLength(3)
  userGoal: string;

  @ApiProperty({ example: 7 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  targetDays: number;

  @ApiProperty({ example: 30 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  dailyMinutes: number;

  @ApiProperty({ example: 'Beginner' })
  @IsString()
  @MinLength(2)
  experienceLevel: string;

  @ApiPropertyOptional({ example: 'Skip paid tools, weekdays only' })
  @IsOptional()
  @IsString()
  extraContext?: string;
}
