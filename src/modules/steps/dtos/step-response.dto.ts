import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';

export class StepToggleStateDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiProperty()
  @Expose()
  isCompleted: boolean;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  completedAt: Date | null;
}

export class CompleteStepResponseDto {
  @ApiProperty({ type: StepToggleStateDto })
  @Expose()
  @Type(() => StepToggleStateDto)
  step: StepToggleStateDto;

  @ApiProperty()
  @Expose()
  dayCompleted: boolean;

  @ApiProperty()
  @Expose()
  planCompleted: boolean;
}

export class UncompleteStepResponseDto {
  @ApiProperty({ type: StepToggleStateDto })
  @Expose()
  @Type(() => StepToggleStateDto)
  step: StepToggleStateDto;

  @ApiProperty()
  @Expose()
  dayReverted: boolean;

  @ApiProperty()
  @Expose()
  planReverted: boolean;
}

export class StepNoteResponseDto {
  @ApiProperty()
  @Expose()
  id: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  userNote: string | null;

  @ApiProperty()
  @Expose()
  updatedAt: Date;
}
