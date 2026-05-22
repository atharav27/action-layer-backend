import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';

export class DayStepResponseDto {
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

export class DayDetailResponseDto {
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

  @ApiProperty({ type: [DayStepResponseDto] })
  @Type(() => DayStepResponseDto)
  @Expose()
  steps: DayStepResponseDto[];
}

export class CompleteDayResponseDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  isCompleted: boolean;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  completedAt: Date | null;

  @ApiProperty()
  @Expose()
  planCompleted: boolean;
}

export class UncompleteDayResponseDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  isCompleted: boolean;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  completedAt: Date | null;

  @ApiProperty()
  @Expose()
  planReverted: boolean;
}
