import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateShortLinkDto {
  @ApiPropertyOptional({
    nullable: true,
    description: 'Custom title shown in the app. Use null to clear.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  customTitle?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Custom description shown in the app. Use null to clear.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  customDescription?: string | null;
}
