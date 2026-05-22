import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateStepNoteDto {
  @ApiPropertyOptional({
    example: 'Remember to check official docs',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  userNote?: string | null;
}
