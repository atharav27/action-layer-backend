import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TaskType } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateCreatorPlanStepDto {
  @ApiProperty({ minLength: 1, maxLength: 150 })
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ enum: TaskType })
  @IsEnum(TaskType)
  taskType: TaskType;

  @ApiPropertyOptional()
  @ValidateIf(
    (o) =>
      o.url !== undefined &&
      o.url !== null &&
      o.url !== '' &&
      [TaskType.WATCH, TaskType.READ, TaskType.DOWNLOAD].includes(o.taskType),
  )
  @IsUrl()
  @IsOptional()
  url?: string;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  actionPrompt?: string;

  @ApiProperty({ minimum: 1, maximum: 300 })
  @IsInt()
  @Min(1)
  @Max(300)
  estimatedMinutes: number;
}
