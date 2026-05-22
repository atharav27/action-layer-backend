import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class CreateItemDto {
  @ApiProperty({ example: 'https://www.youtube.com/watch?v=abc123' })
  @IsUrl()
  originalUrl: string;

  @ApiPropertyOptional({ example: 'share_sheet' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  source?: string;

  @ApiPropertyOptional({ example: 'Coding' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  category?: string;
}
